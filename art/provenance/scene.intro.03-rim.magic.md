# scene.intro.03-rim.magic

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/scene.intro.03-rim.magic/` and the batch ledger; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `scene.intro.03-rim.magic` (intro-scene, 480×270, opaque), a candidate replacement for `scene.intro.03-rim` (that file is not touched)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M7-ART-01 sub-batch A, manifest `art/pixellab/manifest-m7-art-01a.json` (written and committed before the first call; it records the owner's approval of batch M7-ART-01 on 2026-12-07, a whole-batch cap of 800 subscription generations and this sub-batch's own cap of 420)
- Manifest note: the rim reopened: the wheel station, humstone-veined rocks, violet engine fire, a small castle sanctum in its bubble, something drifting in
- Generated: 2026-12-07T21:56:42.798102+00:00 to 2026-12-07T22:27:15.869250+00:00 (sidecar `date`s, one call per take)
- Raw results (unmodified): `art/pixellab/raw/scene.intro.03-rim.magic/1.png`, `art/pixellab/raw/scene.intro.03-rim.magic/2.png`, `art/pixellab/raw/scene.intro.03-rim.magic/3.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/scene.intro.03-rim.magic/3.png`; second pick (`.alt`): `art/pixellab/raw/scene.intro.03-rim.magic/2.png`
- Cleaned: `art/pixellab/clean/intro-magic/scene.intro.03-rim.magic.png` and `art/pixellab/clean/intro-magic/scene.intro.03-rim.magic.alt.png` (a subfolder `npm run art:compile` does not read: not built into the game until the owner approves and the scene is wired)
- Wired (2026-12-07): the pick was copied byte for byte over `art/pixellab/clean/scene.intro.03-rim.png` and is served under that id (record `art/provenance/scene.intro.03-rim.md`). The `.alt` stays in `intro-magic/`, kept as an alternative, not used.
- Recorded by: M7-ART-01 sub-batch A session, 2026-12-07

## Requests (from the sidecars)

Common to every take: `image_size` 480×270, `no_background` false, `target_palette` `{"max_colors":64}`, `style_image` `art/pixellab/clean/scene.intro.03-rim.png` ("art style only: pixel density, dithering, outline and shading of this intro scene series; not its subject or colours"), `style_options` `{"color_palette":false,"outline":true,"detail":true,"shading":true}`. Reference images:
- `art/pixellab/clean/scene.intro.03-rim.png`: “composition and the station design only: keep this wheel station on the right, the belt and ringed planet on the left; ship engine flames become violet”

Take 1 (`1.png`): background job `8df6529f-3637-4e70-88c0-404e66979397`; round 1, manifest prompt.

- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents and glowing violet humstone magic, strong readable silhouettes. Far in the future, magic is measured engineering: violet crystal and sigils held in steel instruments with gauges and cables. A busy frontier space dock on the rim of an asteroid belt: a worn wheel-shaped station with docking arms, cargo cranes and many lit windows on the right, small mining ships, tugs and boxy cargo haulers coming and going with bright violet engine flames, the near asteroids on the left cracked with glowing violet humstone crystal veins, a ringed planet beyond. Far off in the upper middle, small: a sanctum, a little rock spinning inside a clear violet bubble of light, a tiny old stone castle with towers standing on the rock and a thin steel ring around the bubble. In the far upper left deep space, something strange drifting in: a faint dark unknown shape with a few cold pale lights. Lively, scrappy, hopeful, a little uncanny. Wide cinematic composition. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 25 generations; seed 1172473636; generation id `dd2f9397-49bb-4e93-8e4d-04e322837acb`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 3804 → 64 after PixelLab's quantization; account balance 4659.1 → 4624.1 around the call (the drop can include sub-batch B's calls on the same account).

Take 2 (`2.png`): background job `01008e5d-eb34-44e7-8c22-05114e18b75f`; round2: round 1 take (1.png) has the violet veins, violet engine fire and a clear castle sanctum, but nothing strange drifting in from deep space; the drifter is spelled out and placed at the left edge.

- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents and glowing violet humstone magic, strong readable silhouettes. Far in the future, magic is measured engineering: violet crystal and sigils held in steel instruments with gauges and cables. A busy frontier space dock on the rim of an asteroid belt: a worn wheel-shaped station with docking arms, cargo cranes and many lit windows on the right, small mining ships, tugs and boxy cargo haulers coming and going with bright violet engine flames, the near asteroids on the left cracked with glowing violet humstone crystal veins, a ringed planet beyond. Far off in the upper middle, small: a sanctum, a little rock spinning inside a clear violet bubble of light, a tiny old stone castle with towers standing on the rock and a thin steel ring around the bubble. At the far left edge, half hidden among the dark rocks, something strange drifting in from deep space: a large dark angular unknown shape, not a ship and not a rock, with three cold pale green-white lights along it. Lively, scrappy, hopeful, a little uncanny. Wide cinematic composition. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 25 generations; seed 2026504126; generation id `962c3202-f55d-41bf-a775-c8d230058cf5`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 3548 → 64 after PixelLab's quantization; account balance 4364.1 → 4329.1 around the call (the drop can include sub-batch B's calls on the same account).

Take 3 (`3.png`): background job `39711a04-55be-4fed-90b6-e86292f34888`; round3: take 2 has every element of the brief (veins, violet fire, castle sanctum, the drifter); a third take with the round 2 prompt for an alternative pick that also shows the drifter (take 1 lacks it).

- `description`: the same as the previous take.

- Response: usage 25 generations; seed 1102184174; generation id `f7e46ebc-cad7-42a1-b43f-7863e402214a`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 3750 → 64 after PixelLab's quantization; account balance 4164.1 → 4119.1 around the call (the drop can include sub-batch B's calls on the same account).

Generations used for this asset: 75 (sum of the sidecars' `usage`).

## Selection

Picked take 3. The current 03's wheel station and composition are kept; the near rocks carry glowing violet humstone veins, the ships burn violet, humstone crystals are set into the station's ring, and small at the top a sanctum: a rock with a tiny towered stone castle inside a violet bubble with a thin steel ring round it. At the left edge a large dark angular shape with three cold pale lights drifts in: 'things that drift in from deep space'. Second pick (`.alt`): take 2, the same with a smaller, subtler drifter half hidden at the left edge and fewer crystals on the station. Take 1 (no drifter: the first prompt put it at the far upper left and it was not drawn) is kept in raw/.

## Cleaning

- `art/pixellab/clean/intro-magic/scene.intro.03-rim.magic.png` from `3.png`: 480×270 as generated, no crop, pad or resampling; fully opaque; 64 colours; pixel-identical to the raw (checked).
- `art/pixellab/clean/intro-magic/scene.intro.03-rim.magic.alt.png` from `2.png`: 480×270 as generated, no crop, pad or resampling; fully opaque; 64 colours; pixel-identical to the raw (checked).
- Script: a throwaway local script (fill any fully transparent edge row or column by repeating its neighbour, then assert 480×270, all alpha 255 and at most 64 colours); no generator was called.

## Review

- Looked at 1× and 2× (review sheet `docs/testing/evidence/m7-art-01/intro-before-after.png`) by the sub-batch A session: the drifter in take 3 could read as a dark ship rather than something unknown; take 2's is subtler. The sanctum is about 20 px across, readable at 2× and small at 1× (it is meant to be far off). No text or logo noticed. No text, logo or recognizable franchise character noticed. Not a substitute for the owner's review. Not yet seen in the running intro: the files are not wired into the game.
- Owner decision: the pick, into the game, 2026-12-07; the `.alt`, kept as alternative, not used (`docs/production/ART_REVIEW.md`). Not marked approved: candidate.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
