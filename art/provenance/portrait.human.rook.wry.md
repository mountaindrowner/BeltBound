# portrait.human.rook.wry

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.human.rook.wry/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.human.rook.wry` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-02, manifest `art/pixellab/manifest-m5-art-02.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 subscription generations)
- Manifest note: Director Sable Rook, Director of Acquisitions for the Helix Consortium in Kepler (human); Helix black and gold, wedge lapels, armoured-spine collar
- Generated: 2026-11-28T15:46:21.333306+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-11-28T15:46:27.695192+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.human.rook.wry/1.png`, `art/pixellab/raw/portrait.human.rook.wry/2.png`, `art/pixellab/raw/portrait.human.rook.wry/3.png`, `art/pixellab/raw/portrait.human.rook.wry/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.human.rook.wry/2.png` (candidate 2 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.human.rook.wry.png` → served as `public/assets/portraits/portrait.human.rook.wry.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-02 art session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `479a68fc-f291-48ce-be7d-834fe75a07e6`; sidecar note: “M5-ART-02 sub-batch 2: expression edit of art/pixellab/clean/portrait.human.rook.neutral.png (4 copies of the same base for candidate variety)”.

- `method`: `edit_with_text`
- `image_size`: 96×112
- `no_background`: true
- `edit_images`: 4 × `art/pixellab/clean/portrait.human.rook.neutral.png` (96×112)
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the facial expression to wry and dryly amused: a lopsided half smile on one side of the mouth, one eyebrow raised slightly, eyes amused. Keep every other pixel the same.

- Response: usage 10.0 generations for the call; seed 668006758; generation id `7c51a13d-7d6f-4029-b027-08d010615365`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 7459 → 94 after PixelLab's quantization; account balance 7367.7 → 7367.7 subscription generations around the call.
- Note: last_response carried the 4 results twice (images and quantized_images, byte-identical); stored once.

Generations used for this asset: 10 (sum of the per-call `usage` in the sidecars).

## Selection

The only candidate with a raised eyebrow and a lopsided half smile, which separates it from `pleased` (the others read as a milder pleased).

## Cleaning

- Colours: the chosen raw has 94 colours (this edit request set no palette limit). The cleaned file has 32, every one taken from the cleaned neutral portrait `portrait.human.rook.neutral`, so the expression shares its palette exactly.
- Method: a per-colour remap (each raw colour replaced by its nearest neutral-palette colour in CIELAB; a throwaway local script, no generator called). Checked side by side with the raw at 3×: no visible change in the expression.
- Alpha and shape: unchanged (the transparent mask is identical to the raw; no pixel moved, no resampling).

## Review

- Looked at 1× and 3× and in the running game by the M5-ART-02 art session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
