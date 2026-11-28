# ui.reward

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/ui.reward/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `ui.reward` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/ui.reward/1.wav`, `audio/pixellab/raw/ui.reward/2.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/ui.reward/1.wav`
- Cleaned: `audio/pixellab/clean/ui.reward.mp3` → served as `public/assets/audio/ui.reward.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `7d73a546-8246-4820-9fad-ace50fe980a2`; 2026-11-28T16:50:37.265225+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S1: UI and mining one-shots
  - `prompt`: "a short bright sparkly reward chime of three quick rising notes in a sci-fi console interface"
  - `seconds`: 0.6
  - `name`: "BELTBORN ui.reward"
  - result 1: id `1ec16aac-da38-4cef-8da4-7b8e7c5667d3`, status completed, 557 ms
- /v2/sound-effects → 2.wav; background job `5f074391-3cf8-4a02-8183-060019bcf5ef`; 2026-11-28T16:50:46.465844+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S1: UI and mining one-shots
  - `prompt`: "a short bright sparkly reward chime of three quick rising notes in a sci-fi console interface"
  - `seconds`: 0.6
  - `name`: "BELTBORN ui.reward"
  - result 2: id `b7b5abed-a7e9-4ac5-b496-b882219647aa`, status completed, 557 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Take 1 of 2: a bright sparkle that decays; cut at 0.38 s to stay under the UI limit.

## Cleaning

- Trimmed to auto–0.38 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.12 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (3.29 dB); mono MP3 96 kbps.
- Measured (clean index): 0.39 s, 5329 bytes, peak -1.78 dBFS, RMS -16.88 dBFS, None LUFS, true peak -1.6 dBTP; sha256 `c6e1fa72971d09b3236f5416b3392da0ef6a854724bab45860b7dab043d729f5`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/ui.reward.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
