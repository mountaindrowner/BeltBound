# portrait.human.chantry-priest.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.human.chantry-priest.neutral/` and the charge ledger `docs/testing/evidence/m7-art-01/ledger-b.jsonl`; nothing here is invented beyond what they and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.human.chantry-priest.neutral` (npc-portrait, 96×112, transparent background; speaker a Chantry priest (working name; the Chantry concept, `docs/design/magitech/chantry/README.md`), expression `neutral`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M7-ART-01 sub-batch B, manifest `art/pixellab/manifest-m7-art-01b.json` (written and committed before the first call; owner approval 2026-12-07, batch cap 800 subscription generations, this sub-batch at most 380)
- Use: a new character portrait, in the game since M7-ART-01 wiring (owner: into the game, 2026-12-07): mapped in `content/portraits.json` as speaker `Chantry priest` (working name), mapped ready for content that does not exist yet.
- Generated: 2026-12-07T21:57:47.143839+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-12-07T21:57:53.723353+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.human.chantry-priest.neutral/1.png`, `art/pixellab/raw/portrait.human.chantry-priest.neutral/2.png`, `art/pixellab/raw/portrait.human.chantry-priest.neutral/3.png`, `art/pixellab/raw/portrait.human.chantry-priest.neutral/4.png`, `art/pixellab/raw/portrait.human.chantry-priest.neutral/5.png`, `art/pixellab/raw/portrait.human.chantry-priest.neutral/6.png`, `art/pixellab/raw/portrait.human.chantry-priest.neutral/7.png`, `art/pixellab/raw/portrait.human.chantry-priest.neutral/8.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.human.chantry-priest.neutral/6.png`
- Cleaned: `art/pixellab/clean/portrait.human.chantry-priest.neutral.png` → served as `public/assets/portraits/portrait.human.chantry-priest.neutral.png` by `npm run art:compile` (generated output, not committed). It sat in `art/pixellab/clean/unwired/` (not compiled) until the owner put it into the game on 2026-12-07; moved unchanged.
- Recorded by: M7-ART-01 sub-batch B art session, 2026-12-07

## Requests (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `59b39c15-2ebe-483d-9e32-f69c38d8e128`; sidecar note: "M7-ART-01 sub-batch B: Chantry priest portrait base (working name), Mara's cleaned neutral as style image".

- `image_size`: {"width": 96, "height": 112}; `no_background`: true; `target_palette`: {"max_colors": 32}
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png`, usage "art style only: pixel density, outline, shading and detail level of this portrait series"; `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. A human man in his sixties, weathered light olive skin, shaven head, a short neat white beard, calm deep-set grey eyes. A cyber priest of the Chantry, an order that tunes crystal by hand: a deep plum robe with the hood pushed back, over it a high mantle collar carved from ancient silver-grey wood with visible grain and knots, violet sigils carved into the wood with thin glowing cyan circuit lines running in the same grooves, a faceted violet crystal set in a brass clasp at the chest, a fine line of cyan circuitry inlaid along one temple ending in a small brass-ringed crystal lens over the right eye, a tiny brass censer on a short chain at the shoulder. Mostly old wood and crystal, a little brass and circuitry. Serene, gentle, composed expression. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10 generations for the call (`billing_usage` {"usd": 0.0, "type": "generations", "generations": 10}); seed 758265384; generation id `90175f4d-5a12-418a-a09e-4b2b9113afb2`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 16945 → 127 after PixelLab's quantization; account balance 4694.1 → 4659.1 around the call (the account is shared with sub-batch A, which ran at the same time, so a drop can include its calls).

Call (5.png, 6.png, 7.png, 8.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `7da9e6e2-2222-4650-b97f-b7c9ba91ffb1`; sidecar note: "M7-ART-01 sub-batch B: Chantry priest portrait base (working name), Mara's cleaned neutral as style image; reroll: the first call drew a greenish skin tone".

- `image_size`: {"width": 96, "height": 112}; `no_background`: true; `target_palette`: {"max_colors": 32}
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png`, usage "art style only: pixel density, outline, shading and detail level of this portrait series"; `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. A human man in his sixties, weathered warm tan skin with a ruddy undertone, shaven head, a short neat white beard, calm deep-set grey eyes. A cyber priest of the Chantry, an order that tunes crystal by hand: a deep plum robe with the hood pushed back, over it a high mantle collar carved from ancient silver-grey wood with visible grain and knots, violet sigils carved into the wood with thin glowing cyan circuit lines running in the same grooves, a faceted violet crystal set in a brass clasp at the chest, a fine line of cyan circuitry inlaid along one temple ending in a small brass-ringed crystal lens over the right eye, a tiny brass censer on a short chain at the shoulder. Mostly old wood and crystal, a little brass and circuitry. Serene, gentle, composed expression. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10 generations for the call (`billing_usage` {"usd": 0.0, "type": "generations", "generations": 10}); seed 862362515; generation id `139ce762-6eea-45f6-91ae-f10f2f210e5a`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 19248 → 126 after PixelLab's quantization; account balance 4649.1 → 4614.1 around the call (the account is shared with sub-batch A, which ran at the same time, so a drop can include its calls).

Generations used for this asset: 20 (sum of the per-call `billing_usage` in the sidecars).

## Selection

Candidate 6 of 8, from the second call. The first call (1-4) drew a greenish olive skin that read as ill; the second asked for warm tan skin. 6 has every Chantry element: the silver old-wood mantle with grain and violet carved sigils, a violet crystal in a brass clasp, cyan circuit lines on the temple ending in a brass-ringed lens over the right eye, the plum robe. 7 is the alternative (censer and cyan lines in the wood, but no lens or temple circuitry).

## Cleaning

- None to the visible pixels: the cleaned file is the raw candidate pixel for pixel; only the invisible colour under fully transparent pixels was set to 0,0,0,0. It is 96×112, hard alpha only, 32 colours (the request's 32-colour cap), transparent background; bounding box x 0-95, y 3-107.

## Review

- Looked at 1× and 3× on the review sheet `docs/testing/evidence/m7-art-01/portraits-sheet.png` by the M7-ART-01 sub-batch B session; not checked in the running game (it is not wired to any speaker). No text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: into the game, 2026-12-07 (`docs/production/ART_REVIEW.md`). Not marked approved: still a candidate.
- Wiring look (2026-12-07): not seen in the running game (no line uses this expression yet, or no content uses this speaker yet).
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
