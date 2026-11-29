# icon.hud.shield

Provenance record for the HUD icon comparison set (ticket M5-ART-05). The icon exists twice: a PixelLab candidate (this record, from the request sidecars in `art/pixellab/raw/`) and a pipeline candidate drawn as tracked recipes. Nothing here is invented beyond what the sidecars, the manifest and the recipes say. Neither version is wired into the game.

- Asset: `icon.hud.shield` (HUD icon, 16×16 and 24×24 art, masterplan §07.2: independent ≥44 px touch target), use: shield strength
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`) for the PixelLab version; tools/art recipes for the pipeline version
- Batch: M5-ART-05, manifest `art/pixellab/manifest-m5-art-05.json` (written and committed before the first call; owner approval 2026-11-29, `docs/production/DECISIONS.md` "flight HUD redesign (owner)", cap 120 subscription generations)
- Pipeline version: `art/recipes/icons/shield-16.json` and `art/recipes/icons/shield-24.json` (ids `icon.hud.shield.16`, `icon.hud.shield.24`, kind `icon`), compiled into the sprite atlas by `npm run art:compile`; covered by the `icon.` record in `art/provenance/m0-local-generation.json` (original project work, no external source)
- PixelLab subject prompt: "an energy shield: a classic pointed heater shield shape in glowing teal with a bright pale rim and a darker teal centre"
- Recorded by: M5-ART-05 session, 2026-11-29

## 16×16

- Call: grouped call G16A (one prompt naming 4 symbols: `icon.hud.hull`, `icon.hud.shield`, `icon.hud.heat`, `icon.hud.cargo`; exactly one per image), 64 candidates in `art/pixellab/raw/icon.hud.group.g16a/1.png` … `64.png`, each with its sidecar; background job `ea6b888b-423a-4bc7-a087-84cd73b57dd5`, seed 33212083, generation id `7a295829-67c2-4711-b90e-72a4fb3a870d`, date 2026-11-29T18:34:11.606879+00:00
- Request: `image_size` 16×16, `no_background` true, `target_palette` the 28 colours of the HUD ramps (space-navy, steel, industrial-ochre, coolant-teal, hazard-red, tessel-trace) with `max_colors` 6; no style or reference image; the full `description` is in the sidecar
- Charge: 10 generations for the whole call (`usage` and `billing_usage`), balance 6389.7 → 6379.7; PixelLab reports style reference "general_no_background_16x16.png" and quantised to 28 colours across the call
- Chosen: `art/pixellab/raw/icon.hud.group.g16a/2.png` (a bright rim around a dark teal field, the most legible outline)
- Cleaned: `art/pixellab/clean/icons/icon.hud.shield.16.png` (sha256 f6610b4270c9aef7…): 16×16, partial-alpha pixels 0, pixels remapped 0 (every colour was already on the target palette), 6 colours: #080D19, #12383E, #152137, #235F67, #74C5B3, #C2F1DA; only the invisible colour under transparent pixels set to 0. No resampling, no hand edits.

## 24×24

- Call: single-icon pilot call, 64 candidates in `art/pixellab/raw/icon.hud.shield/3.png` … `66.png` (1.png and 2.png are the pixen pilot takes, not used); background job `26430b1c-0849-47e1-8760-8aef6a4e574f`, seed 552657491, generation id `a11b0b5f-afd7-48c9-b635-2ca7b0e5999e`, date 2026-11-29T18:22:15.787589+00:00
- Request: `image_size` 24×24, `no_background` true, `target_palette` the 28 colours of the HUD ramps (space-navy, steel, industrial-ochre, coolant-teal, hazard-red, tessel-trace) with `max_colors` 8; no style or reference image; the full `description` is in the sidecar
- Charge: 10 generations for the whole call (`usage` and `billing_usage`), balance 6439.7 → 6429.7; PixelLab reports style reference "general_no_background_16x16.png" and quantised to 14 colours across the call
- Chosen: `art/pixellab/raw/icon.hud.shield/8.png` (a two-tone heater shield lit from the upper left, matching the house light)
- Cleaned: `art/pixellab/clean/icons/icon.hud.shield.24.png` (sha256 b9ad919012302c67…): 24×24, partial-alpha pixels 0, pixels remapped 0 (every colour was already on the target palette), 7 colours: #080D19, #235F67, #398B89, #70889A, #74C5B3, #C2F1DA, #F2FFFF; only the invisible colour under transparent pixels set to 0. No resampling, no hand edits.

## Review

- Looked at 1×, 2×, 4× and 8× nearest-neighbour on the space navy and the HUD panel colour, beside the pipeline version, and in the static mock HUD strips (`docs/testing/evidence/m5-art-05/`). No text, letters, logo or franchise symbol noticed. Not seen in the running game (nothing is wired in).
- Owner decision: pending (the comparison in `docs/testing/evidence/m5-art-05/comparison.md`). Candidate until then; not listed in `docs/production/ART_REVIEW.md` by this ticket.
- Terms: no terms or licence text in any response of this batch, the OpenAPI document or `GET /v2/llms.txt` (searched 2026-11-29). The terms snapshot that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
