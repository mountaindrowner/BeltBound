# portrait.pelagi.ink-in-a-cup.polite

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.polite/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.pelagi.ink-in-a-cup.polite` (npc-portrait, 96×112, transparent background; speaker "Ink-in-a-Cup", expression `polite`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-04 part 2, manifest `art/pixellab/manifest-m5-art-04.json` section `part2` (written and committed before the first call of this part; owner approval 2026-11-28, batch cap 700 subscription generations, 504 left after part 1, this part at most 280)
- Manifest note: Pelagi diplomat of the Verdant Accord (Nursery, dialogue.ink-in-a-cup.nursery: 'mine is going a polite green, which means welcome, and a little bit of worry'; recurring alien cast: colour changes betray discomfort; can teach the player to read colour tags). Masterplan and content/species.json: aquatic cephalopod people in powered exosuits; colour patterns carry intent. Colour direction: resting skin in the pelagi-coral ramp (#C4557F, #EE8E94, #FFD0BC), the polite expression an even soft green, the alarmed one blanched pale with dark rippling bands. The water-filled dome (the 'cup') and the Accord's leaf badge are this batch's art choice for the owner to confirm. Kept clearly an octopus-like animal in a tank on an exosuit, not a humanoid with a tentacled face.
- Generated: 2026-11-29T00:19:04.387887+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-29T00:18:20.740024+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.polite/1.png`, `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.polite/2.png`, `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.polite/3.png`, `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.polite/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.polite/1.png`
- Cleaned: `art/pixellab/clean/portrait.pelagi.ink-in-a-cup.polite.png` → served as `public/assets/portraits/portrait.pelagi.ink-in-a-cup.polite.png` by `npm run art:compile` (generated output, not committed); `content/portraits.json` maps the speaker "Ink-in-a-Cup" to `portrait.pelagi.ink-in-a-cup` (expressions neutral, polite, alarmed; face centre [48, 44])
- Recorded by: M5-ART-04 part 2 session, 2026-11-29

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `c84e3942-3143-47b9-9231-bbf6b13788b7`; sidecar note: "M5-ART-04 part 2: expression edit of art/pixellab/clean/portrait.pelagi.ink-in-a-cup.neutral.png (4 copies of the same base for candidate variety)".

- `method`: "edit_with_text"
- `edit_images`: 4 × `art/pixellab/clean/portrait.pelagi.ink-in-a-cup.neutral.png` (96×112)
- `image_size`: {"width": 96, "height": 112}
- `no_background`: true
- `description` (the prompt) (the sidecar keeps the first 60 characters, "Same character, same pose, same outfit, same colors and pixe...<456 chars>"; the full text sent is the manifest's, quoted here):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the skin colour and the face: the cephalopod's whole skin flushes an even soft polite green, a gentle sea-green with pale mint highlights instead of coral rose, its eyes soften and half close in a courteous welcome and its head dips a little in a small polite bow; keep the exosuit, the glass dome, the water and the pose the same. Keep every other pixel the same.

- Response: usage 10.0 generations for the call; seed 1757831508; generation id `eb500260-7ba7-40e4-b437-82f4f6490d57`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0808 (as reported; billed in subscription generations); colours 15910 → 80 after PixelLab's quantization; account balance 6481.7 → 6471.7 around the call. The response carried the results twice (images and quantized_images, byte-identical); stored once.

Generations used for this asset: 10 (the call's `usage`).

## Selection

Candidate 1 of 4. All four turn the skin an even polite green and half close the eye; 1 keeps the eye a little more open and warmer than 2-4, so it reads as courteous rather than sleepy. The small bow the edit asked for is barely visible in any of them; the colour carries the expression, as the dialogue ("mine is going a polite green") describes.

## Cleaning

- Colours: the chosen raw has 80 colours (this edit request set no palette limit). This expression changes colour by design (the skin: polite green), which a remap onto the neutral's colours alone would erase (tried: the even green broke into dark olive patches and aqua speckles). So, as the manifest's part2 note says for Ink-in-a-Cup: each raw colour within CIELAB distance 12 of a neutral colour takes that nearest neutral colour (54 raw colours); the other 26 raw colours (2352 px, the new skin tones and a few redrawn outline and strap pixels) are grouped by weighted k-means into the colours the budget leaves, each group taking the raw colour PixelLab drew nearest its centre (no invented colour), and each far colour the nearest of the neutral and new tones. The cleaned file has 32 colours: 26 of `portrait.pelagi.ink-in-a-cup.neutral` and 6 new tones from the raw, `#14182B`, `#224C3D`, `#558769`, `#81BA90`, `#856536`, `#AAE3B9`. A throwaway local script; no generator called. Checked side by side with the raw at 3× and 4×: the expression and its colour hold.
- Alpha and shape: unchanged (the transparent mask is identical to the raw; no pixel moved, no resampling).

## Review

- Looked at 1×, 3×, 4× and 6× on the game's navy, as 48 px face crops, and in a dialogue screenshot from a scratch build of the game (evidence in `docs/testing/evidence/m5-art-04/portraits/`): no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document (read again 2026-11-29) has none, and the PixelLab website is not reachable from this session (its host is outside the session's allowed network). That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
