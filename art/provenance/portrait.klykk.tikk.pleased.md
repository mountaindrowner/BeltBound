# portrait.klykk.tikk.pleased

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.klykk.tikk.pleased/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.klykk.tikk.pleased` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-01, manifest `art/pixellab/manifest.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 generation calls)
- Manifest note: Tikk-of-Two, Brrk's uncle, older Klykk crucible keeper
- Generated: 2026-11-28T08:45:54.975294+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T08:46:02.095957+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.klykk.tikk.pleased/1.png`, `art/pixellab/raw/portrait.klykk.tikk.pleased/2.png`, `art/pixellab/raw/portrait.klykk.tikk.pleased/3.png`, `art/pixellab/raw/portrait.klykk.tikk.pleased/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.klykk.tikk.pleased/2.png` (candidate 2 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.klykk.tikk.pleased.png` → served as `public/assets/portraits/portrait.klykk.tikk.pleased.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-01 integration session, 2026-11-28

## Request (from the sidecar)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `10626ace-ff7e-4791-8d5c-4f73aab19aee`; sidecar note: “expression edit of art/pixellab/clean/portrait.klykk.tikk.neutral.png (4 copies of the same base for candidate variety)”.

- `method`: `edit_with_text`
- `image_size`: 96×112
- `no_background`: true
- `edit_images`: 4 × `art/pixellab/clean/portrait.klykk.tikk.neutral.png` (96×112); the sidecar records the path in the previous session's worktree, which is this repository path
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the facial expression to quietly pleased: eyes softened and slightly closed in contentment, mandibles relaxed in a small satisfied smile. Keep every other pixel the same.

- Response: usage 10 generations for the call; seed 1373576187; generation id `60609521-d19c-4f39-9e02-efbbc007d104`; billing_usage `{"usd":0,"type":"generations","generations":10}`; usage_cost_usd 0.0807 (as reported; billed in subscription generations); colours 11301 → 80 after PixelLab's quantization.

Generations used for this asset: 10 (one figure per call, from the sidecar `usage`).

## Selection

The cleaned file is made from `2.png`: same alpha mask, and each of its colours maps to exactly one cleaned colour (checked over every pixel). The previous art session made the pick and did not record its reasons. The other candidates stay in raw/ as alternatives.

## Cleaning

- Colours: the chosen raw has 80 colours (this edit request set no palette limit; PixelLab reports 80 colours after its own quantization). The cleaned file has 32, every one taken from the cleaned neutral portrait `portrait.klykk.tikk.neutral`, so the expression shares its palette exactly.
- Method: a per-colour remap (each raw colour replaced by one palette colour; verified over every pixel). The previous art session ran it before a container restart and did not record the exact colour metric; the result was checked here instead.
- Alpha and shape: unchanged (the transparent mask is identical to the raw; no pixel moved, no resampling).

## Review

- Looked at 1× and 4× (and in the running game) by the integration session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
