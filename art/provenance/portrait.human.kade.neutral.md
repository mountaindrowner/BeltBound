# portrait.human.kade.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.human.kade.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.human.kade.neutral` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-01, manifest `art/pixellab/manifest.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 generation calls)
- Manifest note: Captain Kade, Red Wake raider (human): calm, economical, keeps his word
- Generated: 2026-11-28T08:17:05.062288+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T08:17:11.383405+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.human.kade.neutral/1.png`, `art/pixellab/raw/portrait.human.kade.neutral/2.png`, `art/pixellab/raw/portrait.human.kade.neutral/3.png`, `art/pixellab/raw/portrait.human.kade.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.human.kade.neutral/2.png` (candidate 2 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.human.kade.neutral.png` → served as `public/assets/portraits/portrait.human.kade.neutral.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-01 integration session, 2026-11-28

## Request (from the sidecar)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `b6965779-a7e2-4c7f-b102-ff43536d72dd`; sidecar note: “pilot sub-batch 1”.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. A human man in his fifties, lean face, close-cropped iron-grey hair and a neat short grey beard, pale calm eyes, a small notch scar on one cheekbone. A pirate raider captain in a high-collared dark charcoal long coat with a deep red lining and three small red chevron marks on the shoulder, a plain steel collar ring of a pressure suit beneath. Calm, economical, patient expression, composed and quietly confident, polite menace. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10 generations for the call; seed 225360661; generation id `6dee3f1b-acb1-4e3e-b529-b012277b4f03`; billing_usage `{"usd":0,"type":"generations","generations":10}`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); PixelLab style reference `general_images/general_no_background_96x96.png`; colours 9091 → 121 after PixelLab's quantization.

Generations used for this asset: 10 (one figure per call, from the sidecar `usage`).

## Selection

The cleaned file shows exactly the pixels of `2.png` (checked over every visible pixel). The previous art session made the pick and did not record its reasons. It is the base every expression of this character was edited from, so identity, outfit and palette carry over.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background. Every visible pixel is used as generated; only the invisible colour values under 5308 fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1× and 4× (and in the running game) by the integration session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
