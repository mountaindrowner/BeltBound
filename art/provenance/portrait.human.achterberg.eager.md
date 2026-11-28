# portrait.human.achterberg.eager

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.human.achterberg.eager/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.human.achterberg.eager` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-02, manifest `art/pixellab/manifest-m5-art-02.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 subscription generations)
- Manifest note: Pell Achterberg, Helix surveyor, second grade (human)
- Generated: 2026-11-28T15:48:44.947879+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-11-28T15:48:51.40328+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.human.achterberg.eager/1.png`, `art/pixellab/raw/portrait.human.achterberg.eager/2.png`, `art/pixellab/raw/portrait.human.achterberg.eager/3.png`, `art/pixellab/raw/portrait.human.achterberg.eager/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.human.achterberg.eager/2.png` (candidate 2 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.human.achterberg.eager.png` → served as `public/assets/portraits/portrait.human.achterberg.eager.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-02 art session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `4c51bdf5-b62e-4436-9500-38f684523d65`; sidecar note: “M5-ART-02 sub-batch 2: expression edit of art/pixellab/clean/portrait.human.achterberg.neutral.png (4 copies of the same base for candidate variety)”.

- `method`: `edit_with_text`
- `image_size`: 96×112
- `no_background`: true
- `edit_images`: 4 × `art/pixellab/clean/portrait.human.achterberg.neutral.png` (96×112)
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the facial expression to eager and excited: a wide open delighted grin showing teeth, eyebrows raised high, bright wide eyes full of enthusiasm. Keep every other pixel the same.

- Response: usage 10.0 generations for the call; seed 1530301699; generation id `ca2d02c8-5d28-4044-a007-125100c5f6dd`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 10676 → 99 after PixelLab's quantization; account balance 7337.7 → 7327.7 subscription generations around the call.
- Note: last_response carried the results twice (images and quantized_images); stored from images.

Generations used for this asset: 10 (sum of the per-call `usage` in the sidecars).

## Selection

A wide delighted grin with the eyes forward; the clearest eager read.

## Cleaning

- Colours: the chosen raw has 99 colours (this edit request set no palette limit). The cleaned file has 32, every one taken from the cleaned neutral portrait `portrait.human.achterberg.neutral`, so the expression shares its palette exactly.
- Method: a per-colour remap (each raw colour replaced by its nearest neutral-palette colour in CIELAB; a throwaway local script, no generator called). Checked side by side with the raw at 3×: no visible change in the expression.
- Alpha and shape: unchanged (the transparent mask is identical to the raw; no pixel moved, no resampling).

## Review

- Looked at 1× and 3× and in the running game by the M5-ART-02 art session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
