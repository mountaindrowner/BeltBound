# creature.pebble-mite.idle

Provenance record for a PixelLab-assisted candidate animation (masterplan §09.1). Written from the request sidecar `art/pixellab/raw/creature.pebble-mite.anim/idle/request.json`; anything not recorded there is marked so.

- Asset: `creature.pebble-mite.idle` (creature clip: 9 frames of 32×32, top-down facing north, transparent background, pivot at the centre like the base sprite)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/objects/import` then `POST https://api.pixellab.ai/v2/objects/{object_id}/animations`, mode `pixminimax`)
- Batch: M6-FAUNA-MIMIC, manifest `art/pixellab/manifest-m6-fauna-mimic.json` (written and committed before the first call; owner approval 2026-12-02, cap 150 generations)
- Source: import of the chosen art/pixellab/clean/creature.pebble-mite.png; imported as PixelLab object `c5aec9ca-e705-4f35-81cf-a8a3df125e7b` (import is free)
- Generated: 2026-12-02T00:54:02.899113+00:00 (sidecar `date`); jobs `e3119b4d-b533-4bc2-8059-4b1e7c312d0b`
- Request: `mode` pixminimax, `frame_count` 8, `keep_first_frame` true, `animation_description` "top-down view, a tiny mite scuttles in place: its six legs skitter quickly, its stone wing cases flutter open and shut; stays centred and facing up, seamless loop"
- Charge: 1 generation (job usage); balance 4997.1 → 4995.1
- Raw results (unmodified): `art/pixellab/raw/creature.pebble-mite.anim/idle/0.png` … `8.png`, sidecar `request.json`, the object record `object.raw.json`
- Cleaned: `art/pixellab/anim/creature.pebble-mite.idle.png`, a strip of frames 0-8 left to right → compiled by `npm run art:compile` into the sprite atlas as `creature.pebble-mite.idle-0` … `-8` (registry `sprites["creature.pebble-mite"].clips.idle`)
- Recorded by: M6-FAUNA-MIMIC session, 2026-12-02

The manifest planned `target_palette` on the animation calls; the API refused it for pixminimax with 422 before anything was charged (palette is a pro-mode option), so the calls went without it (first refused attempt in the ledger at 0).

## Selection

Loop played while it rests, closes or goes home.

## Cleaning

None to visible pixels; only the colour under transparent pixels set to 0. Every frame uses only game palette colours.

## Review

- Looked at 2× to 6× on navy (`docs/testing/evidence/m6-fauna-mimic/contact-sheet.png`) and in the running game. Style gate (palette, hard alpha, size): passes `npm run art:compile`.
- Not a substitute for the owner's review; candidate until approved in `docs/production/ART_REVIEW.md`.
- Terms: see `art/provenance/pixellab-m6-fauna-mimic.md` (terms read second-hand in M6-ART-EXP; a first-hand snapshot is still owed).
