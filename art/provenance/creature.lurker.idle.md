# creature.lurker.idle

Provenance record for a PixelLab-assisted candidate animation (masterplan §09.1). Written from the request sidecar `art/pixellab/raw/creature.lurker.anim/idle/request.json`; anything not recorded there is marked so.

- Asset: `creature.lurker.idle` (creature clip: 9 frames of 80×80, top-down facing north, transparent background, pivot at the centre like the base sprite)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/objects/import` then `POST https://api.pixellab.ai/v2/objects/{object_id}/animations`, mode `pixminimax`)
- Batch: M6-FAUNA-MIMIC, manifest `art/pixellab/manifest-m6-fauna-mimic.json` (written and committed before the first call; owner approval 2026-12-02, cap 150 generations)
- Source: import of the chosen art/pixellab/clean/creature.lurker.png; imported as PixelLab object `ab840e2a-379a-480d-a8d2-608dc0f5985c` (import is free)
- Generated: 2026-12-02T00:51:10.560230+00:00 (sidecar `date`); jobs `0e3bedc1-feef-4de8-b675-2e555e47c7d5`
- Request: `mode` pixminimax, `frame_count` 8, `keep_first_frame` true, `animation_description` "top-down view, a crusted rock creature breathing in place in zero gravity: its tendrils sway slowly and curl, the cracked plates of its crust lift and settle very slightly, its mouth opens a little; stays centred and facing up, seamless loop"
- Charge: 1 generation (job usage); balance 5000.1 → 5000.1
- Raw results (unmodified): `art/pixellab/raw/creature.lurker.anim/idle/0.png` … `8.png`, sidecar `request.json`, the object record `object.raw.json`
- Cleaned: `art/pixellab/anim/creature.lurker.idle.png`, a strip of frames 0-8 left to right → compiled by `npm run art:compile` into the sprite atlas as `creature.lurker.idle-0` … `-8` (registry `sprites["creature.lurker"].clips.idle`)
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
