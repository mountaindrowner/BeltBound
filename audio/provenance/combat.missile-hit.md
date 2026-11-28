# combat.missile-hit

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.missile-hit/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.missile-hit` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.missile-hit/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.missile-hit/1.wav`
- Cleaned: `audio/pixellab/clean/combat.missile-hit.mp3` → served as `public/assets/audio/combat.missile-hit.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `ecf5ba6e-654d-4c1f-aee8-2c9b71734bb5`; 2026-11-28T17:18:22.672826+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S6 (addendum): M4-13 combat-depth events
  - `prompt`: "a small missile warhead striking a ship: a tight punchy explosion with a metallic crack and a short tail"
  - `seconds`: 1.0
  - `name`: "BELTBORN combat.missile-hit"
  - result 1: id `7d834cd9-ced3-40d3-96d7-037878639f4d`, status completed, 1022 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Only take (addendum, one take per cue to keep the spend small). A punchy explosion that decays by 1 s; kept almost whole.

## Cleaning

- Trimmed to auto–0.95 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.25 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-3.94 dB); mono MP3 96 kbps.
- Measured (clean index): 0.96 s, 12225 bytes, peak -1.93 dBFS, RMS -15.79 dBFS, -17.99 LUFS, true peak -1.92 dBTP; sha256 `6ca6cbe20d29011a1ed28e9506f22d8f81b472ab4a4f6c0934824121e0d80617`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.missile-hit.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
