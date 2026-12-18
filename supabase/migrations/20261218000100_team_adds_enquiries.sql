-- Let the team add enquiries that came by phone, WhatsApp, Instagram or in person.
-- Adds one permission only. No table, column or existing row is changed or removed.
-- The `source` column already exists (default 'website'), so website enquiries stay as they are.
drop policy if exists team_insert on public.enquiries;
create policy team_insert on public.enquiries for insert to authenticated with check (public.can_edit());
