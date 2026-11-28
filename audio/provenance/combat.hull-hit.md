# combat.hull-hit

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.hull-hit/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.hull-hit` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.hull-hit/1.wav`, `audio/pixellab/raw/combat.hull-hit/2.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.hull-hit/1.wav`
- Cleaned: `audio/pixellab/clean/combat.hull-hit.mp3` → served as `public/assets/audio/combat.hull-hit.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `d0e3941c-c0fd-4f16-9093-b1dfa98738e6`; 2026-11-28T16:53:13.580570+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S2: weapons, hits, alarm, explosion
  - `prompt`: "a laser shot hitting spaceship hull plating: a short heavy metallic impact clang with sparks"
  - `seconds`: 0.6
  - `name`: "BELTBORN combat.hull-hit"
  - result 1: id `57cc0f20-9caf-4116-a0e3-439791179f6c`, status completed, 557 ms
- /v2/sound-effects → 2.wav; background job `a7709731-8af0-412c-b9b3-4917659351eb`; 2026-11-28T16:53:23.077337+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S2: weapons, hits, alarm, explosion
  - `prompt`: "a laser shot hitting spaceship hull plating: a short heavy metallic impact clang with sparks"
  - `seconds`: 0.6
  - `name`: "BELTBORN combat.hull-hit"
  - result 2: id `f9bbf959-3996-47c7-9a2f-41f3d345d828`, status completed, 557 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Take 1 of 2: the two takes measured alike; take 1 decays slightly faster.

## Cleaning

- Trimmed to auto–0.4 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.14 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.43 dB); mono MP3 96 kbps.
- Measured (clean index): 0.41 s, 5642 bytes, peak -2.07 dBFS, RMS -15.75 dBFS, -13.95 LUFS, true peak -1.57 dBTP; sha256 `01992b8ffeb36b42eb65f11046d38a315beb139f357cbbb33255f2376db694b4`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.hull-hit.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
