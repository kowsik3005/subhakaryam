-- "Latest updates" on the client's tracking page.
-- The list writes itself from what the team (or a vendor, from the job link) changes on an event.
-- Undoing a change takes it off the list. Payments and the agreement are read live, never copied.
create table if not exists public.booking_updates (
  booking_id uuid not null references public.bookings(id) on delete cascade,
  key text not null,
  kind text not null,
  info jsonb not null default '{}'::jsonb,
  at timestamptz not null default now(),
  primary key (booking_id, key)
);
alter table public.booking_updates enable row level security;
revoke all on public.booking_updates from public, anon, authenticated, nandan_api;

-- Outside vendors and halls whose every service in a function is confirmed.
create or replace function public.ready_teams(items jsonb)
returns table (key text, fn text, who text, hall boolean, names text)
language sql immutable set search_path = public as $$
  select 'ready:' || x.fn || '|' || x.who, x.fn, x.who, x.hall, string_agg(distinct x.name, ', ')
  from (select coalesce(i ->> 'fn', '') as fn, i ->> 'cat' = 'Hall' as hall, coalesce(i ->> 'name', '') as name, coalesce(i ->> 'vstatus', '') as st,
          coalesce(case when i ->> 'cat' = 'Hall' then i ->> 'hallId' else i ->> 'vendorId' end, '') as who
        from jsonb_array_elements(coalesce(items, '[]'::jsonb)) i) x
  where x.who not in ('', 'self')
  group by x.fn, x.who, x.hall
  having bool_and(x.st in ('confirmed', 'advance', 'done'))
$$;

create or replace function public.note_client_updates() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  fresh boolean := tg_op = 'INSERT' or old.is_draft;
  was public.bookings;
  agreed boolean;
  grew integer;
  place text;
  r record;
