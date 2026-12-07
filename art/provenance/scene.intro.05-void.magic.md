# scene.intro.05-void.magic

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/scene.intro.05-void.magic/` and the batch ledger; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `scene.intro.05-void.magic` (intro-scene, 480×270, opaque), a candidate replacement for `scene.intro.05-void` (that file is not touched)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M7-ART-01 sub-batch A, manifest `art/pixellab/manifest-m7-art-01a.json` (written and committed before the first call; it records the owner's approval of batch M7-ART-01 on 2026-12-07, a whole-batch cap of 800 subscription generations and this sub-batch's own cap of 420)
- Manifest note: the contract void: the same cockpit and red screen, plus a humstone gauge and a dead, dark Arcshell gauge
- Generated: 2026-12-07T22:02:03.953093+00:00 to 2026-12-07T22:31:43.507097+00:00 (sidecar `date`s, one call per take)
- Raw results (unmodified): `art/pixellab/raw/scene.intro.05-void.magic/1.png`, `art/pixellab/raw/scene.intro.05-void.magic/2.png`, `art/pixellab/raw/scene.intro.05-void.magic/3.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/scene.intro.05-void.magic/3.png`; second pick (`.alt`): `art/pixellab/raw/scene.intro.05-void.magic/2.png`
- Cleaned: `art/pixellab/clean/intro-magic/scene.intro.05-void.magic.png` and `art/pixellab/clean/intro-magic/scene.intro.05-void.magic.alt.png` (a subfolder `npm run art:compile` does not read: not built into the game until the owner approves and the scene is wired)
- Wired (2026-12-07): the pick was copied byte for byte over `art/pixellab/clean/scene.intro.05-void.png` and is served under that id (record `art/provenance/scene.intro.05-void.md`). The `.alt` stays in `intro-magic/`, kept as an alternative, not used.
- Recorded by: M7-ART-01 sub-batch A session, 2026-12-07

## Requests (from the sidecars)

Common to every take: `image_size` 480×270, `no_background` false, `target_palette` `{"max_colors":64}`, `style_image` `art/pixellab/clean/scene.intro.05-void.png` ("art style only: pixel density, dithering, outline and shading of this intro scene series; not its subject or colours"), `style_options` `{"color_palette":false,"outline":true,"detail":true,"shading":true}`. Reference images:
- `art/pixellab/clean/scene.intro.05-void.png`: “the cockpit's design and composition only: the same seat, consoles, canopy and red screen, from the same camera”

Take 1 (`1.png`): background job `d1e5e2b3-42ab-4ae4-bfea-897412af4931`; round 1, manifest prompt.

- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents and glowing violet humstone magic, strong readable silhouettes. Far in the future, magic is measured engineering: violet crystal and sigils held in steel instruments with gauges and cables. Inside the cramped cockpit of a small mining ship at night, seen from behind the empty pilot seat, worn steel consoles and switches, a central console screen glowing red with a large blocky warning panel of plain rectangles and a crossed-out box shape, red emergency lights washing the cabin, dark stars through the canopy glass beyond. On the console to the right of the screen: an instrument cluster with a small violet humstone crystal glowing softly inside a round brass gauge housing with a dial and tick marks. On the left console a second round gauge marked with a hexagon, dark and dead, its needle at zero and its glass unlit. Tense, lonely. Wide cinematic composition. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 25 generations; seed 770525772; generation id `2dd2687d-6a33-4c36-9bd4-5bedaec067cb`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 1621 → 64 after PixelLab's quantization; account balance 4579.1 → 4534.1 around the call (the drop can include sub-batch B's calls on the same account).

Take 2 (`2.png`): background job `a0387520-2611-4b3c-8c3a-223a29599c77`; round2: round 1 take (1.png) is nearly the current cockpit with a small crystal beside a brass gauge; the dead Arcshell gauge does not read. Both instruments are moved to the near consoles and made larger.

- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents and glowing violet humstone magic, strong readable silhouettes. Far in the future, magic is measured engineering: violet crystal and sigils held in steel instruments with gauges and cables. Inside the cramped cockpit of a small mining ship at night, seen from behind the empty pilot seat, worn steel consoles and switches, a central console screen glowing red with a large blocky warning panel of plain rectangles and a crossed-out box shape, red emergency lights washing the cabin, dark stars through the canopy glass beyond. Two new instruments, large and clear in the near foreground: on the right console, a round brass gauge housing with a glass window in which a small violet humstone crystal floats and glows, a dial with tick marks around it and cables running into it; on the left console, a matching round gauge with a hexagon cell pattern on its face, completely dark and dead, cracked glass, needle fallen to zero, no light at all. Tense, lonely. Wide cinematic composition. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 25 generations; seed 146851551; generation id `00929c91-5459-40e5-93c1-b117accef970`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 1765 → 64 after PixelLab's quantization; account balance 4254.1 → 4219.1 around the call (the drop can include sub-batch B's calls on the same account).

Take 3 (`3.png`): background job `359efb09-5beb-4c73-816f-b5d4781b4717`; round3: take 2 has both instruments clearly (the humstone gauge, the dead hexagon Arcshell gauge), but in the bottom corners, partly under the text plate (image rows about 203-253); this take puts them at the height of the red screen.

- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents and glowing violet humstone magic, strong readable silhouettes. Far in the future, magic is measured engineering: violet crystal and sigils held in steel instruments with gauges and cables. Inside the cramped cockpit of a small mining ship at night, seen from behind the empty pilot seat, worn steel consoles and switches, a central console screen glowing red with a large blocky warning panel of plain rectangles and a crossed-out box shape, red emergency lights washing the cabin, dark stars through the canopy glass beyond. Two new instruments, large and clear, mounted at the same height as the red screen on the consoles either side of it: on the right, a round brass gauge housing with a glass window in which a small violet humstone crystal floats and glows, a dial with tick marks around it and cables running into it; on the left, a matching round gauge with a hexagon cell pattern on its face, completely dark and dead, cracked glass, needle fallen to zero, no light at all. Tense, lonely. Wide cinematic composition. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 25 generations; seed 1867746944; generation id `ebb97dcc-2732-4784-9da4-c957e90774e3`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 2324 → 64 after PixelLab's quantization; account balance 4094.1 → 4069.1 around the call (the drop can include sub-batch B's calls on the same account).

Generations used for this asset: 75 (sum of the sidecars' `usage`).

## Selection

Picked take 3. It is the current 05's cockpit (seat, canopy, red contract-void screen with its crossed box, red light) with two new instruments at the height of the screen, clear of the text plate: on the right a brass gauge housing with a glass window in which a violet humstone crystal glows, tick marks round it and cables running in; behind the seat on the left a matching gauge with a hexagon cell face, dark and dead, cracked, its needle fallen. Second pick (`.alt`): take 2, the same two instruments larger and more prominent but in the bottom corners, partly under the text plate. Take 1 (nearly the current painting with a small crystal beside a gauge, no readable dead Arcshell gauge) is kept in raw/.

## Cleaning

- `art/pixellab/clean/intro-magic/scene.intro.05-void.magic.png` from `3.png`: 480×270 as generated, no crop, pad or resampling; fully opaque; 64 colours; pixel-identical to the raw (checked).
- `art/pixellab/clean/intro-magic/scene.intro.05-void.magic.alt.png` from `2.png`: 480×270 as generated, no crop, pad or resampling; fully opaque; 64 colours; pixel-identical to the raw (checked).
- Script: a throwaway local script (fill any fully transparent edge row or column by repeating its neighbour, then assert 480×270, all alpha 255 and at most 64 colours); no generator was called.

## Review

- Looked at 1× and 2× (review sheet `docs/testing/evidence/m7-art-01/intro-before-after.png`) by the sub-batch A session: the dead Arcshell gauge in take 3 is partly hidden by the headrest, so it is the subtler of the two; take 2 shows it whole. The red screen shows blocks and a crossed box, no characters. No text, logo or recognizable franchise character noticed. Not a substitute for the owner's review. Not yet seen in the running intro: the files are not wired into the game.
- Owner decision: the pick, into the game, 2026-12-07; the `.alt`, kept as alternative, not used (`docs/production/ART_REVIEW.md`). Not marked approved: candidate.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
