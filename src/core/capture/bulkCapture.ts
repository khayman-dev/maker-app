/**
 * Bulk capture (CAP-8, CAP-9): the user picks an item type, then takes
 * photos one after another. Each photo becomes a rough record, saved in the
 * background while the user keeps going. For patterns, the front and back
 * of each sleeve make one item: the first photo is the front, the next the
 * back, and the user can skip the back. Pure functions over the screen's
 * state, so the order of saving can be tested.
 */

export type BulkStatus = "waiting" | "saving" | "saved" | "failed";

export type BulkItem<P> = {
  /** A key for the screen, not the saved item's id. */
  key: string;
  /** The photos, in order: a sleeve's front, then back. Dropped once saved, to free memory. */
  photos: P[];
  /** How many photos it has, kept after the photos are dropped. */
  photoCount: number;
  status: BulkStatus;
  error: string | null;
  /** The saved item's id. */
  itemId: string | null;
};

export type BulkState<P> = {
  /** For patterns: a front waiting for its back. */
  front: P | null;
  /** Items in the order taken. */
  items: BulkItem<P>[];
};

export function startBulk<P>(): BulkState<P> {
  return { front: null, items: [] };
}

function queued<P>(key: string, photos: P[]): BulkItem<P> {
  return { key, photos, photoCount: photos.length, status: "waiting", error: null, itemId: null };
}

/**
 * A photo taken. With fronts and backs, the first photo waits as a front
 * and the next one joins it as its back; otherwise each photo is an item.
 */
export function addPhoto<P>(state: BulkState<P>, photo: P, key: string, frontAndBack: boolean): BulkState<P> {
  if (!frontAndBack) return { ...state, items: [...state.items, queued(key, [photo])] };
  if (state.front === null) return { ...state, front: photo };
  return { front: null, items: [...state.items, queued(key, [state.front, photo])] };
}

/** The user skipped the back: the front is saved on its own. */
export function skipBack<P>(state: BulkState<P>, key: string): BulkState<P> {
  if (state.front === null) return state;
  return { front: null, items: [...state.items, queued(key, [state.front])] };
}

/** The user retook the front: it's dropped. */
export function dropFront<P>(state: BulkState<P>): BulkState<P> {
  return { ...state, front: null };
}

/** The next item to save, one at a time, in the order taken. Null while one is saving. */
export function nextToSave<P>(state: BulkState<P>): BulkItem<P> | null {
  if (state.items.some((i) => i.status === "saving")) return null;
  return state.items.find((i) => i.status === "waiting") ?? null;
}

function update<P>(state: BulkState<P>, key: string, change: Partial<BulkItem<P>>): BulkState<P> {
  return { ...state, items: state.items.map((i) => (i.key === key ? { ...i, ...change } : i)) };
}

export const markSaving = <P>(state: BulkState<P>, key: string) => update(state, key, { status: "saving", error: null });

/** Saved: its photos are dropped, since they're uploaded. */
export const markSaved = <P>(state: BulkState<P>, key: string, itemId: string) =>
  update(state, key, { status: "saved", itemId, photos: [] });

/** Not saved: its photos stay, so it can be tried again (CAP-7). */
export const markFailed = <P>(state: BulkState<P>, key: string, error: string) => update(state, key, { status: "failed", error });

export const retry = <P>(state: BulkState<P>, key: string) => update(state, key, { status: "waiting", error: null });

/** Counts for the screen. `unsaved` is anything not yet saved, including a front waiting for its back. */
export function bulkCounts<P>(state: BulkState<P>): { saved: number; saving: number; failed: number; unsaved: number } {
  const count = (s: BulkStatus) => state.items.filter((i) => i.status === s).length;
  const saved = count("saved");
  return {
    saved,
    saving: count("saving") + count("waiting"),
    failed: count("failed"),
    unsaved: state.items.length - saved + (state.front ? 1 : 0),
  };
}
