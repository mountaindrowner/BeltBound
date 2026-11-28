# scene.title.keyart

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/scene.title.keyart/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `scene.title.keyart` (title-keyart, 480×270, opaque)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/create-image-pixen`, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M5-ART-02, manifest `art/pixellab/manifest-m5-art-02.json` (written before generation; it records the owner's approval of this batch on 2026-11-28 and a cap of 400 subscription generations)
- Manifest note: the Kestrel small against the ringed giant and the belt over Dock Nine; the left 40% calm dark space for the wordmark and menu; no text
- Generated: 2026-11-28T15:53:55.569704+00:00 (sidecar `date` of the chosen call); PixelLab reports generation started 2026-11-28T15:54:02.537284+00:00
- Raw results (unmodified): `art/pixellab/raw/scene.title.keyart/1.png`, `art/pixellab/raw/scene.title.keyart/2.png`, `art/pixellab/raw/scene.title.keyart/3.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/scene.title.keyart/3.png` (candidate 1 of 1 in its call)
- Cleaned: `art/pixellab/clean/scene.title.keyart.png` → served as `public/assets/scenes/scene.title.keyart.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-02 art session, 2026-11-28

## Request (from the sidecars)

Call (1.png): `POST https://api.pixellab.ai/v2/create-image-pixen`, synchronous (no background job); sidecar note: “M5-ART-02 sub-batch 3: title key art (pixen alternative, 480x272; would be cropped to 480x270 by removing rows)”.

- `image_size`: 480×272
- `no_background`: false
- `detail`: `"highly detailed"`
- `outline`: `"selective outline"`
- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art title screen key art, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents, strong readable silhouettes. Wide cinematic composition. The left 40 percent of the frame is calm, almost empty deep navy space with only a few faint tiny stars and a very soft dark dust haze, nothing else there: no planet, no rocks, no ships, no station. In the right part of the frame: a giant ochre and tan banded gas planet with a wide tilted golden ring, upper right, large and partly cut off by the right edge; an amber asteroid belt of many small rocks sweeping across the lower right below it; far off in the lower right among the rocks, a small spoked wheel space station with an ochre and steel outer ring, thin spokes and a glowing teal hub; and small near the middle right, in front of the planet, a tiny orange and steel survey mining ship with a square core and twin forward mining booms, flying toward the planet with a short teal engine glow. A sense of immense scale, quiet and adventure. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 1.0 generations for the call; account balance 7317.7 → 7316.7 subscription generations around the call.

