# creature.false-moon

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 creature template). Written from the request sidecars in `art/pixellab/raw/creature.false-moon/`, the batch manifest and the charge ledger; anything not recorded there is marked so.

- Asset: `creature.false-moon` (creature, 128×128, top-down facing north, transparent background, pivot at the centre)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M6-FAUNA-MIMIC, manifest `art/pixellab/manifest-m6-fauna-mimic.json` (written and committed before the first call; owner approval 2026-12-02, cap 150 generations)
- Use: the awakened form of a Falserock (src/domain/falserocks.ts); the dormant form is our own procedural rock (`art/pixellab/dormant/moon-dormant-128.png`), not generated
- Generated: 2026-12-02T00:48:56.439406+00:00 (sidecar `date`), background job `4dd3c2bc-267c-4deb-8d1b-ad602889222e`
- Raw results (unmodified): `art/pixellab/raw/creature.false-moon/1.png` … `4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/creature.false-moon/1.png`
- Cleaned: `art/pixellab/clean/creature.false-moon.png` → compiled by `npm run art:compile` into the sprite atlas (frame `creature.false-moon`, registry `source: "pixellab"`)
- Recorded by: M6-FAUNA-MIMIC session, 2026-12-02

## Request (from the sidecars)

- `image_size`: {"width": 128, "height": 128}; `no_background`: true
- `target_palette`: the 25 colours of the ramps space-navy, belt-rock, industrial-ochre, pelagi-coral, hazard-red of `art/style/palette.json`, `max_colors` 24
- `style_image`: `art/pixellab/clean/creature.comet-maw.png`, usage "art style only: outline, flat cel shading and detail level of this game's creature sprites; not the subject, not its colours"
- `reference_images`: `art/pixellab/dormant/moon-dormant-128.png`, usage "subject reference: this cratered iron moonlet is the creature's back shell, same colours and craters; draw it rolled over so we see the animal's underside"
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `description` (the prompt):

  > Original top-down deep-space creature sprite, facing north, centred, transparent background, true pixel art with hard pixels, a dark one-pixel outline and light from the upper left. A huge slow grazer whose back is a cratered brown iron moonlet: it has rolled over to show its underside, a broad ridged coral-pink belly framed by the rim of the rocky shell, a wide filter mouth at the north edge lined with pale baleen plates, and a ring of stubby paddle-like tentacles round the rim, tips glowing warm red. Massive, calm, animal. No text, no eyes on stalks, not a known franchise creature.

- Charge: 10 generations (the job receipt's `usage`); balance 5010.1 → 5000.1 around the call.

An earlier attempt of the same request was refused by the API with 422 before anything was charged (the palette name was over 100 characters); it is in the ledger with 0 generations.

## Selection

Four candidates (11-12 colours, on palette). 1 keeps the round cratered shell of the moonlet as a rim, a ridged coral belly, baleen mouth north and paddle tips round the edge; 2 is narrower, 3 adds fins, 4 has rock lumps at the sides that read as a second creature.

## Cleaning

- None to the visible pixels: the cleaned file is the raw candidate pixel for pixel; only the colour under fully transparent pixels was set to 0. Hard alpha, every colour from `art/style/palette.json`.

## Review

- Looked at 3× to 8× on the game navy (`docs/testing/evidence/m6-fauna-mimic/contact-sheet.png`) and in the built game (same folder). Style gate: palette colours only, hard alpha, true resolution, facing north (checked by `npm run art:compile`).
- No text, logo or recognisable franchise creature noticed. Not a substitute for the owner's review; candidate until approved in `docs/production/ART_REVIEW.md`.
- Terms: see `art/provenance/pixellab-m6-fauna-mimic.md` (terms read second-hand in M6-ART-EXP; a first-hand snapshot is still owed).
