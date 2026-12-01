# plate.klykk

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/plate.klykk/`, the batch manifest and the charge ledger; nothing here is invented beyond what they say, and anything not recorded is marked so.

- Asset: `plate.klykk` (species-plate, 128×128, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M6-ART-WORLD, manifest `art/pixellab/manifest-m6-art-world.json` (written and committed before the first call; owner approval 2026-12-01, cap 560 generations)
- For: species.klykk
- Generated: 2026-12-01T23:39:10.790099+00:00 (first sidecar `date`)
- Raw results (unmodified): `art/pixellab/raw/plate.klykk/1.png`, `art/pixellab/raw/plate.klykk/2.png`, `art/pixellab/raw/plate.klykk/3.png`, `art/pixellab/raw/plate.klykk/4.png`, each call with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/plate.klykk/1.png`
- Cleaned: `art/pixellab/clean/plate.klykk.png` → served as `public/assets/plates/plate.klykk.png` by `npm run art:compile` (generated output, not committed); mapped in `content/illustrations.json`
- Recorded by: M6-ART-WORLD art session, 2026-12-01

## Requests (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `2dff1f72-4b3d-4167-a1b8-e49b717baab9`; sidecar note: “main pass: one call per people / per font”. Charged 10.0 generations (receipt); seed 2085910238; generation id `cb9f87f0-a9e9-461f-b309-68942b99c7ce`.

- `image_size`: {"width": 128, "height": 128}
- `no_background`: true
- `target_palette`: {"max_colors": 32}
- `style_image`: art/pixellab/clean/portrait.human.mara.neutral.png (art style only: pixel density, outline, shading and detail level of this portrait series)
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `reference_images`: art/pixellab/clean/portrait.klykk.brrk.neutral.png (subject reference: what this people looks like (body, colours, clothing style); draw a full-body figure, not this exact bust)
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art field-guide plate, true 128x128 pixels, transparent background, crisp hard pixels, no soft anti-aliasing, directional key light from the upper left, 16-32 deliberate colours, selective dark outline. One person of this people shown full body, standing in a three-quarter view facing slightly right, centred, whole figure visible from head to feet, a calm friendly pose, clear silhouette. No text, no border, no frame, no logo, no recognizable franchise character. A Klykk: an insectoid person with three arms and folding mandibles, rust-orange chitin, two antennae, standing upright on two legs, wearing a dark work vest hung with little paper ledger tags, one hand holding a notepad and another a stylus.

Generations used for this asset: 10 (sum of the receipts in `docs/testing/evidence/m6-art-world/ledger.jsonl`).

## Selection

Rust-orange chitin, antennae, vest with ledger tags and a notepad, as Brrk's portrait. The candidates show two arms clearly (the third arm is hard to read at 128 px in all four).

## Cleaning

- Size: 128×128 as generated; no crop, pad or resampling.
- Alpha: hard (0 or 255 only) as generated; 13069 invisible pixels had their colour values zeroed.
- Colours: 32, unchanged.
- Script: a throwaway local script (scratchpad); no generator was called.

## Review

- Looked at 1× and 4× and in the running game by the M6-ART-WORLD art session (contact sheet `docs/testing/evidence/m6-art-world/contact-sheet.png`): no real text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API responses carry no licence or terms text (checked); the PixelLab terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
