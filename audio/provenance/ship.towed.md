# ship.towed

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/ship.towed/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `ship.towed` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/ship.towed/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/ship.towed/1.wav`
- Cleaned: `audio/pixellab/clean/ship.towed.mp3` → served as `public/assets/audio/ship.towed.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `75fcc0f4-f0e9-4b24-9013-73621b929d30`; 2026-11-28T16:56:02.015509+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S4: ship, docking, jump, lane and combat events
  - `prompt`: "a disabled spaceship powering down with a descending electric whine and a tow cable clanking taut"
  - `seconds`: 1.6
  - `name`: "BELTBORN ship.towed"
  - result 1: id `ec49618d-13a4-4e05-b96d-378ba00acf37`, status completed, 1579 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–1.55 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.5 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-3.32 dB); mono MP3 96 kbps.
- Measured (clean index): 1.56 s, 19435 bytes, peak -1.97 dBFS, RMS -14.72 dBFS, -15.08 LUFS, true peak -1.96 dBTP; sha256 `50681a103db3600ffa3559d41277709689548d4bc2311d0a4dc8bc5150406250`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/ship.towed.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
