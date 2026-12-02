# creature.lurker

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 creature template). Written from the request sidecars in `art/pixellab/raw/creature.lurker/`, the batch manifest and the charge ledger; anything not recorded there is marked so.

- Asset: `creature.lurker` (creature, 80×80, top-down facing north, transparent background, pivot at the centre)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M6-FAUNA-MIMIC, manifest `art/pixellab/manifest-m6-fauna-mimic.json` (written and committed before the first call; owner approval 2026-12-02, cap 150 generations)
- Use: the awakened form of a Falserock (src/domain/falserocks.ts); the dormant form is our own procedural rock (`art/pixellab/dormant/lurker-dormant-80.png`), not generated
- Generated: 2026-12-02T00:44:47.656647+00:00 (sidecar `date`), background job `1553b3cb-fc11-44c0-a201-4ea3b6141e0e`
- Raw results (unmodified): `art/pixellab/raw/creature.lurker/1.png` … `9.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/creature.lurker/4.png`
- Cleaned: `art/pixellab/clean/creature.lurker.png` → compiled by `npm run art:compile` into the sprite atlas (frame `creature.lurker`, registry `source: "pixellab"`)
- Recorded by: M6-FAUNA-MIMIC session, 2026-12-02

## Request (from the sidecars)

- `image_size`: {"width": 80, "height": 80}; `no_background`: true
- `target_palette`: the 25 colours of the ramps space-navy, belt-rock, industrial-ochre, pelagi-coral, hazard-red of `art/style/palette.json`, `max_colors` 24
- `style_image`: `art/pixellab/clean/creature.comet-maw.png`, usage "art style only: outline, flat cel shading and detail level of this game's creature sprites; not the subject, not its colours"
- `reference_images`: `art/pixellab/dormant/lurker-dormant-80.png`, usage "subject reference: this exact iron-rich rock is the creature's crust, the same colours and the same glowing ochre seams; draw the rock cracked open along those seams with the creature unfurling from inside"
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `description` (the prompt):

  > Original top-down deep-space creature sprite, facing north, centred, transparent background, true pixel art with hard pixels, a dark one-pixel outline and light from the upper left. An ambush grazer that disguises itself as a rich iron-ore asteroid: its rocky brown crust (iron stone with bright ochre ore seams) has cracked open into four thick plates along the glowing seams, and from the gaps unfurl six short fleshy coral-pink tendrils with warm red tips, curling outward; in the middle a round soft coral mouth ringed with small teeth faces north. Still clearly half rock, half animal. No text, no eyes on stalks, not a spider, not a known franchise creature.

- Charge: 15 generations (the job receipt's `usage`); balance 5035.1 → 5020.1 around the call.

An earlier attempt of the same request was refused by the API with 422 before anything was charged (the palette name was over 100 characters); it is in the ledger with 0 generations.

## Selection

Nine candidates, all on palette (9-14 colours, none off the game palette, hard alpha). 4 reads best as the dormant rock opened: four crust plates still carrying the ochre seams, six curling coral tendrils and a round toothed mouth, the body centred. 2 and 5 show more flesh than rock; 6 and 7 too little creature; 9 is a different silhouette (a two-plate maw).

## Cleaning

- None to the visible pixels: the cleaned file is the raw candidate pixel for pixel; only the colour under fully transparent pixels was set to 0. Hard alpha, every colour from `art/style/palette.json`.

## Review

- Looked at 3× to 8× on the game navy (`docs/testing/evidence/m6-fauna-mimic/contact-sheet.png`) and in the built game (same folder). Style gate: palette colours only, hard alpha, true resolution, facing north (checked by `npm run art:compile`).
- No text, logo or recognisable franchise creature noticed. Not a substitute for the owner's review; candidate until approved in `docs/production/ART_REVIEW.md`.
- Terms: see `art/provenance/pixellab-m6-fauna-mimic.md` (terms read second-hand in M6-ART-EXP; a first-hand snapshot is still owed).
