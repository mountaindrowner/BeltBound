# M5-ART-05 — HUD icons: pipeline vs PixelLab

The owner's flight HUD redesign (`docs/production/DECISIONS.md`, "flight HUD redesign (owner)") asked for the same ~12 sample HUD icons made both ways and compared side by side. This is that comparison. **Nothing here is wired into the game**; both sets are candidate art.

- Pipeline set: 12 icons × 16 and 24 px as tracked recipes in `art/recipes/icons/<name>-<size>.json` (new recipe kind `icon`), compiled by `npm run art:compile` into the sprite atlas (ids `icon.hud.<name>.16` / `.24`), passing the same style gate as every sprite (palette colours only, hard alpha).
- PixelLab set: the same 12 × 2 picked from 512 `generate-image-v2` candidates, cleaned into `art/pixellab/clean/icons/` (not read by the compiler). Records: `art/provenance/icon.hud.<name>.md`, batch page `art/provenance/pixellab-m5-art-05.md`.

## Evidence (all looked at)

- `sheet-pipeline-vs-pixellab.png` — one row per icon; for each set, on a crop of a real game screenshot (space) and on the HUD panel colour `#152137`: 16 px at 1×, 2×, 4×, then 24 px at 1×, 2×, 4×. Nearest-neighbour only.
- `mock-hud-pipeline-844x390@2x.png`, `mock-hud-pixellab-844x390@2x.png` — a static HTML composition rendered by headless Chromium at 844×390, deviceScaleFactor 2, over `docs/testing/evidence/m4-ch6/02-farwatch-arrival-quill-on-the-strip.png`: vitals (hull, shield, heat, cargo: 16 px icon + bar), one objective chip (16 px flag), a "+1,070 Cr" toast (16 px credits), a 44 px scan button and a 52 px brake button (24 px icons), and the context button "MINE" (24 px pickaxe + word). Icons at 1 CSS px per art pixel (2 device px). Today's worded HUD panels and buttons are covered with the page colour `#080D19`; that cover hides a little of the starfield above the ribbon (the hard edge left of the ring), which is a mock artefact, not a game state. The minimap is today's. Not game code; nothing in `src/` changed.
- `mock-hud-detail-pipeline-top-pixellab-bottom.png` — device-pixel crops of both mocks (vitals and objective; scan, brake and MINE), pipeline above PixelLab.
- `candidates/` — every PixelLab candidate (pilot and the seven grouped calls) on navy-0 and navy-1, numbered as in `art/pixellab/raw/`.

## Per icon: which reads better at 16 px

| Icon | Better at 16 px | Why |
|---|---|---|
| hull | pipeline | The swept-wing ship with a teal cockpit and an engine glow keeps a distinct silhouette at 1×. PixelLab's 16 px pick is a narrow rocket; most of its 16 px hulls were dark blobs. |
| shield | PixelLab (slightly) | Both are clear heater shields. PixelLab's bright rim around a dark field still reads on `#080D19`, where the pipeline's navy outline disappears and only the teal mass is left. |
| heat | tie | Both are clear flames with a pale core. The pipeline flame is brighter and has a side tongue; PixelLab's is a single tall tongue. |
| cargo | PixelLab at 16, pipeline at 24 | At 16 px the pipeline's diagonal brace is one pixel wide and the crate reads as a plain square; PixelLab's dark strap and corner marks say "crate" at 1×. At 24 px the pipeline crate (planks, brace, steel brackets) reads better; PixelLab's 24 px crates look like treasure chests. |
| credits | pipeline | Two overlapping coins with rims read as money at 1×. Every PixelLab 16 px coin stack is a pale rounded blob (bread or a barrel); its 24 px stack is fine but small. |
| scan | pipeline (slightly) | A dot sending three arcs to the right reads as a scanner pulse. PixelLab drew corner Wi-Fi arcs, which may read as "connection". |
| mine | PixelLab | PixelLab's compact pickaxe with a solid steel head is clearer at 1× than the pipeline's long, thin arc head. |
| attack | pipeline | The pipeline reticle (ring, ticks crossing it, centre dot) reads as a target even if heavy. PixelLab's 16 px ring with notches looks like a gear, and most of its reticles were dark red that sinks into navy. |
| dock | tie | Both are an arrow into a cradle; the pipeline's is larger and lighter. Both also look like a generic "download" glyph. |
| talk | tie on reading, pipeline on palette | Both are speech bubbles with three dots. PixelLab's is pure white, the brightest thing on the HUD, which §07.3 reserves for the player ship, pickups and important signals; the pipeline bubble is steel grey. |
| brake | tie | Both are a red octagon/disc with a pale bar (a "stop" sign). The pipeline octagon is a crisper shape; PixelLab's is closer to a disc. |
| objective | pipeline | A flag on a light steel pole. PixelLab's poles are brown or navy and thin; the pick is the one whose pole stays visible, and it is small. |

