# ship.jump

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/ship.jump/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `ship.jump` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/ship.jump/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/ship.jump/1.wav`
- Cleaned: `audio/pixellab/clean/ship.jump.mp3` → served as `public/assets/audio/ship.jump.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `019d9b48-5df1-4be0-a0a0-4a81a413046c`; 2026-11-28T16:55:38.257286+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S4: ship, docking, jump, lane and combat events
  - `prompt`: "a sci-fi jump gate: a short energy charge rising into a bright warp whoosh release"
  - `seconds`: 1.6
  - `name`: "BELTBORN ship.jump"
  - result 1: id `2ae94f24-cb5d-42fe-915c-c2a17dc7e6b9`, status completed, 1579 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–1.5 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.5 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.44 dB); mono MP3 96 kbps.
- Measured (clean index): 1.51 s, 18808 bytes, peak -1.71 dBFS, RMS -15.46 dBFS, -13.62 LUFS, true peak -1.43 dBTP; sha256 `348d8993725681addd434e52e2c4d7cc59a5bb48fe4a672bad90644658c3376b`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/ship.jump.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
