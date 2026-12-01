-- Subhakaryam v2 schema.
-- Run once: Supabase Dashboard > SQL Editor > paste > Run (or `supabase db push`).
-- After running, add the founders' emails at the bottom (section 9).

create extension if not exists pgcrypto;

-- 1. Team ------------------------------------------------------------------
create table if not exists public.team_members (
  email text primary key check (email = lower(email)),
  name text not null default '',
  role text not null default 'manager' check (role in ('owner', 'manager', 'staff')),
  created_at timestamptz not null default now()
);

create or replace function public.is_team() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.team_members
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_team() from public;
grant execute on function public.is_team() to authenticated;

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

-- 2. Business settings (single row) ----------------------------------------
create table if not exists public.business_settings (
  id smallint primary key default 1 check (id = 1),
  name text not null default 'Subhakaryam Events',
  phone text not null default '',
  email text not null default '',
  address text not null default '',
  terms text not null default '',
  cancellation text not null default '',
  packages jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.business_settings (id) values (1) on conflict do nothing;

-- 3. Places, people and price list ------------------------------------------
create table if not exists public.halls (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  area text not null default '',
  capacity integer not null default 0 check (capacity >= 0),
  hall_type text not null default 'AC',
  rent text not null default '',
  contact_name text not null default '',
  contact_phone text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'Other',
  phone text not null default '',
  area text not null default '',
  rate numeric(12,2) not null default 0 check (rate >= 0),
  unit text not null default 'event',
  score integer not null default 0 check (score between 0 and 100),
  is_backup boolean not null default false,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.catalogue_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'Other',
  rate numeric(12,2) not null default 0 check (rate >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Bookings (aggregate root) ----------------------------------------------
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  status text not null default 'active' check (status in ('active', 'finished', 'cancelled')),
  event_type text not null default '',
  event_date date,
  guests integer not null default 0 check (guests >= 0),
  hall_id uuid references public.halls(id) on delete set null,
  venue text not null default '',
  customer jsonb not null default '{}'::jsonb,
  functions jsonb not null default '[]'::jsonb,
  items jsonb not null default '[]'::jsonb,
  discount numeric(12,2) not null default 0 check (discount >= 0),
  schedule jsonb not null default '[]'::jsonb,
  agreement jsonb not null default '{}'::jsonb,
  extra_terms text not null default '',
  track_token text unique check (track_token is null or length(track_token) >= 24),
  track_closed boolean not null default false,
  event_done boolean not null default false,
  tasks jsonb not null default '[]'::jsonb,
  runsheet jsonb not null default '[]'::jsonb,
  owner text not null default '',
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists bookings_date_idx on public.bookings (event_date);
create index if not exists bookings_status_idx on public.bookings (status);

-- 5. Money that moved -------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  paid_on date not null default current_date,
  mode text not null default 'UPI',
  reference text not null default '',
  note text not null default '',
  receipt_no text not null unique,
  recorded_by text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists payments_booking_idx on public.payments (booking_id);

create table if not exists public.vendor_payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  paid_on date not null default current_date,
  mode text not null default 'UPI',
  reference text not null default '',
  recorded_by text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists vendor_payments_booking_idx on public.vendor_payments (booking_id);

create table if not exists public.booking_notes (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  body text not null,
  author text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists booking_notes_booking_idx on public.booking_notes (booking_id);

-- 6. Hall calendar: the primary key makes double-booking a hall impossible ---
create table if not exists public.hall_holds (
  hall_id uuid not null references public.halls(id) on delete cascade,
  hold_date date not null,
  state text not null default 'held' check (state in ('held', 'booked')),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (hall_id, hold_date)
);

-- 7. Website enquiries (written only by the customer site's server) ---------
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  phone text not null check (length(phone) between 6 and 20),
  event_type text not null default '',
  event_date date,
  guests integer not null default 0,
  area text not null default '',
  needs text not null default '' check (length(needs) <= 2000),
  status text not null default 'new' check (status in ('new', 'contacted', 'converted', 'closed')),
  source text not null default 'website',
  created_at timestamptz not null default now()
);
create index if not exists enquiries_created_idx on public.enquiries (created_at desc);

-- 8. Audit trail ------------------------------------------------------------
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id text not null,
  action text not null,
  actor text not null default '',
  at timestamptz not null default now(),
  old_row jsonb,
  new_row jsonb
);

create or replace function public.audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (table_name, row_id, action, actor, old_row, new_row)
  values (
    tg_table_name,
    coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'id', ''),
    tg_op,
    coalesce(auth.jwt() ->> 'email', 'system'),
    case when tg_op = 'INSERT' then null else to_jsonb(old) end,
    case when tg_op = 'DELETE' then null else to_jsonb(new) end
  );
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['halls', 'vendors', 'catalogue_items', 'bookings'] loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
  foreach t in array array['bookings', 'payments', 'vendor_payments'] loop
    execute format('drop trigger if exists %I_audit on public.%I', t, t);
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.audit()', t, t);
  end loop;
end $$;

drop trigger if exists business_settings_touch on public.business_settings;
create trigger business_settings_touch before update on public.business_settings
  for each row execute function public.touch_updated_at();

-- 9. Row-level security: only team members can read or write anything --------
do $$
declare t text;
begin
  foreach t in array array['team_members', 'business_settings', 'halls', 'vendors', 'catalogue_items', 'bookings',
                           'payments', 'vendor_payments', 'booking_notes', 'hall_holds', 'enquiries', 'audit_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('drop policy if exists team_all on public.%I', t);
  end loop;
  foreach t in array array['business_settings', 'halls', 'vendors', 'catalogue_items', 'bookings',
                           'payments', 'vendor_payments', 'booking_notes', 'hall_holds'] loop
    execute format('create policy team_all on public.%I for all to authenticated using (public.is_team()) with check (public.is_team())', t);
  end loop;
end $$;

create policy team_all on public.team_members for select to authenticated using (public.is_team());
create policy team_all on public.enquiries for all to authenticated using (public.is_team()) with check (public.is_team());
create policy team_all on public.audit_log for select to authenticated using (public.is_team());

-- 10. Live updates between team members --------------------------------------
do $$
declare t text;
begin
  foreach t in array array['business_settings', 'halls', 'vendors', 'catalogue_items', 'bookings',
                           'payments', 'vendor_payments', 'booking_notes', 'hall_holds', 'enquiries'] loop
    execute format('alter table public.%I replica identity full', t);
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- 11. Customer tracking (no login) --------------------------------------------
-- Returns only what the customer may see: no vendor costs, margins, vendor phones or notes.
create or replace function public.get_tracking(tok text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare b public.bookings; biz public.business_settings; hall jsonb; items jsonb; pays jsonb;
begin
  if tok is null or length(tok) < 24 then return jsonb_build_object('status', 'invalid'); end if;
  select * into b from public.bookings where track_token = tok limit 1;
  if not found then return jsonb_build_object('status', 'invalid'); end if;
  select * into biz from public.business_settings where id = 1;

  if b.track_closed or b.status in ('finished', 'cancelled') then
    return jsonb_build_object('status', 'expired',
      'business', jsonb_build_object('name', biz.name, 'phone', biz.phone),
      'customer', b.customer ->> 'name', 'type', b.event_type);
  end if;

  select jsonb_build_object('name', h.name, 'area', h.area) into hall from public.halls h where h.id = b.hall_id;

  select coalesce(jsonb_agg(jsonb_build_object(
      'fn', i ->> 'fn', 'name', i ->> 'name', 'desc', i ->> 'desc', 'qty', i -> 'qty', 'rate', i -> 'rate',
      'cat', i ->> 'cat', 'vendor', v.name, 'vstatus', i ->> 'vstatus') order by o), '[]'::jsonb)
    into items
    from jsonb_array_elements(b.items) with ordinality as x(i, o)
    left join public.vendors v on v.id::text = i ->> 'vendorId';

  select coalesce(jsonb_agg(jsonb_build_object('date', p.paid_on, 'amount', p.amount, 'mode', p.mode,
      'receiptNo', p.receipt_no) order by p.paid_on), '[]'::jsonb)
    into pays from public.payments p where p.booking_id = b.id;

  return jsonb_build_object('status', 'ok',
    'business', jsonb_build_object('name', biz.name, 'phone', biz.phone, 'address', biz.address),
    'code', b.code, 'type', b.event_type, 'date', b.event_date, 'guests', b.guests,
    'customer', b.customer ->> 'name',
    'venue', coalesce(hall, jsonb_build_object('name', b.venue)),
    'functions', b.functions, 'items', items, 'discount', b.discount,
    'schedule', b.schedule, 'payments', pays,
    'agreement', jsonb_build_object('sentAt', b.agreement ->> 'sentAt', 'signedAt', b.agreement ->> 'signedAt'),
    'tasks', (select coalesce(jsonb_agg(jsonb_build_object('title', t ->> 'title', 'due', t ->> 'due', 'done', t -> 'done')), '[]'::jsonb)
              from jsonb_array_elements(b.tasks) t where coalesce((t ->> 'customer')::boolean, true)),
    'runsheet', (select coalesce(jsonb_agg(jsonb_build_object('time', r ->> 'time', 'what', r ->> 'what') order by r ->> 'time'), '[]'::jsonb)
                 from jsonb_array_elements(b.runsheet) r),
    'eventDone', b.event_done);
end $$;
revoke all on function public.get_tracking(text) from public;
grant execute on function public.get_tracking(text) to anon, authenticated, service_role;

-- 12. Founders. EDIT these emails, then run this block. -------------------------
-- insert into public.team_members (email, name, role) values
--   ('founder1@example.com', 'Founder 1', 'owner'),
--   ('founder2@example.com', 'Founder 2', 'owner')
-- on conflict (email) do nothing;
