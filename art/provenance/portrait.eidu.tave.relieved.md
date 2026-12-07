# portrait.eidu.tave.relieved

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.eidu.tave.relieved/` and the charge ledger `docs/testing/evidence/m7-art-01/ledger-b.jsonl`; nothing here is invented beyond what they and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.eidu.tave.relieved` (npc-portrait, 96×112, transparent background; speaker Tave, expression `relieved`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M7-ART-01 sub-batch B, manifest `art/pixellab/manifest-m7-art-01b.json` (written and committed before the first call; owner approval 2026-12-07, batch cap 800 subscription generations, this sub-batch at most 380)
- Use: an extra expression for an existing character, in the game since M7-ART-01 wiring (owner: into the game, 2026-12-07): added to the speaker's expressions in `content/portraits.json` and set on one to three of their dialogue lines.
- Generated: 2026-12-07T22:25:54.225956+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-12-07T22:26:00.955445+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.eidu.tave.relieved/1.png`, `art/pixellab/raw/portrait.eidu.tave.relieved/2.png`, `art/pixellab/raw/portrait.eidu.tave.relieved/3.png`, `art/pixellab/raw/portrait.eidu.tave.relieved/4.png`, `art/pixellab/raw/portrait.eidu.tave.relieved/5.png`, `art/pixellab/raw/portrait.eidu.tave.relieved/6.png`, `art/pixellab/raw/portrait.eidu.tave.relieved/7.png`, `art/pixellab/raw/portrait.eidu.tave.relieved/8.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.eidu.tave.relieved/6.png`
- Cleaned: `art/pixellab/clean/portrait.eidu.tave.relieved.png` → served as `public/assets/portraits/portrait.eidu.tave.relieved.png` by `npm run art:compile` (generated output, not committed). It sat in `art/pixellab/clean/unwired/` (not compiled) until the owner put it into the game on 2026-12-07; moved unchanged.
- Recorded by: M7-ART-01 sub-batch B art session, 2026-12-07

## Requests (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `bfde01ea-883c-4332-9619-0c8be97d002f`; sidecar note: "M7-ART-01 sub-batch B: expression edit of art/pixellab/clean/portrait.eidu.tave.neutral.png (4 copies of the same base for candidate variety)".

- `method`: `edit_with_text`
- `image_size`: 96×112; `no_background`: true
- `edit_images`: 4 × `art/pixellab/clean/portrait.eidu.tave.neutral.png` (96×112)
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the facial expression to professionally relieved: eyes half closed behind the glasses, brows relaxed, a small restrained smile of relief. Keep every other pixel the same.

- Response: usage 10 generations for the call (`billing_usage` {"usd": 0.0, "type": "generations", "generations": 10}); seed 965281007; generation id `a07c4f8b-0c94-48cf-aa94-4d5d7fa8e9b7`; usage_cost_usd 0.0807 (as reported; billed in subscription generations); colours 10945 → 71 after PixelLab's quantization; account balance 4424.1 → 4389.1 around the call (the account is shared with sub-batch A, which ran at the same time, so a drop can include its calls).
- Note: last_response carried the results twice (images and quantized_images, byte-identical); stored once.

Call (5.png, 6.png, 7.png, 8.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `89ce4173-3ee3-49a1-a3ab-336c024f1b46`; sidecar note: "M7-ART-01 sub-batch B: expression edit of art/pixellab/clean/portrait.eidu.tave.neutral.png (4 copies of the same base for candidate variety); redo: the first call's candidates were too close to the neutral".

- `method`: `edit_with_text`
- `image_size`: 96×112; `no_background`: true
- `edit_images`: 4 × `art/pixellab/clean/portrait.eidu.tave.neutral.png` (96×112)
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the facial expression to relief: both eyes fully closed behind the glasses in a long contented sigh, a clear small smile, cheeks relaxed. Keep every other pixel the same.

- Response: usage 10 generations for the call (`billing_usage` {"usd": 0.0, "type": "generations", "generations": 10}); seed 646590547; generation id `4f00a155-d8ed-40d2-ac5e-573c3d2b177f`; usage_cost_usd 0.0804 (as reported; billed in subscription generations); colours 10940 → 79 after PixelLab's quantization; account balance 4199.1 → 4189.1 around the call (the account is shared with sub-batch A, which ran at the same time, so a drop can include its calls).
- Note: last_response carried the results twice (images and quantized_images, byte-identical); stored once.

Generations used for this asset: 20 (sum of the per-call `billing_usage` in the sidecars).

## Selection

Candidate 6 of 8, from the second call: the first call (1-4) was too close to the sceptical neutral; the second asked for closed eyes and a clear smile. 6 has both eyes closed behind the glasses and a small contented smile.

## Cleaning

- Colours: the chosen raw has 79 colours (edit requests set no palette limit). The cleaned file has 32, every one taken from the cleaned neutral `portrait.eidu.tave.neutral`, so the expression shares its palette.
- Method: a per-colour remap (each raw colour replaced by its nearest neutral-palette colour in CIELAB; a throwaway local script, no generator called). Checked side by side with the raw at 3×: the expression reads the same.
- Alpha and shape: the raw was already hard alpha (0 or 255); the transparent mask is the raw's, no pixel moved, no resampling.

## Review

- Looked at 1× and 3× on the review sheet `docs/testing/evidence/m7-art-01/portraits-sheet.png` by the M7-ART-01 sub-batch B session; not checked in the running game (it is not wired to any speaker). No text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: into the game, 2026-12-07 (`docs/production/ART_REVIEW.md`). Not marked approved: still a candidate.
- Wiring look (2026-12-07): seen in the production build on its conversation (Tave, "...Professionally, I am relieved."), headless Chromium at 844×390 and 1280×720, no console errors. Browser emulation, not a device.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
