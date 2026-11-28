# loop.mining.ferrite

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/loop.mining.ferrite/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `loop.mining.ferrite` (sound loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/loop.mining.ferrite/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/loop.mining.ferrite/1.wav`
- Cleaned: `audio/pixellab/clean/loop.mining.ferrite.mp3` → served as `public/assets/audio/loop.mining.ferrite.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `8fa756db-33e5-4971-be45-6d883c1deb35`; 2026-11-28T16:54:01.949587+00:00; charged 2 generations (quoted 2; `usage` in the response: null). Note: sub-batch S3: mining beam, engine, vent and deep-scan loops
  - `prompt`: "a continuous sci-fi mining laser beam cutting into iron-rich rock: a steady buzzing hum with gritty sparking crackle, constant, no start or end"
  - `seconds`: 3.2
  - `name`: "BELTBORN loop.mining.ferrite"
  - result 1: id `f8101245-2229-4237-aa7f-9f310d3be93d`, status completed, 3158 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Steady stretch 0.3–2.5 s of the raw take, made periodic with a 0.3 s equal-power crossfade, padded 0.25 s each side with its own loop; 30 Hz high-pass; peak-normalised to −1.5 dBFS (-0.11 dB); mono MP3 96 kbps.
- Measured (clean index): 2.7 s, 33227 bytes, peak -2.41 dBFS, RMS -18.02 dBFS, -15.68 LUFS, true peak -2.07 dBTP, loop 0.25–2.45 s, seam correlation 0.9504, jump 0.02× a typical step; sha256 `b6535b86277980ade87016e7f38a1e2e97d20c994269ccb1c6bc796d95102498`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/loop.mining.ferrite.png` (seam: `audio/review/loop.mining.ferrite.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
