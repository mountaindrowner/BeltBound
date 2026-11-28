# fauna.crawler-shell

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/fauna.crawler-shell/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `fauna.crawler-shell` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Raw results (unmodified): `audio/pixellab/raw/fauna.crawler-shell/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/fauna.crawler-shell/1.wav`
- Cleaned: `audio/pixellab/clean/fauna.crawler-shell.mp3` → served as `public/assets/audio/fauna.crawler-shell.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `9d25b115-6d53-484f-99d9-ca6e2f0f4004`; 2026-11-28T22:55:10.789557+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6650.7 → 6649.7 around the call. Note: M5-ART-04 sub-batch S2: fauna, scanning, vault console
  - `prompt`: "a heavily armoured alien crawler snapping its thick shell shut: a hard chitinous clack with a short scrape of plates"
  - `seconds`: 0.8
  - `name`: "BELTBORN fauna.crawler-shell"
  - result 1.wav: id `ec5ba430-e3b2-489c-9d5f-7897a1b79e01`, status completed, 836 ms
- /v2/sound-effects → 2.wav; background job `1121d4be-d063-4590-ab54-3034553af399`; 2026-11-28T22:55:28.795126+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6649.7 → 6648.7 around the call. Note: M5-ART-04 sub-batch S2: fauna, scanning, vault console
  - `prompt`: "a heavily armoured alien crawler snapping its thick shell shut: a hard chitinous clack with a short scrape of plates"
  - `seconds`: 0.8
  - `name`: "BELTBORN fauna.crawler-shell"
  - result 2.wav: id `0a7d122a-4e2c-480b-ab71-fa38057c8d83`, status completed, 836 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: hard clacks with a scrape (23% at 250-2000 Hz, 16% above 2 kHz); take 2 is 77% sub, a thud a phone speaker would lose. 0.15 s fade-out.

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.15 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.51 dB); mono MP3 96 kbps.
- Measured (clean index): 0.83 s, 10658 bytes, peak -1.95 dBFS, RMS -17.96 dBFS, -16.1 LUFS, true peak -1.9 dBTP; sha256 `42c8ad79d4e9de33d40f8bb7ebe5b60be14f60de2b014b8ee76fbd779ba32e44`.
- In the game: cue `fauna.crawler-shell` (an armored crawler's shell closes or a shot deflects off it (protective shell)), sample gain 0.298 in the effects group; predicted in-mix RMS -27.0 dBFS (target: -27 dBFS, written in the manifest before generation). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode. Not yet routed to a game event in this branch (the chapter 6 mechanics branch routes it).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/fauna.crawler-shell.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist or real-person names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session; its `info` has a title, a description and version "dev" only) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
