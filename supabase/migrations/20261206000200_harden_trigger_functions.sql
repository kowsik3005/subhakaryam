-- Trigger functions never need to be callable through the API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
do $$ begin
  if to_regprocedure('public.touch_docs()') is not null then
    alter function public.touch_docs() set search_path = '';
    revoke execute on function public.touch_docs() from public, anon, authenticated;
  end if;
end $$;
