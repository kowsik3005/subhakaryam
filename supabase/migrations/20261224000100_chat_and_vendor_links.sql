-- Chat with clients and vendors, and a private job page for each vendor on an event.
-- Additive: two new tables and five functions. No existing table, column or row is changed here.
-- (When a vendor answers from their link, respond_job() updates that vendor's status on the event.)
-- Safe to run more than once.

-- 1. Messages. vendor_id empty = the chat with the client; otherwise the chat with that vendor.
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  vendor_id uuid references public.vendors(id) on delete cascade,
  side text not null check (side in ('team', 'guest')),
  body text not null check (length(btrim(body)) between 1 and 1000 and length(body) <= 1000),
  author text not null default '',
  created_at timestamptz not null default now(),
  -- When the other side saw it.
  read_at timestamptz
);
create index if not exists messages_thread_idx on public.messages (booking_id, vendor_id, created_at);

-- 2. One private link per vendor per event.
create table if not exists public.vendor_links (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  token text not null unique check (length(token) >= 32),
  reply text not null default '' check (reply in ('', 'yes', 'no')),
  replied_at timestamptz,
  -- The job dates they answered for. If a date moves later, the answer no longer counts.
  replied_dates jsonb not null default '[]'::jsonb,
  opened_at timestamptz,
  created_at timestamptz not null default now(),
  unique (booking_id, vendor_id)
);

-- 3. Who may do what. The team reads everything; people who may edit events write as the team only.
--    Messages can't be edited or deleted, and nobody on the desk can write as the client or vendor.
alter table public.messages enable row level security;
alter table public.vendor_links enable row level security;
revoke all on public.messages, public.vendor_links from anon, authenticated;
grant select on public.messages, public.vendor_links to authenticated;
grant insert (id, booking_id, vendor_id, side, body, author) on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;
grant insert (id, booking_id, vendor_id, token) on public.vendor_links to authenticated;

drop policy if exists team_read on public.messages;
drop policy if exists team_insert on public.messages;
drop policy if exists team_update on public.messages;
create policy team_read on public.messages for select to authenticated using (public.is_team());
create policy team_insert on public.messages for insert to authenticated with check (public.can_edit() and side = 'team');
create policy team_update on public.messages for update to authenticated using (public.can_edit() and side = 'guest') with check (public.can_edit() and side = 'guest');
drop policy if exists team_read on public.vendor_links;
drop policy if exists team_insert on public.vendor_links;
create policy team_read on public.vendor_links for select to authenticated using (public.is_team());
create policy team_insert on public.vendor_links for insert to authenticated with check (public.can_edit());

do $$
declare t text;
begin
  foreach t in array array['messages', 'vendor_links'] loop
    execute format('alter table public.%I replica identity full', t);
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- 4. Which chat a private link opens. Closed, cancelled, finished and unconfirmed events open none,
--    and a vendor's link stops working once they are no longer on the event.
create or replace function public.link_owner(tok text, out booking uuid, out vendor uuid)
language plpgsql stable security definer set search_path = public as $$
begin
  if tok is null or length(tok) < 24 then return; end if;
  select b.id into booking from public.bookings b
    where b.track_token = tok and not b.is_draft and not b.track_closed and b.status = 'active';
  if booking is not null then return; end if;
  select l.booking_id, l.vendor_id into booking, vendor
    from public.vendor_links l join public.bookings b on b.id = l.booking_id
    where l.token = tok and not b.is_draft and b.status = 'active'
      and exists (select 1 from jsonb_array_elements(b.items) i where i ->> 'vendorId' = l.vendor_id::text);
end $$;

-- 5. Read a chat. p_seen marks our messages as seen. Team members' names are not shown.
create or replace function public.get_chat(tok text, p_seen boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare o record; out_ jsonb;
begin
  select * into o from public.link_owner(tok);
  if o.booking is null then return jsonb_build_object('status', 'invalid'); end if;
  if p_seen then
    update public.messages set read_at = now()
      where booking_id = o.booking and vendor_id is not distinct from o.vendor and side = 'team' and read_at is null;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'mine', m.side = 'guest', 'text', m.body, 'at', m.created_at, 'seen', m.read_at is not null) order by m.created_at, m.id), '[]'::jsonb)
    into out_
    from (select * from public.messages where booking_id = o.booking and vendor_id is not distinct from o.vendor
          order by created_at desc, id desc limit 200) m;
  return jsonb_build_object('status', 'ok', 'messages', out_);
end $$;

