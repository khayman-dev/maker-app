# 0002. OpenAI for speech to text, Claude for reading photos and text

**Status:** Accepted. The folder is replaced by 0012 (`src/core/ai/`).
**Date:** 2026-11-27

## Context

Voice entry (VOICE-1 to VOICE-8) turns a spoken description into proposed attribute values. That takes two steps: audio to text, then text to attribute values. The Claude API accepts text, images, and documents. It does not accept audio.

## Decision

- **Speech to text:** OpenAI transcription API, starting with gpt-4o-mini-transcribe.
- **Text to attributes, and sleeve photo reading:** Claude API.
- Each provider sits behind its own adapter in `src/lib/ai/`.

## Why

- gpt-4o-mini-transcribe costs about 0.3 cents per minute, so under $1 a month for the alpha.
- It is accurate and accepts the audio format iPhone Safari records.
- Claude handles the reading and extraction steps.

## Consequences

- Two API accounts to manage. Set a monthly spend limit on each.
- OpenAI has announced a retirement date for gpt-4o-mini-transcribe. Swapping to another speech-to-text model or provider means changing one adapter file.
