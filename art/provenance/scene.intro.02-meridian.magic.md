# scene.intro.02-meridian.magic

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/scene.intro.02-meridian.magic/` and the batch ledger; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `scene.intro.02-meridian.magic` (intro-scene, 480×270, opaque), a candidate replacement for `scene.intro.02-meridian` (that file is not touched)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M7-ART-01 sub-batch A, manifest `art/pixellab/manifest-m7-art-01a.json` (written and committed before the first call; it records the owner's approval of batch M7-ART-01 on 2026-12-07, a whole-batch cap of 800 subscription generations and this sub-batch's own cap of 420)
- Manifest note: the Meridian gates: a humstone ring in measuring scaffolds, cracking and going dark, ships streaming
- Generated: 2026-12-07T21:54:12.709321+00:00 to 2026-12-07T22:34:33.822740+00:00 (sidecar `date`s, one call per take)
- Raw results (unmodified): `art/pixellab/raw/scene.intro.02-meridian.magic/1.png`, `art/pixellab/raw/scene.intro.02-meridian.magic/2.png`, `art/pixellab/raw/scene.intro.02-meridian.magic/3.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/scene.intro.02-meridian.magic/3.png`; second pick (`.alt`): `art/pixellab/raw/scene.intro.02-meridian.magic/2.png`
- Cleaned: `art/pixellab/clean/intro-magic/scene.intro.02-meridian.magic.png` and `art/pixellab/clean/intro-magic/scene.intro.02-meridian.magic.alt.png` (a subfolder `npm run art:compile` does not read: not built into the game until the owner approves and the scene is wired)
- Wired (2026-12-07): the pick was copied byte for byte over `art/pixellab/clean/scene.intro.02-meridian.png` and is served under that id (record `art/provenance/scene.intro.02-meridian.md`). The `.alt` stays in `intro-magic/`, kept as an alternative, not used.
- Recorded by: M7-ART-01 sub-batch A session, 2026-12-07

## Requests (from the sidecars)

Common to every take: `image_size` 480×270, `no_background` false, `target_palette` `{"max_colors":64}`, `style_image` `art/pixellab/clean/scene.intro.02-meridian.png` ("art style only: pixel density, dithering, outline and shading of this intro scene series; not its subject or colours"), `style_options` `{"color_palette":false,"outline":true,"detail":true,"shading":true}`. Reference images:
- `art/pixellab/clean/scene.intro.02-meridian.png`: “composition and layout only: keep this gate yard framing, platforms and cranes on both sides, the ring gate in the centre, ship lines streaming toward the viewer; the ring itself becomes violet crystal segments in steel scaffolds”

Take 1 (`1.png`): background job `9f99a2b5-5d6d-4478-beab-b8502e97f790`; round 1, manifest prompt.

- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents and glowing violet humstone magic, strong readable silhouettes. Far in the future, magic is measured engineering: violet crystal and sigils held in steel instruments with gauges and cables. The Meridian Combine at the moment its gates fail: colossal industrial mining platforms and shipyard scaffolds clamped onto asteroids on both sides, cranes and rows of warm amber work lights, and in the centre background a huge ring gate built from segments of glowing violet humstone crystal, each segment held in a steel measuring scaffold with clamps, cables and small square readout panels. The ring is beginning to fail: jagged cracks of white light run through some crystal segments, a few segments have gone dark and grey, crystal shards and sparks drift off, the violet glow inside the ring flickering out. Long lines of cargo haulers stream away from the gate toward the viewer with small violet engine glows. Monumental, prosperous industrial yards on the edge of disaster. Wide cinematic composition. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 25 generations; seed 1395197020; generation id `a318de93-55a9-40e9-bb86-4a268f222114`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 2582 → 64 after PixelLab's quantization; account balance 4714.1 → 4659.1 around the call (the drop can include sub-batch B's calls on the same account).

Take 2 (`2.png`): background job `9081d7d4-46b3-474e-88e2-0958d88c7489`; round2: round 1 take (1.png) is on brief; a second take with the same prompt and references for an alternative pick.

- `description`: the same as the previous take.

- Response: usage 25 generations; seed 2057023000; generation id `a766b6b3-e922-4707-8aca-ca1eb5db331d`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 2378 → 64 after PixelLab's quantization; account balance 4399.1 → 4364.1 around the call (the drop can include sub-batch B's calls on the same account).

Take 3 (`3.png`): background job `06c54ac4-0f51-4574-9202-8d8089cb96cd`; round4: leftover spent on the weakest scene against the brief: takes 1 and 2 crack and darken the humstone ring well, but the 'measuring scaffolds with readout panels' (the gates 'tuned to the percent') barely read; this take adds an instrument scale ring with tick marks around the gate and lit readout panels on each scaffold, some running off their scale (art/style/depth-and-shapes.md §7, the unknowable edge, which the Meridian is).

- `description` (the prompt):

  > Original 16-bit sci-fi space adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), light from the upper left, deep navy space with industrial ochre, steel grey and coolant teal accents and glowing violet humstone magic, strong readable silhouettes. Far in the future, magic is measured engineering: violet crystal and sigils held in steel instruments with gauges and cables. The Meridian Combine at the moment its gates fail: colossal industrial mining platforms and shipyard scaffolds clamped onto asteroids on both sides, cranes and rows of warm amber work lights, and in the centre background a huge ring gate built from segments of glowing violet humstone crystal, each segment held in a heavy steel measuring scaffold with clamps and cables, and on every scaffold a small lit square readout panel with a bar gauge (teal and white instrument light); around the whole gate a thin steel scale ring with evenly spaced tick marks, like a giant dial measuring the gate. The ring is beginning to fail: jagged cracks of white light run through some crystal segments, a few segments have gone dark and grey, crystal shards and sparks drift off, the violet glow inside the ring flickering out, and the readout panels beside the dark segments flashing red, their bars running off the scale. Long lines of cargo haulers stream away from the gate toward the viewer with small violet engine glows. Monumental, prosperous industrial yards on the edge of disaster. Wide cinematic composition. No characters, no people, no text, no lettering, no numbers, no logo, no user interface, no border, no frame.

- Response: usage 25 generations; seed 229087974; generation id `92102147-05a6-4261-b670-1e47f14b208a`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 2390 → 64 after PixelLab's quantization; account balance 4069.1 → 4044.1 around the call (the drop can include sub-batch B's calls on the same account).

Generations used for this asset: 75 (sum of the sidecars' `usage`).

## Selection

Picked take 3 (the one leftover call, spent on this scene because takes 1-2 did not show the measuring). It keeps the current 02's gate-yard composition exactly (platforms and cranes on both sides, ship lines streaming toward the viewer), and the gate is now eight violet humstone segments in a heavy steel scaffold with lit readout panels at the joints (teal bars, red ones by the failing side) and a thin teal scale ring with tick marks round the whole gate, as art/style/depth-and-shapes.md §7 draws measured magic. Two segments have gone dark grey and cracked, white cracks run through two more, shards drift off: the moment it fails. Second pick (`.alt`): take 2, crystal segments in plainer steel frames, three dark, more crystal and less instrument. Take 1 (similar, fewer dark segments) is kept in raw/.

## Cleaning

- `art/pixellab/clean/intro-magic/scene.intro.02-meridian.magic.png` from `3.png`: 480×270 as generated, no crop, pad or resampling; fully opaque; 64 colours; pixel-identical to the raw (checked).
- `art/pixellab/clean/intro-magic/scene.intro.02-meridian.magic.alt.png` from `2.png`: 480×270 as generated, no crop, pad or resampling; fully opaque; 64 colours; pixel-identical to the raw (checked).
- Script: a throwaway local script (fill any fully transparent edge row or column by repeating its neighbour, then assert 480×270, all alpha 255 and at most 64 colours); no generator was called.

## Review

- Looked at 1× and 2× (review sheet `docs/testing/evidence/m7-art-01/intro-before-after.png`) by the sub-batch A session: the gate reads as engineering failing, not a portal opening; the yards are the current painting's, so the set holds. The readout panels are tiny lit bars, no characters. No text, logo or recognizable franchise character noticed. Not a substitute for the owner's review. Not yet seen in the running intro: the files are not wired into the game.
- Owner decision: the pick, into the game, 2026-12-07; the `.alt`, kept as alternative, not used (`docs/production/ART_REVIEW.md`). Not marked approved: candidate.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
