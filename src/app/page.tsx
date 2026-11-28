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
      <p className="mt-4 text-sm text-zinc-500">Setup in progress.</p>
    </main>
  );
}

async function SignedInAs() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims.email;
  if (!email) return null;

  return (
    <div className="mt-6 flex flex-col items-center gap-3">
      <p className="text-sm">Signed in as {email}</p>
      <form action="/auth/sign-out" method="post">
        <button type="submit" className="text-sm text-zinc-600 underline dark:text-zinc-400">
          Sign out
        </button>
      </form>
    </div>
  );
}
