# creature.armored-crawler

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 creature template). Generated from the request sidecars in `art/pixellab/raw/creature.armored-crawler/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `creature.armored-crawler` (creature-fauna, 64×64, top-down facing north, transparent background, pivot at the centre)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Use: Nacre fauna (masterplan v1.0 §9 encounter families: shardling, spore ray, armored crawler; heat attraction, projectiles, protective shells)
- Generated: 2026-11-28T23:13:55.285241+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T23:12:46.601414+00:00
- Raw results (unmodified): `art/pixellab/raw/creature.armored-crawler/1.png`, `art/pixellab/raw/creature.armored-crawler/2.png`, `art/pixellab/raw/creature.armored-crawler/3.png`, `art/pixellab/raw/creature.armored-crawler/4.png`, `art/pixellab/raw/creature.armored-crawler/5.png`, `art/pixellab/raw/creature.armored-crawler/6.png`, `art/pixellab/raw/creature.armored-crawler/7.png`, `art/pixellab/raw/creature.armored-crawler/8.png`, `art/pixellab/raw/creature.armored-crawler/9.png`, `art/pixellab/raw/creature.armored-crawler/10.png`, `art/pixellab/raw/creature.armored-crawler/11.png`, `art/pixellab/raw/creature.armored-crawler/12.png`, `art/pixellab/raw/creature.armored-crawler/13.png`, `art/pixellab/raw/creature.armored-crawler/14.png`, `art/pixellab/raw/creature.armored-crawler/15.png`, `art/pixellab/raw/creature.armored-crawler/16.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/creature.armored-crawler/4.png`
- Cleaned: `art/pixellab/clean/creature.armored-crawler.png` → compiled by `npm run art:compile` into the sprite atlas (`public/assets/sprites.png`, frame `creature.armored-crawler`, registry `sprites["creature.armored-crawler"]` with `source: "pixellab"`; generated output, not committed). A recipe or procedural placeholder with the same id is replaced, its anchors and collision radius kept
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Request (from the sidecars)

Call (1.png … 16.png, 16 candidates): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `d88f2b69-9ed6-42f8-a6db-9faa50081215`; sidecar note: "M5-ART-04 sub-batch I3: armored-crawler, 64x64".

- `image_size`: {"width": 64, "height": 64}
- `no_background`: true
- `target_palette`: 24 colours of `art/style/palette.json` (ramps space-navy, meridian-pale, ool-mist, organic-green, steel), name "BELTBORN Nacre (game palette ramps)", `max_colors` 20
- `style_image`: `art/pixellab/clean/creature.comet-maw.png` (project art, candidate, 160×160), usage "art style only: outline, flat cel shading and detail level of this game's creature sprites; not the subject, not its colours"
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `description` (the prompt):

  > Original top-down deep-space creature sprite, facing north, ...<739 chars>

- Response: usage 10.0 generations for the call; seed 1304976074; generation id `3a559533-d03f-433e-b0d4-cd3df9a54d79`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0818 (as reported; billed in subscription generations); colours 22831 → 24 after PixelLab's quantization; account balance 6581.7 → 6571.7 around the call.

Generations used for this asset: 10 (the call's `usage`).

## Selection

Candidate 4 of 16. All read as a shelled crawler from above with the head and mandibles north. 4's lilac segmented plates with darker seams are the least glaring: most candidates have near-white shells, brighter than masterplan §07.3 reserves for the player's ship, pickups and signals. Still a bright sprite on the navy; a point for the owner's look.

## Cleaning

- None to the visible pixels: the cleaned file is the raw candidate pixel for pixel (every opaque pixel identical); only the invisible colour under fully transparent pixels was set to 0. 64×64, hard alpha only (0 or 255), 13 colours, every one from `art/style/palette.json` (the request's target palette); pivot at the centre (32, 32); body bounding box x 2-61, y 1-62.

## Review

- Looked at 1× to 6× nearest-neighbour on the game's navy, and drawn from the built game's compiled atlas and registry at the game's scale for 844×390 @2× against backgrounds (evidence in `docs/testing/evidence/m5-art-04/`): no text, logo or recognizable franchise creature noticed. Not a live encounter (the chapter 6 fights are not in this branch). Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document has none. That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
