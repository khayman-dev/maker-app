import type { Metadata } from "next";
import { Suspense } from "react";
import { ButtonLink } from "@/components/Button";
import { Screen, ScreenHeader } from "@/components/Screen";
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
    <Screen width="wide">
      <ScreenHeader
        title="Stash"
        actions={
          <>
            <ButtonLink href="/capture" variant="secondary" size="small">
              Add an item
            </ButtonLink>
            <ButtonLink href="/" variant="quiet">
              Home
            </ButtonLink>
          </>
        }
      />
      <Suspense fallback={<p className="text-subtle">Loading…</p>}>
        <Browser searchParams={searchParams} />
      </Suspense>
    </Screen>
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
