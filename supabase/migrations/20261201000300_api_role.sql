-- Least-privilege login for the customer website's Node API.
-- It can call exactly two functions and touch nothing else. Its password is set outside this
-- repository (ALTER ROLE nandan_api PASSWORD ...) and stored only in Vercel's DATABASE_URL.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'nandan_api') then
    create role nandan_api login noinherit;
  end if;
end $$;
grant usage on schema public to nandan_api;

create or replace function public.submit_enquiry(
  p_name text, p_phone text, p_event_type text, p_event_date date, p_guests int, p_area text, p_needs text
) returns uuid
language sql volatile security definer set search_path = public as $$
  insert into public.enquiries (name, phone, event_type, event_date, guests, area, needs)
  values (p_name, p_phone, p_event_type, p_event_date, p_guests, p_area, p_needs)
  returning id;
$$;
revoke execute on function public.submit_enquiry(text, text, text, date, int, text, text) from public, anon, authenticated;
grant execute on function public.submit_enquiry(text, text, text, date, int, text, text) to nandan_api, service_role;
grant execute on function public.get_tracking(text) to nandan_api;
