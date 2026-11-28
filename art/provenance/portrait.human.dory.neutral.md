# portrait.human.dory.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.human.dory.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.human.dory.neutral` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-01, manifest `art/pixellab/manifest.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 generation calls)
- Manifest note: Dory Kask, stranded independent miner (human)
- Generated: 2026-11-28T08:23:13.625309+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T08:23:20.363667+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.human.dory.neutral/1.png`, `art/pixellab/raw/portrait.human.dory.neutral/2.png`, `art/pixellab/raw/portrait.human.dory.neutral/3.png`, `art/pixellab/raw/portrait.human.dory.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.human.dory.neutral/1.png` (candidate 1 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.human.dory.neutral.png` → served as `public/assets/portraits/portrait.human.dory.neutral.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-01 integration session, 2026-11-28

## Request (from the sidecar)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `bbdc1a94-7eab-4c82-8bf6-c5ac73688e66`; sidecar note: “sub-batch 2: remaining base portraits, Mara's cleaned neutral as style image”.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. A human woman around thirty, pale freckled skin smudged with soot, messy copper-red hair tied back, tired green eyes, a bead of sweat. An independent asteroid miner in a battered grey pressure suit with scorch marks and a cracked helmet ring at the neck, a coolant-stained work glove raised near her chin. Worried, strained, hopeful expression: stranded and trying to stay calm. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10 generations for the call; seed 1920208184; generation id `49ded48c-9238-4686-8f34-bba6b723c0a6`; billing_usage `{"usd":0,"type":"generations","generations":10}`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 18502 → 126 after PixelLab's quantization.

Generations used for this asset: 10 (one figure per call, from the sidecar `usage`).

## Selection

The cleaned file shows exactly the pixels of `1.png` (checked over every visible pixel). The previous art session made the pick and did not record its reasons. It is the base every expression of this character was edited from, so identity, outfit and palette carry over.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background. Every visible pixel is used as generated; only the invisible colour values under 3422 fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1× and 4× (and in the running game) by the integration session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
