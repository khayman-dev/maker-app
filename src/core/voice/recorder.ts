/**
 * Records a spoken description (VOICE-1). Plain TypeScript around the
 * browser's recording feature, with the browser parts passed in so it can be
 * tested without a microphone.
 *
 * The microphone is asked for only when a recording starts, never before
 * (DATA-6, MOB-7), and released as soon as it stops, so the phone's
 * microphone indicator turns off.
 */

/** The longest description, in seconds. The recording stops on its own here. */
export const maxRecordingSeconds = 180;
/** Recordings shorter than this are treated as a mis-tap. */
export const minRecordingSeconds = 1;

export type RecorderState =
  | { status: "idle" }
  | { status: "starting" }
  | { status: "recording"; startedAt: number }
  | { status: "recorded"; audio: File; seconds: number; note: string | null }
  | { status: "error"; message: string };

/** The parts of the browser's MediaRecorder this code uses. */
export type MediaRecorderLike = Pick<MediaRecorder, "mimeType" | "ondataavailable" | "onstop" | "onerror" | "start" | "stop">;

export type RecorderDeps = {
  getMicrophone: () => Promise<MediaStream>;
  createMediaRecorder: (stream: MediaStream, mimeType: string | undefined) => MediaRecorderLike;
  isTypeSupported: (mimeType: string) => boolean;
  now: () => number;
  setTimeout: (run: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
};

// iPhone Safari records MP4 with AAC. Chrome and Firefox record WebM with
// Opus. The transcription service accepts both. AAC is asked for by name
// first, because some browsers would otherwise put Opus in an MP4 file.
const preferredTypes = ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/mp4", "audio/webm"];

/** The first audio format this browser can record, or undefined to let it choose. */
export function chooseAudioType(isTypeSupported: (mimeType: string) => boolean): string | undefined {
  return preferredTypes.find((t) => {
    try {
      return isTypeSupported(t);
    } catch {
      return false;
    }
  });
}

/** A file name the transcription service recognizes, from the recorded format. */
export function audioFileName(mimeType: string): string {
  if (mimeType.includes("mp4") || mimeType.includes("aac") || mimeType.includes("m4a")) return "description.m4a";
  if (mimeType.includes("ogg")) return "description.ogg";
  if (mimeType.includes("wav")) return "description.wav";
  return "description.webm";
}

/** "0:07", "1:42". */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** A plain message for a failed microphone request. */
export function microphoneErrorMessage(error: unknown): string {
  const name = error instanceof Error || (typeof error === "object" && error !== null && "name" in error)
    ? String((error as { name: unknown }).name)
    : "";
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return "The app can't use the microphone. Allow it when asked, or turn it on in your phone's settings, then try again.";
    case "NotFoundError":
    case "OverconstrainedError":
      return "No microphone was found.";
    case "NotReadableError":
    case "AbortError":
      return "The microphone is busy. Close other apps using it, then try again.";
    default:
      return "Recording couldn't start. Try again.";
  }
}

/**
 * A recorder with three actions: start, stop, and discard. Every change is
 * reported through onChange.
 */
export function createRecorder(deps: RecorderDeps, onChange: (state: RecorderState) => void) {
  let state: RecorderState = { status: "idle" };
  let stream: MediaStream | null = null;
  let recorder: MediaRecorderLike | null = null;
  let chunks: Blob[] = [];
  let limitTimer: unknown = null;
  let stoppedByLimit = false;
  let attempt = 0; // Ignores a microphone answer that arrives after a cancel.

  const set = (next: RecorderState) => {
    state = next;
    onChange(next);
  };

  function releaseMicrophone() {
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    if (limitTimer !== null) deps.clearTimeout(limitTimer);
    limitTimer = null;
  }

  async function start() {
    if (state.status === "starting" || state.status === "recording") return;
    const thisAttempt = ++attempt;
    set({ status: "starting" });
    let mic: MediaStream;
    try {
      mic = await deps.getMicrophone(); // The permission prompt appears here, on first use only.
    } catch (error) {
      if (thisAttempt === attempt) set({ status: "error", message: microphoneErrorMessage(error) });
      return;
    }
    if (thisAttempt !== attempt) {
      mic.getTracks().forEach((track) => track.stop());
      return;
    }
    stream = mic;
    chunks = [];
    stoppedByLimit = false;
    try {
      recorder = deps.createMediaRecorder(mic, chooseAudioType(deps.isTypeSupported));
    } catch {
      releaseMicrophone();
      set({ status: "error", message: "This browser can't record audio." });
      return;
    }
    const startedAt = deps.now();
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onerror = () => {
      releaseMicrophone();
      recorder = null;
      set({ status: "error", message: "Recording stopped unexpectedly. Try again." });
    };
    recorder.onstop = () => {
      const done = recorder;
      recorder = null;
      releaseMicrophone();
      if (!done || state.status !== "recording") return;
      const seconds = Math.min(maxRecordingSeconds, (deps.now() - startedAt) / 1000);
      const type = done.mimeType || chunks[0]?.type || "audio/webm";
      if (seconds < minRecordingSeconds || chunks.length === 0) {
        set({ status: "error", message: "That was too short. Tap Record, describe the item, then tap Stop." });
        return;
      }
      const audio = new File(chunks, audioFileName(type), { type });
      chunks = [];
      const note = stoppedByLimit ? `Recording stopped at ${formatDuration(maxRecordingSeconds)}, the longest it can be.` : null;
      set({ status: "recorded", audio, seconds, note });
    };
    recorder.start();
    limitTimer = deps.setTimeout(() => {
      stoppedByLimit = true;
      stop();
    }, maxRecordingSeconds * 1000);
    set({ status: "recording", startedAt });
  }

  function stop() {
    if (state.status === "recording" && recorder) recorder.stop();
  }

  /** Drops the recording, or stops one in progress without keeping it. */
  function discard() {
    attempt++;
    const active = recorder;
    recorder = null;
    if (active) {
      active.onstop = null;
      active.ondataavailable = null;
      try {
        active.stop();
      } catch {}
    }
    chunks = [];
    releaseMicrophone();
    set({ status: "idle" });
  }

  return { start, stop, discard, getState: () => state };
}

export type Recorder = ReturnType<typeof createRecorder>;
