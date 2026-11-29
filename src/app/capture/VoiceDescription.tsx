"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/Button";
import { ErrorText, Field, TextArea } from "@/components/Field";
import type { ListValue } from "@/core/attributes/types";
import { requestDescription, type DescribeResponse } from "@/core/voice/requestDescription";
import { removeReviewValue, reviewDefinitions, setReviewValue, startReview, type Review } from "@/core/voice/review";
import { AttributeFields } from "@/app/items/[id]/edit/AttributeFields";
import { VoiceRecorder } from "./VoiceRecorder";

/** The answer for one recording and item type. */
type Outcome = { key: string; audioId: number; response: DescribeResponse };

/**
 * Record a description, then turn it into text and proposed values once an
 * item type is chosen (VOICE-1, VOICE-2, VOICE-4, VOICE-5). If the item type
 * changes, the same text is read again for the new type, without sending the
 * audio again.
 *
 * The proposed values are shown for review: each can be corrected or
 * removed, and nothing is saved until the screen's Save (VOICE-3, CAP-6).
 * The review itself is held by the screen, which saves it with the item.
 */
export function VoiceDescription({
  itemTypeId,
  disabled,
  review,
  onReview,
  onAddOwn,
  onWorking,
  onFailedAudio,
}: {
  itemTypeId: string | null;
  disabled: boolean;
  review: Review | null;
  onReview: (review: Review | null) => void;
  onAddOwn: (listKey: string, label: string) => Promise<ListValue>;
  /** Told while a description is being processed, so the screen can wait before saving. */
  onWorking: (working: boolean) => void;
  /** Told about a recording that couldn't be processed, so the screen can keep it with the photo (VOICE-8). */
  onFailedAudio: (audio: File | null) => void;
}) {
  const [audio, setAudio] = useState<{ file: File; id: number } | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const key = audio && itemTypeId ? `${audio.id}:${itemTypeId}` : null;
  const current = outcome && outcome.key === key ? outcome : null;
  // Text already made from this recording, so a new item type needs no new speech to text.
  const earlierText =
    audio && outcome && outcome.audioId === audio.id && outcome.response.ok && outcome.response.result.transcript !== ""
      ? outcome.response.result.transcript
      : null;
  const working = key !== null && current === null;
  useEffect(() => onWorking(working), [working, onWorking]);

  const onRecording = useCallback((file: File | null) => {
    setAudio((previous) => (file ? { file, id: (previous?.id ?? 0) + 1 } : null));
    setOutcome(null);
    onReview(null);
  }, [onReview]);

  // Ask the server once there's a recording and an item type.
  useEffect(() => {
    if (!key || current || !audio || !itemTypeId) return;
    let replaced = false;
    const input = earlierText !== null ? { itemTypeId, transcript: earlierText } : { itemTypeId, audio: audio.file };
    void requestDescription(input).then((response) => {
      if (replaced) return;
      setOutcome({ key, audioId: audio.id, response });
      // A new answer, such as for a changed item type, starts a new review.
      onReview(response.ok ? startReview(response.result) : null);
    });
    return () => {
      replaced = true;
    };
  }, [key, current, audio, itemTypeId, earlierText, onReview]);

  const failure = current && !current.response.ok ? current.response.failure : null;
  // Only a recording that was never turned into text is worth keeping for later.
  const failedAudio = failure && audio && earlierText === null ? audio.file : null;
  useEffect(() => onFailedAudio(failedAudio), [failedAudio, onFailedAudio]);

  // With no connection, try again by itself once the phone is back online.
  const offline = failure?.kind === "offline";
  useEffect(() => {
    if (!offline) return;
    const retry = () => setOutcome(null); // Clearing the answer asks the server again.
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [offline]);

  return (
    <div className="flex flex-col gap-3">
      <VoiceRecorder onChange={onRecording} disabled={disabled} />

      {audio && !itemTypeId && <p className="text-small text-subtle">Choose an item type below to fill in details from your description.</p>}

      {working && (
        <p className="text-small text-muted" role="status">
          {earlierText !== null ? "Interpreting your recording again…" : "Interpreting your recording…"}
        </p>
      )}

      {failure && (
        <div className="flex flex-col gap-2">
          <ErrorText>{failure.message}</ErrorText>
          {failure.kind !== "not_configured" && failure.kind !== "bad_request" && (
            // Clearing the answer asks the server again.
            <Button variant="secondary" onClick={() => setOutcome(null)} disabled={disabled}>
              Try again
            </Button>
          )}
        </div>
      )}

      {current?.response.ok && review && (
        <ReviewPanel review={review} onChange={onReview} onAddOwn={onAddOwn} disabled={disabled} />
      )}
    </div>
  );
}

/** What was heard, and the proposed details to correct or remove before saving (VOICE-3). */
function ReviewPanel({
  review,
  onChange,
  onAddOwn,
  disabled,
}: {
  review: Review;
  onChange: (review: Review) => void;
  onAddOwn: (listKey: string, label: string) => Promise<ListValue>;
  disabled: boolean;
}) {
  const definitions = reviewDefinitions(review);

  async function addOwn(listKey: string, label: string): Promise<ListValue> {
    const added = await onAddOwn(listKey, label);
    const list = review.lists[listKey] ?? [];
    if (!list.some((v) => v.id === added.id)) {
      onChange({ ...review, lists: { ...review.lists, [listKey]: [...list, added] } });
    }
    return added;
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl bg-surface p-4">
      <div>
        <h3 className="text-label text-muted">What you said</h3>
        <p className="mt-1 text-body">
          {review.transcript === "" ? "Nothing was heard. Replace the recording to try again." : `“${review.transcript}”`}
        </p>
      </div>

      {definitions.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className="text-label text-muted">Check these details</h3>
          {definitions.map((def) => (
            <div key={def.key} className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <AttributeFields
                  definitions={[def]}
                  lists={review.lists}
                  values={review.values}
                  errors={review.errors}
                  onChange={(key, value) => onChange(setReviewValue(review, key, value))}
                  onAddOwn={addOwn}
                />
              </div>
              <Button
                variant="quietDanger"
                size="small"
                className="mt-6 shrink-0"
                onClick={() => onChange(removeReviewValue(review, def.key))}
                disabled={disabled}
                aria-label={`Remove ${def.label.toLowerCase()}`}
              >
                Remove
              </Button>
            </div>
          ))}
        </div>
      )}

      {review.transcript !== "" && (
        <Field label="Notes" htmlFor="voice-notes">
          <TextArea
            id="voice-notes"
            value={review.notes}
            onChange={(e) => onChange({ ...review, notes: e.target.value })}
            placeholder="Anything else worth keeping"
            disabled={disabled}
          />
        </Field>
      )}
    </div>
  );
}