begin
  if new.is_draft then return null; end if;
  if tg_op = 'UPDATE' then was := old; end if;

  -- Vendors and halls confirmed.
  delete from booking_updates u where u.booking_id = new.id and u.kind = 'ready' and u.key not in (select t.key from ready_teams(new.items) t);
  for r in
    select t.*, coalesce(h.name, v.name) as name, fresh or t.key not in (select o.key from ready_teams(was.items) o) as is_new
    from ready_teams(new.items) t
    left join halls h on t.hall and h.id::text = t.who
    left join vendors v on not t.hall and v.id::text = t.who
  loop
    if r.name is null then continue; end if;
    if r.is_new then
      insert into booking_updates (booking_id, key, kind, info) values (new.id, r.key, 'ready', jsonb_build_object('who', r.name, 'fn', r.fn, 'name', case when r.hall then '' else r.names end))
      on conflict (booking_id, key) do update set info = excluded.info, at = now();
    else
      update booking_updates set info = jsonb_build_object('who', r.name, 'fn', r.fn, 'name', case when r.hall then '' else r.names end) where booking_id = new.id and key = r.key;
    end if;
  end loop;

  -- The event itself is done.
  if new.event_done and not coalesce(was.event_done, false) then
    insert into booking_updates (booking_id, key, kind) values (new.id, 'done', 'done') on conflict (booking_id, key) do nothing;
  elsif not new.event_done then
    delete from booking_updates where booking_id = new.id and key = 'done';
  end if;

  if fresh then return null; end if;
  agreed := coalesce(new.agreement ->> 'sentAt', '') <> '' and coalesce(was.agreement ->> 'sentAt', '') <> '';

  -- Checklist items the client can see.
  delete from booking_updates u where u.booking_id = new.id and u.kind = 'task' and u.key not in (
    select 'task:' || coalesce(t ->> 'title', '') from jsonb_array_elements(new.tasks) t where coalesce((t ->> 'done')::boolean, false) and coalesce((t ->> 'customer')::boolean, true));
  insert into booking_updates (booking_id, key, kind, info)
    select distinct new.id, 'task:' || (t ->> 'title'), 'task', jsonb_build_object('name', t ->> 'title')
    from jsonb_array_elements(new.tasks) t
    where coalesce((t ->> 'done')::boolean, false) and coalesce((t ->> 'customer')::boolean, true) and coalesce(t ->> 'title', '') <> ''
      and not exists (select 1 from jsonb_array_elements(was.tasks) o where o ->> 'title' = t ->> 'title' and coalesce((o ->> 'done')::boolean, false) and coalesce((o ->> 'customer')::boolean, true))
  on conflict (booking_id, key) do update set at = now();

  -- Services added or taken out once the plan was agreed. A renamed service is neither.
  if agreed and new.items is distinct from was.items then
    grew := jsonb_array_length(new.items) - jsonb_array_length(was.items);
    for r in
      with n as (select distinct coalesce(i ->> 'fn', '') as fn, coalesce(i ->> 'name', '') as name from jsonb_array_elements(new.items) i where i ->> 'cat' is distinct from 'Hall'),
           o as (select distinct coalesce(i ->> 'fn', '') as fn, coalesce(i ->> 'name', '') as name from jsonb_array_elements(was.items) i where i ->> 'cat' is distinct from 'Hall')
      select 'added' as kind, * from (select * from n except select * from o) a where grew > 0
      union all select 'removed', * from (select * from o except select * from n) d where grew < 0
    loop
      if r.name = '' then continue; end if;
      -- Adding what was removed, or removing what was added, brings the client back to where they were.
      delete from booking_updates where booking_id = new.id and key = 'item:' || r.fn || '|' || r.name and kind <> r.kind;
      if not found then
        insert into booking_updates (booking_id, key, kind, info) values (new.id, 'item:' || r.fn || '|' || r.name, r.kind, jsonb_build_object('name', r.name, 'fn', r.fn))
        on conflict (booking_id, key) do nothing;
      end if;
    end loop;
  end if;

  -- Date, functions and place.
  if new.event_date is distinct from was.event_date and new.event_date is not null then
    insert into booking_updates (booking_id, key, kind, info) values (new.id, 'date', 'date', jsonb_build_object('date', new.event_date))
    on conflict (booking_id, key) do update set info = excluded.info, at = now();
  end if;
  delete from booking_updates u where u.booking_id = new.id and u.kind in ('fn', 'fn_added') and u.key not in (select 'fn:' || coalesce(f ->> 'name', '') from jsonb_array_elements(new.functions) f);
  insert into booking_updates (booking_id, key, kind, info)
    select distinct on (f ->> 'name') new.id, 'fn:' || (f ->> 'name'), case when o.before is null then 'fn_added' else 'fn' end,
      jsonb_build_object('fn', f ->> 'name', 'date', coalesce(nullif(f ->> 'date', ''), new.event_date::text), 'time', coalesce(f ->> 'time', ''))
    from jsonb_array_elements(new.functions) f
    left join lateral (select x as before from jsonb_array_elements(was.functions) x where x ->> 'name' = f ->> 'name' limit 1) o on true
    where coalesce(f ->> 'name', '') <> ''
      and case when o.before is null then agreed and jsonb_array_length(new.functions) > jsonb_array_length(was.functions)
          else coalesce(o.before ->> 'date', '') <> coalesce(f ->> 'date', '') or coalesce(o.before ->> 'time', '') <> coalesce(f ->> 'time', '') end
  on conflict (booking_id, key) do update set info = excluded.info, at = now();
  if new.hall_id is distinct from was.hall_id or new.venue is distinct from was.venue then
    place := coalesce((select h.name from halls h where h.id = new.hall_id), new.venue, '');
    if place = '' then delete from booking_updates where booking_id = new.id and key = 'place';
    elsif place is distinct from coalesce((select h.name from halls h where h.id = was.hall_id), was.venue, '') then
      insert into booking_updates (booking_id, key, kind, info) values (new.id, 'place', 'place', jsonb_build_object('name', place))
      on conflict (booking_id, key) do update set info = excluded.info, at = now();
    end if;
  end if;

  -- The plan for the day. Rows typed in one sitting count as one update; who does what stays private.
  if (select jsonb_agg(jsonb_build_array(x -> 'time', x -> 'what')) from jsonb_array_elements(new.runsheet) x)
     is distinct from (select jsonb_agg(jsonb_build_array(x -> 'time', x -> 'what')) from jsonb_array_elements(was.runsheet) x) then
    if jsonb_array_length(new.runsheet) = 0 then delete from booking_updates where booking_id = new.id and key = 'plan';
    else
      insert into booking_updates (booking_id, key, kind) values (new.id, 'plan', case when jsonb_array_length(was.runsheet) = 0 then 'plan' else 'plan_changed' end)
      on conflict (booking_id, key) do update set kind = case when booking_updates.at > now() - interval '12 hours' then booking_updates.kind else 'plan_changed' end, at = now();
    end if;
  end if;
  return null;
exception when others then
  -- The list must never stop the team from saving an event.
  raise warning 'client updates not noted: %', sqlerrm;
  return null;
end $$;
revoke execute on function public.note_client_updates(), public.ready_teams(jsonb) from public, anon, authenticated;
drop trigger if exists bookings_client_updates on public.bookings;
create trigger bookings_client_updates after insert or update on public.bookings for each row execute function public.note_client_updates();

