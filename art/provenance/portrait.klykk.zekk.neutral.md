# portrait.klykk.zekk.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.klykk.zekk.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.klykk.zekk.neutral` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-02, manifest `art/pixellab/manifest-m5-art-02.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 subscription generations)
- Manifest note: Zekk-of-Nine, Klykk Mutual arbiter; Klykk anatomy as Brrk and Tikk, a distinct individual
- Generated: 2026-11-28T15:43:18.459631+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-11-28T15:43:25.05026+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.klykk.zekk.neutral/1.png`, `art/pixellab/raw/portrait.klykk.zekk.neutral/2.png`, `art/pixellab/raw/portrait.klykk.zekk.neutral/3.png`, `art/pixellab/raw/portrait.klykk.zekk.neutral/4.png`, `art/pixellab/raw/portrait.klykk.zekk.neutral/5.png`, `art/pixellab/raw/portrait.klykk.zekk.neutral/6.png`, `art/pixellab/raw/portrait.klykk.zekk.neutral/7.png`, `art/pixellab/raw/portrait.klykk.zekk.neutral/8.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.klykk.zekk.neutral/8.png` (candidate 4 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.klykk.zekk.neutral.png` → served as `public/assets/portraits/portrait.klykk.zekk.neutral.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-02 art session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `4f53033c-3a8e-439f-b6f6-818305513ba9`; sidecar note: “M5-ART-02 sub-batch 1: portrait base, Brrk's cleaned neutral (M5-ART-01) as style image for Klykk consistency”.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.klykk.brrk.neutral.png` (96×112), usage: “art style and Klykk species design language only (head shape, mandibles, chitin rendering, pixel density, outline, shading); a different individual with different colours and clothing”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. An original Klykk alien: an insectoid with a smooth rounded head carapace, large faceted compound eyes, short folding mandibles, two long thin antennae, three articulated arms (one may be out of crop). An older, dignified arbiter: pale ash-grey and slate-blue chitin with a faint silver sheen, cool pale violet eyes, three thin gold bands around the base of one antenna. A long formal dark plum robe with a high stiff collar and three rows of small brass counting beads across the chest, one hand holding a slim brass ledger stylus. Calm, solemn, quietly delighted expression of a judge who loves a difficult case. Not an actual insect photograph, not a generic monster. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10.0 generations for the call; seed 2032676878; generation id `68cc3d32-6c59-48d0-9799-93217b12e12c`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 9687 → 122 after PixelLab's quantization; account balance 7407.7 → 7397.7 subscription generations around the call.

Call (5.png, 6.png, 7.png, 8.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `33aa1e15-da8b-4ade-8d36-237d070661d7`; sidecar note: “M5-ART-02 sub-batch 1 reroll: Klykk anatomy closer to Brrk and Tikk (references for species only), Brrk as style image”.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.klykk.brrk.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `reference_images`: `art/pixellab/clean/portrait.klykk.brrk.neutral.png` (96×112), usage: “Klykk species anatomy only: head carapace, brow ridge, lidded eyes, snout and mandibles, antennae, arm joints; not this individual's colours or clothing”
- `reference_images`: `art/pixellab/clean/portrait.klykk.tikk.neutral.png` (96×112), usage: “Klykk species anatomy only (an older Klykk); not this individual's colours or clothing”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. An original Klykk alien of the same species as the reference portraits: a large bulbous rounded head carapace with a heavy brow ridge, big almond-shaped eyes with dark pupils under heavy lids, a short snout with segmented folding mandibles below it, two long thin antennae, a thin segmented neck, three articulated arms (one may be out of crop). A different individual: an older, dignified Mutual arbiter with smooth ash-grey and slate-blue chitin with a faint silver sheen, pale violet eyes, three thin gold bands around the base of one antenna. A long formal dark plum robe with a high stiff collar and three rows of small brass counting beads across the chest, one hand holding a slim brass ledger stylus over a small ledger. Calm, solemn, quietly delighted expression of a judge who loves a difficult case. Head and upper body fill the frame like the reference portraits. Not an actual insect photograph, not a generic monster. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10.0 generations for the call; seed 472551615; generation id `dd6af717-36c1-45c6-a442-8f5cc11f9e07`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 11374 → 125 after PixelLab's quantization; account balance 7397.7 → 7387.7 subscription generations around the call.

Generations used for this asset: 20 (sum of the per-call `usage` in the sidecars).

## Selection

From the second call (5-8), which used Brrk and Tikk as species references: these share the Klykk design language (bulbous carapace, heavy brow ridge, lidded eyes, folding mandibles), where the first call (1-4) drew faceted compound eyes that read as a different species. Candidate 8 shows all three arms (stylus, ledger and a raised monocle), the gold antenna bands and the counting beads, in slate chitin and a plum robe that keep him distinct from the copper Brrk and Tikk.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background. Every visible pixel is used as generated; only the invisible colour values under fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1× and 3× and in the running game by the M5-ART-02 art session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
