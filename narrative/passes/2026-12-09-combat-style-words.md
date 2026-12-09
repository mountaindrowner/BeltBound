# Writing pass: combat style words, 2026-12-09 (candidate)

Ticket M7-COMBAT-STYLES, branch `m7-combat-styles`. Owner: "give me some different variants of what active combat would look like ... and then let's try different variants in this one." The words are UI labels, one-line notes, refusal toasts and the combat tester's readout. No speaker, no PIP, no lore. They live in `COMBAT_STYLE_WORDS` and `STYLE_WORDS` (`src/application/combat-styles.ts`), `CHARGE_REFUSALS` (`src/domain/volley.ts`) and `VOLLEY_WORDS` with two readout lines (`src/application/tester-views.ts`).

## Architecture

- **Purpose:** the owner (and later a player) picks a style and knows in one line what a press does in it. Layer A only.
- **Voice:** the game's UI voice (house-voice: plain, verb first, sentence case; button words in capitals as FIRE is). No character, so no card.
- **Context checked:** the tester setup (its Aim row was replaced by the picker; one note line under it, touch or mouse wording by device); Settings > Controls under the Aim row (the same picker, greyed with a note under All automatic); the FIRE button's reason (shown as its label for screen readers and in the target card); the toast row; the tester's readout bar (lines like "You hit Red Wake skirmisher: 10 Arcshell").
- **Checked against the code:** the band is 0.9 to 1.3 s (`CHARGE`); a tap is up to 0.2 s; F fires 0.2 s after a push ends and a nudge under a third of the stick does not count as steering (`STEER_PUSH`); B's drag starts past 14 px and cancels back inside 9 px.

## Lines

| Where | Line | Words |
|---|---|---|
| Picker row (tester and Settings) | Combat style | 2 |
| Picker values | A. Hold to fire / B. Aim stick / F. Let go to shoot / E. Charge and release | 3-4 |
| A, touch note | Hold FIRE and your guns shoot your target. | 8 |
| A, mouse note | Hold a gun button to fire at the mouse. | 9 |
| B, touch note | Tap FIRE for a quick burst. Drag it to aim your guns. | 11 |
| B, mouse note | The mouse aims, as in Hold to fire. | 8 |
| F, touch note | Ease off the stick and your guns fire. Push it to dodge. | 12 |
| F, mouse note | Your guns fire while no steering key is held. | 9 |
| E, touch note | Hold FIRE to charge. Let go in the bright band for a full volley. | 13 |
| E, mouse note | Hold a gun button to charge. Let go in the bright band. | 12 |
| Settings note under All automatic | Styles apply with Aim set to Hands-on. | 7 |
| F, FIRE while the guns may fire (label and reason) | HOLD: Guns fire when you let go of the stick. Tap to hold them. | 1 + 12 |
| F, FIRE while holding | FIRE: Guns are holding. Tap to let them fire. | 1 + 8 |
| B, FIRE reason | Tap for a burst. Drag to aim. | 7 |
| E, FIRE reason | Hold to charge. Let go in the bright band. | 9 |
| E refusals (toasts) | Undock first / Finish the conversation first / Guns locked: the crystal is cooling / Guns offline / No guns of yours on that side / Reloading | 2-6 |
| Tester readout | Full volley / Early volley / Light shot / Light shot: no gun could bear / Held too long: guns locked | 2-7 |

## Diagnosis

- Jokes: none, on purpose (controls and a tool screen; T23 avoided).
- The letters stay on the values (A, B, F, E) so the owner can match each to its section of the paper; they read oddly to a player (F before E). To drop once a style wins.
- F's first draft, "Let go of the stick and your guns fire. Steer to dodge.", became wrong when the balance run made a light nudge keep the guns firing. "Ease off" covers both letting go and a nudge; "Push it to dodge" says what holds them.
- "Bright band" names what the eye sees (the pale stretch of the ring and of the heat bar) rather than a rule ("timing window").
- The refusals reuse MISSILE's words where the rule is the same (dock, conversation, lockout, guns offline), so the same wall reads the same.
- Em dashes: none. No flagged words, no "not X, but Y" (T04), no recap (T29).

## Surgical revision

- Kept word for word from the first draft: every line but F's touch note.

## Pass checklist

- Load cards: skipped, no speaker.
- Scene packet and context verified: done (surfaces above, in code and in headless Chromium).
- Purpose and layer A: done.
- Jokes listed: done (none, on purpose).
- Diagnosis with codes: done.
- Surgical revision with kept lines: done.
- Automated release check: no em dashes (checked by `tests/unit/combat-styles.test.ts` for the picker words); no tokens or `[[` references on these surfaces.
- Ids and links untouched: done (no content JSON changed).
- Per-scene rubric: N/A (UI labels).
- Fit in the real box: the tester picker and note at 844x390 and 1280x720 (`docs/testing/evidence/m7-combat-styles/`); Settings > Controls not captured.
- Owner review: not yet.
