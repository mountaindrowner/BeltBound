# ui.select

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/ui.select/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `ui.select` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/ui.select/1.wav`, `audio/pixellab/raw/ui.select/2.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/ui.select/1.wav`
- Cleaned: `audio/pixellab/clean/ui.select.mp3` → served as `public/assets/audio/ui.select.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `9e0640f3-3c63-4705-9f32-e607e5fb6dcf`; 2026-11-28T16:49:10.913282+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S1: UI and mining one-shots
  - `prompt`: "a single soft short clean digital user-interface tick for selecting a menu item, gentle sci-fi console click"
  - `seconds`: 0.5
  - `name`: "BELTBORN ui.select"
  - result 1: id `46f47670-0808-4c2b-acc7-5a162ec5824a`, status completed, 464 ms
- /v2/sound-effects → 2.wav; background job `0c99f3a7-c4c7-4199-80ef-0120589801a3`; 2026-11-28T16:49:24.299805+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S1: UI and mining one-shots
  - `prompt`: "a single soft short clean digital user-interface tick for selecting a menu item, gentle sci-fi console click"
  - `seconds`: 0.5
  - `name`: "BELTBORN ui.select"
  - result 2: id `6fa2a9fc-c33c-45eb-8d3d-1e2088434d7b`, status completed, 464 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Take 1 of 2: a single clean transient about 0.1 s long (take 2 was thinner, 0.04 s).

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, default s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-2.43 dB); mono MP3 96 kbps.
- Measured (clean index): 0.115 s, 2194 bytes, peak -3.07 dBFS, RMS -21.04 dBFS, None LUFS, true peak -2.75 dBTP; sha256 `5b7b0875c7a780a74be6aa66867ee3f87947623731091597ec91dc36f981ad2a`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/ui.select.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
