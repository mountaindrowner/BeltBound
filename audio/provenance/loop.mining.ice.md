# loop.mining.ice

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/loop.mining.ice/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `loop.mining.ice` (sound loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/loop.mining.ice/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/loop.mining.ice/1.wav`
- Cleaned: `audio/pixellab/clean/loop.mining.ice.mp3` → served as `public/assets/audio/loop.mining.ice.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `fbe5a48f-a5bb-45ac-ad70-85c47b8a8874`; 2026-11-28T16:54:20.792433+00:00; charged 2 generations (quoted 2; `usage` in the response: null). Note: sub-batch S3: mining beam, engine, vent and deep-scan loops
  - `prompt`: "a continuous sci-fi mining laser beam melting water ice: a steady hum with hissing steam and crackling ice, constant, no start or end"
  - `seconds`: 3.2
  - `name`: "BELTBORN loop.mining.ice"
  - result 1: id `30c34935-3b19-4884-ae5e-fa7018561b98`, status completed, 3158 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Steady stretch 0.3–2.5 s of the raw take, made periodic with a 0.3 s equal-power crossfade, padded 0.25 s each side with its own loop; 30 Hz high-pass; peak-normalised to −1.5 dBFS (-2.59 dB); mono MP3 96 kbps.
- Measured (clean index): 2.7 s, 33227 bytes, peak -1.86 dBFS, RMS -17.23 dBFS, -14.72 LUFS, true peak -1.4 dBTP, loop 0.25–2.45 s, seam correlation 0.9624, jump 2.16× a typical step; sha256 `faa88e2e1e2785b7d3ee75309dd8072a5868b9a091995f43b6b0ad79cb71618c`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/loop.mining.ice.png` (seam: `audio/review/loop.mining.ice.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
