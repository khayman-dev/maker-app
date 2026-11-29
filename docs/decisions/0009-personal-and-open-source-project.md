# 0009. Personal tool and open-source project, with no paid plans

**Status:** Accepted
**Date:** 2026-11-29

## Context

Requirements Draft 7 planned a commercial release (GA) with free and paid plans. GA-6 said which add-ons each plan includes should be configurable, and decision 0008 kept the `account_addons` flag out of users' reach so plan rules could set it later.

Requirements Draft 8 changes the goal. The app is for the product owner's own use and is a portfolio project. The beta is three to five friends, by invitation. After that, the repo goes public so technical makers can run and adapt their own copy (OSS-1 to OSS-6). GA-1 to GA-6 are removed.

## Decision

- No paid plans, billing, or plan limits. Nothing is built for them.
- This replaces the parts of 0008 that tie the add-on flag to paid plans (GA-6). The rest of 0008 stands.
- `account_addons` stays as it is. Users can read their own rows but not change them. The product owner sets each account's add-on flag with SQL. During the alpha, `supabase/alpha-addons.sql` turns it on for every account.
- The only usage limit is the monthly AI limit for photo reads and voice recordings (BETA-5), which keeps AI costs within budget. It is a server setting, not a plan.
- Beta testers get the add-on. From M7, a new account gets the add-on turned on when it's created, so testers have it from their first sign-in.
- Sign-up is by invitation during the beta (BETA-1). Testers sign in with an emailed code, as in 0006.
- The repo is written to be public: every key in an environment variable listed in `.env.example`, and only sample data in the repo (OSS-2, OSS-3). Architecture Section 13 lists the rules.

## Why

- Paid plans add billing, plan rules, and support that a personal project doesn't need.
- The owner-set add-on flag still fits: it lets the product owner turn the add-on off for one account, such as to test the core alone, and lets a fork run the core alone.
- Writing for a public repo from now on is cheaper than cleaning up before the release.

## Consequences

- The migration `20261128040000_account_addons.sql` still mentions GA-6 and plan rules in its comments. It has run on stash-live, so it isn't edited. This record replaces those comments.
- No schema change is needed now. M7 adds one add-on migration that turns the add-on on for each new account. It lives in `supabase/migrations-projects/`, so the core still never depends on the add-on.
- The AI limit needs every AI call to add an `ai_jobs` row, so it can be counted. Build that into the AI layer in M2 and M3.
- If the app ever becomes commercial, plans would need a new decision and new requirements.
