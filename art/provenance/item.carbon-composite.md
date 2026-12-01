# item.carbon-composite

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/item.carbon-composite/`, the batch manifest and the charge ledger; nothing here is invented beyond what they say, and anything not recorded is marked so.

- Asset: `item.carbon-composite` (item-art, 64×64, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/map-objects`)
- Batch: M6-ART-WORLD, manifest `art/pixellab/manifest-m6-art-world.json` (written and committed before the first call; owner approval 2026-12-01, cap 560 generations)
- For: resource.carbon-composite
- Generated: 2026-12-01T23:42:50.839103+00:00 (first sidecar `date`)
- Raw results (unmodified): `art/pixellab/raw/item.carbon-composite/1.png`, `art/pixellab/raw/item.carbon-composite/2.png`, each call with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/item.carbon-composite/2.png`
- Cleaned: `art/pixellab/clean/item.carbon-composite.png` → served as `public/assets/items/item.carbon-composite.png` by `npm run art:compile` (generated output, not committed); mapped in `content/illustrations.json`
- Recorded by: M6-ART-WORLD art session, 2026-12-01

## Requests (from the sidecars)

Call (1.png): `POST https://api.pixellab.ai/v2/map-objects`, background job `8b194c37-7d35-4161-b6c4-9d2c1e7f0c29`; sidecar note: “main pass”. Charged 1.0 generations (receipt).

- `image_size`: {"width": 64, "height": 64}
- `view`: low top-down
- `outline`: single color outline
- `shading`: medium shading
- `detail`: medium detail
- `color_image`: docs/testing/evidence/m6-art-world/palette-swatch.png
- `description` (the prompt):

  > A single game inventory item illustration, pixel art, centred, whole object visible with a little margin, clean dark outline, light from the upper left, no text, no background: a black carbon-fibre composite panel with a woven texture

Call (2.png): `POST https://api.pixellab.ai/v2/map-objects`, background job `e129fd30-fbaf-4734-8ffe-3ca67e0dedb5`; sidecar note: “retake (reason in the manifest's retakes)”. Charged 1.0 generations (receipt).

- `image_size`: {"width": 64, "height": 64}
- `view`: low top-down
- `outline`: single color outline
- `shading`: medium shading
- `detail`: medium detail
- `color_image`: docs/testing/evidence/m6-art-world/palette-swatch.png
- `description` (the prompt):

  > A single game inventory item illustration, pixel art, centred, whole object visible with a little margin, clean dark outline, light from the upper left, no text, no letters, no labels, no background: a thick slab of black carbon-fibre composite seen at an angle, its cut edge showing layered sheets and a glossy woven diamond texture on top

Generations used for this asset: 2 (sum of the receipts in `docs/testing/evidence/m6-art-world/ledger.jsonl`).

## Selection

Take 1 (kept in raw/) was a flat dark square; take 2 is a layered slab that reads as an object.

## Cleaning

- Size: 64×64 as generated; no crop, pad or resampling.
- Alpha: hard (0 or 255 only) as generated; 2510 invisible pixels had their colour values zeroed.
- Colours: 12, unchanged.
- Palette: every colour is one of `art/style/palette.json` (12 of 12; PixelLab was given the palette as its forced colour image).
- Script: a throwaway local script (scratchpad); no generator was called.

## Review

- Looked at 1× and 4× and in the running game by the M6-ART-WORLD art session (contact sheet `docs/testing/evidence/m6-art-world/contact-sheet.png`): no real text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API responses carry no licence or terms text (checked); the PixelLab terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
