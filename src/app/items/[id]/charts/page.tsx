import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ButtonLink } from "@/components/Button";
import { Screen, ScreenHeader } from "@/components/Screen";
import { brand } from "@/config/brand";
import { getAttributeDefinitions, getLists } from "@/core/attributes/load";
import { chartsFromAttributes } from "@/core/capture/patternRead";
import { getItemTypes } from "@/core/capture/itemTypes";
import { getItem } from "@/core/items/browse";
import { itemTitle } from "@/core/items/title";
import { createClient } from "@/lib/supabase/server";
import { ChartEditor } from "./ChartEditor";

export const metadata: Metadata = {
  title: `Edit charts · ${brand.displayName}`,
};

/**
 * Edit a pattern's whole charts (CAP-6, decision 0014). Computer only: the
 * grid needs a wide screen, so a phone gets a note instead (product owner,
 * 2026-11-29).
 */
export default function EditChartsPage({ params }: PageProps<"/items/[id]/charts">) {
  return (
    <Screen width="full">
      <Suspense fallback={<p className="text-subtle">Loading…</p>}>
        <Editor params={params} />
      </Suspense>
    </Screen>
  );
}

async function Editor({ params }: { params: PageProps<"/items/[id]/charts">["params"] }) {
  const { id } = await params;
  await connection();
  const supabase = await createClient();
  const [item, itemTypes] = await Promise.all([getItem(supabase, id), getItemTypes(supabase)]);
  if (!item) notFound();
  const saved = chartsFromAttributes(item.attributes);
  if (!saved) notFound();

  const type = itemTypes.find((t) => t.id === item.itemTypeId);
  const definitions = type ? await getAttributeDefinitions(supabase, type.id) : [];
  const listKeys = [
    ...new Set(
      definitions.flatMap((d) => [
        ...(d.listKey ? [d.listKey] : []),
        ...(typeof d.config.measurement_type_list === "string" ? [d.config.measurement_type_list] : []),
      ]),
    ),
  ];
  const lists = await getLists(supabase, listKeys, item.collectionTypeId);
  const title = itemTitle(item, type?.label ?? "item", definitions, lists);

  return (
    <>
      <ScreenHeader
        leading={
          <ButtonLink href={`/items/${item.id}`} variant="quiet" className="-ml-2">
            ‹ {title}
          </ButtonLink>
        }
      />
      <h1 className="text-title">Edit charts</h1>
      <p className="text-body text-muted md:hidden">
        Charts are edited on a computer, where the whole chart fits beside the sleeve photos. Open this pattern in a
        browser on your computer.
      </p>
      <div className="hidden md:block">
        <ChartEditor
          key={crypto.randomUUID()}
          itemId={item.id}
          attributes={item.attributes}
          charts={saved.charts}
          marks={saved.marks}
          lists={lists}
          photos={item.photos.flatMap((p) => (p.url ? [p.url] : []))}
        />
      </div>
    </>
  );
}
