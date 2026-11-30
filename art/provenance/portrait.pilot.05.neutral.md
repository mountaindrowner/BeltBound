# portrait.pilot.05.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.pilot.05.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.pilot.05.neutral` (player-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M6-ART-PILOT, manifest `art/pixellab/manifest-m6-art-pilot.json` (written and committed before generation; it records the owner's approval of 2026-11-30, "12 player portraits, cap 200")
- Manifest note: player pilot option 05: man, masculine, mid-fifties, grey-streaked beard, neck tattoo
- Generated: 2026-11-30T19:49:09.818704+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-30T19:49:16.228626+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.pilot.05.neutral/1.png`, `art/pixellab/raw/portrait.pilot.05.neutral/2.png`, `art/pixellab/raw/portrait.pilot.05.neutral/3.png`, `art/pixellab/raw/portrait.pilot.05.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.pilot.05.neutral/1.png` (candidate 1 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.pilot.05.neutral.png` → served as `public/assets/portraits/portrait.pilot.05.neutral.png` by `npm run art:compile` (generated output, not committed); listed in `content/portraits.json` `pilots` (not a dialogue speaker)
- Recorded by: M6-ART-PILOT art session, 2026-11-30

## Request (from the sidecar)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `4b064a3a-c29c-465a-92cc-e99f717ae23c`; sidecar note: “main pass: one call per pilot, Mara's cleaned neutral as style image”. Usage 10 generations; balance 6046.7 → 6036.7; seed 1484687319; generation id `4278d7d3-c87a-4f20-85dd-8c43101831dd`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; colours 15089 → 119 after PixelLab's quantization.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. A man in his mid-fifties, medium brown skin, thick black hair streaked with grey combed back, a short grey-streaked beard, a faded dark geometric line tattoo on the side of his neck, heavy-lidded brown eyes. A frontier contract miner and pilot in a worn, practical, patched pressure suit: ochre-yellow and grey panels, a thick bolted collar ring, a chest hose clip. Patient, weary, kind expression. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

Generations used for this asset: 10 (from the sidecar `usage`).

## Selection

Grey-streaked hair and beard, the faint neck tattoo shows above the collar, ochre suit; patient, weary look. 2 and 3 are close alternatives; 4 has no tattoo visible.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background, one connected figure (no stray pixels). Every visible pixel is used as generated (checked over every visible pixel); only the invisible colour values under 4024 fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1× and 3× nearest-neighbour on the space-navy panel by the M6-ART-PILOT art session (contact sheets in `docs/testing/evidence/m6-art-pilot/`): no text, logo, brand or recognizable franchise character noticed; no resemblance to a real person intended or noticed. Not seen in the running game (the pilot-selection screen is built separately). Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
