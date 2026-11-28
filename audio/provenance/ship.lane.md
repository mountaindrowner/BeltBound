# ship.lane

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/ship.lane/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `ship.lane` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/ship.lane/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/ship.lane/1.wav`
- Cleaned: `audio/pixellab/clean/ship.lane.mp3` → served as `public/assets/audio/ship.lane.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `08e385e3-e62c-4b42-a5d3-6ef213e0e6f1`; 2026-11-28T16:55:52.450468+00:00; charged 2 generations (quoted 2; `usage` in the response: null). Note: sub-batch S4: ship, docking, jump, lane and combat events
  - `prompt`: "a smooth sci-fi hyperspace lane transit: a rising engine swell, a shimmering warp tunnel whoosh and a soft arrival"
  - `seconds`: 3.0
  - `name`: "BELTBORN ship.lane"
  - result 1: id `774c7c3e-85a7-42ba-ba3f-ce742c695e73`, status completed, 2972 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–2.95 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.4 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-2.04 dB); mono MP3 96 kbps.
- Measured (clean index): 2.939 s, 36049 bytes, peak -1.91 dBFS, RMS -14.83 dBFS, -15.18 LUFS, true peak -1.91 dBTP; sha256 `c31a691256a930054be4110c4e85e894bb97dc9fd897c14c2a9f92592b9da1bb`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/ship.lane.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
