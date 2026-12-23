-- Two optional columns for the quote builder. Additive only: no existing row, policy or function
-- changes, and the desk keeps working before this has run.
-- Row-level security already covers both tables.

-- Which catalogue services a vendor can do, as a list of ids.
alter table public.vendors add column if not exists services jsonb not null default '[]'::jsonb;

-- Normal, Standard and Luxury prices. Null means "follow the usual price in rate".
alter table public.catalogue_items add column if not exists prices jsonb;
