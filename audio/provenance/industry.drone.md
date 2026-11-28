# industry.drone

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/industry.drone/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `industry.drone` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/industry.drone/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/industry.drone/1.wav`
- Cleaned: `audio/pixellab/clean/industry.drone.mp3` → served as `public/assets/audio/industry.drone.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `5781562d-7dad-4975-9a0c-7012c9312818`; 2026-11-28T16:55:38.337113+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S5: industry, explore, comms, mission, faction and Klykk chatter
  - `prompt`: "a small mining drone chirping and whirring past"
  - `seconds`: 0.5
  - `name`: "BELTBORN industry.drone"
  - result 1: id `19cf014f-fd14-47bb-b7e1-0dfd65edea13`, status completed, 464 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–0.45 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.1 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-2.58 dB); mono MP3 96 kbps.
- Measured (clean index): 0.46 s, 6269 bytes, peak -2.06 dBFS, RMS -14.18 dBFS, -10.35 LUFS, true peak -1.83 dBTP; sha256 `91d7adbd826088620f745dbaf86c08352c609c40c9873ae9eebe1f0632c41453`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/industry.drone.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
