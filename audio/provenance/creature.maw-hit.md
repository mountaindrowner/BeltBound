# creature.maw-hit

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/creature.maw-hit/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `creature.maw-hit` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Raw results (unmodified): `audio/pixellab/raw/creature.maw-hit/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/creature.maw-hit/1.wav`
- Cleaned: `audio/pixellab/clean/creature.maw-hit.mp3` → served as `public/assets/audio/creature.maw-hit.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `622d49d9-5a95-4380-bd22-0aedae3a1749`; 2026-11-28T19:03:40.000061+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6871.7 → 6870.7 around the call. Note: M5-ART-03 sub-batch S3: Comet Maw
  - `prompt`: "a weapon shot striking thick armour plates of ice on a huge creature: a sharp ice crack and a short low rumble"
  - `seconds`: 0.8
  - `name`: "BELTBORN creature.maw-hit"
  - result 1.wav: id `4e2afb98-d13d-427e-8a0f-f9f34b214cb3`, status completed, 836 ms
- /v2/sound-effects → 2.wav; background job `f6126a3d-6b43-45d5-93b6-0ab9c53122b6`; 2026-11-28T19:03:49.617185+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6870.7 → 6869.7 around the call. Note: M5-ART-03 sub-batch S3: Comet Maw
  - `prompt`: "a weapon shot striking thick armour plates of ice on a huge creature: a sharp ice crack and a short low rumble"
  - `seconds`: 0.8
  - `name`: "BELTBORN creature.maw-hit"
  - result 2.wav: id `6820b4dc-a081-4756-b65b-db63ed4871a0`, status completed, 836 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: decays fastest (down 17 dB by the middle of the clip), which suits a sound heard on every hit; take 2 rings on. Cut to 0.5 s.

## Cleaning

- Trimmed to auto–0.5 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.2 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.51 dB); mono MP3 96 kbps.
- Measured (clean index): 0.51 s, 6896 bytes, peak -1.83 dBFS, RMS -14.71 dBFS, -14.82 LUFS, true peak -1.82 dBTP; sha256 `4cd7964f7e5973c12eba1e405cb29d68c91b703414d8b5bf6bbb10af1ff4d75b`.
- In the game: cue `creature.maw-hit` (the player's weapons strike the Comet Maw's ice plates), sample gain 0.183 in the effects group; predicted in-mix RMS -28.0 dBFS (target: -28 dBFS). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/creature.maw-hit.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
