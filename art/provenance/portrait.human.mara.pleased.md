# portrait.human.mara.pleased

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/portrait.human.mara.pleased/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.human.mara.pleased` (npc-portrait, 96×112, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-01, manifest `art/pixellab/manifest.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 generation calls)
- Manifest note: Mara Venn, independent salvage captain (human)
- Generated: 2026-11-28T08:32:32.606256+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T08:32:38.967652+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.human.mara.pleased/1.png`, `art/pixellab/raw/portrait.human.mara.pleased/2.png`, `art/pixellab/raw/portrait.human.mara.pleased/3.png`, `art/pixellab/raw/portrait.human.mara.pleased/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.human.mara.pleased/3.png` (candidate 3 of 4 in its call)
- Cleaned: `art/pixellab/clean/portrait.human.mara.pleased.png` → served as `public/assets/portraits/portrait.human.mara.pleased.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-01 integration session, 2026-11-28

## Request (from the sidecar)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `d487b3e7-98a7-41b4-bcd9-6d80fb3b37db`; sidecar note: “expression edit of art/pixellab/clean/portrait.human.mara.neutral.png (4 copies of the same base for candidate variety)”.

- `method`: `edit_with_text`
- `image_size`: 96×112
- `no_background`: true
- `edit_images`: 4 × `art/pixellab/clean/portrait.human.mara.neutral.png` (96×112); the sidecar records the path in the previous session's worktree, which is this repository path
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the facial expression to a genuine pleased warm smile, eyes slightly crinkled, still dry and understated. Keep every other pixel the same.

- Response: usage 10 generations for the call; seed 1660713305; generation id `d288e31a-9a41-4217-b597-a0d327463414`; billing_usage `{"usd":0,"type":"generations","generations":10}`; usage_cost_usd 0.0809 (as reported; billed in subscription generations); colours 11134 → 92 after PixelLab's quantization.

Generations used for this asset: 10 (one figure per call, from the sidecar `usage`).

## Selection

The cleaned file is made from `3.png`: same alpha mask, and each of its colours maps to exactly one cleaned colour (checked over every pixel). The previous art session made the pick and did not record its reasons. The other candidates stay in raw/ as alternatives.

## Cleaning

- Colours: the chosen raw has 91 colours (this edit request set no palette limit; PixelLab reports 92 colours after its own quantization). The cleaned file has 32, every one taken from the cleaned neutral portrait `portrait.human.mara.neutral`, so the expression shares its palette exactly.
- Method: a per-colour remap (each raw colour replaced by one palette colour; verified over every pixel). The previous art session ran it before a container restart and did not record the exact colour metric; the result was checked here instead.
- Alpha and shape: unchanged (the transparent mask is identical to the raw; no pixel moved, no resampling).

## Review

- Looked at 1× and 4× (and in the running game) by the integration session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
