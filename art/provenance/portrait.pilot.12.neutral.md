# portrait.pilot.12.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.pilot.12.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.pilot.12.neutral` (player-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M6-ART-PILOT, manifest `art/pixellab/manifest-m6-art-pilot.json` (written and committed before generation; it records the owner's approval of 2026-11-30, "12 player portraits, cap 200")
- Manifest note: player pilot option 12: person, androgynous, early thirties, twists, goggles
- Generated: 2026-11-30T19:55:28.487342+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-30T19:55:34.881163+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.pilot.12.neutral/1.png`, `art/pixellab/raw/portrait.pilot.12.neutral/2.png`, `art/pixellab/raw/portrait.pilot.12.neutral/3.png`, `art/pixellab/raw/portrait.pilot.12.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.pilot.12.neutral/4.png` (candidate 4 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.pilot.12.neutral.png` → served as `public/assets/portraits/portrait.pilot.12.neutral.png` by `npm run art:compile` (generated output, not committed); listed in `content/portraits.json` `pilots` (not a dialogue speaker)
- Recorded by: M6-ART-PILOT art session, 2026-11-30

## Request (from the sidecar)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `a1e6d8cd-077e-421b-85a3-a661f3b40224`; sidecar note: “main pass: one call per pilot, Mara's cleaned neutral as style image”. Usage 10 generations; balance 5976.7 → 5966.7; seed 195101563; generation id `336d3345-5952-4ca7-b994-56d825388521`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; colours 16815 → 125 after PixelLab's quantization.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. An androgynous person in their early thirties, deep brown skin, hair shaved at the sides with short black twists on top, a pair of thick-rimmed work goggles pushed up on the forehead, dark eyes. A frontier contract miner and pilot in a worn, practical, patched pressure suit: grey panels with magenta trim, a collar ring, ribbed hoses, a throat comm band. Sharp, sardonic, self-assured expression. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

Generations used for this asset: 10 (from the sidecar `usage`).

## Selection

Short twists over shaved sides, goggles pushed up, grey suit with magenta trim; the most sardonic of the four. 1 to 3 are close alternatives.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background, one connected figure (no stray pixels). Every visible pixel is used as generated (checked over every visible pixel); only the invisible colour values under 4100 fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1× and 3× nearest-neighbour on the space-navy panel by the M6-ART-PILOT art session (contact sheets in `docs/testing/evidence/m6-art-pilot/`): no text, logo, brand or recognizable franchise character noticed; no resemblance to a real person intended or noticed. Not seen in the running game (the pilot-selection screen is built separately). Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
