# portrait.human.rook.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.human.rook.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.human.rook.neutral` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-02, manifest `art/pixellab/manifest-m5-art-02.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 subscription generations)
- Manifest note: Director Sable Rook, Director of Acquisitions for the Helix Consortium in Kepler (human); Helix black and gold, wedge lapels, armoured-spine collar
- Generated: 2026-11-28T15:38:10+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-11-28T15:38:10.966162+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.human.rook.neutral/1.png`, `art/pixellab/raw/portrait.human.rook.neutral/2.png`, `art/pixellab/raw/portrait.human.rook.neutral/3.png`, `art/pixellab/raw/portrait.human.rook.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.human.rook.neutral/3.png` (candidate 3 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.human.rook.neutral.png` → served as `public/assets/portraits/portrait.human.rook.neutral.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-02 art session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `a0c90b44-6d0c-4a89-94d9-26432ba3ffb5`; sidecar note: “M5-ART-02 sub-batch 1: portrait base, Mara's cleaned neutral (M5-ART-01) as style image”.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. A human woman in her early fifties, deep brown skin, high sharp cheekbones, short sleek silver-white hair swept back from the forehead, thin arched eyebrows, calm appraising dark eyes, small gold stud earrings. A corporate Director of Acquisitions in a tailored black high-collared coat with angular gold-trimmed wedge lapels and a segmented black armoured ridge running up the back of the collar like a spine, a small geometric gold hexagon pin on the lapel. Composed, poised, quietly calculating expression, the faintest hint of a businesslike smile. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10.0 generations for the call; seed 1990706121; generation id `2df76e41-2b5f-4b23-9a87-7b2c152b45ed`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0806 (as reported; billed in subscription generations); colours 9594 → 115 after PixelLab's quantization; account balance 7447.7 → 7437.7 subscription generations around the call.

Generations used for this asset: 10 (sum of the per-call `usage` in the sidecars).

## Selection

Of the four, it shows the brief best: the wedge-cut gold-trimmed lapels, the segmented armoured ridge up the back of the collar (Helix Forge's armoured spine), and a composed, appraising face. Candidates 1 and 2 have a white row along the bottom edge; candidate 4 crops the head larger but its lapel pin reads like a glyph. The small gold lapel pin on the pick is an abstract curl, not a letter or a real-world logo.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background. Every visible pixel is used as generated; only the invisible colour values under fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1× and 3× and in the running game by the M5-ART-02 art session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
