# item.relic-fragment

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/item.relic-fragment/`, the batch manifest and the charge ledger; nothing here is invented beyond what they say, and anything not recorded is marked so.

- Asset: `item.relic-fragment` (item-art, 64×64, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/map-objects`)
- Batch: M6-ART-WORLD, manifest `art/pixellab/manifest-m6-art-world.json` (written and committed before the first call; owner approval 2026-12-01, cap 560 generations)
- For: resource.relic-fragment
- Generated: 2026-12-01T23:43:14.804396+00:00 (first sidecar `date`)
- Raw results (unmodified): `art/pixellab/raw/item.relic-fragment/1.png`, `art/pixellab/raw/item.relic-fragment/2.png`, each call with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/item.relic-fragment/2.png`
- Cleaned: `art/pixellab/clean/item.relic-fragment.png` → served as `public/assets/items/item.relic-fragment.png` by `npm run art:compile` (generated output, not committed); mapped in `content/illustrations.json`
- Recorded by: M6-ART-WORLD art session, 2026-12-01

## Requests (from the sidecars)

Call (1.png): `POST https://api.pixellab.ai/v2/map-objects`, background job `bdc254bc-4daa-4b44-b51c-024b9d968eab`; sidecar note: “main pass”. Charged 1.0 generations (receipt).

- `image_size`: {"width": 64, "height": 64}
- `view`: low top-down
- `outline`: single color outline
- `shading`: medium shading
- `detail`: medium detail
- `color_image`: docs/testing/evidence/m6-art-world/palette-swatch.png
- `description` (the prompt):

  > A single game inventory item illustration, pixel art, centred, whole object visible with a little margin, clean dark outline, light from the upper left, no text, no background: a broken shard of pale ancient alien alloy with a thin glowing blue seam line

Call (2.png): `POST https://api.pixellab.ai/v2/map-objects`, background job `fc199519-0384-47c6-bd92-89d8eac70a72`; sidecar note: “retake (reason in the manifest's retakes)”. Charged 1.0 generations (receipt).

- `image_size`: {"width": 64, "height": 64}
- `view`: low top-down
- `outline`: single color outline
- `shading`: medium shading
- `detail`: medium detail
- `color_image`: docs/testing/evidence/m6-art-world/palette-swatch.png
- `description` (the prompt):

  > A single game inventory item illustration, pixel art, centred, whole object visible with a little margin, clean dark outline, light from the upper left, no text, no letters, no labels, no background: a broken angular shard of pale white ancient alloy with sharp straight edges and one thin bright pale-blue glowing seam line running across it

Generations used for this asset: 2 (sum of the receipts in `docs/testing/evidence/m6-art-world/ledger.jsonl`).

## Selection

Neither take shows the blue seam asked for; take 2 is the more angular alloy shard. Weak pick (owner to judge).

## Cleaning

- Size: 64×64 as generated; no crop, pad or resampling.
- Alpha: hard (0 or 255 only) as generated; 2880 invisible pixels had their colour values zeroed.
- Colours: 25, unchanged.
- Palette: every colour is one of `art/style/palette.json` (25 of 25; PixelLab was given the palette as its forced colour image).
- Script: a throwaway local script (scratchpad); no generator was called.

## Review

- Looked at 1× and 4× and in the running game by the M6-ART-WORLD art session (contact sheet `docs/testing/evidence/m6-art-world/contact-sheet.png`): no real text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API responses carry no licence or terms text (checked); the PixelLab terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
