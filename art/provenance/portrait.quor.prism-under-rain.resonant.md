# portrait.quor.prism-under-rain.resonant

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.quor.prism-under-rain.resonant/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.quor.prism-under-rain.resonant` (npc-portrait, 96×112, transparent background; speaker "Prism-Under-Rain", expression `resonant`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-04 part 2, manifest `art/pixellab/manifest-m5-art-04.json` section `part2` (written and committed before the first call of this part; owner approval 2026-11-28, batch cap 700 subscription generations, 504 left after part 1, this part at most 280)
- Manifest note: Quor resonance miner at the Silent Vault (dialogue.prism-under-rain.vault; recurring alien cast: calls ore deposits poetry, identifies hidden resonance pockets). Masterplan and content/species.json: silicon crystalline people with shifting internal light; resonance is speech. Colour direction: the quor-violet ramp (#59458A, #8770C1, #BBA5E5, #F1D9FF) with pale cyan inner light. The falling rain-like streaks of light, the tuning fork and the mining harness are this batch's art choice for the owner to confirm.
- Generated: 2026-11-29T00:22:43.131546+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-29T00:21:51.371832+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.quor.prism-under-rain.resonant/1.png`, `art/pixellab/raw/portrait.quor.prism-under-rain.resonant/2.png`, `art/pixellab/raw/portrait.quor.prism-under-rain.resonant/3.png`, `art/pixellab/raw/portrait.quor.prism-under-rain.resonant/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.quor.prism-under-rain.resonant/1.png`
- Cleaned: `art/pixellab/clean/portrait.quor.prism-under-rain.resonant.png` → served as `public/assets/portraits/portrait.quor.prism-under-rain.resonant.png` by `npm run art:compile` (generated output, not committed); `content/portraits.json` maps the speaker "Prism-Under-Rain" to `portrait.quor.prism-under-rain` (expressions neutral, listening, resonant; face centre [60, 48])
- Recorded by: M5-ART-04 part 2 session, 2026-11-29

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `1852859c-bc4e-4eb2-a749-fef02bbdbee3`; sidecar note: "M5-ART-04 part 2: expression edit of art/pixellab/clean/portrait.quor.prism-under-rain.neutral.png (4 copies of the same base for candidate variety)".

- `method`: "edit_with_text"
- `edit_images`: 4 × `art/pixellab/clean/portrait.quor.prism-under-rain.neutral.png` (96×112)
- `image_size`: {"width": 96, "height": 112}
- `no_background`: true
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the face and the inner light: the inner light blazes bright and runs in vivid bands of white, lilac and cyan through every facet, the eye facets shine wide and bright, and small bright rings of resonance light ripple out from the crystal crown. Keep every other pixel the same.

- Response: usage 10.0 generations for the call; seed 2039167346; generation id `6f8b4960-bcbb-49a6-9adb-e6a89a1dc715`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0808 (as reported; billed in subscription generations); colours 18181 → 124 after PixelLab's quantization; account balance 6451.7 → 6441.7 around the call. The response carried the results twice (images and quantized_images, byte-identical); stored once.

Generations used for this asset: 10 (the call's `usage`).

## Selection

Candidate 1 of 4. All four run vivid cyan bands of light through the facets and brighten the eyes; 1 alone also draws thin rings of resonance light around the crown and small sparks at the side of the head, which ties it to the listening rings and to "resonance is speech". The rings sit above the head and could read as a halo: a point for the owner (3, the strongest bands without rings, is the alternative).

## Cleaning

- Colours: the chosen raw has 123 colours (this edit request set no palette limit). This expression changes colour by design (the inner light: vivid cyan bands and white-hot eye facets), which a remap onto the neutral's colours alone would erase (tried: the bands washed to pale lilac and the eyes merged into the face). So, as the manifest's part2 note says for Ink-in-a-Cup and as recorded here for Prism-Under-Rain's resonant light, which needed the same once seen: each raw colour within CIELAB distance 12 of a neutral colour takes that nearest neutral colour (99 raw colours); the other 24 raw colours (621 px, the new light tones and a few redrawn outline and strap pixels) are grouped by weighted k-means into the colours the budget leaves, each group taking the raw colour PixelLab drew nearest its centre (no invented colour), and each far colour the nearest of the neutral and new tones. To make room within 32 colours, the closest pairs of neutral colours in use were merged, the less used into the other (every such pixel still takes a neutral colour): `#090611` into `#06010E` (86 px); `#0E0202` into `#06010E` (199 px); `#6A4FA4` into `#7559B6` (96 px); `#7E55BB` into `#7559B6` (177 px); `#776FB6` into `#8B7FC9` (76 px); `#3F1F7B` into `#51318F` (32 px). The cleaned file has 32 colours: 26 of `portrait.quor.prism-under-rain.neutral` and 6 new tones from the raw, `#365298`, `#3C220D`, `#5CE7F7`, `#66A9E1`, `#AE9375`, `#FDFEFF`. A throwaway local script; no generator called. Checked side by side with the raw at 3× and 4×: the expression and its colour hold.
- Alpha and shape: unchanged (the transparent mask is identical to the raw; no pixel moved, no resampling).

## Review

- Looked at 1×, 3×, 4× and 6× on the game's navy, as 48 px face crops, and in a dialogue screenshot from a scratch build of the game (evidence in `docs/testing/evidence/m5-art-04/portraits/`): no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document (read again 2026-11-29) has none, and the PixelLab website is not reachable from this session (its host is outside the session's allowed network). That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
