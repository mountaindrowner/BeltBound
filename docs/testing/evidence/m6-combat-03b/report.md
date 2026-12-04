# M6-COMBAT-03b — the FIRE button: evidence

Owner, 2026-12-04, asked "should ATTACK open fire, or should guns fire on their own once a target is picked?": "Clicking on the target and then a big red glowing Fire Button". Branch `m6-combat-03b`. No save schema change; no domain rule changed. **Candidate: the look and the word wait for the owner.** Written by the lead from the agent's hand-off (the agent's write was refused).

## What changed

- **The word.** ATTACK is FIRE on the big button (`WORDS.attack`), its label, `data-label` and accessible name, the info panel line ("FIRE: In range"), the raider toast ("Tap FIRE, or run for …"), PIP's raider lesson (`[[FIRE]]`) and the house-voice list of on-screen names. While firing: FIRING (tap again to cease), NO ARC and OFFLINE as before. The action kind stays `attack` in code and content. Doc comments, tests and the QA tools (`capture.ts` `actionText() === 'FIRE'`, `data-label` checks) follow. `toastIcon` maps a capital FIRE to the fight icon (case-sensitive, so "Hold your fire" is not a fight). Narrative pass: `narrative/passes/2026-12-04-fire-button.md`.
- **The look** (`fireLook` in `src/application/combat-clarity.ts`, set as `data-look` on the big button by `src/ui/hud.ts`, drawn in `src/ui/flight-hud.css`):
  - `glow`: FIRE offered at a hostile. 1.25x the context button (130x90 px on a phone; `--hk` scales it on PC: 150x104 at 1280x720, 169x117 at 1600x900), hazard red 2 fill, hazard red 4 words with a red 0 pixel shadow, a red 1 inner ring, and a red 3 glow that swells and settles in three held frames, 1 s each way (one pulse every 2 s). Steady with Reduce motion or Screen effects off.
  - `lit`: firing. Red 3 fill, navy words, a red 4 dashed ring (the cue that needs no colour), a stronger steady glow.
  - `blocked`: out of arc, out of range while firing, guns knocked out or locked by heat (now also before FIRE is pressed: `fireView` checks those first), no gun fitted. Same size, dark fill, ochre dashed border (steel when disabled), dimmed icon, no glow.
  - `plain`: FIRE at a calm creature or a patrol checking papers (`TargetView.hostile` false): the old red-outlined button at normal size, no glow.
- **Tokens.** The palette's hazard-red ramp is `--red-0..4` in `src/ui/hud.css` (`--red-3` was already there); no new colours; a test checks them against `art/style/palette.json`.
- **QA tool.** `tools/qa/combat-clarity-capture.ts`: `QA_TICKET` (evidence folder), `QA_VIEWS` (adds a 1280x720 laptop window), `QA_AUDIO=0`; `fire-*` scenarios; a glow strip cropped round the button; a probe logging the button's word, look, size, colours, animation and any overlap of the button plus 12 px of glow with the other visible HUD parts and the coach card.

## Checks

| Check | Result |
|---|---|
| `npm run check` (agent's branch) | exit 0: 83 test files, 1,114 tests (was 82 and 1,106) |
| `npm run build` (agent's branch) | exit 0 (the usual chunk-size warning) |
| `tests/unit/fire-button.test.ts` | 8 tests: word, glow, lit, every blocked state, calm creature, patrol, toast icon, lesson text, tokens equal the palette, size, stepped pulse only with motion and screen effects on |
| Capture run | `QA_TICKET=m6-combat-03b QA_LABEL=after QA_VIEWS=phone,pc,laptop QA_AUDIO=0 QA_ONLY=fire-ready,fire-glow,fire-far,fire-firing,fire-jackal,fire-no-arc,fire-offline,fire-board,fire-calm,fire-reduce-motion node tools/qa/combat-clarity-capture.ts` after `npm run build`: no console errors; 34 stills, overlap "none" in every one (`after/log.txt`) |
| `npm run qa:capture` | **not run** (needs owner approval); its FIRE checks are updated but unrun |

The lead's checks after merging this with M6-COMBAT-03c are in STATUS.

## Screenshots (`after/`)

Phone 844x390 (touch, 2x), laptop 1280x720, PC 1600x900.

- Selected raider, glowing FIRE: `phone-fire-ready-1.png` (with PIP's raider lesson pointing at it), `*-fire-glow-1.png`; out of range `*-fire-far-1.png`; beside BOARD `*-fire-board-1.png`.
- The pulse: `*-fire-glow-glow.png` (12 frames, 200 ms apart); with the lesson's pointer `*-fire-ready-glow.png`; Reduce motion, steady: `phone-fire-reduce-motion-glow.png`, `phone-fire-reduce-motion-1.png`.
- FIRING, lit: `*-fire-firing-1.png`; the Jackal with "2/3" guns bearing `*-fire-jackal-1.png`.
- Blocked: NO ARC `*-fire-no-arc-1.png` (and `*-fire-firing-2.png`); guns knocked out before pressing, with the outage row `*-fire-offline-1.png`.
- Calm creature: `*-fire-calm-1.png` (SCAN first while new to the catalogue; FIRE the plain icon button beside it).

Fixed from the stills: the first glow (6 px) was too faint at phone size (now 12 px steady, 6–18 px pulsing; the word 1.25em); the glow strip's crop ran past the screen edge.

## Not verified

- On a real phone, or by a person watching the pulse in motion. Screen effects off was not captured (same CSS guard as Reduce motion; tested).
- While PIP's raider lesson points at the button, the coach's pointer ring hides part of the glow (`phone-fire-ready-1.png`); left as is.
- A catalogued calm creature (plain FIRE as the big button) was not captured; unit test only.
- Words: FIRE on the button while the guns are knocked out before you press it (OFFLINE shows only once pressed); the lesson's "FIRE … fire".
