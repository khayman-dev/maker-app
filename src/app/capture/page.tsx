import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Screen, ScreenHeader } from "@/components/Screen";
import { brand } from "@/config/brand";
import { getItemTypes } from "@/core/capture/itemTypes";
import { createClient } from "@/lib/supabase/server";
import { CaptureForm } from "./CaptureForm";

export const metadata: Metadata = {
  title: `Add an item · ${brand.displayName}`,
};

export default function CapturePage() {
  return (
    <Screen spacing="loose" bottomBar>
      {/* Done is in the bar at the bottom, in thumb reach (MOB-3). */}
      <ScreenHeader title="Add an item" />
      <Suspense fallback={<p className="text-subtle">Loading…</p>}>
        <CaptureWithItemTypes />
      </Suspense>
    </Screen>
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
