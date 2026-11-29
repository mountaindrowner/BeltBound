# portrait.quor.prism-under-rain.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.quor.prism-under-rain.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.quor.prism-under-rain.neutral` (npc-portrait, 96×112, transparent background; speaker "Prism-Under-Rain", expression `neutral`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-04 part 2, manifest `art/pixellab/manifest-m5-art-04.json` section `part2` (written and committed before the first call of this part; owner approval 2026-11-28, batch cap 700 subscription generations, 504 left after part 1, this part at most 280)
- Manifest note: Quor resonance miner at the Silent Vault (dialogue.prism-under-rain.vault; recurring alien cast: calls ore deposits poetry, identifies hidden resonance pockets). Masterplan and content/species.json: silicon crystalline people with shifting internal light; resonance is speech. Colour direction: the quor-violet ramp (#59458A, #8770C1, #BBA5E5, #F1D9FF) with pale cyan inner light. The falling rain-like streaks of light, the tuning fork and the mining harness are this batch's art choice for the owner to confirm.
- Generated: 2026-11-29T00:15:45.969154+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-29T00:15:02.127392+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.quor.prism-under-rain.neutral/1.png`, `art/pixellab/raw/portrait.quor.prism-under-rain.neutral/2.png`, `art/pixellab/raw/portrait.quor.prism-under-rain.neutral/3.png`, `art/pixellab/raw/portrait.quor.prism-under-rain.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.quor.prism-under-rain.neutral/1.png`
- Cleaned: `art/pixellab/clean/portrait.quor.prism-under-rain.neutral.png` → served as `public/assets/portraits/portrait.quor.prism-under-rain.neutral.png` by `npm run art:compile` (generated output, not committed); `content/portraits.json` maps the speaker "Prism-Under-Rain" to `portrait.quor.prism-under-rain` (expressions neutral, listening, resonant; face centre [60, 48])
- Recorded by: M5-ART-04 part 2 session, 2026-11-29

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `723d5909-4a60-4b0a-99d7-8ed5a37e19c0`; sidecar note: "M5-ART-04 part 2: Prism-Under-Rain portrait base, portrait.human.mara.neutral as style image".

- `image_size`: {"width": 96, "height": 112}
- `no_background`: true
- `target_palette`: {"max_colors": 32}
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (project art, candidate, 96×112), usage "art style only: pixel density, outline, shading and detail level of this portrait series"
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `description` (the prompt) (the sidecar keeps the first 60 characters, "Original high-end 16-bit sci-fi RPG pixel art portrait, true...<1336 chars>"; the full text sent is the manifest's, quoted here):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. An original Quor alien, clearly not human: a silicon crystalline person whose head and shoulders are made of faceted translucent violet crystal, smooth angular planes and sharp clean edges, deep violet in the shadows to pale lilac on the lit facets. The head is a tall cluster of crystal prisms, with two softly glowing pale cyan eye facets and no nose, no ears, no hair and no mouth, only a thin bright seam where a mouth would be. Inside the crystal a shifting inner light glows: soft bands of pale lilac and cyan light, and thin falling streaks of light like rain running down inside the body. A resonance miner: a worn ochre leather mining harness with brass buckles over the crystal shoulders, a small brass tuning fork hooked to a strap, a few tiny crystal chips caught in the straps. Calm, attentive, gentle and thoughtful expression. Not a rock golem, not a gemstone on a human. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10.0 generations for the call; seed 1106549558; generation id `8f9492aa-9342-454d-b0c7-310887af78c8`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 19340 → 128 after PixelLab's quantization; account balance 6511.7 → 6501.7 around the call.

Generations used for this asset: 10 (the call's `usage`).

## Selection

Candidate 1 of 4. 1 and 3 give the head a tall crown of crystal prisms with thin falling streaks of light inside it (the "rain"); 2 and 4 are a smooth faceted head that reads more like a glass mannequin of a person. 1 is the pick over 3: a true three-quarter view facing right like the rest of the cast, the brass tuning fork on the harness, glowing pale cyan eye facets and a clean faceted jaw; 3 faces front. The face keeps a humanoid layout (brow planes, a nose-like ridge and a mouth seam) in all four, although the prompt asked for no nose or mouth: a point for the owner.

## Cleaning

- None to the visible pixels: the cleaned file is the raw candidate pixel for pixel (every opaque pixel identical); only the invisible colour under fully transparent pixels was set to 0,0,0,0. It is 96×112, hard alpha only, 32 colours (the request's 32-colour cap), with a transparent background; bounding box x 0-95, y 1-111.

## Review

- Looked at 1×, 3×, 4× and 6× on the game's navy, as 48 px face crops, and in a dialogue screenshot from a scratch build of the game (evidence in `docs/testing/evidence/m5-art-04/portraits/`): no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document (read again 2026-11-29) has none, and the PixelLab website is not reachable from this session (its host is outside the session's allowed network). That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
