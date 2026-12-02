# alien.klykk.mandible

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/alien.klykk.mandible/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `alien.klykk.mandible` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M6-ART-EXP, manifest `art/pixellab/manifest-m6-art-exp.json` (committed before any call; owner approval 2026-12-01, cap 80 generations, sound effects at most 40)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/alien.klykk.mandible/` with a sidecar per request
- Chosen: `audio/pixellab/raw/alien.klykk.mandible/1.wav`
- Cleaned: `audio/pixellab/clean/alien.klykk.mandible.mp3` (indexed in `audio/pixellab/clean/index.json`). **Not used by any cue**: `content/audio.json` does not name it, so `npm run art:compile` does not ship it.
- Matching cue: `alien.klykk` (Klykk chatter, Brrk's dialogue opening)
- Recorded by: M6-ART-EXP session, 2026-12-02

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `109216e0-9f8f-4e2b-afe0-d360cdf80b13`; 2026-12-01T23:41:19.393282+00:00; charged 1 generations (quoted 1). Note: M6-ART-EXP sub-batch B: sound effects
  - `prompt`: "rapid dry insect mandible clicks, small chitin pincers clacking in quick rhythmic bursts, close and crisp, no voice"
  - `seconds`: 1.2
  - `name`: "BELTBORN alien.klykk.mandible"
  - result: id `b7898981-a137-475b-bad6-bdaeeb5e53ea`, status completed, 1208 ms

Generations used for this asset: 1 (sum of the per-call charges; a failed request was not charged).

## Selection

Dense dry clicks, but thin: 99% of the energy above 4 kHz (spectral centroid 9 kHz) against 20% and 2.6 kHz for the current `alien.klykk` sample; quiet for its peak (-25.5 LUFS). Not clearly better, so not wired.

## Cleaning

- Recipe (`audio/pixellab/clean-recipes.json`): defaults (trimmed to the sound); the standard effect chain of `tools/audio/clean.ts` (trim, fades, 10 ms silent lead-in, 30 Hz high-pass, mono, peak to -1.5 dBFS, MP3 96 kbps).
- Measured (clean index): 1.182 s, 15046 bytes, peak -1.34 dBFS, RMS -28.62 dBFS, -25.52 LUFS, true peak -1.22 dBTP; sha256 `402450bbf6ca3cb8a5ba8e7d15cda5cbea457a902d76b09c9fc190eca96a1288`.

## Review

- Listening proxy only: durations, levels, envelope and the spectrogram `audio/review/alien.klykk.mandible.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- Nonverbal prompt, no artist or real-person names.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: PixelLab's terms as read second-hand for this batch (`art/provenance/pixellab-m6-art-exp.md`): you own the copyright to your creations and may use them commercially; no training on outputs; no clause names audio. A first-hand snapshot is still owed.
