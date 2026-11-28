# loop.mining.silicate

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/loop.mining.silicate/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `loop.mining.silicate` (sound loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/loop.mining.silicate/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/loop.mining.silicate/1.wav`
- Cleaned: `audio/pixellab/clean/loop.mining.silicate.mp3` → served as `public/assets/audio/loop.mining.silicate.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `8143f3fb-2888-445a-9588-15d5189160c7`; 2026-11-28T16:54:11.341350+00:00; charged 2 generations (quoted 2; `usage` in the response: null). Note: sub-batch S3: mining beam, engine, vent and deep-scan loops
  - `prompt`: "a continuous sci-fi mining laser beam cutting into sandy silicate rock: a steady soft hum with crisp sandy crackling, constant, no start or end"
  - `seconds`: 3.2
  - `name`: "BELTBORN loop.mining.silicate"
  - result 1: id `44e632bd-13d4-416b-b9c2-f4fa9dd97a31`, status completed, 3158 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Steady stretch 0.3–2.5 s of the raw take, made periodic with a 0.3 s equal-power crossfade, padded 0.25 s each side with its own loop; 30 Hz high-pass; peak-normalised to −1.5 dBFS (-2.05 dB); mono MP3 96 kbps.
- Measured (clean index): 2.7 s, 33227 bytes, peak -1.97 dBFS, RMS -17.67 dBFS, -18.54 LUFS, true peak -1.81 dBTP, loop 0.25–2.45 s, seam correlation 0.9929, jump 0.24× a typical step; sha256 `8e66a688252d0879c50c0afa47b1a4033436fecd4f2a810dc0ea592d300dd7c7`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/loop.mining.silicate.png` (seam: `audio/review/loop.mining.silicate.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
