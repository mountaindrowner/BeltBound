# creature.pebble-mite

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 creature template). Written from the request sidecars in `art/pixellab/raw/creature.pebble-mite/`, the batch manifest and the charge ledger; anything not recorded there is marked so.

- Asset: `creature.pebble-mite` (creature, 32×32, top-down facing north, transparent background, pivot at the centre)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M6-FAUNA-MIMIC, manifest `art/pixellab/manifest-m6-fauna-mimic.json` (written and committed before the first call; owner approval 2026-12-02, cap 150 generations)
- Use: the awakened form of a Falserock (src/domain/falserocks.ts); the dormant form is our own procedural rock (`art/pixellab/dormant/mite-dormant-32.png`), not generated
- Generated: 2026-12-02T00:46:33.590969+00:00 (sidecar `date`), background job `de7a0bb8-9914-4eef-af2d-7abf26143da0`
- Raw results (unmodified): `art/pixellab/raw/creature.pebble-mite/1.png` … `64.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/creature.pebble-mite/13.png`
- Cleaned: `art/pixellab/clean/creature.pebble-mite.png` → compiled by `npm run art:compile` into the sprite atlas (frame `creature.pebble-mite`, registry `source: "pixellab"`)
- Recorded by: M6-FAUNA-MIMIC session, 2026-12-02

## Request (from the sidecars)

- `image_size`: {"width": 32, "height": 32}; `no_background`: true
- `target_palette`: the 25 colours of the ramps space-navy, belt-rock, industrial-ochre, pelagi-coral, hazard-red of `art/style/palette.json`, `max_colors` 16
- `style_image`: `art/pixellab/clean/creature.comet-maw.png`, usage "art style only: outline, flat cel shading and detail level of this game's creature sprites; not the subject, not its colours"
- `reference_images`: `art/pixellab/dormant/mite-dormant-32.png`, usage "subject reference: this pebble of iron stone is the creature's shell, same colours; draw it split open in two halves like a beetle's wing cases"
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `description` (the prompt):

  > Original tiny top-down space creature sprite, facing north, centred, transparent background, true pixel art with hard pixels and a dark one-pixel outline, light from the upper left. A pebble mite: a small creature disguised as a pebble of brown iron stone; its stone shell has split into two halves that open sideways like beetle wing cases, showing a soft coral-pink body with a warm red glowing belly, six short hooked legs and two little grabbing mandibles at the front (north). Small, about 16 pixels across, lots of empty space around it. No text, not a spider, not a known franchise creature.

- Charge: 10 generations (the job receipt's `usage`); balance 5020.1 → 5010.1 around the call.

An earlier attempt of the same request was refused by the API with 422 before anything was charged (the palette name was over 100 characters); it is in the ledger with 0 generations.

## Selection

64 candidates (8-11 colours, all on palette). Nearly all draw the same beetle: two stone wing cases opened over a coral body, head with antennae north. 13 has the greyest cases, nearest the iron pebble it unfolds from (the others lean to ochre-brown). Candidate 1 is a plain pebble.

## Cleaning

- None to the visible pixels: the cleaned file is the raw candidate pixel for pixel; only the colour under fully transparent pixels was set to 0. Hard alpha, every colour from `art/style/palette.json`.

## Review

- Looked at 3× to 8× on the game navy (`docs/testing/evidence/m6-fauna-mimic/contact-sheet.png`) and in the built game (same folder). Style gate: palette colours only, hard alpha, true resolution, facing north (checked by `npm run art:compile`).
- No text, logo or recognisable franchise creature noticed. Not a substitute for the owner's review; candidate until approved in `docs/production/ART_REVIEW.md`.
- Terms: see `art/provenance/pixellab-m6-fauna-mimic.md` (terms read second-hand in M6-ART-EXP; a first-hand snapshot is still owed).
