# plate.human

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/plate.human/`, the batch manifest and the charge ledger; nothing here is invented beyond what they say, and anything not recorded is marked so.

- Asset: `plate.human` (species-plate, 128×128, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M6-ART-WORLD, manifest `art/pixellab/manifest-m6-art-world.json` (written and committed before the first call; owner approval 2026-12-01, cap 560 generations)
- For: species.human
- Generated: 2026-12-01T23:39:07.809583+00:00 (first sidecar `date`)
- Raw results (unmodified): `art/pixellab/raw/plate.human/1.png`, `art/pixellab/raw/plate.human/2.png`, `art/pixellab/raw/plate.human/3.png`, `art/pixellab/raw/plate.human/4.png`, each call with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/plate.human/2.png`
- Cleaned: `art/pixellab/clean/plate.human.png` → served as `public/assets/plates/plate.human.png` by `npm run art:compile` (generated output, not committed); mapped in `content/illustrations.json`
- Recorded by: M6-ART-WORLD art session, 2026-12-01

## Requests (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `95bd88d7-0cca-4d70-aef6-7ca4e7f21de4`; sidecar note: “main pass: one call per people / per font”. Charged 10.0 generations (receipt); seed 1466635568; generation id `f0142bbf-4a7a-409c-8f27-623d149daff3`.

- `image_size`: {"width": 128, "height": 128}
- `no_background`: true
- `target_palette`: {"max_colors": 32}
- `style_image`: art/pixellab/clean/portrait.human.mara.neutral.png (art style only: pixel density, outline, shading and detail level of this portrait series)
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `reference_images`: art/pixellab/clean/portrait.human.mara.neutral.png (subject reference: what this people looks like (body, colours, clothing style); draw a full-body figure, not this exact bust)
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art field-guide plate, true 128x128 pixels, transparent background, crisp hard pixels, no soft anti-aliasing, directional key light from the upper left, 16-32 deliberate colours, selective dark outline. One person of this people shown full body, standing in a three-quarter view facing slightly right, centred, whole figure visible from head to feet, a calm friendly pose, clear silhouette. No text, no border, no frame, no logo, no recognizable franchise character. A human frontier contract miner: an adult in a worn, patched orange-and-grey pressure suit with a heavy collar ring, magnetic boots, a helmet clipped at the hip and a short mining cutter in one hand.

Generations used for this asset: 10 (sum of the receipts in `docs/testing/evidence/m6-art-world/ledger.jsonl`).

## Selection

Patched orange and grey suit, helmet at the hip, a cutter in hand, magnetic boots; the face and hair keep the M5 portraits' look. 1, 3 and 4 are close; 2 has the clearest silhouette.

## Cleaning

- Size: 128×128 as generated; no crop, pad or resampling.
- Alpha: hard (0 or 255 only) as generated; 12118 invisible pixels had their colour values zeroed.
- Colours: 32, unchanged.
- Script: a throwaway local script (scratchpad); no generator was called.

## Review

- Looked at 1× and 4× and in the running game by the M6-ART-WORLD art session (contact sheet `docs/testing/evidence/m6-art-world/contact-sheet.png`): no real text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API responses carry no licence or terms text (checked); the PixelLab terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
