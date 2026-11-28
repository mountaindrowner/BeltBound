# portrait.nimbri.sorrel.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.nimbri.sorrel.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.nimbri.sorrel.neutral` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-01, manifest `art/pixellab/manifest.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 generation calls)
- Manifest note: Sorrel Vane, Nimbri registrar of the Freeport Compact; the fan crest rises when stirred
- Generated: 2026-11-28T08:24:28.360006+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T08:24:34.668262+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.nimbri.sorrel.neutral/1.png`, `art/pixellab/raw/portrait.nimbri.sorrel.neutral/2.png`, `art/pixellab/raw/portrait.nimbri.sorrel.neutral/3.png`, `art/pixellab/raw/portrait.nimbri.sorrel.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.nimbri.sorrel.neutral/1.png` (candidate 1 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.nimbri.sorrel.neutral.png` → served as `public/assets/portraits/portrait.nimbri.sorrel.neutral.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-01 integration session, 2026-11-28

## Request (from the sidecar)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `1cfa0d75-d3b7-4bf7-b2bf-941c915ee23a`; sidecar note: “sub-batch 2: remaining base portraits, Mara's cleaned neutral as style image”.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. A Nimbri: an original small avian alien glider with a short slender beak-like snout, large dark intelligent eyes, soft slate-blue and cream plumage, a tall fan crest of long slate and cream feathers lying neatly flat back along the head, a four-fingered feathered hand. The Freeport Compact's harbour registrar in a high-collared deep teal registrar's coat with a brass seal pin, holding a small brass rubber stamp. Prim, precise, politely patient expression. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10 generations for the call; seed 872082188; generation id `30d0fd50-58f8-49c6-b1fd-b254ab796551`; billing_usage `{"usd":0,"type":"generations","generations":10}`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 11235 → 120 after PixelLab's quantization.

Generations used for this asset: 10 (one figure per call, from the sidecar `usage`).

## Selection

The cleaned file shows exactly the pixels of `1.png` (checked over every visible pixel). The previous art session made the pick and did not record its reasons. It is the base every expression of this character was edited from, so identity, outfit and palette carry over.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background. Every visible pixel is used as generated; only the invisible colour values under 4572 fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1× and 4× (and in the running game) by the integration session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
