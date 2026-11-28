# ship.dock

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/ship.dock/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `ship.dock` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/ship.dock/1.wav`, `audio/pixellab/raw/ship.dock/2.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/ship.dock/1.wav`
- Cleaned: `audio/pixellab/clean/ship.dock.mp3` → served as `public/assets/audio/ship.dock.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `65889e0b-2c71-4599-92f4-5512328a873e`; 2026-11-28T16:55:09.810912+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S4: ship, docking, jump, lane and combat events
  - `prompt`: "a heavy chunky spaceship docking clamp clunk followed by a short hiss of air pressure equalising"
  - `seconds`: 1.5
  - `name`: "BELTBORN ship.dock"
  - result 1: id `bb23fc3b-b8eb-4a92-a453-b0b73a99cf26`, status completed, 1486 ms
- /v2/sound-effects → 2.wav; background job `57ef53f1-ece4-4f81-874c-225e1bb9f02a`; 2026-11-28T16:55:19.182075+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S4: ship, docking, jump, lane and combat events
  - `prompt`: "a heavy chunky spaceship docking clamp clunk followed by a short hiss of air pressure equalising"
  - `seconds`: 1.5
  - `name`: "BELTBORN ship.dock"
  - result 2: id `03e06fda-0d98-4de2-afa5-380b281ecd8b`, status completed, 1486 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Take 1 of 2: a clean clunk at 0.08 s after silence (take 2 had noise before the clunk).

## Cleaning

- Trimmed to 0.07–1.3 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.3 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-3.26 dB); mono MP3 96 kbps.
- Measured (clean index): 1.24 s, 15673 bytes, peak -1.68 dBFS, RMS -16.13 dBFS, -17.48 LUFS, true peak -1.67 dBTP; sha256 `13167a17e8660cf5bd4d43dbbaf83eb60b7e90480df867cb98ffde906c8dc5ca`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/ship.dock.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
