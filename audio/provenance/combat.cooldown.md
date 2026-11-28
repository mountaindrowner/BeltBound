# combat.cooldown

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.cooldown/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.cooldown` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.cooldown/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.cooldown/1.wav`
- Cleaned: `audio/pixellab/clean/combat.cooldown.mp3` → served as `public/assets/audio/combat.cooldown.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `71e11164-54bc-4fbb-856c-d292d3f94ac8`; 2026-11-28T17:19:29.576568+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S6 (addendum): M4-13 combat-depth events
  - `prompt`: "ship systems cooling down and coming back online: a soft hiss easing off and a gentle power-up chirp"
  - `seconds`: 1.0
  - `name`: "BELTBORN combat.cooldown"
  - result 1: id `8d65605d-4245-451f-9dda-0238c9591577`, status completed, 1022 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Only take (addendum, one take per cue to keep the spend small). A steady venting hiss with no decay of its own; cut to 0.75 s with a long 0.45 s fade so it reads as heat bleeding off.

## Cleaning

- Trimmed to auto–0.75 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.45 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (3.56 dB); mono MP3 96 kbps.
- Measured (clean index): 0.76 s, 10031 bytes, peak -1.73 dBFS, RMS -16.78 dBFS, -13.57 LUFS, true peak -0.97 dBTP; sha256 `1705db170e3552746b2ce645ccc6f89d7a7a1eb564fd9cad7cefa281cc911117`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.cooldown.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
