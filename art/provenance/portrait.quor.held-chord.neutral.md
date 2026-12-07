# portrait.quor.held-chord.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.quor.held-chord.neutral/` and the charge ledger `docs/testing/evidence/m7-art-01/ledger-b.jsonl`; nothing here is invented beyond what they and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.quor.held-chord.neutral` (npc-portrait, 96×112, transparent background; speaker Held-Chord (working name; Quor tuner, keeper of the Ninth sigil sanctum, `station.drift.ninth`), expression `neutral`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M7-ART-01 sub-batch B, manifest `art/pixellab/manifest-m7-art-01b.json` (written and committed before the first call; owner approval 2026-12-07, batch cap 800 subscription generations, this sub-batch at most 380)
- Use: a new character portrait, in the game since M7-ART-01 wiring (owner: into the game, 2026-12-07): mapped in `content/portraits.json` as speaker `Held-Chord`, the Ninth's keeper (its Keeper tab shows the face).
- Generated: 2026-12-07T21:52:47.527107+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-12-07T21:52:53.929847+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.quor.held-chord.neutral/1.png`, `art/pixellab/raw/portrait.quor.held-chord.neutral/2.png`, `art/pixellab/raw/portrait.quor.held-chord.neutral/3.png`, `art/pixellab/raw/portrait.quor.held-chord.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.quor.held-chord.neutral/2.png`
- Cleaned: `art/pixellab/clean/portrait.quor.held-chord.neutral.png` → served as `public/assets/portraits/portrait.quor.held-chord.neutral.png` by `npm run art:compile` (generated output, not committed). It sat in `art/pixellab/clean/unwired/` (not compiled) until the owner put it into the game on 2026-12-07; moved unchanged.
- Recorded by: M7-ART-01 sub-batch B art session, 2026-12-07

## Requests (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `9e725430-a446-4e21-b696-57daf5e743be`; sidecar note: "M7-ART-01 sub-batch B: Held-Chord portrait base (working name), Mara's cleaned neutral as style image, Prism-Under-Rain and the Quor plate as species references".

- `image_size`: {"width": 96, "height": 112}; `no_background`: true; `target_palette`: {"max_colors": 32}
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png`, usage "art style only: pixel density, outline, shading and detail level of this portrait series"; `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `reference_images`: `art/pixellab/clean/portrait.quor.prism-under-rain.neutral.png` (96×112), usage "Quor species anatomy and material only: faceted translucent violet crystal body and head, glowing pale cyan eye facets. Draw a different, older individual with a different head shape and outfit."
- `reference_images`: `art/pixellab/clean/plate.quor.png` (128×128), usage "Quor species anatomy and material only: violet crystal body. Draw a different individual."
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. An original Quor alien, clearly not human, an older individual: a silicon crystalline person whose head and broad shoulders are heavy faceted crystal, deep violet in the shadows to pale lilac on the lit facets, the crystal a little clouded and milky with age, two old hairline cracks mended with small steel staples. The head is a broad low crown of short blunt crystal prisms, wider than tall, with two softly glowing pale cyan eye facets, no hair, no ears, no nose and no mouth. A steady even band of pale lilac light glows inside the chest like a held note. A tuner and shopkeeper: a heavy charcoal canvas work apron with tool loops, a steel jeweller's loupe on a hinged arm over one eye facet with a tiny teal indicator light, a long slim steel tuning fork in a holster on the apron strap, a small round steel gauge with a teal face clipped to the strap. Calm, attentive, patient and exact. Not a rock golem, not a gemstone on a human. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10 generations for the call (`billing_usage` {"usd": 0.0, "type": "generations", "generations": 10}); seed 1572718616; generation id `76d35100-a557-446b-af11-d860d04fd8c5`; usage_cost_usd 0.0807 (as reported; billed in subscription generations); colours 17103 → 127 after PixelLab's quantization; account balance 4739.1 → 4704.1 around the call (the account is shared with sub-batch A, which ran at the same time, so a drop can include its calls).

Generations used for this asset: 10 (sum of the per-call `billing_usage` in the sidecars).

## Selection

Candidate 2 of 4. All four give a broad low crown of blunt prisms (clearly not Prism-Under-Rain's tall crown) and the charcoal apron; 2 and 4 have the steel loupe with its teal light over the right eye facet, 1 and 3 the staples and the teal gauge instead. 2 wins over 4 on the apron detail (buckle, tool loops) and a cleaner faceted jaw. As with Prism-Under-Rain, the face keeps a humanoid layout (nose ridge, mouth seam) although the prompt asked for none: a point for the owner. The tuning fork asked for is not visible.

## Cleaning

- None to the visible pixels: the cleaned file is the raw candidate pixel for pixel; only the invisible colour under fully transparent pixels was set to 0,0,0,0. It is 96×112, hard alpha only, 32 colours (the request's 32-colour cap), transparent background; bounding box x 0-95, y 5-111.

## Review

- Looked at 1× and 3× on the review sheet `docs/testing/evidence/m7-art-01/portraits-sheet.png` by the M7-ART-01 sub-batch B session; not checked in the running game (it is not wired to any speaker). No text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: into the game, 2026-12-07 (`docs/production/ART_REVIEW.md`). Not marked approved: still a candidate.
- Wiring look (2026-12-07): seen in the production build on the Ninth's Keeper tab (list crop and full portrait), headless Chromium at 844×390 and 1280×720, no console errors. Browser emulation, not a device.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
