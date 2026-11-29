"use client";

import Link from "next/link";
import { Button, ButtonLink } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { Checkbox, Select, TextInput, labelClass } from "@/components/Field";
import { PhotoTile } from "@/components/PhotoTile";
import { Segmented } from "@/components/Segmented";
import { useMemo, useState } from "react";
import { itemTitle } from "@/core/items/title";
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

const heading = labelClass + " mb-2";
const viewOptions = [
  { value: "grid", label: "Grid" },
  { value: "list", label: "List" },
] as const;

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
  const titleFor = (item: SearchItem) =>
    itemTitle(item, typeLabel(item.itemTypeId), context.definitions[item.itemTypeId] ?? [], context.lists);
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
    <Checkbox
      className="mt-1"
      checked={filters.includeBlank.includes(field)}
      onChange={() => toggleBlank(field)}
      label={`Also show items with no ${label}`}
    />
  );

  return (
    <>
      <TextInput
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search, such as blue cotton or midi dress"
        aria-label="Search your stash"
        enterKeyHint="search"
      />

      <nav aria-label="Item type" className="-mx-gutter flex gap-2 overflow-x-auto px-gutter pb-1">
        <Chip kind="pressed" size="medium" selected={!filters.itemTypeId} onClick={() => chooseType(null)}>
          All
        </Chip>
        {itemTypes.map((t) => (
          <Chip key={t.id} kind="pressed" size="medium" selected={filters.itemTypeId === t.id} onClick={() => chooseType(t.id)}>
            {t.label}
          </Chip>
        ))}
      </nav>

      <div className="flex items-center justify-between gap-2">
        <Button variant="secondary" size="small" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}>
          Filters{filterCount > 0 ? ` (${filterCount})` : ""} {showFilters ? "▴" : "▾"}
        </Button>
        <Segmented label="View" options={viewOptions} value={shownView} onChange={setView} />
      </div>

      {showFilters && (
        <section aria-label="Filters" className="flex flex-col gap-5 rounded-xl border border-line-soft p-4">
          <div>
            <h2 className={heading}>Status</h2>
            <div className="flex flex-wrap gap-2">
              {statusOptions.map((s) => {
                const on = filters.statuses.includes(s.value);
                return (
                  <Chip
                    key={s.value}
                    selected={on}
                    onClick={() =>
                      set({ statuses: on ? filters.statuses.filter((x) => x !== s.value) : [...filters.statuses, s.value] })
                    }
                  >
                    {s.label}
                  </Chip>
                );
              })}
            </div>
            <p className="mt-1 text-caption text-subtle">None chosen shows every status.</p>
          </div>

          <div>
            <label htmlFor="filter-location" className={heading + " block"}>
              Storage location
            </label>
            <Select
              id="filter-location"
              value={filters.location ?? ""}
              onChange={(e) => set({ location: e.target.value === "" ? null : e.target.value })}
            >
              <option value="">Any location</option>
              {locations.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </Select>
            {filters.location !== null && blankBox("location", "location")}
          </div>

          <div>
            <label htmlFor="filter-age" className={heading + " block"}>
              Date acquired
            </label>
            <Select
              id="filter-age"
              value={filters.olderThanYears ?? ""}
              onChange={(e) => set({ olderThanYears: e.target.value === "" ? null : Number(e.target.value) })}
            >
              <option value="">Any time</option>
              {ageOptions.map((y) => (
                <option key={y} value={y}>
                  More than {y} {y === 1 ? "year" : "years"} ago
                </option>
              ))}
            </Select>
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
                      <Chip
                        key={o.id}
                        selected={on}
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
                      </Chip>
                    );
                  })}
                </div>
                {chosen.length > 0 && blankBox(d.key, d.label.toLowerCase())}
              </div>
            );
          })}
          {!filters.itemTypeId && (
            <p className="text-small text-subtle">Choose an item type above to filter by its details, such as fiber or color.</p>
          )}
        </section>
      )}

      <div className="flex min-h-tap items-center justify-between text-small text-subtle">
        <p>{results.length === 1 ? "1 item" : `${results.length} items`}</p>
        {searching && (
          <Button variant="quiet" size="small" onClick={clearAll} className="-mr-1">
            Clear search and filters
          </Button>
        )}
      </div>

      {results.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-4 text-center">
          <p className="text-muted">
            {searching ? "Nothing matches." : items.length === 0 ? "Nothing in your stash yet." : "Nothing here yet."}
          </p>
          {!searching && (
            <ButtonLink href="/capture">Add an item</ButtonLink>
          )}
        </div>
      ) : shownView === "grid" ? (
        <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 md:grid-cols-5">
          {results.map((item) => (
            <li key={item.id}>
              <Link href={`/items/${item.id}`} className="block" aria-label={titleFor(item)}>
                <PhotoTile src={item.thumbnailUrl} alt="" placeholder={titleFor(item)} corners="small" />
                {item.name && <span className="mt-1 block truncate text-caption">{item.name}</span>}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="flex flex-col divide-y divide-line-soft">
          {results.map((item) => {
            const details = keyDetails(item, context);
            return (
              <li key={item.id}>
                <Link href={`/items/${item.id}`} className="flex gap-3 py-2.5">
                  <div className="w-20 shrink-0">
                    <PhotoTile src={item.thumbnailUrl} alt="" corners="small" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{titleFor(item)}</p>
                    <p className="truncate text-small text-muted">
                      {[typeLabel(item.itemTypeId), ...details].join(" · ")}
                    </p>
                    <p className="truncate text-small text-subtle">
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
