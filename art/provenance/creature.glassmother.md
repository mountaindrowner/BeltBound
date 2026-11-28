# creature.glassmother

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 creature template). Generated from the request sidecars in `art/pixellab/raw/creature.glassmother/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `creature.glassmother` (creature-boss, 192×192, top-down facing north, transparent background, pivot at the centre)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Use: the Glassmother, chapter 6's mandatory creature boss with a nonlethal option (masterplan v1.0 §9 boss roster, §10 6.2), in its normal state
- Generated: 2026-11-28T21:38:26.272377+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T21:37:01.436994+00:00
- Raw results (unmodified): `art/pixellab/raw/creature.glassmother/1.png`, `art/pixellab/raw/creature.glassmother/2.png`, `art/pixellab/raw/creature.glassmother/3.png`, `art/pixellab/raw/creature.glassmother/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/creature.glassmother/2.png`
- Cleaned: `art/pixellab/clean/creature.glassmother.png` → compiled by `npm run art:compile` into the sprite atlas (`public/assets/sprites.png`, frame `creature.glassmother`, registry `sprites["creature.glassmother"]` with `source: "pixellab"`; generated output, not committed). A recipe or procedural placeholder with the same id is replaced, its anchors and collision radius kept
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `dad29e80-3159-4171-a2fb-21fa8a947923`; sidecar note: "M5-ART-04 pilot: Glassmother base, 4 candidates at 170x170".

- `image_size`: {"width": 170, "height": 170}
- `no_background`: true
- `target_palette`: 28 colours of `art/style/palette.json` (ramps space-navy, quor-violet, ool-mist, eidu-ribbon, tessel-trace, organic-green), name "BELTBORN Nacre (game palette ramps)", `max_colors` 24
- `style_image`: `art/pixellab/clean/creature.comet-maw.png` (project art, candidate, 160×160), usage "art style only: outline, flat cel shading and detail level of this game's creature sprites; not the subject, not its colours"
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `description` (the prompt):

  > Original top-down deep-space creature sprite, facing north, ...<933 chars>

- Response: usage 15.0 generations for the call; seed 1431442161; generation id `a10dbc5a-fece-48c9-b2e7-ad45868e922c`; billing_usage `{"usd":0.0,"type":"generations","generations":15}`; usage_cost_usd 0.1167 (as reported; billed in subscription generations); colours 30457 → 21 after PixelLab's quantization; account balance 6717.7 → 6702.7 around the call.

Generations used for this asset: 15 (the call's `usage`).

## Selection

Candidate 2 of 4. All four read top-down with the crown of spines to the north, a glowing emerald core and violet glass limbs, and use only palette colours (15-17 each). 2 has six separate armoured limbs, three a side, around the core, the crown and the trailing nest shards, so each limb reads on its own, which the hunt route (attack the armoured limbs, then the core) needs; 1 and 4 pack the limbs into a bulkier mass, and 3 has a serpent tail that breaks the radial layout.

## Cleaning

- Size: generated at 170×170 (the largest size that returns 4 candidates) and placed unscaled in the centre of a 192×192 transparent canvas, offset (11, 11): no pixel changed, no resampling. The sprite is the specified about-192 px with its pivot at the centre (96, 96); body bounding box x 24-167, y 24-167.
- Colours and alpha: as generated. Hard alpha only (0 or 255); 17 colours, every one from `art/style/palette.json` (the request's target palette). The RGB under fully transparent pixels (invisible; 19,252 raw pixels carried colour there) was set to 0.

## Review

- Looked at 1× to 6× nearest-neighbour on the game's navy, and drawn from the built game's compiled atlas and registry at the game's scale for 844×390 @2× against backgrounds (evidence in `docs/testing/evidence/m5-art-04/`): no text, logo or recognizable franchise creature noticed. Not a live encounter (the chapter 6 fights are not in this branch). Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document has none. That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
