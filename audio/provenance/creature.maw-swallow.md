# creature.maw-swallow

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/creature.maw-swallow/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `creature.maw-swallow` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Raw results (unmodified): `audio/pixellab/raw/creature.maw-swallow/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/creature.maw-swallow/1.wav`
- Cleaned: `audio/pixellab/clean/creature.maw-swallow.mp3` → served as `public/assets/audio/creature.maw-swallow.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `5bfafaef-2e6b-4da4-8ae4-8cbd93e2530e`; 2026-11-28T19:03:19.837111+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6873.7 → 6872.7 around the call. Note: M5-ART-03 sub-batch S3: Comet Maw
  - `prompt`: "a giant creature gulping a mass of ice and debris: a deep rushing suction, crunching ice and a heavy low thud"
  - `seconds`: 1.6
  - `name`: "BELTBORN creature.maw-swallow"
  - result 1.wav: id `7d3d657f-ca20-4c9f-be27-d3d2e394f6ce`, status completed, 1579 ms
- /v2/sound-effects → 2.wav; background job `1411a243-c669-4465-bb5c-da06bbefd702`; 2026-11-28T19:03:30.216456+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6872.7 → 6871.7 around the call. Note: M5-ART-03 sub-batch S3: Comet Maw
  - `prompt`: "a giant creature gulping a mass of ice and debris: a deep rushing suction, crunching ice and a heavy low thud"
  - `seconds`: 1.6
  - `name`: "BELTBORN creature.maw-swallow"
  - result 2.wav: id `ba14c58b-41b8-4e14-8f9f-6c7efd67ffc4`, status completed, 1579 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: a rushing suction with crunching ice that decays on its own; take 2 is 67% sub. Cut at 1.38 s.

## Cleaning

- Trimmed to auto–1.38 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.15 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-3.81 dB); mono MP3 96 kbps.
- Measured (clean index): 1.335 s, 16927 bytes, peak -1.89 dBFS, RMS -13.8 dBFS, -13.77 LUFS, true peak -1.84 dBTP; sha256 `a58e4a29b124359528170a09d52c0984072d032b941f59b779518d35b793baa4`.
- In the game: cue `creature.maw-swallow` (the Comet Maw swallows cargo, ice or a decoy), sample gain 0.369 in the effects group; predicted in-mix RMS -21.0 dBFS (target: -21 dBFS). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/creature.maw-swallow.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
