# scene.intro.h1-homeworld

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/scene.intro.h1-homeworld/` and the batch ledger; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `scene.intro.h1-homeworld` (intro-scene, 480×270, opaque), a new montage beat h1, the homeworld (`narrative/passes/2026-12-12-intro-montage-words.md`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M7-ART-02, manifest `art/pixellab/manifest-m7-art-02.json` (written and committed before the first call; it records the owner's approval of batch M7-ART-02 on 2026-12-12, cap 350 subscription generations, stop below a balance of 3694.1)
- Manifest note: montage beat h1, the homeworld: dusk, a wizard's tower with a violet window on a hill right of centre, a walled town and fields below, forest, one large moon with a winged creature across it
- Generated: 2026-12-12T04:53:47.626277+00:00 to 2026-12-12T05:11:15.149886+00:00 (sidecar `date`s, one call per take)
- Raw results (unmodified): `art/pixellab/raw/scene.intro.h1-homeworld/1.png`, `art/pixellab/raw/scene.intro.h1-homeworld/2.png`, `art/pixellab/raw/scene.intro.h1-homeworld/3.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/scene.intro.h1-homeworld/1.png`; second pick (`.alt`): `art/pixellab/raw/scene.intro.h1-homeworld/3.png`
- Cleaned: `art/pixellab/clean/intro-history/scene.intro.h1-homeworld.png` and `art/pixellab/clean/intro-history/scene.intro.h1-homeworld.alt.png` (a subfolder `npm run art:compile` does not read: not built into the game; the code side and the wiring are separate tickets)
- Recorded by: M7-ART-02 session, 2026-12-12

## Requests (from the sidecars)

Take 1 (`1.png`): background job `9d951c6a-928e-4fef-a5e5-19f6014faa98`; round 1, manifest prompt.

- Settings: `image_size` 480×270, `no_background` false, `target_palette` `{"max_colors":64}`, `style_image` `art/pixellab/clean/scene.intro.02-meridian.png` (“art style only: pixel density, dithering, outline and shading of this intro scene series; not its subject or colours”), `style_options` `{"color_palette":false,"outline":true,"detail":true,"shading":true}`; reference images: none.
- `description` (the prompt):

  > Original 16-bit fantasy adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), strong readable silhouettes, the same painterly pixel density, outlines and detail as a 16-bit space adventure intro. Magic is glowing violet humstone crystal and glowing violet sigils. An ordinary green Earth-like world at dusk, long ago. Fixed wide landscape view from a low rise. A level horizon of distant blue hills runs across the frame a little above the middle. A single big rounded grassy hill rises in the right half of the frame: its crest sits about two thirds of the way across and about one third down from the top of the frame, and ON THE CREST STANDS a tall old round stone wizard's tower with a pointed slate roof; its one high window glows bright violet with humstone light. At the foot of the hill and in the valley to its left: a small walled town of stone houses with red-brown roofs, a gatehouse and a few warm lit windows, a patchwork of green and golden fields with hedges, a winding river; dark forest along the left and on the far hills. Sky: warm orange and rose dusk glow at the horizon fading up to deep blue and violet, a few first stars. Exactly one moon: a single large pale cream moon in the upper left part of the sky (below the very top), with the dark silhouette of one winged creature like a small dragon flying across its face. Keep the top tenth of the frame plain sky and the bottom fifth calm, dark and simple (grass, field edges, shadow), with nothing important in it. Peaceful, storybook, a little mysterious. Wide cinematic composition. No second moon, no people close up. No text, no lettering, no numbers, no signs with writing, no flags, no banners, no logo, no user interface, no border, no frame.

- Response: usage 25 generations; seed 1363711679; generation id `7dae7a8e-e509-4c03-a01f-b25c4a2c7403`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 2450 → 64 after PixelLab's quantization; account balance 4044.1 → 4019.1 around the call.

Take 2 (`2.png`): background job `f586791b-cb2b-42ff-b075-bf6adf97ebe3`; round 1, manifest prompt (second take for an alternative).

- Settings: `image_size` 480×270, `no_background` false, `target_palette` `{"max_colors":64}`, `style_image` `art/pixellab/clean/scene.intro.02-meridian.png` (“art style only: pixel density, dithering, outline and shading of this intro scene series; not its subject or colours”), `style_options` `{"color_palette":false,"outline":true,"detail":true,"shading":true}`; reference images: none.
- `description`: the same as the previous take.
- Response: usage 25 generations; seed 436226264; generation id `0ba06d14-6c3e-47b9-9752-c92299f47bc4`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 25925 → 64 after PixelLab's quantization; account balance 4019.1 → 3994.1 around the call.

Take 3 (`3.png`): background job `06a70d34-fc36-4c91-b574-5b64b4485342`; round3: an aligned alternate (take 2 has letterbox bars); the h1 pick as style image and composition reference.

- Settings: `image_size` 480×270, `no_background` false, `target_palette` `{"max_colors":64}`, `style_image` `art/pixellab/clean/intro-history/scene.intro.h1-homeworld.png` (“art style only: pixel density, dithering, outline and shading of this intro scene series; not its subject or colours”), `style_options` `{"color_palette":false,"outline":true,"detail":true,"shading":true}`; reference images: `art/pixellab/clean/intro-history/scene.intro.h1-homeworld.png` (480×270): “composition and layout only: keep exactly this camera, horizon line, hill silhouette, the tower's position, the town, the river and the moon's place; a fresh take of the same scene, details may differ”.
- `description` (the prompt):

  > Original 16-bit fantasy adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), strong readable silhouettes, the same painterly pixel density, outlines and detail as a 16-bit space adventure intro. Magic is glowing violet humstone crystal and glowing violet sigils. An ordinary green Earth-like world at dusk, long ago. Fixed wide landscape view from a low rise. A level horizon of distant blue hills runs across the frame a little above the middle. A single big rounded grassy hill rises in the right half of the frame: its crest sits about two thirds of the way across and about one third down from the top of the frame, and ON THE CREST STANDS a tall old round stone wizard's tower with a pointed slate roof; its one high window glows bright violet with humstone light. At the foot of the hill and in the valley to its left: a small walled town of stone houses with red-brown roofs, a gatehouse and a few warm lit windows, a patchwork of green and golden fields with hedges, a winding river; dark forest along the left and on the far hills. Sky: warm orange and rose dusk glow at the horizon fading up to deep blue and violet, a few first stars. Exactly one moon: a single large pale cream moon in the upper left part of the sky (below the very top), with the dark silhouette of one winged creature like a small dragon flying across its face. Keep the top tenth of the frame plain sky and the bottom fifth calm, dark and simple (grass, field edges, shadow), with nothing important in it. The tower's pointed roof stays a little below the top edge of the frame. Peaceful, storybook, a little mysterious. Wide cinematic composition. No second moon, no people close up. No text, no lettering, no numbers, no signs with writing, no flags, no banners, no logo, no user interface, no border, no frame.

- Response: usage 25 generations; seed 1713061170; generation id `64f3ff5e-766d-4c88-a4ae-4bffd7b0813f`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 1684 → 64 after PixelLab's quantization; account balance 3844.1 → 3819.1 around the call.

Generations used for this asset: 75 (sum of the sidecars' `usage`).

## Selection

Picked take 1 (round 1). The composition the brief asks for, which h2 and h3 were then built on: an ordinary green world at dusk, a round stone wizard's tower with a pointed roof and one violet humstone window on a rocky hill right of centre (tower x 357-395), ruined walls round its crest, a path down the hill; a small walled town of stone houses and red-brown roofs at the hill's foot, a winding river, patchwork fields and haystacks, dark forest on the left and blue far hills under an orange and rose dusk. Exactly one moon, upper left, with one small dragon-like winged creature across it; violet sparks drift off the window. No text, flag or real place noticed. The spire tip reaches row 1, so a phone's cover-fit crop (about the top 24 rows) clips the roof's point; the window and tower body stay in view. The bottom band (fields) is calm enough for the text plate. Second pick (`.alt`): take 3 (round 3), made with the pick as style image and composition reference so it lines up exactly (0 px drift on the hill and ridge) and can lead into h2 and h3 just the same: the same scene redrawn, slightly brighter fields, the creature a little larger. Take 2 is not used: black letterbox bars on rows 0-17 and 251-269 (a frame, against the brief) and a plainer, flatter look; kept in raw/.

## Cleaning

- `art/pixellab/clean/intro-history/scene.intro.h1-homeworld.png` from `1.png`: 480×270 as generated, no crop, pad or resampling; fully opaque; 64 colours; byte-identical to the raw (checked).
- `art/pixellab/clean/intro-history/scene.intro.h1-homeworld.alt.png` from `3.png`: 480×270 as generated, no crop, pad or resampling; fully opaque; 64 colours; byte-identical to the raw (checked).
- Script: a throwaway local script (assert 480×270, all alpha 255, at most 64 colours, then copy byte for byte); no generator was called.

## Review

- Looked at 1× and 2× (review sheet `docs/testing/evidence/m7-art-02/review-sheet.png`; the hill scenes also in `alignment.png`) by the M7-ART-02 session, against the fair-play rule (Creative Directions 0.3 §6): one moon only, no real geography, landmark, flag or historical figure, no text or lettering noticed. Not a substitute for the owner's review. Not seen in the running intro: the files are not wired.
- Owner decision: pending (`docs/production/ART_REVIEW.md`). Not marked approved: candidate.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
