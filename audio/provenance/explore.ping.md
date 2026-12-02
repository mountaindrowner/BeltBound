# explore.ping

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/explore.ping/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `explore.ping` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M6-ART-EXP, manifest `art/pixellab/manifest-m6-art-exp.json` (committed before any call; owner approval 2026-12-01, cap 80 generations, sound effects at most 40)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/explore.ping/` with a sidecar per request
- Chosen: `audio/pixellab/raw/explore.ping/1.wav`
- Cleaned: `audio/pixellab/clean/explore.ping.mp3` (indexed in `audio/pixellab/clean/index.json`). **Not used by any cue**: `content/audio.json` does not name it, so `npm run art:compile` does not ship it.
- Matching cue: `explore.scan` (scan pulse)
- Recorded by: M6-ART-EXP session, 2026-12-02

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `848475b2-5703-484d-bb03-378765c5eec5`; 2026-12-02T00:00:30.339894+00:00; charged 1 generations (quoted 1). Note: M6-ART-EXP sub-batch B: sound effects
  - `prompt`: "a sci-fi sonar scanner ping, one clear high pulse with a soft fading echo"
  - `seconds`: 1.6
  - `name`: "BELTBORN explore.ping"
  - result: id `054e934e-f45b-45bd-9cf7-a5de26756eaa`, status completed, 1579 ms

Generations used for this asset: 1 (sum of the per-call charges; a failed request was not charged).

## Selection

One clear tone near 1.8 kHz with a decaying tail; very close in kind to the current `explore.scan` sample (1.6 kHz, similar decay). Not clearly better, so not wired.

## Cleaning

- Recipe (`audio/pixellab/clean-recipes.json`): defaults (trimmed to the sound); the standard effect chain of `tools/audio/clean.ts` (trim, fades, 10 ms silent lead-in, 30 Hz high-pass, mono, peak to -1.5 dBFS, MP3 96 kbps).
- Measured (clean index): 1.556 s, 19435 bytes, peak -1.93 dBFS, RMS -11.84 dBFS, -9.27 LUFS, true peak -1.93 dBTP; sha256 `c7c3ecf1fe5df96099b36a136172d499bea9a174a060b5e112a7bc2b1c98b553`.

## Review

- Listening proxy only: durations, levels, envelope and the spectrogram `audio/review/explore.ping.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- Nonverbal prompt, no artist or real-person names.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: PixelLab's terms as read second-hand for this batch (`art/provenance/pixellab-m6-art-exp.md`): you own the copyright to your creations and may use them commercially; no training on outputs; no clause names audio. A first-hand snapshot is still owed.
