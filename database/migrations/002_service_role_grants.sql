-- Solo Trade: grant the server's service role access to the app tables.
-- Newer Supabase projects don't auto-grant privileges on tables created in the
-- SQL editor, which shows up as "42501 permission denied for table ...".
-- Only service_role (used server-side) gets access. anon/authenticated get nothing.

grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;

alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
