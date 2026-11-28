# comms.open

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/comms.open/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `comms.open` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/comms.open/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/comms.open/1.wav`
- Cleaned: `audio/pixellab/clean/comms.open.mp3` → served as `public/assets/audio/comms.open.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `483c58bb-9cc2-4d47-87a7-35f0060d48db`; 2026-11-28T16:56:34.418885+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S5: industry, explore, comms, mission, faction and Klykk chatter
  - `prompt`: "a radio channel opening with a brief crackle of static"
  - `seconds`: 0.5
  - `name`: "BELTBORN comms.open"
  - result 1: id `c9cd9bde-8b4b-4fe5-bfdb-de675f9145b5`, status completed, 464 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–0.4 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.12 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-2.75 dB); mono MP3 96 kbps.
- Measured (clean index): 0.41 s, 5642 bytes, peak -1.98 dBFS, RMS -12.7 dBFS, -11.75 LUFS, true peak -1.97 dBTP; sha256 `e0011c49c0824cb3576cc31be7ec108e8c50490e1248bc9f86bd0bb7b762e8e7`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/comms.open.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
