# scene.intro.04-transit

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/scene.intro.04-transit/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `scene.intro.04-transit` (intro-scene, 480×270, opaque)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-01, manifest `art/pixellab/manifest.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 generation calls)
- Manifest note: the Kestrel in lane transit
- Generated: 2026-11-28T08:59:39.702227+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T08:59:46.084309+00:00
- Raw results (unmodified): `art/pixellab/raw/scene.intro.04-transit/1.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/scene.intro.04-transit/1.png` (candidate 1 of 1 in its call)
- Cleaned: `art/pixellab/clean/scene.intro.04-transit.png` → served as `public/assets/scenes/scene.intro.04-transit.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-01 integration session, 2026-11-28

## Request (from the sidecar)

Call (1.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `6a904fd2-ae18-4e0b-8fcd-4df5f48c2a4d`; sidecar note: “scene sub-batch (pro)”.

- `image_size`: 480×270
- `no_background`: false
- `target_palette`: `{"max_colors":64}`
- `reference_images`: `/tmp/claude-0/-home-user-BeltBound/0c1efa1a-9595-5dc0-aa9e-9c1755a5316c/scratchpad/ref/kestrel-4x.png` (160×192; a throwaway scratch file, not kept), usage: “the ship's design only (the game sprite ship.kestrel.base, top-down, nose up, nearest-neighbour 4x): square steel core with a teal cockpit dome, ochre side pods with hazard marks, twin forward mining booms; draw this same ship small in the scene”
- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents, strong readable silhouettes. A small battered survey mining ship seen from above and slightly behind, orange and steel hull with a square core and twin forward mining booms, flying fast along a shipping lane, long streaks of stretched starlight rushing past, a bright teal lane beacon ahead, motion and speed, the ship small in the lower middle. Wide cinematic composition. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 25 generations for the call; seed 1658396941; generation id `44f89b43-2e91-4fbb-bbb3-4328aafa2c3d`; billing_usage `{"usd":0,"type":"generations","generations":25}`; usage_cost_usd 0.1500 (as reported; billed in subscription generations); PixelLab style reference `general_images/general_no_background_341x341_5.png`; colours 30 → 30 after PixelLab's quantization.

Generations used for this asset: 25 (one figure per call, from the sidecar `usage`).

## Selection

Only one candidate was generated (`1.png`); it is used.

## Cleaning

- Size: 480×270 as generated; no crop, pad or resampling.
- Alpha: rows 0 and 269 came back fully transparent (a 2-row border; every other pixel opaque). Each was filled by repeating its neighbouring row (row 0 ← row 1, row 269 ← row 268), so the scene is fully opaque.
- Colours: 30, unchanged; no semi-transparent pixels. No other pixel was touched (checked: the cleaned file differs from the raw only in the rows listed).
- Script: a throwaway local script (repeat-edge-row fill, then assert 480×270 and all alpha 255); no generator was called.

## Review

- Looked at 1× and 4× (and in the running game) by the integration session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
