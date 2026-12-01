# Vercel hosting

Set up 2026-11-28 to finish M0.

## Project

- **Project name:** `maker-app`, from the repo's first name. It isn't the product name, so it didn't change when the product was named OnHand or when the repo was renamed to `onhand-app` (2026-11-29). The project follows the repo through the rename.
- **Production address:** `https://maker-app-khayman.vercel.app`. Use this one for Supabase and the iPhone. Vercel also lists a `maker-app-git-main-...` address for the `main` branch; don't use that one.
- **Production branch:** `main`. Each merge to `main` deploys to the production address.
- **Previews:** each pull request gets its own test address.
- **Ignored Build Step** (Settings, Build and Deployment, set 2026-11-30): Custom, `if git diff --quiet HEAD^ HEAD -- . ':!docs' ':!*.md' ':!LICENSE'; then exit 0; else exit 1; fi`. Vercel skips the build on exit 0 and builds on 1; any other code, such as git's 128 when it can't compare, fails the deployment, so the command only ever returns 0 or 1 (changed 2026-11-30 after a plain `git diff` failed a deployment). A push that changes only docs, Markdown files, or the license isn't built, for previews or `main`. The free plan limits builds per day, and on 2026-11-29 a busy day of pull requests used them up ("Deployment rate limited — retry in 24 hours"). If that happens, redeploy the latest Production deployment from Deployments the next day.
- **Git Fork Protection:** on (the default), so pull requests from forks aren't built without approval. The repo is public from 2026-11-29.

## Environment variables

| Name | Production | Preview |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | stash-live's Project URL | stash-dev's Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | stash-live's publishable key | stash-dev's publishable key |
| `ANTHROPIC_API_KEY` | Live key `stash-live`, Secret type (set 2026-11-29, expires after 1 year) | Development key `stash-dev`, Secret type (set 2026-11-29, expires after 1 year) |
| `OPENAI_API_KEY` | Live key `stash-live`, Secret type (set 2026-11-29, expires after 1 year) | Development key `stash-dev`, Secret type (set 2026-11-29, expires after 1 year) |
| `STASH_AI_MONTHLY_LIMIT` | Not set (no limit) for the alpha and the open-source release, since sign-ups are off. **Set before the beta** (BETA-5); see "Before the beta" below | Not set |

- Previews use stash-dev, so trying out a change never touches the real stash.
- The AI keys expire a year after they were made. Set a reminder a week before, make new keys, update them here and in Vercel, and redeploy. Until then, voice entry says it isn't set up, and everything else keeps working.
- The two Supabase settings are **Config** type. Names starting `NEXT_PUBLIC_` are sent to the browser, which is expected for these two: row-level security protects the data, not these values.
- Real secrets, such as `ANTHROPIC_API_KEY` and `OPENAI_API_KEY` from M2 and M3, are **Secret** type and never start with `NEXT_PUBLIC_`.
- A changed variable takes effect only in a new deployment. Redeploy after changing one.

## Deployment protection

**Vercel Authentication is off.** With it on, only people signed in to Vercel can open the app, so the iPhone home screen app couldn't reach it. The app has its own sign-in, and row-level security keeps each account's data separate, so the extra layer isn't needed. Preview addresses are open too; they use stash-dev and still need the app's sign-in.

## Before the beta

Set `STASH_AI_MONTHLY_LIMIT` for Production: Settings, Environment Variables, add it for Production only, then redeploy the latest Production deployment. Pick the number from the alpha's real use. It counts photo reads and voice recordings per account per month (BETA-5).

Add the app's own domain here, update the stash-live Site URL and Redirect URLs, and reinstall the home screen app from the new address (decision 0003).
