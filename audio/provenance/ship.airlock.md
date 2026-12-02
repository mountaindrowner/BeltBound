# ship.airlock

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/ship.airlock/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `ship.airlock` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M6-ART-EXP, manifest `art/pixellab/manifest-m6-art-exp.json` (committed before any call; owner approval 2026-12-01, cap 80 generations, sound effects at most 40)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/ship.airlock/` with a sidecar per request
- Chosen: `audio/pixellab/raw/ship.airlock/1.wav`
- Cleaned: `audio/pixellab/clean/ship.airlock.mp3` (indexed in `audio/pixellab/clean/index.json`). **Not used by any cue**: `content/audio.json` does not name it, so `npm run art:compile` does not ship it.
- Matching cue: `ship.dock` (docked)
- Recorded by: M6-ART-EXP session, 2026-12-02

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `5baed0ec-d9ad-48cd-a52c-a35538db4d29`; 2026-12-02T00:00:29.695385+00:00; charged 1 generations (quoted 1). Note: M6-ART-EXP sub-batch B: sound effects
  - `prompt`: "a spaceship airlock cycling, a pneumatic hiss, a heavy metal latch clunk and a short pressure release"
  - `seconds`: 1.6
  - `name`: "BELTBORN ship.airlock"
  - result: id `77510f53-7cf8-4376-af82-ec7e6e701d84`, status completed, 1579 ms

Generations used for this asset: 1 (sum of the per-call charges; a failed request was not charged).

## Selection

A long pneumatic hiss with an edge at the start and the end; no separate latch clunk shows in the envelope. Different in kind from the current docking clamp, so not wired.

## Cleaning

- Recipe (`audio/pixellab/clean-recipes.json`): fadeOut 0.15; the standard effect chain of `tools/audio/clean.ts` (trim, fades, 10 ms silent lead-in, 30 Hz high-pass, mono, peak to -1.5 dBFS, MP3 96 kbps).
- Measured (clean index): 1.479 s, 18494 bytes, peak -1.16 dBFS, RMS -13.96 dBFS, -12.26 LUFS, true peak -1.13 dBTP; sha256 `0714e9a62b9cd9bed4236624b7571fe4a6fb82324fc0a56388f7112ae7dda67c`.

## Review

- Listening proxy only: durations, levels, envelope and the spectrogram `audio/review/ship.airlock.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- Nonverbal prompt, no artist or real-person names.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: PixelLab's terms as read second-hand for this batch (`art/provenance/pixellab-m6-art-exp.md`): you own the copyright to your creations and may use them commercially; no training on outputs; no clause names audio. A first-hand snapshot is still owed.
