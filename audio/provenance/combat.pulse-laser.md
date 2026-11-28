# combat.pulse-laser

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.pulse-laser/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.pulse-laser` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.pulse-laser/1.wav`, `audio/pixellab/raw/combat.pulse-laser/2.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.pulse-laser/2.wav`
- Cleaned: `audio/pixellab/clean/combat.pulse-laser.mp3` → served as `public/assets/audio/combat.pulse-laser.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `ff2072ad-9aa5-4eac-aaf4-5928b267841a`; 2026-11-28T16:50:09.031640+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S2: weapons, hits, alarm, explosion
  - `prompt`: "a single short sci-fi pulse laser shot, a bright clean zap with no echo"
  - `seconds`: 0.5
  - `name`: "BELTBORN combat.pulse-laser"
  - result 1: id `75c421fe-b1b6-429e-a78c-1a6ce1b22b9e`, status completed, 464 ms
- /v2/sound-effects → 2.wav; background job `e9457f13-aed7-4c23-8c2c-f16a61d4220f`; 2026-11-28T16:50:18.222414+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S2: weapons, hits, alarm, explosion
  - `prompt`: "a single short sci-fi pulse laser shot, a bright clean zap with no echo"
  - `seconds`: 0.5
  - `name`: "BELTBORN combat.pulse-laser"
  - result 2: id `9b505634-cc30-4f1f-94b5-3d183c4d3f5f`, status completed, 464 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Take 2 of 2: a falling zap visible in the spectrogram; take 1 was a flat buzz. Cut to 0.24 s (cadence 4 a second).

## Cleaning

- Trimmed to auto–0.24 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.1 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.49 dB); mono MP3 96 kbps.
- Measured (clean index): 0.25 s, 3761 bytes, peak -1.94 dBFS, RMS -15.04 dBFS, None LUFS, true peak -1.86 dBTP; sha256 `6bdf24090d673ce11bbbd71088e89f344d47d5fe6cf69921f9275415076e452e`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.pulse-laser.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
