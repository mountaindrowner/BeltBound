# creature.maw-crack

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/creature.maw-crack/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `creature.maw-crack` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Raw results (unmodified): `audio/pixellab/raw/creature.maw-crack/2.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (1.wav) are in the repository too
- Chosen: `audio/pixellab/raw/creature.maw-crack/2.wav`
- Cleaned: `audio/pixellab/clean/creature.maw-crack.mp3` → served as `public/assets/audio/creature.maw-crack.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `177b70d1-5e4a-4fe0-9b8f-032307e28c21`; 2026-11-28T19:03:59.489020+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6869.7 → 6868.7 around the call. Note: M5-ART-03 sub-batch S3: Comet Maw
  - `prompt`: "a massive plate of ice shattering off a giant creature in space: a loud splitting crack, falling ice shards and a deep groan"
  - `seconds`: 1.6
  - `name`: "BELTBORN creature.maw-crack"
  - result 1.wav: id `75f8bfaf-443f-4543-a8aa-438a38d4c671`, status completed, 1579 ms
- /v2/sound-effects → 2.wav; background job `294548da-ffec-46b3-b7ed-7424bff7ae24`; 2026-11-28T19:04:18.253738+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6868.7 → 6867.7 around the call. Note: M5-ART-03 sub-batch S3: Comet Maw
  - `prompt`: "a massive plate of ice shattering off a giant creature in space: a loud splitting crack, falling ice shards and a deep groan"
  - `seconds`: 1.6
  - `name`: "BELTBORN creature.maw-crack"
  - result 2.wav: id `7209c3a4-b07f-4ecc-8fb5-b44eb5ba628c`, status completed, 1579 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 2 of 2: the louder split with more crack (48% at 250-2000 Hz) and a natural decay; take 1 is quieter and duller. Cut at 1.4 s.

## Cleaning

- Trimmed to auto–1.4 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.2 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.51 dB); mono MP3 96 kbps.
- Measured (clean index): 1.399 s, 17554 bytes, peak -1.57 dBFS, RMS -16.2 dBFS, -13.86 LUFS, true peak -1.45 dBTP; sha256 `2f5583b3b3f7fcb3e7a15117381a5783465e4af16dcb9b44344751ba4b09ecf8`.
- In the game: cue `creature.maw-crack` (one of the Comet Maw's ice plates breaks (phase change, paired with its damaged sprite)), sample gain 0.612 in the effects group; predicted in-mix RMS -19.0 dBFS (target: -19 dBFS). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/creature.maw-crack.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
