# portrait.quor.prism-under-rain.listening

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.quor.prism-under-rain.listening/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.quor.prism-under-rain.listening` (npc-portrait, 96×112, transparent background; speaker "Prism-Under-Rain", expression `listening`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-04 part 2, manifest `art/pixellab/manifest-m5-art-04.json` section `part2` (written and committed before the first call of this part; owner approval 2026-11-28, batch cap 700 subscription generations, 504 left after part 1, this part at most 280)
- Manifest note: Quor resonance miner at the Silent Vault (dialogue.prism-under-rain.vault; recurring alien cast: calls ore deposits poetry, identifies hidden resonance pockets). Masterplan and content/species.json: silicon crystalline people with shifting internal light; resonance is speech. Colour direction: the quor-violet ramp (#59458A, #8770C1, #BBA5E5, #F1D9FF) with pale cyan inner light. The falling rain-like streaks of light, the tuning fork and the mining harness are this batch's art choice for the owner to confirm.
- Generated: 2026-11-29T00:21:44.613568+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-29T00:21:01.136204+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.quor.prism-under-rain.listening/1.png`, `art/pixellab/raw/portrait.quor.prism-under-rain.listening/2.png`, `art/pixellab/raw/portrait.quor.prism-under-rain.listening/3.png`, `art/pixellab/raw/portrait.quor.prism-under-rain.listening/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.quor.prism-under-rain.listening/2.png`
- Cleaned: `art/pixellab/clean/portrait.quor.prism-under-rain.listening.png` → served as `public/assets/portraits/portrait.quor.prism-under-rain.listening.png` by `npm run art:compile` (generated output, not committed); `content/portraits.json` maps the speaker "Prism-Under-Rain" to `portrait.quor.prism-under-rain` (expressions neutral, listening, resonant; face centre [60, 48])
- Recorded by: M5-ART-04 part 2 session, 2026-11-29

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `55d0a25d-47bc-4b5d-b457-3db21d2ae011`; sidecar note: "M5-ART-04 part 2: expression edit of art/pixellab/clean/portrait.quor.prism-under-rain.neutral.png (4 copies of the same base for candidate variety)".

- `method`: "edit_with_text"
- `edit_images`: 4 × `art/pixellab/clean/portrait.quor.prism-under-rain.neutral.png` (96×112)
- `image_size`: {"width": 96, "height": 112}
- `no_background`: true
- `description` (the prompt):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the face and the inner light: the head tilts slightly as if listening closely to a distant sound, the eye facets dim to a soft half-closed glow, and the inner light gathers into slow calm rings of pale light near the side of the head. Keep every other pixel the same.

- Response: usage 10.0 generations for the call; seed 1491493677; generation id `7978d714-bede-4e7b-b110-e1e140b4175d`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0804 (as reported; billed in subscription generations); colours 13967 → 94 after PixelLab's quantization; account balance 6461.7 → 6451.7 around the call. The response carried the results twice (images and quantized_images, byte-identical); stored once.

Generations used for this asset: 10 (the call's `usage`).

## Selection

Candidate 2 of 4. All four dim the eye facets to a half-closed glow and draw slow concentric rings of pale light at the side of the head; 2 has the clearest rings. The head tilt the edit asked for is not visible in any of them.

## Cleaning

- Colours: the chosen raw has 93 colours (this edit request set no palette limit). The cleaned file has 32, every one taken from the cleaned neutral portrait `portrait.quor.prism-under-rain.neutral`, so the expression shares its palette exactly.
- Method: a per-colour remap (each raw colour replaced by its nearest neutral-palette colour in CIELAB; a throwaway local script, no generator called). Checked side by side with the raw at 3×: no visible change in the expression.
- Alpha and shape: unchanged (the transparent mask is identical to the raw; no pixel moved, no resampling).

## Review

- Looked at 1×, 3×, 4× and 6× on the game's navy, as 48 px face crops, and in a dialogue screenshot from a scratch build of the game (evidence in `docs/testing/evidence/m5-art-04/portraits/`): no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document (read again 2026-11-29) has none, and the PixelLab website is not reachable from this session (its host is outside the session's allowed network). That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
