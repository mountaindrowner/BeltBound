# explore.discovery

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/explore.discovery/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `explore.discovery` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/explore.discovery/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/explore.discovery/1.wav`
- Cleaned: `audio/pixellab/clean/explore.discovery.mp3` → served as `public/assets/audio/explore.discovery.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `a3bcdd64-92ae-4083-9ba9-9e5765422525`; 2026-11-28T16:55:57.095275+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S5: industry, explore, comms, mission, faction and Klykk chatter
  - `prompt`: "discovering something rare in deep space: a mysterious shimmering bell chime rising"
  - `seconds`: 1.2
  - `name`: "BELTBORN explore.discovery"
  - result 1: id `7ccaba3a-c1fa-4a0c-b10c-b31c79135a55`, status completed, 1208 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to 0.01–1.2 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.5 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-2.29 dB); mono MP3 96 kbps.
- Measured (clean index): 1.2 s, 15046 bytes, peak -1.94 dBFS, RMS -11.63 dBFS, -11.04 LUFS, true peak -1.83 dBTP; sha256 `0f63644dc36a9c546141d963456a362ace9de206110b8ee9f69c37e6c79f30f5`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/explore.discovery.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
