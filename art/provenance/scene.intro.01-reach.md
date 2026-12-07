# scene.intro.01-reach

Provenance record for the scene image served under this id. Since 2026-12-07 it is the M7-ART-01 sub-batch A pick for this beat (the magic story); the previous painting (M5-ART-01) is recorded below and stays in git history (`git log -- art/pixellab/clean/scene.intro.01-reach.png`).

- Asset: `scene.intro.01-reach` (intro-scene, 480×270, opaque)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Source: `art/pixellab/clean/intro-magic/scene.intro.01-reach.magic.png` (the pick, not the `.alt`), copied byte for byte over `art/pixellab/clean/scene.intro.01-reach.png`. Its full record (batch, manifest, prompts, takes, selection, cleaning, review) is `art/provenance/scene.intro.01-reach.magic.md`; the batch summary is `art/provenance/pixellab-m7-art-01a.md`.
- Cleaned: `art/pixellab/clean/scene.intro.01-reach.png` → served as `public/assets/scenes/scene.intro.01-reach.png` by `npm run art:compile` (generated output, not committed). Same id as before, so `src/render/intro-script.ts` is unchanged.
- Owner decision: into the game, 2026-12-07 (shown `docs/testing/evidence/m7-art-01/intro-before-after.png` with the lead's pick for all five slides: "yes lets do it"). Not marked approved: still a candidate in `docs/production/ART_REVIEW.md`.
- Terms: no PixelLab terms snapshot or licence is recorded yet (masterplan §09.1); do not assume exclusive rights.
- Wired by: M7-ART-01 wiring session, 2026-12-07.

## Previous painting (M5-ART-01, replaced 2026-12-07)

The record below describes the painting this id served until 2026-12-07. The file is no longer in the working tree; it stays in git history.

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/scene.intro.01-reach/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `scene.intro.01-reach` (intro-scene, 480×270, opaque)
- Approval (then): candidate
- Tool (then): PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-01, manifest `art/pixellab/manifest.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 generation calls)
- Manifest note: the Vesper Reach: belt and Meridian gate wreckage under a ringed giant
- Generated: 2026-11-28T08:51:31.696814+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-28T08:51:38.470609+00:00
- Raw results (unmodified): `art/pixellab/raw/scene.intro.01-reach/1.png`, `art/pixellab/raw/scene.intro.01-reach/2.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/scene.intro.01-reach/2.png` (candidate 1 of 1 in its call)
- Cleaned: `art/pixellab/clean/scene.intro.01-reach.png` → served as `public/assets/scenes/scene.intro.01-reach.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-01 integration session, 2026-11-28

### Request (from the sidecar)

Call for 1.png: `POST https://api.pixellab.ai/v2/create-image-pixen`, no background job id recorded; sidecar note: “scene sub-batch (pixen)”.

- `image_size`: 480×272
- `no_background`: false
- `detail`: `"highly detailed"`
- `outline`: `"selective outline"`
- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents, strong readable silhouettes. The Vesper Reach: a vast asteroid belt sweeping across the frame from lower left to the right, thousands of rocks from huge foreground boulders to tiny distant specks, drifting among them the broken arcs and girders of enormous ancient ring-gate wreckage, under a giant ochre-banded gas planet with a thin tilted ring in the upper right, a sense of immense scale and quiet, sparse cold stars. Wide cinematic composition. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 1 generations for the call; no response metadata was recorded for this call.

Call for 2.png: `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `c95bb65b-8ed6-4924-b3ba-27d3d3b1bc06`; sidecar note: “scene sub-batch (pro)”.

- `image_size`: 480×270
- `no_background`: false
- `target_palette`: `{"max_colors":64}`
- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents, strong readable silhouettes. The Vesper Reach: a vast asteroid belt sweeping across the frame from lower left to the right, thousands of rocks from huge foreground boulders to tiny distant specks, drifting among them the broken arcs and girders of enormous ancient ring-gate wreckage, under a giant ochre-banded gas planet with a thin tilted ring in the upper right, a sense of immense scale and quiet, sparse cold stars. Wide cinematic composition. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 25 generations for the call; seed 691879998; generation id `20af3434-6213-4dca-9e4a-9684c759bcac`; billing_usage `{"usd":0,"type":"generations","generations":25}`; usage_cost_usd 0.1500 (as reported; billed in subscription generations); PixelLab style reference `general_images/general_no_background_341x341_3.png`; colours 23617 → 64 after PixelLab's quantization.

Generations used for this asset: 26 (one figure per call, from the sidecar `usage`).

### Selection

Picked by the integration session (M5-ART-01): it follows the brief closely (the belt sweeping across the frame, broken ring-gate arcs and girders among the rocks, the banded ringed giant upper right), it is exactly 480×270, and the intro’s text plate stays legible over it (checked in the running intro at 844×390 @2x and @3x and 1024×768 @2x). Candidate 1 (create-image-pixen, 480×272) is a strong image too, but a bright sun in the upper left competes with the giant and its intact ring reads as a working portal rather than wreckage; it is kept in raw/ as an alternative.

### Cleaning

- Size: 480×270 as generated; no crop, pad or resampling.
- Alpha: already fully opaque; no change.
- Colours: 64, unchanged; no semi-transparent pixels. The cleaned file is pixel-identical to the raw (checked).
- Script: a throwaway local script (repeat-edge-row fill, then assert 480×270 and all alpha 255); no generator was called.

### Review

- Looked at 1× and 4× (and in the running game) by the integration session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision (then): pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
