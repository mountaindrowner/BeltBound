# portrait.ool.auntie.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.ool.auntie.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.ool.auntie.neutral` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-03 part 2, manifest `art/pixellab/manifest-m5-art-03.json` section `part2` (written and committed before generation; it records the owner's approval of this batch on 2026-11-28, the batch cap of 600 subscription generations and part 2's limit of 300)
- Manifest note: Auntie Ool: Ool navigator to the Choir of Routes at Procession Watch; has adopted four hundred and eleven captains; long pauses are respect; advice half wrong, routes all true. Masterplan: floating gas-sac beings with ribbons and breathing harnesses
- Generated: 2026-11-28T19:39:41.268636+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-11-28T19:39:47.562452+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.ool.auntie.neutral/1.png`, `art/pixellab/raw/portrait.ool.auntie.neutral/2.png`, `art/pixellab/raw/portrait.ool.auntie.neutral/3.png`, `art/pixellab/raw/portrait.ool.auntie.neutral/4.png`, `art/pixellab/raw/portrait.ool.auntie.neutral/5.png`, `art/pixellab/raw/portrait.ool.auntie.neutral/6.png`, `art/pixellab/raw/portrait.ool.auntie.neutral/7.png`, `art/pixellab/raw/portrait.ool.auntie.neutral/8.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.ool.auntie.neutral/8.png` (candidate 4 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.ool.auntie.neutral.png` → served as `public/assets/portraits/portrait.ool.auntie.neutral.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 2 art session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `3e3faacd-74f8-40d2-8ff2-b863d146e6a9`; sidecar note: “M5-ART-03 part 2: portrait base, portrait.human.mara.neutral as style image”.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. An original Ool alien: a floating gas-sac being with no legs, its body and head one large soft rounded gas sac of pale lilac and mauve with faint darker veins and a pearly highlight at the upper left, a gentle wide face low on the sac with small kind dark eyes under heavy drooping lids and a small soft mouth, fine trailing ribbon tendrils of lavender and cream hanging below, and a fitted brass and leather breathing harness strapped around the sac with a small brass breathing valve and a short curled breathing tube. An elderly, grandmotherly navigator of a choir of star-route singers: a long knitted shawl of dusty rose and plum draped over the harness straps, small round brass-rimmed spectacles, a string of small brass route beads hanging from the harness. Warm, patient, slow and kindly expression. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10.0 generations for the call; seed 190967670; generation id `c5391441-e0e0-4402-b5fb-fad229706e17`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0804 (as reported; billed in subscription generations); colours 19179 → 127 after PixelLab's quantization; account balance 6827.7 → 6817.7 subscription generations around the call.

Call (5.png, 6.png, 7.png, 8.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `d9cf862e-7a03-4c45-a17f-017d540ab24f`; sidecar note: “M5-ART-03 part 2: portrait base reroll (manifest part2 reroll prompt), portrait.human.mara.neutral as style image”.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. An original Ool alien, clearly not human: a floating gas-sac being with no legs, no neck, no nose, no ears and no hair. Its body and head are one large soft rounded translucent gas sac of pale lilac and mauve like a balloon or a jellyfish bell, with faint darker veins and a pearly highlight at the upper left. A simple gentle face low on the front of the sac: two small round kind dark eyes under heavy drooping lids and a small soft mouth line, nothing else. Many fine trailing ribbon tendrils of lavender and cream hang from under the sac and are clearly visible in the lower part of the frame. A fitted brass and leather breathing harness of thin straps across the sac with a small brass breathing valve and a short curled breathing tube. An elderly, grandmotherly navigator of a choir of star-route singers: small round brass-rimmed spectacles perched on the sac, a knitted shawl of dusty rose draped over the harness straps, a string of small brass route beads hanging from the harness. Warm, patient, slow and kindly expression. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10.0 generations for the call; seed 218568895; generation id `0932d5b6-edbe-4f06-8dac-350e9808515e`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0804 (as reported; billed in subscription generations); colours 16950 → 128 after PixelLab's quantization; account balance 6807.7 → 6797.7 subscription generations around the call.

Generations used for this asset: 20 (sum of the per-call `usage` in the sidecars).

## Selection

From the reroll (5-8): the first call (1-4) drew a wrinkled human grandmother's face, nose and cheeks on a balloon, so the Ool read as a human head. The reroll gives a translucent jellyfish-like gas sac with trailing ribbon tendrils, the harness strap with its brass valve and curled breathing tube, round spectacles, a dusty-rose knitted shawl and brass route beads. Candidate 8 has the clearest eyes behind the spectacles and the warmest smile at 1×. The other candidates stay in raw/ as alternatives.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background. Every visible pixel is used as generated (checked over every pixel); only the invisible colour values under 4046 fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1×, 3× and 4× and in the built game by the M5-ART-03 part 2 art session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
