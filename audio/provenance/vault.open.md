# vault.open

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/vault.open/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `vault.open` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Raw results (unmodified): `audio/pixellab/raw/vault.open/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/vault.open/1.wav`
- Cleaned: `audio/pixellab/clean/vault.open.mp3` → served as `public/assets/audio/vault.open.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `56845e30-58e4-44dc-88cf-06d75e5c89a1`; 2026-11-28T22:59:27.945528+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6640.7 → 6639.7 around the call. Note: M5-ART-04 sub-batch S3: Silent Vault and Farwatch lab
  - `prompt`: "a huge ancient vault door unsealing in space: a deep grinding rumble, a hiss of pressure release and a resonant low boom"
  - `seconds`: 1.6
  - `name`: "BELTBORN vault.open"
  - result 1.wav: id `7fc64a0c-227d-4f59-b6be-d181bb53a9ab`, status completed, 1579 ms
- /v2/sound-effects → 2.wav; background job `5f7d9537-5f5d-4a38-a481-74e1a802b989`; 2026-11-28T22:59:37.889946+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6639.7 → 6638.7 around the call. Note: M5-ART-04 sub-batch S3: Silent Vault and Farwatch lab
  - `prompt`: "a huge ancient vault door unsealing in space: a deep grinding rumble, a hiss of pressure release and a resonant low boom"
  - `seconds`: 1.6
  - `name`: "BELTBORN vault.open"
  - result 2.wav: id `74d6cb46-ad2e-4e3f-9cc2-9ce2258cd79e`, status completed, 1579 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: an opening boom then a grinding rumble with a hiss band (seen in the spectrogram); take 2 only builds slowly. It runs to the end, so a 0.35 s fade-out.

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.35 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.51 dB); mono MP3 96 kbps.
- Measured (clean index): 1.556 s, 19435 bytes, peak -1.94 dBFS, RMS -13.2 dBFS, -14.35 LUFS, true peak -1.9 dBTP; sha256 `447bdc60e7f4792bd0b5ecf6a507f4f9ebb9251aa06c770193e2f8938b84c2f5`.
- In the game: cue `vault.open` (the Silent Vault opens (6.3: the Heart coordinates are recovered)), sample gain 0.433 in the effects group; predicted in-mix RMS -19.0 dBFS (target: -19 dBFS, written in the manifest before generation). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode. Not yet routed to a game event in this branch (the chapter 6 mechanics branch routes it).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/vault.open.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist or real-person names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session; its `info` has a title, a description and version "dev" only) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
