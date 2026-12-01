# font.clicktrade

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/font.clicktrade/`, the batch manifest and the charge ledger; nothing here is invented beyond what they say, and anything not recorded is marked so.

- Asset: `font.clicktrade` (font, TrueType, 16 px glyphs)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-font-pro`)
- Batch: M6-ART-WORLD, manifest `art/pixellab/manifest-m6-art-world.json` (written and committed before the first call; owner approval 2026-12-01, cap 560 generations)
- For: language.clicktrade
- Generated: 2026-12-01T23:39:01.820597+00:00 (first sidecar `date`)
- Raw results (unmodified): `art/pixellab/raw/font.clicktrade/1.ttf`, `art/pixellab/raw/font.clicktrade/1.atlas.png`, each call with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/font.clicktrade/1.ttf`
- Cleaned: `art/pixellab/clean/font.clicktrade.ttf` → served as `public/assets/fonts/font.clicktrade.ttf` by `npm run art:compile` (generated output, not committed); mapped in `content/illustrations.json`
- Recorded by: M6-ART-WORLD art session, 2026-12-01

## Requests (from the sidecars)

Call (1.ttf, 1.atlas.png): `POST https://api.pixellab.ai/v2/generate-font-pro`, background job `5a370aca-aa6a-4df8-8ca5-0158bb1e84eb`; sidecar note: “main pass: one call per people / per font”. Charged 15.0 generations (receipt); seed 0; generation id `28fe280e-4b4c-4ace-b84b-0f22c0f01b95`.

- `weight`: Regular
- `glyph_px`: 16
- `font_name`: Beltborn Clicktrade
- `description` (the prompt):

  > Alien insectoid script of the Klykk people for a sci-fi game: angular glyphs built from short paired click strokes and notches like mandible marks, strokes grouped in threes, engraved brass ledger feel, every character a distinct alien glyph that does not look like a Latin letter, consistent stroke width, readable at small size

Generations used for this asset: 15 (sum of the receipts in `docs/testing/evidence/m6-art-world/ledger.jsonl`).

## Selection

Angular notched glyphs, none of which reads as a Latin letter; small, even strokes that hold up at 16 px. Taken as generated.

## Cleaning

- Copied byte for byte from the raw TTF; no edit. The 80-glyph atlas PNG beside it in raw/ is for review only.
- Name table (read with a local parser): family, subfamily, unique id `PixelLab;...;1.0`, full name, version 1.000 and PostScript name only; no copyright, licence or licence-URL entry. Maps A–Z, a–z, 0–9, space and `. , ! ? : ; ' " - + ( ) / % * = _ $` (81 characters). Other characters fall back to the next font in the CSS stack.

## Review

- Looked at 1× and 4× and in the running game by the M6-ART-WORLD art session (contact sheet `docs/testing/evidence/m6-art-world/contact-sheet.png`): no real text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API responses carry no licence or terms text (checked); the PixelLab terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
