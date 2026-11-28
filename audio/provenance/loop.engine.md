# loop.engine

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/loop.engine/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `loop.engine` (sound loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/loop.engine/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/loop.engine/1.wav`
- Cleaned: `audio/pixellab/clean/loop.engine.mp3` → served as `public/assets/audio/loop.engine.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `911bc79e-77a2-43a3-a13a-18bf05841d33`; 2026-11-28T16:54:49.255125+00:00; charged 3 generations (quoted 3; `usage` in the response: null). Note: sub-batch S3: mining beam, engine, vent and deep-scan loops
  - `prompt`: "a small spaceship engine idling in space: a steady warm thruster rumble with a soft turbine hum, constant, no start or end"
  - `seconds`: 4.0
  - `name`: "BELTBORN loop.engine"
  - result 1: id `e9757f7b-e521-45f1-8d07-9519486fe168`, status completed, 3994 ms

Generations used for this asset: 3 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Steady stretch 0.4–3.4 s of the raw take, made periodic with a 0.4 s equal-power crossfade, padded 0.25 s each side with its own loop; 30 Hz high-pass; peak-normalised to −1.5 dBFS (-3.12 dB); mono MP3 96 kbps.
- Measured (clean index): 3.5 s, 42631 bytes, peak -1.94 dBFS, RMS -10.12 dBFS, -12.39 LUFS, true peak -1.94 dBTP, loop 0.25–3.25 s, seam correlation 1, jump 1.24× a typical step; sha256 `d9118130a0d95309852eda73dbc8c4d5d4d7722ce7667f400b32786e61bea910`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/loop.engine.png` (seam: `audio/review/loop.engine.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
