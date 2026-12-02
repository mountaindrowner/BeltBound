# creature.false-moon.unfurl

Provenance record for a PixelLab-assisted candidate animation (masterplan §09.1). Written from the request sidecar `art/pixellab/raw/creature.false-moon.anim/unfurl/request.json`; anything not recorded there is marked so.

- Asset: `creature.false-moon.unfurl` (creature clip: 9 frames of 128×128, top-down facing north, transparent background, pivot at the centre like the base sprite)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/objects/import` then `POST https://api.pixellab.ai/v2/objects/{object_id}/animations`, mode `pixminimax`)
- Batch: M6-FAUNA-MIMIC, manifest `art/pixellab/manifest-m6-fauna-mimic.json` (written and committed before the first call; owner approval 2026-12-02, cap 150 generations)
- Source: import of art/pixellab/dormant/moon-dormant-128.png (our moonlet) as the start frame; end_frame = the chosen art/pixellab/clean/creature.false-moon.png; imported as PixelLab object `d9a12247-cad8-4413-9b6d-b5e4ddcfc530` (import is free)
- Generated: 2026-12-02T00:54:35.173564+00:00 (sidecar `date`); jobs `97786272-534b-41f8-96c6-9f016838189f`
- Request: `mode` pixminimax, `frame_count` 8, `keep_first_frame` true, `end_frame` the chosen awakened sprite (interpolation), `animation_description` "top-down view, a small cratered moon slowly rolls over: the rock turns and its rim lifts to reveal a living underside with tentacles round the edge, becoming the creature of the end frame; stays centred, facing up"
- Charge: 1 generation (job usage); balance 4995.1 → 4994.1
- Raw results (unmodified): `art/pixellab/raw/creature.false-moon.anim/unfurl/0.png` … `8.png`, sidecar `request.json`, the object record `object.raw.json`
- Cleaned: `art/pixellab/anim/creature.false-moon.unfurl.png`, a strip of frames 0-8 left to right → compiled by `npm run art:compile` into the sprite atlas as `creature.false-moon.unfurl-0` … `-8` (registry `sprites["creature.false-moon"].clips.unfurl`)
- Recorded by: M6-FAUNA-MIMIC session, 2026-12-02

The manifest planned `target_palette` on the animation calls; the API refused it for pixminimax with 422 before anything was charged (palette is a pro-mode option), so the calls went without it (first refused attempt in the ledger at 0).

## Selection

Interpolation clip (start: our dormant rock imported as the object; `end_frame`: the chosen awakened sprite). Frame 0 is the rock exactly; the last frames match the awakened sprite. Played once when the creature wakes, while the simulation holds it still.

## Cleaning

None to visible pixels; only the colour under transparent pixels set to 0. Every frame uses only game palette colours.

## Review

- Looked at 2× to 6× on navy (`docs/testing/evidence/m6-fauna-mimic/contact-sheet.png`) and in the running game. Style gate (palette, hard alpha, size): passes `npm run art:compile`.
- Not a substitute for the owner's review; candidate until approved in `docs/production/ART_REVIEW.md`.
- Terms: see `art/provenance/pixellab-m6-fauna-mimic.md` (terms read second-hand in M6-ART-EXP; a first-hand snapshot is still owed).
