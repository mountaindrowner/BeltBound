# Writing pass: STRAFE and accuracy words, 2026-12-05 (candidate)

Ticket M6-COMBAT-04 (build), branch `m6-combat-04-build`. The owner's answers (2026-12-05) asked for a strafe or side boost on some ships and an accuracy percentage on every gun. This pass covers the plain UI words those need: the button, its reason and refusal lines, the gun stat lines and the hangar summary. No dialogue, no PIP line, no lesson card and nothing voiced. A miss has no words: the owner said misses show as shots passing by, so there is no MISS pop-up. **Candidate, pending owner review.**

## Architecture

- **The STRAFE button** (`strafeButton`, `src/application/selectors.ts`). Purpose: one word for a sideways kick. Layer A: what the tap does and when it can be used again. It shows only on a hull with side thrusters, in a fight (a hostile is selected, or one attacking you is within 700 units). The word the owner used was "strafe button"; STRAFE is that word.
- **The reason line** (title and accessible name). Purpose: what it does and how often. Layer B.
- **Refusals** (`strafeBlocker`, `src/domain/systems.ts`, shown as the button's reason and as a toast when the Shift key is refused). Purpose: why not now. Layer A.
- **Gun stats** (module card and the ship page's advanced rows). Purpose: the accuracy the owner asked to see ("an accuracy percentage") and why a slow gun misses more. Layer B.
- **Hangar summary.** Purpose: which hulls have side thrusters, so the trait can be chosen when buying a ship. Layer B.

## Lines

| Where | Line | Words | Checked against |
|---|---|---|---|
| Button word | Strafe (shown in caps by the HUD style) | 1 | the owner's word |
| Button while recharging | Strafe 2s | 2 | `readyTick` and `SIM_HZ`, rounded up |
| Reason, ready | A sideways kick out of the line of fire, every 2.5 s | 11 | `content/hulls.json` `strafe.cooldownSeconds` (2.5, or 3 on the Manta) |
| Refusal: no trait | No side thrusters on this hull | 6 | the Strafe command (never seen on the button, which is hidden then; reachable only by a forged command) |
| Refusal: docked | Undock first | 2 | the existing docked-refusal wording |
| Refusal: edge recall | The autopilot has the helm | 5 | `edgeRecall` |
| Refusal: engines out | Engines knocked out | 3 | the outage row's wording (M6-COMBAT-03) |
| Refusal: cooldown | Recharging 2s | 2 | the same countdown as the button |
| Module card | accuracy 80% | 2 | `accuracyPermille` in `content/modules.json`; not on missile racks (they home) |
| Module card, slow gun | slow to track small, quick ships | 6 | `trackingPermille` < 1000 (railgun, lance) |
| Advanced row "Accuracy" | Autocannon 80%, Pulse laser 88%; less on small, quick ships crossing your fire | per fit | the evasion rule in `src/domain/accuracy.ts` (size, crossing speed, range, tracking) |
| Advanced row "Tracking" | Every gun keeps up with small, quick ships / Railgun: slow to track, misses small, quick ships more | 7 / per fit | replaces the old tracking line, which spoke of a hit rate |
| Hangar summary | … · Side thrusters (STRAFE) | 3 | `hullSummary`; ties the trait to the button's word |

## Jokes

None in these lines before or after (kept: none; added: none; cut: none). They are controls and numbers; a joke here would be in the way.

## Diagnosis

- Em dashes: none. No `[[ ]]` references in these strings (they are UI labels and tooltips, not PIP's lesson text).
- "A sideways kick out of the line of fire" says what it is for in the player's terms; "kick" matches what the ship does (a short push, then the old flight). Kept.
- "small, quick ships" appears three times across the module card and two rows. It is the same idea, said the same way on purpose, so a player learns one phrase for evasion. Not a T05 or T06 reflex.
- No STRAFE lesson card from PIP. Owner question: whether PIP should teach it the first time a strafe hull meets a raider (would be a new lesson card, unvoiced like the others).

## Pass checklist

- Load cards: done (no speaker; plain UI).
- Scene packet and context verified: done (`strafeBlocker`, `strafeButton`, `hullSummary`, the module card and advanced rows, the hull data).
- Purpose and layer A: done (above).
- Jokes listed: done (none).
- Diagnosis with codes: done (no codes triggered).
- Surgical revision with kept lines: done (the old tracking line was replaced because it described the removed hit-rate rule).
- Automated release check: `tests/integration/strafe.test.ts` (button labels, reason and hangar summary), `tests/unit/accuracy.test.ts`, `npm run check`.
- Ids and links untouched: done (no content text ids changed).
- Rubric: N/A (UI labels, not a scene).
- Fit in the real box: done for the button (phone and PC stills `docs/testing/evidence/m6-combat-04/after/*-strafe-button-*.png`); the tooltip rows were not captured.
- Owner review: not yet.
