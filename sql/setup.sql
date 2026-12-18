-- Nandan Events: one-time setup. Paste into Supabase > SQL Editor > Run. Safe to run again.
-- 1) Founders allowed into the management desk. Add Mano Sravya's login email below (one more line) before running.
create table if not exists public.team (email text primary key);
insert into public.team(email) values
  ('nandanevents.in@gmail.com'),
  ('kowsik@welearnyoulearn.com')
on conflict do nothing;

-- 2) All desk data: one row per record, grouped by collection.
create table if not exists public.docs (
  col text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (col, id)
);
create index if not exists docs_track_idx on public.docs ((data->>'trackToken')) where col = 'bookings';
create index if not exists docs_booking_idx on public.docs ((data->>'bookingId'));

create or replace function public.is_team() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.team where lower(email) = lower(coalesce(auth.jwt()->>'email','')));
$$;
revoke all on function public.is_team() from public;
grant execute on function public.is_team() to authenticated;

alter table public.team enable row level security;
alter table public.docs enable row level security;
drop policy if exists team_read on public.team;
create policy team_read on public.team for select to authenticated using (public.is_team());
drop policy if exists docs_team on public.docs;
create policy docs_team on public.docs for all to authenticated using (public.is_team()) with check (public.is_team());
revoke all on public.docs from anon;
revoke all on public.team from anon;

create or replace function public.touch_docs() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists docs_touch on public.docs;
create trigger docs_touch before update on public.docs for each row execute function public.touch_docs();

