# ui.snap

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/ui.snap/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `ui.snap` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/ui.snap/1.wav`, `audio/pixellab/raw/ui.snap/2.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/ui.snap/1.wav`
- Cleaned: `audio/pixellab/clean/ui.snap.mp3` → served as `public/assets/audio/ui.snap.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `a7a798c1-79be-4b5e-8c16-fe12f619f65e`; 2026-11-28T16:50:55.585667+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S1: UI and mining one-shots
  - `prompt`: "a chunky satisfying mechanical snap of a metal ship module locking into its mount, short and clean"
  - `seconds`: 0.5
  - `name`: "BELTBORN ui.snap"
  - result 1: id `2a722067-a16f-4bfc-aade-960f33959106`, status completed, 464 ms
- /v2/sound-effects → 2.wav; background job `014dfd46-9ea7-46bf-995b-360a3499cfcc`; 2026-11-28T16:51:58.741075+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S1: UI and mining one-shots
  - `prompt`: "a chunky satisfying mechanical snap of a metal ship module locking into its mount, short and clean"
  - `seconds`: 0.5
  - `name`: "BELTBORN ui.snap"
  - result 2: id `3ba82f5a-eb5f-47f2-ade0-669ab4f5eb0e`, status completed, 464 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Take 1 of 2: two sharp transients 0.1 s apart (a snap and its catch), quiet tail; take 2 was busier.

## Cleaning

- Trimmed to auto–0.3 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.08 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.45 dB); mono MP3 96 kbps.
- Measured (clean index): 0.299 s, 4388 bytes, peak -1.13 dBFS, RMS -26.74 dBFS, None LUFS, true peak -1.08 dBTP; sha256 `499e81b7a94dde4ae0ebdb273fcea01bacb5f7c6455b865d637fd53ff38c8712`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/ui.snap.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
