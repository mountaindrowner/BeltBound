# creature.glass-chime

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/creature.glass-chime/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `creature.glass-chime` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Raw results (unmodified): `audio/pixellab/raw/creature.glass-chime/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/creature.glass-chime/1.wav`
- Cleaned: `audio/pixellab/clean/creature.glass-chime.mp3` → served as `public/assets/audio/creature.glass-chime.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `f87e266d-e558-4c26-b6cf-7db56fede726`; 2026-11-28T22:51:55.952063+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6660.7 → 6659.7 around the call. Note: M5-ART-04 sub-batch S1: Glassmother and shardling
  - `prompt`: "a colossal crystal creature charging an attack: a rising shimmering cluster of resonant glass chimes climbing in pitch over a low swelling hum, nonverbal, no voice"
  - `seconds`: 1.6
  - `name`: "BELTBORN creature.glass-chime"
  - result 1.wav: id `159960a7-f699-41ff-b7f7-ef087b4b236d`, status completed, 1579 ms
- /v2/sound-effects → 2.wav; background job `7c6600b4-ed38-4c6a-8ec9-6bd72aa4d606`; 2026-11-28T22:52:14.217037+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6659.7 → 6658.7 around the call. Note: M5-ART-04 sub-batch S1: Glassmother and shardling
  - `prompt`: "a colossal crystal creature charging an attack: a rising shimmering cluster of resonant glass chimes climbing in pitch over a low swelling hum, nonverbal, no voice"
  - `seconds`: 1.6
  - `name`: "BELTBORN creature.glass-chime"
  - result 2.wav: id `ebf6a052-df00-40ef-97bb-8f32bf2c31a0`, status completed, 1579 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: glassy chime partials over a low hum (62.6% at 60-250 Hz, 10.8% above 2 kHz), as asked; take 2 is the high partials alone (99.9% above 2 kHz), thin for a boss tell. Whole clip with a 0.25 s fade-out.

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.25 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.47 dB); mono MP3 96 kbps.
- Measured (clean index): 1.589 s, 19748 bytes, peak -1.77 dBFS, RMS -13.19 dBFS, -13.98 LUFS, true peak -1.74 dBTP; sha256 `4f3a48fe993b413e7b1230537848e7254532685a01bfe53ddfe07011ce43d897`.
- In the game: cue `creature.glass-chime` (the Glassmother's three-stage telegraph: its charge before a strike (paired with creature.glassmother.telegraph)), sample gain 0.386 in the effects group; predicted in-mix RMS -20.0 dBFS (target: -20 dBFS, written in the manifest before generation). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode. Not yet routed to a game event in this branch (the chapter 6 mechanics branch routes it).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/creature.glass-chime.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist or real-person names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session; its `info` has a title, a description and version "dev" only) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
