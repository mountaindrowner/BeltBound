# combat.alarm

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.alarm/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.alarm` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.alarm/1.wav`, `audio/pixellab/raw/combat.alarm/2.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.alarm/2.wav`
- Cleaned: `audio/pixellab/clean/combat.alarm.mp3` → served as `public/assets/audio/combat.alarm.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `463cdafb-badc-439d-baea-6d2cc8e58866`; 2026-11-28T16:53:32.343834+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S2: weapons, hits, alarm, explosion
  - `prompt`: "a short spaceship cockpit hostile-contact alert: two urgent rising warning tones"
  - `seconds`: 1.0
  - `name`: "BELTBORN combat.alarm"
  - result 1: id `c308430f-6838-4582-9abf-79b9817a0ac3`, status completed, 1022 ms
- /v2/sound-effects → 2.wav; background job `eaa7e79f-0bba-4f0e-b78e-acfd26944a4c`; 2026-11-28T16:53:41.700644+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S2: weapons, hits, alarm, explosion
  - `prompt`: "a short spaceship cockpit hostile-contact alert: two urgent rising warning tones"
  - `seconds`: 1.0
  - `name`: "BELTBORN combat.alarm"
  - result 2: id `660226ae-35b0-4d26-82bd-48290b6ff442`, status completed, 1022 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Take 2 of 2: the tone changes shape after 0.15 s (take 1 was one flat tone).

## Cleaning

- Trimmed to 0.08–0.7 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.12 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-3.19 dB); mono MP3 96 kbps.
- Measured (clean index): 0.63 s, 8463 bytes, peak -1.91 dBFS, RMS -11.91 dBFS, -9.38 LUFS, true peak -1.71 dBTP; sha256 `13f37fdd744f89b9ac5616f478c58cc85a31d6b1215d73fa32bd98cb04418407`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.alarm.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