Count at 16 px: pipeline better on 5 (hull, credits, scan, attack, objective), PixelLab on 3 (shield, mine, cargo), even on 4 (heat, dock, talk, brake). At 24 px the pipeline set reads better on most icons mainly because it fills the canvas (next section).

## Style notes

- **Size inside the canvas.** PixelLab draws a 24×24 request as a ~16 px icon with a wide margin (the shield pilot: 59 of 64 candidates have a 13×16 box; PixelLab reports the style reference "general_no_background_16x16"). In a 24 px slot its icons look about two thirds the size of the pipeline's, which fill 22 px. This is the largest visible difference in the mocks (brake, scan, MINE). Its 16 px results fill 16 px well.
- **Consistency.** The pipeline set has one outline rule (1 px `#080D19` around every icon, added by the compiler), one light rule (upper-left) and fixed ramps per meaning (steel = ship/neutral, teal = shield/dock, red = heat/attack/brake, ochre = cargo/credits/objective/mining, tessel blue = scan). PixelLab's set is also coherent (same model, same target palette, same prompt head) but picks its own values per call: some tones are darker (attack, objective pole) and one is pure white (talk).
- **Shape distinctness (accessibility).** Both sets keep 12 different silhouettes. Weak pairs: credits vs brake vs attack are all roundish at 16 px in both sets (the pipeline's two-coin shape and octagon help); dock reads as "download" in both.
- **Outline on navy.** The house outline colour is the darkest navy, so on the space background the outline vanishes and only the fill carries the shape. Icons with a light rim (PixelLab shield) or bright fill survive this; dark fills (PixelLab attack, many PixelLab hulls) do not.
- **Editing.** Pipeline icons are text grids: a pixel change is a reviewed diff with a hash. PixelLab picks are fixed images; a change means another call or hand edits on a cleaned file.
- **Pixel style.** Both are clean hard-pixel art with no partial alpha and only palette colours (the PixelLab picks needed no remap). PixelLab's 24 px shading is softer and more "finished"; the pipeline's is flatter with harder bevels.

## Spend

- PixelLab: **82 subscription generations in 10 calls** (cap 120): 2 `create-image-pixen` pilot takes (shield 16 and 24, 1 each; unusable) and 8 `generate-image-v2` calls at 10 each (the shield pilot at 24 px and seven grouped calls, 64 candidates each, 512 candidates in all). Balance 6441.7 before, 6359.7 after; every call's charge read from its response and matched by the balance. No reroll was needed. Details: `art/provenance/pixellab-m5-art-05.md`.
- Pipeline: no paid service; one session's drawing time (24 grids, two review passes), deterministic and offline.

## Not verified

- Neither set has been seen in the running game or on a phone; the mocks are static compositions over a screenshot.
- Readability judgements are this session's, from the sheet and mocks at 1×–8×; no colour-vision simulation was run. The owner's comparison decides.
