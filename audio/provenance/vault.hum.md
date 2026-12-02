# vault.hum

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/vault.hum/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `vault.hum` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M6-ART-EXP, manifest `art/pixellab/manifest-m6-art-exp.json` (committed before any call; owner approval 2026-12-01, cap 80 generations, sound effects at most 40)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/vault.hum/` with a sidecar per request
- Chosen: `audio/pixellab/raw/vault.hum/1.wav`
- Cleaned: `audio/pixellab/clean/vault.hum.mp3` (indexed in `audio/pixellab/clean/index.json`). **Not used by any cue**: `content/audio.json` does not name it, so `npm run art:compile` does not ship it.
- Matching cue: `vault.console` (glyph revealed)
- Recorded by: M6-ART-EXP session, 2026-12-02

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `a4e597cb-3172-4dec-b523-1bdf5b935f86`; 2026-12-02T00:00:30.985561+00:00; charged 1 generations (quoted 1). Note: M6-ART-EXP sub-batch B: sound effects
  - `prompt`: "a deep ancient alien machine hum, a steady low resonance with a faint shimmering overtone"
  - `seconds`: 1.6
  - `name`: "BELTBORN vault.hum"
  - result: id `7adc8c41-ee3d-4782-bfbb-c532c88bcd48`, status completed, 1579 ms

Generations used for this asset: 1 (sum of the per-call charges; a failed request was not charged).

## Selection

A low hum (99% under 200 Hz, centroid 82 Hz), nearly the same character as the current `vault.console` (93 Hz). Not wired.

## Cleaning

- Recipe (`audio/pixellab/clean-recipes.json`): fadeOut 0.25; the standard effect chain of `tools/audio/clean.ts` (trim, fades, 10 ms silent lead-in, 30 Hz high-pass, mono, peak to -1.5 dBFS, MP3 96 kbps).
- Measured (clean index): 1.589 s, 19748 bytes, peak -1.96 dBFS, RMS -11.29 dBFS, -13.52 LUFS, true peak -1.96 dBTP; sha256 `8db94968c5a8e37a07da6266c999845831bb94e2b74bc1a605efbf517bb3b71a`.

## Review

- Listening proxy only: durations, levels, envelope and the spectrogram `audio/review/vault.hum.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- Nonverbal prompt, no artist or real-person names.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: PixelLab's terms as read second-hand for this batch (`art/provenance/pixellab-m6-art-exp.md`): you own the copyright to your creations and may use them commercially; no training on outputs; no clause names audio. A first-hand snapshot is still owed.
