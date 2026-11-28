# combat.plasma

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.plasma/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.plasma` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.plasma/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.plasma/1.wav`
- Cleaned: `audio/pixellab/clean/combat.plasma.mp3` → served as `public/assets/audio/combat.plasma.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `62ade1b6-7ea3-4e24-a930-a0b4e6098d45`; 2026-11-28T17:18:52.268756+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S6 (addendum): M4-13 combat-depth events
  - `prompt`: "a single short searing sci-fi plasma lance burst, a hot buzzing sizzle"
  - `seconds`: 0.8
  - `name`: "BELTBORN combat.plasma"
  - result 1: id `a57a78c6-04fc-45e4-943f-ab9b1a867733`, status completed, 836 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Only take (addendum, one take per cue to keep the spend small). A sustained hum from 0.2 s; the lance cue repeats six times a second, so only the first 0.25 s of the sound is kept (fade 0.08 s).

## Cleaning

- Trimmed to auto–0.42 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.08 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-3.5 dB); mono MP3 96 kbps.
- Measured (clean index): 0.246 s, 3761 bytes, peak -2.02 dBFS, RMS -15.67 dBFS, None LUFS, true peak -1.94 dBTP; sha256 `c93b49b8a5c40809de6824f621e2467d38a6749d88329e048d509f4b37a7aaac`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.plasma.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
