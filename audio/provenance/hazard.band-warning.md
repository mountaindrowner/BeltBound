# hazard.band-warning

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/hazard.band-warning/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `hazard.band-warning` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Raw results (unmodified): `audio/pixellab/raw/hazard.band-warning/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/hazard.band-warning/1.wav`
- Cleaned: `audio/pixellab/clean/hazard.band-warning.mp3` → served as `public/assets/audio/hazard.band-warning.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `84b3debc-a1b0-4908-a485-4583500b2936`; 2026-11-28T18:59:36.265650+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6891.7 → 6890.7 around the call. Note: M5-ART-03 sub-batch S1: comet hazards and xenon
  - `prompt`: "a warning that a wall of fast comet ice is coming: a rising crackling hiss of ice crystals with two short cold sci-fi warning tones"
  - `seconds`: 1.4
  - `name`: "BELTBORN hazard.band-warning"
  - result 1.wav: id `d1bc3082-b142-4cee-ac06-5c56d7191969`, status completed, 1393 ms
- /v2/sound-effects → 2.wav; background job `8e216103-e5d8-4602-840f-d6233100e9f8`; 2026-11-28T18:59:46.064310+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6890.7 → 6889.7 around the call. Note: M5-ART-03 sub-batch S1: comet hazards and xenon
  - `prompt`: "a warning that a wall of fast comet ice is coming: a rising crackling hiss of ice crystals with two short cold sci-fi warning tones"
  - `seconds`: 1.4
  - `name`: "BELTBORN hazard.band-warning"
  - result 2.wav: id `b7ac37df-f0e1-4806-94b9-0969b2c5919b`, status completed, 1393 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: it builds steadily (RMS by eighths -26.6 to -9.1 dB) like something approaching, which suits a telegraph; take 2 is a flat crackle from the start. Cut at 1.32 s, before the end of the clip.

## Cleaning

- Trimmed to auto–1.32 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.12 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.51 dB); mono MP3 96 kbps.
- Measured (clean index): 1.298 s, 16300 bytes, peak -1.69 dBFS, RMS -18.28 dBFS, -15.83 LUFS, true peak -1.44 dBTP; sha256 `2a1c20d100171d707dbb0c1b07fc006769a36ffe6124e14345e5483cf01bbc37`.
- In the game: cue `hazard.band-warning` (a moving hazard band of comet ice is about to sweep through the player's position (telegraph)), sample gain 0.551 in the effects group; predicted in-mix RMS -22.0 dBFS (target: -22 dBFS). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/hazard.band-warning.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
