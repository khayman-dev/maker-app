import Link from "next/link";
import { Suspense } from "react";
import { brand } from "@/config/brand";
import { createClient } from "@/lib/supabase/server";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="text-2xl font-semibold">{brand.displayName}</h1>
      <p className="text-zinc-600 dark:text-zinc-400">{brand.tagline}</p>
      <Suspense>
        <SignedInAs />
      </Suspense>
    </main>
  );
}

async function SignedInAs() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims.email;
  if (!email) return null;

  return (
    <div className="mt-6 flex w-full max-w-sm flex-col items-center gap-3">
      <Link
        href="/capture"
        className="mb-4 flex w-full items-center justify-center rounded-xl bg-zinc-900 px-4 py-4 text-lg font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
      >
        Add an item
      </Link>
      <Link
        href="/items"
        className="-mt-2 mb-4 flex w-full items-center justify-center rounded-xl border border-zinc-300 px-4 py-4 text-lg font-medium dark:border-zinc-700"
      >
        Browse stash
      </Link>
      <p className="text-sm">Signed in as {email}</p>
      <form action="/auth/sign-out" method="post">
        <button type="submit" className="text-sm text-zinc-600 underline dark:text-zinc-400">
          Sign out
        </button>
      </form>
    </div>
  );
}
