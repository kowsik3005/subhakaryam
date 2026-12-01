-- Narrow who can call the SECURITY DEFINER functions through the Supabase REST API.
-- get_tracking is only called by the customer site's server (DATABASE_URL), so the public
-- REST endpoint cannot be used to guess tokens around the website's rate limit.
alter function public.touch_updated_at() set search_path = '';
revoke execute on function public.audit() from public, anon, authenticated;
revoke execute on function public.is_team() from public, anon;
grant execute on function public.is_team() to authenticated;
revoke execute on function public.get_tracking(text) from public, anon, authenticated;
grant execute on function public.get_tracking(text) to service_role;
