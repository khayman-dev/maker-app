/**
 * Recordings that couldn't be turned into text, kept on this phone until the
 * user tries again or discards them (VOICE-8). Each is linked to the item
 * saved with its photo.
 *
 * The audio stays in the browser's own storage (IndexedDB) on this device.
 * It's never uploaded to the app's storage. It leaves the phone only when the
 * user tries again, to be turned into text (VOICE-6).
 *
 * Its own database, not the offline copy's ("stash-db", M6), so the two can
 * change separately.
 */

const DB_NAME = "stash-voice";
const STORE = "pending-audio";

export type PendingAudio = {
  itemId: string;
  itemTypeId: string;
  audio: Blob;
  fileName: string;
  savedAt: string;
};

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("This browser can't keep recordings."));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: "itemId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Couldn't open the phone's storage."));
  });
}

async function run<T>(mode: IDBTransactionMode, request: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const result = request(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(result.result);
      tx.onerror = () => reject(tx.error ?? new Error("The phone's storage didn't respond."));
      tx.onabort = () => reject(tx.error ?? new Error("The phone's storage didn't respond."));
    });
  } finally {
    db.close();
  }
}

/** Keeps a recording for an item, replacing any earlier one. */
export async function keepPendingAudio(item: { itemId: string; itemTypeId: string }, audio: File): Promise<void> {
  const entry: PendingAudio = {
    itemId: item.itemId,
    itemTypeId: item.itemTypeId,
    // Stored as a plain Blob: Safari can't always store File objects.
    audio: new Blob([audio], { type: audio.type }),
    fileName: audio.name,
    savedAt: new Date().toISOString(),
  };
  await run("readwrite", (store) => store.put(entry));
}

/** The recording waiting for an item, if any. */
export async function getPendingAudio(itemId: string): Promise<PendingAudio | null> {
  const found = await run<PendingAudio | undefined>("readonly", (store) => store.get(itemId));
  return found ?? null;
}

/** Deletes an item's waiting recording, once it's been turned into text or discarded. */
export async function discardPendingAudio(itemId: string): Promise<void> {
  await run("readwrite", (store) => store.delete(itemId));
}

/** The waiting recording as a file to send again. */
export function pendingAudioFile(entry: PendingAudio): File {
  return new File([entry.audio], entry.fileName, { type: entry.audio.type });
}
