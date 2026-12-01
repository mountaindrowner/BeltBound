# scene.dock.dock-nine

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/scene.dock.dock-nine/`, the batch manifest and the charge ledger; nothing here is invented beyond what they say, and anything not recorded is marked so.

- Asset: `scene.dock.dock-nine` (dock-backdrop, 480×270, opaque)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M6-ART-WORLD, manifest `art/pixellab/manifest-m6-art-world.json` (written and committed before the first call; owner approval 2026-12-01, cap 560 generations)
- For: station.anchor.dock-nine (Belt Union (faction.belt-union), Dock Nine sector, Anchor system)
- Generated: 2026-12-01T23:38:41.387882+00:00 (first sidecar `date`)
- Raw results (unmodified): `art/pixellab/raw/scene.dock.dock-nine/1.png`, each call with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/scene.dock.dock-nine/1.png`
- Cleaned: `art/pixellab/clean/scene.dock.dock-nine.png` → served as `public/assets/scenes/scene.dock.dock-nine.png` by `npm run art:compile` (generated output, not committed); mapped in `content/illustrations.json`
- Recorded by: M6-ART-WORLD art session, 2026-12-01

## Requests (from the sidecars)

Call (1.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `fa92cc45-3ab5-4a46-a0c8-e8a236c10783`; sidecar note: “main pass: one call per station”. Charged 25.0 generations (receipt); seed 1326005440; generation id `335c72f3-cd95-47e1-b8fa-49cf8bea8773`.

- `image_size`: {"width": 480, "height": 270}
- `no_background`: false
- `target_palette`: {"max_colors": 64}
- `style_image`: art/pixellab/clean/scene.intro.01-reach.png (art style only: pixel density, dithering, outline and shading of this scene series; not its subject or colours)
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, strong readable silhouettes, mostly dark mid-tone values with a calm empty area in the middle so text panels laid over it stay readable. Inside Dock Nine, the Belt Union's wheel station in the Anchor system: a worn, busy working docking bay. Ochre-painted Union Works gantries and cargo cranes, hazard-striped bulkheads, stacked ore crates and container pallets, a small boxy mining ship clamped in a cradle under work lamps, hoses and patched panels everywhere. Through a big curved viewport on the right, an orange banded ring giant with a red storm and a small grey moon. Steel grey, industrial ochre and coolant teal palette. Practical, scuffed, lived-in and safe. Wide cinematic interior view from a docked ship's berth. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

Generations used for this asset: 25 (sum of the receipts in `docs/testing/evidence/m6-art-world/ledger.jsonl`).

## Selection

Reads as a Union working bay: ochre gantries, hazard stripes, crates and a boxy miner in a cradle, the orange ring giant with its red storm and a grey moon through the viewport (as in the Dock Nine sky). The middle and lower half are dark and quiet under the scrim.

## Cleaning

- Size: 480×270 as generated; no crop, pad or resampling.
- Alpha: fully opaque as generated.
- Colours: 64, unchanged.
- Script: a throwaway local script (scratchpad); no generator was called.

## Review

- Looked at 1× and 4× and in the running game by the M6-ART-WORLD art session (contact sheet `docs/testing/evidence/m6-art-world/contact-sheet.png`): no real text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API responses carry no licence or terms text (checked); the PixelLab terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
