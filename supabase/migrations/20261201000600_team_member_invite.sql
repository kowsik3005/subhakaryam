-- Lets an already signed-in team member add or remove another team member (used by the
-- "Invite a team member" action in Settings). Reading the list was already allowed.
create policy team_members_insert on public.team_members for insert to authenticated with check (public.is_team());
create policy team_members_delete on public.team_members for delete to authenticated using (public.is_team());
