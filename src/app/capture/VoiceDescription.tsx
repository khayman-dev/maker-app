"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/Button";
import { ErrorText } from "@/components/Field";
import type { DescribeResult } from "@/core/voice/describe";
import { requestDescription, type DescribeResponse } from "@/core/voice/requestDescription";
import { VoiceRecorder } from "./VoiceRecorder";

/** The answer for one recording and item type. */
type Outcome = { key: string; audioId: number; response: DescribeResponse };

/**
 * Record a description, then turn it into text and proposed values once an
 * item type is chosen (VOICE-1, VOICE-2, VOICE-4, VOICE-5). If the item type
 * changes, the same text is read again for the new type, without sending the
 * audio again.
 *
 * Shown read-only for now. Correcting values and saving them comes with the
 * review screen (VOICE-3).
 */
export function VoiceDescription({ itemTypeId, disabled }: { itemTypeId: string | null; disabled: boolean }) {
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

  const onRecording = useCallback((file: File | null) => {
    setAudio((previous) => (file ? { file, id: (previous?.id ?? 0) + 1 } : null));
    setOutcome(null);
  }, []);

  // Ask the server once there's a recording and an item type.
  useEffect(() => {
    if (!key || current || !audio || !itemTypeId) return;
    let replaced = false;
    const input = earlierText !== null ? { itemTypeId, transcript: earlierText } : { itemTypeId, audio: audio.file };
    void requestDescription(input).then((response) => {
      if (!replaced) setOutcome({ key, audioId: audio.id, response });
    });
    return () => {
      replaced = true;
    };
  }, [key, current, audio, itemTypeId, earlierText]);

  const failure = current && !current.response.ok ? current.response.failure : null;
  const result = current && current.response.ok ? current.response.result : null;

  return (
    <div className="flex flex-col gap-3">
      <VoiceRecorder onChange={onRecording} disabled={disabled} />

      {audio && !itemTypeId && <p className="text-small text-subtle">Choose an item type below to fill in details from your description.</p>}

      {working && (
        <p className="text-small text-muted" role="status">
          {earlierText !== null ? "Reading your description again…" : "Listening to your description…"}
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

      {result && <DescriptionPreview result={result} />}
    </div>
  );
}

/** What was heard and the proposed details. Read-only until the review screen arrives. */
function DescriptionPreview({ result }: { result: DescribeResult }) {
  const { transcript, proposal } = result;
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-surface p-4">
      <div>
        <h3 className="text-label text-muted">What you said</h3>
        <p className="mt-1 text-body">{transcript === "" ? "Nothing was heard. Try recording again." : `“${transcript}”`}</p>
      </div>
      {proposal.values.length > 0 && (
        <div>
          <h3 className="text-label text-muted">Details found</h3>
          <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
            {proposal.values.map((v) => (
              <div key={v.key} className="contents">
                <dt className="text-muted">{v.label}</dt>
                <dd>{v.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {proposal.notes !== "" && (
        <div>
          <h3 className="text-label text-muted">Notes</h3>
          <p className="mt-1 text-body">{proposal.notes}</p>
        </div>
      )}
      {transcript !== "" && proposal.values.length === 0 && proposal.notes === "" && (
        <p className="text-small text-subtle">No details were found in this description.</p>
      )}
    </div>
  );
}
