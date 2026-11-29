"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent } from "react";
import { ActionBar } from "@/components/ActionBar";
import { BackButton } from "@/components/BackButton";
import { Button, ButtonLink } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { ErrorText } from "@/components/Field";
import { AddPhotoTile, PhotoTile, RemovePhotoButton } from "@/components/PhotoTile";
import { features } from "@/config/features";
import type { ListValue } from "@/core/attributes/types";
import { addOwnListValue } from "@/core/attributes/ownValues";
import { preparePhoto, type PreparedPhoto } from "@/core/capture/preparePhoto";
import { saveRoughRecord, type ItemTypeOption } from "@/core/capture/saveRoughRecord";
import { discardPendingAudio, keepPendingAudio } from "@/core/voice/pendingAudio";
import { readReview, type Review } from "@/core/voice/review";
import { createClient } from "@/lib/supabase/client";
import { VoiceDescription } from "./VoiceDescription";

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
 * pick an item type, and save it with only those (a rough record). A pattern's front and back
 * sleeve photos go on one item. Details can be added later (STASH-2).
 */
export function CaptureForm({ itemTypes }: { itemTypes: ItemTypeOption[] }) {
  const [step, setStep] = useState<Step>("edit");
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [preparing, setPreparing] = useState(0);
  const [pickedTypeId, setTypeId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const [savedItemId, setSavedItemId] = useState<string | null>(null);
  // Details from a spoken description, being reviewed (VOICE-3).
  const [review, setReview] = useState<Review | null>(null);
  const [savedDetails, setSavedDetails] = useState(0);
  const [describing, setDescribing] = useState(false);
  // A recording that couldn't be processed. Saved on the phone with the photo (VOICE-8).
  const [failedAudio, setFailedAudio] = useState<File | null>(null);
  const [kept, setKept] = useState<"none" | "kept" | "not_kept" | "discarded">("none");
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

  const onReview = useCallback((next: Review | null) => setReview(next), []);

  // Adds the user's own list value straight away (STASH-3), as the edit screen does.
  async function addOwn(listKey: string, label: string): Promise<ListValue> {
    const itemType = itemTypes.find((t) => t.id === typeId);
    if (!itemType) throw new Error("Choose an item type first.");
    return addOwnListValue(createClient(), listKey, label, itemType.collectionTypeId, review?.lists[listKey] ?? []);
  }

  async function onSave() {
    const itemType = itemTypes.find((t) => t.id === typeId);
    if (!hasContent || !itemType) return;
    let details;
    if (review) {
      const read = readReview(review);
      if (!read.ok) {
        setReview({ ...review, errors: read.errors });
        setMessage("Check the details marked above.");
        return;
      }
      details = read.details;
    }
    setMessage(null);
    setStep("saving");
    try {
      const { itemId } = await saveRoughRecord(
        createClient(),
        itemType,
        photos.map((p) => p.prepared),
        details,
      );
      setSavedItemId(itemId);
      // Keep a recording that couldn't be processed, until the user tries again
      // or discards it (VOICE-8). The photo is saved either way.
      let keptAudio: typeof kept = "none";
      if (failedAudio && !details) {
        try {
          await keepPendingAudio({ itemId, itemTypeId: itemType.id }, failedAudio);
          keptAudio = "kept";
        } catch {
          keptAudio = "not_kept";
        }
      }
      setKept(keptAudio);
      setSavedDetails(details ? Object.keys(details.attributes).length : 0);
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
    setReview(null);
    setFailedAudio(null);
    setKept("none");
    setMessage(null);
    setStep("edit");
    input.current?.click();
  }

  const savedType = itemTypes.find((t) => t.id === typeId)?.label.toLowerCase();
  const busy = step === "saving" || preparing > 0;
  // An item needs a photo or a description that was heard (VOICE-1).
  const hasContent = photos.length > 0 || (review !== null && review.transcript !== "");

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
              <img src={photos[0].preview} alt="" className="max-h-40 rounded-xl object-contain" />
            )}
            <p className="text-lg font-medium">
              Saved {savedType}
              {photos.length > 1 && ` with ${photos.length} photos`}
              {savedDetails > 0 && `${photos.length > 1 ? " and" : " with"} ${savedDetails} ${savedDetails === 1 ? "detail" : "details"}`}.
            </p>
            <p className="text-small text-subtle">
              {savedDetails > 0 ? "You can change or add details later." : "You can add details later."}
              {savedCount > 1 && ` ${savedCount} items added this session.`}
            </p>
            {/* Near the top, so it's in view without scrolling. With a waiting
                recording, the panel below has its own Open item button instead. */}
            {savedItemId && kept !== "kept" && (
              <ButtonLink href={`/items/${savedItemId}`} variant="quiet">
                View item
              </ButtonLink>
            )}
            {kept === "kept" && savedItemId && (
              <div className="flex w-full flex-col items-center gap-2 rounded-xl bg-surface p-4">
                <p className="text-body">
                  Your recording couldn&apos;t be interpreted yet. Open the item to try again.
                </p>
                <ButtonLink href={`/items/${savedItemId}`} variant="secondary" fullWidth>
                  Open item
                </ButtonLink>
                <Button
                  variant="quietDanger"
                  onClick={async () => {
                    await discardPendingAudio(savedItemId).catch(() => {});
                    setKept("discarded");
                  }}
                >
                  Discard recording
                </Button>
              </div>
            )}
            {kept === "discarded" && <p className="text-small text-subtle">Recording discarded.</p>}
            {kept === "not_kept" && (
              <p className="text-small text-subtle">
                Your recording couldn&apos;t be interpreted or kept on this phone. You can type the details on the item instead.
              </p>
            )}
          </section>
          <ActionBar>
            {/* The stash lists the newest items first, so the new one is at the top. */}
            <ButtonLink href="/items" variant="secondary" size="large">
              Go to stash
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
              <VoiceDescription
                itemTypeId={typeId}
                disabled={step === "saving"}
                review={review}
                onReview={onReview}
                onAddOwn={addOwn}
                onWorking={setDescribing}
                onFailedAudio={setFailedAudio}
              />
              {failedAudio && (
                <p className="mt-2 text-small text-subtle">
                  {photos.length > 0
                    ? "Save now to keep the photo. You can try the recording again later from the item."
                    : "Add a photo to save the item now, or try again."}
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
            {savedCount > 0 ? (
              <ButtonLink href="/items" variant="secondary" size="large">
                Go to stash
              </ButtonLink>
            ) : (
              <BackButton fallbackHref="/" variant="secondary" size="large">
                Cancel
              </BackButton>
            )}
            <Button size="large" className="flex-1" onClick={onSave} disabled={!hasContent || !typeId || busy || describing}>
              {step === "saving" ? "Saving…" : describing ? "Interpreting recording…" : photos.length > 1 ? `Save with ${photos.length} photos` : "Save"}
            </Button>
          </ActionBar>
        </>
      )}
    </div>
  );
}
