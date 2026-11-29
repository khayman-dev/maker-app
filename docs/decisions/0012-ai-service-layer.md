# 0012. AI service layer: official SDKs, one model file, in core

**Status:** Accepted
**Date:** 2026-11-29

## Context

M2 starts the AI service layer (architecture Section 6, ARCH-6). Decision 0002 chose the providers: OpenAI for speech to text, and Claude for reading text and photos. It put the adapters in `src/lib/ai/`. Since then, decision 0008 split the app into core and add-ons, and the AI layer is core.

## Decision

- The AI layer lives in `src/core/ai/`, replacing the folder named in decision 0002. Screens and server routes import only from `src/core/ai/index.ts`.
- Each provider is called through its official SDK, `@anthropic-ai/sdk` and `openai`, used on the server only.
- Model names live in `src/core/ai/models.ts`. To start: `gpt-4o-mini-transcribe` for speech to text, and `claude-opus-5-5` for extraction.
- Claude calls use structured output with a JSON schema built from the item type's `attribute_definitions`. Server-side fallback is on, so if the model declines a request, the API runs it on a fallback model in the same call.
- The model's answer is checked with the same code the edit screen uses for typed values. A value that doesn't fit goes to notes.
- Errors reach screens as one `AiServiceError` type, with a kind of "unavailable", "unreadable", or "not_configured", so a screen never needs to know which provider failed (VOICE-8).

## Why

- The SDKs handle retries, timeouts, typed errors, and file uploads, so there's less hand-written code to maintain.
- Reusing the edit screen's checks means a proposed value can't be saved in a shape a typed value couldn't have.
- One error type keeps the screens independent of the providers (ARCH-6).

## Consequences

- Two more packages to keep up to date.
- Changing a model is a one-line change in `models.ts`. Changing a provider means replacing one adapter file.
- Each extraction costs about 1 to 3 cents with `claude-opus-5-5`. The monthly AI limit (BETA-5) is still to be built, with the `ai_jobs` table.
