# creature.maw-roar

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/creature.maw-roar/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `creature.maw-roar` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Raw results (unmodified): `audio/pixellab/raw/creature.maw-roar/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/creature.maw-roar/1.wav`
- Cleaned: `audio/pixellab/clean/creature.maw-roar.mp3` → served as `public/assets/audio/creature.maw-roar.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `dcbe9f89-5875-4f9c-b0c4-57f3a62f7f5b`; 2026-11-28T19:02:59.961705+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6875.7 → 6874.7 around the call. Note: M5-ART-03 sub-batch S3: Comet Maw
  - `prompt`: "a colossal ice creature in space opening its jaws: a deep resonant rumbling groan with cracking and grinding ice, nonverbal animal sound, no voice"
  - `seconds`: 1.6
  - `name`: "BELTBORN creature.maw-roar"
  - result 1.wav: id `cf8bbbd6-7c1d-4eba-9a7e-abbc09e3a6c6`, status completed, 1579 ms
- /v2/sound-effects → 2.wav; background job `af00d282-970b-4cef-bbe9-d87e172d383e`; 2026-11-28T19:03:09.978211+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6874.7 → 6873.7 around the call. Note: M5-ART-03 sub-batch S3: Comet Maw
  - `prompt`: "a colossal ice creature in space opening its jaws: a deep resonant rumbling groan with cracking and grinding ice, nonverbal animal sound, no voice"
  - `seconds`: 1.6
  - `name`: "BELTBORN creature.maw-roar"
  - result 2.wav: id `275a3ce5-e588-445d-830f-2364b3196258`, status completed, 1579 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: a mid-range groan with grinding ice (55% at 60-250 Hz, 12% under 60 Hz); take 2 is 43% sub, which a phone speaker would lose and which would mask the music. It sustains to the end of the clip, so a 0.3 s fade-out.

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.3 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.51 dB); mono MP3 96 kbps.
- Measured (clean index): 1.51 s, 18808 bytes, peak -1.91 dBFS, RMS -12.57 dBFS, -13.67 LUFS, true peak -1.91 dBTP; sha256 `59c68d1125488111a565ea38443f590dd2aec87a13fa3ebcc3fd71b48e658f73`.
- In the game: cue `creature.maw-roar` (the Comet Maw's telegraph before it lunges or swallows (paired with its mouth-open sprite)), sample gain 0.359 in the effects group; predicted in-mix RMS -20.0 dBFS (target: -20 dBFS). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/creature.maw-roar.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
