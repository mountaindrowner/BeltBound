# creature.glassmother.damaged

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 creature template). Generated from the request sidecars in `art/pixellab/raw/creature.glassmother.damaged/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `creature.glassmother.damaged` (creature-boss-state, 192×192, top-down facing north, transparent background, pivot at the centre)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Use: the hunt route after its limbs break: limbs broken, core exposed
- Generated: 2026-11-28T23:06:09.018178+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T23:05:09.131651+00:00
- Raw results (unmodified): `art/pixellab/raw/creature.glassmother.damaged/1.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/creature.glassmother.damaged/1.png`
- Cleaned: `art/pixellab/clean/creature.glassmother.damaged.png` → compiled by `npm run art:compile` into the sprite atlas (`public/assets/sprites.png`, frame `creature.glassmother.damaged`, registry `sprites["creature.glassmother.damaged"]` with `source: "pixellab"`; generated output, not committed). A recipe or procedural placeholder with the same id is replaced, its anchors and collision radius kept
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Request (from the sidecars)

Call (1.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `98cab4b5-cf06-40b0-b02b-2f5d5e627085`; sidecar note: "M5-ART-04 sub-batch I1: Glassmother damaged state, edit of the cleaned 192x192 base".

- `method`: "edit_with_text"
- `edit_images`: 1 × `art/pixellab/clean/creature.glassmother.png` (192×192)
- `image_size`: {"width": 192, "height": 192}
- `no_background`: true
- `description` (the prompt):

  > Break the creature's armour: two of its glass limbs snapped off short with jagged broken ends, cracks across the other limbs, missing glass plates, and the emerald core exposed and flickering where the glass shell around it has broken open; keep the pose, colours, outline, size and position the same.

- Response: usage 10.0 generations for the call; seed 164368393; generation id `4937357f-dd30-4db1-85d3-82495732c1a0`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 6100 → 98 after PixelLab's quantization; account balance 6626.7 → 6616.7 around the call. The response carried the results twice (images and quantized_images, byte-identical); stored once.

Generations used for this asset: 10 (the call's `usage`).

## Selection

Only result. Cracks across the limbs, the middle-left limb snapped short with its tip floating off, the upper-right limb broken with debris, and the core cracked open with a brighter glow; silhouette, pose and bounding box are the base's (2 px narrower on the right).

## Cleaning

- Colours: this edit request takes no palette, and the raw has 98 colours, none of them exactly in the game palette. The cleaned file has 23, a per-colour remap of each raw colour onto its nearest colour (CIELAB) among the six ramps the base was generated with (space-navy, quor-violet, ool-mist, eidu-ribbon, tessel-trace, organic-green) of `art/style/palette.json`. Three yellow-green core colours were set by hand: `#BFFD64` and `#C0F783` to eidu-ribbon `#EEFFC8` and `#A4F07E` to `#96E6A8`; their nearest, organic-green `#A8C56A`, turned the exposed core olive and dull. A throwaway local script; no generator called. Checked side by side with the raw at 2× and 3×.
- Alpha and shape: the raw is hard alpha already; the transparent mask is unchanged (no pixel moved, no resampling). 192×192, pivot (96, 96); bounding box x 24-165, y 24-167.
- The game palette has no saturated emerald glow tone: the brightest greens it has are eidu-ribbon `#96E6A8` and `#EEFFC8` and organic-green `#E2E7A0`, so the glow is paler than PixelLab drew it (`#2FF288`-like greens became `#96E6A8`). Adding a glow tone to the palette is the owner's call.

## Review

- Looked at 1× to 6× nearest-neighbour on the game's navy, and drawn from the built game's compiled atlas and registry at the game's scale for 844×390 @2× against backgrounds (evidence in `docs/testing/evidence/m5-art-04/`): no text, logo or recognizable franchise creature noticed. Not a live encounter (the chapter 6 fights are not in this branch). Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document has none. That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
