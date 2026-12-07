# portrait.human.freeport-broker.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.human.freeport-broker.neutral/` and the charge ledger `docs/testing/evidence/m7-art-01/ledger-b.jsonl`; nothing here is invented beyond what they and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.human.freeport-broker.neutral` (npc-portrait, 96×112, transparent background; speaker the Freeport broker (working name; the Workshop pointer line in `content/sigils.json` at `station.drift.freeport`), expression `neutral`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M7-ART-01 sub-batch B, manifest `art/pixellab/manifest-m7-art-01b.json` (written and committed before the first call; owner approval 2026-12-07, batch cap 800 subscription generations, this sub-batch at most 380)
- Use: a new character portrait, in the game since M7-ART-01 wiring (owner: into the game, 2026-12-07): mapped in `content/portraits.json` as speaker `Freeport broker` (the Workshop's sigil pointer line, `content/sigils.json`).
- Generated: 2026-12-07T21:54:47.958817+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-12-07T21:54:54.312086+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.human.freeport-broker.neutral/1.png`, `art/pixellab/raw/portrait.human.freeport-broker.neutral/2.png`, `art/pixellab/raw/portrait.human.freeport-broker.neutral/3.png`, `art/pixellab/raw/portrait.human.freeport-broker.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.human.freeport-broker.neutral/1.png`
- Cleaned: `art/pixellab/clean/portrait.human.freeport-broker.neutral.png` → served as `public/assets/portraits/portrait.human.freeport-broker.neutral.png` by `npm run art:compile` (generated output, not committed). It sat in `art/pixellab/clean/unwired/` (not compiled) until the owner put it into the game on 2026-12-07; moved unchanged.
- Recorded by: M7-ART-01 sub-batch B art session, 2026-12-07

## Requests (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `5755bb22-f9cb-4538-8330-24dec3a40156`; sidecar note: "M7-ART-01 sub-batch B: Freeport broker portrait base (working name), Mara's cleaned neutral as style image".

- `image_size`: {"width": 96, "height": 112}; `no_background`: true; `target_palette`: {"max_colors": 32}
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png`, usage "art style only: pixel density, outline, shading and detail level of this portrait series"; `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. A human woman in her late fifties, warm brown skin, close-cropped grey hair shaved short at the sides, sharp dark eyes with deep laugh lines, a knowing half smile. A broker in a scrappy free port built from borrowed hulls: a patched quilted jacket sewn together from mismatched ship upholstery panels in faded red, mustard and teal, held with rivets and big visible stitches, a bundle of paper cargo tags clipped to the lapel, a stylus tucked behind one ear, one earring made from a small hex bolt, the corner of a scuffed data slate held at her shoulder. Shrewd, amused expression of a trader who already knows the price. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10 generations for the call (`billing_usage` {"usd": 0.0, "type": "generations", "generations": 10}); seed 366868489; generation id `78352bd0-0893-4888-8186-c0426cd30f17`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 17464 → 121 after PixelLab's quantization; account balance 4704.1 → 4694.1 around the call (the account is shared with sub-batch A, which ran at the same time, so a drop can include its calls).

Generations used for this asset: 10 (sum of the per-call `billing_usage` in the sidecars).

## Selection

Candidate 1 of 4. The patched red, mustard and teal jacket with rivets and big stitches, the paper tags on the lapel, the stylus behind the ear, the hex-bolt earring and the slate held at the shoulder all read; a shrewd half smile. The hair came out slicked back rather than close-cropped in all four. 3 is a close alternative (slate held lower).

## Cleaning

- None to the visible pixels: the cleaned file is the raw candidate pixel for pixel; only the invisible colour under fully transparent pixels was set to 0,0,0,0. It is 96×112, hard alpha only, 32 colours (the request's 32-colour cap), transparent background; bounding box x 0-95, y 4-107.

## Review

- Looked at 1× and 3× on the review sheet `docs/testing/evidence/m7-art-01/portraits-sheet.png` by the M7-ART-01 sub-batch B session; not checked in the running game (it is not wired to any speaker). No text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: into the game, 2026-12-07 (`docs/production/ART_REVIEW.md`). Not marked approved: still a candidate.
- Wiring look (2026-12-07): not seen in the running game (no line uses this expression yet, or no content uses this speaker yet).
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
