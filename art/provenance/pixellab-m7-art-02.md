# PixelLab batch M7-ART-02 (the intro's public-history montage: four scenes)

Batch-level record. Each cleaned asset has its own record, `art/provenance/<asset-id>.md`; this page only sums them up.

- Manifest: `art/pixellab/manifest-m7-art-02.json`, written and committed before the first call (commit "M7-ART-02 manifest, written before any call"). The three round 3 attempts were added to its `attempts` list, with reasons, prompts and their own style and reference settings where those changed, and committed before their calls ("M7-ART-02 manifest: round 3 attempts, written before their calls"). It records the owner's approval on 2026-12-12 (DECISIONS, "2026-12-12 — The intro opens with a public-history montage; PixelLab batch M7-ART-02 (cap 350)", owner: "Yes, cap 350"): **cap 350** subscription generations and a stop line at a balance of **3694.1**.
- **Used: 275 of the 350 cap**, the sum of the receipts in `docs/testing/evidence/m7-art-02/ledger.jsonl` (each job's `billing_usage`, 25 generations per call, 11 calls). No call failed or was refused. 75 generations of the cap were left unspent: every scene had a pick and an alternate on brief.
- Balance: 4044.1 before the first call (also the manifest's recorded balance), **3769.1 after the last call** (2026-12-12T05:15Z; read again at 05:21Z, unchanged). The drop equals this batch's 275: nothing else spent on the account meanwhile. The balance was read before and after every call; the script refused any call that could take the own spend past 350 or the balance below 3694.1.
- Calls: 11 to `POST /v2/generate-image-v2` (480×270, opaque, `target_palette.max_colors` 64, one image per call at this size). They were sent from a throwaway scratch script outside the repository that read each request from the committed manifest, one call at a time, with a review between rounds; never from repo scripts, npm scripts or CI. Auth was injected by the environment's proxy; no key was sent, printed or stored. API responses were treated as data. The API's own `openapi.json` and tool guide were read for the options: `generate-image-v2` has no init image, so composition control is the reference image.
  - Style, as M7-ART-01 did: h1 used slide 02's painting (`art/pixellab/clean/scene.intro.02-meridian.png`) as its style image and h4 used slide 01's (`scene.intro.01-reach.png`), both with `style_options.color_palette` false so the dusk greens and the warm interior could enter while pixel density, dithering, outline and shading match the set. h2, h3 and the h1 alternate used the cleaned h1 pick as both style image and composition reference. That is the method that held M7-ART-01's compositions almost pixel for pixel; old and new 02 and 04 were compared before the manifest was written. h3 also had slide 02 as a design reference for the ring gate only; h4 had `plate.klykk.png` and `portrait.klykk.brrk.neutral.png` (nearest-neighbour 2× scratch copies, not kept) for the Klykk.
  - Round 1: h1 ×2 and h4 ×2 (100). The h1 pick was cleaned before round 2. Round 2: h2 ×2 and h3 ×2 on the h1 pick (100). Round 3 (75):
    - an aligned h1 alternate, because take 2 came back letterboxed;
    - h2 with the city's spread and the sigils spelled out;
    - h3 with the old town replaced by a city of lights and the ship beside the gate.
- Raw results: `art/pixellab/raw/<asset-id>/<n>.png` with request sidecars `<n>.json`, unmodified (11 images: h1, h2 and h3 three takes each, h4 two). PixelLab returned one image per job and no separate `quantized_images`.
- Cleaned picks: `art/pixellab/clean/intro-history/<asset-id>.png` and a second pick `<asset-id>.alt.png` for every scene (8 files, 480×270, opaque, 64 colours). Each is byte-identical to its raw take; nothing was edited.
- **Not in the game**: `intro-history/` is a subfolder `npm run art:compile` does not read, as `intro-magic/` was. The ids (`scene.intro.h1-homeworld` and the rest) fit the compiler's `scene.<group>.<name>` pattern. Wiring is another ticket: copy a pick to `art/pixellab/clean/<id>.png`, with its record. `content/`, `src/` and the live `scene.intro.*.png` files are not touched.
- Picks (each record says why): h1 take 1 (alt 3); h2 take 3 (alt 1); h3 take 3 (alt 1); h4 take 1 (alt 2). Not used, kept in raw/: h1 take 2 (letterbox bars), h2 take 2, h3 take 2 (the old walled town is still there; the ship pokes through the gate).
- Alignment for the in-place dissolve (`docs/testing/evidence/m7-art-02/alignment.png`). Two lines were traced on the h1 pick, the far ridge (196 columns) and the hill outline (190 columns), then followed in each take by matching the vertical edge profile within ±6 px:
  - The median drift is 0 px for every h2 and h3 take, with mean |drift| under 1 px.
  - The global shift (phase correlation of edges in three regions) is 0,0 for all of them.
  - The h1 alternate lines up exactly (0 px on every column).
  - The h3 pick's rocket rises about 8 px right of the old tower's axis, inside its footprint (tower x 357-395); the alt's rises about 4 px left of it.
  - Columns that do not match are where the new era replaced the outline (smoke, gantry, machinery, city), not drift.
- Owner rules checked on every take (Creative Directions 0.3 §6, the fair-play rule):
  - exactly one moon in every hill scene, never two;
  - no real geography, landmark, flag or historical figure noticed;
  - no text or lettering noticed (the h4 wall notes are scribbles, and the h4 alt's blueprint has dash lines);
  - magic violet;
  - the Klykk on model with three arms, as the canon has it.
- Approval: everything is **candidate** until the owner decides in `docs/production/ART_REVIEW.md`.
- Terms: this session did not read PixelLab's terms of service or licence; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise until that record exists.
- Evidence:
  - `docs/testing/evidence/m7-art-02/review-sheet.png`: every pick and alternate, labelled, at 2× nearest-neighbour;
  - `alignment.png`: the h1, h2 and h3 picks with the lines, plus a blend of all three, and the measurements;
  - `notes.md`: picks and reasons;
  - `ledger.jsonl`: one line per call.
  - Not seen in the running intro: the files are not wired.
