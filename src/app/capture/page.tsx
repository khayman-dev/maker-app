import type { Metadata } from "next";
import Link from "next/link";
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
  const itemTypes = await getItemTypes(await createClient());
  return <CaptureForm itemTypes={itemTypes} />;
}
