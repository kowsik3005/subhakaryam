-- Halls are now services inside a function (line items with cat = 'Hall' and a hallId).
-- 1) Money paid out can go to a hall as well as a vendor: exactly one of the two is set.
alter table public.vendor_payments alter column vendor_id drop not null;
alter table public.vendor_payments add column if not exists hall_id uuid references public.halls(id) on delete restrict;
alter table public.vendor_payments drop constraint if exists vendor_payments_payee_chk;
alter table public.vendor_payments add constraint vendor_payments_payee_chk check (num_nonnulls(vendor_id, hall_id) = 1);

-- 2) The customer's tracking view names the hall booked for each function.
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
      'cat', i ->> 'cat', 'vendor', coalesce(h.name, v.name), 'vstatus', i ->> 'vstatus') order by o), '[]'::jsonb)
    into items
    from jsonb_array_elements(b.items) with ordinality as x(i, o)
    left join public.vendors v on v.id::text = i ->> 'vendorId'
    left join public.halls h on i ->> 'cat' = 'Hall' and h.id::text = i ->> 'hallId';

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
revoke execute on function public.get_tracking(text) from public, anon, authenticated;
grant execute on function public.get_tracking(text) to service_role, nandan_api;
