/**
 * Builds the Supabase sign-in email from brand.ts, so the product name
 * appears only there. Run `npm run email-templates`, then paste the output
 * into each Supabase project (see supabase/templates/README.md).
 *
 * The email shows a one-time code ({{ .Token }}) and links to
 * {{ .RedirectTo }}, the address the app was running on when the code
 * was requested.
 */
import { writeFileSync } from "node:fs";
import { brand } from "../src/config/brand.ts";

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const name = escapeHtml(brand.displayName);
const subject = `Your ${brand.displayName} sign-in code`;

const html = `<h2>Your ${name} sign-in code</h2>
<p>Enter this code in ${name}:</p>
<p style="font-size: 28px; font-weight: 600; letter-spacing: 6px;">{{ .Token }}</p>
<p>The code works once and expires soon. If you didn't ask for it, you can ignore this email.</p>
<p><a href="{{ .RedirectTo }}">Open ${name}</a></p>
`;

const outDir = new URL("../supabase/templates/", import.meta.url);
writeFileSync(new URL("sign-in-code.html", outDir), html);
writeFileSync(new URL("sign-in-code.subject.txt", outDir), `${subject}\n`);
console.log(`Wrote supabase/templates/sign-in-code.html\nSubject: ${subject}`);
