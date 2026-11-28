# 0004. Resize photos on the phone before upload

**Status:** Accepted
**Date:** 2026-11-27

## Context

iPhone photos are often 3 to 5 MB each. A first bulk capture of 200 to 300 patterns, with front and back sleeve photos, means hundreds of uploads. Each photo is stored in Supabase and sleeve photos are sent to the Claude API.

## Decision

Before upload, the phone resizes each photo to about 1600 px on the long side and saves it as JPEG. It also makes a thumbnail of about 30 KB for the offline copy.

## Why

- Saves storage, upload time, and AI cost.
- 1600 px keeps sleeve text and yardage charts readable.
- Faster uploads keep capture quick, which is the biggest adoption risk.

## Consequences

- The full-size original stays only on the phone.
- If the M3 sleeve-reading test shows charts are hard to read at 1600 px, raise the size for pattern photos only.
