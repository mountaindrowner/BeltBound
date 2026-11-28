# vault.console

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/vault.console/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `vault.console` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Raw results (unmodified): `audio/pixellab/raw/vault.console/2.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (1.wav) are in the repository too
- Chosen: `audio/pixellab/raw/vault.console/2.wav`
- Cleaned: `audio/pixellab/clean/vault.console.mp3` → served as `public/assets/audio/vault.console.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `e9f1a0bc-c59a-489d-8f2d-5859b94b1431`; 2026-11-28T22:56:32.041995+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6646.7 → 6645.7 around the call. Note: M5-ART-04 sub-batch S2: fauna, scanning, vault console
  - `prompt`: "an ancient alien console waking up: a low resonant hum, a few soft crystalline tones and a click"
  - `seconds`: 1.2
  - `name`: "BELTBORN vault.console"
  - result 1.wav: id `d25a0f2e-0165-47ca-8563-12fbb48d137c`, status completed, 1208 ms
- /v2/sound-effects → 2.wav; background job `d0cbc98c-5ec0-4f72-aca1-3a59a05212b0`; 2026-11-28T22:56:42.512774+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6645.7 → 6644.7 around the call. Note: M5-ART-04 sub-batch S2: fauna, scanning, vault console
  - `prompt`: "an ancient alien console waking up: a low resonant hum, a few soft crystalline tones and a click"
  - `seconds`: 1.2
  - `name`: "BELTBORN vault.console"
  - result 2.wav: id `9870bb72-8481-43ac-ba3b-837a1103ae30`, status completed, 1208 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 2 of 2: a resonant hum mostly at 60-250 Hz (17% under 60 Hz against 65% for take 1, whose click near 0.75 s is its only higher content). It runs to the end of the clip, so a 0.3 s fade-out.

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.3 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-2.99 dB); mono MP3 96 kbps.
- Measured (clean index): 1.115 s, 14106 bytes, peak -1.95 dBFS, RMS -10.57 dBFS, -12.15 LUFS, true peak -1.95 dBTP; sha256 `da503ed08173dcc5ce4261c984cf930d87af6b9246ad9cbbeeb8f18a06761586`.
- In the game: cue `vault.console` (a Silent Vault console activates (6.3: three consoles)), sample gain 0.143 in the effects group; predicted in-mix RMS -26.0 dBFS (target: -26 dBFS, written in the manifest before generation). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode. Not yet routed to a game event in this branch (the chapter 6 mechanics branch routes it).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/vault.console.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist or real-person names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session; its `info` has a title, a description and version "dev" only) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
