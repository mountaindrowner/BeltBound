# alien.thrum.rustle

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/alien.thrum.rustle/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `alien.thrum.rustle` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M6-ART-EXP, manifest `art/pixellab/manifest-m6-art-exp.json` (committed before any call; owner approval 2026-12-01, cap 80 generations, sound effects at most 40)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/alien.thrum.rustle/` with a sidecar per request
- Chosen: `audio/pixellab/raw/alien.thrum.rustle/2.wav`
- Cleaned: `audio/pixellab/clean/alien.thrum.rustle.mp3` (indexed in `audio/pixellab/clean/index.json`). **Not used by any cue**: `content/audio.json` does not name it, so `npm run art:compile` does not ship it.
- Matching cue: none
- Recorded by: M6-ART-EXP session, 2026-12-02

## Requests (from the sidecars)

- /v2/sound-effects → 1 (failed, no clip); background job `92a309ed-db39-488c-b770-22821c11a25b`; 2026-12-01T23:47:13.432146+00:00; charged 0 generations (quoted 1). Note: M6-ART-EXP sub-batch B: the service failed this take; no clip, not charged
  - `prompt`: "dry leaves and soft papery fronds rustling as a plant-like creature shifts its weight, gentle and close"
  - `seconds`: 1.2
  - `name`: "BELTBORN alien.thrum.rustle"
  - result: id `eff8131d-a89f-48a1-bae4-a9247ca83f38`, status failed, None ms
- /v2/sound-effects → 2.wav; background job `4ed16113-89e9-4b17-a475-56515c2a1ae7`; 2026-12-02T00:00:31.701261+00:00; charged 1 generations (quoted 1). Note: M6-ART-EXP sub-batch B: sound effects
  - `prompt`: "dry leaves and soft papery fronds rustling as a plant-like creature shifts its weight, gentle and close"
  - `seconds`: 1.2
  - `name`: "BELTBORN alien.thrum.rustle"
  - result: id `1a65d83e-76d7-41aa-a450-2ec4b7559dbb`, status completed, 1208 ms

Generations used for this asset: 1 (sum of the per-call charges; a failed request was not charged).

## Selection

Take 2 (take 1 failed on the service, uncharged). Soft broadband rustle, quiet (-16.7 LUFS after the peak gain), most energy 2-8 kHz. No Thrum cue exists, so not wired.

## Cleaning

- Recipe (`audio/pixellab/clean-recipes.json`): defaults (trimmed to the sound); the standard effect chain of `tools/audio/clean.ts` (trim, fades, 10 ms silent lead-in, 30 Hz high-pass, mono, peak to -1.5 dBFS, MP3 96 kbps).
- Measured (clean index): 1.217 s, 15360 bytes, peak -1.23 dBFS, RMS -20.73 dBFS, -16.71 LUFS, true peak -1.02 dBTP; sha256 `b401a07e84511e7e0f631f13f75c1850ae0233df26d41051c9dc32fc28b1a48f`.

## Review

- Listening proxy only: durations, levels, envelope and the spectrogram `audio/review/alien.thrum.rustle.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- Nonverbal prompt, no artist or real-person names.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: PixelLab's terms as read second-hand for this batch (`art/provenance/pixellab-m6-art-exp.md`): you own the copyright to your creations and may use them commercially; no training on outputs; no clause names audio. A first-hand snapshot is still owed.
