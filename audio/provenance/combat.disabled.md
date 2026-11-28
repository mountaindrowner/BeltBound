# combat.disabled

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.disabled/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.disabled` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.disabled/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.disabled/1.wav`
- Cleaned: `audio/pixellab/clean/combat.disabled.mp3` → served as `public/assets/audio/combat.disabled.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `b3ae63ae-2a13-4434-a861-2281edc5aef8`; 2026-11-28T16:56:11.527576+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S4: ship, docking, jump, lane and combat events
  - `prompt`: "an enemy spaceship's systems shorting out: an electric sputter and a descending power-down whine"
  - `seconds`: 1.2
  - `name`: "BELTBORN combat.disabled"
  - result 1: id `1b6599d0-360e-48f7-8102-70a3af109132`, status completed, 1208 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–1.2 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.5 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.51 dB); mono MP3 96 kbps.
- Measured (clean index): 1.21 s, 15360 bytes, peak -1.81 dBFS, RMS -13.17 dBFS, -15.88 LUFS, true peak -1.8 dBTP; sha256 `ac51a4287cd19dcb72ffbc0a17900757d6e4dcd754ee406bc930cd49feef0e65`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.disabled.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
