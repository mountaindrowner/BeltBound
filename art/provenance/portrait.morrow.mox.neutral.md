# portrait.morrow.mox.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.morrow.mox.neutral/` and the charge ledger `docs/testing/evidence/m7-art-01/ledger-b.jsonl`; nothing here is invented beyond what they and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.morrow.mox.neutral` (npc-portrait, 96×112, transparent background; speaker Mox (working id; Morrow auctioneer from masterplan v1.1 §3 recurring alien cast; no Mox content in the game yet), expression `neutral`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M7-ART-01 sub-batch B, manifest `art/pixellab/manifest-m7-art-01b.json` (written and committed before the first call; owner approval 2026-12-07, batch cap 800 subscription generations, this sub-batch at most 380)
- Use: a new character portrait, in the game since M7-ART-01 wiring (owner: into the game, 2026-12-07): mapped in `content/portraits.json` as speaker `Mox` (working name), mapped ready for content that does not exist yet.
- Generated: 2026-12-07T21:58:50.260815+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-12-07T21:58:56.819942+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.morrow.mox.neutral/1.png`, `art/pixellab/raw/portrait.morrow.mox.neutral/2.png`, `art/pixellab/raw/portrait.morrow.mox.neutral/3.png`, `art/pixellab/raw/portrait.morrow.mox.neutral/4.png`, `art/pixellab/raw/portrait.morrow.mox.neutral/5.png`, `art/pixellab/raw/portrait.morrow.mox.neutral/6.png`, `art/pixellab/raw/portrait.morrow.mox.neutral/7.png`, `art/pixellab/raw/portrait.morrow.mox.neutral/8.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.morrow.mox.neutral/8.png`
- Cleaned: `art/pixellab/clean/portrait.morrow.mox.neutral.png` → served as `public/assets/portraits/portrait.morrow.mox.neutral.png` by `npm run art:compile` (generated output, not committed). It sat in `art/pixellab/clean/unwired/` (not compiled) until the owner put it into the game on 2026-12-07; moved unchanged.
- Recorded by: M7-ART-01 sub-batch B art session, 2026-12-07

## Requests (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `cce6c6ed-85f8-4157-b5a6-4340917d3992`; sidecar note: "M7-ART-01 sub-batch B: Mox (Morrow auctioneer, working id) portrait base, Mara's cleaned neutral as style image, the Morrow plate as species reference".

- `image_size`: {"width": 96, "height": 112}; `no_background`: true; `target_palette`: {"max_colors": 32}
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png`, usage "art style only: pixel density, outline, shading and detail level of this portrait series"; `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `reference_images`: `art/pixellab/clean/plate.morrow.png` (128×128), usage "Morrow species anatomy only: dusky violet-grey fur, very long upright ears, large round reflective eyes, dark hood. Draw a different individual as a head and shoulders bust."
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. An original Morrow alien, clearly not human: a nocturnal burrowing person with short dusky violet-grey fur, two very long upright ears rising through slits in a dark charcoal hood, a short blunt muzzle with small whiskers, and very large round dark eyes with bright reflective eyeshine catching the light. An auctioneer who runs a sale from a dark station: a dark hooded cloak fastened with a small brass clasp, a high collar hung with many tiny paper warranty tags on strings, a small brass auction gavel tucked in the collar. The lower face half in shadow under the hood, the eyes glinting. Still and watchful, quietly amused; a little uncanny but gentle, not menacing, not horror. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10 generations for the call (`billing_usage` {"usd": 0.0, "type": "generations", "generations": 10}); seed 1685417975; generation id `100ee065-903a-45c0-8123-122737c3678c`; usage_cost_usd 0.0806 (as reported; billed in subscription generations); colours 8470 → 113 after PixelLab's quantization; account balance 4659.1 → 4649.1 around the call (the account is shared with sub-batch A, which ran at the same time, so a drop can include its calls).

Call (5.png, 6.png, 7.png, 8.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `3f8e49d2-e5f8-4cde-815c-636ad3cf17b4`; sidecar note: "M7-ART-01 sub-batch B: Mox (Morrow auctioneer, working id) portrait base, Mara's cleaned neutral as style image, the Morrow plate as species reference; reroll: the first call read as a cute cartoon rabbit".

- `image_size`: {"width": 96, "height": 112}; `no_background`: true; `target_palette`: {"max_colors": 32}
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png`, usage "art style only: pixel density, outline, shading and detail level of this portrait series"; `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `reference_images`: `art/pixellab/clean/plate.morrow.png` (128×128), usage "Morrow species anatomy only: dusky violet-grey fur, very long upright ears, large round reflective eyes, dark hood. Draw a different individual as a head and shoulders bust."
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. An original Morrow alien, clearly not human: a nocturnal burrowing person with short dusky violet-grey fur, two very long upright ears rising through slits in a dark charcoal hood, a short blunt muzzle with small whiskers, and very large round dark eyes with bright reflective eyeshine catching the light. An auctioneer who runs a sale from a dark station: a dark hooded cloak fastened with a small brass clasp, a high collar hung with many tiny paper warranty tags on strings, a small brass auction gavel tucked in the collar. A lean narrow face, not a cute cartoon bunny: the face deep in the shadow of the hood, the big eyes catching the light with pale silver reflective eyeshine like a night animal, an unblinking steady stare, a very faint small smile. Still, watchful and a little uncanny, but gentle and courteous, not menacing, not horror. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10 generations for the call (`billing_usage` {"usd": 0.0, "type": "generations", "generations": 10}); seed 731341735; generation id `685a3e2b-be21-4860-a7f8-8505a19e6c7c`; usage_cost_usd 0.0813 (as reported; billed in subscription generations); colours 8318 → 116 after PixelLab's quantization; account balance 4614.1 → 4604.1 around the call (the account is shared with sub-batch A, which ran at the same time, so a drop can include its calls).

Generations used for this asset: 20 (sum of the per-call `billing_usage` in the sidecars).

## Selection

Candidate 8 of 8, from the second call. The first call (1-4) read as a cute cartoon rabbit; the second asked for a lean face deep in the hood, eyeshine and a steady stare, and came out only a little less cute (the species plate, `plate.morrow`, is cute too, and the reference pulls that way). 8 has the warranty tags on strings, the brass gavel at the collar, both ears upright through the hood and a sly closed-mouth smile that fits an auctioneer. The uncanny side is carried by the `dark` expression. Candidate 1 is the alternative (gavel across the chest, bigger glossier eyes).

## Cleaning

- None to the visible pixels: the cleaned file is the raw candidate pixel for pixel; only the invisible colour under fully transparent pixels was set to 0,0,0,0. It is 96×112, hard alpha only, 32 colours (the request's 32-colour cap), transparent background; bounding box x 5-90, y 1-107.

## Review

- Looked at 1× and 3× on the review sheet `docs/testing/evidence/m7-art-01/portraits-sheet.png` by the M7-ART-01 sub-batch B session; not checked in the running game (it is not wired to any speaker). No text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: into the game, 2026-12-07 (`docs/production/ART_REVIEW.md`). Not marked approved: still a candidate.
- Wiring look (2026-12-07): not seen in the running game (no line uses this expression yet, or no content uses this speaker yet).
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
