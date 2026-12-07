# scene.intro.04-transit.magic

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/scene.intro.04-transit.magic/` and the batch ledger; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `scene.intro.04-transit.magic` (intro-scene, 480×270, opaque), a candidate replacement for `scene.intro.04-transit` (that file is not touched)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M7-ART-01 sub-batch A, manifest `art/pixellab/manifest-m7-art-01a.json` (written and committed before the first call; it records the owner's approval of batch M7-ART-01 on 2026-12-07, a whole-batch cap of 800 subscription generations and this sub-batch's own cap of 420)
- Manifest note: the Union Kestrel in transit: violet engine fire with a geometric wake, a faint violet hex Arcshell, no crystal on the hull
- Generated: 2026-12-07T21:58:30.401371+00:00 to 2026-12-07T22:29:29.494498+00:00 (sidecar `date`s, one call per take)
- Raw results (unmodified): `art/pixellab/raw/scene.intro.04-transit.magic/1.png`, `art/pixellab/raw/scene.intro.04-transit.magic/2.png`, `art/pixellab/raw/scene.intro.04-transit.magic/3.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/scene.intro.04-transit.magic/3.png`; second pick (`.alt`): `art/pixellab/raw/scene.intro.04-transit.magic/2.png`
- Cleaned: `art/pixellab/clean/intro-magic/scene.intro.04-transit.magic.png` and `art/pixellab/clean/intro-magic/scene.intro.04-transit.magic.alt.png` (a subfolder `npm run art:compile` does not read: not built into the game until the owner approves and the scene is wired)
- Wired (2026-12-07): the pick was copied byte for byte over `art/pixellab/clean/scene.intro.04-transit.png` and is served under that id (record `art/provenance/scene.intro.04-transit.md`). The `.alt` stays in `intro-magic/`, kept as an alternative, not used.
- Recorded by: M7-ART-01 sub-batch A session, 2026-12-07

## Requests (from the sidecars)

Common to every take: `image_size` 480×270, `no_background` false, `target_palette` `{"max_colors":64}`, `style_image` `art/pixellab/clean/scene.intro.04-transit.png` ("art style only: pixel density, dithering, outline and shading of this intro scene series; not its subject or colours"), `style_options` `{"color_palette":false,"outline":true,"detail":true,"shading":true}`. Reference images:
- `art/pixellab/clean/scene.intro.04-transit.png`: “composition and framing only: keep this camera, the ship's size and place in the lower middle, the lane streaks and the beacon; engine fire becomes violet”
- `scratch ref/kestrel-4x.png (public/assets/sprites.png frame ship.kestrel.base, 40x48, nearest-neighbour 4x; throwaway, not kept)`: “the ship's design only (the game sprite ship.kestrel.base, top-down, nose up, nearest-neighbour 4x): square steel core, ochre side pods, thruster arms, twin forward mining booms; the dome is teal glass and there is no crystal on the hull”

Take 1 (`1.png`): background job `628f604f-9a7d-4e81-9fdb-dd2f618fb877`; round 1, manifest prompt.

- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents and glowing violet humstone magic, strong readable silhouettes. Far in the future, magic is measured engineering: violet crystal and sigils held in steel instruments with gauges and cables. A small battered orange and steel survey mining ship seen from above and slightly behind, flying fast along a shipping lane, the ship in the lower middle: a square steel core with a round teal glass cockpit dome, ochre orange side pods with hazard marks, two thruster arms on the sides and twin forward mining booms. Its engines burn bright violet, each trailing a crisp geometric wake of small violet triangles and hexagon outlines. A faint thin shell of violet hexagon cells, an energy shield, wraps around the ship like a bubble, brighter on the upper left rim, faint on the far side. Long streaks of stretched starlight rushing past, a bright teal lane beacon ahead in the upper left, scattered asteroids and distant beacon towers. Motion and speed. No crystals or gems on the hull. Wide cinematic composition. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 25 generations; seed 1104015791; generation id `37a21245-4904-412e-b51d-c05b7c841686`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 35 → 35 after PixelLab's quantization; account balance 4624.1 → 4579.1 around the call (the drop can include sub-batch B's calls on the same account).

Take 2 (`2.png`): background job `3b2adbc1-ab54-4ab1-b6df-977348ae2a92`; round2: round 1 take (1.png) is on brief (forks, teal dome, no crystal on the hull, a hex shell, violet fire), but the shell is strong rather than faint, the wake is loose sparkles more than geometric, and the lane streaks became a grid floor; those three are spelled out.

- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents and glowing violet humstone magic, strong readable silhouettes. Far in the future, magic is measured engineering: violet crystal and sigils held in steel instruments with gauges and cables. A small battered orange and steel survey mining ship seen from above and slightly behind, flying fast along a shipping lane, the ship in the lower middle: a square steel core with a round teal glass cockpit dome, ochre orange side pods with hazard marks, two thruster arms on the sides and twin forward mining booms. Its engines burn bright violet, each trailing a crisp geometric wake: a neat line of small hollow violet triangles and hexagon outlines spaced evenly behind the flame, shrinking with distance. A very faint, thin, mostly transparent shell of violet hexagon cells, an energy shield, wraps around the ship like a bubble: only a few cells lit on the upper left rim, barely visible elsewhere. Long diagonal streaks of stretched starlight rushing past (no grid, no floor), a bright teal lane beacon ahead in the upper left, scattered asteroids and distant beacon towers. Motion and speed. No crystals or gems on the hull. Wide cinematic composition. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 25 generations; seed 1754752074; generation id `c645d463-5961-4698-9a45-e05afd2d815f`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 40 → 40 after PixelLab's quantization; account balance 4329.1 → 4254.1 around the call (the drop can include sub-batch B's calls on the same account).

Take 3 (`3.png`): background job `91d20f1b-0cb9-46db-b564-f6dcd34648b8`; round3: take 2 is on brief (faint hex shell, hollow-triangle wake, no crystal on the hull) but both takes draw the lane as a perspective grid floor, which the current painting does not have; the lane wording is dropped for open space with streaks only.

- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents and glowing violet humstone magic, strong readable silhouettes. Far in the future, magic is measured engineering: violet crystal and sigils held in steel instruments with gauges and cables. A small battered orange and steel survey mining ship seen from above and slightly behind, flying fast through open dark space, the ship in the lower middle: a square steel core with a round teal glass cockpit dome, ochre orange side pods with hazard marks, two thruster arms on the sides and twin forward mining booms. Its engines burn bright violet, each trailing a crisp geometric wake: a neat line of small hollow violet triangles and hexagon outlines spaced evenly behind the flame, shrinking with distance. A very faint, thin, mostly transparent shell of violet hexagon cells, an energy shield, wraps around the ship like a bubble: only a few cells lit on the upper left rim, barely visible elsewhere. Only long diagonal streaks of stretched starlight rushing past, no grid, no floor, no lines on the ground, a bright teal lane beacon ahead in the upper left, scattered asteroids and distant beacon towers. Motion and speed. No crystals or gems on the hull. Wide cinematic composition. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 25 generations; seed 598469053; generation id `e2fbd1e9-a3d6-44f6-b260-0e36aa02a85b`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 20495 → 64 after PixelLab's quantization; account balance 4119.1 → 4094.1 around the call (the drop can include sub-batch B's calls on the same account).

Generations used for this asset: 75 (sum of the sidecars' `usage`).

## Selection

Picked take 3. It keeps the current 04's camera, the ship's place in the lower middle (where the transit beat's three call-outs point), the teal lane beacon and the long star streaks. The ship follows the in-game Kestrel (twin forward forks, a teal glass dome, ochre side pods, thruster arms), with no crystal on the hull (owner rule). Its engines burn violet with a small trail of hollow triangles, and a faint violet hexagon Arcshell wraps it, lit on the upper left rim, fainter on the far side. Takes 1 and 2 drew the lane as a perspective grid floor that the current painting does not have; take 3's prompt dropped the lane wording and the grid went. Second pick (`.alt`): take 2, the clearest geometric wake (hollow triangles, hexagons and rings trailing behind) and the faint hex shell, but on the grid floor. Take 1 (a strong, opaque hex bubble; grid floor) is kept in raw/.

## Cleaning

- `art/pixellab/clean/intro-magic/scene.intro.04-transit.magic.png` from `3.png`: 480×270 as generated, no crop, pad or resampling; fully opaque; 64 colours; pixel-identical to the raw (checked).
- `art/pixellab/clean/intro-magic/scene.intro.04-transit.magic.alt.png` from `2.png`: 480×270 as generated, no crop, pad or resampling; fully opaque; 40 colours; 960 pixels changed: row 0 <- row 1; row 269 <- row 268.
- Script: a throwaway local script (fill any fully transparent edge row or column by repeating its neighbour, then assert 480×270, all alpha 255 and at most 64 colours); no generator was called.

## Review

- Looked at 1× and 2× (review sheet `docs/testing/evidence/m7-art-01/intro-before-after.png`) by the sub-batch A session: the Kestrel reads as the game's Kestrel at intro scale; the Arcshell reads as a shield without hiding the ship; in take 3 the geometric wake is small (a few triangles at the flame tips) and could be stronger. The three flames match the recipe's twin outrigger burners and centre trim jet, though the centre flame is drawn as large as the outer two. No text, logo or recognizable franchise character noticed. Not a substitute for the owner's review. Not yet seen in the running intro: the files are not wired into the game.
- Owner decision: the pick, into the game, 2026-12-07; the `.alt`, kept as alternative, not used (`docs/production/ART_REVIEW.md`). Not marked approved: candidate.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
