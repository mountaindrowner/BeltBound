# combat.overheat

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.overheat/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.overheat` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.overheat/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.overheat/1.wav`
- Cleaned: `audio/pixellab/clean/combat.overheat.mp3` → served as `public/assets/audio/combat.overheat.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `64609fdb-e1ff-448c-8fd9-333342c0a23b`; 2026-11-28T17:19:20.326073+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S6 (addendum): M4-13 combat-depth events
  - `prompt`: "a spaceship weapons overheat warning: a harsh two-tone buzzer and a burst of venting steam as the systems lock out"
  - `seconds`: 1.2
  - `name`: "BELTBORN combat.overheat"
  - result 1: id `c3184fc8-9801-4272-9917-7d28d02097db`, status completed, 1208 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Only take (addendum, one take per cue to keep the spend small). A steady alarm with no decay of its own (flat for the whole 1.2 s); cut to 0.7 s with a 0.25 s fade.

## Cleaning

- Trimmed to auto–0.7 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.25 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-3.66 dB); mono MP3 96 kbps.
- Measured (clean index): 0.71 s, 9404 bytes, peak -1.88 dBFS, RMS -13.56 dBFS, -10.21 LUFS, true peak -1.87 dBTP; sha256 `a8ab23ef9af0246aaaf6ea3ccb5576b6fe182203d377dcdb22b2e29bcf6b24f0`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.overheat.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
