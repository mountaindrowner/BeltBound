# scene.intro.h4-neighbours

Provenance record for a PixelLab-assisted candidate (masterplan §09.1). Generated from the request sidecars in `art/pixellab/raw/scene.intro.h4-neighbours/` and the batch ledger; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `scene.intro.h4-neighbours` (intro-scene, 480×270, opaque), a new montage beat h4, the neighbours (`narrative/passes/2026-12-12-intro-montage-words.md`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`)
- Batch: M7-ART-02, manifest `art/pixellab/manifest-m7-art-02.json` (written and committed before the first call; it records the owner's approval of batch M7-ART-02 on 2026-12-12, cap 350 subscription generations, stop below a balance of 3694.1)
- Manifest note: montage beat h4, the neighbours: a human wizard-engineer with an open sigil book and a glowing humstone beside a Klykk engineer with a gauge and notepad, one engine between them, warm light
- Generated: 2026-12-12T04:57:29.819207+00:00 to 2026-12-12T05:03:58.812703+00:00 (sidecar `date`s, one call per take)
- Raw results (unmodified): `art/pixellab/raw/scene.intro.h4-neighbours/1.png`, `art/pixellab/raw/scene.intro.h4-neighbours/2.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/scene.intro.h4-neighbours/1.png`; second pick (`.alt`): `art/pixellab/raw/scene.intro.h4-neighbours/2.png`
- In the game (2026-12-12, M7-INTRO-MONTAGE-2): the owner chose the alternate. `art/pixellab/clean/scene.intro.h4-neighbours.png` is a byte-for-byte copy of `art/pixellab/clean/intro-history/scene.intro.h4-neighbours.alt.png` (take 2), compiled under the live id; the pick (`intro-history/scene.intro.h4-neighbours.png`) stays in the subfolder as an alternative, not used
- Motion layers: cut and tinted from the in-game picture's own pixels by `src/render/painted-motion.ts` (`deriveMotionLayer`, run by `npm run art:compile`; deterministic, no hand edits), served as `scenes/scene.intro.h4-neighbours.<kind>.<name>.png` and hashed with the picture
- Cleaned: `art/pixellab/clean/intro-history/scene.intro.h4-neighbours.png` and `art/pixellab/clean/intro-history/scene.intro.h4-neighbours.alt.png` (a subfolder `npm run art:compile` does not read: not built into the game; the code side and the wiring are separate tickets)
- Recorded by: M7-ART-02 session, 2026-12-12

## Requests (from the sidecars)

Take 1 (`1.png`): background job `a8476567-f7e9-451e-b350-15ad2595344d`; round 1, manifest prompt.

- Settings: `image_size` 480×270, `no_background` false, `target_palette` `{"max_colors":64}`, `style_image` `art/pixellab/clean/scene.intro.01-reach.png` (“art style only: pixel density, dithering, outline and shading of this intro scene series; not its subject or colours”), `style_options` `{"color_palette":false,"outline":true,"detail":true,"shading":true}`; reference images: `scratch ref/klykk-plate-2x.png (throwaway)` (256×256): “the alien engineer's species design only, full body: a Klykk, orange-brown chitin, big domed head, large eyes, mandibles, two antennae, thin jointed limbs, dark vest with paper tags; copy this look”; `scratch ref/klykk-brrk-2x.png (throwaway)` (192×224): “the alien engineer's head and face only: this Klykk face, heavy-lidded amber eyes, mandibles, antennae”.
- `description` (the prompt):

  > Original 16-bit sci-fi fantasy adventure pixel art cinematic scene, true native pixel art at one pixel per pixel, crisp hard pixels, no anti-aliasing, no blur, no smooth gradients (deliberate ordered dithering instead), strong readable silhouettes, the same painterly pixel density, outlines and detail as a 16-bit space adventure intro. Light from the upper left, warm amber lamplight with brass, steel grey, ochre and coolant teal accents and glowing violet humstone magic. Inside a cluttered shared workshop, warm and cosy. In the middle of the frame a big engine on a stand: a brass and steel machine with pipes and cables, a round glass chamber where a violet humstone crystal glows, dial gauges with needles, two small green screens with simple wave lines, glowing violet sigils etched on its casing. On the left, a human wizard-engineer, an older woman in a long patched coat with rolled sleeves, a leather apron and goggles pushed up on her forehead, holds an open old book whose pages glow with violet sigils in one hand and a small glowing violet humstone in the other, showing it to the engine. On the right, an alien engineer exactly like the reference: a Klykk, a tall thin orange-brown insect person with a big smooth domed head, large amber eyes with heavy lids, short mandibles, two long thin antennae and thin jointed limbs, wearing a dark work vest with paper tags, checking a gauge with a small instrument and a notepad. Both work on the same engine together, friendly. Shelves of tools and parts, hanging lamps, cables, a dusk window behind. Both figures and the engine in the upper four fifths; the bottom fifth is a plain dark workbench front and floor. Warm, clever, a little funny. Wide cinematic composition. No text, no lettering, no numbers, no signs with writing, no flags, no banners, no logo, no user interface, no border, no frame.

- Response: usage 25 generations; seed 435726707; generation id `43bdade4-35b5-4a1b-9273-cc4a0deadffd`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 2415 → 64 after PixelLab's quantization; account balance 3994.1 → 3969.1 around the call.

Take 2 (`2.png`): background job `6b5c3789-aaad-4ebe-b9f8-2683694c5858`; round 1, manifest prompt (second take for an alternative).

- Settings: `image_size` 480×270, `no_background` false, `target_palette` `{"max_colors":64}`, `style_image` `art/pixellab/clean/scene.intro.01-reach.png` (“art style only: pixel density, dithering, outline and shading of this intro scene series; not its subject or colours”), `style_options` `{"color_palette":false,"outline":true,"detail":true,"shading":true}`; reference images: `scratch ref/klykk-plate-2x.png (throwaway)` (256×256): “the alien engineer's species design only, full body: a Klykk, orange-brown chitin, big domed head, large eyes, mandibles, two antennae, thin jointed limbs, dark vest with paper tags; copy this look”; `scratch ref/klykk-brrk-2x.png (throwaway)` (192×224): “the alien engineer's head and face only: this Klykk face, heavy-lidded amber eyes, mandibles, antennae”.
- `description`: the same as the previous take.
- Response: usage 25 generations; seed 183971786; generation id `3bebb6b6-99c8-447d-842d-735df45a28bf`; billing_usage `{"usd":0.0,"type":"generations","generations":25}`; usage_cost_usd 0.15 (as reported; billed in subscription generations); style reference “user style image”; colours 3027 → 64 after PixelLab's quantization; account balance 3919.1 → 3894.1 around the call.

Generations used for this asset: 50 (sum of the sidecars' `usage`).

## Selection

Picked take 1 (round 1). A warm cluttered workshop with hanging lanterns, tool shelves and a big dusk window (the homeworld's sky, which ties it to h1-h3): in the middle a brass and steel engine on a stand with a glass chamber holding a glowing violet humstone crystal, dial gauges, two green wave-line screens and violet sigil marks on its casing; on the left a human wizard-engineer (an older woman, goggles on her forehead, patched coat, leather apron) holding an open book of glowing violet sigils and a small humstone crystal up to the engine; on the right a Klykk engineer on model with plate.klykk and Brrk's portrait (orange-brown chitin, big domed head, heavy-lidded amber eyes, mandibles, two antennae, dark vest with paper tags, notepad and pencil) and three arms, which matches the canon in docs/testing/evidence/m5-voice-02/listening.md ('insectoid, three arms'). The bottom fifth is the dark workbench front, clear for the text plate. Wall notes carry illegible scribbles only. Second pick (`.alt`): take 2 (round 1), the same pair and engine in a workshop whose window looks out on space with a ringed planet and ring arcs (it borrows slide 01's window, so it reads as later and off-world); the sigil book lies large and open on the bench; the engine's casing has violet glyph-like sigils and a wall blueprint has dash lines, no letters noticed; the Klykk is on model and full length.

## Cleaning

- `art/pixellab/clean/intro-history/scene.intro.h4-neighbours.png` from `1.png`: 480×270 as generated, no crop, pad or resampling; fully opaque; 64 colours; byte-identical to the raw (checked).
- `art/pixellab/clean/intro-history/scene.intro.h4-neighbours.alt.png` from `2.png`: 480×270 as generated, no crop, pad or resampling; fully opaque; 64 colours; byte-identical to the raw (checked).
- Script: a throwaway local script (assert 480×270, all alpha 255, at most 64 colours, then copy byte for byte); no generator was called.

## Review

- Looked at 1× and 2× (review sheet `docs/testing/evidence/m7-art-02/review-sheet.png`; the hill scenes also in `alignment.png`) by the M7-ART-02 session, against the fair-play rule (Creative Directions 0.3 §6): one moon only, no real geography, landmark, flag or historical figure, no text or lettering noticed. Not a substitute for the owner's review. Not seen in the running intro: the files are not wired.
- In the running intro (M7-INTRO-MONTAGE-2, 2026-12-12): the alternate with its moving parts, phone and PC, `docs/testing/evidence/m7-intro-montage-2/` (headless Chromium, not a device).
- Owner decision: alternates into the game as candidates, 2026-12-12 (`docs/production/ART_REVIEW.md`); the picks kept as alternatives, unused. Not marked approved: candidate.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; that record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
