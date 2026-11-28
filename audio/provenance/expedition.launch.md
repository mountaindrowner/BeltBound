# expedition.launch

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/expedition.launch/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `expedition.launch` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Raw results (unmodified): `audio/pixellab/raw/expedition.launch/2.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (1.wav) are in the repository too
- Chosen: `audio/pixellab/raw/expedition.launch/2.wav`
- Cleaned: `audio/pixellab/clean/expedition.launch.mp3` → served as `public/assets/audio/expedition.launch.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `247506e9-d6d8-4d39-9a91-38cdb1538abf`; 2026-11-28T19:02:40.181566+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6877.7 → 6876.7 around the call. Note: M5-ART-03 sub-batch S2: assembler, shipyard and expedition
  - `prompt`: "a convoy of spaceships launching together on an expedition: engines spooling up in sequence, a short radio beep and a deep surge of thrust"
  - `seconds`: 1.6
  - `name`: "BELTBORN expedition.launch"
  - result 1.wav: id `b5c51f53-5c81-41dc-8c29-73371afbd93a`, status completed, 1579 ms
- /v2/sound-effects → 2.wav; background job `8844f208-73e8-46c5-afa4-22eca1e7e6a5`; 2026-11-28T19:02:49.958503+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6876.7 → 6875.7 around the call. Note: M5-ART-03 sub-batch S2: assembler, shipyard and expedition
  - `prompt`: "a convoy of spaceships launching together on an expedition: engines spooling up in sequence, a short radio beep and a deep surge of thrust"
  - `seconds`: 1.6
  - `name`: "BELTBORN expedition.launch"
  - result 2.wav: id `35b22e46-3a72-40de-87a9-1540719e0881`, status completed, 1579 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 2 of 2: a short tonal beep at the start (the radio beep asked for) and a surge that builds; take 1 has no beep. Less sub too (2.8% against 11.4%). 0.45 s fade-out.

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.45 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-3.25 dB); mono MP3 96 kbps.
- Measured (clean index): 1.589 s, 19748 bytes, peak -1.86 dBFS, RMS -12.53 dBFS, -12.98 LUFS, true peak -1.84 dBTP; sha256 `5e5abdf1f49fc6e7c3efdd39f6f02195ed73663d166803be66e442f37dbf3a5e`.
- In the game: cue `expedition.launch` (the comet expedition launches (the player confirms the manifest and departs)), sample gain 0.401 in the effects group; predicted in-mix RMS -19.0 dBFS (target: -19 dBFS). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/expedition.launch.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
