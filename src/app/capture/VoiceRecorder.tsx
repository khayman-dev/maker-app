"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/Button";
import { ErrorText } from "@/components/Field";
import { formatDuration, maxRecordingSeconds } from "@/core/voice/recorder";
import { canRecord, useVoiceRecorder } from "@/core/voice/useVoiceRecorder";

const subscribeNever = () => () => {};

/** How the recording is used and kept (VOICE-6, VOICE-8), shown before and after recording. */
const audioUseNote =
  "Your recording is only used to fill in this item's details. It's sent to a speech-to-text service and turned into text, which is kept with the item. The audio is deleted once the text is saved, and can't be played back. If it can't be turned into text, it stays on this phone until you try again or discard it.";

/**
 * Record a spoken description of the item, with or without a photo, for any
 * item type (VOICE-1). One clear control: Record, then Stop (MOB-7). The
 * microphone is asked for on the first tap of Record (DATA-6).
 *
 * The recording is handed to the screen through onChange. The audio stays on
 * the phone until it's sent to be turned into text, and is never played back
 * (VOICE-6).
 */
export function VoiceRecorder({
  onChange,
  disabled = false,
}: {
  onChange: (audio: File | null) => void;
  disabled?: boolean;
}) {
  const supported = useSyncExternalStore(subscribeNever, canRecord, () => true);
  const { state, elapsed, start, stop, discard } = useVoiceRecorder();

  const audio = state.status === "recorded" ? state.audio : null;
  useEffect(() => onChange(audio), [audio, onChange]);

  if (!supported) {
    return <p className="text-small text-subtle">This browser can&apos;t record. You can type the details later.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {state.status === "recording" ? (
        <div className="flex items-center gap-3">
          <span className="flex flex-1 items-center gap-2" role="status" aria-live="polite">
            <span aria-hidden className="size-3 animate-pulse rounded-full bg-danger-fill" />
            <span className="text-body font-medium">Recording</span>
            <span className="text-body tabular-nums text-muted">
              {formatDuration(elapsed)}
              <span className="sr-only"> of {formatDuration(maxRecordingSeconds)}</span>
            </span>
          </span>
          <Button size="large" variant="danger" onClick={stop} aria-label="Stop recording">
            <StopIcon /> Stop
          </Button>
        </div>
      ) : state.status === "recorded" ? (
        <div className="flex items-center gap-3">
          <p className="flex-1 text-body" role="status">
            Recorded <span className="tabular-nums text-muted">{formatDuration(state.seconds)}</span>
          </p>
          <Button variant="secondary" onClick={start} disabled={disabled}>
            Replace
          </Button>
          <Button variant="quietDanger" onClick={discard} disabled={disabled}>
            Delete
          </Button>
        </div>
      ) : (
        <Button
          size="large"
          variant="secondary"
          fullWidth
          onClick={start}
          disabled={disabled || state.status === "starting"}
        >
          <MicIcon /> {state.status === "starting" ? "Starting…" : "Describe it out loud"}
        </Button>
      )}
      {state.status === "recorded" && state.note && <p className="text-small text-subtle">{state.note}</p>}
      {(state.status === "idle" || state.status === "error") && (
        <p className="text-small text-subtle">
          Say what it is, such as &ldquo;two and a half yards of navy cotton lawn&rdquo;. Tap Stop when you&apos;re done.
        </p>
      )}
      {/* Shown before recording, so the next steps sit right under a recording or an error. */}
      {(state.status === "idle" || state.status === "starting") && <p className="text-small text-subtle">{audioUseNote}</p>}
      <ErrorText>{state.status === "error" ? state.message : null}</ErrorText>
    </div>
  );
}

function MicIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="currentColor">
      <rect x="6" y="6" width="12" height="12" rx="2" />
    </svg>
  );
}
