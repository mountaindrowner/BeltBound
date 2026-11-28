# faction.worse

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/faction.worse/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `faction.worse` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/faction.worse/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/faction.worse/1.wav`
- Cleaned: `audio/pixellab/clean/faction.worse.mp3` → served as `public/assets/audio/faction.worse.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `3e3040d2-2122-46f1-b1a5-1ade0798616c`; 2026-11-28T16:57:20.800627+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S5: industry, explore, comms, mission, faction and Klykk chatter
  - `prompt`: "a short negative reputation tone, two low falling notes"
  - `seconds`: 0.8
  - `name`: "BELTBORN faction.worse"
  - result 1: id `2f777d4e-d197-4b3a-8217-b5b3c77ac71f`, status completed, 836 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.2 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-2.22 dB); mono MP3 96 kbps.
- Measured (clean index): 0.713 s, 9404 bytes, peak -1.94 dBFS, RMS -10.9 dBFS, -14.94 LUFS, true peak -1.93 dBTP; sha256 `2d6e2077781bd3118b8241d1d853b105db080cc1bf603defd1969100c7ff412c`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/faction.worse.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
