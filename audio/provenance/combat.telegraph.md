# combat.telegraph

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.telegraph/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.telegraph` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.telegraph/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.telegraph/1.wav`
- Cleaned: `audio/pixellab/clean/combat.telegraph.mp3` → served as `public/assets/audio/combat.telegraph.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `da5693ea-ffd0-4d5f-98ec-ed90dd8ab884`; 2026-11-28T16:56:39.564071+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S4: ship, docking, jump, lane and combat events
  - `prompt`: "a huge enemy weapon charging up: an ominous rising energy whine, a clear warning"
  - `seconds`: 1.0
  - `name`: "BELTBORN combat.telegraph"
  - result 1: id `8c952322-c788-49ec-9005-ee9feb45406a`, status completed, 1022 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–1.0 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.3 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-3.78 dB); mono MP3 96 kbps.
- Measured (clean index): 1.01 s, 12852 bytes, peak -1.97 dBFS, RMS -13.08 dBFS, -13.43 LUFS, true peak -1.97 dBTP; sha256 `daf30d281bc40d737e6d14a61c9c426f83ebad2fe64f1668b2f2eb4bc36a9feb`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.telegraph.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
