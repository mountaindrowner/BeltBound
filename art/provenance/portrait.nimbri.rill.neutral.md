# portrait.nimbri.rill.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.nimbri.rill.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.nimbri.rill.neutral` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-03 part 2, manifest `art/pixellab/manifest-m5-art-03.json` section `part2` (written and committed before generation; it records the owner's approval of this batch on 2026-11-28, the batch cap of 600 subscription generations and part 2's limit of 300)
- Manifest note: Rill: Nimbri beacon keeper of the Choir of Routes and the only professional singer in Pale; writes jingles for money; unimpressed by the player's fame. Species as Sorrel Vane, a distinct individual
- Generated: 2026-11-28T19:37:10.766786+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-11-28T19:37:17.064386+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.nimbri.rill.neutral/1.png`, `art/pixellab/raw/portrait.nimbri.rill.neutral/2.png`, `art/pixellab/raw/portrait.nimbri.rill.neutral/3.png`, `art/pixellab/raw/portrait.nimbri.rill.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.nimbri.rill.neutral/2.png` (candidate 2 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.nimbri.rill.neutral.png` → served as `public/assets/portraits/portrait.nimbri.rill.neutral.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 2 art session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `bfece95c-ab9e-44b9-b979-0bc464f24dc8`; sidecar note: “M5-ART-03 part 2: portrait base, portrait.nimbri.sorrel.neutral as style image, portrait.nimbri.sorrel.neutral as species reference”.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.nimbri.sorrel.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `reference_images`: `art/pixellab/clean/portrait.nimbri.sorrel.neutral.png` (96×112), usage: “species anatomy only: head, eyes, body plan and how the species is built; not this individual's colours, markings or clothing”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. An original Nimbri alien of the same species as the reference portrait: a small avian alien glider with a short slender beak-like snout, large dark intelligent eyes, a tall fan crest of long feathers lying back along the head, a four-fingered feathered hand. A different individual, younger, with warm russet-red and coral plumage, a cream face and throat, amber-tipped crest feathers and bright amber eyes. A beacon keeper and professional singer of a choir of star-route singers: a short deep indigo singer's mantle with an open high collar and a row of tiny brass bells along its edge, one hand holding a small brass tuning fork. Composed, cool, self-assured expression, beak closed. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10.0 generations for the call; seed 1682522619; generation id `3782234f-8bcb-4a82-84a2-a1d816f97c3c`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 16892 → 127 after PixelLab's quantization; account balance 6817.7 → 6807.7 subscription generations around the call.

Generations used for this asset: 10 (sum of the per-call `usage` in the sidecars).

## Selection

Clearly the same species as Sorrel Vane (beak, fan crest, large eyes, feathered four-fingered hand, high collar) and a different person in russet-red and coral plumage with amber crest tips and amber eyes, an indigo singer's mantle with a row of small brass bells and an open cream throat. The only candidate whose brass tuning fork stands upright and reads at 1×, which tells the player she is the singer. The other candidates stay in raw/ as alternatives.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background. Every visible pixel is used as generated (checked over every pixel); only the invisible colour values under 4364 fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1×, 3× and 4× and in the built game by the M5-ART-03 part 2 art session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
