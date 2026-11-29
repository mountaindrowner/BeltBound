# icon.hud.credits

Provenance record for the HUD icon comparison set (ticket M5-ART-05). The icon exists twice: a PixelLab candidate (this record, from the request sidecars in `art/pixellab/raw/`) and a pipeline candidate drawn as tracked recipes. Nothing here is invented beyond what the sidecars, the manifest and the recipes say. Neither version is wired into the game.

- Asset: `icon.hud.credits` (HUD icon, 16×16 and 24×24 art, masterplan §07.2: independent ≥44 px touch target), use: credits (money)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/generate-image-v2`) for the PixelLab version; tools/art recipes for the pipeline version
- Batch: M5-ART-05, manifest `art/pixellab/manifest-m5-art-05.json` (written and committed before the first call; owner approval 2026-11-29, `docs/production/DECISIONS.md` "flight HUD redesign (owner)", cap 120 subscription generations)
- Pipeline version: `art/recipes/icons/credits-16.json` and `art/recipes/icons/credits-24.json` (ids `icon.hud.credits.16`, `icon.hud.credits.24`, kind `icon`), compiled into the sprite atlas by `npm run art:compile`; covered by the `icon.` record in `art/provenance/m0-local-generation.json` (original project work, no external source)
- PixelLab subject prompt: "credits: a short stack of three round gold coins seen at an angle, the top coin showing a plain raised rim"
- Recorded by: M5-ART-05 session, 2026-11-29

## 16×16

- Call: grouped call G16B (one prompt naming 4 symbols: `icon.hud.credits`, `icon.hud.scan`, `icon.hud.mine`, `icon.hud.attack`; exactly one per image), 64 candidates in `art/pixellab/raw/icon.hud.group.g16b/1.png` … `64.png`, each with its sidecar; background job `1372b7f9-47b6-4996-a0aa-c7a431f6baf8`, seed 1345929732, generation id `f8371ad2-b4ac-4d35-a75a-69621662032d`, date 2026-11-29T18:36:18.597039+00:00
- Request: `image_size` 16×16, `no_background` true, `target_palette` the 28 colours of the HUD ramps (space-navy, steel, industrial-ochre, coolant-teal, hazard-red, tessel-trace) with `max_colors` 6; no style or reference image; the full `description` is in the sidecar
- Charge: 10 generations for the whole call (`usage` and `billing_usage`), balance 6379.7 → 6369.7; PixelLab reports style reference "general_no_background_16x16.png" and quantised to 27 colours across the call
- Chosen: `art/pixellab/raw/icon.hud.group.g16b/1.png` (the lightest coin stack; every 16 px stack is a soft blob)
- Cleaned: `art/pixellab/clean/icons/icon.hud.credits.16.png` (sha256 647904325aa34db1…): 16×16, partial-alpha pixels 0, pixels remapped 0 (every colour was already on the target palette), 4 colours: #080D19, #BA7B38, #E2AD58, #FFE1A0; only the invisible colour under transparent pixels set to 0. No resampling, no hand edits.

## 24×24

- Call: grouped call G24A (one prompt naming 3 symbols: `icon.hud.heat`, `icon.hud.cargo`, `icon.hud.credits`; exactly one per image), 64 candidates in `art/pixellab/raw/icon.hud.group.g24a/1.png` … `64.png`, each with its sidecar; background job `14900280-6d37-49c5-b196-33d28efcab56`, seed 411109603, generation id `2ba84477-8374-4d06-b432-55cbf9d08467`, date 2026-11-29T18:26:07.473848+00:00
- Request: `image_size` 24×24, `no_background` true, `target_palette` the 28 colours of the HUD ramps (space-navy, steel, industrial-ochre, coolant-teal, hazard-red, tessel-trace) with `max_colors` 8; no style or reference image; the full `description` is in the sidecar
- Charge: 10 generations for the whole call (`usage` and `billing_usage`), balance 6429.7 → 6419.7; PixelLab reports style reference "general_no_background_16x16.png" and quantised to 19 colours across the call
- Chosen: `art/pixellab/raw/icon.hud.group.g24a/3.png` (a coin stack whose staggered coins read as coins)
- Cleaned: `art/pixellab/clean/icons/icon.hud.credits.24.png` (sha256 327839f630134797…): 24×24, partial-alpha pixels 0, pixels remapped 0 (every colour was already on the target palette), 4 colours: #81502E, #BA7B38, #E2AD58, #FFE1A0; only the invisible colour under transparent pixels set to 0. No resampling, no hand edits.

## Review

- Looked at 1×, 2×, 4× and 8× nearest-neighbour on the space navy and the HUD panel colour, beside the pipeline version, and in the static mock HUD strips (`docs/testing/evidence/m5-art-05/`). No text, letters, logo or franchise symbol noticed. Not seen in the running game (nothing is wired in).
- Owner decision: pending (the comparison in `docs/testing/evidence/m5-art-05/comparison.md`). Candidate until then; not listed in `docs/production/ART_REVIEW.md` by this ticket.
- Terms: no terms or licence text in any response of this batch, the OpenAPI document or `GET /v2/llms.txt` (searched 2026-11-29). The terms snapshot that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
