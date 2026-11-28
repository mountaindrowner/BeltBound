# portrait.eidu.tave.sceptical

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.eidu.tave.sceptical/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.eidu.tave.sceptical` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-03 part 2, manifest `art/pixellab/manifest-m5-art-03.json` section `part2` (written and committed before generation; it records the owner's approval of this batch on 2026-11-28, the batch cap of 600 subscription generations and part 2's limit of 300)
- Manifest note: Tave: the insurer of the Eidu pair (travel cover and expedition escrow); same species as Nim, a clearly different person
- Generated: 2026-11-28T19:42:34.460163+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-11-28T19:42:40.830411+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.eidu.tave.sceptical/1.png`, `art/pixellab/raw/portrait.eidu.tave.sceptical/2.png`, `art/pixellab/raw/portrait.eidu.tave.sceptical/3.png`, `art/pixellab/raw/portrait.eidu.tave.sceptical/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.eidu.tave.sceptical/3.png` (candidate 3 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.eidu.tave.sceptical.png` → served as `public/assets/portraits/portrait.eidu.tave.sceptical.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 2 art session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `09977932-dc49-4408-ae84-e28a7a5e2ab5`; sidecar note: “M5-ART-03 part 2: expression edit of art/pixellab/clean/portrait.eidu.tave.neutral.png (4 copies of the same base for candidate variety)”.

- `method`: `edit_with_text`
- `image_size`: 96×112
- `no_background`: true
- `edit_images`: 4 × `art/pixellab/clean/portrait.eidu.tave.neutral.png` (96×112)
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the facial expression to sceptical and unconvinced: one eye narrowed, the gaze over the top of the reading lenses at the viewer, a flat doubtful mouth pulled to one side. Keep every other pixel the same.

- Response: usage 10.0 generations for the call; seed 2035154124; generation id `dbf1b195-1d89-4ff2-9898-d5735ade1213`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0807 (as reported; billed in subscription generations); colours 10637 → 76 after PixelLab's quantization; account balance 6787.7 → 6777.7 subscription generations around the call; last_response carried the results twice (images and quantized_images, byte-identical); stored once.

Generations used for this asset: 10 (sum of the per-call `usage` in the sidecars).

## Selection

One brow raised and the other eye narrowed, looking over the lenses, with a flat mouth: the most sceptical of the four. Candidate 4 (a frown with the mouth pulled sideways) reads more cross than doubtful. The other candidates stay in raw/ as alternatives.

## Cleaning

- Colours: the chosen raw has 76 colours (this edit request set no palette limit). The cleaned file has 31, every one taken from the cleaned neutral portrait `portrait.eidu.tave.neutral`, so the expression shares its palette exactly.
- Method: a per-colour remap (each raw colour replaced by its nearest neutral-palette colour in CIELAB; a throwaway local script, no generator called; checked over every pixel that each raw colour maps to exactly one cleaned colour). Checked side by side with the raw at 3×: no visible change in the expression.
- Alpha and shape: unchanged (the transparent mask is identical to the raw; no pixel moved, no resampling).

## Review

- Looked at 1×, 3× and 4× and in the built game by the M5-ART-03 part 2 art session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
