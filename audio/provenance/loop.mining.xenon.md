# loop.mining.xenon

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/loop.mining.xenon/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `loop.mining.xenon` (sound loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Raw results (unmodified): `audio/pixellab/raw/loop.mining.xenon/1.wav` is in the repository; every request has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/loop.mining.xenon/1.wav`
- Cleaned: `audio/pixellab/clean/loop.mining.xenon.mp3` → served as `public/assets/audio/loop.mining.xenon.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `a13062b3-f978-4f8c-839b-9b5bcd70ef85`; 2026-11-28T19:00:43.959853+00:00; charged 2.0 generations (quoted 2; `usage` in the response: null); balance 6885.7 → 6883.7 around the call. Note: M5-ART-03 sub-batch S1: xenon beam loop
  - `prompt`: "a continuous sci-fi mining laser beam venting pressurised gas from comet ice: a steady hum with a thin airy hiss and faint crystalline ringing, constant, no start or end"
  - `seconds`: 3.2
  - `name`: "BELTBORN loop.mining.xenon"
  - result 1.wav: id `efee8de0-7c9f-4288-b47e-e237696149b8`, status completed, 3158 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Only take (2 generations at 3.2 s). Steady across the clip (RMS by eighths within 0.6 dB); a stretch from 0.4 s, 2.2 s long, made periodic with a 0.3 s crossfade, like the other beam loops.

## Cleaning

- Steady stretch 0.4–2.6 s of the raw take, made periodic with a 0.3 s equal-power crossfade, padded 0.25 s each side with its own loop; 30 Hz high-pass; peak-normalised to −1.5 dBFS (-1.35 dB); mono MP3 96 kbps.
- Measured (clean index): 2.7 s, 33227 bytes, peak -2.12 dBFS, RMS -14.18 dBFS, -12.42 LUFS, true peak -2.08 dBTP, loop 0.25–2.45 s, seam correlation 0.9871, jump 0.7× a typical step; sha256 `3cf90ccf47ebb2e8a7feb1eb6982a05fca6c9d516d565ecf58f7612da2f3c78b`.
- In the game: loop `loop.mining.xenon` (the mining beam on xenon-bearing comet ice (the ore-specific beam loop, like loop.mining.ice)), sample gain 0.159 in the effects group; predicted in-mix RMS -28.7 dBFS (target: the level of loop.mining.ice). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, seam checks and the spectrogram `audio/review/loop.mining.xenon.png` (seam: `audio/review/loop.mining.xenon.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
