# portrait.pilot.13.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.pilot.13.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.pilot.13.neutral` (player-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M6-ART-PILOT addendum B, manifest `art/pixellab/manifest-m6-art-pilot.json` `addendumB` (written and committed before generation; it records the owner's extension of 2026-11-30, "10 men and 10 women; 8 more within the remaining 80 of the 200 cap")
- Manifest note: player pilot option 13: man, masculine, late twenties, East Asian, short spiky black hair, tape across the nose
- Generated: 2026-11-30T20:20:54.101014+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-30T20:21:00.784476+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.pilot.13.neutral/1.png`, `art/pixellab/raw/portrait.pilot.13.neutral/2.png`, `art/pixellab/raw/portrait.pilot.13.neutral/3.png`, `art/pixellab/raw/portrait.pilot.13.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.pilot.13.neutral/2.png` (candidate 2 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.pilot.13.neutral.png` → served as `public/assets/portraits/portrait.pilot.13.neutral.png` by `npm run art:compile` (generated output, not committed); listed in `content/portraits.json` `pilots` (not a dialogue speaker)
- Recorded by: M6-ART-PILOT addendum B art session, 2026-11-30

## Request (from the sidecar)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `303c02cc-f8cf-40b5-9e9a-aa9b883de61b`; sidecar note: “addendum B (owner: 10 men and 10 women): one call per pilot, Mara's cleaned neutral as style image”. Usage 10 generations; balance 5966.7 → 5956.7; seed 1170993765; generation id `89c29919-a5a3-4b95-af86-ce5f936aba3f`; billing_usage `{"usd": 0.0, "type": "generations", "generations": 10}`; colours 12175 → 112 after PixelLab's quantization.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. A man in his late twenties, East Asian, light warm skin, short spiky black hair, a strip of white tape across the bridge of his nose, light stubble along a firm jaw, dark eyes. A frontier contract miner and pilot in a worn, practical, patched pressure suit: off-white and brick-red panels with scuffs, a collar ring, a ribbed hose at the shoulder. Alert, cocky half-grin. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

Generations used for this asset: 10 (from the sidecar `usage`).

## Selection

Spiky black hair, the tape across the nose and stubble read at 1x; off-white and brick-red suit with a ribbed hose; a cocky grin; framing and angle match the set. Rejected: 1 raises a hand to the neck; 3 turns too far towards profile; 4 is cropped much closer than the set (bigger head).

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background, one connected figure (no stray pixels). Every visible pixel is used as generated (checked over every visible pixel); only the invisible colour values under 4163 fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1×, 3× and 4× nearest-neighbour on the space-navy panel by the M6-ART-PILOT addendum B art session (contact sheets `docs/testing/evidence/m6-art-pilot/pilots-20-chosen.png` and `pilots-b-candidates.png`): no text, logo, brand or recognizable franchise character noticed in the pick; no resemblance to a real person intended or noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
