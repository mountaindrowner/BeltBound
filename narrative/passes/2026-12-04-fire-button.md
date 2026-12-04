# Writing pass: the FIRE button name, 2026-12-04 (candidate)

Ticket M6-COMBAT-03b, branch `m6-combat-03b`. The owner's answer to "should ATTACK open fire, or should guns fire on their own once a target is picked?": "Clicking on the target and then a big red glowing Fire Button". The button's name changes from ATTACK to FIRE. Edits are kept to the button name only (the lead's brief); no other wording changed. Plain UI and one PIP lesson card; nothing here is voiced (lesson cards are not voiced yet; the voiced PIP console is P4, M6-DIALOGUE-02). **Candidate, pending owner review.**

## Architecture

- **The button.** Purpose: one word that says what the tap does. FIRE is the owner's word. While the guns fire it keeps FIRING (tap again to cease; M6-COMBAT-01), NO ARC and OFFLINE as before.
- **The arrival toast.** Purpose: a raider is coming; the two choices (fight or run). Layer A: the button's name and the refuge.
- **PIP's raider lesson (`lesson.raider`).** Purpose: select, then the button. Layer A: the button's name.
- **House voice.** The list of on-screen names in `narrative/style/house-voice.md` now says FIRE.

## Lines

| Where | Before | After | Words | Checked against |
|---|---|---|---|---|
| Big button word (`WORDS.attack`, `src/application/hud-views.ts`) | ATTACK | FIRE | 1 | the button the toast and lesson name |
| Button label, accessible name, info-panel line (`src/application/selectors.ts`) | ATTACK: In range | FIRE: In range | 1 + reason | `data-label`, `aria-label`, "FIRE: …" in the target info panel |
| Toast (`src/application/event-news.ts`) | {name} closing in! Tap ATTACK, or run for {refuge}. | {name} closing in! Tap FIRE, or run for {refuge}. | 9-11 | `RaiderSpotted` for a raider that is not checking papers and not a boss |
| Lesson text (`content/tutorial.json` `lesson.raider`) | Raider! Tap it, then [[ATTACK]]. Your guns fire on their own in range. | Raider! Tap it, then [[FIRE]]. Your guns fire on their own in range. | 13 | `done: fired` (learned when `combat.firing` is on); guns fire only inside range and arc (M6-COMBAT-01) |
| House voice on-screen names | … TALK, ATTACK, TOW … | … TALK, FIRE, TOW … | | `WORDS` |

## Jokes

None in these lines before or after (kept: none; added: none; cut: none).

## Diagnosis

- Em dashes: none. `[[FIRE]]` closed. The lesson is 13 words (tutorial text budget 6-14).
- The lesson now says "FIRE" and then "fire" in the next sentence. Read back, the second sentence still does its job (after you press FIRE, the guns pick their own moments: in range and in arc), and the repetition ties the two together, so it is kept. If the owner hears it as a stutter, an alternative for the second sentence: "Your guns shoot whenever it is in range." Not applied: the brief was the button name only.
- "Hold your fire." (a patrol checking papers) is unchanged; lower-case "fire" there is not the button.

## Pass checklist

- Load cards: done (PIP's card; no new speaker).
- Scene packet and context verified: done (`WORDS`, `selectTarget`, `RaiderSpotted` toast, the lesson's `done` rule).
- Purpose and layer A: done (above).
- Jokes listed: done (none).
- Diagnosis with codes: done (no codes triggered).
- Surgical revision with kept lines: done (only the button name changed).
- Automated release check: `tests/unit/fire-button.test.ts` (lesson has `[[FIRE]]`, no ATTACK), the narrative lint in the existing tests, `npm run check`.
- Ids and links untouched: done (`lesson.raider`, `target: attack`, `done: fired`; the action kind stays `attack` in code).
- Rubric: N/A (single words and one 13-word instruction).
- Fit in the real box: done (captured at 844x390, 1280x720, 1600x900: `docs/testing/evidence/m6-combat-03b/`).
- Owner review: pending.