Call (2.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `1d97edd3-9614-4d57-8015-99e59306d25e`; sidecar note: “M5-ART-02 sub-batch 3: title key art (pro), project art as subject references, scene.intro.01-reach as style image”.

- `image_size`: 480×270
- `no_background`: false
- `target_palette`: `{"max_colors":64}`
- `style_options`: `{"color_palette":true,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/scene.intro.01-reach.png` (480×270), usage: “art style only: pixel density, dithering, outline, shading and palette of this intro scene series”
- `reference_images`: `scratch copy of public/assets/bg/anchor-ring-giant.png (compiled bg.anchor.ring-giant, pixels unchanged)` (360×200), usage: “the ringed giant's design only (the game background layer bg.anchor.ring-giant): ochre and tan banded gas giant with a wide tilted golden ring; draw this planet large in the upper right”
- `reference_images`: `scratch crop of the atlas frame station.union.dock-nine from public/assets/sprites.png, nearest-neighbour 4x` (384×384), usage: “the station's design only (the game sprite station.union.dock-nine, top-down, nearest-neighbour 4x): spoked wheel with an ochre and steel ring and a teal hub; draw it small and far off in the lower right”
- `reference_images`: `scratch crop of the atlas frame ship.kestrel.base from public/assets/sprites.png, nearest-neighbour 4x` (160×192), usage: “the ship's design only (the game sprite ship.kestrel.base, top-down, nose up, nearest-neighbour 4x): square steel core with a teal cockpit dome, ochre side pods, twin forward mining booms; draw this same ship tiny in the scene”
- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art title screen key art, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents, strong readable silhouettes. Wide cinematic composition. The left 40 percent of the frame is calm, almost empty deep navy space with only a few faint tiny stars and a very soft dark dust haze, nothing else there: no planet, no rocks, no ships, no station. In the right part of the frame: a giant ochre and tan banded gas planet with a wide tilted golden ring, upper right, large and partly cut off by the right edge; an amber asteroid belt of many small rocks sweeping across the lower right below it; far off in the lower right among the rocks, a small spoked wheel space station with an ochre and steel outer ring, thin spokes and a glowing teal hub; and small near the middle right, in front of the planet, a tiny orange and steel survey mining ship with a square core and twin forward mining booms, flying toward the planet with a short teal engine glow. A sense of immense scale, quiet and adventure. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 25.0 generations for the call; seed 1950374615; generation id `f0a789a3-5e14-4134-8e0e-324a217a82cc`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.1500 (as reported; billed in subscription generations); colours 1191 → 64 after PixelLab's quantization; account balance 7316.7 → 7291.7 subscription generations around the call.

Call (3.png): `POST https://api.pixellab.ai/v2/generate-image-v2`, background job `1b70375f-7c18-40b2-8766-921858fa616c`; sidecar note: “M5-ART-02 sub-batch 3: title key art (pro) variant: golden ring like the in-game giant, belt kept right of the menu side”.

- `image_size`: 480×270
- `no_background`: false
- `target_palette`: `{"max_colors":64}`
- `style_options`: `{"color_palette":true,"outline":true,"detail":true,"shading":true}`
- `style_image`: `art/pixellab/clean/scene.intro.01-reach.png` (480×270), usage: “art style only: pixel density, dithering, outline, shading and palette of this intro scene series”
- `reference_images`: `scratch copy of public/assets/bg/anchor-ring-giant.png (compiled bg.anchor.ring-giant, pixels unchanged)` (360×200), usage: “the ringed giant's design only (the game background layer bg.anchor.ring-giant): ochre and tan banded gas giant with a wide tilted golden ring; draw this planet large in the upper right”
- `reference_images`: `scratch crop of the atlas frame station.union.dock-nine from public/assets/sprites.png, nearest-neighbour 4x` (384×384), usage: “the station's design only (the game sprite station.union.dock-nine, top-down, nearest-neighbour 4x): spoked wheel with an ochre and steel ring and a teal hub; draw it small and far off in the lower right”
- `reference_images`: `scratch crop of the atlas frame ship.kestrel.base from public/assets/sprites.png, nearest-neighbour 4x` (160×192), usage: “the ship's design only (the game sprite ship.kestrel.base, top-down, nose up, nearest-neighbour 4x): square steel core with a teal cockpit dome, ochre side pods, twin forward mining booms; draw this same ship tiny in the scene”
- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art title screen key art, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents, strong readable silhouettes. Wide cinematic composition. The left 40 percent of the frame is calm, almost empty deep navy space with only a few faint tiny stars and a very soft dark dust haze, nothing else there: no planet, no rocks, no ships, no station. In the right part of the frame: a giant ochre and tan banded gas planet with a wide tilted ring of warm golden ochre dust (not white, not blue), upper right, large and partly cut off by the right edge; an amber asteroid belt of many small rocks sweeping across the lower right below it, starting only past the middle of the frame; far off in the lower right among the rocks, a small spoked wheel space station with an ochre and steel outer ring, thin spokes and a glowing teal hub; and small near the middle right, in front of the planet, a tiny orange and steel survey mining ship with a square core and twin forward mining booms, flying toward the planet with a short teal engine glow. A sense of immense scale, quiet and adventure. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 25.0 generations for the call; seed 344961051; generation id `8363c00a-ee08-4690-a0a3-68bf346917fa`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.1500 (as reported; billed in subscription generations); colours 998 → 64 after PixelLab's quantization; account balance 7291.7 → 7266.7 subscription generations around the call.

Generations used for this asset: 51 (sum of the per-call `usage` in the sidecars).

## Selection

Picked by the M5-ART-02 art session. It follows the brief closest: the left 40% is calm dark space with faint stars and haze, the belt only begins past the menu side, the ringed giant upper right has the warm golden-ochre ring of the in-game Dock Nine giant (`bg.anchor.ring-giant`), Dock Nine reads as the game's spoked wheel with its ochre ring and teal hub in the lower right, and the Kestrel (ochre pods, steel core, teal engine glow) is small in front of the giant. Candidate 2 (generate-image-v2, same brief) is also strong but its ring is pale blue-white like the intro's first scene rather than the in-game giant, and the belt's tail reaches further into the menu side. Candidate 1 (create-image-pixen, 480×272) has a bright sun in the menu's upper left and a generic rocket instead of the Kestrel. Both stay in raw/ as alternatives. In the running front end the title pins the art to the top-right corner (see `titleKeyart` in `src/render/intro-scenes.ts`); the wordmark and menu stay legible over the empty left side at 844×390 @2× and @3× and 1024×768 @2× (`docs/testing/evidence/m5-art-02/title-*.png`).

## Cleaning

- Size: 480×270 as generated; no crop, pad or resampling.
- Alpha: already fully opaque; no change.
- Colours: a per-colour remap of the 19 darkest blue-violet sky colours (lightness under 16%, blue to violet hue) onto the game's space-navy hue: each keeps its relative lightness and saturation, rotated so the most common sky colour `#050422` becomes `space-navy` 0 `#080D19`, the title's backdrop and menu-shade colour. Without it the image's violet-navy sky showed as a visible rectangle against the title's navy and the menu shade dithered into a checker over it. The other 45 colours (planet, ring, rocks, station, ship, stars) are unchanged; 64 colours before and after, no two merged. No pixel moved. Throwaway local script; no generator was called.

## Review

- Looked at 1× and 3× and in the running game by the M5-ART-02 art session: reads as intended; no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
