# portrait.thrum.tuesday.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.thrum.tuesday.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.thrum.tuesday.neutral` (npc-portrait, 96×112, transparent background; speaker "Tuesday", expression `neutral`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-04 part 2, manifest `art/pixellab/manifest-m5-art-04.json` section `part2` (written and committed before the first call of this part; owner approval 2026-11-28, batch cap 700 subscription generations, 504 left after part 1, this part at most 280)
- Manifest note: The Thrum Called Tuesday (Nursery, dialogue.tuesday.garden; recurring alien cast: one member wants to be a chef, another a detective). Masterplan and content/species.json: Thrum are fungi-like colonial bodies with glowing filaments; identity can be collective or individual. Two 'faces' of one colony, the cook on the left and the detective on the right. Colour direction: muted mushroom mauve and cream body, thrum-glow gold filaments (#D9A21E, #FFE66B, #FFFBD0). The chef's toque and the detective's brimmed hat and lens are this batch's art choice for the owner to confirm.
- Generated: 2026-11-29T00:13:27.273895+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-29T00:12:43.701215+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.thrum.tuesday.neutral/1.png`, `art/pixellab/raw/portrait.thrum.tuesday.neutral/2.png`, `art/pixellab/raw/portrait.thrum.tuesday.neutral/3.png`, `art/pixellab/raw/portrait.thrum.tuesday.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.thrum.tuesday.neutral/1.png`
- Cleaned: `art/pixellab/clean/portrait.thrum.tuesday.neutral.png` → served as `public/assets/portraits/portrait.thrum.tuesday.neutral.png` by `npm run art:compile` (generated output, not committed); `content/portraits.json` maps the speaker "Tuesday" to `portrait.thrum.tuesday` (expressions neutral, cooking, sleuthing; face centre [54, 54])
- Recorded by: M5-ART-04 part 2 session, 2026-11-29

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `45d37562-aa2e-4b53-99b6-e1ae3a49bb6d`; sidecar note: "M5-ART-04 part 2 pilot: Tuesday portrait base, portrait.human.mara.neutral as style image".

- `image_size`: {"width": 96, "height": 112}
- `no_background`: true
- `target_palette`: {"max_colors": 32}
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (project art, candidate, 96×112), usage "art style only: pixel density, outline, shading and detail level of this portrait series"
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `description` (the prompt) (the sidecar keeps the first 60 characters, "Original high-end 16-bit sci-fi RPG pixel art portrait, true...<1446 chars>"; the full text sent is the manifest's, quoted here):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. An original Thrum alien, clearly not human and not an animal: one colonial fungal being, a soft clustered mound of rounded fungal caps, spongy gills and fine mycelial threads in muted mauve, dusky violet-brown and cream, threaded all over with fine branching glowing golden filaments like veins of light. Two separate faces grow side by side out of the one colony, because it is two minds in one body: on the left a round, wide, cheerful cap-face with two small glowing gold eye-spots and a soft wide mouth, wearing a small white chef's toque, a thin tendril holding a wooden spoon; on the right a taller, narrower cap-face with two narrow glowing gold eye-spots, wearing a small dark brown brimmed detective hat, a thin tendril holding a brass magnifying lens. No nose, no ears, no hair, no limbs like a person; not a cartoon mushroom with a spotted red cap. The lower part of the colony spreads into a soft living garden of small caps and moss. Friendly, calm, curious expression on both faces. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10.0 generations for the call; seed 2040098514; generation id `0f563468-565b-481d-93b8-e20d1dd1e1ed`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0809 (as reported; billed in subscription generations); colours 20315 → 125 after PixelLab's quantization; account balance 6531.7 → 6521.7 around the call.

Generations used for this asset: 10 (the call's `usage`).

## Selection

Candidate 1 of 4. All four are one fungal colony with two non-human faces, the cook (white toque, wooden spoon) on the left and the detective (dark hat, brass lens) on the right, mauve caps with gold filaments and a small garden of caps below. 1 is the pick: the toque reads clearly white, the gold filaments show on the caps and through the body, both faces are calm with room for the two expressions, and its detective wears a plain round-crowned brimmed hat; 2, 3 and 4 give the detective a deerstalker, the stock fictional-detective hat, which this pick avoids; 2 turns the body orange-brown, 3 has the faintest filaments, 4 has the most filaments but a muddy, half-dissolved toque. No spotted red cap or other cartoon-mushroom lookalike in any of them.

## Cleaning

- None to the visible pixels: the cleaned file is the raw candidate pixel for pixel (every opaque pixel identical); only the invisible colour under fully transparent pixels was set to 0,0,0,0. It is 96×112, hard alpha only, 32 colours (the request's 32-colour cap), with a transparent background; bounding box x 1-94, y 3-108.

## Review

- Looked at 1×, 3×, 4× and 6× on the game's navy, as 48 px face crops, and in a dialogue screenshot from a scratch build of the game (evidence in `docs/testing/evidence/m5-art-04/portraits/`): no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document (read again 2026-11-29) has none, and the PixelLab website is not reachable from this session (its host is outside the session's allowed network). That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
