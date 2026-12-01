# font.vault-glyphs

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/font.vault-glyphs/`, the batch manifest and the charge ledger; nothing here is invented beyond what they say, and anything not recorded is marked so.

- Asset: `font.vault-glyphs` (font, TrueType, 16 px glyphs)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-font-pro`)
- Batch: M6-ART-WORLD, manifest `art/pixellab/manifest-m6-art-world.json` (written and committed before the first call; owner approval 2026-12-01, cap 560 generations)
- For: the Silent Vault's relic glyphs (vault.nacre.silent, Meridian), as Prism-Under-Rain (Quor) reads them: 'relic stone, which reads like old poetry with the vowels taken out'
- Generated: 2026-12-01T23:39:04.796705+00:00 (first sidecar `date`)
- Raw results (unmodified): `art/pixellab/raw/font.vault-glyphs/1.ttf`, `art/pixellab/raw/font.vault-glyphs/1.atlas.png`, `art/pixellab/raw/font.vault-glyphs/2.ttf`, `art/pixellab/raw/font.vault-glyphs/2.atlas.png`, each call with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/font.vault-glyphs/2.ttf`
- Cleaned: `art/pixellab/clean/font.vault-glyphs.ttf` → served as `public/assets/fonts/font.vault-glyphs.ttf` by `npm run art:compile` (generated output, not committed); mapped in `content/illustrations.json`
- Recorded by: M6-ART-WORLD art session, 2026-12-01

## Requests (from the sidecars)

Call (1.ttf, 1.atlas.png): `POST https://api.pixellab.ai/v2/generate-font-pro`, background job `7a19755f-9cfb-4067-a3cd-1d64c784c0a7`; sidecar note: “main pass: one call per people / per font”. Charged 15.0 generations (receipt); seed 0; generation id `d7594909-1451-4182-af61-011a8e0603aa`.

- `weight`: Regular
- `glyph_px`: 16
- `font_name`: Beltborn Vault Glyphs
- `description` (the prompt):

  > Ancient crystalline alien relic script carved on a sealed vault: glyphs made of thin concentric arcs, broken rings, single dots and straight seam lines like light through cracked glass, resonant and geometric, every character a distinct alien glyph that does not look like a Latin letter, consistent stroke width, readable at small size

Call (2.ttf, 2.atlas.png): `POST https://api.pixellab.ai/v2/generate-font-pro`, background job `ffddd13e-da3a-4ff6-98fa-29f4bf02326d`; sidecar note: “retake: take 1 read as decorated Latin letters”. Charged 15.0 generations (receipt); seed 0; generation id `c556c84a-6dff-4b91-be1b-bda3ff619c79`.

- `weight`: Regular
- `glyph_px`: 16
- `font_name`: Beltborn Vault Glyphs
- `description` (the prompt):

  > Glyphs of a long-dead alien machine civilisation carved on a sealed vault. Each character is an abstract geometric sigil built only from concentric circle arcs, broken rings, short radial ticks, single dots and one straight seam line, like a lock dial or a small constellation. Not based on the Latin alphabet: no character may resemble any letter or digit. Every glyph distinct, thin consistent stroke, readable at small size

Generations used for this asset: 30 (sum of the receipts in `docs/testing/evidence/m6-art-world/ledger.jsonl`).

## Selection

Take 1 (kept in raw/) reads as decorated Latin capitals and lower case, so it cannot stand for an unread relic script. Take 2 is rings, dials, stars and crosses, none of them a Latin letter. Weakness: several glyphs look alike and they fill the whole 16 px cell, so runs of them read as a pattern; the game draws them large with letter spacing.

## Cleaning

- Copied byte for byte from the raw TTF; no edit. The 80-glyph atlas PNG beside it in raw/ is for review only.
- Name table (read with a local parser): family, subfamily, unique id `PixelLab;...;1.0`, full name, version 1.000 and PostScript name only; no copyright, licence or licence-URL entry. Maps A–Z, a–z, 0–9, space and `. , ! ? : ; ' " - + ( ) / % * = _ $` (81 characters). Other characters fall back to the next font in the CSS stack.

## Review

- Looked at 1× and 4× and in the running game by the M6-ART-WORLD art session (contact sheet `docs/testing/evidence/m6-art-world/contact-sheet.png`): no real text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API responses carry no licence or terms text (checked); the PixelLab terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
