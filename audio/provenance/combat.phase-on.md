# combat.phase-on

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.phase-on/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.phase-on` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.phase-on/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.phase-on/1.wav`
- Cleaned: `audio/pixellab/clean/combat.phase-on.mp3` → served as `public/assets/audio/combat.phase-on.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `010e48cc-7d99-456d-86f1-e965b099bee5`; 2026-11-28T17:19:57.537448+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S6 (addendum): M4-13 combat-depth events
  - `prompt`: "a phase cloaking screen engaging: a shimmering warping whoosh that fades into a faint hum"
  - `seconds`: 1.0
  - `name`: "BELTBORN combat.phase-on"
  - result 1: id `78ce3117-661b-4f23-aa4b-4f47b62425a9`, status completed, 1022 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Only take (addendum, one take per cue to keep the spend small). A swell from 0.2 s to a peak at 0.65 s, then sustained; cut at 0.9 s with a 0.3 s fade.

## Cleaning

- Trimmed to auto–0.9 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.3 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-1.8 dB); mono MP3 96 kbps.
- Measured (clean index): 0.807 s, 10344 bytes, peak -2.03 dBFS, RMS -17.58 dBFS, -17.35 LUFS, true peak -2.02 dBTP; sha256 `0def7cd9255ba73fbe45e7c53a084e12ea5b11bbbba3533b3f5ea00ee6a121f4`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.phase-on.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
