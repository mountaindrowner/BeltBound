# Writing pass: fire mode words, 2026-12-08 (candidate)

Ticket M7-COMBAT-FIREMODES, branch `m7-combat-firemodes`. Owner: "Yea we need a separation of automatic firing weapons and manually fired weapons". The words are UI labels and one-line notes: the Aim setting's two values, the per-gun switch in the Workshop and in the combat tester, and the target card's note. No speaker, no PIP, no lore. They live in `FIRE_MODE_WORDS` (`src/application/aim-views.ts`).

## Architecture

- **Purpose:** the pilot can tell, at a glance, which guns fire by themselves and which wait for a click, and can change it. Layer A only.
- **Voice:** the game's UI voice (house-voice: plain, verb first on buttons, sentence case). No character, so no card.
- **Context checked:** Settings > Controls (the Aim row used "Auto" and "Manual" for the whole ship, the note under it, the binding rows); the Workshop socket list (heading `WEAPON-1 · weapon`, then the fitted row); the tester's slot rows (`Gun 4 · turret`); the target card's AIM note ("Point at it and click to fire"); FIRE is the on-screen word for the auto-aim button.
- **The single required fact per surface:** Settings, what the two Aim values mean; Workshop and tester, what this gun does under each mode; the target card, that some guns are already firing.

## Lines

| Where | Line | Words |
|---|---|---|
| Settings > Controls, Aim values (was Auto / Manual) | All automatic / Per gun | 2 |
| Note under All automatic (kept) | Select a target and press FIRE. Your guns aim themselves. | 10 |
| Note under Per gun (was "The mouse aims. A gun fires only if it can turn that way.") | Manual guns fire at the mouse on their button. Auto guns fire on their own. | 14 |
| Workshop and tester switch | Fires: Auto / Manual | 1-2 |
| Workshop line, Auto | Fires on its own at your target. Counts on PC with Aim set to Per gun. | 15 |
| Workshop line, Manual | Fires at the mouse while you hold its button. Counts on PC with Aim set to Per gun. | 17 |
| Tester switch tooltip | the Workshop's Auto or Manual line (first sentence) | 7-9 |
| Tester Aim switch (was Manual / Auto) | Per gun / All automatic | 2 |
| Target card under Per gun, with any Auto gun (otherwise "Point at it and click to fire", kept) | Auto guns fire on their own. Click to fire the rest. | 10 |

## Diagnosis

- Jokes: none, on purpose (controls and a tool screen; T23 avoided).
- "All automatic" against "Per gun" names the scope of the choice (the whole ship, or each gun), which "Auto" against "Manual" no longer did once each gun has its own Auto or Manual. The per-gun values keep the plain Auto and Manual.
- "Counts on PC with Aim set to Per gun." is plain about the limit: on a phone, or under All automatic, every gun auto-fires and the switch does nothing. Kept rather than hiding the switch, so a phone save can be set up for PC play.
- The old Per gun note's arc fact ("A gun fires only if it can turn that way") moved out: the reticle's arms show it, and the line had one job too many (T35).
- Em dashes: none (tested in `tests/integration/fire-modes.test.ts`). No flagged words, no "not X, but Y" (T04), no recap (T29).

## Surgical revision

- One idea, one phrase: "on its own" is used in the Settings note, the Workshop Auto line and the target card note alike, so the player meets the same words for the same rule on every surface.
- Kept word for word: the All automatic note and the target card's "Point at it and click to fire" (shown when no gun is on Auto).

## Pass checklist

- Load cards: skipped, no speaker.
- Scene packet and context verified: done (the surfaces above, read in code and seen in headless Chromium).
- Purpose and layer A: done.
- Jokes listed: done (none, on purpose).
- Diagnosis with codes: done.
- Surgical revision with kept lines: done (above).
- Automated release check: em dashes tested; no tokens or `[[` references on these surfaces.
- Ids and links untouched: done (no content JSON changed).
- Per-scene rubric: N/A (UI labels, not a scene).
- Fit in the real box: done in headless Chromium at 1280x720 (Settings Aim switch inside its row, not clipped; Workshop row; tester rows), `docs/testing/evidence/m7-combat-firemodes/`. Not checked at phone size.
- Owner review: not yet.
