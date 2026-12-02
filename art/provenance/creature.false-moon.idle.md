# creature.false-moon.idle

Provenance record for a PixelLab-assisted candidate animation (masterplan §09.1). Written from the request sidecar `art/pixellab/raw/creature.false-moon.anim/idle/request.json`; anything not recorded there is marked so.

- Asset: `creature.false-moon.idle` (creature clip: 9 frames of 128×128, top-down facing north, transparent background, pivot at the centre like the base sprite)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/objects/import` then `POST https://api.pixellab.ai/v2/objects/{object_id}/animations`, mode `pixminimax`)
- Batch: M6-FAUNA-MIMIC, manifest `art/pixellab/manifest-m6-fauna-mimic.json` (written and committed before the first call; owner approval 2026-12-02, cap 150 generations)
- Source: import of the chosen art/pixellab/clean/creature.false-moon.png; imported as PixelLab object `a4622335-c0ab-403e-8792-d04f3040327f` (import is free)
- Generated: 2026-12-02T00:55:45.890910+00:00 (sidecar `date`); jobs `ef6d99b7-bb8c-4b88-afcc-7945a8ee063b`
- Request: `mode` pixminimax, `frame_count` 8, `keep_first_frame` true, `animation_description` "top-down view, a huge moon-shelled creature drifting calmly: the tentacles round its rim ripple in a slow wave, its belly ridges swell and settle, its wide mouth opens and closes slowly; stays centred and facing up, seamless loop"
- Charge: 1 generation (job usage); balance 4994.1 → 4994.1
- Raw results (unmodified): `art/pixellab/raw/creature.false-moon.anim/idle/0.png` … `8.png`, sidecar `request.json`, the object record `object.raw.json`
- Cleaned: `art/pixellab/anim/creature.false-moon.idle.png`, a strip of frames 0-8 left to right → compiled by `npm run art:compile` into the sprite atlas as `creature.false-moon.idle-0` … `-8` (registry `sprites["creature.false-moon"].clips.idle`)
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
