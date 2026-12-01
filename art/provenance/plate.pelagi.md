# plate.pelagi

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/plate.pelagi/`, the batch manifest and the charge ledger; nothing here is invented beyond what they say, and anything not recorded is marked so.

- Asset: `plate.pelagi` (species-plate, 128×128, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M6-ART-WORLD, manifest `art/pixellab/manifest-m6-art-world.json` (written and committed before the first call; owner approval 2026-12-01, cap 560 generations)
- For: species.pelagi
- Generated: 2026-12-01T23:41:30.125073+00:00 (first sidecar `date`)
- Raw results (unmodified): `art/pixellab/raw/plate.pelagi/1.png`, `art/pixellab/raw/plate.pelagi/2.png`, `art/pixellab/raw/plate.pelagi/3.png`, `art/pixellab/raw/plate.pelagi/4.png`, each call with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/plate.pelagi/1.png`
- Cleaned: `art/pixellab/clean/plate.pelagi.png` → served as `public/assets/plates/plate.pelagi.png` by `npm run art:compile` (generated output, not committed); mapped in `content/illustrations.json`
- Recorded by: M6-ART-WORLD art session, 2026-12-01

## Requests (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `b603dc8b-0eb8-4516-9163-a7f184f664ac`; sidecar note: “main pass”. Charged 10.0 generations (receipt); seed 1436380192; generation id `c4332360-84e5-44e2-af71-b6f020b31b36`.

- `image_size`: {"width": 128, "height": 128}
- `no_background`: true
- `target_palette`: {"max_colors": 32}
- `style_image`: art/pixellab/clean/portrait.human.mara.neutral.png (art style only: pixel density, outline, shading and detail level of this portrait series)
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `reference_images`: art/pixellab/clean/portrait.pelagi.ink-in-a-cup.neutral.png (subject reference: what this people looks like (body, colours, clothing style); draw a full-body figure, not this exact bust)
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art field-guide plate, true 128x128 pixels, transparent background, crisp hard pixels, no soft anti-aliasing, directional key light from the upper left, 16-32 deliberate colours, selective dark outline. One person of this people shown full body, standing in a three-quarter view facing slightly right, centred, whole figure visible from head to feet, a calm friendly pose, clear silhouette. No text, no border, no frame, no logo, no recognizable franchise character. A Pelagi: a coral-red octopus person inside a powered white exosuit with mechanical legs, its head in a water-filled glass dome helmet, colour patterns showing on its skin.

Generations used for this asset: 10 (sum of the receipts in `docs/testing/evidence/m6-art-world/ledger.jsonl`).

## Selection

Coral octopus in a white exosuit with a water dome, as Ink-in-a-Cup's portrait; 1 is the cleanest standing pose.

## Cleaning

- Size: 128×128 as generated; no crop, pad or resampling.
- Alpha: hard (0 or 255 only) as generated; 10982 invisible pixels had their colour values zeroed.
- Colours: 32, unchanged.
- Script: a throwaway local script (scratchpad); no generator was called.

## Review

- Looked at 1× and 4× and in the running game by the M6-ART-WORLD art session (contact sheet `docs/testing/evidence/m6-art-world/contact-sheet.png`): no real text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API responses carry no licence or terms text (checked); the PixelLab terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
