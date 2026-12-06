-- Business OS: clients, expenses, payment types, richer events, roles with real permissions.
-- Additive and idempotent: adds tables and columns with safe defaults, rewrites no existing
-- payment or vendor-payment row, and can be re-run safely.

-- 1. Roles -----------------------------------------------------------------------------------
alter table public.team_members drop constraint if exists team_members_role_check;
alter table public.team_members add constraint team_members_role_check check (role in ('owner', 'manager', 'staff', 'viewer'));

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.team_members where email = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;
-- Owners, managers and staff run events. Viewers only look.
create or replace function public.can_edit() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('owner', 'manager', 'staff'), false);
$$;
-- Only owners and managers record or change money.
create or replace function public.can_handle_money() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('owner', 'manager'), false);
$$;
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'owner', false);
$$;
do $$
declare f text;
begin
  foreach f in array array['my_role', 'can_edit', 'can_handle_money', 'is_owner'] loop
    execute format('revoke all on function public.%I() from public, anon', f);
    execute format('grant execute on function public.%I() to authenticated', f);
  end loop;
end $$;

-- 2. Clients -----------------------------------------------------------------------------------
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 200),
  phone text not null default '',
  email text not null default '',
  address text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists clients_phone_idx on public.clients (phone);

-- 3. Richer events -------------------------------------------------------------------------------
alter table public.bookings add column if not exists client_id uuid references public.clients(id) on delete set null;
alter table public.bookings add column if not exists title text not null default '';
alter table public.bookings add column if not exists is_draft boolean not null default false;
alter table public.bookings add column if not exists start_time text not null default '';
alter table public.bookings add column if not exists end_time text not null default '';
alter table public.bookings add column if not exists address text not null default '';
alter table public.bookings add column if not exists internal_notes text not null default '';
create index if not exists bookings_client_idx on public.bookings (client_id);

-- One client per distinct customer already on an event (matched on phone, else name).
do $$
declare r record; cid uuid; ph text; nm text;
begin
  for r in select id, customer from public.bookings where client_id is null loop
    ph := coalesce(r.customer ->> 'phone', '');
    nm := coalesce(nullif(trim(r.customer ->> 'name'), ''), '');
    if ph = '' and nm = '' then continue; end if;
    select c.id into cid from public.clients c
      where (ph <> '' and regexp_replace(c.phone, '\D', '', 'g') = regexp_replace(ph, '\D', '', 'g'))
         or (ph = '' and lower(c.name) = lower(nm))
      limit 1;
    if cid is null then
      insert into public.clients (name, phone, address)
      values (coalesce(nullif(nm, ''), 'Client'), ph, coalesce(r.customer ->> 'address', ''))
      returning id into cid;
    end if;
    update public.bookings set client_id = cid where id = r.id;
  end loop;
end $$;

-- 4. Payment types (existing rows become "part" payments; amounts untouched) ----------------------
alter table public.payments add column if not exists kind text not null default 'part';
alter table public.payments drop constraint if exists payments_kind_chk;
alter table public.payments add constraint payments_kind_chk check (kind in ('advance', 'part', 'final', 'refund'));
alter table public.vendor_payments add column if not exists kind text not null default 'part';
alter table public.vendor_payments drop constraint if exists vendor_payments_kind_chk;
alter table public.vendor_payments add constraint vendor_payments_kind_chk check (kind in ('advance', 'part', 'final', 'refund'));

-- 5. Vendor profile -------------------------------------------------------------------------------
alter table public.vendors add column if not exists contact_person text not null default '';
alter table public.vendors add column if not exists address text not null default '';
alter table public.vendors add column if not exists pay_details text not null default '';

-- 6. Expenses (non-vendor spending; vendor bills never go here) -----------------------------------
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.bookings(id) on delete restrict,
  title text not null check (length(title) between 1 and 200),
  category text not null default 'Other',
  amount numeric(12,2) not null check (amount > 0),
  spent_on date not null default current_date,
  paid_to text not null default '',
  mode text not null default 'Cash',
  description text not null default '',
  status text not null default 'paid' check (status in ('paid', 'unpaid', 'estimate')),
  recorded_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists expenses_booking_idx on public.expenses (booking_id);
