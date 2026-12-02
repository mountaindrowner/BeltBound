# creature.shardling.idle

Provenance record for a PixelLab-assisted candidate animation (masterplan §09.1). Written from the request sidecars in `art/pixellab/raw/creature.shardling.anim/`; anything not recorded there is marked so.

- Asset: `creature.shardling.idle` (creature clip: 9 frames of 40×40, top-down facing north, transparent background, pivot at the centre like the base sprite)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/objects/import` then `POST https://api.pixellab.ai/v2/objects/{object_id}/animations`, mode `pixminimax`)
- Batch: M6-ART-EXP, manifest `art/pixellab/manifest-m6-art-exp.json` (written and committed before the first call; owner approval 2026-12-01, cap 80 generations, this experiment at most 30)
- Source: our own sprite `art/pixellab/clean/creature.shardling.png` (M5-ART-04 candidate), imported unchanged as PixelLab object `515d23d2-3aaf-45c4-9ede-0c10e17195e5` (import is free; receipt usage null)
- Generated: 2026-12-01T23:39:11Z (sidecar `date`), animation group `3b49904f-ef18-4082-9db8-7aa8788f9f6e`, background job `5b9e5242-208a-4429-95e3-214bd02cc759`
- Request: `mode` pixminimax, `frame_count` 8, `keep_first_frame` true (frame 0 is the reference sprite), `animation_description` "top-down view, a small glass shard creature swimming in place in zero gravity: its four thin legs paddle gently and its body bobs very slightly, the shards shimmer; stays centred and facing up, seamless loop"
- Charge: 1 generation (job usage `{"type": "generations", "generations": 1.0}`)
- Raw results (unmodified): `art/pixellab/raw/creature.shardling.anim/pmm-idle/0.png` … `8.png`, sidecar `request.json`. The v3 take of the same prompt (`v3-idle/`, 1 generation) is kept as evidence and not used.
- Cleaned: `art/pixellab/anim/creature.shardling.idle.png`, a strip of raw frames 0-8 left to right → compiled by `npm run art:compile` into the sprite atlas as `creature.shardling.idle-0` … `-8` (registry `sprites["creature.shardling"].clips.idle`)
- Recorded by: M6-ART-EXP session, 2026-12-01

## Selection

Pixminimax over v3: every pixminimax frame uses only the source sprite's own 12 palette colours (11-12 per frame, none off-palette), hard alpha, the same 40×40 canvas and the emerald eye kept; legs paddle and the body bobs one pixel. The v3 take brought 6-13 off-palette colours per frame (7-17 pixels) and lost the eye's glow after the first frame.

## Cleaning

None to visible pixels; only the invisible colour under fully transparent pixels set to 0. Frame-to-frame changes 9-252 pixels; frame 8 to frame 0 changes 85, so the loop has no visible seam.

## Review

- Looked at 5× on navy (`docs/testing/evidence/m6-art-exp/creature-frames.png`) and in the running game (`docs/testing/evidence/m6-art-exp/`). Style gate (`.claude/rules/art.md`): palette colours only, hard alpha, true resolution, facing north: passes (checked by `npm run art:compile`'s atlas gates).
- No text, logo or franchise creature. Not a substitute for the owner's review; candidate until approved in `docs/production/ART_REVIEW.md`.
- Terms: see `art/provenance/pixellab-m6-art-exp.md` (terms read second-hand; first-hand snapshot owed).
