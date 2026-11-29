# icon.hud.hull

Provenance record for the HUD icon comparison set (ticket M5-ART-05). The icon exists twice: a PixelLab candidate (this record, from the request sidecars in `art/pixellab/raw/`) and a pipeline candidate drawn as tracked recipes. Nothing here is invented beyond what the sidecars, the manifest and the recipes say. Neither version is wired into the game.

- Asset: `icon.hud.hull` (HUD icon, 16×16 and 24×24 art, masterplan §07.2: independent ≥44 px touch target), use: hull integrity of the player ship
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`) for the PixelLab version; tools/art recipes for the pipeline version
- Batch: M5-ART-05, manifest `art/pixellab/manifest-m5-art-05.json` (written and committed before the first call; owner approval 2026-11-29, `docs/production/DECISIONS.md` "flight HUD redesign (owner)", cap 120 subscription generations)
- Pipeline version: `art/recipes/icons/hull-16.json` and `art/recipes/icons/hull-24.json` (ids `icon.hud.hull.16`, `icon.hud.hull.24`, kind `icon`), compiled into the sprite atlas by `npm run art:compile`; covered by the `icon.` record in `art/provenance/m0-local-generation.json` (original project work, no external source)
- PixelLab subject prompt: "a small chunky spaceship hull seen from directly above, nose pointing up, grey steel armour plates with a darker centre seam and two short stubby wings"
- Recorded by: M5-ART-05 session, 2026-11-29

## 16×16

- Call: grouped call G16A (one prompt naming 4 symbols: `icon.hud.hull`, `icon.hud.shield`, `icon.hud.heat`, `icon.hud.cargo`; exactly one per image), 64 candidates in `art/pixellab/raw/icon.hud.group.g16a/1.png` … `64.png`, each with its sidecar; background job `ea6b888b-423a-4bc7-a087-84cd73b57dd5`, seed 33212083, generation id `7a295829-67c2-4711-b90e-72a4fb3a870d`, date 2026-11-29T18:34:11.609796+00:00
- Request: `image_size` 16×16, `no_background` true, `target_palette` the 28 colours of the HUD ramps (space-navy, steel, industrial-ochre, coolant-teal, hazard-red, tessel-trace) with `max_colors` 6; no style or reference image; the full `description` is in the sidecar
- Charge: 10 generations for the whole call (`usage` and `billing_usage`), balance 6389.7 → 6379.7; PixelLab reports style reference "general_no_background_16x16.png" and quantised to 28 colours across the call
- Chosen: `art/pixellab/raw/icon.hud.group.g16a/17.png` (the lightest ship with clear swept wings; most others at 16 px are dark rocket blobs)
- Cleaned: `art/pixellab/clean/icons/icon.hud.hull.16.png` (sha256 8b45c7cb64090a7f…): 16×16, partial-alpha pixels 0, pixels remapped 0 (every colour was already on the target palette), 6 colours: #080D19, #152137, #47596B, #70889A, #A7BBC4, #D7E0DE; only the invisible colour under transparent pixels set to 0. No resampling, no hand edits.

## 24×24

- Call: grouped call G24B (one prompt naming 3 symbols: `icon.hud.hull`, `icon.hud.scan`, `icon.hud.mine`; exactly one per image), 64 candidates in `art/pixellab/raw/icon.hud.group.g24b/1.png` … `64.png`, each with its sidecar; background job `fdddf7c4-9473-470f-9eb2-a9fe0aaa3e89`, seed 23529205, generation id `eb3dc348-49ca-4d39-ae5a-9f767202cbf8`, date 2026-11-29T18:28:21.496431+00:00
- Request: `image_size` 24×24, `no_background` true, `target_palette` the 28 colours of the HUD ramps (space-navy, steel, industrial-ochre, coolant-teal, hazard-red, tessel-trace) with `max_colors` 8; no style or reference image; the full `description` is in the sidecar
- Charge: 10 generations for the whole call (`usage` and `billing_usage`), balance 6419.7 → 6409.7; PixelLab reports style reference "general_no_background_16x16.png" and quantised to 25 colours across the call
- Chosen: `art/pixellab/raw/icon.hud.group.g24b/3.png` (a clean nose-up fighter with teal accents and two ochre engine glows)
- Cleaned: `art/pixellab/clean/icons/icon.hud.hull.24.png` (sha256 b77817f6c5476cc8…): 24×24, partial-alpha pixels 0, pixels remapped 0 (every colour was already on the target palette), 8 colours: #080D19, #253651, #398B89, #47596B, #70889A, #A7BBC4, #D7E0DE, #E2AD58; only the invisible colour under transparent pixels set to 0. No resampling, no hand edits.

## Review

- Looked at 1×, 2×, 4× and 8× nearest-neighbour on the space navy and the HUD panel colour, beside the pipeline version, and in the static mock HUD strips (`docs/testing/evidence/m5-art-05/`). No text, letters, logo or franchise symbol noticed. Not seen in the running game (nothing is wired in).
- Owner decision: pending (the comparison in `docs/testing/evidence/m5-art-05/comparison.md`). Candidate until then; not listed in `docs/production/ART_REVIEW.md` by this ticket.
- Terms: no terms or licence text in any response of this batch, the OpenAPI document or `GET /v2/llms.txt` (searched 2026-11-29). The terms snapshot that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
