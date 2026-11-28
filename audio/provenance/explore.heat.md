# explore.heat

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/explore.heat/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `explore.heat` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/explore.heat/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/explore.heat/1.wav`
- Cleaned: `audio/pixellab/clean/explore.heat.mp3` → served as `public/assets/audio/explore.heat.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `b9654221-1d34-4797-bff4-143dc8a36631`; 2026-11-28T16:56:15.816530+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S5: industry, explore, comms, mission, faction and Klykk chatter
  - `prompt`: "flying into an intense heat field: a sizzling vent hiss and a low warning hum"
  - `seconds`: 1.0
  - `name`: "BELTBORN explore.heat"
  - result 1: id `ee99ac13-90e3-401d-a2c3-9ab9afc23d6c`, status completed, 1022 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–1.0 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.4 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.13 dB); mono MP3 96 kbps.
- Measured (clean index): 1.01 s, 12852 bytes, peak -1.73 dBFS, RMS -16.29 dBFS, -12.07 LUFS, true peak -1.74 dBTP; sha256 `31ecf6f13ec92623e112d6faa618eb96f6eccec77755b1b69a83e62edd374f00`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/explore.heat.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
