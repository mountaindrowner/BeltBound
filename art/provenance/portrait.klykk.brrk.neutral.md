# portrait.klykk.brrk.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.klykk.brrk.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.klykk.brrk.neutral` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-01, manifest `art/pixellab/manifest.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 generation calls)
- Manifest note: Brrk-of-Seven, Klykk logistics merchant (masterplan §09.2 example prompt)
- Generated: 2026-11-28T08:15:01.049070+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T08:15:08.110853+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.klykk.brrk.neutral/1.png`, `art/pixellab/raw/portrait.klykk.brrk.neutral/2.png`, `art/pixellab/raw/portrait.klykk.brrk.neutral/3.png`, `art/pixellab/raw/portrait.klykk.brrk.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.klykk.brrk.neutral/1.png` (candidate 1 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.klykk.brrk.neutral.png` → served as `public/assets/portraits/portrait.klykk.brrk.neutral.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-01 integration session, 2026-11-28

## Request (from the sidecar)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `8344a5f1-5414-4dde-8b9f-a5390c784708`; sidecar note: “pilot sub-batch 1”.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. A Klykk: an original insectoid alien with a smooth domed head, folding segmented mandibles at the mouth, dark copper chitin plates with warm hue shifts, two large warm amber compound eyes, short feathery antennae, three articulated arms (one partly out of crop). A logistics merchant wearing a tailored charcoal vest with brass buttons and miniature paper ledger tags clipped along the lapel. Calm, bemused, faintly amused expression; not an actual insect photograph, not a generic monster. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10 generations for the call; seed 1996065211; generation id `2393f5ac-3b5d-454c-bed6-74dcb7db2a53`; billing_usage `{"usd":0,"type":"generations","generations":10}`; usage_cost_usd 0.0807 (as reported; billed in subscription generations); PixelLab style reference `general_images/general_no_background_96x96.png`; colours 9677 → 115 after PixelLab's quantization.

Generations used for this asset: 10 (one figure per call, from the sidecar `usage`).

## Selection

The cleaned file shows exactly the pixels of `1.png` (checked over every visible pixel). The previous art session made the pick and did not record its reasons. It is the base every expression of this character was edited from, so identity, outfit and palette carry over.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background. Every visible pixel is used as generated; only the invisible colour values under 6309 fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1× and 4× (and in the running game) by the integration session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
