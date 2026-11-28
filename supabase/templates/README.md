# Sign-in email

Supabase sends the sign-in email, and its templates live in the Supabase dashboard. These files are built from `src/config/brand.ts` so the product name stays in one place.

## After changing `brand.ts`

1. Run `npm run email-templates`.
2. For each project (`stash-dev`, then `stash-live`), open Authentication, then Email Templates.
3. In both the **Magic link** and **Confirm signup** templates:
   - Subject: paste the text from `sign-in-code.subject.txt`.
   - Body: paste the contents of `sign-in-code.html`.
4. Save.

Both templates are needed. Supabase uses "Confirm signup" the first time an email address signs in, and "Magic link" after that.

## Sign-in addresses

In each project, open Authentication, then URL Configuration:

- **stash-dev:** Site URL `http://localhost:3000`. Redirect URLs: `http://localhost:3000/**`.
- **stash-live:** Site URL is the Vercel address. Redirect URLs: the Vercel address followed by `/**`.

`{{ .RedirectTo }}` in the email is the address the app was running on. Supabase only uses it when it matches a Redirect URL. Otherwise it uses the Site URL.
