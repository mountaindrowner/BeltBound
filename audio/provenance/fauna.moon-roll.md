# fauna.moon-roll

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecar in `audio/pixellab/raw/fauna.moon-roll/`, the cleaning recipe and the measured clean index.

- Asset: `fauna.moon-roll` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M6-FAUNA-MIMIC, manifest `art/pixellab/manifest-m6-fauna-mimic.json` (written and committed before the first call; owner approval 2026-12-02, cap 150 generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/fauna.moon-roll/1.wav` with its sidecar `1.json`
- Chosen: `audio/pixellab/raw/fauna.moon-roll/1.wav`
- Cleaned: `audio/pixellab/clean/fauna.moon-roll.mp3` (recipe in `audio/pixellab/clean-recipes.json`, indexed in `audio/pixellab/clean/index.json`), the sample of cue `fauna.moon-roll` in `content/audio.json` (a synthesised fallback beside it)
- Recorded by: M6-FAUNA-MIMIC session, 2026-12-02

## Request (from the sidecar)

- /v2/sound-effects; sound effect id `8f070c39-ded8-4685-a277-228b6622a35e`, background job `0ead48bf-6d8d-4efb-bfcc-22e186ee43e2`; 2026-12-02T01:06:28.833176+00:00; charged 2 generation(s) (quoted_generations); result 2786 ms
  - `prompt`: "an enormous boulder slowly rolling over in a cavern: a deep low grinding rumble, rock scraping, then a long deep organic groan like a huge animal waking, no voice, no music"
  - `seconds`: 2.8

The clip was fetched after the call by its id (GET, free): the first client read the id from the wrong field of the response and saved nothing at first.

## Cleaning

tools/audio/clean.ts effects recipe: trimmed, faded, 10 ms lead-in, 30 Hz high-pass, peak-normalised to -1.5 dBFS, mono MP3 96 kbps. Measured in the clean index (loudness and peak). The take is 2.79 s; it is cut at 1.95 s with a 0.45 s fade (the game keeps every cue to 2 s or less: tests/unit/audio-samples.test.ts), keeping the roll and the start of the groan.

## Review

- **Nobody has listened to it**, the author included (no audio output here). Wired because the game had no cue for this event; the owner decides by ear.
- Terms: see `art/provenance/pixellab-m6-fauna-mimic.md` (terms read second-hand in M6-ART-EXP; a first-hand snapshot is still owed).
