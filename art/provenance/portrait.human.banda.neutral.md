# portrait.human.banda.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.human.banda.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.human.banda.neutral` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-02, manifest `art/pixellab/manifest-m5-art-02.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 subscription generations)
- Manifest note: Oriel Banda, Belt Union claims officer at Crown Watch (human); Union orange and grey workwear
- Generated: 2026-11-28T15:40:08.463039+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-11-28T15:40:14.738661+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.human.banda.neutral/1.png`, `art/pixellab/raw/portrait.human.banda.neutral/2.png`, `art/pixellab/raw/portrait.human.banda.neutral/3.png`, `art/pixellab/raw/portrait.human.banda.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.human.banda.neutral/3.png` (candidate 3 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.human.banda.neutral.png` → served as `public/assets/portraits/portrait.human.banda.neutral.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-02 art session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `5597217d-ce9b-425b-9f19-2b84005990ab`; sidecar note: “M5-ART-02 sub-batch 1: portrait base, Mara's cleaned neutral (M5-ART-01) as style image”.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. A human man in his mid fifties, dark brown skin, close-cropped greying hair, a short neat grey beard, half-moon reading glasses low on his nose, patient tired kind eyes, a pencil tucked behind one ear. A Belt Union claims officer in a grey work jacket with orange shoulder yokes and an orange collar, a small round union pin, a frayed lanyard with a claims badge. Weary, patient, dryly humorous expression of a man who has guarded the same filing for eleven years. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10.0 generations for the call; seed 1124579196; generation id `df6144d4-ae5e-49ab-ae56-565ee5d54f46`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0808 (as reported; billed in subscription generations); colours 13212 → 119 after PixelLab's quantization; account balance 7427.7 → 7417.7 subscription generations around the call.

Generations used for this asset: 10 (sum of the per-call `usage` in the sidecars).

## Selection

A small dry smile under the beard: weary, patient and wry, as his lines read. Reading glasses, pencil behind the ear, Union orange yokes on grey, claims badge.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background. Every visible pixel is used as generated; only the invisible colour values under fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1× and 3× and in the running game by the M5-ART-02 art session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
