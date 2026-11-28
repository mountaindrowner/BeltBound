# creature.glassmother.pacified

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 creature template). Generated from the request sidecars in `art/pixellab/raw/creature.glassmother.pacified/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `creature.glassmother.pacified` (creature-boss-state, 192×192, top-down facing north, transparent background, pivot at the centre)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Use: the pacify route: calm, the core dimmed to a soft glow
- Generated: 2026-11-28T23:07:23.933609+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T23:06:15.732071+00:00
- Raw results (unmodified): `art/pixellab/raw/creature.glassmother.pacified/1.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/creature.glassmother.pacified/1.png`
- Cleaned: `art/pixellab/clean/creature.glassmother.pacified.png` → compiled by `npm run art:compile` into the sprite atlas (`public/assets/sprites.png`, frame `creature.glassmother.pacified`, registry `sprites["creature.glassmother.pacified"]` with `source: "pixellab"`; generated output, not committed). A recipe or procedural placeholder with the same id is replaced, its anchors and collision radius kept
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Request (from the sidecars)

Call (1.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `4d80f68c-59a7-4c27-b4cf-04fb202c2337`; sidecar note: "M5-ART-04 sub-batch I1: Glassmother pacified state, edit of the cleaned 192x192 base".

- `method`: "edit_with_text"
- `edit_images`: 1 × `art/pixellab/clean/creature.glassmother.png` (192×192)
- `image_size`: {"width": 192, "height": 192}
- `no_background`: true
- `description` (the prompt):

  > Calm the creature: the glass limbs fold gently inward and rest, the emerald core dims to a soft steady glow, and the bright highlights on the glass facets fade, peaceful and asleep; keep the body, colours, outline, size and position the same.

- Response: usage 10.0 generations for the call; seed 612417484; generation id `ad79b9d3-4bde-4aa6-9509-feef8f1dc4f6`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0809 (as reported; billed in subscription generations); colours 5512 → 72 after PixelLab's quantization; account balance 6616.7 → 6606.7 around the call. The response carried the results twice (images and quantized_images, byte-identical); stored once.

Generations used for this asset: 10 (the call's `usage`).

## Selection

Only result. The facets lose their highlights, the violet goes dusky and the core dims to a soft teal-green glow; the limbs stay where they were (not folded in, as the prompt asked), so the swap does not jump. Reads calm at 1×.

## Cleaning

- Colours: this edit request takes no palette, and the raw has 72 colours, none of them exactly in the game palette. The cleaned file has 14, a per-colour remap of each raw colour onto its nearest colour (CIELAB) among the six ramps the base was generated with (space-navy, quor-violet, ool-mist, eidu-ribbon, tessel-trace, organic-green) of `art/style/palette.json`. Three greens were set by hand: `#4F8666` to eidu-ribbon `#3DB89B` and `#40795D`, `#2D6759` to `#1F7A7A`; their nearest, organic-green `#41634A`, collapsed the whole core into one dark olive. A throwaway local script; no generator called. Checked side by side with the raw at 2× and 3×.
- Alpha and shape: the raw is hard alpha already; the transparent mask is unchanged (no pixel moved, no resampling). 192×192, pivot (96, 96); bounding box x 24-167, y 24-167.
- The game palette has no saturated emerald glow tone: the brightest greens it has are eidu-ribbon `#96E6A8` and `#EEFFC8` and organic-green `#E2E7A0`, so the glow is paler than PixelLab drew it (`#2FF288`-like greens became `#96E6A8`). Adding a glow tone to the palette is the owner's call.

## Review

- Looked at 1× to 6× nearest-neighbour on the game's navy, and drawn from the built game's compiled atlas and registry at the game's scale for 844×390 @2× against backgrounds (evidence in `docs/testing/evidence/m5-art-04/`): no text, logo or recognizable franchise creature noticed. Not a live encounter (the chapter 6 fights are not in this branch). Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document has none. That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
