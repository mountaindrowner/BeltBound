# portrait.nimbri.sorrel.disapproving

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.nimbri.sorrel.disapproving/` and the charge ledger `docs/testing/evidence/m7-art-01/ledger-b.jsonl`; nothing here is invented beyond what they and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.nimbri.sorrel.disapproving` (npc-portrait, 96×112, transparent background; speaker Sorrel Vane, expression `disapproving`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M7-ART-01 sub-batch B, manifest `art/pixellab/manifest-m7-art-01b.json` (written and committed before the first call; owner approval 2026-12-07, batch cap 800 subscription generations, this sub-batch at most 380)
- Use: an extra expression for an existing character, in the game since M7-ART-01 wiring (owner: into the game, 2026-12-07): added to the speaker's expressions in `content/portraits.json` and set on one to three of their dialogue lines.
- Generated: 2026-12-07T22:25:21.459493+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-12-07T22:25:28.078411+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.nimbri.sorrel.disapproving/1.png`, `art/pixellab/raw/portrait.nimbri.sorrel.disapproving/2.png`, `art/pixellab/raw/portrait.nimbri.sorrel.disapproving/3.png`, `art/pixellab/raw/portrait.nimbri.sorrel.disapproving/4.png`, `art/pixellab/raw/portrait.nimbri.sorrel.disapproving/5.png`, `art/pixellab/raw/portrait.nimbri.sorrel.disapproving/6.png`, `art/pixellab/raw/portrait.nimbri.sorrel.disapproving/7.png`, `art/pixellab/raw/portrait.nimbri.sorrel.disapproving/8.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.nimbri.sorrel.disapproving/7.png`
- Cleaned: `art/pixellab/clean/portrait.nimbri.sorrel.disapproving.png` → served as `public/assets/portraits/portrait.nimbri.sorrel.disapproving.png` by `npm run art:compile` (generated output, not committed). It sat in `art/pixellab/clean/unwired/` (not compiled) until the owner put it into the game on 2026-12-07; moved unchanged.
- Recorded by: M7-ART-01 sub-batch B art session, 2026-12-07

## Requests (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `18aa2881-d44b-4c5c-a086-c023882c3480`; sidecar note: "M7-ART-01 sub-batch B: expression edit of art/pixellab/clean/portrait.nimbri.sorrel.neutral.png (4 copies of the same base for candidate variety)".

- `method`: `edit_with_text`
- `image_size`: 96×112; `no_background`: true
- `edit_images`: 4 × `art/pixellab/clean/portrait.nimbri.sorrel.neutral.png` (96×112)
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the facial expression to prim disapproval: the fan crest flattened down low against the head, the eyes narrowed, the beak closed tight and tilted slightly up, a look down the beak. Keep every other pixel the same.

- Response: usage 10 generations for the call (`billing_usage` {"usd": 0.0, "type": "generations", "generations": 10}); seed 433244179; generation id `881c2e8b-3f29-459f-902d-54b099f882ff`; usage_cost_usd 0.0804 (as reported; billed in subscription generations); colours 9040 → 86 after PixelLab's quantization; account balance 4254.1 → 4244.1 around the call (the account is shared with sub-batch A, which ran at the same time, so a drop can include its calls).
- Note: last_response carried the results twice (images and quantized_images, byte-identical); stored once.

Call (5.png, 6.png, 7.png, 8.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `eca03744-0528-4cda-8b63-ac8f7883d60b`; sidecar note: "M7-ART-01 sub-batch B: expression edit of art/pixellab/clean/portrait.nimbri.sorrel.neutral.png (4 copies of the same base for candidate variety); redo: the first call reframed the portrait (the crest and head moved and shrank)".

- `method`: `edit_with_text`
- `image_size`: 96×112; `no_background`: true
- `edit_images`: 4 × `art/pixellab/clean/portrait.nimbri.sorrel.neutral.png` (96×112)
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop and the same framing and size: the head, crest, beak and coat stay exactly where they are. Change only the eyes and brow to prim disapproval: the eyes narrowed under a lowered brow, a cool level stare down the beak. Keep the fan crest as it is. Keep every other pixel the same.

- Response: usage 10 generations for the call (`billing_usage` {"usd": 0.0, "type": "generations", "generations": 10}); seed 1854805939; generation id `eb957e28-108f-46ed-8c7a-1eee34d9683c`; usage_cost_usd 0.0806 (as reported; billed in subscription generations); colours 8018 → 86 after PixelLab's quantization; account balance 4209.1 → 4199.1 around the call (the account is shared with sub-batch A, which ran at the same time, so a drop can include its calls).
- Note: last_response carried the results twice (images and quantized_images, byte-identical); stored once.

Generations used for this asset: 20 (sum of the per-call `billing_usage` in the sidecars).

## Selection

Candidate 7 of 8, from the second call: the first call (1-4) reframed the portrait (head and crest moved and shrank; about 1,500 mask pixels changed), so the second asked for the same framing and left the crest alone. 7: narrowed eyes under a lowered brow, a cool stare down the beak, mask within 10 pixels of the neutral.

## Cleaning

- Colours: the chosen raw has 85 colours (edit requests set no palette limit). The cleaned file has 32, every one taken from the cleaned neutral `portrait.nimbri.sorrel.neutral`, so the expression shares its palette.
- Method: a per-colour remap (each raw colour replaced by its nearest neutral-palette colour in CIELAB; a throwaway local script, no generator called). Checked side by side with the raw at 3×: the expression reads the same.
- Alpha and shape: the raw was already hard alpha (0 or 255); the transparent mask is the raw's, no pixel moved, no resampling.

## Review

- Looked at 1× and 3× on the review sheet `docs/testing/evidence/m7-art-01/portraits-sheet.png` by the M7-ART-01 sub-batch B session; not checked in the running game (it is not wired to any speaker). No text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: into the game, 2026-12-07 (`docs/production/ART_REVIEW.md`). Not marked approved: still a candidate.
- Wiring look (2026-12-07): seen in the production build on its conversation (Sorrel, "You went to Vess..."), headless Chromium at 844×390 and 1280×720, no console errors. Browser emulation, not a device.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
