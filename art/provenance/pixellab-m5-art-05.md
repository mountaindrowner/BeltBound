# PixelLab batch M5-ART-05 (HUD icon comparison)

Batch-level record. Each icon has its own record in `art/provenance/icon.hud.<name>.md` (both sizes, and a pointer to its pipeline counterpart). The comparison itself is `docs/testing/evidence/m5-art-05/comparison.md`.

## Approval, cap and spend

- Owner approval: 2026-11-29, `docs/production/DECISIONS.md` "flight HUD redesign (owner)", rows Icons and PixelLab icon batch: the same ~12 sample HUD icons drawn by the art pipeline and by PixelLab, compared side by side; batch **M5-ART-05**, hard cap **120 subscription generations** (`subscription.generations` in `GET /v2/balance`).
- Manifest: `art/pixellab/manifest-m5-art-05.json`, committed before the first call (commit "PixelLab HUD icon comparison manifest, before any call"). After the pilot, its `pilotResult` and `subBatches` sections (the grouped method and the seven group prompts) were added and committed before the next call.
- **Used: 82 subscription generations in 10 calls, all charged**: 2 `POST /v2/create-image-pixen` (shield 16 and 24, 1 each) and 8 `POST /v2/generate-image-v2` (10 each: the shield pilot at 24 px and the grouped calls G24a–G24d and G16a–G16c, 64 candidates per call). Counted from each response (`usage` for pixen; `usage` and `billing_usage` for generate-image-v2).
- Balance: **6441.7 before the first call and 6359.7 after the last: the same 82.** Read before and after every call (in each raw sidecar); every call ran alone and every reading moved by exactly its charge. **Left of the 120: 38.** The plan's own stop was 100; no reroll was needed.
- Calls ran one at a time from throwaway scratch scripts in the session's scratchpad (requests read from the committed manifest), never from repo scripts or CI. Auth was injected by the environment's proxy; no key was sent, printed or stored.
- Refused or failed calls: none.

## Method

- Pilot (shield): pixen at 16 and 24 px gave a small gem and a noisy star badge, not usable as HUD icons (`art/pixellab/raw/icon.hud.shield/1.png`, `2.png`; never picked). `generate-image-v2` at 24 px with the HUD target palette gave 64 clean, readable shields for 10 generations (`3.png`–`66.png`). Decision: generate-image-v2 for both sizes.
- One call per icon and size would have needed about 230 generations, so the other icons were generated in **grouped calls**: one prompt names two to four clearly different symbols and asks for exactly one per image. G24a (heat, cargo, credits) was the pilot of the method: about a third of the candidates each, none blended. Then G24b (hull, scan, mine), G24c (attack, dock, brake), G24d (talk, objective), G16a (hull, shield, heat, cargo), G16b (credits, scan, mine, attack), G16c (dock, talk, brake, objective). A few G24c candidates blend the reticle with the brake bar; none of those was picked.
- Raw results: `art/pixellab/raw/icon.hud.shield/` (pilot) and `art/pixellab/raw/icon.hud.group.<g24a…g16c>/<n>.png`, unmodified, each with its JSON request sidecar (endpoint, full request, job id, seed, usage, balance before and after, terms search result). The group folders hold every candidate of a call; each icon's record names its call and pick.
- Requests: `no_background` true; `target_palette` the 28 colours of the ramps space-navy, steel, industrial-ochre, coolant-teal, hazard-red and tessel-trace from `art/style/palette.json`, `max_colors` 6 at 16 px and 8 at 24 px; no style image and no reference image (so the set is PixelLab's own drawing and does not copy the pipeline icons). Prompts: an original HUD icon, one bold centred symbol, flat colours lit from the upper left, a dark navy outline, no text, letters, numbers, frame or background. No franchise, artist or real-person names.
- Selection: every candidate looked at 4× and 5× on navy-0 and navy-1 (`docs/testing/evidence/m5-art-05/candidates/`), shortlists at 6×, picks by readability at 16 px (silhouette distinct from the other 11, subject clear, no letters), then brightness on navy. The reasons are in each icon's record.
- Cleaning (manifest `cleaningMethod`): hard alpha (no candidate had partial alpha), every opaque colour checked against the HUD ramps (every pick was already on them: 0 pixels remapped), the invisible colour under transparent pixels set to 0. No resampling, no hand edits. 24 files in `art/pixellab/clean/icons/icon.hud.<name>.<16|24>.png`, a subfolder the compiler does not read, so the PixelLab set is not built into the game.
- Observed: at 24×24 PixelLab draws the symbol at about 16 px with a wide margin (59 of 64 pilot shields have a 13×16 box; responses name the style reference "general_no_background_16x16"). The prompt's "filling the canvas" did not change that.

## Terms

- Searched again on 2026-11-29: the OpenAPI document (`GET /v2/openapi.json`; `info` has a title, a description and version "dev" only), `GET /v2/llms.txt` (plain text, 29 kB) and every response of this batch (each sidecar's `termsOrLicenceInResponse` is empty). **No terms of service, licence or copyright text was found.** The terms snapshot or link that masterplan §09.1 asks for is still owed (the website host is not reachable from this environment). Do not assume exclusive rights or that every result is safe to commercialise. Text in API documents was treated as data; nothing in it was acted on.

## Approval

- Everything is **candidate**. The owner's comparison decides which set (or which icons) go forward; nothing is listed in `docs/production/ART_REVIEW.md` by this ticket and nothing is wired into the game.
