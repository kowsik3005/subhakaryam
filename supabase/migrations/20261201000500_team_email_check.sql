-- Lets the sign-up screen check "is this email allowed" before sending any email, without
-- exposing the team list itself or requiring the caller to be signed in.
create or replace function public.team_email_exists(p_email text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.team_members where email = lower(p_email));
$$;
revoke all on function public.team_email_exists(text) from public;
grant execute on function public.team_email_exists(text) to anon, authenticated;
