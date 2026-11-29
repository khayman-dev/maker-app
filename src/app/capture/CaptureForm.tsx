"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent } from "react";
import { ActionBar } from "@/components/ActionBar";
import { BackButton } from "@/components/BackButton";
import { Button, ButtonLink } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { ErrorText } from "@/components/Field";
import { AddPhotoTile, PhotoTile, RemovePhotoButton } from "@/components/PhotoTile";
import { features } from "@/config/features";
import { preparePhoto, type PreparedPhoto } from "@/core/capture/preparePhoto";
import { saveRoughRecord, type ItemTypeOption } from "@/core/capture/saveRoughRecord";
import { createClient } from "@/lib/supabase/client";
import { VoiceRecorder } from "./VoiceRecorder";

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
  // A spoken description (VOICE-1). Not used yet: turning it into details comes next (M2).
  const [recording, setRecording] = useState<File | null>(null);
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

  const savedType = itemTypes.find((t) => t.id === typeId)?.label.toLowerCase();
  const busy = step === "saving" || preparing > 0;

  return (
    <div className="flex flex-1 flex-col gap-6">
      {/* No "capture" attribute, so iPhone offers both Camera and Photo Library (CAP-1, MOB-2).
          "multiple" lets several photos be chosen from the library at once (CAP-3). */}
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={onPhotosChosen} />

      {step === "saved" ? (
        <>
          <section className="flex flex-col items-center gap-4 text-center">
            {photos[0] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photos[0].preview} alt="" className="max-h-64 rounded-xl object-contain" />
            )}
            <p className="text-lg font-medium">
              Saved as a rough {savedType}
              {photos.length > 1 && ` with ${photos.length} photos`}.
            </p>
            <p className="text-small text-subtle">
              You can add details later.{savedCount > 1 && ` ${savedCount} items added this session.`}
            </p>
          </section>
          <ActionBar>
            <ButtonLink href="/" variant="secondary" size="large">
              Done
            </ButtonLink>
            <Button size="large" className="flex-1" onClick={addAnother}>
              Add another
            </Button>
          </ActionBar>
        </>
      ) : (
        <>
          <section>
            {photos.length === 0 ? (
              <Button size="large" fullWidth onClick={() => input.current?.click()} disabled={busy}>
                {preparing > 0 ? "Preparing photo…" : "Take or choose a photo"}
              </Button>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((p, index) => (
                  <PhotoTile key={p.key} src={p.preview} alt={`Photo ${index + 1}`}>
                    <RemovePhotoButton
                      onClick={() => removePhoto(p.key)}
                      disabled={step === "saving"}
                      aria-label={`Remove photo ${index + 1}`}
                    />
                  </PhotoTile>
                ))}
                <AddPhotoTile
                  onClick={() => input.current?.click()}
                  disabled={busy}
                  label={preparing > 0 ? "Preparing…" : "Add photo"}
                />
              </div>
            )}
            {photos.length === 1 && itemTypes.find((t) => t.id === typeId)?.key === "pattern" && (
              <p className="mt-2 text-small text-subtle">Add the back of the sleeve too, if you have it.</p>
            )}
          </section>

          {features.voiceEntry && (
            <section>
              <h2 className="mb-3 text-label text-muted">Description (optional)</h2>
              <VoiceRecorder onChange={setRecording} disabled={step === "saving"} />
              {recording && (
                <p className="mt-2 text-small text-subtle">
                  Preview only: filling in details from a recording isn&apos;t connected yet. For now the recording is
                  dropped when you save, and only the photo is saved.
                </p>
              )}
            </section>
          )}

          <section>
            <h2 className="mb-3 text-label text-muted">Item type</h2>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Item type">
              {itemTypes.map((t) => (
                <Chip
                  key={t.id}
                  kind="radio"
                  selected={typeId === t.id}
                  size="large"
                  onClick={() => setTypeId(t.id)}
                >
                  {t.label}
                </Chip>
              ))}
            </div>
          </section>

          <ErrorText>{message}</ErrorText>

          <ActionBar>
            <BackButton fallbackHref="/" variant="secondary" size="large">
              {savedCount > 0 ? "Done" : "Cancel"}
            </BackButton>
            <Button size="large" className="flex-1" onClick={onSave} disabled={photos.length === 0 || !typeId || busy}>
              {step === "saving" ? "Saving…" : photos.length > 1 ? `Save with ${photos.length} photos` : "Save"}
            </Button>
          </ActionBar>
        </>
      )}
    </div>
  );
}
