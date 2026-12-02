# fauna.tendril-hiss

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecar in `audio/pixellab/raw/fauna.tendril-hiss/`, the cleaning recipe and the measured clean index.

- Asset: `fauna.tendril-hiss` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M6-FAUNA-MIMIC, manifest `art/pixellab/manifest-m6-fauna-mimic.json` (written and committed before the first call; owner approval 2026-12-02, cap 150 generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/fauna.tendril-hiss/1.wav` with its sidecar `1.json`
- Chosen: `audio/pixellab/raw/fauna.tendril-hiss/1.wav`
- Cleaned: `audio/pixellab/clean/fauna.tendril-hiss.mp3` (recipe in `audio/pixellab/clean-recipes.json`, indexed in `audio/pixellab/clean/index.json`), the sample of cue `fauna.tendril-hiss` in `content/audio.json` (a synthesised fallback beside it)
- Recorded by: M6-FAUNA-MIMIC session, 2026-12-02

## Request (from the sidecar)

- /v2/sound-effects; sound effect id `d44fed38-0467-477d-bf39-8a072eab8d91`, background job `4a634330-759b-4d88-a0ff-5af3ea4451e9`; 2026-12-02T01:02:18.657755+00:00; charged 1 generation(s) (quoted_generations); result 1393 ms
  - `prompt`: "a creature's fleshy tendrils lashing out with a breathy hiss and a soft wet slap, a quick menacing lunge, no voice"
  - `seconds`: 1.4

The clip was fetched after the call by its id (GET, free): the first client read the id from the wrong field of the response and saved nothing at first.

## Cleaning

tools/audio/clean.ts effects recipe: trimmed, faded, 10 ms lead-in, 30 Hz high-pass, peak-normalised to -1.5 dBFS, mono MP3 96 kbps. Measured in the clean index (loudness and peak).

## Review

- **Nobody has listened to it**, the author included (no audio output here). Wired because the game had no cue for this event; the owner decides by ear.
- Terms: see `art/provenance/pixellab-m6-fauna-mimic.md` (terms read second-hand in M6-ART-EXP; a first-hand snapshot is still owed).
