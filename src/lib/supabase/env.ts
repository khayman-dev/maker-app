/**
 * Supabase connection settings. Names follow what the Supabase SDK expects.
 * The publishable key is safe in the browser: row-level security protects the data.
 *
 * Next.js only inlines NEXT_PUBLIC_ values into browser code when they are
 * read with the full name, so each one is read directly below.
 */
function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing ${name}. Copy .env.example to .env.local and fill it in.`);
  }
  return value;
}

export const supabaseUrl = required(
  "NEXT_PUBLIC_SUPABASE_URL",
  process.env.NEXT_PUBLIC_SUPABASE_URL,
);

export const supabasePublishableKey = required(
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);
