import { describe, expect, it } from "vitest";
import {
  audioFileName,
  chooseAudioType,
  createRecorder,
  formatDuration,
  maxRecordingSeconds,
  microphoneErrorMessage,
  type MediaRecorderLike,
  type RecorderDeps,
  type RecorderState,
} from "@/core/voice/recorder";

/** A fake microphone, recorder, and clock. */
function setup(options: { mimeType?: string; micError?: unknown; supported?: string[] } = {}) {
  let time = 0;
  const timers: { run: () => void; ms: number; cleared: boolean }[] = [];
  const track = { stopped: false, stop() { this.stopped = true; } };
  const stream = { getTracks: () => [track] } as unknown as MediaStream;
  let micRequests = 0;
  let resolveMic: ((s: MediaStream) => void) | null = null;
  let fake: (MediaRecorderLike & { started: boolean }) | null = null;
  let askedType: string | undefined;

  const deps: RecorderDeps = {
    getMicrophone: () => {
      micRequests++;
      if (options.micError) return Promise.reject(options.micError);
      return new Promise((resolve) => (resolveMic = resolve));
    },
    createMediaRecorder: (_stream, mimeType) => {
      askedType = mimeType;
      type Handler = ((event: unknown) => void) | null;
      const r: { mimeType: string; ondataavailable: Handler; onstop: Handler; onerror: Handler; started: boolean; start(): void; stop(): void } = {
        mimeType: options.mimeType ?? mimeType ?? "",
        ondataavailable: null,
        onstop: null,
        onerror: null,
        started: false,
        start() { this.started = true; },
        stop() {
          this.ondataavailable?.({ data: new Blob(["audio"], { type: this.mimeType }) });
          this.onstop?.(new Event("stop"));
        },
      };
      fake = r as unknown as MediaRecorderLike & { started: boolean };
      return fake;
    },
    isTypeSupported: (t) => (options.supported ?? ["audio/mp4"]).includes(t),
    now: () => time,
    setTimeout: (run, ms) => {
      const t = { run, ms, cleared: false };
      timers.push(t);
      return t;
    },
    clearTimeout: (t) => {
      (t as { cleared: boolean }).cleared = true;
    },
  };

  const states: RecorderState[] = [];
  const recorder = createRecorder(deps, (s) => states.push(s));
  return {
    recorder,
    states,
    track,
    timers,
    get micRequests() { return micRequests; },
    get fake() { return fake; },
    get askedType() { return askedType; },
    grantMic: async () => {
      resolveMic?.(stream);
      await Promise.resolve();
      await Promise.resolve();
    },
    advance: (seconds: number) => {
      time += seconds * 1000;
    },
  };
}

describe("recorder", () => {
  it("asks for the microphone only when recording starts (DATA-6)", async () => {
    const t = setup();
    expect(t.micRequests).toBe(0);
    const started = t.recorder.start();
    expect(t.micRequests).toBe(1);
    expect(t.recorder.getState().status).toBe("starting");
    await t.grantMic();
    await started;
    expect(t.recorder.getState().status).toBe("recording");
    expect(t.fake?.started).toBe(true);
  });

  it("records, stops, releases the microphone, and hands over a file", async () => {
    const t = setup();
    const started = t.recorder.start();
    await t.grantMic();
    await started;
    t.advance(12.4);
    t.recorder.stop();
    const state = t.recorder.getState();
    expect(state.status).toBe("recorded");
    if (state.status !== "recorded") return;
    expect(state.seconds).toBeCloseTo(12.4);
    expect(state.audio.name).toBe("description.m4a");
    expect(state.audio.type).toBe("audio/mp4");
    expect(state.note).toBeNull();
    expect(t.track.stopped).toBe(true);
    expect(t.timers[0].cleared).toBe(true);
  });

  it("stops on its own at the longest length, and says so", async () => {
    const t = setup();
    const started = t.recorder.start();
    await t.grantMic();
    await started;
    expect(t.timers[0].ms).toBe(maxRecordingSeconds * 1000);
    t.advance(maxRecordingSeconds);
    t.timers[0].run();
    const state = t.recorder.getState();
    expect(state.status === "recorded" && state.note).toBe("Recording stopped at 3:00, the longest it can be.");
  });

  it("treats a very short recording as a mis-tap", async () => {
    const t = setup();
    const started = t.recorder.start();
    await t.grantMic();
    await started;
    t.advance(0.3);
    t.recorder.stop();
    expect(t.recorder.getState()).toMatchObject({ status: "error", message: expect.stringContaining("too short") });
    expect(t.track.stopped).toBe(true);
  });

  it("explains a refused microphone, and can try again", async () => {
    const refused = Object.assign(new Error("denied"), { name: "NotAllowedError" });
    const t = setup({ micError: refused });
    await t.recorder.start();
    expect(t.recorder.getState()).toMatchObject({ status: "error", message: expect.stringContaining("microphone") });
    await t.recorder.start();
    expect(t.micRequests).toBe(2);
  });

  it("discards a recording in progress without keeping it", async () => {
    const t = setup();
    const started = t.recorder.start();
    await t.grantMic();
    await started;
    t.recorder.discard();
    expect(t.recorder.getState()).toEqual({ status: "idle" });
    expect(t.track.stopped).toBe(true);
    expect(t.states.some((s) => s.status === "recorded")).toBe(false);
  });

  it("releases a microphone that arrives after the screen closed", async () => {
    const t = setup();
    const started = t.recorder.start();
    t.recorder.discard();
    await t.grantMic();
    await started;
    expect(t.track.stopped).toBe(true);
    expect(t.recorder.getState()).toEqual({ status: "idle" });
    expect(t.fake).toBeNull();
  });

  it("ignores a second tap on Record while starting", async () => {
    const t = setup();
    const first = t.recorder.start();
    void t.recorder.start();
    expect(t.micRequests).toBe(1);
    await t.grantMic();
    await first;
  });
});

describe("recorder helpers", () => {
  it("prefers the format iPhone records, then WebM", () => {
    expect(chooseAudioType(() => true)).toBe("audio/mp4;codecs=mp4a.40.2");
    expect(chooseAudioType((t) => t === "audio/mp4")).toBe("audio/mp4");
    expect(chooseAudioType((t) => t.startsWith("audio/webm"))).toBe("audio/webm;codecs=opus");
    expect(chooseAudioType(() => false)).toBeUndefined();
    expect(chooseAudioType(() => { throw new Error("no"); })).toBeUndefined();
  });

  it("names files so the transcription service knows the format", () => {
    expect(audioFileName("audio/mp4")).toBe("description.m4a");
    expect(audioFileName("audio/webm;codecs=opus")).toBe("description.webm");
    expect(audioFileName("audio/ogg")).toBe("description.ogg");
  });

  it("formats the timer", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(7.9)).toBe("0:07");
    expect(formatDuration(102)).toBe("1:42");
  });

  it("gives a plain message for each microphone problem", () => {
    expect(microphoneErrorMessage({ name: "NotFoundError" })).toBe("No microphone was found.");
    expect(microphoneErrorMessage({ name: "NotReadableError" })).toContain("busy");
    expect(microphoneErrorMessage("odd")).toBe("Recording couldn't start. Try again.");
  });
});
