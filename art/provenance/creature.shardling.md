# creature.shardling

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 creature template). Generated from the request sidecars in `art/pixellab/raw/creature.shardling/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `creature.shardling` (creature-fauna, 40×40, top-down facing north, transparent background, pivot at the centre)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Use: Nacre fauna (masterplan v1.0 §9 encounter families: shardling, spore ray, armored crawler; heat attraction, projectiles, protective shells)
- Generated: 2026-11-28T23:10:54.365705+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T23:08:57.167528+00:00
- Raw results (unmodified): `art/pixellab/raw/creature.shardling/1.png`, `art/pixellab/raw/creature.shardling/2.png`, `art/pixellab/raw/creature.shardling/3.png`, `art/pixellab/raw/creature.shardling/4.png`, `art/pixellab/raw/creature.shardling/5.png`, `art/pixellab/raw/creature.shardling/6.png`, `art/pixellab/raw/creature.shardling/7.png`, `art/pixellab/raw/creature.shardling/8.png`, `art/pixellab/raw/creature.shardling/9.png`, `art/pixellab/raw/creature.shardling/10.png`, `art/pixellab/raw/creature.shardling/11.png`, `art/pixellab/raw/creature.shardling/12.png`, `art/pixellab/raw/creature.shardling/13.png`, `art/pixellab/raw/creature.shardling/14.png`, `art/pixellab/raw/creature.shardling/15.png`, `art/pixellab/raw/creature.shardling/16.png`, `art/pixellab/raw/creature.shardling/17.png`, `art/pixellab/raw/creature.shardling/18.png`, `art/pixellab/raw/creature.shardling/19.png`, `art/pixellab/raw/creature.shardling/20.png`, `art/pixellab/raw/creature.shardling/21.png`, `art/pixellab/raw/creature.shardling/22.png`, `art/pixellab/raw/creature.shardling/23.png`, `art/pixellab/raw/creature.shardling/24.png`, `art/pixellab/raw/creature.shardling/25.png`, `art/pixellab/raw/creature.shardling/26.png`, `art/pixellab/raw/creature.shardling/27.png`, `art/pixellab/raw/creature.shardling/28.png`, `art/pixellab/raw/creature.shardling/29.png`, `art/pixellab/raw/creature.shardling/30.png`, `art/pixellab/raw/creature.shardling/31.png`, `art/pixellab/raw/creature.shardling/32.png`, `art/pixellab/raw/creature.shardling/33.png`, `art/pixellab/raw/creature.shardling/34.png`, `art/pixellab/raw/creature.shardling/35.png`, `art/pixellab/raw/creature.shardling/36.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/creature.shardling/4.png`
- Cleaned: `art/pixellab/clean/creature.shardling.png` → compiled by `npm run art:compile` into the sprite atlas (`public/assets/sprites.png`, frame `creature.shardling`, registry `sprites["creature.shardling"]` with `source: "pixellab"`; generated output, not committed). A recipe or procedural placeholder with the same id is replaced, its anchors and collision radius kept
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Request (from the sidecars)

Call (1.png … 36.png, 36 candidates): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `af8d092a-e929-4570-ac3a-03fbd56620ad`; sidecar note: "M5-ART-04 sub-batch I2: shardling, 40x40".

- `image_size`: {"width": 40, "height": 40}
- `no_background`: true
- `target_palette`: 18 colours of `art/style/palette.json` (ramps space-navy, quor-violet, tessel-trace, eidu-ribbon), name "BELTBORN Nacre (game palette ramps)", `max_colors` 16
- `style_image`: `art/pixellab/clean/creature.comet-maw.png` (project art, candidate, 160×160), usage "art style only: outline, flat cel shading and detail level of this game's creature sprites; not the subject, not its colours"
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `description` (the prompt):

  > Original top-down deep-space creature sprite, facing north, ...<642 chars>

- Response: usage 15.0 generations for the call; seed 2050128808; generation id `766d27c9-d616-4a59-bce4-055b27ca5269`; billing_usage `{"usd":0.0,"type":"generations","generations":15}`; usage_cost_usd 0.1176 (as reported; billed in subscription generations); colours 11381 → 18 after PixelLab's quantization; account balance 6606.7 → 6591.7 around the call.

Generations used for this asset: 15 (the call's `usage`).

## Selection

Candidate 4 of 36 (a 40 px call returns 36). All read top-down facing north: a violet shard cluster with an emerald eye and four teal legs. 4 has the clearest arrowhead of separate shards with the eye forward, symmetric legs and the body centred on the pivot (bounding box x 9-30, y 6-33); many others are a single diamond-shaped shard.

## Cleaning

- None to the visible pixels: the cleaned file is the raw candidate pixel for pixel (every opaque pixel identical); only the invisible colour under fully transparent pixels was set to 0. 40×40, hard alpha only (0 or 255), 12 colours, every one from `art/style/palette.json` (the request's target palette); pivot at the centre (20, 20); body bounding box x 9-30, y 6-33.

## Review

- Looked at 1× to 6× nearest-neighbour on the game's navy, and drawn from the built game's compiled atlas and registry at the game's scale for 844×390 @2× against backgrounds (evidence in `docs/testing/evidence/m5-art-04/`): no text, logo or recognizable franchise creature noticed. Not a live encounter (the chapter 6 fights are not in this branch). Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document has none. That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
