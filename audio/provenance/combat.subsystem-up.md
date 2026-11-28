# combat.subsystem-up

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.subsystem-up/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.subsystem-up` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.subsystem-up/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.subsystem-up/1.wav`
- Cleaned: `audio/pixellab/clean/combat.subsystem-up.mp3` → served as `public/assets/audio/combat.subsystem-up.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `16b04e91-6da4-451e-b90f-e7c60e6fb828`; 2026-11-28T17:19:48.235353+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S6 (addendum): M4-13 combat-depth events
  - `prompt`: "a ship subsystem restored: a breaker resetting with a clean rising power hum"
  - `seconds`: 0.8
  - `name`: "BELTBORN combat.subsystem-up"
  - result 1: id `95e8127f-18ea-4af7-9876-c4ee95200838`, status completed, 836 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Only take (addendum, one take per cue to keep the spend small). A steady power-up tone that runs to the end of the take; cut to 0.6 s with a 0.2 s fade.

## Cleaning

- Trimmed to auto–0.6 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.2 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-0.01 dB); mono MP3 96 kbps.
- Measured (clean index): 0.61 s, 8150 bytes, peak -1.79 dBFS, RMS -14.82 dBFS, -15.33 LUFS, true peak -1.77 dBTP; sha256 `e8b1593db00e33a333d7af8a981f83ab8f6bfa1d20111a9f871bc49fa6d80b95`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.subsystem-up.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