-- Same as before, plus "updates" and what each payment was for.
create or replace function public.get_tracking(tok text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare b public.bookings; biz public.business_settings; hall jsonb; items jsonb; pays jsonb; ups jsonb;
begin
  if tok is null or length(tok) < 24 then return jsonb_build_object('status', 'invalid'); end if;
  select * into b from public.bookings where track_token = tok limit 1;
  if not found or b.is_draft then return jsonb_build_object('status', 'invalid'); end if;
  select * into biz from public.business_settings where id = 1;

  if b.track_closed or b.status in ('finished', 'cancelled') then
    return jsonb_build_object('status', 'expired',
      'business', jsonb_build_object('name', biz.name, 'phone', biz.phone),
      'customer', b.customer ->> 'name', 'type', b.event_type);
  end if;

  select jsonb_build_object('name', h.name, 'area', h.area) into hall from public.halls h where h.id = b.hall_id;

  select coalesce(jsonb_agg(jsonb_build_object(
      'fn', i ->> 'fn', 'name', i ->> 'name', 'desc', i ->> 'desc', 'qty', i -> 'qty', 'rate', i -> 'rate',
      'cat', i ->> 'cat', 'vendor', coalesce(h.name, v.name), 'vstatus', i ->> 'vstatus') order by o), '[]'::jsonb)
    into items
    from jsonb_array_elements(b.items) with ordinality as x(i, o)
    left join public.vendors v on v.id::text = i ->> 'vendorId'
    left join public.halls h on i ->> 'cat' = 'Hall' and h.id::text = i ->> 'hallId';

  select coalesce(jsonb_agg(jsonb_build_object('date', p.paid_on,
      'amount', case when p.kind = 'refund' then -p.amount else p.amount end, 'mode', p.mode, 'kind', p.kind,
      'receiptNo', p.receipt_no) order by p.paid_on), '[]'::jsonb)
    into pays from public.payments p where p.booking_id = b.id;

  select coalesce(jsonb_agg(z.u order by z.at desc), '[]'::jsonb) into ups from (
    select y.at, y.info || jsonb_build_object('kind', y.kind, 'at', y.at) as u from (
      select u.at, u.kind, u.info from public.booking_updates u where u.booking_id = b.id
      union all
      -- A payment entered on the day it was made keeps its time; one entered later shows on its own date.
      select case when p.paid_on >= (p.created_at at time zone 'Asia/Kolkata')::date then p.created_at else (p.paid_on + time '12:00') at time zone 'Asia/Kolkata' end,
        case when p.kind = 'refund' then 'refund' else 'payment' end, jsonb_build_object('amount', p.amount) from public.payments p where p.booking_id = b.id
      union all
      select case when b.agreement ->> 'sentAt' ~ '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$' then (b.agreement ->> 'sentAt')::timestamptz else (left(b.agreement ->> 'sentAt', 10)::date + time '12:00') at time zone 'Asia/Kolkata' end, 'agreed', '{}'::jsonb where b.agreement ->> 'sentAt' ~ '^\d{4}-\d\d-\d\d'
      union all
      select (left(b.agreement ->> 'signedAt', 10)::date + time '12:00') at time zone 'Asia/Kolkata', 'signed', '{}'::jsonb where b.agreement ->> 'signedAt' ~ '^\d{4}-\d\d-\d\d'
      union all
      select b.created_at, 'booked', '{}'::jsonb
    ) y order by y.at desc limit 40) z;

  return jsonb_build_object('status', 'ok', 'updates', ups,
    'business', jsonb_build_object('name', biz.name, 'phone', biz.phone, 'address', biz.address),
    'code', b.code, 'type', b.event_type, 'date', b.event_date, 'guests', b.guests,
    'customer', b.customer ->> 'name',
    'venue', coalesce(hall, jsonb_build_object('name', b.venue)),
    'functions', b.functions, 'items', items, 'discount', b.discount,
    'schedule', b.schedule, 'payments', pays,
    'agreement', jsonb_build_object('sentAt', b.agreement ->> 'sentAt', 'signedAt', b.agreement ->> 'signedAt', 'sentTotal', b.agreement -> 'sentTotal'),
    'tasks', (select coalesce(jsonb_agg(jsonb_build_object('title', t ->> 'title', 'due', t ->> 'due', 'done', t -> 'done')), '[]'::jsonb)
              from jsonb_array_elements(b.tasks) t where coalesce((t ->> 'customer')::boolean, true)),
    'runsheet', (select coalesce(jsonb_agg(jsonb_build_object('time', r ->> 'time', 'what', r ->> 'what') order by r ->> 'time'), '[]'::jsonb)
                 from jsonb_array_elements(b.runsheet) r),
    'eventDone', b.event_done);
end $$;
revoke execute on function public.get_tracking(text) from public, anon, authenticated;
grant execute on function public.get_tracking(text) to service_role, nandan_api;
