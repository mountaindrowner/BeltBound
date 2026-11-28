# creature.glass-calm

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/creature.glass-calm/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `creature.glass-calm` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Raw results (unmodified): `audio/pixellab/raw/creature.glass-calm/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/creature.glass-calm/1.wav`
- Cleaned: `audio/pixellab/clean/creature.glass-calm.mp3` → served as `public/assets/audio/creature.glass-calm.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `79ab7e65-3755-4b47-8e12-f408d9425a2a`; 2026-11-28T22:53:08.823446+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6656.7 → 6655.7 around the call. Note: M5-ART-04 sub-batch S1: Glassmother and shardling
  - `prompt`: "a giant crystal creature calming down and falling asleep: soft descending glassy chimes and a gentle low hum that settles and fades, peaceful, nonverbal, no voice"
  - `seconds`: 1.6
  - `name`: "BELTBORN creature.glass-calm"
  - result 1.wav: id `ac0a9de9-c859-4701-a4a6-018e854f8e4a`, status completed, 1579 ms
- /v2/sound-effects → 2.wav; background job `727ea925-8bb8-42d6-85dd-2fcdc9b2dc9f`; 2026-11-28T22:53:18.681608+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6655.7 → 6654.7 around the call. Note: M5-ART-04 sub-batch S1: Glassmother and shardling
  - `prompt`: "a giant crystal creature calming down and falling asleep: soft descending glassy chimes and a gentle low hum that settles and fades, peaceful, nonverbal, no voice"
  - `seconds`: 1.6
  - `name`: "BELTBORN creature.glass-calm"
  - result 2.wav: id `ed398ff0-8689-43f1-b7c0-4e063bb47cc1`, status completed, 1579 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: descending chime partials (seen in the spectrogram) over a hum that settles and fades (the last eighth 11 dB under the rest); take 2 is a steady low hum with a few chime marks. 0.2 s fade-out.

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.2 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-3.31 dB); mono MP3 96 kbps.
- Measured (clean index): 1.485 s, 18494 bytes, peak -1.93 dBFS, RMS -11.22 dBFS, -13.54 LUFS, true peak -1.93 dBTP; sha256 `9c8a666d1bb8ebb26be42a734ba0055612a3f0aab390641150e3fb5451b23bdb`.
- In the game: cue `creature.glass-calm` (the Glassmother is pacified (pacify route; paired with creature.glassmother.pacified)), sample gain 0.244 in the effects group; predicted in-mix RMS -22.0 dBFS (target: -22 dBFS, written in the manifest before generation). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode. Not yet routed to a game event in this branch (the chapter 6 mechanics branch routes it).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/creature.glass-calm.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist or real-person names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session; its `info` has a title, a description and version "dev" only) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
