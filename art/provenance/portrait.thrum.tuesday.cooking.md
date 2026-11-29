# portrait.thrum.tuesday.cooking

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.thrum.tuesday.cooking/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.thrum.tuesday.cooking` (npc-portrait, 96×112, transparent background; speaker "Tuesday", expression `cooking`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-04 part 2, manifest `art/pixellab/manifest-m5-art-04.json` section `part2` (written and committed before the first call of this part; owner approval 2026-11-28, batch cap 700 subscription generations, 504 left after part 1, this part at most 280)
- Manifest note: The Thrum Called Tuesday (Nursery, dialogue.tuesday.garden; recurring alien cast: one member wants to be a chef, another a detective). Masterplan and content/species.json: Thrum are fungi-like colonial bodies with glowing filaments; identity can be collective or individual. Two 'faces' of one colony, the cook on the left and the detective on the right. Colour direction: muted mushroom mauve and cream body, thrum-glow gold filaments (#D9A21E, #FFE66B, #FFFBD0). The chef's toque and the detective's brimmed hat and lens are this batch's art choice for the owner to confirm.
- Generated: 2026-11-29T00:17:15.312373+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-29T00:16:31.63975+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.thrum.tuesday.cooking/1.png`, `art/pixellab/raw/portrait.thrum.tuesday.cooking/2.png`, `art/pixellab/raw/portrait.thrum.tuesday.cooking/3.png`, `art/pixellab/raw/portrait.thrum.tuesday.cooking/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.thrum.tuesday.cooking/3.png`
- Cleaned: `art/pixellab/clean/portrait.thrum.tuesday.cooking.png` → served as `public/assets/portraits/portrait.thrum.tuesday.cooking.png` by `npm run art:compile` (generated output, not committed); `content/portraits.json` maps the speaker "Tuesday" to `portrait.thrum.tuesday` (expressions neutral, cooking, sleuthing; face centre [54, 54])
- Recorded by: M5-ART-04 part 2 session, 2026-11-29

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `35563235-a123-4ca7-b89d-76fd520ac292`; sidecar note: "M5-ART-04 part 2: expression edit of art/pixellab/clean/portrait.thrum.tuesday.neutral.png (4 copies of the same base for candidate variety)".

- `method`: "edit_with_text"
- `edit_images`: 4 × `art/pixellab/clean/portrait.thrum.tuesday.neutral.png` (96×112)
- `image_size`: {"width": 96, "height": 112}
- `no_background`: true
- `description` (the prompt) (the sidecar keeps the first 60 characters, "Same character, same pose, same outfit, same colors and pixe...<432 chars>"; the full text sent is the manifest's, quoted here):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the left cook face and its spoon: the cook face beams with delight, eye-spots curved up happily and mouth open in a big pleased smile, tasting from the wooden spoon raised to its mouth with a small curl of white steam, its golden filaments glowing a little brighter; the right detective face stays as it is. Keep every other pixel the same.

- Response: usage 10.0 generations for the call; seed 1795280258; generation id `08892fc6-8962-4b62-9e50-95936d4dab1a`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0804 (as reported; billed in subscription generations); colours 13115 → 68 after PixelLab's quantization; account balance 6501.7 → 6491.7 around the call. The response carried the results twice (images and quantized_images, byte-identical); stored once.

Generations used for this asset: 10 (the call's `usage`).

## Selection

Candidate 3 of 4. All four close the cook's eyes into happy arcs with a wide open smile; 3 has the clearest curl of steam rising from the spoon and the spoon lifted nearest the mouth. The detective face is unchanged in all four, as asked. 1, 2 and 4 are close to it.

## Cleaning

- Colours: the chosen raw has 68 colours (this edit request set no palette limit). The cleaned file has 31, every one taken from the cleaned neutral portrait `portrait.thrum.tuesday.neutral`, so the expression shares its palette exactly.
- Method: a per-colour remap (each raw colour replaced by its nearest neutral-palette colour in CIELAB; a throwaway local script, no generator called). Checked side by side with the raw at 3×: no visible change in the expression.
- Alpha and shape: unchanged (the transparent mask is identical to the raw; no pixel moved, no resampling).

## Review

- Looked at 1×, 3×, 4× and 6× on the game's navy, as 48 px face crops, and in a dialogue screenshot from a scratch build of the game (evidence in `docs/testing/evidence/m5-art-04/portraits/`): no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document (read again 2026-11-29) has none, and the PixelLab website is not reachable from this session (its host is outside the session's allowed network). That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
