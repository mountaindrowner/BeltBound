# portrait.human.banda.worried

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.human.banda.worried/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.human.banda.worried` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-02, manifest `art/pixellab/manifest-m5-art-02.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 subscription generations)
- Manifest note: Oriel Banda, Belt Union claims officer at Crown Watch (human); Union orange and grey workwear
- Generated: 2026-11-28T15:48:00.897627+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-11-28T15:48:07.373483+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.human.banda.worried/1.png`, `art/pixellab/raw/portrait.human.banda.worried/2.png`, `art/pixellab/raw/portrait.human.banda.worried/3.png`, `art/pixellab/raw/portrait.human.banda.worried/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.human.banda.worried/3.png` (candidate 3 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.human.banda.worried.png` → served as `public/assets/portraits/portrait.human.banda.worried.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-02 art session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `ab6a822d-8167-4f6a-8d28-0e477ad93754`; sidecar note: “M5-ART-02 sub-batch 2: expression edit of art/pixellab/clean/portrait.human.banda.neutral.png (4 copies of the same base for candidate variety)”.

- `method`: `edit_with_text`
- `image_size`: 96×112
- `no_background`: true
- `edit_images`: 4 × `art/pixellab/clean/portrait.human.banda.neutral.png` (96×112)
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the facial expression to worried and anxious: brows raised and pinched together in the middle, eyes wide with concern above the glasses, mouth slightly open and turned down, no smile. Keep every other pixel the same.

- Response: usage 10.0 generations for the call; seed 282618330; generation id `61cde8d5-55ba-4b0a-975b-df52a0017cf8`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 10113 → 86 after PixelLab's quantization; account balance 7347.7 → 7337.7 subscription generations around the call.
- Note: last_response carried the results twice (images and quantized_images); stored from images.

Generations used for this asset: 10 (sum of the per-call `usage` in the sidecars).

## Selection

Brows raised and pinched, eyes wide above the glasses, mouth open: readable worry at dialogue size.

## Cleaning

- Colours: the chosen raw has 86 colours (this edit request set no palette limit). The cleaned file has 31, every one taken from the cleaned neutral portrait `portrait.human.banda.neutral`, so the expression shares its palette exactly.
- Method: a per-colour remap (each raw colour replaced by its nearest neutral-palette colour in CIELAB; a throwaway local script, no generator called). Checked side by side with the raw at 3×: no visible change in the expression.
- Alpha and shape: unchanged (the transparent mask is identical to the raw; no pixel moved, no resampling).

## Review

- Looked at 1× and 3× and in the running game by the M5-ART-02 art session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
