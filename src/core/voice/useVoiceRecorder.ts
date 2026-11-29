"use client";

import { useEffect, useRef, useState } from "react";
import { createRecorder, type Recorder, type RecorderState } from "./recorder";

/** Whether this browser can record at all. False on the server and very old browsers. */
export function canRecord(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.MediaRecorder !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function"
  );
}

function browserRecorder(onChange: (state: RecorderState) => void): Recorder {
  return createRecorder(
    {
      getMicrophone: () => navigator.mediaDevices.getUserMedia({ audio: true }),
      createMediaRecorder: (stream, mimeType) => new MediaRecorder(stream, mimeType ? { mimeType } : undefined),
      isTypeSupported: (t) => MediaRecorder.isTypeSupported(t),
      now: () => Date.now(),
      setTimeout: (run, ms) => window.setTimeout(run, ms),
      clearTimeout: (handle) => window.clearTimeout(handle as number),
    },
    onChange,
  );
}

/**
 * The recorder for a screen, plus the seconds recorded so far for the timer.
 * Leaving the screen stops any recording and releases the microphone.
 */
export function useVoiceRecorder() {
  const [state, setState] = useState<RecorderState>({ status: "idle" });
  const [elapsed, setElapsed] = useState(0);
  const recorder = useRef<Recorder | null>(null);

  useEffect(() => {
    const r = browserRecorder(setState);
    recorder.current = r;
    return () => r.discard();
  }, []);

  // A timer that ticks while recording.
  useEffect(() => {
    if (state.status !== "recording") return;
    const { startedAt } = state;
    const tick = () => setElapsed((Date.now() - startedAt) / 1000);
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [state]);

  return {
    state,
    elapsed,
    start: () => recorder.current?.start(),
    stop: () => recorder.current?.stop(),
    discard: () => recorder.current?.discard(),
  };
}
