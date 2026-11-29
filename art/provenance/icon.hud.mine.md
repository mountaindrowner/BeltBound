# icon.hud.mine

Provenance record for the HUD icon comparison set (ticket M5-ART-05). The icon exists twice: a PixelLab candidate (this record, from the request sidecars in `art/pixellab/raw/`) and a pipeline candidate drawn as tracked recipes. Nothing here is invented beyond what the sidecars, the manifest and the recipes say. Neither version is wired into the game.

- Asset: `icon.hud.mine` (HUD icon, 16×16 and 24×24 art, masterplan §07.2: independent ≥44 px touch target), use: mine action (the context button)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`) for the PixelLab version; tools/art recipes for the pipeline version
- Batch: M5-ART-05, manifest `art/pixellab/manifest-m5-art-05.json` (written and committed before the first call; owner approval 2026-11-29, `docs/production/DECISIONS.md` "flight HUD redesign (owner)", cap 120 subscription generations)
- Pipeline version: `art/recipes/icons/mine-16.json` and `art/recipes/icons/mine-24.json` (ids `icon.hud.mine.16`, `icon.hud.mine.24`, kind `icon`), compiled into the sprite atlas by `npm run art:compile`; covered by the `icon.` record in `art/provenance/m0-local-generation.json` (original project work, no external source)
- PixelLab subject prompt: "mining: a pickaxe drawn diagonally, steel grey head at the upper right and an ochre wooden handle to the lower left"
- Recorded by: M5-ART-05 session, 2026-11-29

## 16×16

- Call: grouped call G16B (one prompt naming 4 symbols: `icon.hud.credits`, `icon.hud.scan`, `icon.hud.mine`, `icon.hud.attack`; exactly one per image), 64 candidates in `art/pixellab/raw/icon.hud.group.g16b/1.png` … `64.png`, each with its sidecar; background job `1372b7f9-47b6-4996-a0aa-c7a431f6baf8`, seed 1345929732, generation id `f8371ad2-b4ac-4d35-a75a-69621662032d`, date 2026-11-29T18:36:18.598331+00:00
- Request: `image_size` 16×16, `no_background` true, `target_palette` the 28 colours of the HUD ramps (space-navy, steel, industrial-ochre, coolant-teal, hazard-red, tessel-trace) with `max_colors` 6; no style or reference image; the full `description` is in the sidecar
- Charge: 10 generations for the whole call (`usage` and `billing_usage`), balance 6379.7 → 6369.7; PixelLab reports style reference "general_no_background_16x16.png" and quantised to 27 colours across the call
- Chosen: `art/pixellab/raw/icon.hud.group.g16b/11.png` (a clean diagonal pickaxe)
- Cleaned: `art/pixellab/clean/icons/icon.hud.mine.16.png` (sha256 6a94efbfa254e2ab…): 16×16, partial-alpha pixels 0, pixels remapped 0 (every colour was already on the target palette), 6 colours: #080D19, #483022, #70889A, #A7BBC4, #BA7B38, #E2AD58; only the invisible colour under transparent pixels set to 0. No resampling, no hand edits.

## 24×24

- Call: grouped call G24B (one prompt naming 3 symbols: `icon.hud.hull`, `icon.hud.scan`, `icon.hud.mine`; exactly one per image), 64 candidates in `art/pixellab/raw/icon.hud.group.g24b/1.png` … `64.png`, each with its sidecar; background job `fdddf7c4-9473-470f-9eb2-a9fe0aaa3e89`, seed 23529205, generation id `eb3dc348-49ca-4d39-ae5a-9f767202cbf8`, date 2026-11-29T18:28:21.497590+00:00
- Request: `image_size` 24×24, `no_background` true, `target_palette` the 28 colours of the HUD ramps (space-navy, steel, industrial-ochre, coolant-teal, hazard-red, tessel-trace) with `max_colors` 8; no style or reference image; the full `description` is in the sidecar
- Charge: 10 generations for the whole call (`usage` and `billing_usage`), balance 6419.7 → 6409.7; PixelLab reports style reference "general_no_background_16x16.png" and quantised to 25 colours across the call
- Chosen: `art/pixellab/raw/icon.hud.group.g24b/15.png` (a pickaxe with a bright steel head)
- Cleaned: `art/pixellab/clean/icons/icon.hud.mine.24.png` (sha256 fffc6d354119bf37…): 24×24, partial-alpha pixels 0, pixels remapped 0 (every colour was already on the target palette), 7 colours: #080D19, #152137, #47596B, #483022, #A7BBC4, #BA7B38, #D7E0DE; only the invisible colour under transparent pixels set to 0. No resampling, no hand edits.

## Review

- Looked at 1×, 2×, 4× and 8× nearest-neighbour on the space navy and the HUD panel colour, beside the pipeline version, and in the static mock HUD strips (`docs/testing/evidence/m5-art-05/`). No text, letters, logo or franchise symbol noticed. Not seen in the running game (nothing is wired in).
- Owner decision: pending (the comparison in `docs/testing/evidence/m5-art-05/comparison.md`). Candidate until then; not listed in `docs/production/ART_REVIEW.md` by this ticket.
- Terms: no terms or licence text in any response of this batch, the OpenAPI document or `GET /v2/llms.txt` (searched 2026-11-29). The terms snapshot that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
