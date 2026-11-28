# portrait.human.quill.neutral

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.human.quill.neutral/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.human.quill.neutral` (npc-portrait, 96×112, transparent background; speaker "Dr. Lian Quill", expression `neutral`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Manifest note: Farwatch researcher (masterplan v1.0 characters: creature ecology, ancient artifacts, final mystery); a recurring major character (3-4 expressions, v1.1 recurring cast). Human (the masterplan names no other species). The masterplan gives no age, gender or look: a woman in her late forties, a field scientist, is this batch's art choice for the owner to confirm.
- Generated: 2026-11-28T23:15:51.172683+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T23:14:42.765426+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.human.quill.neutral/1.png`, `art/pixellab/raw/portrait.human.quill.neutral/2.png`, `art/pixellab/raw/portrait.human.quill.neutral/3.png`, `art/pixellab/raw/portrait.human.quill.neutral/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.human.quill.neutral/2.png`
- Cleaned: `art/pixellab/clean/portrait.human.quill.neutral.png` → served as `public/assets/portraits/portrait.human.quill.neutral.png` by `npm run art:compile` (generated output, not committed); `content/portraits.json` maps the speaker "Dr. Lian Quill" to `portrait.human.quill` (expressions neutral, fascinated, alarmed, grave; face centre [54, 44])
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `f28ddd7f-1762-4db7-9eba-49eb7f586f9d`; sidecar note: "M5-ART-04 part 1: Dr. Lian Quill portrait base, portrait.human.mara.neutral as style image".

- `image_size`: {"width": 96, "height": 112}
- `no_background`: true
- `target_palette`: {"max_colors": 32}
- `style_image`: `art/pixellab/clean/portrait.human.mara.neutral.png` (project art, candidate, 96×112), usage "art style only: pixel density, outline, shading and detail level of this portrait series"
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `description` (the prompt):

  > Original high-end 16-bit sci-fi RPG pixel art portrait, true...<1051 chars>

- Response: usage 10.0 generations for the call; seed 982032060; generation id `1801d932-9fc9-46cd-9021-a1596874e9e7`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 15072 → 125 after PixelLab's quantization; account balance 6571.7 → 6561.7 around the call.

Generations used for this asset: 10 (the call's `usage`).

## Selection

Candidate 2 of 4. All four are the same person: black hair streaked with silver in a loose bun, brass field loupes on the forehead, a teal research coat over a pale grey pressure-suit liner, a green specimen vial on the collar. 2 has the stylus behind the ear the prompt asked for, a calm attentive gaze and a slight smile that leaves room for the three expressions; 1 has loose strands across the face, 3 and 4 look aside. The bust ends at row 108, as most cleaned portraits do.

## Cleaning

- None to the visible pixels: the cleaned file is the raw candidate pixel for pixel (every opaque pixel identical); only the invisible colour under fully transparent pixels was set to 0,0,0,0. It is 96×112, hard alpha only, 32 colours (the request's 32-colour cap), with a transparent background.

## Review

- Looked at 1×, 3× and 4× on the game's navy and in a dialogue screenshot from the built game (evidence in `docs/testing/evidence/m5-art-04/`): no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document has none. That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
