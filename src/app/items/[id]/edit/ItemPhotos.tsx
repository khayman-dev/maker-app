"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { preparePhoto, type PreparedPhoto } from "@/core/capture/preparePhoto";
import { addPhotosToItem, canRemovePhoto, removePhoto } from "@/core/items/photos";
import { createClient } from "@/lib/supabase/client";

export type EditablePhoto = {
  id: string;
  position: number;
  storagePath: string;
  thumbnailPath: string;
  /** A signed link, or a preview made on the phone for a photo just added. */
  src: string | null;
};

type Props = {
  itemId: string;
  savedName: string | null;
  photos: EditablePhoto[];
  onChange: (photos: EditablePhoto[]) => void;
};

/**
 * The item's photos on the edit screen: add more or remove one (CAP-3).
 * Changes save straight away, separately from the form's Save button.
 */
export function ItemPhotos({ itemId, savedName, photos, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  async function onPhotosChosen(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    setMessage(null);
    setBusy("Preparing…");
    const prepared: PreparedPhoto[] = [];
    for (const file of files) {
      try {
        prepared.push(await preparePhoto(file));
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "A photo couldn't be opened.");
      }
    }
    if (prepared.length === 0) {
      setBusy(null);
      return;
    }
    setBusy("Adding…");
    try {
      const next = photos.reduce((max, p) => Math.max(max, p.position + 1), 0);
      const added = await addPhotosToItem(createClient(), itemId, prepared, next);
      onChange([
        ...photos,
        ...added.map((a, i) => ({ ...a, src: URL.createObjectURL(prepared[i].thumbnail) })),
      ]);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The photos weren't added. Try again.");
    }
    setBusy(null);
  }

  async function onRemove(photo: EditablePhoto) {
    setConfirming(null);
    setMessage(null);
    setBusy("Removing…");
    try {
      await removePhoto(createClient(), photo);
      onChange(photos.filter((p) => p.id !== photo.id));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The photo wasn't removed.");
    }
    setBusy(null);
  }

  function askRemove(photo: EditablePhoto) {
    if (!canRemovePhoto(photos.length, savedName)) {
      setMessage("This is the only photo. Add a name and save, or add another photo, before removing it.");
      return;
    }
    setMessage(null);
    setConfirming(photo.id);
  }

  return (
    <section aria-label="Photos">
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={onPhotosChosen} />
      <div className="grid grid-cols-3 gap-2">
        {photos.map((photo, index) => (
          <div key={photo.id} className="relative">
            {photo.src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photo.src}
                alt={`Photo ${index + 1}`}
                className="aspect-square w-full rounded-xl bg-zinc-100 object-cover dark:bg-zinc-800"
              />
            ) : (
              <div className="aspect-square w-full rounded-xl bg-zinc-100 dark:bg-zinc-800" />
            )}
            {confirming === photo.id ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-xl bg-black/70 p-1">
                <button
                  type="button"
                  onClick={() => onRemove(photo)}
                  className="w-full rounded-lg bg-red-700 px-2 py-1.5 text-sm font-medium text-white"
                >
                  Remove
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(null)}
                  className="w-full rounded-lg bg-white/90 px-2 py-1.5 text-sm font-medium text-zinc-900"
                >
                  Keep
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => askRemove(photo)}
                disabled={busy !== null}
                aria-label={`Remove photo ${index + 1}`}
                className="absolute top-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-lg leading-none text-white"
              >
                ×
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy !== null}
          className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-zinc-300 text-zinc-600 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-400"
        >
          <span className="text-3xl leading-none">+</span>
          <span className="text-sm">{busy ?? "Add photo"}</span>
        </button>
      </div>
      <p className="mt-2 text-xs text-zinc-500">Photo changes save straight away.</p>
      {message && <p className="mt-1 text-sm text-red-700 dark:text-red-400">{message}</p>}
    </section>
  );
}
