# portrait.pelagi.ink-in-a-cup.alarmed

Provenance record for a PixelLab-assisted candidate (masterplan §09.1, §09.2 portrait template). Generated from the request sidecars in `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.alarmed/`; nothing here is invented beyond what the sidecars and the batch manifest say, and anything not recorded is marked so.

- Asset: `portrait.pelagi.ink-in-a-cup.alarmed` (npc-portrait, 96×112, transparent background; speaker "Ink-in-a-Cup", expression `alarmed`)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/edit-images-v2`)
- Batch: M5-ART-04 part 2, manifest `art/pixellab/manifest-m5-art-04.json` section `part2` (written and committed before the first call of this part; owner approval 2026-11-28, batch cap 700 subscription generations, 504 left after part 1, this part at most 280)
- Manifest note: Pelagi diplomat of the Verdant Accord (Nursery, dialogue.ink-in-a-cup.nursery: 'mine is going a polite green, which means welcome, and a little bit of worry'; recurring alien cast: colour changes betray discomfort; can teach the player to read colour tags). Masterplan and content/species.json: aquatic cephalopod people in powered exosuits; colour patterns carry intent. Colour direction: resting skin in the pelagi-coral ramp (#C4557F, #EE8E94, #FFD0BC), the polite expression an even soft green, the alarmed one blanched pale with dark rippling bands. The water-filled dome (the 'cup') and the Accord's leaf badge are this batch's art choice for the owner to confirm. Kept clearly an octopus-like animal in a tank on an exosuit, not a humanoid with a tentacled face.
- Generated: 2026-11-29T00:20:54.309942+00:00 (sidecar `date`); PixelLab reports generation started 2026-11-29T00:19:54.019093+00:00
- Raw results (unmodified): `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.alarmed/1.png`, `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.alarmed/2.png`, `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.alarmed/3.png`, `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.alarmed/4.png`, each with its request sidecar `<n>.json`
- Chosen: `art/pixellab/raw/portrait.pelagi.ink-in-a-cup.alarmed/4.png`
- Cleaned: `art/pixellab/clean/portrait.pelagi.ink-in-a-cup.alarmed.png` → served as `public/assets/portraits/portrait.pelagi.ink-in-a-cup.alarmed.png` by `npm run art:compile` (generated output, not committed); `content/portraits.json` maps the speaker "Ink-in-a-Cup" to `portrait.pelagi.ink-in-a-cup` (expressions neutral, polite, alarmed; face centre [48, 44])
- Recorded by: M5-ART-04 part 2 session, 2026-11-29

## Request (from the sidecars)

Call (1.png, 2.png, 3.png, 4.png): `POST https://api.pixellab.ai/v2/edit-images-v2`, background job `5d6e338c-1b89-4d99-9343-d952299e681f`; sidecar note: "M5-ART-04 part 2: expression edit of art/pixellab/clean/portrait.pelagi.ink-in-a-cup.neutral.png (4 copies of the same base for candidate variety)".

- `method`: "edit_with_text"
- `edit_images`: 4 × `art/pixellab/clean/portrait.pelagi.ink-in-a-cup.neutral.png` (96×112)
- `image_size`: {"width": 96, "height": 112}
- `no_background`: true
- `description` (the prompt) (the sidecar keeps the first 60 characters, "Same character, same pose, same outfit, same colors and pixe...<416 chars>"; the full text sent is the manifest's, quoted here):

  > Same character, same pose, same outfit, same colors and pixel style, same crop; change only the skin colour and the face: the cephalopod's skin blanches pale ivory and flickers with dark plum rippling bands and spots, its eyes go wide with small narrowed pupils and its tentacles curl up tight, a few more bubbles in the water; keep the exosuit, the glass dome and the pose the same. Keep every other pixel the same.

- Response: usage 10.0 generations for the call; seed 1780018559; generation id `f2f1b8c9-6bab-4c15-896a-0c2a746aa7df`; billing_usage `{"usd":0.0,"type":"generations","generations":10}`; usage_cost_usd 0.0807 (as reported; billed in subscription generations); colours 17670 → 89 after PixelLab's quantization; account balance 6471.7 → 6461.7 around the call. The response carried the results twice (images and quantized_images, byte-identical); stored once.

Generations used for this asset: 10 (the call's `usage`).

## Selection

Candidate 4 of 4. All four blanch the skin ivory with dark plum rippling bands and curl the tentacles tight; 4 has the widest eye with the smallest pupil, the clearest alarm. 1-3 keep a calmer slit pupil.

## Cleaning

- Colours: the chosen raw has 89 colours (this edit request set no palette limit). This expression changes colour by design (the skin: blanched with dark bands), which a remap onto the neutral's colours alone would erase (tried: the plum bands turned rust-brown). So, as the manifest's part2 note says for Ink-in-a-Cup: each raw colour within CIELAB distance 12 of a neutral colour takes that nearest neutral colour (71 raw colours); the other 18 raw colours (835 px, the new skin tones and a few redrawn outline and strap pixels) are grouped by weighted k-means into the colours the budget leaves, each group taking the raw colour PixelLab drew nearest its centre (no invented colour), and each far colour the nearest of the neutral and new tones. The cleaned file has 32 colours: 25 of `portrait.pelagi.ink-in-a-cup.neutral` and 7 new tones from the raw, `#18132A`, `#414F6F`, `#543046`, `#6A4556`, `#87654C`, `#8F737C`, `#EDDB79`. A throwaway local script; no generator called. Checked side by side with the raw at 3× and 4×: the expression and its colour hold.
- Alpha and shape: unchanged (the transparent mask is identical to the raw; no pixel moved, no resampling).

## Review

- Looked at 1×, 3×, 4× and 6× on the game's navy, as 48 px face crops, and in a dialogue screenshot from a scratch build of the game (evidence in `docs/testing/evidence/m5-art-04/portraits/`): no text, logo or recognizable franchise character noticed. Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the sidecars and manifest record no PixelLab terms snapshot or licence; the OpenAPI document (read again 2026-11-29) has none, and the PixelLab website is not reachable from this session (its host is outside the session's allowed network). That record is still owed (masterplan §09.1: "terms snapshot or link"). Do not assume exclusive rights.
