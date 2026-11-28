# portrait.nimbri.rill.unimpressed

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.nimbri.rill.unimpressed/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.nimbri.rill.unimpressed` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-03 part 2, manifest `art/pixellab/manifest-m5-art-03.json` section `part2` (written and committed before generation; it records the owner's approval of this batch on 2026-11-28, the batch cap of 600 subscription generations and part 2's limit of 300)
- Manifest note: Rill: Nimbri beacon keeper of the Choir of Routes and the only professional singer in Pale; writes jingles for money; unimpressed by the player's fame. Species as Sorrel Vane, a distinct individual
- Generated: 2026-11-28T19:49:53.247046+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-11-28T19:49:59.718077+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.nimbri.rill.unimpressed/1.png`, `art/pixellab/raw/portrait.nimbri.rill.unimpressed/2.png`, `art/pixellab/raw/portrait.nimbri.rill.unimpressed/3.png`, `art/pixellab/raw/portrait.nimbri.rill.unimpressed/4.png`, `art/pixellab/raw/portrait.nimbri.rill.unimpressed/5.png`, `art/pixellab/raw/portrait.nimbri.rill.unimpressed/6.png`, `art/pixellab/raw/portrait.nimbri.rill.unimpressed/7.png`, `art/pixellab/raw/portrait.nimbri.rill.unimpressed/8.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.nimbri.rill.unimpressed/6.png` (candidate 2 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.nimbri.rill.unimpressed.png` → served as `public/assets/portraits/portrait.nimbri.rill.unimpressed.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 2 art session, 2026-11-28

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `8549bcee-5cd6-4261-9a11-5b12ebbe35a5`; sidecar note: “M5-ART-03 part 2: expression edit of art/pixellab/clean/portrait.nimbri.rill.neutral.png (4 copies of the same base for candidate variety)”.

- `method`: `edit_with_text`
- `image_size`: 96×112
- `no_background`: true
- `edit_images`: 4 × `art/pixellab/clean/portrait.nimbri.rill.neutral.png` (96×112)
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the facial expression to deadpan and unimpressed: eyes half-lidded and flat, looking sideways at the viewer, beak firmly closed, the crest lowered flat. Keep every other pixel the same.

- Response: usage 10.0 generations for the call; seed 496085077; generation id `696a019f-19aa-4b58-bbe8-1b4170d28fa0`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0808 (as reported; billed in subscription generations); colours 13172 → 86 after PixelLab's quantization; account balance 6747.7 → 6737.7 subscription generations around the call; last_response carried the results twice (images and quantized_images, byte-identical); stored once.

Call (5.png, 6.png, 7.png, 8.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `2e5a6c57-d6a9-4bc8-bb8a-b9edfcc60fd8`; sidecar note: “M5-ART-03 part 2: expression edit of art/pixellab/clean/portrait.nimbri.rill.neutral.png (4 copies of the same base for candidate variety) — reroll with the manifest editReroll prompt”.

- `method`: `edit_with_text`
- `image_size`: 96×112
- `no_background`: true
- `edit_images`: 4 × `art/pixellab/clean/portrait.nimbri.rill.neutral.png` (96×112)
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the facial expression to deadpan and unimpressed: eyes half-lidded and flat, looking sideways at the viewer, beak firmly closed. Keep the crest feathers, head, body, collar, hand and tuning fork exactly where they are, the same size, filling the frame down to the bottom edge as in the original. Keep every other pixel the same.

- Response: usage 10.0 generations for the call; seed 1310217850; generation id `b76edb96-b206-4eee-8112-8218bc5a89dc`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0806 (as reported; billed in subscription generations); colours 14558 → 89 after PixelLab's quantization; account balance 6737.7 → 6727.7 subscription generations around the call; last_response carried the results twice (images and quantized_images, byte-identical); stored once.

Generations used for this asset: 20 (sum of the per-call `usage` in the sidecars).

## Selection

From the reroll (5-8): the first call (1-4) shrank and raised the whole figure in every candidate, leaving the bottom 20 rows empty. In the reroll every candidate keeps the figure in place; candidate 6 has the flattest half-lidded sideways look with the beak closed, the most deadpan of the four. The other candidates stay in raw/ as alternatives.

## Cleaning

- Colours: the chosen raw has 89 colours (this edit request set no palette limit). The cleaned file has 31, every one taken from the cleaned neutral portrait `portrait.nimbri.rill.neutral`, so the expression shares its palette exactly.
- Method: a per-colour remap (each raw colour replaced by its nearest neutral-palette colour in CIELAB; a throwaway local script, no generator called; checked over every pixel that each raw colour maps to exactly one cleaned colour). Checked side by side with the raw at 3×: no visible change in the expression.
- Alpha and shape: unchanged (the transparent mask is identical to the raw; no pixel moved, no resampling).

## Review

- Looked at 1×, 3× and 4× and in the built game by the M5-ART-03 part 2 art session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
