# item.lure-ore

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecar in `art/pixellab/raw/item.lure-ore/`, the batch manifest and the charge ledger.

- Asset: `item.lure-ore` (item-art, 64×64, transparent background)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/map-objects`)
- Batch: M6-FAUNA-MIMIC, manifest `art/pixellab/manifest-m6-fauna-mimic.json` (written and committed before the first call; owner approval 2026-12-02, cap 150 generations)
- For: resource.lure-ore
- Generated: 2026-12-02T00:57:48.756930+00:00 (sidecar `date`), background job `d4c77e29-fc48-4058-95da-45c00f6b601e`
- Raw results (unmodified): `art/pixellab/raw/item.lure-ore/1.png` with its sidecar `1.json`
- Chosen: `art/pixellab/raw/item.lure-ore/1.png`
- Cleaned: `art/pixellab/clean/item.lure-ore.png` → served as `public/assets/items/item.lure-ore.png` by `npm run art:compile`; mapped in `content/illustrations.json`
- Recorded by: M6-FAUNA-MIMIC session, 2026-12-02

## Request (from the sidecar)

- `image_size` 64×64; `view` low top-down; `outline` single color outline; `shading` medium shading; `detail` medium detail; `color_image` `docs/testing/evidence/m6-art-world/palette-swatch.png` (the game palette, forced)
- `description`:

  > A single game inventory item illustration, pixel art, centred, whole object visible with a little margin, clean dark outline, light from the upper left, no text, no background: a smooth, glossy lump of warm amber-gold mineral that glows softly from inside, grown in rounded layers like a pearl, with a few dark iron flecks caught in it

Charged 1 generation (usage).

## Selection and cleaning

The only take: a glossy amber lump in rounded layers with dark flecks, whole in frame, lit from the upper left. 13 colours, hard alpha, pixels as generated; only the colour under transparent pixels zeroed.

## Review

- Candidate until the owner approves it in `docs/production/ART_REVIEW.md`.
- Terms: see `art/provenance/pixellab-m6-fauna-mimic.md` (terms read second-hand in M6-ART-EXP; a first-hand snapshot is still owed).
