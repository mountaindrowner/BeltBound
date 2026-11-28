# creature.glass-shatter

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/creature.glass-shatter/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `creature.glass-shatter` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Raw results (unmodified): `audio/pixellab/raw/creature.glass-shatter/2.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (1.wav) are in the repository too
- Chosen: `audio/pixellab/raw/creature.glass-shatter/2.wav`
- Cleaned: `audio/pixellab/clean/creature.glass-shatter.mp3` → served as `public/assets/audio/creature.glass-shatter.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `b2e759d5-e404-4905-aa08-70124f445cc8`; 2026-11-28T22:52:32.357531+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6658.7 → 6657.7 around the call. Note: M5-ART-04 sub-batch S1: Glassmother and shardling
  - `prompt`: "a huge armoured limb of glass breaking off a giant creature: a loud crystalline shatter, tinkling falling shards and a deep resonant groan, nonverbal, no voice"
  - `seconds`: 1.6
  - `name`: "BELTBORN creature.glass-shatter"
  - result 1.wav: id `448b1235-4216-4f44-b72e-2c0245d56bbf`, status completed, 1579 ms
- /v2/sound-effects → 2.wav; background job `9a81cbdc-98b9-4d81-b3d1-d10cc0b69b43`; 2026-11-28T22:52:50.634540+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6657.7 → 6656.7 around the call. Note: M5-ART-04 sub-batch S1: Glassmother and shardling
  - `prompt`: "a huge armoured limb of glass breaking off a giant creature: a loud crystalline shatter, tinkling falling shards and a deep resonant groan, nonverbal, no voice"
  - `seconds`: 1.6
  - `name`: "BELTBORN creature.glass-shatter"
  - result 2.wav: id `107c6f2d-cc0b-411c-aade-bbe6edd84ab5`, status completed, 1579 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 2 of 2: a broadband shatter with falling shards that decays sooner (RMS by eighths -9.3 to -29.8 dB by the seventh) and has less sub (42.7% under 60 Hz against 50.4%). Cut at 1.4 s.

## Cleaning

- Trimmed to auto–1.4 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.2 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.51 dB); mono MP3 96 kbps.
- Measured (clean index): 1.41 s, 17554 bytes, peak -1.58 dBFS, RMS -15.91 dBFS, -15.54 LUFS, true peak -0.79 dBTP; sha256 `d86d3d5daca63cbe376243ae1e51ae08e634e7fe70ed2b85211e005a64d66b26`.
- In the game: cue `creature.glass-shatter` (one of the Glassmother's armoured glass limbs breaks (hunt route; paired with creature.glassmother.damaged)), sample gain 0.592 in the effects group; predicted in-mix RMS -19.0 dBFS (target: -19 dBFS, written in the manifest before generation). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode. Not yet routed to a game event in this branch (the chapter 6 mechanics branch routes it).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/creature.glass-shatter.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist or real-person names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session; its `info` has a title, a description and version "dev" only) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
