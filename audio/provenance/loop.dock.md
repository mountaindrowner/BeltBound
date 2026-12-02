# loop.dock

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/loop.dock/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `loop.dock` (sound loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M6-ART-EXP, manifest `art/pixellab/manifest-m6-art-exp.json` (committed before any call; owner approval 2026-12-01, cap 80 generations, sound effects at most 40)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/loop.dock/` with a sidecar per request
- Chosen: `audio/pixellab/raw/loop.dock/1.wav`
- Cleaned: `audio/pixellab/clean/loop.dock.mp3` (indexed in `audio/pixellab/clean/index.json`). **Not used by any cue**: `content/audio.json` does not name it, so `npm run art:compile` does not ship it.
- Matching cue: none
- Recorded by: M6-ART-EXP session, 2026-12-02

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `94d6c878-df8e-4282-9724-7d1a0b14d8f1`; 2026-12-01T23:59:53.497134+00:00; charged 2 generations (quoted 2). Note: M6-ART-EXP sub-batch B: sound effects
  - `prompt`: "steady space station docking bay ambience, low ventilation hum, distant machinery and faint metal creaks, even and constant with no sudden events"
  - `seconds`: 3.2
  - `name`: "BELTBORN loop.dock"
  - result: id `f68ee827-e2ac-4cac-a2e9-045421a7dece`, status completed, 3158 ms

Generations used for this asset: 2 (sum of the per-call charges; a failed request was not charged).

## Selection

A steady low bed (69% of the energy under 200 Hz), level within about 3 dB over the take, no events; looped cleanly (seam correlation 0.9998). No docked-ambience loop cue exists, so not wired.

## Cleaning

- Recipe (`audio/pixellab/clean-recipes.json`): start 0.3, length 2.4, crossfade 0.3; the standard effect chain of `tools/audio/clean.ts` (trim, fades, 10 ms silent lead-in, 30 Hz high-pass, mono, peak to -1.5 dBFS, MP3 96 kbps; loop made periodic with an equal-power crossfade).
- Measured (clean index): 2.901 s, 35735 bytes, peak -1.93 dBFS, RMS -14.07 dBFS, -16.02 LUFS, true peak -1.93 dBTP, loop 0.25–2.65 s, seam correlation 0.9998; sha256 `d4702fdfff4041b43e93415ec325c39e76f5a5c0288d1e33f9da55ae55a31449`.

## Review

- Listening proxy only: durations, levels, envelope and the spectrogram `audio/review/loop.dock.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- Nonverbal prompt, no artist or real-person names.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: PixelLab's terms as read second-hand for this batch (`art/provenance/pixellab-m6-art-exp.md`): you own the copyright to your creations and may use them commercially; no training on outputs; no clause names audio. A first-hand snapshot is still owed.
