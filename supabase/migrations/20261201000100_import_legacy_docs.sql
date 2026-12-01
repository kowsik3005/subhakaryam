-- One-time import from the v1 layout (public.docs JSON rows + public.team) into the v2 tables.
-- Does nothing when v1 was never set up. Old ids were not UUIDs, so each is mapped to a stable
-- UUID: md5('<collection>:<old id>')::uuid, and references inside bookings are rewritten to match.
-- The v1 tables are left in place untouched.

do $outer$
begin
  if to_regclass('public.team') is not null then
    execute $q$ insert into public.team_members (email, role)
      select lower(email), 'owner' from public.team on conflict (email) do nothing $q$;
  end if;

  if to_regclass('public.docs') is null then
    return;
  end if;

  execute $q$
    create or replace function pg_temp.lid(col text, id text) returns uuid language sql immutable as
    $f$ select case when coalesce(id, '') in ('', 'self') then null else md5(col || ':' || id)::uuid end $f$
  $q$;

  -- Settings
  execute $q$
    update public.business_settings s set
      name = coalesce(nullif(d.data->>'name', ''), s.name),
      phone = coalesce(d.data->>'phone', s.phone),
      email = coalesce(d.data->>'email', s.email),
      address = coalesce(d.data->>'address', s.address),
      terms = coalesce(nullif(d.data->>'terms', ''), s.terms),
      cancellation = coalesce(nullif(d.data->>'cancel', ''), s.cancellation),
      packages = coalesce((
        select jsonb_agg(jsonb_build_object('name', p->>'name', 'items',
          (select coalesce(jsonb_agg(pg_temp.lid('catalogue', x)::text), '[]'::jsonb) from jsonb_array_elements_text(coalesce(p->'items', '[]'::jsonb)) x)))
        from jsonb_array_elements(coalesce(d.data->'packages', '[]'::jsonb)) p), s.packages)
    from public.docs d where d.col = 'settings' and d.id = 'main' and s.id = 1
  $q$;

  execute $q$
    insert into public.halls (id, name, area, capacity, hall_type, rent, contact_name, contact_phone, notes)
    select pg_temp.lid('halls', id), coalesce(data->>'name', 'Hall'), coalesce(data->>'area', ''),
      coalesce(nullif(data->>'capacity', '')::numeric::int, 0), coalesce(data->>'ac', 'AC'), coalesce(data->>'rent', ''),
      coalesce(data->>'contact', ''), coalesce(data->>'phone', ''), coalesce(data->>'notes', '')
    from public.docs where col = 'halls' on conflict (id) do nothing
  $q$;

  execute $q$
    insert into public.vendors (id, name, category, phone, area, rate, unit, score, is_backup, notes)
    select pg_temp.lid('vendors', id), coalesce(data->>'name', 'Vendor'), coalesce(nullif(data->>'cat', ''), 'Other'),
      coalesce(data->>'phone', ''), coalesce(data->>'area', ''), coalesce(nullif(data->>'rate', '')::numeric, 0),
      coalesce(nullif(data->>'unit', ''), 'event'), least(100, greatest(0, coalesce(nullif(data->>'score', '')::numeric::int, 0))),
      coalesce((data->>'backup')::boolean, false), coalesce(data->>'notes', '')
    from public.docs where col = 'vendors' on conflict (id) do nothing
  $q$;

  execute $q$
    insert into public.catalogue_items (id, name, category, rate)
    select pg_temp.lid('catalogue', id), coalesce(data->>'name', 'Service'), coalesce(nullif(data->>'cat', ''), 'Other'),
      coalesce(nullif(data->>'rate', '')::numeric, 0)
    from public.docs where col = 'catalogue' on conflict (id) do nothing
  $q$;

  execute $q$
    insert into public.bookings (id, code, status, event_type, event_date, guests, hall_id, venue, customer, functions, items,
      discount, schedule, agreement, extra_terms, track_token, track_closed, event_done, tasks, runsheet, owner, finished_at, created_at)
    select pg_temp.lid('bookings', d.id),
      coalesce(nullif(d.data->>'code', ''), 'LEGACY-' || d.id),
      case when d.data->>'status' in ('active', 'finished', 'cancelled') then d.data->>'status' else 'active' end,
      coalesce(d.data->>'type', ''), nullif(d.data->>'date', '')::date,
      coalesce(nullif(d.data->>'guests', '')::numeric::int, 0),
      (select h.id from public.halls h where h.id = pg_temp.lid('halls', d.data->>'hallId')),
      coalesce(d.data->>'venue', ''),
      coalesce(d.data->'customer', '{}'::jsonb), coalesce(d.data->'functions', '[]'::jsonb),
      (select coalesce(jsonb_agg(i || jsonb_build_object('vendorId',
          case when coalesce(i->>'vendorId', '') in ('', 'self') then coalesce(i->>'vendorId', '') else pg_temp.lid('vendors', i->>'vendorId')::text end)
        order by o), '[]'::jsonb)
       from jsonb_array_elements(coalesce(d.data->'items', '[]'::jsonb)) with ordinality x(i, o)),
      coalesce(nullif(d.data->>'discount', '')::numeric, 0), coalesce(d.data->'schedule', '[]'::jsonb),
      coalesce(d.data->'agreement', '{}'::jsonb), coalesce(d.data->>'extraTerms', ''),
      case when length(coalesce(d.data->>'trackToken', '')) >= 24 then d.data->>'trackToken' end,
      coalesce((d.data->>'trackClosed')::boolean, false), coalesce((d.data->>'eventDone')::boolean, false),
      coalesce(d.data->'tasks', '[]'::jsonb), coalesce(d.data->'runsheet', '[]'::jsonb), coalesce(d.data->>'owner', ''),
      nullif(d.data->>'finishedAt', '')::timestamptz, coalesce(nullif(d.data->>'createdAt', '')::timestamptz, now())
    from public.docs d where d.col = 'bookings' on conflict do nothing
  $q$;

  execute $q$
    insert into public.payments (id, booking_id, amount, paid_on, mode, reference, note, receipt_no, recorded_by)
    select pg_temp.lid('payments', p.id), b.id, (p.data->>'amount')::numeric, coalesce(nullif(p.data->>'date', '')::date, current_date),
      coalesce(p.data->>'mode', 'UPI'), coalesce(p.data->>'ref', ''), coalesce(p.data->>'note', ''),
      coalesce(nullif(p.data->>'receiptNo', ''), 'R-LEGACY-' || p.id), coalesce(p.data->>'by', '')
    from public.docs p join public.bookings b on b.id = pg_temp.lid('bookings', p.data->>'bookingId')
    where p.col = 'payments' and coalesce(nullif(p.data->>'amount', '')::numeric, 0) > 0 on conflict do nothing
  $q$;

  execute $q$
    insert into public.vendor_payments (id, booking_id, vendor_id, amount, paid_on, mode, reference, recorded_by)
    select pg_temp.lid('vpayments', p.id), b.id, v.id, (p.data->>'amount')::numeric, coalesce(nullif(p.data->>'date', '')::date, current_date),
      coalesce(p.data->>'mode', 'UPI'), coalesce(p.data->>'ref', ''), coalesce(p.data->>'by', '')
    from public.docs p
    join public.bookings b on b.id = pg_temp.lid('bookings', p.data->>'bookingId')
    join public.vendors v on v.id = pg_temp.lid('vendors', p.data->>'vendorId')
    where p.col = 'vpayments' and coalesce(nullif(p.data->>'amount', '')::numeric, 0) > 0 on conflict do nothing
  $q$;

  execute $q$
    insert into public.booking_notes (id, booking_id, body, author, created_at)
    select pg_temp.lid('notes', n.id), b.id, coalesce(n.data->>'text', ''), coalesce(n.data->>'by', ''),
      coalesce(nullif(n.data->>'at', '')::timestamptz, now())
    from public.docs n join public.bookings b on b.id = pg_temp.lid('bookings', n.data->>'bookingId')
    where n.col = 'notes' on conflict do nothing
  $q$;

  execute $q$
    insert into public.hall_holds (hall_id, hold_date, state, booking_id)
    select h.id, (x.data->>'date')::date, case when x.data->>'state' = 'booked' then 'booked' else 'held' end, b.id
    from public.docs x
    join public.halls h on h.id = pg_temp.lid('halls', x.data->>'hallId')
    join public.bookings b on b.id = pg_temp.lid('bookings', x.data->>'bookingId')
    where x.col = 'holds' and nullif(x.data->>'date', '') is not null on conflict do nothing
  $q$;
end
$outer$;
