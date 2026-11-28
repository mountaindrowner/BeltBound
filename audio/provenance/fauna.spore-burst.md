# fauna.spore-burst

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/fauna.spore-burst/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `fauna.spore-burst` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Raw results (unmodified): `audio/pixellab/raw/fauna.spore-burst/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/fauna.spore-burst/1.wav`
- Cleaned: `audio/pixellab/clean/fauna.spore-burst.mp3` → served as `public/assets/audio/fauna.spore-burst.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `ed8cb163-3fdd-4756-b442-a5d26c62cb51`; 2026-11-28T22:54:01.749513+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6652.7 → 6651.7 around the call. Note: M5-ART-04 sub-batch S2: fauna, scanning, vault console
  - `prompt`: "an alien space creature firing a burst of spores: a soft wet puff followed by a fizzing hiss of spores scattering"
  - `seconds`: 0.8
  - `name`: "BELTBORN fauna.spore-burst"
  - result 1.wav: id `40fd6a72-c387-4597-b156-e5a6ca564b7b`, status completed, 836 ms
- /v2/sound-effects → 2.wav; background job `68c6f01f-81d2-48ec-b369-a299ccd65a03`; 2026-11-28T22:54:36.108877+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6651.7 → 6650.7 around the call. Note: M5-ART-04 sub-batch S2: fauna, scanning, vault console
  - `prompt`: "an alien space creature firing a burst of spores: a soft wet puff followed by a fizzing hiss of spores scattering"
  - `seconds`: 0.8
  - `name`: "BELTBORN fauna.spore-burst"
  - result 2.wav: id `4ee5285d-c779-47c2-8baa-bff9fa254d2f`, status completed, 836 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: a puff and fizzing hiss that decays fast (down 25 dB by the sixth eighth), which suits a projectile heard often; take 2 rings on with 21% sub. Cut at 0.6 s.

## Cleaning

- Trimmed to auto–0.6 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.15 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-3.02 dB); mono MP3 96 kbps.
- Measured (clean index): 0.591 s, 7836 bytes, peak -1.17 dBFS, RMS -18.38 dBFS, -13.8 LUFS, true peak -0.42 dBTP; sha256 `80c36d84490c34c18953866052fc8fe9e8a4bbaad74a82acfb861fd3138cf7f7`.
- In the game: cue `fauna.spore-burst` (a spore ray fires a burst of spores (a creature projectile)), sample gain 0.351 in the effects group; predicted in-mix RMS -26.0 dBFS (target: -26 dBFS, written in the manifest before generation). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode. Not yet routed to a game event in this branch (the chapter 6 mechanics branch routes it).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/fauna.spore-burst.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist or real-person names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session; its `info` has a title, a description and version "dev" only) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
