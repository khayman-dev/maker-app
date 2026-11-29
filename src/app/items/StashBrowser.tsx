"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  emptyFilters,
  keyDetails,
  searchItems,
  type Filters,
  type SearchContext,
  type SearchItem,
} from "@/core/search/search";

type Option = { value: string; label: string };

type Props = {
  items: SearchItem[];
  context: SearchContext;
  itemTypes: { id: string; key: string; label: string }[];
  statusOptions: Option[];
  /** Statuses in the active stash, shown by default (requirements Section 5). */
  activeStatuses: string[];
  locations: string[];
  initialTypeId: string | null;
};

const ageOptions = [1, 2, 5, 10];

const chip = (on: boolean) =>
  `shrink-0 rounded-full border px-4 py-2 text-sm ${
    on
      ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
      : "border-zinc-300 dark:border-zinc-700"
  }`;
const smallChip = (on: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm ${
    on
      ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
      : "border-zinc-300 dark:border-zinc-700"
  }`;
const select =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base dark:border-zinc-700 dark:bg-zinc-900";
const heading = "mb-2 text-sm font-medium text-zinc-600 dark:text-zinc-400";

/**
 * Search, filter, and browse the stash (SRCH-1 to SRCH-5). Runs on the
 * phone over the loaded stash, so results change as you type.
 */
export function StashBrowser({ items, context, itemTypes, statusOptions, activeStatuses, locations, initialTypeId }: Props) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filters>({ ...emptyFilters(activeStatuses), itemTypeId: initialTypeId });
  const [showFilters, setShowFilters] = useState(false);
  const [view, setView] = useState<"grid" | "list" | null>(null);

  const results = useMemo(() => searchItems(items, query, filters, context), [items, query, filters, context]);

  const set = (changes: Partial<Filters>) => setFilters((f) => ({ ...f, ...changes }));
  const toggleBlank = (field: string) =>
    set({
      includeBlank: filters.includeBlank.includes(field)
        ? filters.includeBlank.filter((f) => f !== field)
        : [...filters.includeBlank, field],
    });

  const sameStatuses =
    filters.statuses.length === activeStatuses.length && activeStatuses.every((s) => filters.statuses.includes(s));
  const attributeFilterCount = Object.values(filters.attributes).filter((v) => v.length > 0).length;
  const filterCount =
    (sameStatuses ? 0 : 1) + (filters.location !== null ? 1 : 0) + (filters.olderThanYears !== null ? 1 : 0) + attributeFilterCount;
  const searching = query.trim() !== "" || filterCount > 0;
  // A list shows each result's details (SRCH-3); the grid suits browsing by photo (SRCH-4).
  const shownView = view ?? (searching ? "list" : "grid");

  const listDefinitions = filters.itemTypeId
    ? (context.definitions[filters.itemTypeId] ?? []).filter((d) => d.dataType === "list" && d.listKey)
    : [];
  const typeLabel = (id: string) => context.typeLabels[id] ?? "item";
  const titleFor = (item: SearchItem) => item.name ?? `Rough ${typeLabel(item.itemTypeId).toLowerCase()}`;
  const statusLabel = (value: string) => statusOptions.find((s) => s.value === value)?.label ?? value;

  function chooseType(id: string | null) {
    // Attribute filters belong to one type, so clear them when the type changes.
    setFilters((f) => ({ ...f, itemTypeId: id, attributes: {}, includeBlank: f.includeBlank.filter((b) => b === "location" || b === "dateAcquired") }));
  }

  function clearAll() {
    setQuery("");
    setFilters({ ...emptyFilters(activeStatuses), itemTypeId: filters.itemTypeId });
  }

  const blankBox = (field: string, label: string) => (
    <label className="mt-2 flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        className="h-5 w-5"
        checked={filters.includeBlank.includes(field)}
        onChange={() => toggleBlank(field)}
      />
      Also show items with no {label}
    </label>
  );

  return (
    <>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search, such as blue cotton or midi dress"
        aria-label="Search your stash"
        className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-base dark:border-zinc-700 dark:bg-zinc-900"
        enterKeyHint="search"
      />

      <nav aria-label="Item type" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <button type="button" className={chip(!filters.itemTypeId)} aria-pressed={!filters.itemTypeId} onClick={() => chooseType(null)}>
          All
        </button>
        {itemTypes.map((t) => (
          <button
            key={t.id}
            type="button"
            className={chip(filters.itemTypeId === t.id)}
            aria-pressed={filters.itemTypeId === t.id}
            onClick={() => chooseType(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setShowFilters((s) => !s)}
          aria-expanded={showFilters}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium dark:border-zinc-700"
        >
          Filters{filterCount > 0 ? ` (${filterCount})` : ""} {showFilters ? "▴" : "▾"}
        </button>
        <div className="flex rounded-lg bg-zinc-100 p-1 text-sm dark:bg-zinc-800" role="radiogroup" aria-label="View">
          {(["grid", "list"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={shownView === v}
              onClick={() => setView(v)}
              className={`rounded-md px-3 py-1.5 ${shownView === v ? "bg-white font-medium shadow-sm dark:bg-zinc-700" : "text-zinc-600 dark:text-zinc-400"}`}
            >
              {v === "grid" ? "Grid" : "List"}
            </button>
          ))}
        </div>
      </div>

      {showFilters && (
        <section aria-label="Filters" className="flex flex-col gap-5 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
          <div>
            <h2 className={heading}>Status</h2>
            <div className="flex flex-wrap gap-2">
              {statusOptions.map((s) => {
                const on = filters.statuses.includes(s.value);
                return (
                  <button
                    key={s.value}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    className={smallChip(on)}
                    onClick={() =>
                      set({ statuses: on ? filters.statuses.filter((x) => x !== s.value) : [...filters.statuses, s.value] })
                    }
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1 text-xs text-zinc-500">None chosen shows every status.</p>
          </div>

          <div>
            <label htmlFor="filter-location" className={heading + " block"}>
              Storage location
            </label>
            <select
              id="filter-location"
              className={select}
              value={filters.location ?? ""}
              onChange={(e) => set({ location: e.target.value === "" ? null : e.target.value })}
            >
              <option value="">Any location</option>
              {locations.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            {filters.location !== null && blankBox("location", "location")}
          </div>

          <div>
            <label htmlFor="filter-age" className={heading + " block"}>
              Date acquired
            </label>
            <select
              id="filter-age"
              className={select}
              value={filters.olderThanYears ?? ""}
              onChange={(e) => set({ olderThanYears: e.target.value === "" ? null : Number(e.target.value) })}
            >
              <option value="">Any time</option>
              {ageOptions.map((y) => (
                <option key={y} value={y}>
                  More than {y} {y === 1 ? "year" : "years"} ago
                </option>
              ))}
            </select>
            {filters.olderThanYears !== null && blankBox("dateAcquired", "date")}
          </div>

          {listDefinitions.map((d) => {
            const chosen = filters.attributes[d.key] ?? [];
            return (
              <div key={d.key}>
                <h2 className={heading}>{d.label}</h2>
                <div className="flex flex-wrap gap-2">
                  {(context.lists[d.listKey ?? ""] ?? []).map((o) => {
                    const on = chosen.includes(o.value);
                    return (
                      <button
                        key={o.id}
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        className={smallChip(on)}
                        onClick={() =>
                          set({
                            attributes: {
                              ...filters.attributes,
                              [d.key]: on ? chosen.filter((v) => v !== o.value) : [...chosen, o.value],
                            },
                          })
                        }
                      >
                        {o.label}
                      </button>
                    );
                  })}
                </div>
                {chosen.length > 0 && blankBox(d.key, d.label.toLowerCase())}
              </div>
            );
          })}
          {!filters.itemTypeId && (
            <p className="text-sm text-zinc-500">Choose an item type above to filter by its details, such as fiber or color.</p>
          )}
        </section>
      )}

      <div className="flex items-center justify-between text-sm text-zinc-500">
        <p>{results.length === 1 ? "1 item" : `${results.length} items`}</p>
        {searching && (
          <button type="button" onClick={clearAll} className="underline">
            Clear search and filters
          </button>
        )}
      </div>

      {results.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-4 text-center">
          <p className="text-zinc-600 dark:text-zinc-400">
            {searching ? "Nothing matches." : items.length === 0 ? "Nothing in your stash yet." : "Nothing here yet."}
          </p>
          {!searching && (
            <Link href="/capture" className="rounded-xl bg-zinc-900 px-6 py-3 font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">
              Add an item
            </Link>
          )}
        </div>
      ) : shownView === "grid" ? (
        <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 md:grid-cols-5">
          {results.map((item) => (
            <li key={item.id}>
              <Link href={`/items/${item.id}`} className="block" aria-label={titleFor(item)}>
                {item.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.thumbnailUrl} alt="" loading="lazy" className="aspect-square w-full rounded-lg bg-zinc-100 object-cover dark:bg-zinc-800" />
                ) : (
                  <div className="flex aspect-square w-full items-center justify-center rounded-lg bg-zinc-100 p-2 text-center text-xs text-zinc-500 dark:bg-zinc-800">
                    {titleFor(item)}
                  </div>
                )}
                {item.name && <span className="mt-1 block truncate text-xs">{item.name}</span>}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
          {results.map((item) => {
            const details = keyDetails(item, context);
            return (
              <li key={item.id}>
                <Link href={`/items/${item.id}`} className="flex gap-3 py-2.5">
                  {item.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.thumbnailUrl} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-lg bg-zinc-100 object-cover dark:bg-zinc-800" />
                  ) : (
                    <div className="h-20 w-20 shrink-0 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{titleFor(item)}</p>
                    <p className="truncate text-sm text-zinc-600 dark:text-zinc-400">
                      {[typeLabel(item.itemTypeId), ...details].join(" · ")}
                    </p>
                    <p className="truncate text-sm text-zinc-500">
                      {statusLabel(item.status)}
                      {item.storageLocation ? ` · ${item.storageLocation}` : ""}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
