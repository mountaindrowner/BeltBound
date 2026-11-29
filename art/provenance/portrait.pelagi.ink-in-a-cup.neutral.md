# portrait.pelagi.ink-in-a-cup.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.pelagi.ink-in-a-cup.neutral` (npc-portrait, 96×112, transparent background; speaker "Ink-in-a-Cup", expression `neutral`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-04 part 2, manifest `art/pixellab/manifest-m5-art-04.json` section `part2` (written and committed before the first call of this part; owner approval 2026-11-28, batch cap 700 subscription generations, 504 left after part 1, this part at most 280)
- Manifest note: Pelagi diplomat of the Verdant Accord (Nursery, dialogue.ink-in-a-cup.nursery: 'mine is going a polite green, which means welcome, and a little bit of worry'; recurring alien cast: colour changes betray discomfort; can teach the player to read colour tags). Masterplan and content/species.json: aquatic cephalopod people in powered exosuits; colour patterns carry intent. Colour direction: resting skin in the pelagi-coral ramp (#C4557F, #EE8E94, #FFD0BC), the polite expression an even soft green, the alarmed one blanched pale with dark rippling bands. The water-filled dome (the 'cup') and the Accord's leaf badge are this batch's art choice for the owner to confirm. Kept clearly an octopus-like animal in a tank on an exosuit, not a humanoid with a tentacled face.
- Generated: 2026-11-29T00:14:55.376579+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-29T00:14:02.993491+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.neutral/1.png`, `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.neutral/2.png`, `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.neutral/3.png`, `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.neutral/1.png`
- Cleaned: `art/pixellab/clean/portrait.pelagi.ink-in-a-cup.neutral.png` → served as `public/assets/portraits/portrait.pelagi.ink-in-a-cup.neutral.png` by `npm run art:compile` (generated output, not committed); `content/portraits.json` maps the speaker "Ink-in-a-Cup" to `portrait.pelagi.ink-in-a-cup` (expressions neutral, polite, alarmed; face centre [48, 44])
- Recorded by: M5-ART-04 part 2 session, 2026-11-29

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `e9c96cb7-75ff-48d5-b753-919a6c813eda`; sidecar note: "M5-ART-04 part 2: Ink-in-a-Cup portrait base, portrait.human.mara.neutral as style image".

- `image_size`: {"width": 96, "height": 112}
- `no_background`: true
- `target_palette`: {"max_colors": 32}
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (project art, candidate, 96×112), usage "art style only: pixel density, outline, shading and detail level of this portrait series"
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `description` (the prompt) (the sidecar keeps the first 60 characters, "Original high-end 16-bit sci-fi RPG pixel art portrait, true...<1323 chars>"; the full text sent is the manifest's, quoted here):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. An original Pelagi alien, clearly not human: a small aquatic cephalopod person, an octopus-like being with a soft rounded mantle, two large expressive golden eyes with wide horizontal pupils, no nose, no ears, no hair, and a ring of short curling tentacles. The whole cephalopod floats inside a rounded clear water-filled glass dome, like a cup of water, set into the collar of a sleek powered diplomatic exosuit: broad smooth pearl-white and pale grey armoured shoulder plates with thin brass trim, small glowing aqua status lights, a dark teal sash across the chest with a small leaf-green badge. Its smooth skin is a calm warm coral rose with soft pink highlights and tiny darker colour-changing spots, clearly visible through the glass, a few small bubbles in the water. A composed, polite, attentive diplomat. Not a humanoid with a tentacled face, not a squid monster. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10.0 generations for the call; seed 1109315955; generation id `70d9a67b-9f51-40d0-90a7-cf8244d10a7d`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0806 (as reported; billed in subscription generations); colours 20350 → 125 after PixelLab's quantization; account balance 6521.7 → 6511.7 around the call.

Generations used for this asset: 10 (the call's `usage`).

## Selection

Candidate 1 of 4. All four are an octopus-like cephalopod floating in a water-filled glass dome (the "cup") on a pearl-white diplomatic exosuit with brass trim, aqua lights, a dark teal sash and a leaf-green badge. 1 is the pick: warm coral-rose skin with small darker spots (the colour-changing chromatophores the prompt asked for, which the expressions then recolour), a large readable golden eye, bubbles in the water and the clearest dome; 2 and 4 are a flatter, more orange coral without the spots, 3 crosses a tentacle over the face. Clearly an animal in a tank, not a humanoid with a tentacled face.

## Cleaning

- None to the visible pixels: the cleaned file is the raw candidate pixel for pixel (every opaque pixel identical); only the invisible colour under fully transparent pixels was set to 0,0,0,0. It is 96×112, hard alpha only, 32 colours (the request's 32-colour cap), with a transparent background; bounding box x 0-95, y 3-107.

## Review

- Looked at 1×, 3×, 4× and 6× on the game's navy, as 48 px face crops, and in a dialogue screenshot from a scratch build of the game (evidence in `docs/testing/evidence/m5-art-04/portraits/`): no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document (read again 2026-11-29) has none, and the PixelLab website is not reachable from this session (its host is outside the session's allowed network). That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