create index if not exists expenses_date_idx on public.expenses (spent_on);

-- 7. Who created each money record: set by the database from the signed-in account, not the app.
alter table public.payments add column if not exists created_by text not null default '';
alter table public.vendor_payments add column if not exists created_by text not null default '';
alter table public.expenses add column if not exists created_by text not null default '';
create or replace function public.stamp_creator() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.jwt() ->> 'email', 'system');
  else
    new.created_by := old.created_by;
  end if;
  return new;
end $$;
revoke execute on function public.stamp_creator() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['payments', 'vendor_payments', 'expenses'] loop
    execute format('drop trigger if exists %I_creator on public.%I', t, t);
    execute format('create trigger %I_creator before insert or update on public.%I for each row execute function public.stamp_creator()', t, t);
  end loop;
  foreach t in array array['clients', 'expenses'] loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
  foreach t in array array['clients', 'expenses', 'team_members'] loop
    execute format('drop trigger if exists %I_audit on public.%I', t, t);
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.audit()', t, t);
  end loop;
end $$;

-- 8. Row-level security: everyone on the team reads; editing and money follow the role ----------
do $$
declare t text;
begin
  alter table public.clients enable row level security;
  alter table public.expenses enable row level security;
  revoke all on public.clients from anon;
  revoke all on public.expenses from anon;

  foreach t in array array['business_settings', 'halls', 'vendors', 'catalogue_items', 'bookings', 'booking_notes', 'hall_holds',
                           'clients', 'payments', 'vendor_payments', 'expenses', 'enquiries'] loop
    execute format('drop policy if exists team_all on public.%I', t);
    execute format('drop policy if exists team_read on public.%I', t);
    execute format('drop policy if exists team_insert on public.%I', t);
    execute format('drop policy if exists team_update on public.%I', t);
    execute format('drop policy if exists team_delete on public.%I', t);
    execute format('create policy team_read on public.%I for select to authenticated using (public.is_team())', t);
  end loop;

  foreach t in array array['halls', 'vendors', 'catalogue_items', 'bookings', 'booking_notes', 'hall_holds', 'clients'] loop
    execute format('create policy team_insert on public.%I for insert to authenticated with check (public.can_edit())', t);
    execute format('create policy team_update on public.%I for update to authenticated using (public.can_edit()) with check (public.can_edit())', t);
    execute format('create policy team_delete on public.%I for delete to authenticated using (public.can_edit())', t);
  end loop;

  foreach t in array array['payments', 'vendor_payments', 'expenses', 'business_settings'] loop
    execute format('create policy team_insert on public.%I for insert to authenticated with check (public.can_handle_money())', t);
    execute format('create policy team_update on public.%I for update to authenticated using (public.can_handle_money()) with check (public.can_handle_money())', t);
    execute format('create policy team_delete on public.%I for delete to authenticated using (public.can_handle_money())', t);
  end loop;

  -- Enquiries arrive from the website's server; the team only updates their status.
  create policy team_update on public.enquiries for update to authenticated using (public.can_edit()) with check (public.can_edit());
end $$;

-- Only owners add, change or remove team members.
drop policy if exists team_members_insert on public.team_members;
drop policy if exists team_members_delete on public.team_members;
drop policy if exists team_members_update on public.team_members;
create policy team_members_insert on public.team_members for insert to authenticated with check (public.is_owner());
create policy team_members_update on public.team_members for update to authenticated using (public.is_owner()) with check (public.is_owner());
create policy team_members_delete on public.team_members for delete to authenticated using (public.is_owner());

-- 9. Live updates for the new tables --------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['clients', 'expenses'] loop
    execute format('alter table public.%I replica identity full', t);
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- 10. Customer tracking: drafts have no page; refunds show as negative amounts so totals stay right.
create or replace function public.get_tracking(tok text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare b public.bookings; biz public.business_settings; hall jsonb; items jsonb; pays jsonb;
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
      'amount', case when p.kind = 'refund' then -p.amount else p.amount end, 'mode', p.mode,
      'receiptNo', p.receipt_no) order by p.paid_on), '[]'::jsonb)
    into pays from public.payments p where p.booking_id = b.id;

  return jsonb_build_object('status', 'ok',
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
