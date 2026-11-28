import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { brand } from "@/config/brand";
import { getItemTypes } from "@/core/capture/itemTypes";
import { getGridItems } from "@/core/items/browse";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: `Stash · ${brand.displayName}`,
};

/** Photo grid of the active stash, by item type (SRCH-4). */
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
        <Grid searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Grid({ searchParams }: { searchParams: PageProps<"/items">["searchParams"] }) {
  const { type } = await searchParams;
  const typeKey = typeof type === "string" ? type : undefined;
  const supabase = await createClient();
  const itemTypes = await getItemTypes(supabase);
  const selected = itemTypes.find((t) => t.key === typeKey);
  const items = await getGridItems(supabase, { itemTypeId: selected?.id });
  const typeLabel = new Map(itemTypes.map((t) => [t.id, t.label]));

  const chip = (active: boolean) =>
    `shrink-0 rounded-full border px-4 py-2 text-sm ${
      active
        ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
        : "border-zinc-300 dark:border-zinc-700"
    }`;

  return (
    <>
      <nav aria-label="Item type" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Link href="/items" className={chip(!selected)} aria-current={!selected ? "page" : undefined}>
          All
        </Link>
        {itemTypes.map((t) => (
          <Link
            key={t.id}
            href={`/items?type=${t.key}`}
            className={chip(selected?.id === t.id)}
            aria-current={selected?.id === t.id ? "page" : undefined}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <p className="text-sm text-zinc-500">
        {items.length === 1 ? "1 item" : `${items.length} items`}
        {selected ? ` · ${selected.label}` : ""}
      </p>

      {items.length === 0 ? (
        <div className="mt-8 flex flex-col items-center gap-4 text-center">
          <p className="text-zinc-600 dark:text-zinc-400">
            {selected ? `No ${selected.label.toLowerCase()} yet.` : "Nothing in your stash yet."}
          </p>
          <Link
            href="/capture"
            className="rounded-xl bg-zinc-900 px-6 py-3 font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
          >
            Add an item
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 md:grid-cols-5">
          {items.map((item) => {
            const label = item.name ?? `Rough ${(typeLabel.get(item.itemTypeId) ?? "item").toLowerCase()}`;
            return (
              <li key={item.id}>
                <Link href={`/items/${item.id}`} className="block" aria-label={label}>
                  {item.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.thumbnailUrl}
                      alt=""
                      loading="lazy"
                      className="aspect-square w-full rounded-lg bg-zinc-100 object-cover dark:bg-zinc-800"
                    />
                  ) : (
                    <div className="flex aspect-square w-full items-center justify-center rounded-lg bg-zinc-100 p-2 text-center text-xs text-zinc-500 dark:bg-zinc-800">
                      {label}
                    </div>
                  )}
                  {item.name && <span className="mt-1 block truncate text-xs">{item.name}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
