# portrait.human.varga.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.human.varga.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.human.varga.neutral` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-02, manifest `art/pixellab/manifest-m5-art-02.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 subscription generations)
- Manifest note: Inspector Ilse Varga, Helix customs inspector at Crossing Customs (human)
- Generated: 2026-11-28T15:39:18.345950+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-11-28T15:39:24.621942+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.human.varga.neutral/1.png`, `art/pixellab/raw/portrait.human.varga.neutral/2.png`, `art/pixellab/raw/portrait.human.varga.neutral/3.png`, `art/pixellab/raw/portrait.human.varga.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.human.varga.neutral/3.png` (candidate 3 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.human.varga.neutral.png` → served as `public/assets/portraits/portrait.human.varga.neutral.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-02 art session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `28701b2b-ae79-4d63-8c0e-3e0857f7f980`; sidecar note: “M5-ART-02 sub-batch 1: portrait base, Mara's cleaned neutral (M5-ART-01) as style image”.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. A human woman in her mid forties, pale skin, ash-blonde hair pulled into a tight low bun, a few loose strands, tired grey eyes with dark shadows under them, thin straight mouth. A customs inspector in a black uniform jacket with a stiff collar, gold piping and small gold shoulder boards, a slim earpiece over one ear, a short gold service stripe on the sleeve. Flat, procedural, unimpressed expression of an official who has heard every excuse twice. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10.0 generations for the call; seed 496482412; generation id `a7ccade4-5f0b-477d-b4dd-56f80ab08ff7`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 8306 → 113 after PixelLab's quantization; account balance 7437.7 → 7427.7 subscription generations around the call.

Generations used for this asset: 10 (sum of the per-call `usage` in the sidecars).

## Selection

The most characterful: a couple of loose strands escaping the bun, the earpiece, a sideways unimpressed glance that fits her dry procedural lines. The others are close variants with a straighter gaze.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background. Every visible pixel is used as generated; only the invisible colour values under fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1× and 3× and in the running game by the M5-ART-02 art session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
