# portrait.pilot.20.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.pilot.20.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.pilot.20.neutral` (player-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M6-ART-PILOT addendum B, manifest `art/pixellab/manifest-m6-art-pilot.json` `addendumB` (written and committed before generation; it records the owner's extension of 2026-11-30, "10 men and 10 women; 8 more within the remaining 80 of the 200 cap")
- Manifest note: player pilot option 20: woman, feminine, mid-forties, South Asian, long thick braid over one shoulder, gold nose stud
- Generated: 2026-11-30T20:29:11.336697+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-30T20:29:17.602367+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.pilot.20.neutral/1.png`, `art/pixellab/raw/portrait.pilot.20.neutral/2.png`, `art/pixellab/raw/portrait.pilot.20.neutral/3.png`, `art/pixellab/raw/portrait.pilot.20.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.pilot.20.neutral/4.png` (candidate 4 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.pilot.20.neutral.png` → served as `public/assets/portraits/portrait.pilot.20.neutral.png` by `npm run art:compile` (generated output, not committed); listed in `content/portraits.json` `pilots` (not a dialogue speaker)
- Recorded by: M6-ART-PILOT addendum B art session, 2026-11-30

## Request (from the sidecar)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `bccd8260-49a8-49a1-9439-c37d168e2f50`; sidecar note: “addendum B (owner: 10 men and 10 women): one call per pilot, Mara's cleaned neutral as style image”. Usage 10 generations; balance 5896.7 → 5886.7; seed 1818234961; generation id `932eca93-a6bf-4cc7-83fc-7f21c5d042fc`; billing_usage `{"usd": 0.0, "type": "generations", "generations": 10}`; colours 11543 → 117 after PixelLab's quantization.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. A woman in her mid-forties, South Asian, warm brown skin, long thick black hair in a single braid falling forward over one shoulder, a small gold nose stud, dark eyes with faint smile lines. A frontier contract miner and pilot in a worn, practical, patched pressure suit: deep purple and grey panels, a collar ring, a hose at the shoulder. Calm, warm, self-possessed expression. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

Generations used for this asset: 10 (from the sidecar `usage`).

## Selection

The single thick braid over the shoulder, the gold nose stud and smile lines read at 1x; deep purple suit with olive straps. Rejected: 1 and 3 have letter-like marks on the chest (text); 2 has a letter-like shoulder patch.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background, one connected figure (no stray pixels). Every visible pixel is used as generated (checked over every visible pixel); only the invisible colour values under 3715 fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1×, 3× and 4× nearest-neighbour on the space-navy panel by the M6-ART-PILOT addendum B art session (contact sheets `docs/testing/evidence/m6-art-pilot/pilots-20-chosen.png` and `pilots-b-candidates.png`): no text, logo, brand or recognizable franchise character noticed in the pick; no resemblance to a real person intended or noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
