"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ReviewPanel } from "@/app/capture/ReviewPanel";
import { Button, ButtonLink } from "@/components/Button";
import { ErrorText } from "@/components/Field";
import { addOwnListValue } from "@/core/attributes/ownValues";
import type { ListValue } from "@/core/attributes/types";
import type { Attributes } from "@/core/attributes/values";
import { addDescriptionToItem } from "@/core/voice/addDescription";
import { discardPendingAudio, getPendingAudio, pendingAudioFile, type PendingAudio } from "@/core/voice/pendingAudio";
import { requestDescription, type DescribeFailure } from "@/core/voice/requestDescription";
import { readReview, startReview, type Review } from "@/core/voice/review";
import { createClient } from "@/lib/supabase/client";

type Step =
  | { name: "waiting" }
  | { name: "working" }
  | { name: "failed"; failure: DescribeFailure }
  | { name: "review"; review: Review }
  | { name: "saving"; review: Review }
  | { name: "confirmDiscard" };

/**
 * A recording kept on this phone because it couldn't be processed when the
 * item was saved (VOICE-8). The user can try again, discard it, or type the
 * details instead. Trying again leads to the same review as Add an item, and
 * nothing is saved until the user saves the reviewed details (VOICE-3).
 */
export function WaitingDescription({
  itemId,
  itemTypeId,
  collectionTypeId,
  attributes,
  notes,
}: {
  itemId: string;
  itemTypeId: string;
  collectionTypeId: string;
  attributes: Attributes;
  notes: string | null;
}) {
  const router = useRouter();
  const [entry, setEntry] = useState<PendingAudio | null>(null);
  const [step, setStep] = useState<Step>({ name: "waiting" });
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getPendingAudio(itemId)
      .then((found) => {
        if (!cancelled) setEntry(found);
      })
      .catch(() => {}); // No storage, so nothing is waiting.
    return () => {
      cancelled = true;
    };
  }, [itemId]);

  async function tryAgain() {
    if (!entry) return;
    setMessage(null);
    setStep({ name: "working" });
    const response = await requestDescription({ itemTypeId, audio: pendingAudioFile(entry) });
    setStep(response.ok ? { name: "review", review: startReview(response.result) } : { name: "failed", failure: response.failure });
  }

  // With no connection, try again by itself once the phone is back online.
  const offline = step.name === "failed" && step.failure.kind === "offline";
  useEffect(() => {
    if (!offline) return;
    const retry = () => void tryAgain();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  });

  async function discard() {
    await discardPendingAudio(itemId).catch(() => {});
    setEntry(null);
    setStep({ name: "waiting" });
    setDone("Recording discarded.");
  }

  async function save(review: Review) {
    const read = readReview(review);
    if (!read.ok) {
      setStep({ name: "review", review: { ...review, errors: read.errors } });
      setMessage("Check the details marked above.");
      return;
    }
    setMessage(null);
    setStep({ name: "saving", review });
    try {
      await addDescriptionToItem(createClient(), itemId, { attributes, notes }, read.details);
    } catch (error) {
      setStep({ name: "review", review });
      setMessage(error instanceof Error ? error.message : "The details weren't saved. Try again.");
      return;
    }
    // The text is saved, so the audio isn't needed any more (VOICE-6).
    await discardPendingAudio(itemId).catch(() => {});
    setEntry(null);
    setStep({ name: "waiting" });
    setDone("Details added from your description.");
    router.refresh();
  }

  async function addOwn(listKey: string, label: string): Promise<ListValue> {
    const lists = step.name === "review" ? step.review.lists : {};
    return addOwnListValue(createClient(), listKey, label, collectionTypeId, lists[listKey] ?? []);
  }

  if (!entry) return done ? <p className="text-small text-subtle" role="status">{done}</p> : null;

  if (step.name === "review" || step.name === "saving") {
    const saving = step.name === "saving";
    return (
      <section className="flex flex-col gap-3">
        <ReviewPanel
          review={step.review}
          onChange={(review) => setStep({ name: "review", review })}
          onAddOwn={addOwn}
          disabled={saving}
        />
        <ErrorText>{message}</ErrorText>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setStep({ name: "waiting" })} disabled={saving}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={() => save(step.review)} disabled={saving}>
            {saving ? "Saving…" : "Save details"}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl bg-surface p-4">
      <div>
        <h2 className="text-body font-medium">Your recording is waiting</h2>
        {step.name === "working" ? (
          <p className="mt-1 text-small text-muted" role="status">
            Interpreting your recording…
          </p>
        ) : (
          <p className="mt-1 text-small text-muted">
            It couldn&apos;t be interpreted when you saved this item. Try again to fill in the details from it, type
            them yourself, or discard it.
          </p>
        )}
      </div>

      {step.name === "failed" && <ErrorText>{step.failure.message}</ErrorText>}

      {step.name === "confirmDiscard" ? (
        <div className="flex flex-col gap-2">
          <p className="text-small">Discard this recording? It can&apos;t be recovered.</p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setStep({ name: "waiting" })}>
              Keep it
            </Button>
            <Button variant="danger" className="flex-1" onClick={discard}>
              Discard
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={tryAgain} disabled={step.name === "working"} className="flex-1">
            Try again
          </Button>
          <ButtonLink href={`/items/${itemId}/edit`} variant="secondary">
            Type details
          </ButtonLink>
          <Button
            variant="quietDanger"
            onClick={() => setStep({ name: "confirmDiscard" })}
            disabled={step.name === "working"}
          >
            Discard
          </Button>
        </div>
      )}
    </section>
  );
}
