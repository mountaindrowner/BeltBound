# combat.subsystem-down

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.subsystem-down/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.subsystem-down` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.subsystem-down/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.subsystem-down/1.wav`
- Cleaned: `audio/pixellab/clean/combat.subsystem-down.mp3` → served as `public/assets/audio/combat.subsystem-down.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `07c991bc-c950-4305-a419-871ff128322e`; 2026-11-28T17:19:38.973337+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S6 (addendum): M4-13 combat-depth events
  - `prompt`: "a ship subsystem knocked out: an electrical short with sparks and a heavy breaker clunk"
  - `seconds`: 1.0
  - `name`: "BELTBORN combat.subsystem-down"
  - result 1: id `a626e466-f9cf-4d73-ab87-a22cf51f51b7`, status completed, 1022 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Only take (addendum, one take per cue to keep the spend small). A clunk at 0.2 s and a falling tail; cut to 0.85 s with a 0.3 s fade.

## Cleaning

- Trimmed to auto–0.85 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.3 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −2.5 dBFS (lowered from −1.5 because the MP3 overshot to −0.75 dBFS; -5.51 dB); mono MP3 96 kbps.
- Measured (clean index): 0.86 s, 10971 bytes, peak -2.61 dBFS, RMS -17.16 dBFS, -15.19 LUFS, true peak -2.33 dBTP; sha256 `95dee36adbd690a6e467f44a007edcc0237e2bffd5e22122c5c0f8de0077d250`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.subsystem-down.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
