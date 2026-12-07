# portrait.quor.held-chord.approving

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.quor.held-chord.approving/` and the charge ledger `docs/testing/evidence/m7-art-01/ledger-b.jsonl`; nothing here is invented beyond what they and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.quor.held-chord.approving` (npc-portrait, 96×112, transparent background; speaker Held-Chord (working name; Quor tuner, keeper of the Ninth sigil sanctum, `station.drift.ninth`), expression `approving`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M7-ART-01 sub-batch B, manifest `art/pixellab/manifest-m7-art-01b.json` (written and committed before the first call; owner approval 2026-12-07, batch cap 800 subscription generations, this sub-batch at most 380)
- Use: a new character portrait, in the game since M7-ART-01 wiring (owner: into the game, 2026-12-07): mapped in `content/portraits.json` as speaker `Held-Chord`, the Ninth's keeper (its Keeper tab shows the face).
- Generated: 2026-12-07T22:28:46.220973+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-12-07T22:28:52.573264+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.quor.held-chord.approving/1.png`, `art/pixellab/raw/portrait.quor.held-chord.approving/2.png`, `art/pixellab/raw/portrait.quor.held-chord.approving/3.png`, `art/pixellab/raw/portrait.quor.held-chord.approving/4.png`, `art/pixellab/raw/portrait.quor.held-chord.approving/5.png`, `art/pixellab/raw/portrait.quor.held-chord.approving/6.png`, `art/pixellab/raw/portrait.quor.held-chord.approving/7.png`, `art/pixellab/raw/portrait.quor.held-chord.approving/8.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.quor.held-chord.approving/6.png`
- Cleaned: `art/pixellab/clean/portrait.quor.held-chord.approving.png` → served as `public/assets/portraits/portrait.quor.held-chord.approving.png` by `npm run art:compile` (generated output, not committed). It sat in `art/pixellab/clean/unwired/` (not compiled) until the owner put it into the game on 2026-12-07; moved unchanged. The edit sidecars name the neutral at `art/pixellab/clean/portrait.quor.held-chord.neutral.png`, where it sat during generation and sits again now (it was in `clean/unwired/` in between, unchanged).
- Recorded by: M7-ART-01 sub-batch B art session, 2026-12-07

## Requests (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `a3d5ef51-c0f7-4e1d-bf74-d1ff579a4e81`; sidecar note: "M7-ART-01 sub-batch B: expression edit of art/pixellab/clean/portrait.quor.held-chord.neutral.png (4 copies of the same base for candidate variety)".

- `method`: `edit_with_text`
- `image_size`: 96×112; `no_background`: true
- `edit_images`: 4 × `art/pixellab/clean/portrait.quor.held-chord.neutral.png` (96×112)
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the facial expression to quiet approval: the glowing eye facets brighter and softened, the brow planes relaxed and slightly raised, the mouth seam curved into a faint small smile, the light inside the chest a little brighter. Keep every other pixel the same.

- Response: usage 10 generations for the call (`billing_usage` {"usd": 0.0, "type": "generations", "generations": 10}); seed 273528169; generation id `de34f570-dbed-4c83-a082-afd0f643481a`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 12191 → 92 after PixelLab's quantization; account balance 4569.1 → 4534.1 around the call (the account is shared with sub-batch A, which ran at the same time, so a drop can include its calls).
- Note: last_response carried the results twice (images and quantized_images, byte-identical); stored once.

Call (5.png, 6.png, 7.png, 8.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `0dfe4b46-63b8-4a6d-835d-19858a3f95fa`; sidecar note: "M7-ART-01 sub-batch B: expression edit of art/pixellab/clean/portrait.quor.held-chord.neutral.png (4 copies of the same base for candidate variety); redo: the first call's candidates were too close to the neutral".

- `method`: `edit_with_text`
- `image_size`: 96×112; `no_background`: true
- `edit_images`: 4 × `art/pixellab/clean/portrait.quor.held-chord.neutral.png` (96×112)
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the facial expression to warm, clear approval: the glowing eye facets brighter and gently crinkled, the brow planes lifted, the mouth seam curved into a visible small smile, and the band of light inside the chest glowing noticeably brighter and paler, like a note ringing true. Keep every other pixel the same.

- Response: usage 10 generations for the call (`billing_usage` {"usd": 0.0, "type": "generations", "generations": 10}); seed 1991434043; generation id `32957186-33b1-4bfc-89ae-3db5861a503c`; usage_cost_usd 0.0805 (as reported; billed in subscription generations); colours 10614 → 76 after PixelLab's quantization; account balance 4154.1 → 4119.1 around the call (the account is shared with sub-batch A, which ran at the same time, so a drop can include its calls).
- Note: last_response carried the results twice (images and quantized_images, byte-identical); stored once.

Generations used for this asset: 20 (sum of the per-call `billing_usage` in the sidecars).

## Selection

Candidate 6 of 8, from the second call: the first call (1-4) changed almost nothing; the second asked for a visible smile and a brighter chest light. 6 has the clearest small smile, lifted brow planes and the brightest chest band.

## Cleaning

- Colours: the chosen raw has 75 colours (edit requests set no palette limit). The cleaned file has 30, every one taken from the cleaned neutral `portrait.quor.held-chord.neutral`, so the expression shares its palette.
- Method: a per-colour remap (each raw colour replaced by its nearest neutral-palette colour in CIELAB; a throwaway local script, no generator called). Checked side by side with the raw at 3×: the expression reads the same.
- Alpha and shape: the raw was already hard alpha (0 or 255); the transparent mask is the raw's, no pixel moved, no resampling.

## Review

- Looked at 1× and 3× on the review sheet `docs/testing/evidence/m7-art-01/portraits-sheet.png` by the M7-ART-01 sub-batch B session; not checked in the running game (it is not wired to any speaker). No text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: into the game, 2026-12-07 (`docs/production/ART_REVIEW.md`). Not marked approved: still a candidate.
- Wiring look (2026-12-07): not seen in the running game (no line uses this expression yet, or no content uses this speaker yet).
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
