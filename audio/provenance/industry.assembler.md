# industry.assembler

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/industry.assembler/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `industry.assembler` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Raw results (unmodified): `audio/pixellab/raw/industry.assembler/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/industry.assembler/1.wav`
- Cleaned: `audio/pixellab/clean/industry.assembler.mp3` → served as `public/assets/audio/industry.assembler.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `917e592d-abb2-4429-8017-cbf1d24a4491`; 2026-11-28T19:01:38.913751+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6883.7 → 6882.7 around the call. Note: M5-ART-03 sub-batch S2: assembler, shipyard and expedition
  - `prompt`: "a factory assembler machine in a space station: robotic arms whirring, a quick rivet gun burst and a clamp locking"
  - `seconds`: 1.4
  - `name`: "BELTBORN industry.assembler"
  - result 1.wav: id `edcb6b5e-6f24-4444-983e-ddaf77c4ce87`, status completed, 1393 ms
- /v2/sound-effects → 2.wav; background job `ac3ece20-2c41-4575-8ae7-8ccc7f99a111`; 2026-11-28T19:01:48.890845+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6882.7 → 6881.7 around the call. Note: M5-ART-03 sub-batch S2: assembler, shipyard and expedition
  - `prompt`: "a factory assembler machine in a space station: robotic arms whirring, a quick rivet gun burst and a clamp locking"
  - `seconds`: 1.4
  - `name`: "BELTBORN industry.assembler"
  - result 2.wav: id `9c525119-61be-4787-9a53-5037e03c8c60`, status completed, 1393 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: separate machine events (whirr, rivet burst, clamp) read as one assembly step; take 2 is a continuous drone with a single event at the end. Whole clip with a 0.25 s fade-out (it ran to the end of the clip).

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.25 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.48 dB); mono MP3 96 kbps.
- Measured (clean index): 1.403 s, 17554 bytes, peak -1.33 dBFS, RMS -18.97 dBFS, -15.83 LUFS, true peak -1.38 dBTP; sha256 `62d0af2102fe22bed17079831ff3b70aea69cd4a58cdf0633b806512f477b473`.
- In the game: cue `industry.assembler` (the component assembler runs one assembly step), sample gain 0.299 in the effects group; predicted in-mix RMS -28.0 dBFS (target: -28 dBFS). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/industry.assembler.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
