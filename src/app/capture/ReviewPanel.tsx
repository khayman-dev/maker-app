"use client";

import { Button } from "@/components/Button";
import { Field, TextArea } from "@/components/Field";
import type { ListValue } from "@/core/attributes/types";
import { removeReviewValue, reviewDefinitions, setReviewValue, type Review } from "@/core/voice/review";
import { AttributeFields } from "@/app/items/[id]/edit/AttributeFields";

/** What was heard, and the proposed details to correct or remove before saving (VOICE-3). */
export function ReviewPanel({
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
      {review.source === "voice" && (
        <div>
          <h3 className="text-label text-muted">What you said</h3>
          <p className="mt-1 text-body">
            {review.transcript === "" ? "Nothing was heard. Replace the recording to try again." : `“${review.transcript}”`}
          </p>
        </div>
      )}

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

      {(review.source === "photo" || review.transcript !== "") && (
        <Field label="Notes" htmlFor={`${review.source}-notes`}>
          <TextArea
            id={`${review.source}-notes`}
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
