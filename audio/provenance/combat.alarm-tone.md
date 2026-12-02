# combat.alarm-tone

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.alarm-tone/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.alarm-tone` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M6-ART-EXP, manifest `art/pixellab/manifest-m6-art-exp.json` (committed before any call; owner approval 2026-12-01, cap 80 generations, sound effects at most 40)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.alarm-tone/` with a sidecar per request
- Chosen: `audio/pixellab/raw/combat.alarm-tone/1.wav`
- Cleaned: `audio/pixellab/clean/combat.alarm-tone.mp3` (indexed in `audio/pixellab/clean/index.json`). **Not used by any cue**: `content/audio.json` does not name it, so `npm run art:compile` does not ship it.
- Matching cue: `combat.alarm` (hostiles)
- Recorded by: M6-ART-EXP session, 2026-12-02

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `5478aa41-0222-4f91-897f-1ae4331c228d`; 2026-12-02T00:00:31.218086+00:00; charged 1 generations (quoted 1). Note: M6-ART-EXP sub-batch B: sound effects
  - `prompt`: "a spaceship red alert alarm, two short urgent electronic warning beeps"
  - `seconds`: 1.2
  - `name`: "BELTBORN combat.alarm-tone"
  - result: id `3cd4cb31-bdbd-471d-b6b8-bd38688db2d8`, status completed, 1208 ms

Generations used for this asset: 1 (sum of the per-call charges; a failed request was not charged).

## Selection

One steady tone near 2.7 kHz with two faint bumps, not two separate beeps. Not wired.

## Cleaning

- Recipe (`audio/pixellab/clean-recipes.json`): defaults (trimmed to the sound); the standard effect chain of `tools/audio/clean.ts` (trim, fades, 10 ms silent lead-in, 30 Hz high-pass, mono, peak to -1.5 dBFS, MP3 96 kbps).
- Measured (clean index): 1.217 s, 15360 bytes, peak -1.72 dBFS, RMS -9.29 dBFS, -5.98 LUFS, true peak -1.73 dBTP; sha256 `dae49bfca806f0a9bad84b86c906d2ca3fdd344d6eacb4081436c46af07ec891`.

## Review

- Listening proxy only: durations, levels, envelope and the spectrogram `audio/review/combat.alarm-tone.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- Nonverbal prompt, no artist or real-person names.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: PixelLab's terms as read second-hand for this batch (`art/provenance/pixellab-m6-art-exp.md`): you own the copyright to your creations and may use them commercially; no training on outputs; no clause names audio. A first-hand snapshot is still owed.
