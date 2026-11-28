# ui.confirm

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/ui.confirm/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `ui.confirm` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/ui.confirm/1.wav`, `audio/pixellab/raw/ui.confirm/2.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/ui.confirm/1.wav`
- Cleaned: `audio/pixellab/clean/ui.confirm.mp3` → served as `public/assets/audio/ui.confirm.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `79995e9c-4d17-465e-8094-09841767ef93`; 2026-11-28T16:50:00.015890+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S1: UI and mining one-shots
  - `prompt`: "a short pleasant rising two-note digital chime confirming a purchase in a clean sci-fi console interface"
  - `seconds`: 0.5
  - `name`: "BELTBORN ui.confirm"
  - result 1: id `5eccef5f-1d72-4f70-ba9c-104a783219ce`, status completed, 464 ms
- /v2/sound-effects → 2.wav; background job `abc81a2c-8f25-4af4-adc5-50b1982dbd6f`; 2026-11-28T16:50:09.673467+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S1: UI and mining one-shots
  - `prompt`: "a short pleasant rising two-note digital chime confirming a purchase in a clean sci-fi console interface"
  - `seconds`: 0.5
  - `name`: "BELTBORN ui.confirm"
  - result 2: id `1b094a7f-516b-46ab-b3f1-2d2e3f0686ff`, status completed, 464 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Take 1 of 2: two tones with a short gap (0.33 s), cut before its tail; take 2 swelled in slowly.

## Cleaning

- Trimmed to auto–0.34 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.04 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-1.84 dB); mono MP3 96 kbps.
- Measured (clean index): 0.35 s, 5015 bytes, peak -1.95 dBFS, RMS -8.48 dBFS, None LUFS, true peak -1.95 dBTP; sha256 `72c2a33a1886da9b2c31555f22a9d20ea8553095357f3c19f5046f571752efd0`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/ui.confirm.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
