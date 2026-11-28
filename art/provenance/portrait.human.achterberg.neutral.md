# portrait.human.achterberg.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.human.achterberg.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.human.achterberg.neutral` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-02, manifest `art/pixellab/manifest-m5-art-02.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 subscription generations)
- Manifest note: Pell Achterberg, Helix surveyor, second grade (human)
- Generated: 2026-11-28T15:40:53.502983+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-11-28T15:40:59.887232+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.human.achterberg.neutral/1.png`, `art/pixellab/raw/portrait.human.achterberg.neutral/2.png`, `art/pixellab/raw/portrait.human.achterberg.neutral/3.png`, `art/pixellab/raw/portrait.human.achterberg.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.human.achterberg.neutral/2.png` (candidate 2 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.human.achterberg.neutral.png` → served as `public/assets/portraits/portrait.human.achterberg.neutral.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-02 art session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `1fa2d8c1-28e0-4503-a953-077c53636604`; sidecar note: “M5-ART-02 sub-batch 1: portrait base, Mara's cleaned neutral (M5-ART-01) as style image”.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. A young human man in his mid twenties, light skin, rosy cheeks, untidy sandy-blond hair sticking up, wide bright pale blue eyes, a thin eager face, a compact survey scanner visor pushed up on his forehead. A junior corporate surveyor in a black field jacket with gold piping and a gold reflective stripe across the chest, a coiled scanner cable over one shoulder. Open, curious, slightly startled expression, as if interrupted mid-thought. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10.0 generations for the call; seed 51741714; generation id `4343f80b-b752-4bbd-b419-c7f39a911342`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0809 (as reported; billed in subscription generations); colours 14270 → 120 after PixelLab's quantization; account balance 7417.7 → 7407.7 subscription generations around the call.

Generations used for this asset: 10 (sum of the per-call `usage` in the sidecars).

## Selection

Calm, open and curious; a better neutral base than candidates 1 and 3 (mouth open, already startled). Candidate 4 has a white row along the bottom edge.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background. Every visible pixel is used as generated; only the invisible colour values under fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1× and 3× and in the running game by the M5-ART-02 art session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
