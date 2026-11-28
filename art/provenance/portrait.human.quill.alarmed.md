# portrait.human.quill.alarmed

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.human.quill.alarmed/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.human.quill.alarmed` (npc-portrait, 96×112, transparent background; speaker "Dr. Lian Quill", expression `alarmed`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Manifest note: Farwatch researcher (masterplan v1.0 characters: creature ecology, ancient artifacts, final mystery); a recurring major character (3-4 expressions, v1.1 recurring cast). Human (the masterplan names no other species). The masterplan gives no age, gender or look: a woman in her late forties, a field scientist, is this batch's art choice for the owner to confirm.
- Generated: 2026-11-28T23:18:35.408983+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T23:17:43.755685+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.human.quill.alarmed/1.png`, `art/pixellab/raw/portrait.human.quill.alarmed/2.png`, `art/pixellab/raw/portrait.human.quill.alarmed/3.png`, `art/pixellab/raw/portrait.human.quill.alarmed/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.human.quill.alarmed/2.png`
- Cleaned: `art/pixellab/clean/portrait.human.quill.alarmed.png` → served as `public/assets/portraits/portrait.human.quill.alarmed.png` by `npm run art:compile` (generated output, not committed); `content/portraits.json` maps the speaker "Dr. Lian Quill" to `portrait.human.quill` (expressions neutral, fascinated, alarmed, grave; face centre [54, 44])
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `733153cb-b18d-4982-a320-b30947329c64`; sidecar note: "M5-ART-04 part 1: Quill expression edit of art/pixellab/clean/portrait.human.quill.neutral.png (4 copies of the same base for candidate variety)".

- `method`: "edit_with_text"
- `edit_images`: 4 × `art/pixellab/clean/portrait.human.quill.neutral.png` (96×112)
- `image_size`: {"width": 96, "height": 112}
- `no_background`: true
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the facial expression to alarmed and startled: eyes wide open, eyebrows raised and drawn together, mouth open in a sharp breath. Keep every other pixel the same.

- Response: usage 10.0 generations for the call; seed 1679611734; generation id `6413465a-0c36-4222-a4bb-9ee906c2039f`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0808 (as reported; billed in subscription generations); colours 12849 → 106 after PixelLab's quantization; account balance 6551.7 → 6541.7 around the call. The response carried the results twice (images and quantized_images, byte-identical); stored once.

Generations used for this asset: 10 (the call's `usage`).

## Selection

Candidate 2 of 4: eyes wide with small pupils, brows drawn up and together, the mouth open in a sharp breath; 1 is milder, 3 is close to 2, 4 tilts toward pain.

## Cleaning

- Colours: the chosen raw has 104 colours (this edit request set no palette limit). The cleaned file has 32, every one taken from the cleaned neutral portrait `portrait.human.quill.neutral`, so the expression shares its palette exactly.
- Method: a per-colour remap (each raw colour replaced by its nearest neutral-palette colour in CIELAB; a throwaway local script, no generator called). Checked side by side with the raw at 3×: no visible change in the expression.
- Alpha and shape: unchanged (the transparent mask is identical to the raw; no pixel moved, no resampling).

## Review

- Looked at 1×, 3× and 4× on the game's navy and in a dialogue screenshot from the built game (evidence in `docs/testing/evidence/m5-art-04/`): no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document has none. That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
