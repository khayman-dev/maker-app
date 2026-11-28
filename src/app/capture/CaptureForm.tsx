"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent } from "react";
import { preparePhoto, type PreparedPhoto } from "@/core/capture/preparePhoto";
import { saveRoughRecord, type ItemTypeOption } from "@/core/capture/saveRoughRecord";
import { createClient } from "@/lib/supabase/client";

// Per-device convenience only: the last item type picked, so bulk adding
// the same type is one tap fewer.
const LAST_TYPE_KEY = "stash-capture-last-item-type";

type Step = "pick" | "preparing" | "ready" | "saving" | "saved";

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
 * Fast capture (CAP-1, CAP-2, MOB-2): take or choose a photo, pick an item
 * type, and save a rough record. Details can be added later (STASH-2).
 */
export function CaptureForm({ itemTypes }: { itemTypes: ItemTypeOption[] }) {
  const [step, setStep] = useState<Step>("pick");
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [pickedTypeId, setTypeId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  // Preselect the last item type used on this device, until the user picks one.
  const lastTypeId = useSyncExternalStore(subscribeToStorage, readLastType, () => null);
  const typeId =
    pickedTypeId ?? (lastTypeId && itemTypes.some((t) => t.id === lastTypeId) ? lastTypeId : null);

  // Free the preview image when it changes or the screen closes.
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function onPhotoChosen(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // Lets the same photo be chosen again.
    if (!file) return;
    setMessage(null);
    setStep("preparing");
    try {
      const prepared = await preparePhoto(file);
      setPhoto(prepared);
      setPreview(URL.createObjectURL(prepared.photo));
      setStep("ready");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "This photo couldn't be opened.");
      setStep(photo ? "ready" : "pick");
    }
  }

  async function onSave() {
    const itemType = itemTypes.find((t) => t.id === typeId);
    if (!photo || !itemType) return;
    setMessage(null);
    setStep("saving");
    try {
      await saveRoughRecord(createClient(), itemType, photo);
      try {
        localStorage.setItem(LAST_TYPE_KEY, itemType.id);
      } catch {}
      setSavedCount((n) => n + 1);
      setStep("saved");
    } catch (error) {
      // Keep the photo, so the user can try again (CAP-7).
      setMessage(error instanceof Error ? error.message : "The item wasn't saved. Try again.");
      setStep("ready");
    }
  }

  function addAnother() {
    setPhoto(null);
    setPreview(null);
    setMessage(null);
    setStep("pick");
    input.current?.click();
  }

  const primary =
    "flex w-full items-center justify-center rounded-xl bg-zinc-900 px-4 py-4 text-lg font-medium text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900";
  const secondary =
    "flex w-full items-center justify-center rounded-xl border border-zinc-300 px-4 py-4 text-lg font-medium dark:border-zinc-700";
  const savedType = itemTypes.find((t) => t.id === typeId)?.label.toLowerCase();

  return (
    <div className="flex flex-col gap-6">
      {/* No "capture" attribute, so iPhone offers both Camera and Photo Library (CAP-1, MOB-2). */}
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={onPhotoChosen} />

      {step === "saved" ? (
        <section className="flex flex-col items-center gap-4 text-center">
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="max-h-64 rounded-xl object-contain" />
          )}
          <p className="text-lg font-medium">Saved as a rough {savedType}.</p>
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
            {preview ? (
              <button
                type="button"
                className="block w-full"
                onClick={() => input.current?.click()}
                disabled={step === "saving"}
                aria-label="Change photo"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="The chosen photo" className="max-h-60 w-full rounded-xl object-contain" />
                <span className="mt-2 block text-sm text-zinc-500 underline">Change photo</span>
              </button>
            ) : (
              <button
                type="button"
                className={primary}
                onClick={() => input.current?.click()}
                disabled={step === "preparing"}
              >
                {step === "preparing" ? "Preparing photo…" : "Take or choose a photo"}
              </button>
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
            disabled={!photo || !typeId || step === "saving" || step === "preparing"}
          >
            {step === "saving" ? "Saving…" : "Save"}
          </button>
        </>
      )}
    </div>
  );
}
