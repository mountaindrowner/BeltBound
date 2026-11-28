# ship.undock

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/ship.undock/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `ship.undock` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/ship.undock/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/ship.undock/1.wav`
- Cleaned: `audio/pixellab/clean/ship.undock.mp3` → served as `public/assets/audio/ship.undock.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `b899f1eb-250c-4474-a971-5b1fe0a37249`; 2026-11-28T16:55:28.826653+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S4: ship, docking, jump, lane and combat events
  - `prompt`: "spaceship docking clamps releasing with a pneumatic hiss and a soft thruster push away"
  - `seconds`: 1.5
  - `name`: "BELTBORN ship.undock"
  - result 1: id `d683292d-5f09-499c-9612-ec11b57ab1df`, status completed, 1486 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–1.3 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.35 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-2.38 dB); mono MP3 96 kbps.
- Measured (clean index): 1.31 s, 16613 bytes, peak -2.17 dBFS, RMS -16.76 dBFS, -13.68 LUFS, true peak -1.23 dBTP; sha256 `19187a553e9e2e0cb83c91ca4a47170e0a21826817c43f018f7f7a46795fbc1e`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/ship.undock.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
