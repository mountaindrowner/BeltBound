# portrait.ool.auntie.pleased

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.ool.auntie.pleased/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.ool.auntie.pleased` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-03 part 2, manifest `art/pixellab/manifest-m5-art-03.json` section `part2` (written and committed before generation; it records the owner's approval of this batch on 2026-11-28, the batch cap of 600 subscription generations and part 2's limit of 300)
- Manifest note: Auntie Ool: Ool navigator to the Choir of Routes at Procession Watch; has adopted four hundred and eleven captains; long pauses are respect; advice half wrong, routes all true. Masterplan: floating gas-sac beings with ribbons and breathing harnesses
- Generated: 2026-11-28T19:43:40.646710+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-11-28T19:43:47.067845+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.ool.auntie.pleased/1.png`, `art/pixellab/raw/portrait.ool.auntie.pleased/2.png`, `art/pixellab/raw/portrait.ool.auntie.pleased/3.png`, `art/pixellab/raw/portrait.ool.auntie.pleased/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.ool.auntie.pleased/2.png` (candidate 2 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.ool.auntie.pleased.png` → served as `public/assets/portraits/portrait.ool.auntie.pleased.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 2 art session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `54f80401-6e87-4a80-bc24-8935f468d695`; sidecar note: “M5-ART-03 part 2: expression edit of art/pixellab/clean/portrait.ool.auntie.neutral.png (4 copies of the same base for candidate variety)”.

- `method`: `edit_with_text`
- `image_size`: 96×112
- `no_background`: true
- `edit_images`: 4 × `art/pixellab/clean/portrait.ool.auntie.neutral.png` (96×112)
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the facial expression to fondly pleased: eyes crinkled into happy curved slits behind the spectacles, a warm wide closed-mouth smile. Keep every other pixel the same.

- Response: usage 10.0 generations for the call; seed 1621452392; generation id `82e84e33-cdcb-413a-9772-a86cc4b05a96`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 15077 → 86 after PixelLab's quantization; account balance 6777.7 → 6767.7 subscription generations around the call; last_response carried the results twice (images and quantized_images, byte-identical); stored once.

Generations used for this asset: 10 (sum of the per-call `usage` in the sidecars).

## Selection

Eyes closed into happy arcs behind the spectacles and the widest warm smile of the four; sac, harness, shawl and tendrils unchanged. The difference from her already-smiling neutral is in the eyes; it reads at the dialogue's size. The other candidates stay in raw/ as alternatives.

## Cleaning

- Colours: the chosen raw has 86 colours (this edit request set no palette limit). The cleaned file has 32, every one taken from the cleaned neutral portrait `portrait.ool.auntie.neutral`, so the expression shares its palette exactly.
- Method: a per-colour remap (each raw colour replaced by its nearest neutral-palette colour in CIELAB; a throwaway local script, no generator called; checked over every pixel that each raw colour maps to exactly one cleaned colour). Checked side by side with the raw at 3×: no visible change in the expression.
- Alpha and shape: unchanged (the transparent mask is identical to the raw; no pixel moved, no resampling).

## Review

- Looked at 1×, 3× and 4× and in the built game by the M5-ART-03 part 2 art session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
