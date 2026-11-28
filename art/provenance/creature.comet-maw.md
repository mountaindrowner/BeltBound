# creature.comet-maw

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 creature template). Generated from the request sidecars in `art/pixellab/raw/creature.comet-maw/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `creature.comet-maw` (creature-boss, 160×160, top-down facing north, transparent background, pivot at the centre)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Use: the Comet Maw, chapter 5's optional creature boss (masterplan v1.0 §9 boss roster, §10 5.2), in its normal state
- Generated: 2026-11-28T18:47:57.201866+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T18:46:16.45007+00:00
- Raw results (unmodified): `art/pixellab/raw/creature.comet-maw/1.png`, `art/pixellab/raw/creature.comet-maw/2.png`, `art/pixellab/raw/creature.comet-maw/3.png`, `art/pixellab/raw/creature.comet-maw/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/creature.comet-maw/4.png`
- Cleaned: `art/pixellab/clean/creature.comet-maw.png` → compiled by `npm run art:compile` into the sprite atlas (`public/assets/sprites.png`, frame `creature.comet-maw`, registry `sprites["creature.comet-maw"]` with `source: "pixellab"`; generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `1afb210c-f27b-47a4-8474-7598ef32b10f`; sidecar note: "M5-ART-03 pilot: Comet Maw base, generate-image-v2 160x160, game palette colours (33) max 24, style image hull.helix.leviathan (compiled candidate sprite)".

- `image_size`: {"width": 160, "height": 160}
- `no_background`: true
- `target_palette`: 33 colours of `art/style/palette.json` (ramps space-navy, ice-rock, coolant-teal, tessel-trace, quor-violet, ool-mist, steel), name "BELTBORN Pale comet (game palette ramps)", `max_colors` 24
- `style_image`: `hull.helix.leviathan` cropped from the compiled atlas (project art, candidate, 96×150), usage "art style only: pixel density, dark outline, flat shading and detail level of this game's sprites; not the subject"
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `description` (the prompt):

  > Original top-down deep-space creature sprite, facing north, ...<743 chars>

- Response: usage 15.0 generations for the call; seed 406544595; generation id `7d77a148-780c-485c-8b2d-920e976a3934`; billing_usage `{"usd":0.0,"type":"generations","generations":15}`; usage_cost_usd 0.1159 (as reported; billed in subscription generations); colours 19710 → 16 after PixelLab's quantization; account balance 6948.7 → 6923.7 around the call.

Generations used for this asset: 15 (the call's `usage`).

## Selection

Candidate 4 of 4. All four read top-down with the head to the north and use only palette colours (10-13 each). 4 has the strongest boss silhouette: a broad horned head with an open toothed jaw, wing-like ice fins, overlapping cracked ice plates with an opalescent violet sheen and a curled tail of frozen dust; at 93×143 px of body it fills a round collision area better than the slim straight candidates 1 (60 px wide) and 3. Candidate 2 is a body-only serpent with no readable mouth.

## Cleaning

- None: the cleaned file is the raw candidate byte for byte (`cmp` identical). It is 160×160, hard alpha only (0 or 255), 12 colours, every one from `art/style/palette.json` (the request's target palette), the body centred on the pivot (80, 80) (bounding box x 33-126, y 9-152).

## Review

- Looked at 1×, 3× and 4× nearest-neighbour on the game's navy, and in the built game's assets against the Anchor and Kepler backgrounds (evidence in `docs/testing/evidence/m5-art-03/`): no text, logo or recognizable franchise creature noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document has none. That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
