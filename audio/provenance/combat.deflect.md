# combat.deflect

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.deflect/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.deflect` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.deflect/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.deflect/1.wav`
- Cleaned: `audio/pixellab/clean/combat.deflect.mp3` → served as `public/assets/audio/combat.deflect.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `6e66a933-b46e-40c8-b497-e1861a692a3d`; 2026-11-28T17:19:10.907978+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S6 (addendum): M4-13 combat-depth events
  - `prompt`: "a shot glancing off thick armour plating: a short bright metallic ricochet ping"
  - `seconds`: 0.8
  - `name`: "BELTBORN combat.deflect"
  - result 1: id `d9dcca15-0cbb-4490-930b-21b0b3a214af`, status completed, 836 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Only take (addendum, one take per cue to keep the spend small). A ricochet that decays by 0.6 s; cut to 0.45 s; rate-limited to one every 450 ms.

## Cleaning

- Trimmed to auto–0.45 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.15 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-3.87 dB); mono MP3 96 kbps.
- Measured (clean index): 0.46 s, 6269 bytes, peak -1.98 dBFS, RMS -15.14 dBFS, -13.75 LUFS, true peak -1.12 dBTP; sha256 `e5bbf6f609eeabcf942cb1ed67ecd37430278997fefbd4261b1d21358202b974`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.deflect.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
