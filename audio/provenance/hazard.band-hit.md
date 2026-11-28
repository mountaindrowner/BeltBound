# hazard.band-hit

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/hazard.band-hit/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `hazard.band-hit` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Raw results (unmodified): `audio/pixellab/raw/hazard.band-hit/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/hazard.band-hit/1.wav`
- Cleaned: `audio/pixellab/clean/hazard.band-hit.mp3` → served as `public/assets/audio/hazard.band-hit.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `e907f88e-8178-464d-9f0d-6dc8eecfecf5`; 2026-11-28T18:59:55.771833+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6889.7 → 6888.7 around the call. Note: M5-ART-03 sub-batch S1: comet hazards and xenon
  - `prompt`: "a spaceship hull pelted by a burst of small ice fragments: sharp glassy ticks and a short metallic thump"
  - `seconds`: 0.8
  - `name`: "BELTBORN hazard.band-hit"
  - result 1.wav: id `c34cb2fc-9a6c-4622-bcd4-25090f5710cc`, status completed, 836 ms
- /v2/sound-effects → 2.wav; background job `74629ee7-7500-48f8-b954-bae3581d7b5d`; 2026-11-28T19:00:05.460435+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6888.7 → 6887.7 around the call. Note: M5-ART-03 sub-batch S1: comet hazards and xenon
  - `prompt`: "a spaceship hull pelted by a burst of small ice fragments: sharp glassy ticks and a short metallic thump"
  - `seconds`: 0.8
  - `name`: "BELTBORN hazard.band-hit"
  - result 2.wav: id `120fc74d-affb-43aa-ba89-4641c707ea22`, status completed, 836 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: glassy ticks over a metallic thump (18.5% energy at 60-250 Hz) that reads as an impact on the hull; take 2 is thin ticks only (2.5%). Cut to 0.66 s so repeated hits do not smear.

## Cleaning

- Trimmed to auto–0.66 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.15 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.51 dB); mono MP3 96 kbps.
- Measured (clean index): 0.67 s, 8777 bytes, peak -1.6 dBFS, RMS -21.21 dBFS, -17.59 LUFS, true peak -1.09 dBTP; sha256 `a647c414041b674a369ff6af2392f5622578918559576a56869c600635a2d08d`.
- In the game: cue `hazard.band-hit` (ice from a hazard band strikes the ship), sample gain 0.487 in the effects group; predicted in-mix RMS -26.0 dBFS (target: -26 dBFS). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/hazard.band-hit.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
