# fauna.shardling

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/fauna.shardling/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `fauna.shardling` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Raw results (unmodified): `audio/pixellab/raw/fauna.shardling/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/fauna.shardling/1.wav`
- Cleaned: `audio/pixellab/clean/fauna.shardling.mp3` → served as `public/assets/audio/fauna.shardling.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `2c0e045b-6f28-4a92-90a0-97d3c8c1a3f7`; 2026-11-28T22:53:36.969221+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6654.7 → 6653.7 around the call. Note: M5-ART-04 sub-batch S1: Glassmother and shardling
  - `prompt`: "a swarm of tiny crystal creatures darting past: quick glassy clicks, skittering ticks and a thin crystalline chitter, nonverbal"
  - `seconds`: 0.8
  - `name`: "BELTBORN fauna.shardling"
  - result 1.wav: id `53a56fd1-447b-4f6b-b333-e71af3ece1ca`, status completed, 836 ms
- /v2/sound-effects → 2.wav; background job `96b91c90-4d44-4f90-af51-7161842aea07`; 2026-11-28T22:53:47.019630+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6653.7 → 6652.7 around the call. Note: M5-ART-04 sub-batch S1: Glassmother and shardling
  - `prompt`: "a swarm of tiny crystal creatures darting past: quick glassy clicks, skittering ticks and a thin crystalline chitter, nonverbal"
  - `seconds`: 0.8
  - `name`: "BELTBORN fauna.shardling"
  - result 2.wav: id `a74ba1a2-f995-46cb-9a41-e22a03d0043e`, status completed, 836 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: a skittering chitter with rhythmic clicks (seen in the spectrogram); take 2 is two steady tonal lines. 0.1 s fade-out.

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.1 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.33 dB); mono MP3 96 kbps.
- Measured (clean index): 0.846 s, 10971 bytes, peak -2.14 dBFS, RMS -17.86 dBFS, -13.59 LUFS, true peak -1.74 dBTP; sha256 `dc687da952a59a1846a52bd9dc48360c6c8f24fe2082a21bd024e34992c1dc3f`.
- In the game: cue `fauna.shardling` (a shardling swarm attacks or darts in (small crystalline swarm creature)), sample gain 0.263 in the effects group; predicted in-mix RMS -28.0 dBFS (target: -28 dBFS, written in the manifest before generation). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode. Not yet routed to a game event in this branch (the chapter 6 mechanics branch routes it).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/fauna.shardling.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist or real-person names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session; its `info` has a title, a description and version "dev" only) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
