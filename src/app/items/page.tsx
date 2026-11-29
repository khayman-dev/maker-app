import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { brand } from "@/config/brand";
import { getItemTypes } from "@/core/capture/itemTypes";
import { loadRegistry } from "@/app/addons";
import { activeStatuses } from "@/core/items/browse";
import { loadStash } from "@/core/search/loadStash";
import { createClient } from "@/lib/supabase/server";
import { StashBrowser } from "./StashBrowser";

export const metadata: Metadata = {
  title: `Stash · ${brand.displayName}`,
};

/** The stash: search, filters, and the photo grid or list (SRCH-1 to SRCH-5). */
export default function ItemsPage({ searchParams }: PageProps<"/items">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 p-4 pb-10">
      <header className="flex items-center justify-between pt-2">
        <h1 className="text-xl font-semibold">Stash</h1>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/capture" className="font-medium underline">
            Add an item
          </Link>
          <Link href="/" className="text-zinc-600 underline dark:text-zinc-400">
            Home
          </Link>
        </div>
      </header>
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <Browser searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Browser({ searchParams }: { searchParams: PageProps<"/items">["searchParams"] }) {
  const { type } = await searchParams;
  const supabase = await createClient();
  const [itemTypes, registry] = await Promise.all([getItemTypes(supabase), loadRegistry(supabase)]);
  const { items, context, locations } = await loadStash(supabase, itemTypes, (s) => registry.displayStatus(s).value);
  const statusOptions = registry.statuses().map((s) => ({ value: s.value, label: s.label }));
  // The active stash: available, plus allocated when the add-on shows it.
  const active = statusOptions.map((s) => s.value).filter((s) => (activeStatuses as readonly string[]).includes(s));
  const initialType = itemTypes.find((t) => t.key === type) ?? null;

  return (
    <StashBrowser
      items={items}
      context={context}
      itemTypes={itemTypes.map((t) => ({ id: t.id, key: t.key, label: t.label }))}
      statusOptions={statusOptions}
      activeStatuses={active}
      locations={locations}
      initialTypeId={initialType?.id ?? null}
    />
  );
}
