# Writing pass: the combat tester's words, 2026-12-08 (candidate)

Ticket M7-COMBAT-TESTER, branch `m7-combat-tester`. The owner asked for "a combat tester off the main menu that has options to select all the ships so I can test things". It is a tool screen for the owner and testers, behind a build flag, not part of the campaign. Its words are UI labels, button names and a combat readout; no speaker, no PIP, no lore. All live in `TESTER_WORDS` and `pushTesterLog` (`src/application/tester-views.ts`). **Candidate, pending owner review.**

## Architecture

- **Purpose:** let the owner pick a ship, its guns, the enemies and a few options, then fight, and read what happened. Layer A only: what each control does. Nothing from layers C to E belongs on a tool screen.
- **Voice:** the game's UI voice (house-voice: plain, verb first on buttons, sentence case, the game's own words: Arcshell, hull, sigil). No character speaks, so no character card is needed.
- **Context checked:** the title menu's other rows (Continue, New game, Settings) and their sub-lines; the CRT sheet style of Settings; the combat event names in `src/domain/state.ts`; Arcshell is the shield's in-game name (HUD and the rules text).

## Lines

| Where | Line | Words |
|---|---|---|
| Title menu row | Combat tester | 2 |
| Title menu sub-line | Any ship, any guns, any enemy | 6 |
| Sheet title | Combat tester | 2 |
| Headings | Your ship / Guns and modules / Enemies / Start distance / Options | 1-3 |
| Fit shortcut | Standard guns | 2 |
| Empty slot | Empty | 1 |
| Slot labels | Gun 1 · nose, Gun 4 · turret, Utility 1, Sigil 1 | 2-4 |
| Enemy rows | Add another kind / Remove; a boss reads "Crownbreaker (boss)" | 1-3 |
| Toggles | Aim / Can't die / Endless Arcshell / No heat | 1-2 |
| Start | Start fight | 2 |
| Safety note under Start | Your save is not touched. Nothing here is saved. | 9 |
| Overlay tag | TEST | 1 |
| Overlay buttons | Respawn enemies / Reset fight / Back to setup / Exit to title | 2-3 |
| Ship down | Your ship is down. Reset the fight to go again. | 10 |
| Readout | You hit X: 15 Arcshell, 4 hull / Spell hit X: 6 Arcshell / You missed X (x3) / X missed you / Dodged X's volley / You took 5 Arcshell / X destroyed | 3-8 |
| Refusals (domain) | A boss fights alone / Power deficit: needs 30/24 / Pick at least one enemy / 5 enemies at most | 3-5 |

## Diagnosis

- Jokes: none, on purpose. It is a test bench the owner uses to check numbers; a joke on a button would wear on the tenth reset (T23 avoided).
- Em dashes: none in `TESTER_WORDS` (checked by `tests/integration/combat-tester.test.ts`). The slot label uses a middle dot as a separator, as the fitting screen does.
- "Can't die" is what the owner asked for in his own words; it states the effect (the hull stops at 1).
- Readout lines are 1-8 words (combat bark budget), past tense, the player as "You". Repeated misses fold into "(x3)" so the log does not scroll away during a burst.
- Watchlist: no flagged words, no "not X, but Y" (T04), no recap (T29).

## Surgical revision

- None needed: the diagnosis found no failure. Two choices noted for the owner: "Nothing here is saved" is also true of settings (the tester's aim choice is not stored); "Respawn enemies" puts the same set back ahead of the ship, it does not add to the ones left.

## Pass checklist

- Load cards: skipped, no speaker.
- Scene packet and context verified: done (title rows, event names, Arcshell).
- Purpose and layer A: done.
- Jokes listed: done (none, on purpose).
- Diagnosis with codes: done.
- Surgical revision with kept lines: done (no change needed).
- Automated release check: em dashes and length tested; no tokens or `[[` references on this screen.
- Ids and links untouched: done (no content JSON changed).
- Per-scene rubric: N/A (UI labels, not a scene).
- Fit in the real box: done in headless Chromium at 1280x720 and 844x390 (`docs/testing/evidence/m7-combat-tester/`).
- Owner review: not yet.
