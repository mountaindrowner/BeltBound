# Writing pass: hands-on combat words, 2026-12-09 (candidate)

Ticket M7-COMBAT-HANDSON, branch `m7-combat-handson`. Owner: "the game is too much auto fire ... main guns should be able to be fired, so I'm the one firing them, so I feel more active." The words are UI labels, one-line notes and refusal toasts: the Aim setting, the Workshop's per-gun lines, FIRE's reason on the target card, and the MISSILE button's count and refusals. No speaker, no PIP, no lore. They live in `FIRE_MODE_WORDS` (`src/application/aim-views.ts`) and `MISSILE_REFUSALS` (`src/domain/combat.ts`).

## Architecture

- **Purpose:** the pilot knows that the guns fire when they fire, that the turrets follow their shot, and why MISSILE is not launching. Layer A only.
- **Voice:** the game's UI voice (house-voice: plain, verb first on buttons, sentence case). No character, so no card.
- **Context checked:** Settings > Controls (the Aim row is now shown on phones too); the Workshop socket list; the target card's FIRE button on a touch screen (now held); the new MISSILE button (count, ring, key hint F on PC); the refusal toast when MISSILE is pressed and cannot launch. The numbers are checked against `src/domain/missile-racks.ts` (12 a rack, a reload of the rack's cadence, one rebuilt every 2 s, all refilled on docking) and `src/domain/aim.ts` (turrets follow for 4 s).
- **The single required fact per surface:** Settings, what each Aim value does; Workshop, what this gun does under Hands-on; FIRE, that it is held; MISSILE, what is left or what stops it.

## Lines

| Where | Line | Words |
|---|---|---|
| Aim values (was All automatic / Per gun) | All automatic / Hands-on | 2 |
| Note under Hands-on, PC | Hold a gun button to fire at the mouse. Turrets join in once you fire. | 14 |
| Note under Hands-on, touch | Hold FIRE to shoot your target. Turrets join in once you fire. | 12 |
| Note under All automatic (kept) | Select a target and press FIRE. Your guns aim themselves. | 10 |
| Workshop line, Auto | Joins in on your target once you fire. | 8 |
| Workshop line, Manual | Fires while you hold FIRE, or its button on PC. | 10 |
| Workshop line, when | Counts with Aim set to Hands-on. | 6 |
| Target card, PC, with turrets | Click to fire. Turrets join in once you do. | 9 |
| Target card, touch | Hold to fire | 3 |
| Target card, touch, with turrets | Hold to fire. Turrets join in once you do. | 9 |
| MISSILE, ready | 12 missiles left (1 missile left) | 3 |
| MISSILE refusals | Undock first / Finish the conversation first / No missile rack fitted / Guns locked: the crystal is cooling / Guns offline / Racks empty. Rearming / Select a hostile first / Reloading / Out of range: close in / No rack can bear: turn toward it | 1-6 each |

"Guns locked: the crystal is cooling" is the overheat wording players already see on the guns (kept for one rule, one phrase).

## Diagnosis

- Jokes: none, on purpose (controls and combat toasts at speed; T23 avoided).
- "Hands-on" against "All automatic" names who pulls the trigger. "Per gun" described the old split; with Hands-on the default on every device, the choice is now about the pilot, not the gun.
- "Turrets join in once you fire." states the new rule once per surface, in the same words everywhere (Settings, the Workshop's Auto line, the target card), so the player meets one phrase for one rule. The 4 s is left out: it is felt, and the FIRE button's teal square shows it.
- Refusals are 1-6 words (budget 1-8), each says what to do where there is something to do ("close in", "turn toward it", "Undock first").
- Em dashes: none (tested in `tests/integration/combat-handson.test.ts`). No flagged words, no "not X, but Y" (T04), no recap (T29).

## Draft for the owner, not wired: the raider lesson

The voiced lesson card `content/tutorial.json` (the first raider) says: "Raider! Tap it, then [[FIRE]]. Your guns fire on their own in range." Under Hands-on it is now wrong: FIRE is held, and nothing fires until you do. The card is voiced, and a changed line needs a re-render, so the text is not changed here. Proposed:

- Before: Raider! Tap it, then [[FIRE]]. Your guns fire on their own in range.
- After: Raider! Tap it, then hold [[FIRE]] to shoot.
- Fixes: a false instruction (hard failure: essential information wrong). 8 words, inside the 6-14 budget. On PC the same card reads well with the mouse (the target card says "Click to fire").

The lesson's completion was changed so it still finishes under Hands-on (a held FIRE's shot, or a missile, counts as firing).

## Pass checklist

- Load cards: skipped, no speaker.
- Scene packet and context verified: done (the surfaces above, read in code; numbers checked in the domain).
- Purpose and layer A: done.
- Jokes listed: done (none, on purpose).
- Diagnosis with codes: done.
- Surgical revision with kept lines: done (the All automatic note and the overheat phrase kept word for word).
- Automated release check: em dashes tested; no tokens or `[[` references on these surfaces.
- Ids and links untouched: done (no content JSON changed).
- Per-scene rubric: N/A (UI labels, not a scene).
- Fit in the real box: seen in headless Chromium at 844x390 and 1280x720, `docs/testing/evidence/m7-combat-handson/`.
- Owner review: not yet; the raider lesson line waits for the owner and a voice re-render.