-- 3) Live updates between founders.
alter table public.docs replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- 4) Customer tracking link: no login. Returns only what the customer may see
--    (no vendor costs, margins, phone numbers or notes). Closed or finished events return 'expired'.
create or replace function public.get_tracking(tok text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare bk record; d jsonb; biz jsonb; hall jsonb; items jsonb; pays jsonb;
begin
  if tok is null or length(tok) < 24 then return jsonb_build_object('status','invalid'); end if;
  select id, data into bk from public.docs where col = 'bookings' and data->>'trackToken' = tok limit 1;
  if not found then return jsonb_build_object('status','invalid'); end if;
  d := bk.data;
  select data into biz from public.docs where col = 'settings' and id = 'main';
  if coalesce((d->>'trackClosed')::boolean, false) or coalesce(d->>'status','') in ('finished','cancelled') then
    return jsonb_build_object('status','expired','business', jsonb_build_object('name', biz->>'name', 'phone', biz->>'phone'),
      'customer', d->'customer'->>'name', 'type', d->>'type');
  end if;
  select jsonb_build_object('name', data->>'name', 'area', data->>'area') into hall
    from public.docs where col = 'halls' and id = d->>'hallId';
  select coalesce(jsonb_agg(jsonb_build_object(
      'fn', i->>'fn', 'name', i->>'name', 'desc', i->>'desc', 'qty', i->'qty', 'rate', i->'rate', 'cat', i->>'cat',
      'vendor', v.data->>'name', 'vstatus', i->>'vstatus') order by o), '[]'::jsonb)
    into items
    from jsonb_array_elements(coalesce(d->'items','[]'::jsonb)) with ordinality as x(i, o)
    left join public.docs v on v.col = 'vendors' and v.id = i->>'vendorId';
  select coalesce(jsonb_agg(jsonb_build_object('date', data->>'date', 'amount', data->'amount', 'mode', data->>'mode',
      'receiptNo', data->>'receiptNo') order by data->>'date'), '[]'::jsonb)
    into pays from public.docs where col = 'payments' and data->>'bookingId' = bk.id;
  return jsonb_build_object('status','ok',
    'business', jsonb_build_object('name', biz->>'name', 'phone', biz->>'phone', 'address', biz->>'address'),
    'code', d->>'code', 'type', d->>'type', 'date', d->>'date', 'guests', d->'guests',
    'customer', d->'customer'->>'name', 'venue', coalesce(hall, jsonb_build_object('name', d->>'venue')),
    'functions', coalesce(d->'functions','[]'::jsonb), 'items', items, 'discount', coalesce(d->'discount','0'::jsonb),
    'schedule', coalesce(d->'schedule','[]'::jsonb), 'payments', pays,
    'agreement', jsonb_build_object('sentAt', d->'agreement'->>'sentAt', 'signedAt', d->'agreement'->>'signedAt'),
    'tasks', (select coalesce(jsonb_agg(jsonb_build_object('title', t->>'title', 'due', t->>'due', 'done', t->'done')), '[]'::jsonb)
              from jsonb_array_elements(coalesce(d->'tasks','[]'::jsonb)) t where coalesce((t->>'customer')::boolean, true)),
    'runsheet', (select coalesce(jsonb_agg(jsonb_build_object('time', r->>'time', 'fn', r->>'fn', 'what', r->>'what')), '[]'::jsonb)
              from jsonb_array_elements(coalesce(d->'runsheet','[]'::jsonb)) r),
    'eventDone', coalesce((d->>'eventDone')::boolean, false));
end $$;
revoke all on function public.get_tracking(text) from public;
grant execute on function public.get_tracking(text) to anon, authenticated;


-- 5) Website enquiries: anyone can SEND one (validated, rate-limited per phone), nobody can READ them except the team.
create or replace function public.submit_enquiry(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare nm text := left(btrim(coalesce(p->>'name','')),80); ph text := left(regexp_replace(coalesce(p->>'phone',''),'[^0-9+]','','g'),16);
begin
  if length(nm) < 2 or length(ph) < 10 then raise exception 'invalid'; end if;
  if (select count(*) from public.docs where col='enquiries' and data->>'phone' = ph and updated_at > now() - interval '1 hour') >= 3 then raise exception 'too many'; end if;
  insert into public.docs(col,id,data) values ('enquiries','q'||replace(gen_random_uuid()::text,'-',''), jsonb_build_object(
    'name',nm,'phone',ph,'type',left(coalesce(p->>'type',''),60),'date',left(coalesce(p->>'date',''),10),
    'guests',left(coalesce(p->>'guests',''),8),'place',left(coalesce(p->>'place',''),80),'needs',left(coalesce(p->>'needs',''),600),
    'pack',left(coalesce(p->>'pack',''),40),'heard',left(coalesce(p->>'heard',''),40),'stage','new',
    'at',to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'handled',false,'source','website'));
end $$;
revoke all on function public.submit_enquiry(jsonb) from public;
grant execute on function public.submit_enquiry(jsonb) to anon, authenticated;

-- 6) Starting business settings and service list (rates are 0: set yours in Desk > Settings). Never overwrites your edits.
insert into public.docs(col,id,data) values
 ('settings','main','{"name":"Nandan Events","phone":"+91 63017 27020","address":"","email":"nandanevents.in@gmail.com","packages":[{"name":"Essential","items":["c3","c5","c9"]},{"name":"Complete","items":["c1","c3","c4","c5","c9","c12"]},{"name":"Wedding","items":["c1","c2","c3","c4","c6","c7","c8","c9","c12"]}]}'),
 ('catalogue','c1','{"name":"Venue booking and coordination","cat":"Venue and halls","rate":0}'),
 ('catalogue','c2','{"name":"Stage and mandapam decoration","cat":"Decoration","rate":0}'),
 ('catalogue','c3','{"name":"Theme and backdrop decoration","cat":"Decoration","rate":0}'),
 ('catalogue','c4','{"name":"Veg meals (per plate)","cat":"Catering","rate":0}'),
 ('catalogue','c5','{"name":"Photography","cat":"Photo and video","rate":0}'),
 ('catalogue','c6','{"name":"Videography and cinematic film","cat":"Photo and video","rate":0}'),
 ('catalogue','c7','{"name":"Bridal makeup and styling","cat":"Makeup","rate":0}'),
 ('catalogue','c8','{"name":"Purohit and pooja arrangement","cat":"Rituals","rate":0}'),
 ('catalogue','c9','{"name":"Sound system and microphones","cat":"Sound and entertainment","rate":0}'),
 ('catalogue','c10','{"name":"Tent, chairs and seating","cat":"Tent and furniture","rate":0}'),
 ('catalogue','c11','{"name":"Invitation cards and printing","cat":"Printing","rate":0}'),
 ('catalogue','c12','{"name":"Event coordinator for the day","cat":"Coordination","rate":0}')
on conflict (col,id) do nothing;
