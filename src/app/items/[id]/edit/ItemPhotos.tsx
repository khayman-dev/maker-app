"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Button } from "@/components/Button";
import { ErrorText } from "@/components/Field";
import { AddPhotoTile, PhotoTile, RemovePhotoButton } from "@/components/PhotoTile";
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
          <PhotoTile key={photo.id} src={photo.src} alt={`Photo ${index + 1}`}>
            {confirming === photo.id ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/70 p-1">
                <Button variant="danger" size="small" fullWidth onClick={() => onRemove(photo)}>
                  Remove
                </Button>
                {/* Light on the dark overlay in both modes, like the × button. */}
                <button
                  type="button"
                  onClick={() => setConfirming(null)}
                  className="min-h-tap w-full rounded-lg bg-white/90 px-2 text-small font-medium text-black"
                >
                  Keep
                </button>
              </div>
            ) : (
              <RemovePhotoButton
                onClick={() => askRemove(photo)}
                disabled={busy !== null}
                aria-label={`Remove photo ${index + 1}`}
              />
            )}
          </PhotoTile>
        ))}
        <AddPhotoTile onClick={() => input.current?.click()} disabled={busy !== null} label={busy ?? "Add photo"} />
      </div>
      <p className="mt-2 text-caption text-subtle">Photo changes save straight away.</p>
      <ErrorText className="mt-1">{message}</ErrorText>
    </section>
  );
}
