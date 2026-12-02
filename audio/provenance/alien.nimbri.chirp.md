# alien.nimbri.chirp

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/alien.nimbri.chirp/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `alien.nimbri.chirp` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M6-ART-EXP, manifest `art/pixellab/manifest-m6-art-exp.json` (committed before any call; owner approval 2026-12-01, cap 80 generations, sound effects at most 40)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/alien.nimbri.chirp/` with a sidecar per request
- Chosen: `audio/pixellab/raw/alien.nimbri.chirp/1.wav`
- Cleaned: `audio/pixellab/clean/alien.nimbri.chirp.mp3` (indexed in `audio/pixellab/clean/index.json`). **Not used by any cue**: `content/audio.json` does not name it, so `npm run art:compile` does not ship it.
- Matching cue: none
- Recorded by: M6-ART-EXP session, 2026-12-02

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `efd86683-7a8b-461c-bb50-e025e5df368c`; 2026-12-01T23:53:32.737618+00:00; charged 1 generations (quoted 1). Note: M6-ART-EXP sub-batch B: sound effects
  - `prompt`: "a small bright bird-like alien chirp, two quick rising trills, playful and clear"
  - `seconds`: 0.8
  - `name`: "BELTBORN alien.nimbri.chirp"
  - result: id `4fc82eaa-de1b-43a1-b8cc-aed0a67073e9`, status completed, 836 ms

Generations used for this asset: 1 (sum of the per-call charges; a failed request was not charged).

## Selection

A bright tonal chirp near 3.4 kHz with two small upward bends. No Nimbri cue exists, so not wired.

## Cleaning

- Recipe (`audio/pixellab/clean-recipes.json`): defaults (trimmed to the sound); the standard effect chain of `tools/audio/clean.ts` (trim, fades, 10 ms silent lead-in, 30 Hz high-pass, mono, peak to -1.5 dBFS, MP3 96 kbps).
- Measured (clean index): 0.822 s, 10658 bytes, peak -1.99 dBFS, RMS -16.8 dBFS, -12.15 LUFS, true peak -1.99 dBTP; sha256 `5bdceb416adca550255a389fa707d5c18fee9d41bbcdbd38558d9677b259aa7b`.

## Review

- Listening proxy only: durations, levels, envelope and the spectrogram `audio/review/alien.nimbri.chirp.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- Nonverbal prompt, no artist or real-person names.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: PixelLab's terms as read second-hand for this batch (`art/provenance/pixellab-m6-art-exp.md`): you own the copyright to your creations and may use them commercially; no training on outputs; no clause names audio. A first-hand snapshot is still owed.
