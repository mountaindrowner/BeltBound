# industry.shipyard

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/industry.shipyard/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `industry.shipyard` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Raw results (unmodified): `audio/pixellab/raw/industry.shipyard/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/industry.shipyard/1.wav`
- Cleaned: `audio/pixellab/clean/industry.shipyard.mp3` → served as `public/assets/audio/industry.shipyard.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `000f68cd-2985-4315-b3b6-65c00160f258`; 2026-11-28T19:01:58.728302+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6881.7 → 6880.7 around the call. Note: M5-ART-03 sub-batch S2: assembler, shipyard and expedition
  - `prompt`: "a huge orbital shipyard gantry crane moving a heavy hull section: deep servo motors, a heavy metal clang and hydraulic hiss"
  - `seconds`: 1.6
  - `name`: "BELTBORN industry.shipyard"
  - result 1.wav: id `b040e216-ab3f-482d-b9a5-c2d8a8cc302e`, status completed, 1579 ms
- /v2/sound-effects → 2.wav; background job `3b0048e2-0cf3-4e75-bd2d-42593acc73c8`; 2026-11-28T19:02:08.720754+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6880.7 → 6879.7 around the call. Note: M5-ART-03 sub-batch S2: assembler, shipyard and expedition
  - `prompt`: "a huge orbital shipyard gantry crane moving a heavy hull section: deep servo motors, a heavy metal clang and hydraulic hiss"
  - `seconds`: 1.6
  - `name`: "BELTBORN industry.shipyard"
  - result 2.wav: id `6d8e0674-9b00-4f78-a4c3-5bf43b02b5c3`, status completed, 1579 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: a heavy low-mid body (48.5% at 60-250 Hz) peaking with the clang a third of the way in; take 2 is level throughout with no clear event. 0.4 s fade-out (the clip ran to its end).

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.4 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-2.83 dB); mono MP3 96 kbps.
- Measured (clean index): 1.589 s, 19748 bytes, peak -2.02 dBFS, RMS -15.24 dBFS, -15.24 LUFS, true peak -1.98 dBTP; sha256 `411b8dd96d9df267957d64a5535881c48f65ac15e09b10dd688e7ffb3809015f`.
- In the game: cue `industry.shipyard` (the shipyard moves a hull section into place (a build stage advances)), sample gain 0.308 in the effects group; predicted in-mix RMS -24.0 dBFS (target: -24 dBFS). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/industry.shipyard.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
