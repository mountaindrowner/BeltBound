# mining.pickup

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/mining.pickup/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `mining.pickup` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/mining.pickup/1.wav`, `audio/pixellab/raw/mining.pickup/2.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/mining.pickup/2.wav`
- Cleaned: `audio/pixellab/clean/mining.pickup.mp3` → served as `public/assets/audio/mining.pickup.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `e0d94691-f465-4c77-ba54-7831db9c9e6e`; 2026-11-28T16:52:29.328070+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S1: UI and mining one-shots
  - `prompt`: "a small crystalline ore chunk clinking softly into a metal cargo hopper, a short pleasant pickup sound"
  - `seconds`: 0.5
  - `name`: "BELTBORN mining.pickup"
  - result 1: id `d6488fb6-a902-4041-bde3-f37601e02f62`, status completed, 464 ms
- /v2/sound-effects → 2.wav; background job `712ed217-85f3-4882-8901-4060f3cba063`; 2026-11-28T16:53:03.403374+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S1: UI and mining one-shots
  - `prompt`: "a small crystalline ore chunk clinking softly into a metal cargo hopper, a short pleasant pickup sound"
  - `seconds`: 0.5
  - `name`: "BELTBORN mining.pickup"
  - result 2: id `56a03d72-b18d-4050-817d-7b8e2f554ae2`, status completed, 464 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Take 2 of 2: separate clinks in 0.3 s; take 1 had a longer rattling tail.

## Cleaning

- Trimmed to auto–0.32 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.06 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (1.2 dB); mono MP3 96 kbps.
- Measured (clean index): 0.309 s, 4388 bytes, peak -1.99 dBFS, RMS -22.42 dBFS, None LUFS, true peak -1.69 dBTP; sha256 `f43ce7addda351e92acbdcb4a551bb218a12d1080a85f692be97488ebabf131b`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/mining.pickup.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
