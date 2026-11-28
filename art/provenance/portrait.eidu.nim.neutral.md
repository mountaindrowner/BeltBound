# portrait.eidu.nim.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.eidu.nim.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.eidu.nim.neutral` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-03 part 2, manifest `art/pixellab/manifest-m5-art-03.json` section `part2` (written and committed before generation; it records the owner's approval of this batch on 2026-11-28, the batch cap of 600 subscription generations and part 2's limit of 300)
- Manifest note: Nim: the explorer of the Eidu pair Nim and Tave (Tail Field, dialogue.nim-tave.tail-field); masterplan: Eidu are ribbon-bodied symbiotic beings around small hosts; Prismcant colour and shape tags
- Generated: 2026-11-28T19:33:12.831067+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-11-28T19:33:19.109229+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.eidu.nim.neutral/1.png`, `art/pixellab/raw/portrait.eidu.nim.neutral/2.png`, `art/pixellab/raw/portrait.eidu.nim.neutral/3.png`, `art/pixellab/raw/portrait.eidu.nim.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.eidu.nim.neutral/3.png` (candidate 3 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.eidu.nim.neutral.png` → served as `public/assets/portraits/portrait.eidu.nim.neutral.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 2 art session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `c9534fdc-51db-4bd0-9f29-f86d6f44df7a`; sidecar note: “M5-ART-03 part 2: portrait base, portrait.human.mara.neutral as style image”.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. An original Eidu alien, a species unlike any human or animal: a ribbon-bodied symbiotic being whose whole body is one long, flat, glossy ribbon, deep teal shading to bright sea-green with pale mint edges, with a row of small glowing colour-tag spots along it. The ribbon rises into a narrow smooth tapered head with two large round shining eyes with dark pupils, no nose, a small mouth, and two short ribbon fins sweeping back from the head. Below the head the ribbon winds in loose flat coils around its small host: a little round soft-furred creature with two tiny bright black eyes, nestled in the coils at chest height. Not a snake, not a worm, not a dragon. The explorer of an Eidu pair: brass explorer goggles pushed up on the head, a worn canvas survey satchel strap across the coils, the curled tip of the ribbon holding a rolled star map. Bright, curious, open expression, eyes wide, a small smile. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10.0 generations for the call; seed 226582332; generation id `f05d3e79-7e29-415d-a28d-1c5819f30f9c`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0808 (as reported; billed in subscription generations); colours 18203 → 126 after PixelLab's quantization; account balance 6847.7 → 6837.7 subscription generations around the call.

Generations used for this asset: 10 (sum of the per-call `usage` in the sidecars).

## Selection

The clearest face of the four at 1× (large bright eyes with highlights, a readable small smile) and every element of the brief: the flat glossy ribbon body with its glowing tag spots, the two swept-back head fins, the goggles, the satchel with a folded map, and the small furry host plainly nestled in the coils. It reads as a new species rather than a snake or a human. Candidate 1 (the map held in the curled ribbon tip) is a close second. The other candidates stay in raw/ as alternatives.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background. Every visible pixel is used as generated (checked over every pixel); only the invisible colour values under 4506 fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1×, 3× and 4× and in the built game by the M5-ART-03 part 2 art session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
