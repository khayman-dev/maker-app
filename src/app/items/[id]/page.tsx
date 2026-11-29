import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { loadRegistry } from "@/app/addons";
import { brand } from "@/config/brand";
import { getAttributeDefinitions, getLists } from "@/core/attributes/load";
import { formatAttribute } from "@/core/attributes/values";
import { getItemTypes } from "@/core/capture/itemTypes";
import { getItem } from "@/core/items/browse";
import { formatDateAcquired } from "@/core/items/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: `Item · ${brand.displayName}`,
};

/** One item and all its photos. Read-only until item edit arrives. */
export default function ItemPage({ params }: PageProps<"/items/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-4 pb-10">
      <header className="flex items-center justify-between pt-2">
        <Link href="/items" className="text-sm text-zinc-600 underline dark:text-zinc-400">
          ‹ Stash
        </Link>
      </header>
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <ItemDetailView params={params} />
      </Suspense>
    </main>
  );
}

async function ItemDetailView({ params }: { params: PageProps<"/items/[id]">["params"] }) {
  const { id } = await params;
  const supabase = await createClient();
  const [item, itemTypes, registry] = await Promise.all([
    getItem(supabase, id),
    getItemTypes(supabase),
    loadRegistry(supabase),
  ]);
  if (!item) notFound();

  const type = itemTypes.find((t) => t.id === item.itemTypeId);
  // The registry decides how a status shows. With the add-on off,
  // allocated shows as available (MOD-5).
  const status = registry.displayStatus(item.status);
  const title = item.name ?? `Rough ${(type?.label ?? "item").toLowerCase()}`;
  const added = new Date(item.createdAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const definitions = type ? await getAttributeDefinitions(supabase, type.id) : [];
  const lists = await getLists(
    supabase,
    [...new Set(definitions.flatMap((d) => (d.listKey ? [d.listKey] : [])))],
    item.collectionTypeId,
  );
  const attributeRows: [string, string | null, string | null][] = definitions.map((d) => {
    const shown = formatAttribute(d, item.attributes[d.key], lists);
    const raw = item.attributes[d.key];
    return [d.label, shown, d.dataType === "url" && typeof raw === "string" ? raw : null];
  });

  const acquired = formatDateAcquired(item.dateAcquired, item.dateAcquiredPrecision);
  const details: [string, string | null][] = [
    ["Location", item.storageLocation],
    ["Acquired", acquired],
    ["Remaining", item.remainingText],
  ];

  return (
    <article className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="text-sm text-zinc-500">
            {type?.label} · {status.label} · Added {added}
          </p>
        </div>
        <Link
          href={`/items/${item.id}/edit`}
          className="shrink-0 rounded-xl border border-zinc-300 px-4 py-2 font-medium dark:border-zinc-700"
        >
          Edit
        </Link>
      </div>

      {attributeRows.some(([, v]) => v) && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          {attributeRows.map(([label, value, href]) =>
            value ? (
              <div key={label} className="contents">
                <dt className="text-sm text-zinc-500">{label}</dt>
                <dd className="min-w-0 break-words">
                  {href ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="underline">
                      {value}
                    </a>
                  ) : (
                    value
                  )}
                </dd>
              </div>
            ) : null,
          )}
        </dl>
      )}

      {details.some(([, v]) => v) && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          {details.map(([label, value]) =>
            value ? (
              <div key={label} className="contents">
                <dt className="text-sm text-zinc-500">{label}</dt>
                <dd>{value}</dd>
              </div>
            ) : null,
          )}
        </dl>
      )}
      {item.notes && <p className="whitespace-pre-line">{item.notes}</p>}

      {item.photos.length > 0 ? (
        <div className="flex flex-col gap-2">
          {item.photos.map((photo, index) =>
            photo.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={photo.id}
                src={photo.url}
                alt={`Photo ${index + 1} of ${item.photos.length}`}
                width={photo.width ?? undefined}
                height={photo.height ?? undefined}
                className="h-auto w-full rounded-xl bg-zinc-100 dark:bg-zinc-800"
              />
            ) : null,
          )}
        </div>
      ) : (
        <p className="text-zinc-500">No photos.</p>
      )}

    </article>
  );
}
