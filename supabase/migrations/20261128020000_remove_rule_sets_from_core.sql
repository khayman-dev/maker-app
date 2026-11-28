-- Remove rule_sets from the core (architecture Draft 3, Section 3).
-- Matching and size rules belong to the Projects and Matching add-on.
-- The add-on migration supabase/migrations-projects/20261128030000_rule_sets.sql
-- recreates the table, and supabase/seed-projects.sql restores the sewing
-- rules. Core tables never reference add-on tables (decision 0008).
--
-- On stash-dev this drops the default sewing rules only. No screen can
-- change rules yet, so no user rows exist. Check before running:
--   select count(*) from public.rule_sets where user_id is not null;  -- expect 0
--
-- Policies and indexes on the table are dropped with it.

drop table public.rule_sets;
