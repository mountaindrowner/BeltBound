# loop.deep-scan

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/loop.deep-scan/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `loop.deep-scan` (sound loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/loop.deep-scan/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/loop.deep-scan/1.wav`
- Cleaned: `audio/pixellab/clean/loop.deep-scan.mp3` → served as `public/assets/audio/loop.deep-scan.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `b929767c-25e2-4772-b867-e2189bc4c0ab`; 2026-11-28T16:55:17.151559+00:00; charged 2 generations (quoted 2; `usage` in the response: null). Note: sub-batch S3: mining beam, engine, vent and deep-scan loops
  - `prompt`: "a steady soft pulsing sci-fi scanner hum with faint data chirps, constant, no start or end"
  - `seconds`: 3.2
  - `name`: "BELTBORN loop.deep-scan"
  - result 1: id `2ef77201-2fb1-46c1-bd1a-abf39de215cd`, status completed, 3158 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

The only take pulses irregularly and drops out for 0.1 s near 1.0 s; the loop uses 1.1-3.0 s, so it repeats its pulse pattern every 1.6 s rather than on a beat.

## Cleaning

- Steady stretch 1.1–2.7 s of the raw take, made periodic with a 0.3 s equal-power crossfade, padded 0.25 s each side with its own loop; 30 Hz high-pass; peak-normalised to −1.5 dBFS (-0.86 dB); mono MP3 96 kbps.
- Measured (clean index): 2.1 s, 26018 bytes, peak -1.94 dBFS, RMS -14.94 dBFS, -17.45 LUFS, true peak -1.94 dBTP, loop 0.25–1.85 s, seam correlation 0.9999, jump 0.36× a typical step; sha256 `b6eae83f8582f005b95807ce192a2a05c2e6e5b2a9fe27f2850799aef34bf8d8`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/loop.deep-scan.png` (seam: `audio/review/loop.deep-scan.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
