# creature.lurker.unfurl

Provenance record for a PixelLab-assisted candidate animation (masterplan §09.1). Written from the request sidecar `art/pixellab/raw/creature.lurker.anim/unfurl/request.json`; anything not recorded there is marked so.

- Asset: `creature.lurker.unfurl` (creature clip: 9 frames of 80×80, top-down facing north, transparent background, pivot at the centre like the base sprite)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/objects/import` then `POST https://api.pixellab.ai/v2/objects/{object_id}/animations`, mode `pixminimax`)
- Batch: M6-FAUNA-MIMIC, manifest `art/pixellab/manifest-m6-fauna-mimic.json` (written and committed before the first call; owner approval 2026-12-02, cap 150 generations)
- Source: import of art/pixellab/dormant/lurker-dormant-80.png (our rock) as the start frame; end_frame = the chosen art/pixellab/clean/creature.lurker.png; imported as PixelLab object `dbfba876-c60e-419e-a1fe-56ff71489bdc` (import is free)
- Generated: 2026-12-02T00:51:47.098388+00:00 (sidecar `date`); jobs `44fa1a19-344d-4fb2-9b0c-135dc44b11f4`
- Request: `mode` pixminimax, `frame_count` 8, `keep_first_frame` true, `end_frame` the chosen awakened sprite (interpolation), `animation_description` "top-down view, a rock-like iron asteroid wakes up: its crust cracks along the glowing seams, the plates part and fleshy tendrils uncurl outward from inside until it becomes the creature of the end frame; stays centred, facing up"
- Charge: 1 generation (job usage); balance 4999.1 → 4998.1
- Raw results (unmodified): `art/pixellab/raw/creature.lurker.anim/unfurl/0.png` … `8.png`, sidecar `request.json`, the object record `object.raw.json`
- Cleaned: `art/pixellab/anim/creature.lurker.unfurl.png`, a strip of frames 0-8 left to right → compiled by `npm run art:compile` into the sprite atlas as `creature.lurker.unfurl-0` … `-8` (registry `sprites["creature.lurker"].clips.unfurl`)
- Recorded by: M6-FAUNA-MIMIC session, 2026-12-02

The manifest planned `target_palette` on the animation calls; the API refused it for pixminimax with 422 before anything was charged (palette is a pro-mode option), so the calls went without it (first refused attempt in the ledger at 0).

## Selection

Interpolation clip (start: our dormant rock imported as the object; `end_frame`: the chosen awakened sprite). Frame 0 is the rock exactly; the last frames match the awakened sprite. Played once when the creature wakes, while the simulation holds it still.

## Cleaning

The interpolated frames brought colours off the game palette (the two ends are on it): 915 pixels in all (per frame [0, 0, 0, 0, 260, 621, 16, 9, 9]) were set to the nearest colour (RGB distance) used by the clip's own start or end sprite, so no new colour enters. Everything else is the raw frame pixel for pixel; the colour under transparent pixels set to 0.

## Review

- Looked at 2× to 6× on navy (`docs/testing/evidence/m6-fauna-mimic/contact-sheet.png`) and in the running game. Style gate (palette, hard alpha, size): passes `npm run art:compile`.
- Not a substitute for the owner's review; candidate until approved in `docs/production/ART_REVIEW.md`.
- Terms: see `art/provenance/pixellab-m6-fauna-mimic.md` (terms read second-hand in M6-ART-EXP; a first-hand snapshot is still owed).
