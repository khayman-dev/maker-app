-- Remove table privileges the app never uses (found checking stash-dev).
--
-- Supabase gives anon and authenticated TRUNCATE, REFERENCES, and TRIGGER on
-- every new table in public, even with automatic API access turned off.
-- The API can't use them, and TRUNCATE ignores row-level security, so they
-- are removed here as a safeguard. Access the app needs is still granted
-- table by table in each migration.
--
-- Covers ARCH-5, DATA-4.

revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

-- Tables made later by the SQL Editor or migrations (owned by postgres)
-- start without them too.
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger on tables from anon, authenticated;
