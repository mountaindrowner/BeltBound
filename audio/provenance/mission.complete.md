# mission.complete

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/mission.complete/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `mission.complete` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/mission.complete/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/mission.complete/1.wav`
- Cleaned: `audio/pixellab/clean/mission.complete.mp3` → served as `public/assets/audio/mission.complete.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `c6d0f3fa-e1db-42ac-99ef-fd82b5b901c0`; 2026-11-28T16:57:02.394960+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S5: industry, explore, comms, mission, faction and Klykk chatter
  - `prompt`: "a short mission-complete fanfare sting: a warm uplifting synth chord flourish"
  - `seconds`: 1.2
  - `name`: "BELTBORN mission.complete"
  - result 1: id `07533e47-a797-4303-be1d-4a886e4440c6`, status completed, 1208 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–1.2 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.5 s fade-out, 30 Hz high-pass, downmixed to mono, peak-normalised to −1 dBFS (0 dB); mono MP3 96 kbps.
- Measured (clean index): 1.2 s, 15046 bytes, peak -1.88 dBFS, RMS -13.23 dBFS, -13.33 LUFS, true peak -1.88 dBTP; sha256 `eae6648aa773d1d4ec16ad8c158865207c7626efb957a4c1cd0b781b8c1c057b`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/mission.complete.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
