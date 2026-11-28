# loop.vent

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/loop.vent/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `loop.vent` (sound loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/loop.vent/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/loop.vent/1.wav`
- Cleaned: `audio/pixellab/clean/loop.vent.mp3` → served as `public/assets/audio/loop.vent.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `ff76395a-02ef-4f07-a803-1b2076996ac6`; 2026-11-28T16:55:07.453448+00:00; charged 3 generations (quoted 3; `usage` in the response: null). Note: sub-batch S3: mining beam, engine, vent and deep-scan loops
  - `prompt`: "a steady hissing volcanic steam vent with low bubbling roar, constant ambience, no start or end"
  - `seconds`: 4.0
  - `name`: "BELTBORN loop.vent"
  - result 1: id `59a17ef9-1454-4d84-bd97-1dd18ed8721a`, status completed, 3994 ms

Generations used for this asset: 3 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Steady stretch 0.3–3.3 s of the raw take, made periodic with a 0.5 s equal-power crossfade, padded 0.25 s each side with its own loop; 30 Hz high-pass; peak-normalised to −1.5 dBFS (-1.97 dB); mono MP3 96 kbps.
- Measured (clean index): 3.5 s, 42631 bytes, peak -1.87 dBFS, RMS -14.24 dBFS, -16 LUFS, true peak -1.83 dBTP, loop 0.25–3.25 s, seam correlation 0.9947, jump 1.53× a typical step; sha256 `f44081bb9dabddc2ac3ca969785787306c1642fa5b81d7815460d0be627bb50b`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/loop.vent.png` (seam: `audio/review/loop.vent.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
