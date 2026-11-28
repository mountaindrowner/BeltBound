# combat.phase-off

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.phase-off/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.phase-off` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.phase-off/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.phase-off/1.wav`
- Cleaned: `audio/pixellab/clean/combat.phase-off.mp3` → served as `public/assets/audio/combat.phase-off.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `ad5e8265-aad9-4953-8b25-5a43de9f1584`; 2026-11-28T17:20:06.926311+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S6 (addendum): M4-13 combat-depth events
  - `prompt`: "a phase cloaking screen dropping: a reverse warping shimmer ending in a soft pop"
  - `seconds`: 0.8
  - `name`: "BELTBORN combat.phase-off"
  - result 1: id `a5781576-0334-4839-bca9-933a701bb397`, status completed, 836 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Only take (addendum, one take per cue to keep the spend small). A reversed-sounding swell that rises to the very end of the take and stops hard (the raw take peaks above full scale in its last frame); kept as a snap back into normal space, cut at 0.815 s with a 0.04 s fade to remove the click. A falling sound may suit the phase screen dropping better: review by ear.

## Cleaning

- Trimmed to auto–0.815 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.04 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-2.98 dB); mono MP3 96 kbps.
- Measured (clean index): 0.68 s, 9090 bytes, peak -2.16 dBFS, RMS -22.51 dBFS, -24.94 LUFS, true peak -2.15 dBTP; sha256 `d972252342c819ec12028cefb819e7acf27187e46e689e75e3da1b5d2d396c7d`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.phase-off.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
