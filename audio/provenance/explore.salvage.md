# explore.salvage

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/explore.salvage/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `explore.salvage` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/explore.salvage/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/explore.salvage/1.wav`
- Cleaned: `audio/pixellab/clean/explore.salvage.mp3` → served as `public/assets/audio/explore.salvage.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `88665eaa-f786-492c-aa06-2e1a35fa7950`; 2026-11-28T16:56:06.453091+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S5: industry, explore, comms, mission, faction and Klykk chatter
  - `prompt`: "salvaging scrap from a wreck: a magnetic grab and metal scraps clattering into a hold"
  - `seconds`: 0.8
  - `name`: "BELTBORN explore.salvage"
  - result 1: id `ed5a7bfe-17b7-42c3-b414-ba506bf9d26e`, status completed, 836 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.2 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-2.83 dB); mono MP3 96 kbps.
- Measured (clean index): 0.844 s, 10971 bytes, peak -1.99 dBFS, RMS -17.39 dBFS, -15.67 LUFS, true peak -1.96 dBTP; sha256 `9ad8b850029dcab32e009cf253f96c72bf79a6da79563970838d7f14a5bfa466`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/explore.salvage.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
