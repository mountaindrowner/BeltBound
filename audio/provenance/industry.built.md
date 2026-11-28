# industry.built

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/industry.built/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `industry.built` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/industry.built/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/industry.built/1.wav`
- Cleaned: `audio/pixellab/clean/industry.built.mp3` → served as `public/assets/audio/industry.built.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `20cb09f9-cfa8-4c04-851a-dc0f90ed32f8`; 2026-11-28T16:55:19.123754+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S5: industry, explore, comms, mission, faction and Klykk chatter
  - `prompt`: "construction complete at a space colony: a power tool finishing, a clamp locking and a satisfying power-up hum"
  - `seconds`: 1.0
  - `name`: "BELTBORN industry.built"
  - result 1: id `9ffd1e88-f9e9-4714-af4a-5f5e95165960`, status completed, 1022 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to 0.1–1.0 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.3 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.51 dB); mono MP3 96 kbps.
- Measured (clean index): 0.91 s, 11598 bytes, peak -1.5 dBFS, RMS -20.04 dBFS, -16.08 LUFS, true peak -0.85 dBTP; sha256 `d1e0cf95c31a56b9a5b31aa3b60a7602be94947237dd96a56fe7a81fc7e8999b`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/industry.built.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
