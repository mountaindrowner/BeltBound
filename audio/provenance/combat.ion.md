# combat.ion

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.ion/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.ion` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.ion/1.wav`, `audio/pixellab/raw/combat.ion/2.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.ion/1.wav`
- Cleaned: `audio/pixellab/clean/combat.ion.mp3` → served as `public/assets/audio/combat.ion.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `009f8336-a156-4909-9f88-f7b3ee29dadf`; 2026-11-28T16:50:29.066421+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S2: weapons, hits, alarm, explosion
  - `prompt`: "a single sci-fi ion cannon shot: a crackling blue electric discharge with a deep wobble"
  - `seconds`: 0.8
  - `name`: "BELTBORN combat.ion"
  - result 1: id `dd200e04-1a96-48be-aeee-aa1c2e1a0ba3`, status completed, 836 ms
- /v2/sound-effects → 2.wav; background job `8f934e43-86aa-4074-afe8-c05502703cec`; 2026-11-28T16:50:38.386850+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S2: weapons, hits, alarm, explosion
  - `prompt`: "a single sci-fi ion cannon shot: a crackling blue electric discharge with a deep wobble"
  - `seconds`: 0.8
  - `name`: "BELTBORN combat.ion"
  - result 2: id `2b314d06-07c5-4448-91fc-4f3a02c08c0a`, status completed, 836 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Take 1 of 2: brighter discharge (centroid 2.8 kHz against 1.8 kHz) to stay distinct from the autocannon. Cut to 0.34 s (cadence 3 a second).

## Cleaning

- Trimmed to auto–0.34 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.14 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4 dB); mono MP3 96 kbps.
- Measured (clean index): 0.35 s, 5015 bytes, peak -2.13 dBFS, RMS -13.67 dBFS, None LUFS, true peak -2.13 dBTP; sha256 `4fdb9cf9ffa2dd0f94419c5639f4720af1d797dade12b362f15c971e64889746`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.ion.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
