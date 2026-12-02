# creature.shardling.attack

Provenance record for a PixelLab-assisted candidate animation (masterplan §09.1). Written from the request sidecars in `art/pixellab/raw/creature.shardling.anim/`; anything not recorded there is marked so.

- Asset: `creature.shardling.attack` (creature clip: 8 frames of 40×40, top-down facing north, transparent background, pivot at the centre like the base sprite)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/objects/import` then `POST https://api.pixellab.ai/v2/objects/{object_id}/animations`, mode `pixminimax`)
- Batch: M6-ART-EXP, manifest `art/pixellab/manifest-m6-art-exp.json` (written and committed before the first call; owner approval 2026-12-01, cap 80 generations, this experiment at most 30)
- Source: our own sprite `art/pixellab/clean/creature.shardling.png` (M5-ART-04 candidate), imported unchanged as PixelLab object `515d23d2-3aaf-45c4-9ede-0c10e17195e5` (free)
- Generated: 2026-12-01T23:39:59Z (sidecar `date`), animation group `11358ca3-47fc-451d-968e-fff0e2c6ba9d`, background job `429b7179-ddc0-4222-8c67-94a4cd888b82`
- Request: `mode` pixminimax, `frame_count` 8, `keep_first_frame` true, `animation_description` "top-down view, a small glass shard creature attacks forward: it draws its body back, flares its shards outward, then lunges a few pixels forward and snaps back to its resting pose, facing up"
- Charge: 1 generation (job usage `{"type": "generations", "generations": 1.0}`)
- Raw results (unmodified): `art/pixellab/raw/creature.shardling.anim/pmm-attack/0.png` … `8.png`, sidecar `request.json`. The v3 take (`v3-attack/`, 1 generation) is kept as evidence and not used.
- Cleaned: `art/pixellab/anim/creature.shardling.attack.png`, a strip of raw frames 1-8 (frame 0 is the reference; frame 8 is pixel-identical to it, so the clip ends on the resting pose) → compiled into the sprite atlas as `creature.shardling.attack-0` … `-7` (registry `sprites["creature.shardling"].clips.attack`)
- Recorded by: M6-ART-EXP session, 2026-12-01

## Selection

Pixminimax over v3: all frames in the source's 12 palette colours, hard alpha, same canvas; it rises two pixels (draws back), flares its shards to a wide arrowhead (frames 4-5, held), and settles back. The v3 take scattered loose single-pixel sparkles round the body and 4-13 off-palette colours per frame.

## Cleaning

None to visible pixels; only the invisible colour under fully transparent pixels set to 0.

## Review

- Looked at 5× on navy and in the running game (`docs/testing/evidence/m6-art-exp/`). Style gate: passes (palette, hard alpha, size). It reads as a flare more than a forward lunge; the game plays it in a loop while the shardling is in attack mode.
- Candidate until the owner approves it in `docs/production/ART_REVIEW.md`. Terms: see `art/provenance/pixellab-m6-art-exp.md`.
