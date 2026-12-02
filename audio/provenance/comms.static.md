# comms.static

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/comms.static/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `comms.static` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M6-ART-EXP, manifest `art/pixellab/manifest-m6-art-exp.json` (committed before any call; owner approval 2026-12-01, cap 80 generations, sound effects at most 40)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/comms.static/` with a sidecar per request
- Chosen: `audio/pixellab/raw/comms.static/1.wav`
- Cleaned: `audio/pixellab/clean/comms.static.mp3` (indexed in `audio/pixellab/clean/index.json`). **Not used by any cue**: `content/audio.json` does not name it, so `npm run art:compile` does not ship it.
- Matching cue: `comms.open` (channel opens)
- Recorded by: M6-ART-EXP session, 2026-12-02

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `0d2cac85-c7ec-48ce-845d-aee9fa1ddd2b`; 2026-12-02T00:00:30.561520+00:00; charged 1 generations (quoted 1). Note: M6-ART-EXP sub-batch B: sound effects
  - `prompt`: "a short burst of radio static and crackle as a comms channel cuts in"
  - `seconds`: 0.8
  - `name`: "BELTBORN comms.static"
  - result: id `152e456d-7463-4617-9680-41de0e81a7cc`, status completed, 836 ms

Generations used for this asset: 1 (sum of the per-call charges; a failed request was not charged).

## Selection

Band-limited static (centroid 1.7 kHz), flat for 0.8 s; the current `comms.open` is a shorter 0.4 s crackle. Not clearly better, so not wired.

## Cleaning

- Recipe (`audio/pixellab/clean-recipes.json`): fadeOut 0.1; the standard effect chain of `tools/audio/clean.ts` (trim, fades, 10 ms silent lead-in, 30 Hz high-pass, mono, peak to -1.5 dBFS, MP3 96 kbps).
- Measured (clean index): 0.846 s, 10971 bytes, peak -1.87 dBFS, RMS -11.57 dBFS, -9.36 LUFS, true peak -1.86 dBTP; sha256 `68d658b00b2c2e0d0b7deb552a62b4e2929f4f7e807f42b55918beb5081cbfd1`.

## Review

- Listening proxy only: durations, levels, envelope and the spectrogram `audio/review/comms.static.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- Nonverbal prompt, no artist or real-person names.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: PixelLab's terms as read second-hand for this batch (`art/provenance/pixellab-m6-art-exp.md`): you own the copyright to your creations and may use them commercially; no training on outputs; no clause names audio. A first-hand snapshot is still owed.
