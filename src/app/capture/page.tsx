import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { brand } from "@/config/brand";
import { getItemTypes } from "@/core/capture/itemTypes";
import { createClient } from "@/lib/supabase/server";
import { CaptureForm } from "./CaptureForm";

export const metadata: Metadata = {
  title: `Add an item · ${brand.displayName}`,
};

export default function CapturePage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-4 pb-10">
      <header className="flex items-center justify-between pt-2">
        <h1 className="text-xl font-semibold">Add an item</h1>
        <Link href="/" className="text-sm text-zinc-600 underline dark:text-zinc-400">
          Done
        </Link>
      </header>
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <CaptureWithItemTypes />
      </Suspense>
    </main>
  );
}

async function CaptureWithItemTypes() {
  await connection();
  const itemTypes = await getItemTypes(await createClient());
  // A new key on every visit gives a fresh form. Next.js keeps screens you
  // leave and shows them as they were, which would bring back the last
  // "Saved" screen and its photos.
  return <CaptureForm key={crypto.randomUUID()} itemTypes={itemTypes} />;
}
