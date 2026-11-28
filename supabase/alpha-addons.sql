-- Alpha only: turn the Projects and Matching add-on on for every account
-- that exists now (MOD-1: on for the alpha).
--
-- Run in the SQL Editor after the account_addons migration, and again after
-- signing in to a project for the first time, since the row needs the
-- account to exist. Safe to run more than once.
--
-- To turn it off for one account, for example to test the core on its own
-- (MOD-2), run:
--   update public.account_addons set enabled = false, updated_at = now()
--   where addon_key = 'projects'
--     and user_id = (select id from auth.users where email = '<the account email>');

insert into public.account_addons (user_id, addon_key, enabled)
select id, 'projects', true
from auth.users
on conflict (user_id, addon_key)
do update set enabled = true, updated_at = now()
where public.account_addons.enabled is distinct from true;
