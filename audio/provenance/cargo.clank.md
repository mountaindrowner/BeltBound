# cargo.clank

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/cargo.clank/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `cargo.clank` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M6-ART-EXP, manifest `art/pixellab/manifest-m6-art-exp.json` (committed before any call; owner approval 2026-12-01, cap 80 generations, sound effects at most 40)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/cargo.clank/` with a sidecar per request
- Chosen: `audio/pixellab/raw/cargo.clank/1.wav`
- Cleaned: `audio/pixellab/clean/cargo.clank.mp3` (indexed in `audio/pixellab/clean/index.json`). **Not used by any cue**: `content/audio.json` does not name it, so `npm run art:compile` does not ship it.
- Matching cue: none
- Recorded by: M6-ART-EXP session, 2026-12-02

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `12b938e6-0401-47a7-abf9-59fbad7e10ed`; 2026-12-02T00:00:30.128413+00:00; charged 1 generations (quoted 1). Note: M6-ART-EXP sub-batch B: sound effects
  - `prompt`: "a heavy metal cargo crate set down on a steel deck, one solid clank with a short rattle"
  - `seconds`: 1.0
  - `name`: "BELTBORN cargo.clank"
  - result: id `14f0797e-91c6-428f-9c43-57e766170ad6`, status completed, 1022 ms

Generations used for this asset: 1 (sum of the per-call charges; a failed request was not charged).

## Selection

A low impact (60% under 200 Hz) with a second hit about 0.65 s later: a clank and a rattle as asked. No cargo cue exists, so not wired.

## Cleaning

- Recipe (`audio/pixellab/clean-recipes.json`): defaults (trimmed to the sound); the standard effect chain of `tools/audio/clean.ts` (trim, fades, 10 ms silent lead-in, 30 Hz high-pass, mono, peak to -1.5 dBFS, MP3 96 kbps).
- Measured (clean index): 1.032 s, 13165 bytes, peak -1.93 dBFS, RMS -17.65 dBFS, -17.86 LUFS, true peak -1.8 dBTP; sha256 `4ba69a3578f82dd94e1a2a7d2e23fce5c6794851ec5d6cc01b8985ab66e52c15`.

## Review

- Listening proxy only: durations, levels, envelope and the spectrogram `audio/review/cargo.clank.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- Nonverbal prompt, no artist or real-person names.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: PixelLab's terms as read second-hand for this batch (`art/provenance/pixellab-m6-art-exp.md`): you own the copyright to your creations and may use them commercially; no training on outputs; no clause names audio. A first-hand snapshot is still owed.
