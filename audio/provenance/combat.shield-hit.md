# combat.shield-hit

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.shield-hit/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.shield-hit` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.shield-hit/1.wav`, `audio/pixellab/raw/combat.shield-hit/2.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.shield-hit/1.wav`
- Cleaned: `audio/pixellab/clean/combat.shield-hit.mp3` → served as `public/assets/audio/combat.shield-hit.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `4ffde236-c3e2-409c-ab91-7d1643fdab51`; 2026-11-28T16:52:09.010157+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S2: weapons, hits, alarm, explosion
  - `prompt`: "an energy shield absorbing a laser hit: a short shimmering electric fizz impact"
  - `seconds`: 0.6
  - `name`: "BELTBORN combat.shield-hit"
  - result 1: id `c5189aa7-c557-4f5f-a7db-7a2530c42a22`, status completed, 557 ms
- /v2/sound-effects → 2.wav; background job `8e043346-a26e-4e79-a45c-31de036950e2`; 2026-11-28T16:52:38.984104+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S2: weapons, hits, alarm, explosion
  - `prompt`: "an energy shield absorbing a laser hit: a short shimmering electric fizz impact"
  - `seconds`: 0.6
  - `name`: "BELTBORN combat.shield-hit"
  - result 2: id `e3f127e4-8f62-41e4-a894-4eb3339ce9ae`, status completed, 557 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Take 1 of 2: decays to silence by 0.5 s; take 2 swelled in late.

## Cleaning

- Trimmed to auto–0.36 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.14 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-3.61 dB); mono MP3 96 kbps.
- Measured (clean index): 0.37 s, 5329 bytes, peak -1.02 dBFS, RMS -16.21 dBFS, None LUFS, true peak -0.16 dBTP; sha256 `ef166cb16fe79521b4eb3fb214e242762a710b5f048e50d760190e9db87e6c2e`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.shield-hit.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
