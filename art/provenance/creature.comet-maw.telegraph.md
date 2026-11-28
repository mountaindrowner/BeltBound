# creature.comet-maw.telegraph

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 creature template). Generated from the request sidecars in `art/pixellab/raw/creature.comet-maw.telegraph/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `creature.comet-maw.telegraph` (creature-boss-state, 160×160, top-down facing north, transparent background, pivot at the centre)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Use: the telegraph before a lunge or swallow: jaw open wide, the throat glowing
- Generated: 2026-11-28T19:05:18.223117+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T19:04:34.443164+00:00
- Raw results (unmodified): `art/pixellab/raw/creature.comet-maw.telegraph/1.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/creature.comet-maw.telegraph/1.png`
- Cleaned: `art/pixellab/clean/creature.comet-maw.telegraph.png` → compiled by `npm run art:compile` into the sprite atlas (`public/assets/sprites.png`, frame `creature.comet-maw.telegraph`, registry `sprites["creature.comet-maw.telegraph"]` with `source: "pixellab"`; generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Request (from the sidecars)

Call (1.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `071dbb49-cd1a-4d11-b14a-5badf875866a`; sidecar note: "M5-ART-03 sub-batch C2: Comet Maw state, edit_with_text on the cleaned base (art/pixellab/clean/creature.comet-maw.png = raw creature.comet-maw/4.png)".

- `method`: "edit_with_text"
- `edit_images`: 1 × `art/pixellab/clean/creature.comet-maw.png` (160×160)
- `image_size`: {"width": 160, "height": 160}
- `no_background`: true
- `description` (the prompt):

  > Open the creature's jaw very wide at the top of the sprite, showing a dark throat with a bright cyan glow deep inside; keep the body, plates, colours, outline, size and position exactly the same.

- Response: usage 10.0 generations for the call; seed 1536467671; generation id `20ddb127-72e3-4982-9139-4f8af1865384`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0803 (as reported; billed in subscription generations); colours 3423 → 39 after PixelLab's quantization; account balance 6867.7 → 6857.7 around the call.

Generations used for this asset: 10 (the call's `usage`).

## Selection

Only result (an edit makes one frame at 160×160). The jaw opens wide with a bright throat and the rest of the body is unchanged in pose and size (bounding box the same except the tail tip, 4 px longer), so swapping it in for the telegraph does not jump.

## Cleaning

- Colours: this edit request takes no palette, and the raw has 39 colours, none of them exactly in the game palette. The cleaned file has 13, a per-colour remap of each raw colour onto its nearest colour (CIELAB) among the space-navy, ice-rock, tessel-trace, quor-violet and steel ramps of `art/style/palette.json` (coolant-teal and ool-mist were left out: their green-teal and pink turned the cyan glow and the violet core muddy). A throwaway local script; no generator called.
- Alpha and shape: the raw is hard alpha already; the transparent mask is unchanged (no pixel moved, no resampling). 160×160, pivot (80, 80).
- The game palette has no saturated cyan, so the glow is paler than PixelLab drew it (`#40F9FA`-like cores became tessel-trace `#9EE6F5`). Adding a glow tone to the palette is the owner's call.

## Review

- Looked at 1×, 3× and 4× nearest-neighbour on the game's navy, and in the built game's assets against the Anchor and Kepler backgrounds (evidence in `docs/testing/evidence/m5-art-03/`): no text, logo or recognizable franchise creature noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document has none. That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
