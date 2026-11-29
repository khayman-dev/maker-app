import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { loadRegistry } from "@/app/addons";
import { brand } from "@/config/brand";
import { getAttributeDefinitions, getLists } from "@/core/attributes/load";
import { editableDefinitions, toFormValue } from "@/core/attributes/values";
import { getItemTypes } from "@/core/capture/itemTypes";
import { getItem } from "@/core/items/browse";
import { dateFormValue, type DatePrecision } from "@/core/items/dates";
import { getStorageLocations, type ItemForm } from "@/core/items/editItem";
import { createClient } from "@/lib/supabase/server";
import { EditItemForm } from "./EditItemForm";

export const metadata: Metadata = {
  title: `Edit item · ${brand.displayName}`,
};

/** Edit an item's shared fields, or delete it (STASH-1, STASH-2). */
export default function EditItemPage({ params }: PageProps<"/items/[id]/edit">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-4 pb-10">
      <Suspense fallback={<p className="pt-2 text-zinc-500">Loading…</p>}>
        <Editor params={params} />
      </Suspense>
    </main>
  );
}

async function Editor({ params }: { params: PageProps<"/items/[id]/edit">["params"] }) {
  const { id } = await params;
  await connection();
  const supabase = await createClient();
  const [item, itemTypes, registry, locations] = await Promise.all([
    getItem(supabase, id),
    getItemTypes(supabase),
    loadRegistry(supabase),
    getStorageLocations(supabase),
  ]);
  if (!item) notFound();
  const type = itemTypes.find((t) => t.id === item.itemTypeId);
  if (!type) notFound();

  const definitions = editableDefinitions(await getAttributeDefinitions(supabase, type.id));
  const listKeys = [...new Set(definitions.flatMap((d) => (d.listKey ? [d.listKey] : [])))];
  const lists = await getLists(supabase, listKeys, item.collectionTypeId);
  const attributeForm = Object.fromEntries(definitions.map((d) => [d.key, toFormValue(d, item.attributes[d.key])]));

  // Statuses the registry offers (core, plus any add-on's) that this item
  // type allows. Patterns have no "used" (INV-5).
  const statusOptions = registry.statuses().filter((s) => type.allowedStatuses.includes(s.value));
  // A status not on offer, such as allocated with the add-on off, shows
  // as available (MOD-5) and stays saved as it is unless changed.
  const status = statusOptions.some((s) => s.value === item.status)
    ? item.status
    : registry.displayStatus(item.status).value;

  const precision = (item.dateAcquiredPrecision ?? "year") as DatePrecision;
  const form: ItemForm = {
    name: item.name ?? "",
    storageLocation: item.storageLocation ?? "",
    datePrecision: precision,
    dateValue: dateFormValue(item.dateAcquired, item.dateAcquiredPrecision),
    status,
    remaining: item.remainingText ?? "",
    notes: item.notes ?? "",
  };

  return (
    <>
      <header className="flex items-center justify-between pt-2">
        <h1 className="text-xl font-semibold">Edit {type.label.toLowerCase()}</h1>
        <Link href={`/items/${item.id}`} className="text-sm text-zinc-600 underline dark:text-zinc-400">
          Cancel
        </Link>
      </header>
      {/* A new key on every visit gives a fresh form with the saved values.
          Next.js keeps screens you leave and shows them as they were, which
          left the button on "Saving…" when coming back. */}
      <EditItemForm
        key={crypto.randomUUID()}
        itemId={item.id}
        typeLabel={type.label}
        initial={form}
        savedName={item.name}
        initialPhotos={item.photos.map((p) => ({
          id: p.id,
          position: p.position,
          storagePath: p.storagePath,
          thumbnailPath: p.thumbnailPath,
          src: p.thumbnailUrl,
        }))}
        statusOptions={statusOptions}
        isConsumable={type.isConsumable}
        locations={locations}
        collectionTypeId={item.collectionTypeId}
        definitions={definitions}
        initialLists={lists}
        initialAttributes={attributeForm}
        savedAttributes={item.attributes}
      />
    </>
  );
}
