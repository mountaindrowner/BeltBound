# industry.hull-complete

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/industry.hull-complete/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `industry.hull-complete` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Raw results (unmodified): `audio/pixellab/raw/industry.hull-complete/2.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (1.wav) are in the repository too
- Chosen: `audio/pixellab/raw/industry.hull-complete/2.wav`
- Cleaned: `audio/pixellab/clean/industry.hull-complete.mp3` → served as `public/assets/audio/industry.hull-complete.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `101d7e93-89b1-4905-bf32-08c5c81b9c2e`; 2026-11-28T19:02:20.508157+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6879.7 → 6878.7 around the call. Note: M5-ART-03 sub-batch S2: assembler, shipyard and expedition
  - `prompt`: "a new starship finished in a shipyard: big docking clamps releasing with a hiss and a warm rising power-up hum of systems coming online"
  - `seconds`: 1.6
  - `name`: "BELTBORN industry.hull-complete"
  - result 1.wav: id `53e4b704-fdde-4f9b-974c-c19c1262c31b`, status completed, 1579 ms
- /v2/sound-effects → 2.wav; background job `12956828-ec1d-43cc-9fba-c1d4b6aefdc2`; 2026-11-28T19:02:30.402731+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6878.7 → 6877.7 around the call. Note: M5-ART-03 sub-batch S2: assembler, shipyard and expedition
  - `prompt`: "a new starship finished in a shipyard: big docking clamps releasing with a hiss and a warm rising power-up hum of systems coming online"
  - `seconds`: 1.6
  - `name`: "BELTBORN industry.hull-complete"
  - result 2.wav: id `482cd276-0bfc-44e0-96a4-defda750ede7`, status completed, 1579 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 2 of 2: a clamp transient at the start then a rising hum, with 18.3% under 60 Hz; take 1 is 56.7% sub, which would clash with music and engines. 0.45 s fade-out (the clip ran to its end).

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.45 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.18 dB); mono MP3 96 kbps.
- Measured (clean index): 1.589 s, 19748 bytes, peak -1.94 dBFS, RMS -15.75 dBFS, -15.36 LUFS, true peak -1.91 dBTP; sha256 `961cd3199dc5ce01271a6ace37c71aa59ec7a4dcd8532fdd7ea1584439082819`.
- In the game: cue `industry.hull-complete` (a manufactured or restored hull is complete), sample gain 0.518 in the effects group; predicted in-mix RMS -20.0 dBFS (target: -20 dBFS). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/industry.hull-complete.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
