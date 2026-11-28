# combat.explosion

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.explosion/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.explosion` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.explosion/1.wav`, `audio/pixellab/raw/combat.explosion/2.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.explosion/1.wav`
- Cleaned: `audio/pixellab/clean/combat.explosion.mp3` → served as `public/assets/audio/combat.explosion.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `9311fc5b-f5b1-4431-a4b1-b2bde05db26a`; 2026-11-28T16:53:50.936765+00:00; charged 2 generations (quoted 2; `usage` in the response: null). Note: sub-batch S2: weapons, hits, alarm, explosion
  - `prompt`: "a small spaceship exploding in space: a punchy blast with crackling metal debris, short tail, no long rumble"
  - `seconds`: 2.0
  - `name`: "BELTBORN combat.explosion"
  - result 1: id `d9a9f414-de71-4e47-8823-a9bf39bf8c3f`, status completed, 2044 ms
- /v2/sound-effects → 2.wav; background job `61aba904-ff6e-473c-836b-c0344c88e715`; 2026-11-28T16:54:00.961337+00:00; charged 2 generations (quoted 2; `usage` in the response: null). Note: sub-batch S2: weapons, hits, alarm, explosion
  - `prompt`: "a small spaceship exploding in space: a punchy blast with crackling metal debris, short tail, no long rumble"
  - `seconds`: 2.0
  - `name`: "BELTBORN combat.explosion"
  - result 2: id `3a9c6177-7247-4bdb-a4d4-730835fc6389`, status completed, 2044 ms

Generations used for this asset: 4 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Take 1 of 2: a sharp blast at the start then a debris tail (take 2 was flat noise for 1.4 s). Cut to 1.6 s with a long fade.

## Cleaning

- Trimmed to auto–1.6 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.6 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-3.95 dB); mono MP3 96 kbps.
- Measured (clean index): 1.61 s, 20062 bytes, peak -2.05 dBFS, RMS -16.39 dBFS, -18.46 LUFS, true peak -2.02 dBTP; sha256 `28b17231792f9e1be9145afef488a5e64bbe36f7964bb66865fe9a65912a4c32`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.explosion.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
