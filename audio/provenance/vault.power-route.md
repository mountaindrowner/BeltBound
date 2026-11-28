# vault.power-route

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/vault.power-route/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `vault.power-route` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Raw results (unmodified): `audio/pixellab/raw/vault.power-route/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/vault.power-route/1.wav`
- Cleaned: `audio/pixellab/clean/vault.power-route.mp3` → served as `public/assets/audio/vault.power-route.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `ac2105a1-2fe6-4ff9-8af3-e06b58fcb863`; 2026-11-28T22:57:13.197532+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6644.7 → 6643.7 around the call. Note: M5-ART-04 sub-batch S3: Silent Vault and Farwatch lab
  - `prompt`: "power routed through an ancient alien structure: a deep electrical surge flowing along conduits with a rising hum and a heavy relay clunk"
  - `seconds`: 1.6
  - `name`: "BELTBORN vault.power-route"
  - result 1.wav: id `afd83091-d6fc-4d07-9c59-9653529b26b7`, status completed, 1579 ms
- /v2/sound-effects → 2.wav; background job `33cb5199-b1b5-4d13-8812-ae96a390acce`; 2026-11-28T22:57:39.612056+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6643.7 → 6642.7 around the call. Note: M5-ART-04 sub-batch S3: Silent Vault and Farwatch lab
  - `prompt`: "power routed through an ancient alien structure: a deep electrical surge flowing along conduits with a rising hum and a heavy relay clunk"
  - `seconds`: 1.6
  - `name`: "BELTBORN vault.power-route"
  - result 2.wav: id `dd6c32c0-76f3-4a45-a199-90a17d2eae98`, status completed, 1579 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: a hum that sweeps upward through the clip (seen in the spectrogram) with a relay-like transient near the middle; take 2 holds steady. Both about 65% sub. 0.3 s fade-out.

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.3 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.27 dB); mono MP3 96 kbps.
- Measured (clean index): 1.589 s, 19748 bytes, peak -2 dBFS, RMS -14.13 dBFS, -16.58 LUFS, true peak -1.99 dBTP; sha256 `47139b930dd86255ef3de68f2b429ee4d8f2233fc26fb218b8d51f265cb5ad39`.
- In the game: cue `vault.power-route` (power is routed between Silent Vault consoles (6.3)), sample gain 0.271 in the effects group; predicted in-mix RMS -24.0 dBFS (target: -24 dBFS, written in the manifest before generation). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode. Not yet routed to a game event in this branch (the chapter 6 mechanics branch routes it).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/vault.power-route.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist or real-person names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session; its `info` has a title, a description and version "dev" only) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
