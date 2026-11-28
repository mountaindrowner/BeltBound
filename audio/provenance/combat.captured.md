# combat.captured

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.captured/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.captured` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.captured/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.captured/1.wav`
- Cleaned: `audio/pixellab/clean/combat.captured.mp3` → served as `public/assets/audio/combat.captured.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `441cd692-b6ee-4622-bf3b-afb6e5e6faf0`; 2026-11-28T16:56:30.285501+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S4: ship, docking, jump, lane and combat events
  - `prompt`: "a captured ship's controls unlocking: a short triumphant electronic confirmation and clamps releasing"
  - `seconds`: 1.2
  - `name`: "BELTBORN combat.captured"
  - result 1: id `3ee19113-0bd7-4006-a624-5277c9bc5497`, status completed, 1208 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–1.2 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.4 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-2.5 dB); mono MP3 96 kbps.
- Measured (clean index): 1.21 s, 15360 bytes, peak -2.22 dBFS, RMS -18.32 dBFS, -18.03 LUFS, true peak -2.06 dBTP; sha256 `6ecdadfa2cb92333f1e56488c784d2bb61b7d8f0e2c2696b77ba2d2568d4009e`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.captured.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
