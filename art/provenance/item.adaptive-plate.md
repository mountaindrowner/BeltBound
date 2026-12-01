# item.adaptive-plate

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/item.adaptive-plate/`, the batch manifest and the charge ledger; nothing here is invented beyond what they say, and anything not recorded is marked so.

- Asset: `item.adaptive-plate` (item-art, 64×64, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/map-objects`)
- Batch: M6-ART-WORLD, manifest `art/pixellab/manifest-m6-art-world.json` (written and committed before the first call; owner approval 2026-12-01, cap 560 generations)
- For: resource.adaptive-plate
- Generated: 2026-12-01T23:43:20.800313+00:00 (first sidecar `date`)
- Raw results (unmodified): `art/pixellab/raw/item.adaptive-plate/1.png`, `art/pixellab/raw/item.adaptive-plate/2.png`, each call with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/item.adaptive-plate/2.png`
- Cleaned: `art/pixellab/clean/item.adaptive-plate.png` → served as `public/assets/items/item.adaptive-plate.png` by `npm run art:compile` (generated output, not committed); mapped in `content/illustrations.json`
- Recorded by: M6-ART-WORLD art session, 2026-12-01

## Requests (from the sidecars)

Call (1.png): `POST https://api.pixellab.ai/v2/map-objects`, background job `79587bbd-d7bb-466d-a022-37d60d142a7a`; sidecar note: “main pass”. Charged 1.0 generations (receipt).

- `image_size`: {"width": 64, "height": 64}
- `view`: low top-down
- `outline`: single color outline
- `shading`: medium shading
- `detail`: medium detail
- `color_image`: docs/testing/evidence/m6-art-world/palette-swatch.png
- `description` (the prompt):

  > A single game inventory item illustration, pixel art, centred, whole object visible with a little margin, clean dark outline, light from the upper left, no text, no background: an armour plate of brown chitin and grey alloy layered together with glowing green gel seams

Call (2.png): `POST https://api.pixellab.ai/v2/map-objects`, background job `70a41dbf-4da6-4904-8a46-b84d66f53859`; sidecar note: “retake (reason in the manifest's retakes)”. Charged 1.0 generations (receipt).

- `image_size`: {"width": 64, "height": 64}
- `view`: low top-down
- `outline`: single color outline
- `shading`: medium shading
- `detail`: medium detail
- `color_image`: docs/testing/evidence/m6-art-world/palette-swatch.png
- `description` (the prompt):

  > A single game inventory item illustration, pixel art, centred, whole object visible with a little margin, clean dark outline, light from the upper left, no text, no letters, no labels, no background: a curved armour plate made of a brown insect-chitin shell bonded onto a grey metal backing, thin glowing green living-gel seams running between the layers

Generations used for this asset: 2 (sum of the receipts in `docs/testing/evidence/m6-art-world/ledger.jsonl`).

## Selection

Take 1 (kept in raw/) read as a heraldic shield; take 2 shows chitin plates on a metal backing (the green gel seams are faint).

## Cleaning

- Size: 64×64 as generated; no crop, pad or resampling.
- Alpha: hard (0 or 255 only) as generated; 2242 invisible pixels had their colour values zeroed.
- Colours: 46 → 32 (gate: at most 32): the least-used colour merged into its nearest remaining colour until 32 remained, 51 pixels recoloured, no new colour (merges in `docs/testing/evidence/m6-art-world/clean-report.json`).
- Palette: every colour is one of `art/style/palette.json` (46 of 46; PixelLab was given the palette as its forced colour image).
- Script: a throwaway local script (scratchpad); no generator was called.

## Review

- Looked at 1× and 4× and in the running game by the M6-ART-WORLD art session (contact sheet `docs/testing/evidence/m6-art-world/contact-sheet.png`): no real text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API responses carry no licence or terms text (checked); the PixelLab terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
