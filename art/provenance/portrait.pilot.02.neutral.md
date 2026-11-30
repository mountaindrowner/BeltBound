# portrait.pilot.02.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.pilot.02.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.pilot.02.neutral` (player-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M6-ART-PILOT, manifest `art/pixellab/manifest-m6-art-pilot.json` (written and committed before generation; it records the owner's approval of 2026-11-30, "12 player portraits, cap 200")
- Manifest note: player pilot option 02: woman, feminine, mid-sixties, cropped silver hair, glasses
- Generated: 2026-11-30T19:46:53.423773+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-30T19:46:59.700593+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.pilot.02.neutral/1.png`, `art/pixellab/raw/portrait.pilot.02.neutral/2.png`, `art/pixellab/raw/portrait.pilot.02.neutral/3.png`, `art/pixellab/raw/portrait.pilot.02.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.pilot.02.neutral/3.png` (candidate 3 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.pilot.02.neutral.png` → served as `public/assets/portraits/portrait.pilot.02.neutral.png` by `npm run art:compile` (generated output, not committed); listed in `content/portraits.json` `pilots` (not a dialogue speaker)
- Recorded by: M6-ART-PILOT art session, 2026-11-30

## Request (from the sidecar)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `d609d35f-de97-42d6-ac40-dcc447c9592a`; sidecar note: “main pass: one call per pilot, Mara's cleaned neutral as style image”. Usage 10 generations; balance 6076.7 → 6066.7; seed 3550568; generation id `997e77f0-a0b8-4f5f-8376-9efc68416c04`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; colours 13504 → 123 after PixelLab's quantization.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. A woman in her mid-sixties, light olive skin with deep weathered lines, short cropped silver-grey hair, small round wire-rimmed glasses, grey eyes. A frontier contract miner and pilot in a worn, practical, patched pressure suit: faded steel-blue fabric, a patched shoulder, a dented collar ring, a coiled air hose at the neck. Steady, dry, unhurried expression. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

Generations used for this asset: 10 (from the sidecar `usage`).

## Selection

Cropped silver hair, round glasses, steel-blue suit with the hose and a tag on the chest; steady, dry look. Rejected: 1 and 2 have a full-width white strip along the bottom rows (an artifact); 4 is close but its collar reads flatter.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background, one connected figure (no stray pixels). Every visible pixel is used as generated (checked over every visible pixel); only the invisible colour values under 4092 fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1× and 3× nearest-neighbour on the space-navy panel by the M6-ART-PILOT art session (contact sheets in `docs/testing/evidence/m6-art-pilot/`): no text, logo, brand or recognizable franchise character noticed; no resemblance to a real person intended or noticed. Not seen in the running game (the pilot-selection screen is built separately). Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
