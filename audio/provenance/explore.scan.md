# explore.scan

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/explore.scan/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `explore.scan` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/explore.scan/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/explore.scan/1.wav`
- Cleaned: `audio/pixellab/clean/explore.scan.mp3` → served as `public/assets/audio/explore.scan.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `1613a6f0-cb3f-4801-8f14-df433a920de7`; 2026-11-28T16:55:47.725638+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S5: industry, explore, comms, mission, faction and Klykk chatter
  - `prompt`: "a sci-fi radar scanner pulse: a sweeping sonar ping rippling outward"
  - `seconds`: 1.2
  - `name`: "BELTBORN explore.scan"
  - result 1: id `d55fba1f-0565-45c4-b38c-666adf52e45a`, status completed, 1208 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–1.2 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.5 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-2.22 dB); mono MP3 96 kbps.
- Measured (clean index): 1.21 s, 15360 bytes, peak -1.93 dBFS, RMS -11.02 dBFS, -8.98 LUFS, true peak -1.89 dBTP; sha256 `3df6edcdd4b2d3cc13270428386ddf36911af12768dcca89341f8fab28f39fc9`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/explore.scan.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
