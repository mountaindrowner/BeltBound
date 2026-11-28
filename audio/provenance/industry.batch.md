# industry.batch

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/industry.batch/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `industry.batch` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/industry.batch/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/industry.batch/1.wav`
- Cleaned: `audio/pixellab/clean/industry.batch.mp3` → served as `public/assets/audio/industry.batch.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `1743153b-b9e3-49b2-904e-30e83cffd2c5`; 2026-11-28T16:55:28.496616+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S5: industry, explore, comms, mission, faction and Klykk chatter
  - `prompt`: "a distant refinery finishing a batch: a soft pneumatic release and a small industrial chime"
  - `seconds`: 0.8
  - `name`: "BELTBORN industry.batch"
  - result 1: id `0e205263-ba5e-4b6f-bd6d-279c96eb8e5c`, status completed, 836 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–0.8 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.3 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (8.03 dB); mono MP3 96 kbps.
- Measured (clean index): 0.811 s, 10658 bytes, peak -1.82 dBFS, RMS -15.59 dBFS, -16.19 LUFS, true peak -1.82 dBTP; sha256 `cce3fb4588b7cbe7e53779d3d80df623807d044de862ff92b50769991767e12e`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/industry.batch.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
