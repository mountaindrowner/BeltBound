# plate.varkuun

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/plate.varkuun/`, the batch manifest and the charge ledger; nothing here is invented beyond what they say, and anything not recorded is marked so.

- Asset: `plate.varkuun` (species-plate, 128×128, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M6-ART-WORLD, manifest `art/pixellab/manifest-m6-art-world.json` (written and committed before the first call; owner approval 2026-12-01, cap 560 generations)
- For: species.varkuun
- Generated: 2026-12-01T23:39:16.806091+00:00 (first sidecar `date`)
- Raw results (unmodified): `art/pixellab/raw/plate.varkuun/1.png`, `art/pixellab/raw/plate.varkuun/2.png`, `art/pixellab/raw/plate.varkuun/3.png`, `art/pixellab/raw/plate.varkuun/4.png`, each call with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/plate.varkuun/3.png`
- Cleaned: `art/pixellab/clean/plate.varkuun.png` → served as `public/assets/plates/plate.varkuun.png` by `npm run art:compile` (generated output, not committed); mapped in `content/illustrations.json`
- Recorded by: M6-ART-WORLD art session, 2026-12-01

## Requests (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `d611a71a-7277-49c8-8e71-cdfbe0bee7ed`; sidecar note: “main pass: one call per people / per font”. Charged 10.0 generations (receipt); seed 1246968311; generation id `2330e4bd-6305-4e60-9fa1-0b01afdcd7db`.

- `image_size`: {"width": 128, "height": 128}
- `no_background`: true
- `target_palette`: {"max_colors": 32}
- `style_image`: art/pixellab/clean/portrait.human.mara.neutral.png (art style only: pixel density, outline, shading and detail level of this portrait series)
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `reference_images`: art/pixellab/clean/portrait.varkuun.vess.neutral.png (subject reference: what this people looks like (body, colours, clothing style); draw a full-body figure, not this exact bust)
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art field-guide plate, true 128x128 pixels, transparent background, crisp hard pixels, no soft anti-aliasing, directional key light from the upper left, 16-32 deliberate colours, selective dark outline. One person of this people shown full body, standing in a three-quarter view facing slightly right, centred, whole figure visible from head to feet, a calm friendly pose, clear silhouette. No text, no border, no frame, no logo, no recognizable franchise character. A Varkuun: a big, broad reptilian biped with six small eyes and slate-grey mineral plates over its body, wearing a brown leather work apron with tools, holding a tiny potted seedling carefully in one huge hand.

Generations used for this asset: 10 (sum of the receipts in `docs/testing/evidence/m6-art-world/ledger.jsonl`).

## Selection

Slate-plated reptile in a leather apron holding a seedling, as Vess Nine's portrait; 3 shows the seedling best and stands most upright.

## Cleaning

- Size: 128×128 as generated; no crop, pad or resampling.
- Alpha: hard (0 or 255 only) as generated; 9295 invisible pixels had their colour values zeroed.
- Colours: 32, unchanged.
- Script: a throwaway local script (scratchpad); no generator was called.

## Review

- Looked at 1× and 4× and in the running game by the M6-ART-WORLD art session (contact sheet `docs/testing/evidence/m6-art-world/contact-sheet.png`): no real text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API responses carry no licence or terms text (checked); the PixelLab terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
