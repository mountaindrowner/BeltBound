# scene.dock.freeport

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/scene.dock.freeport/`, the batch manifest and the charge ledger; nothing here is invented beyond what they say, and anything not recorded is marked so.

- Asset: `scene.dock.freeport` (dock-backdrop, 480×270, opaque)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M6-ART-WORLD, manifest `art/pixellab/manifest-m6-art-world.json` (written and committed before the first call; owner approval 2026-12-01, cap 560 generations)
- For: station.drift.freeport (Freeport Compact (faction.freeport-compact), Freeport sector, Drift system)
- Generated: 2026-12-01T23:38:47.384946+00:00 (first sidecar `date`)
- Raw results (unmodified): `art/pixellab/raw/scene.dock.freeport/1.png`, each call with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/scene.dock.freeport/1.png`
- Cleaned: `art/pixellab/clean/scene.dock.freeport.png` → served as `public/assets/scenes/scene.dock.freeport.png` by `npm run art:compile` (generated output, not committed); mapped in `content/illustrations.json`
- Recorded by: M6-ART-WORLD art session, 2026-12-01

## Requests (from the sidecars)

Call (1.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `85a0613e-eec3-4903-9750-f82fcde9d46a`; sidecar note: “main pass: one call per station”. Charged 25.0 generations (receipt); seed 585410311; generation id `ffb2ce16-6d79-4d21-a132-c93a8bfb0009`.

- `image_size`: {"width": 480, "height": 270}
- `no_background`: false
- `target_palette`: {"max_colors": 64}
- `style_image`: art/pixellab/clean/scene.intro.01-reach.png (art style only: pixel density, dithering, outline and shading of this scene series; not its subject or colours)
- `style_options`: {"color_palette": false, "outline": true, "detail": true, "shading": true}
- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, strong readable silhouettes, mostly dark mid-tone values with a calm empty area in the middle so text panels laid over it stay readable. Inside Freeport, a neutral smugglers' harbour: a ramshackle market concourse built inside an old ore carrier's hold, walls patched from other ships' hull sections welded together (ochre, white, rust, brass and plain steel), mooring spars and hanging lamps, salvage stalls piled with scrap, a crane holding a cut hull section, a round glowing fluid tank bolted to the wall, strings of small market lights. Through a gap in the hull, a huge banded violet giant with a green aurora on its night side. Midnight violet and rust palette, a night-market mood. Wide cinematic interior view from a docked ship's berth. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

Generations used for this asset: 25 (sum of the receipts in `docs/testing/evidence/m6-art-world/ledger.jsonl`).

## Selection

Patchwork hull plates in several makers' colours, a crane with a cut hull section, a round glowing tank on the wall, market stalls and string lights; the violet giant with its green aurora through a hole in the hull.

## Cleaning

- Size: 480×270 as generated; no crop, pad or resampling.
- Alpha: fully opaque as generated.
- Colours: 64, unchanged.
- Script: a throwaway local script (scratchpad); no generator was called.

## Review

- Looked at 1× and 4× and in the running game by the M6-ART-WORLD art session (contact sheet `docs/testing/evidence/m6-art-world/contact-sheet.png`): no real text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API responses carry no licence or terms text (checked); the PixelLab terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
