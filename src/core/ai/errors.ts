/**
 * The one error the AI layer throws, so screens can react without knowing
 * which provider failed (ARCH-6, VOICE-8).
 *
 * - "unavailable": the service couldn't be reached or is busy. Trying again may work.
 * - "unreadable": the service answered but couldn't use the input. Ask for a new recording or typed details.
 * - "not_configured": an API key is missing on the server.
 * - "limit": the monthly AI limit is reached (BETA-5).
 */
export type AiErrorKind = "unavailable" | "unreadable" | "not_configured" | "limit";

export class AiServiceError extends Error {
  constructor(
    readonly kind: AiErrorKind,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "AiServiceError";
  }

  get canRetry(): boolean {
    return this.kind === "unavailable";
  }
}

/** Throws if this code is running in the browser. AI calls and keys stay on the server. */
export function assertServer(): void {
  if (typeof window !== "undefined") {
    throw new Error("The AI service layer runs on the server only.");
  }
}

/** Reads a required key, with a clear message when it's missing (OSS-2). */
export function requireKey(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new AiServiceError("not_configured", `Missing ${name}. Add it to .env.local, or to the Vercel settings.`);
  }
  return value;
}
