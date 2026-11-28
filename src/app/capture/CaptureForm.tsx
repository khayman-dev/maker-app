"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent } from "react";
import { preparePhoto, type PreparedPhoto } from "@/core/capture/preparePhoto";
import { saveRoughRecord, type ItemTypeOption } from "@/core/capture/saveRoughRecord";
import { createClient } from "@/lib/supabase/client";

// Per-device convenience only: the last item type picked, so bulk adding
// the same type is one tap fewer.
const LAST_TYPE_KEY = "stash-capture-last-item-type";

type Step = "edit" | "saving" | "saved";

/** A photo on the capture screen: the resized files and a preview address. */
type CapturedPhoto = { key: string; prepared: PreparedPhoto; preview: string };

function readLastType(): string | null {
  try {
    return localStorage.getItem(LAST_TYPE_KEY);
  } catch {
    return null; // Storage can be unavailable, such as in a private window.
  }
}

function subscribeToStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/**
 * Fast capture (CAP-1 to CAP-3, MOB-2): take or choose one or more photos,
 * pick an item type, and save a rough record. A pattern's front and back
 * sleeve photos go on one item. Details can be added later (STASH-2).
 */
export function CaptureForm({ itemTypes }: { itemTypes: ItemTypeOption[] }) {
  const [step, setStep] = useState<Step>("edit");
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [preparing, setPreparing] = useState(0);
  const [pickedTypeId, setTypeId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  // Preselect the last item type used on this device, until the user picks one.
  const lastTypeId = useSyncExternalStore(subscribeToStorage, readLastType, () => null);
  const typeId =
    pickedTypeId ?? (lastTypeId && itemTypes.some((t) => t.id === lastTypeId) ? lastTypeId : null);

  // Free preview images when the screen closes.
  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), []);

  async function onPhotosChosen(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = ""; // Lets the same photo be chosen again.
    if (files.length === 0) return;
    setMessage(null);
    setPreparing(files.length);
    // One at a time, in the order chosen, to keep phone memory low.
    for (const file of files) {
      try {
        const prepared = await preparePhoto(file);
        const added = { key: crypto.randomUUID(), prepared, preview: URL.createObjectURL(prepared.photo) };
        setPhotos((current) => [...current, added]);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "A photo couldn't be opened.");
      }
      setPreparing((n) => n - 1);
    }
  }

  function removePhoto(key: string) {
    setPhotos((current) => {
      const gone = current.find((p) => p.key === key);
      if (gone) URL.revokeObjectURL(gone.preview);
      return current.filter((p) => p.key !== key);
    });
  }

  async function onSave() {
    const itemType = itemTypes.find((t) => t.id === typeId);
    if (photos.length === 0 || !itemType) return;
    setMessage(null);
    setStep("saving");
    try {
      await saveRoughRecord(
        createClient(),
        itemType,
        photos.map((p) => p.prepared),
      );
      try {
        localStorage.setItem(LAST_TYPE_KEY, itemType.id);
      } catch {}
      setSavedCount((n) => n + 1);
      setStep("saved");
    } catch (error) {
      // Keep the photos, so the user can try again (CAP-7).
      setMessage(error instanceof Error ? error.message : "The item wasn't saved. Try again.");
      setStep("edit");
    }
  }

  function addAnother() {
    photos.forEach((p) => URL.revokeObjectURL(p.preview));
    setPhotos([]);
    setMessage(null);
    setStep("edit");
    input.current?.click();
  }

  const primary =
    "flex w-full items-center justify-center rounded-xl bg-zinc-900 px-4 py-4 text-lg font-medium text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900";
  const secondary =
    "flex w-full items-center justify-center rounded-xl border border-zinc-300 px-4 py-4 text-lg font-medium dark:border-zinc-700";
  const savedType = itemTypes.find((t) => t.id === typeId)?.label.toLowerCase();
  const busy = step === "saving" || preparing > 0;

  return (
    <div className="flex flex-col gap-6">
      {/* No "capture" attribute, so iPhone offers both Camera and Photo Library (CAP-1, MOB-2).
          "multiple" lets several photos be chosen from the library at once (CAP-3). */}
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={onPhotosChosen} />

      {step === "saved" ? (
        <section className="flex flex-col items-center gap-4 text-center">
          {photos[0] && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photos[0].preview} alt="" className="max-h-64 rounded-xl object-contain" />
          )}
          <p className="text-lg font-medium">
            Saved as a rough {savedType}
            {photos.length > 1 && ` with ${photos.length} photos`}.
          </p>
          <p className="text-sm text-zinc-500">
            You can add details later.{savedCount > 1 && ` ${savedCount} items added this session.`}
          </p>
          <button type="button" className={primary} onClick={addAnother}>
            Add another
          </button>
          <Link href="/" className={secondary}>
            Done
          </Link>
        </section>
      ) : (
        <>
          <section>
            {photos.length === 0 ? (
              <button
                type="button"
                className={primary}
                onClick={() => input.current?.click()}
                disabled={busy}
              >
                {preparing > 0 ? "Preparing photo…" : "Take or choose a photo"}
              </button>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((p, index) => (
                  <div key={p.key} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.preview}
                      alt={`Photo ${index + 1}`}
                      className="aspect-square w-full rounded-xl bg-zinc-100 object-cover dark:bg-zinc-800"
                    />
                    <button
                      type="button"
                      onClick={() => removePhoto(p.key)}
                      disabled={step === "saving"}
                      aria-label={`Remove photo ${index + 1}`}
                      className="absolute top-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-lg leading-none text-white"
                    >
                      ×
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => input.current?.click()}
                  disabled={busy}
                  className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-zinc-300 text-zinc-600 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-400"
                >
                  <span className="text-3xl leading-none">+</span>
                  <span className="text-sm">{preparing > 0 ? "Preparing…" : "Add photo"}</span>
                </button>
              </div>
            )}
            {photos.length === 1 && itemTypes.find((t) => t.id === typeId)?.key === "pattern" && (
              <p className="mt-2 text-sm text-zinc-500">
                Add the back of the sleeve too, if you have it.
              </p>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-sm font-medium text-zinc-600 dark:text-zinc-400">Item type</h2>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Item type">
              {itemTypes.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={typeId === t.id}
                  onClick={() => setTypeId(t.id)}
                  className={`rounded-xl border px-3 py-3 text-base ${
                    typeId === t.id
                      ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                      : "border-zinc-300 dark:border-zinc-700"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </section>

          {message && <p className="text-sm text-red-700 dark:text-red-400">{message}</p>}

          <button
            type="button"
            className={primary}
            onClick={onSave}
            disabled={photos.length === 0 || !typeId || busy}
          >
            {step === "saving" ? "Saving…" : photos.length > 1 ? `Save with ${photos.length} photos` : "Save"}
          </button>
        </>
      )}
    </div>
  );
}
