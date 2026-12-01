# item.relic-core

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/item.relic-core/`, the batch manifest and the charge ledger; nothing here is invented beyond what they say, and anything not recorded is marked so.

- Asset: `item.relic-core` (item-art, 64×64, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/map-objects`)
- Batch: M6-ART-WORLD, manifest `art/pixellab/manifest-m6-art-world.json` (written and committed before the first call; owner approval 2026-12-01, cap 560 generations)
- For: resource.relic-core
- Generated: 2026-12-01T23:43:23.817950+00:00 (first sidecar `date`)
- Raw results (unmodified): `art/pixellab/raw/item.relic-core/1.png`, `art/pixellab/raw/item.relic-core/2.png`, each call with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/item.relic-core/2.png`
- Cleaned: `art/pixellab/clean/item.relic-core.png` → served as `public/assets/items/item.relic-core.png` by `npm run art:compile` (generated output, not committed); mapped in `content/illustrations.json`
- Recorded by: M6-ART-WORLD art session, 2026-12-01

## Requests (from the sidecars)

Call (1.png): `POST https://api.pixellab.ai/v2/map-objects`, background job `0f9e3bfb-02a3-4776-8a77-ee5ee9cdc835`; sidecar note: “main pass”. Charged 1.0 generations (receipt).

- `image_size`: {"width": 64, "height": 64}
- `view`: low top-down
- `outline`: single color outline
- `shading`: medium shading
- `detail`: medium detail
- `color_image`: docs/testing/evidence/m6-art-world/palette-swatch.png
- `description` (the prompt):

  > A single game inventory item illustration, pixel art, centred, whole object visible with a little margin, clean dark outline, light from the upper left, no text, no background: a reassembled ancient relic core: faceted black glass with pale blue seam light

Call (2.png): `POST https://api.pixellab.ai/v2/map-objects`, background job `521a3315-8c55-4c3a-841f-3aaa027e7894`; sidecar note: “retake (reason in the manifest's retakes)”. Charged 1.0 generations (receipt).

- `image_size`: {"width": 64, "height": 64}
- `view`: low top-down
- `outline`: single color outline
- `shading`: medium shading
- `detail`: medium detail
- `color_image`: docs/testing/evidence/m6-art-world/palette-swatch.png
- `description` (the prompt):

  > A single game inventory item illustration, pixel art, centred, whole object visible with a little margin, clean dark outline, light from the upper left, no text, no letters, no labels, no background: a faceted gem-like core of black glass the size of a fist, cracked and rejoined, with thin bright pale-blue seams of light running between its facets and a soft blue glow

Generations used for this asset: 2 (sum of the receipts in `docs/testing/evidence/m6-art-world/ledger.jsonl`).

## Selection

Take 1 (kept in raw/) was a black blob; take 2 has the pale blue seam light of the Meridian relics.

## Cleaning

- Size: 64×64 as generated; no crop, pad or resampling.
- Alpha: hard (0 or 255 only) as generated; 2824 invisible pixels had their colour values zeroed.
- Colours: 18, unchanged.
- Palette: every colour is one of `art/style/palette.json` (18 of 18; PixelLab was given the palette as its forced colour image).
- Script: a throwaway local script (scratchpad); no generator was called.

## Review

- Looked at 1× and 4× and in the running game by the M6-ART-WORLD art session (contact sheet `docs/testing/evidence/m6-art-world/contact-sheet.png`): no real text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API responses carry no licence or terms text (checked); the PixelLab terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
