# icon.hud.objective

Provenance record for the HUD icon comparison set (ticket M5-ART-05). The icon exists twice: a PixelLab candidate (this record, from the request sidecars in `art/pixellab/raw/`) and a pipeline candidate drawn as tracked recipes. Nothing here is invented beyond what the sidecars, the manifest and the recipes say. Neither version is wired into the game.

- Asset: `icon.hud.objective` (HUD icon, 16×16 and 24×24 art, masterplan §07.2: independent ≥44 px touch target), use: current objective chip
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`) for the PixelLab version; tools/art recipes for the pipeline version
- Batch: M5-ART-05, manifest `art/pixellab/manifest-m5-art-05.json` (written and committed before the first call; owner approval 2026-11-29, `docs/production/DECISIONS.md` "flight HUD redesign (owner)", cap 120 subscription generations)
- Pipeline version: `art/recipes/icons/objective-16.json` and `art/recipes/icons/objective-24.json` (ids `icon.hud.objective.16`, `icon.hud.objective.24`, kind `icon`), compiled into the sprite atlas by `npm run art:compile`; covered by the `icon.` record in `art/provenance/m0-local-generation.json` (original project work, no external source)
- PixelLab subject prompt: "objective: a small pennant flag on a thin dark pole, a bright yellow-ochre triangular flag pointing right"
- Recorded by: M5-ART-05 session, 2026-11-29

## 16×16

- Call: grouped call G16C (one prompt naming 4 symbols: `icon.hud.dock`, `icon.hud.talk`, `icon.hud.brake`, `icon.hud.objective`; exactly one per image), 64 candidates in `art/pixellab/raw/icon.hud.group.g16c/1.png` … `64.png`, each with its sidecar; background job `d90db779-c09a-42df-8c02-56d6790ac851`, seed 1562549683, generation id `0e86d9ef-db80-4e3a-afff-14fdf2d44202`, date 2026-11-29T18:37:56.109056+00:00
- Request: `image_size` 16×16, `no_background` true, `target_palette` the 28 colours of the HUD ramps (space-navy, steel, industrial-ochre, coolant-teal, hazard-red, tessel-trace) with `max_colors` 6; no style or reference image; the full `description` is in the sidecar
- Charge: 10 generations for the whole call (`usage` and `billing_usage`), balance 6369.7 → 6359.7; PixelLab reports style reference "general_no_background_16x16.png" and quantised to 27 colours across the call
- Chosen: `art/pixellab/raw/icon.hud.group.g16c/40.png` (a flag whose brown pole stays visible on navy (most poles are navy and vanish))
- Cleaned: `art/pixellab/clean/icons/icon.hud.objective.16.png` (sha256 622ca5667c0bf8bd…): 16×16, partial-alpha pixels 0, pixels remapped 0 (every colour was already on the target palette), 4 colours: #080D19, #81502E, #E2AD58, #FFD6A8; only the invisible colour under transparent pixels set to 0. No resampling, no hand edits.

## 24×24

- Call: grouped call G24D (one prompt naming 2 symbols: `icon.hud.talk`, `icon.hud.objective`; exactly one per image), 64 candidates in `art/pixellab/raw/icon.hud.group.g24d/1.png` … `64.png`, each with its sidecar; background job `b3f3ca97-cbb1-4289-bef1-be02ad0353e5`, seed 678387507, generation id `02753b69-e0bb-462e-b4f7-c228dea44441`, date 2026-11-29T18:32:23.260107+00:00
- Request: `image_size` 24×24, `no_background` true, `target_palette` the 28 colours of the HUD ramps (space-navy, steel, industrial-ochre, coolant-teal, hazard-red, tessel-trace) with `max_colors` 8; no style or reference image; the full `description` is in the sidecar
- Charge: 10 generations for the whole call (`usage` and `billing_usage`), balance 6399.7 → 6389.7; PixelLab reports style reference "general_no_background_16x16.png" and quantised to 27 colours across the call
- Chosen: `art/pixellab/raw/icon.hud.group.g24d/38.png` (an ochre pennant on a visible brown pole)
- Cleaned: `art/pixellab/clean/icons/icon.hud.objective.24.png` (sha256 d774c509309f4d39…): 24×24, partial-alpha pixels 0, pixels remapped 0 (every colour was already on the target palette), 5 colours: #080D19, #152137, #483022, #E2AD58, #FFE1A0; only the invisible colour under transparent pixels set to 0. No resampling, no hand edits.

## Review

- Looked at 1×, 2×, 4× and 8× nearest-neighbour on the space navy and the HUD panel colour, beside the pipeline version, and in the static mock HUD strips (`docs/testing/evidence/m5-art-05/`). No text, letters, logo or franchise symbol noticed. Not seen in the running game (nothing is wired in).
- Owner decision: pending (the comparison in `docs/testing/evidence/m5-art-05/comparison.md`). Candidate until then; not listed in `docs/production/ART_REVIEW.md` by this ticket.
- Terms: no terms or licence text in any response of this batch, the OpenAPI document or `GET /v2/llms.txt` (searched 2026-11-29). The terms snapshot that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
