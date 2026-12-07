# portrait.morrow.mox.dark

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.morrow.mox.dark/` and the charge ledger `docs/testing/evidence/m7-art-01/ledger-b.jsonl`; nothing here is invented beyond what they and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.morrow.mox.dark` (npc-portrait, 96×112, transparent background; speaker Mox (working id; Morrow auctioneer from masterplan v1.1 §3 recurring alien cast; no Mox content in the game yet), expression `dark`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M7-ART-01 sub-batch B, manifest `art/pixellab/manifest-m7-art-01b.json` (written and committed before the first call; owner approval 2026-12-07, batch cap 800 subscription generations, this sub-batch at most 380)
- Use: a new character portrait, in the game since M7-ART-01 wiring (owner: into the game, 2026-12-07): mapped in `content/portraits.json` as speaker `Mox` (working name), mapped ready for content that does not exist yet.
- Generated: 2026-12-07T22:13:04.776225+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-12-07T22:13:11.207477+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.morrow.mox.dark/1.png`, `art/pixellab/raw/portrait.morrow.mox.dark/2.png`, `art/pixellab/raw/portrait.morrow.mox.dark/3.png`, `art/pixellab/raw/portrait.morrow.mox.dark/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.morrow.mox.dark/2.png`
- Cleaned: `art/pixellab/clean/portrait.morrow.mox.dark.png` → served as `public/assets/portraits/portrait.morrow.mox.dark.png` by `npm run art:compile` (generated output, not committed). It sat in `art/pixellab/clean/unwired/` (not compiled) until the owner put it into the game on 2026-12-07; moved unchanged. The edit sidecars name the neutral at `art/pixellab/clean/portrait.morrow.mox.neutral.png`, where it sat during generation and sits again now (it was in `clean/unwired/` in between, unchanged).
- Recorded by: M7-ART-01 sub-batch B art session, 2026-12-07

## Requests (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `29a7864c-893c-49a7-8c8c-117a85bab3d9`; sidecar note: "M7-ART-01 sub-batch B: expression edit of art/pixellab/clean/portrait.morrow.mox.neutral.png (4 copies of the same base for candidate variety)".

- `method`: `edit_with_text`
- `image_size`: 96×112; `no_background`: true
- `edit_images`: 4 × `art/pixellab/clean/portrait.morrow.mox.neutral.png` (96×112)
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the facial expression to lights off and very still: the whole face sunk into deep shadow under the hood, nearly black, only the two big round eyes left showing, glinting with bright pale silver reflective eyeshine, an unblinking stare. Keep every other pixel the same.

- Response: usage 10 generations for the call (`billing_usage` {"usd": 0.0, "type": "generations", "generations": 10}); seed 1837095678; generation id `e0a1cd09-67b3-4aec-b626-686c5ff4bf9f`; usage_cost_usd 0.0804 (as reported; billed in subscription generations); colours 5997 → 88 after PixelLab's quantization; account balance 4444.1 → 4434.1 around the call (the account is shared with sub-batch A, which ran at the same time, so a drop can include its calls).
- Note: last_response carried the results twice (images and quantized_images, byte-identical); stored once.

Generations used for this asset: 10 (sum of the per-call `billing_usage` in the sidecars).

## Selection

The face sunk to near black inside the hood with only two pale eyeshine discs left: the Morrow running dark. 2 has both eyes brightest and a clean mask (3 changed the silhouette).

## Cleaning

- Colours: the chosen raw has 88 colours (edit requests set no palette limit). The cleaned file has 31, every one taken from the cleaned neutral `portrait.morrow.mox.neutral`, so the expression shares its palette.
- Method: a per-colour remap (each raw colour replaced by its nearest neutral-palette colour in CIELAB; a throwaway local script, no generator called). Checked side by side with the raw at 3×: the expression reads the same.
- Alpha and shape: the raw was already hard alpha (0 or 255); the transparent mask is the raw's, no pixel moved, no resampling.

## Review

- Looked at 1× and 3× on the review sheet `docs/testing/evidence/m7-art-01/portraits-sheet.png` by the M7-ART-01 sub-batch B session; not checked in the running game (it is not wired to any speaker). No text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: into the game, 2026-12-07 (`docs/production/ART_REVIEW.md`). Not marked approved: still a candidate.
- Wiring look (2026-12-07): not seen in the running game (no line uses this expression yet, or no content uses this speaker yet).
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
