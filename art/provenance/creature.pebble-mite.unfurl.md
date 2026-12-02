# creature.pebble-mite.unfurl

Provenance record for a PixelLab-assisted candidate animation (masterplan §09.1). Written from the request sidecar `art/pixellab/raw/creature.pebble-mite.anim/unfurl/request.json`; anything not recorded there is marked so.

- Asset: `creature.pebble-mite.unfurl` (creature clip: 9 frames of 32×32, top-down facing north, transparent background, pivot at the centre like the base sprite)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/objects/import` then `POST https://api.pixellab.ai/v2/objects/{object_id}/animations`, mode `pixminimax`)
- Batch: M6-FAUNA-MIMIC, manifest `art/pixellab/manifest-m6-fauna-mimic.json` (written and committed before the first call; owner approval 2026-12-02, cap 150 generations)
- Source: import of art/pixellab/dormant/mite-dormant-32.png (our pebble) as the start frame; end_frame = the chosen art/pixellab/clean/creature.pebble-mite.png; imported as PixelLab object `04e73795-c3de-4496-ae3b-daaea3c736f4` (import is free)
- Generated: 2026-12-02T00:53:36.732821+00:00 (sidecar `date`); jobs `e8a932c2-218c-49e9-8b8c-871fc3a3ab2d`
- Request: `mode` pixminimax, `frame_count` 8, `keep_first_frame` true, `end_frame` the chosen awakened sprite (interpolation), `animation_description` "top-down view, a small pebble splits open: its two stone halves swing apart like wing cases and a tiny creature unfolds its legs, becoming the creature of the end frame; stays centred, facing up"
- Charge: 1 generation (job usage); balance 4997.1 → 4997.1
- Raw results (unmodified): `art/pixellab/raw/creature.pebble-mite.anim/unfurl/0.png` … `8.png`, sidecar `request.json`, the object record `object.raw.json`
- Cleaned: `art/pixellab/anim/creature.pebble-mite.unfurl.png`, a strip of frames 0-8 left to right → compiled by `npm run art:compile` into the sprite atlas as `creature.pebble-mite.unfurl-0` … `-8` (registry `sprites["creature.pebble-mite"].clips.unfurl`)
- Recorded by: M6-FAUNA-MIMIC session, 2026-12-02

The manifest planned `target_palette` on the animation calls; the API refused it for pixminimax with 422 before anything was charged (palette is a pro-mode option), so the calls went without it (first refused attempt in the ledger at 0).

## Selection

Interpolation clip (start: our dormant rock imported as the object; `end_frame`: the chosen awakened sprite). Frame 0 is the rock exactly; the last frames match the awakened sprite. Played once when the creature wakes, while the simulation holds it still.

## Cleaning

The interpolated frames brought colours off the game palette (the two ends are on it): 13 pixels in all (per frame [0, 0, 0, 4, 3, 4, 1, 0, 1]) were set to the nearest colour (RGB distance) used by the clip's own start or end sprite, so no new colour enters. Everything else is the raw frame pixel for pixel; the colour under transparent pixels set to 0.

## Review

- Looked at 2× to 6× on navy (`docs/testing/evidence/m6-fauna-mimic/contact-sheet.png`) and in the running game. Style gate (palette, hard alpha, size): passes `npm run art:compile`.
- Not a substitute for the owner's review; candidate until approved in `docs/production/ART_REVIEW.md`.
- Terms: see `art/provenance/pixellab-m6-fauna-mimic.md` (terms read second-hand in M6-ART-EXP; a first-hand snapshot is still owed).
