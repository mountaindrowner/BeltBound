# vault.sentry

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/vault.sentry/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `vault.sentry` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Raw results (unmodified): `audio/pixellab/raw/vault.sentry/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/vault.sentry/1.wav`
- Cleaned: `audio/pixellab/clean/vault.sentry.mp3` → served as `public/assets/audio/vault.sentry.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `a5b464d0-355f-4934-af0f-d9375cce23f8`; 2026-11-28T22:58:34.213508+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6642.7 → 6641.7 around the call. Note: M5-ART-04 sub-batch S3: Silent Vault and Farwatch lab
  - `prompt`: "an ancient automated sentry drone activating: a sharp rising electronic whine, a mechanical lock and a short warning pulse"
  - `seconds`: 1.4
  - `name`: "BELTBORN vault.sentry"
  - result 1.wav: id `1a4445a3-ab9e-4833-8230-25c74ef9a5a9`, status completed, 1393 ms
- /v2/sound-effects → 2.wav; background job `afbb57b5-430a-4985-a18d-f8d28ae49f80`; 2026-11-28T22:59:09.598844+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6641.7 → 6640.7 around the call. Note: M5-ART-04 sub-batch S3: Silent Vault and Farwatch lab
  - `prompt`: "an ancient automated sentry drone activating: a sharp rising electronic whine, a mechanical lock and a short warning pulse"
  - `seconds`: 1.4
  - `name`: "BELTBORN vault.sentry"
  - result 2.wav: id `7fd35a80-af44-4a2e-9207-deddfb740375`, status completed, 1393 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: steady tonal warning lines with pulses and the most energy above 2 kHz (57%), which carries on a phone; take 2 dips 10 dB in the middle. 0.25 s fade-out.

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.25 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.51 dB); mono MP3 96 kbps.
- Measured (clean index): 1.403 s, 17554 bytes, peak -1.99 dBFS, RMS -15.67 dBFS, -12.35 LUFS, true peak -1.96 dBTP; sha256 `4f15035ce7256e1bb161a560373d2c6ee93399dd88f0492e576665b9f035b721`.
- In the game: cue `vault.sentry` (a Silent Vault sentry wakes or is disabled (6.3: survive or disable sentries)), sample gain 0.458 in the effects group; predicted in-mix RMS -21.0 dBFS (target: -21 dBFS, written in the manifest before generation). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode. Not yet routed to a game event in this branch (the chapter 6 mechanics branch routes it).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/vault.sentry.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist or real-person names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session; its `info` has a title, a description and version "dev" only) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
