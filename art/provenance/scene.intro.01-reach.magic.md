# scene.intro.01-reach.magic

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/scene.intro.01-reach.magic/` and the batch ledger; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `scene.intro.01-reach.magic` (intro-scene, 480×270, opaque), a candidate replacement for `scene.intro.01-reach` (that file is not touched)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M7-ART-01 sub-batch A, manifest `art/pixellab/manifest-m7-art-01a.json` (written and committed before the first call; it records the owner's approval of batch M7-ART-01 on 2026-12-07, a whole-batch cap of 800 subscription generations and this sub-batch's own cap of 420)
- Manifest note: the Weave measured: the spellbook pushed aside, a humstone crystal in a gauge rig with CRT screens, the belt and ring wreck through the window
- Generated: 2026-12-07T21:52:20.138360+00:00 to 2026-12-07T22:25:26.951246+00:00 (sidecar `date`s, one call per take)
- Raw results (unmodified): `art/pixellab/raw/scene.intro.01-reach.magic/1.png`, `art/pixellab/raw/scene.intro.01-reach.magic/2.png`, `art/pixellab/raw/scene.intro.01-reach.magic/3.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/scene.intro.01-reach.magic/3.png`; second pick (`.alt`): `art/pixellab/raw/scene.intro.01-reach.magic/2.png`
- Cleaned: `art/pixellab/clean/intro-magic/scene.intro.01-reach.magic.png` and `art/pixellab/clean/intro-magic/scene.intro.01-reach.magic.alt.png` (a subfolder `npm run art:compile` does not read: not built into the game until the owner approves and the scene is wired)
- Wired (2026-12-07): the pick was copied byte for byte over `art/pixellab/clean/scene.intro.01-reach.png` and is served under that id (record `art/provenance/scene.intro.01-reach.md`). The `.alt` stays in `intro-magic/`, kept as an alternative, not used.
- Recorded by: M7-ART-01 sub-batch A session, 2026-12-07

## Requests (from the sidecars)

Common to every take: `image_size` 480×270, `no_background` false, `target_palette` `{"max_colors":64}`, `style_image` `art/pixellab/clean/scene.intro.01-reach.png` ("art style only: pixel density, dithering, outline and shading of this intro scene series; not its subject or colours"), `style_options` `{"color_palette":false,"outline":true,"detail":true,"shading":true}`. Reference images:
- `art/pixellab/clean/scene.intro.01-reach.png`: “the view through the window only: this belt, the broken ring-gate arcs and the ringed ochre giant; draw it smaller, seen through the workshop window”

Take 1 (`1.png`): background job `ea69ed43-622c-4e2e-8964-5645eeacb503`; round 1, manifest prompt.

- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents and glowing violet humstone magic, strong readable silhouettes. Far in the future, magic is measured engineering: violet crystal and sigils held in steel instruments with gauges and cables. Inside a cluttered engineer's workshop at night, looking out through a huge wide observation window. On a worn steel workbench in the lower left foreground, a very old thick leather-bound spellbook lies open and shoved aside, its yellowed pages covered in softly glowing violet geometric sigils and circles, a little dusty. On the bench in the lower middle and right, a violet humstone crystal the size of a fist is clamped upright in a steel and brass measuring rig with calipers, dial gauges and coiled cables, wired to two small boxy CRT monitors, one glowing green and one amber, showing simple wave lines and bar graphs. Through the big window behind, filling the upper two thirds: a vast asteroid belt sweeping across deep navy space among the broken arcs and girders of an enormous ancient ring-gate wreck, and a giant ochre-banded gas planet with a thin tilted ring in the upper right. Quiet, clever, a little funny: the old book of magic replaced by instruments. Wide cinematic composition. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 25 generations; seed 1987870646; generation id `fbd7be08-9ce7-4654-b74d-08a7ded770a8`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 35846 → 64 after PixelLab's quantization; account balance 4739.1 → 4714.1 around the call (the drop can include sub-batch B's calls on the same account).

Take 2 (`2.png`): background job `d1e0822c-4883-42d7-9d84-f431b95e816c`; round2: round 1 take (1.png) is on brief; a second take with the same prompt and references for an alternative pick.

- `description`: the same as the previous take.

- Response: usage 25 generations; seed 197280462; generation id `baabb086-a67d-4e64-a87f-7f566445426a`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 2793 → 64 after PixelLab's quantization; account balance 4444.1 → 4399.1 around the call (the drop can include sub-batch B's calls on the same account).

Take 3 (`3.png`): background job `3586bf61-ed7f-4e4a-8aff-a3cf4cda08a6`; round3: takes 1 and 2 are on brief, but the book, the crystal rig and the screens sit in the bottom quarter, where the intro's text plate covers image rows about 203-253 (measured on the M5 844x390 capture); this take raises the bench so they sit in the middle band.

- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents and glowing violet humstone magic, strong readable silhouettes. Far in the future, magic is measured engineering: violet crystal and sigils held in steel instruments with gauges and cables. Inside a cluttered engineer's workshop at night, looking out through a huge wide observation window. The workbench top sits at mid height across the frame, with only a plain dark bench front and drawers below it in the bottom fifth of the frame. On the bench on the left, a very old thick leather-bound spellbook lies open and shoved aside, its yellowed pages covered in softly glowing violet geometric sigils and circles, a little dusty. On the bench on the right, at the same middle height, a violet humstone crystal the size of a fist is clamped upright in a steel and brass measuring rig with calipers, dial gauges and coiled cables, wired to two small boxy CRT monitors, one glowing green and one amber, showing simple wave lines and bar graphs. Through the big window behind, filling the upper half: a vast asteroid belt sweeping across deep navy space among the broken arcs and girders of an enormous ancient ring-gate wreck, and a giant ochre-banded gas planet with a thin tilted ring in the upper right. Quiet, clever, a little funny: the old book of magic replaced by instruments. Wide cinematic composition. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 25 generations; seed 117584172; generation id `d717bcfd-5393-4020-b663-882ab6bf3e4f`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 2679 → 64 after PixelLab's quantization; account balance 4209.1 → 4164.1 around the call (the drop can include sub-batch B's calls on the same account).

Generations used for this asset: 75 (sum of the sidecars' `usage`).

## Selection

Picked take 3. It has every part of the brief: an old thick spellbook open and shoved to the left, its pages glowing with violet sigil circles; a violet humstone crystal clamped in a steel and brass rig with dial gauges, a clamp arm and coiled cables; a green and an amber boxy CRT reading it; and through a big mullioned window the belt, the broken ring-gate arcs and the ringed ochre giant of the current 01. It is the only take whose bench sits at mid height (book, rig and screens in image rows about 145-215), so the intro's text plate (about rows 203-253 at 844×390, measured on the M5 capture) covers only the bench front, not the joke the slide is about. Second pick (`.alt`): take 2, the most literal 'measured' picture (calipers on the crystal, two gauges, a shelf of tools), but its book and rig sit lower, partly under the plate. Take 1 (a cosier, more cluttered workshop with the same elements) is kept in raw/ as a third option.

## Cleaning

- `art/pixellab/clean/intro-magic/scene.intro.01-reach.magic.png` from `3.png`: 480×270 as generated, no crop, pad or resampling; fully opaque; 64 colours; pixel-identical to the raw (checked).
- `art/pixellab/clean/intro-magic/scene.intro.01-reach.magic.alt.png` from `2.png`: 480×270 as generated, no crop, pad or resampling; fully opaque; 64 colours; pixel-identical to the raw (checked).
- Script: a throwaway local script (fill any fully transparent edge row or column by repeating its neighbour, then assert 480×270, all alpha 255 and at most 64 colours); no generator was called.

## Review

- Looked at 1× and 2× (review sheet `docs/testing/evidence/m7-art-01/intro-before-after.png`) by the sub-batch A session: reads as one set with the current paintings (same belt, ring arcs and giant through the window, same dithering and palette mood); the joke reads at 1×: the glowing book pushed aside, the instruments doing the work. The CRT traces are plain waves and bars, no characters. No text, logo or recognizable franchise character noticed. Not a substitute for the owner's review. Not yet seen in the running intro: the files are not wired into the game.
- Owner decision: the pick, into the game, 2026-12-07; the `.alt`, kept as alternative, not used (`docs/production/ART_REVIEW.md`). Not marked approved: candidate.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