-- 6. Write in a chat. The limits are per chat, so one link can't be used to flood the desk.
create or replace function public.send_chat(tok text, p_body text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare o record; txt text := btrim(coalesce(p_body, '')); recent int; today_ int;
begin
  select * into o from public.link_owner(tok);
  if o.booking is null then return jsonb_build_object('status', 'invalid'); end if;
  if length(txt) < 1 or length(txt) > 1000 then return jsonb_build_object('status', 'bad_message'); end if;
  perform pg_advisory_xact_lock(hashtext(tok));
  select count(*) filter (where created_at > now() - interval '10 minutes'), count(*)
    into recent, today_ from public.messages
    where booking_id = o.booking and vendor_id is not distinct from o.vendor and side = 'guest' and created_at > now() - interval '1 day';
  if recent >= 20 or today_ >= 200 then return jsonb_build_object('status', 'slow_down'); end if;
  insert into public.messages (booking_id, vendor_id, side, body) values (o.booking, o.vendor, 'guest', txt);
  return public.get_chat(tok, true);
end $$;

-- 7. A vendor's own work on one event: what, when, where, and their own money. Never the client's
--    phone number, the client's prices, other vendors or our notes.
create or replace function public.get_job(tok text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare o record; b public.bookings; l public.vendor_links; biz public.business_settings; jobs jsonb; days jsonb; every_day jsonb; agreed numeric; paid numeric;
begin
  select * into o from public.link_owner(tok);
  if o.booking is null or o.vendor is null then return jsonb_build_object('status', 'invalid'); end if;
  select * into b from public.bookings where id = o.booking;
  select * into biz from public.business_settings where id = 1;
  update public.vendor_links set opened_at = coalesce(opened_at, now()) where token = tok returning * into l;

  -- A whole-event service (say, the photographer) runs on every day of the event.
  select coalesce(jsonb_agg(d order by d), '[]'::jsonb) into every_day from (
    select b.event_date::text as d where b.event_date is not null
    union select nullif(f ->> 'date', '') from jsonb_array_elements(b.functions) f where nullif(f ->> 'date', '') is not null) q;

  with it as (
    select i, n, f.f as fn, coalesce(nullif(f.f ->> 'date', ''), b.event_date::text, '') as day
      from jsonb_array_elements(b.items) with ordinality x(i, n)
      left join lateral (select y.f from jsonb_array_elements(b.functions) y(f) where y.f ->> 'name' = x.i ->> 'fn' limit 1) f on true
  ), halls as (
    select it.*, h.name as hall from it join public.halls h on it.i ->> 'cat' = 'Hall' and h.id::text = it.i ->> 'hallId'
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'name', it.i ->> 'name', 'details', it.i ->> 'desc', 'qty', it.i -> 'qty',
      'fn', case when it.fn is null then '' else it.i ->> 'fn' end,
      'days', case when it.fn is null then every_day when it.day = '' then '[]'::jsonb else jsonb_build_array(it.day) end,
      'time', coalesce(nullif(it.i ->> 'arrive', ''), case when it.fn is null then b.start_time else it.fn ->> 'time' end, ''),
      'arrive', coalesce(it.i ->> 'arrive', '') <> '',
      'guests', coalesce(nullif(it.fn ->> 'guests', '')::numeric, 0),
      'lead', coalesce(it.i ->> 'lead', ''),
      'place', coalesce(
        (select hall from halls h where h.i ->> 'fn' = it.i ->> 'fn' order by h.n limit 1),
        (select hall from halls h where h.fn is null order by h.n limit 1),
        (select hall from halls h where h.day = it.day order by h.n limit 1),
        nullif(b.venue, ''), b.address, '')
    ) order by it.fn is null, it.day, it.n), '[]'::jsonb),
    coalesce(sum(coalesce((it.i ->> 'cost')::numeric, 0)), 0)
    into jobs, agreed
    from it where it.i ->> 'vendorId' = o.vendor::text;

  select coalesce(jsonb_agg(d order by d), '[]'::jsonb) into days from (select distinct d from jsonb_array_elements(jobs) j, jsonb_array_elements_text(j -> 'days') d) q;
  select coalesce(sum(case when kind = 'refund' then -amount else amount end), 0) into paid
    from public.vendor_payments where booking_id = b.id and vendor_id = o.vendor;

  return jsonb_build_object('status', 'ok',
    'business', jsonb_build_object('name', biz.name, 'phone', biz.phone),
    'vendor', (select name from public.vendors where id = o.vendor),
    'event', jsonb_build_object('type', b.event_type, 'client', b.customer ->> 'name', 'guests', b.guests),
    'jobs', jobs, 'dates', days, 'agreed', agreed, 'paid', paid,
    'reply', l.reply, 'changed', l.reply <> '' and l.replied_dates <> days);
end $$;

-- 8. The vendor's answer. Yes marks their waiting services Confirmed; No puts them back to Asked.
create or replace function public.respond_job(tok text, p_reply text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare o record; b public.bookings; job jsonb; who text; old_reply text;
begin
  if p_reply is null or p_reply not in ('yes', 'no') then return jsonb_build_object('status', 'bad_reply'); end if;
  select * into o from public.link_owner(tok);
  if o.booking is null or o.vendor is null then return jsonb_build_object('status', 'invalid'); end if;
  select * into b from public.bookings where id = o.booking for update;
  job := public.get_job(tok);
  if job ->> 'status' <> 'ok' then return job; end if;
  select reply into old_reply from public.vendor_links where token = tok;
  -- The same answer again (a double tap) changes nothing.
  if old_reply = p_reply and not (job ->> 'changed')::boolean then return job; end if;

  update public.vendor_links set reply = p_reply, replied_at = now(), replied_dates = job -> 'dates' where token = tok;
  update public.bookings set items = (
    select jsonb_agg(case
        when i ->> 'vendorId' = o.vendor::text and p_reply = 'yes' and i ->> 'vstatus' = 'asked' then jsonb_set(i, '{vstatus}', '"confirmed"')
        when i ->> 'vendorId' = o.vendor::text and p_reply = 'no' and i ->> 'vstatus' = 'confirmed' then jsonb_set(i, '{vstatus}', '"asked"')
        else i end order by n)
    from jsonb_array_elements(b.items) with ordinality x(i, n))
    where id = b.id;
  select name into who from public.vendors where id = o.vendor;
  insert into public.booking_notes (booking_id, body, author)
    values (b.id, who || case when p_reply = 'yes' then ' confirmed the work from their link' else ' said they can''t come' end, who);
  return public.get_job(tok);
end $$;

-- 9. Only the website's own server may call these. The desk and the public can't.
do $$
declare f text;
begin
  foreach f in array array['link_owner(text)', 'get_chat(text, boolean)', 'send_chat(text, text)', 'get_job(text)', 'respond_job(text, text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    if f <> 'link_owner(text)' then execute format('grant execute on function public.%s to nandan_api, service_role', f); end if;
  end loop;
end $$;
