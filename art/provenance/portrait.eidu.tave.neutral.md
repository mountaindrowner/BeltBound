# portrait.eidu.tave.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.eidu.tave.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.eidu.tave.neutral` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-03 part 2, manifest `art/pixellab/manifest-m5-art-03.json` section `part2` (written and committed before generation; it records the owner's approval of this batch on 2026-11-28, the batch cap of 600 subscription generations and part 2's limit of 300)
- Manifest note: Tave: the insurer of the Eidu pair (travel cover and expedition escrow); same species as Nim, a clearly different person
- Generated: 2026-11-28T19:34:58.009637+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-11-28T19:35:04.37631+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.eidu.tave.neutral/1.png`, `art/pixellab/raw/portrait.eidu.tave.neutral/2.png`, `art/pixellab/raw/portrait.eidu.tave.neutral/3.png`, `art/pixellab/raw/portrait.eidu.tave.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.eidu.tave.neutral/2.png` (candidate 2 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.eidu.tave.neutral.png` → served as `public/assets/portraits/portrait.eidu.tave.neutral.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 2 art session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `f156de37-be56-4473-a1f4-88f1cb7e42c3`; sidecar note: “M5-ART-03 part 2: portrait base, portrait.human.mara.neutral as style image, portrait.eidu.nim.neutral as species reference”.

- `image_size`: 96×112
- `no_background`: true
- `target_palette`: `{"max_colors":32}`
- `style_options`: `{"color_palette":false,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (96×112), usage: “art style only: pixel density, outline, shading and detail level of this portrait series”
- `reference_images`: `art/pixellab/clean/portrait.eidu.nim.neutral.png` (96×112), usage: “species anatomy only: head, eyes, body plan and how the species is built; not this individual's colours, markings or clothing”
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true 96x112 pixels, transparent background, readable pixel clusters, no soft anti-aliasing, crisp hard pixels, directional key light from the upper left, 16-32 deliberate colors, selective dark outline. An original Eidu alien of the same species as the reference portrait: a ribbon-bodied symbiotic being whose whole body is one long, flat, glossy ribbon rising into a narrow smooth tapered head with two large eyes, no nose, a small mouth and two short ribbon fins, the ribbon winding in flat coils around a small round host creature with tiny eyes nestled at chest height. Not a snake, not a worm, not a dragon. A different individual, older and more composed: a deep indigo-blue ribbon with dark teal edges and a neat pattern of small square gold colour tags, narrow heavy-lidded pale gold eyes, and a host with a smooth sand-coloured coat. The insurer of an Eidu pair: a stiff dark slate collar band with a brass clasp around the neck of the ribbon, small square brass-rimmed reading lenses, the curled tip of the ribbon holding a slim slate policy tablet. Calm, measured, dry businesslike expression. Three-quarter view facing slightly to the right, head and shoulders bust crop, clear silhouette and readable eyes, no text, no border, no frame, no logo, no recognizable franchise character.

- Response: usage 10.0 generations for the call; seed 1347819997; generation id `4d66732f-f033-474c-80c9-430e7f2ab002`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0804 (as reported; billed in subscription generations); colours 13345 → 122 after PixelLab's quantization; account balance 6837.7 → 6827.7 subscription generations around the call.

Generations used for this asset: 10 (sum of the per-call `usage` in the sidecars).

## Selection

Reads at once as the same species as Nim (same ribbon body, head shape, fins, coils and host) and as a different person: deep indigo ribbon with teal edges and gold square tags, narrow heavy-lidded gold eyes, the slate collar band with its brass clasp, small square lenses and the policy tablet held in the ribbon's tip. The only candidate with both the collar and the tablet clearly drawn; the heavy lids suit an insurer and the sceptical edit. The other candidates stay in raw/ as alternatives.

## Cleaning

- None needed: already 96×112, hard alpha (0 or 255 only), 32 colours (the request asked PixelLab for at most 32), transparent background. Every visible pixel is used as generated (checked over every pixel); only the invisible colour values under 4116 fully transparent pixels differ from the raw (they are 0,0,0,0 in the cleaned file).

## Review

- Looked at 1×, 3× and 4× and in the built game by the M5-ART-03 part 2 art session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
