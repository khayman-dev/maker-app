import type { AttributeDefinition, Lists } from "@/core/attributes/types";
import { formatAttribute } from "@/core/attributes/values";
import { formatDateAcquired } from "@/core/items/dates";

/**
 * Keyword search and filters over the stash (SRCH-1, SRCH-2, SRCH-5).
 * Pure TypeScript with no database calls, so it runs on the phone, online
 * now and offline on the local copy from M6 (architecture Section 8).
 */

/** An item as search sees it. */
export type SearchItem = {
  id: string;
  name: string | null;
  itemTypeId: string;
  /** The status as shown. Allocated shows as available with the add-on off (MOD-5). */
  status: string;
  storageLocation: string | null;
  dateAcquired: string | null;
  dateAcquiredPrecision: string | null;
  notes: string | null;
  /** Text of each spoken description recorded for the item (VOICE-6). */
  spokenTexts: string[];
  attributes: Record<string, unknown>;
  createdAt: string;
  thumbnailUrl: string | null;
};

/** What search needs to know about item types and their attributes. */
export type SearchContext = {
  typeLabels: Record<string, string>;
  definitions: Record<string, AttributeDefinition[]>;
  lists: Lists;
};

export type Filters = {
  /** Item type, or none for all types. */
  itemTypeId: string | null;
  /** Statuses to show. Empty shows all. */
  statuses: string[];
  /** A storage location, or none for any. */
  location: string | null;
  /** Only items acquired more than this many years ago, or none. */
  olderThanYears: number | null;
  /** Attribute filters for the chosen type: list values, any of which match. */
  attributes: Record<string, string[]>;
  /** Fields whose filter should also include items where they're blank (SRCH-5). */
  includeBlank: string[];
};

export const emptyFilters = (statuses: string[]): Filters => ({
  itemTypeId: null,
  statuses,
  location: null,
  olderThanYears: null,
  attributes: {},
  includeBlank: [],
});

/** Lowercase, without accents, and with hyphens and slashes as spaces. */
export function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[-_/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Everything a keyword can match: name, type, notes, location, spoken
 * description text, and every attribute as shown (list labels, measurement
 * text), with the attribute's own name, so "print" finds fabrics that have a
 * print recorded (SRCH-1).
 */
export function searchText(item: SearchItem, context: SearchContext): string {
  const parts = [item.name, item.notes, item.storageLocation, context.typeLabels[item.itemTypeId], ...item.spokenTexts];
  for (const def of context.definitions[item.itemTypeId] ?? []) {
    const shown = formatAttribute(def, item.attributes[def.key], context.lists);
    if (shown) parts.push(def.label, shown);
  }
  return normalize(parts.filter(Boolean).join(" "));
}

/** Whether every word of the query appears in the item (SRCH-1). */
export function matchesQuery(text: string, query: string): boolean {
  const words = normalize(query).split(" ").filter(Boolean);
  return words.every((word) => text.includes(word));
}

const yearsAgo = (years: number, today: Date) => {
  const d = new Date(Date.UTC(today.getUTCFullYear() - years, today.getUTCMonth(), today.getUTCDate()));
  return d.toISOString().slice(0, 10);
};

/** The latest day an item could have been acquired, given its precision. */
function latestPossibleDay(date: string, precision: string | null): string {
  const [y, m] = date.split("-").map(Number);
  if (precision === "year") return `${y}-12-31`;
  if (precision === "month") {
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return `${date.slice(0, 7)}-${String(last).padStart(2, "0")}`;
  }
  return date;
}

function listValues(stored: unknown): string[] {
  const values = Array.isArray(stored) ? stored : stored == null ? [] : [stored];
  return values.flatMap((v) => {
    if (typeof v === "string") return [v];
    if (v && typeof v === "object" && "label" in v && typeof v.label === "string") return [v.label];
    return [];
  });
}

/**
 * Whether an item passes the filters (SRCH-2, SRCH-5). Today's date is
 * read only when a date filter is set, so rendering doesn't depend on it.
 */
export function matchesFilters(item: SearchItem, filters: Filters, today?: Date): boolean {
  const blankOk = (field: string) => filters.includeBlank.includes(field);

  if (filters.itemTypeId && item.itemTypeId !== filters.itemTypeId) return false;
  if (filters.statuses.length > 0 && !filters.statuses.includes(item.status)) return false;

  if (filters.location !== null) {
    const location = item.storageLocation?.trim() ?? "";
    if (location === "") {
      if (!blankOk("location")) return false;
    } else if (normalize(location) !== normalize(filters.location)) return false;
  }

  if (filters.olderThanYears !== null) {
    if (!item.dateAcquired) {
      if (!blankOk("dateAcquired")) return false;
    } else if (latestPossibleDay(item.dateAcquired, item.dateAcquiredPrecision) >= yearsAgo(filters.olderThanYears, today ?? new Date())) {
      return false;
    }
  }

  for (const [key, wanted] of Object.entries(filters.attributes)) {
    if (wanted.length === 0) continue;
    const have = listValues(item.attributes[key]);
    if (have.length === 0) {
      if (!blankOk(key)) return false;
    } else if (!have.some((v) => wanted.includes(v))) return false;
  }
  return true;
}

/** Search and filter the stash. Keeps the order given (newest first). */
export function searchItems(
  items: SearchItem[],
  query: string,
  filters: Filters,
  context: SearchContext,
  today?: Date,
): SearchItem[] {
  const q = query.trim();
  return items.filter((item) => matchesFilters(item, filters, today) && (q === "" || matchesQuery(searchText(item, context), q)));
}

/** The first few attributes with values, for a result row (SRCH-3). */
export function keyDetails(item: SearchItem, context: SearchContext, count = 3): string[] {
  const shown: string[] = [];
  for (const def of context.definitions[item.itemTypeId] ?? []) {
    const value = formatAttribute(def, item.attributes[def.key], context.lists);
    if (value) shown.push(value);
    if (shown.length >= count) break;
  }
  const acquired = formatDateAcquired(item.dateAcquired, item.dateAcquiredPrecision);
  if (shown.length < count && acquired) shown.push(`Acquired ${acquired}`);
  return shown;
}
