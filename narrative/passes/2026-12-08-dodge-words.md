# Writing pass: the clean-dodge words, 2026-12-08 (candidate)

Ticket M7-COMBAT-FEEL, branch `m7-combat-feel`. The clean dodge (`src/domain/dodge.ts`) needs the player to learn one thing: in the last 0.4 s of a raider's charge it has locked on, and crossing its line then makes the whole volley miss. This pass covers the one line that ships (the target card) and one PIP bark drafted for later. The HUD word AIM was already approved in M7-COMBAT-ACTIVE (the target card's FIRE under Manual); this ticket only shows the same word on the big HUD button. **Candidate, pending owner review.**

## Architecture

- **Target card line in the lock** (`LOCKED_ON_YOU`, `src/application/selectors.ts`). Shown in place of "Charging guns" while the selected hostile is in the lock window (`lockedOn`). Purpose: name the moment and the action. Layer A: it is about to fire at you, and what to do. The scene shows the same moment as a steady ring and a dashed line from the raider to your ship, so "its line" points at something on screen.
- **PIP bark, the first time a raider locks on you** (drafted, not wired). Purpose: teach the dodge once, in flight. Layer A for the action, B for the timing. Not wired because every PIP bark needs a rendered Kokoro clip (`tests/unit/pip-voice.test.ts`), the renderer and its model are not on this machine, and the test must not be weakened. Two variants, picked by hull: STRAFE hulls (Needle, Pipit, Shade, Wasp, Manta) and the rest.

## Lines

| Where | Line | Words | Checked against |
|---|---|---|---|
| Target card, lock window | Locked on you: cross its line | 6 | `DODGE.windowTicks` 12 at 30 Hz (0.4 s); the dashed line drawn in `flight-scene.ts` |
| PIP bark, STRAFE hull (draft) | Ring steadies 0.4 seconds before it fires. Strafe. | 8 | the lock is the last 12 of the 21 charge ticks; STRAFE counts from the lock to 3 ticks before the volley |
| PIP bark, other hulls (draft) | Glow to gunfire: 0.7 seconds. Go sideways early. | 8 | `CYCLE.charge` 21 ticks (0.7 s); a push started in the first 0.3 s of the glow dodges a nose-on Kestrel (measured, `tests/integration/dodge.test.ts`) |

## Diagnosis

- Jokes: the two barks carry PIP's measurement humour (he times the threat to the tenth of a second, then gives a one-word order). The card line has none, on purpose: it is a status line read in 0.4 s (T23 avoided).
- Em dashes: none. Colons are used as a label, the card's existing style ("Patrol: moving on").
- "Cross its line" is a verb the player can do with the stick or STRAFE; it does not name the key, so it works on phone and PC.
- Watchlist: no flagged words. No "not X, but Y" (T04). No recap (T29).

## Surgical revision

- None needed: the diagnosis found no failure, so the lines stand as drafted.

## Pass checklist

- Load cards: done (PIP's card in `narrative/style/character-voices.md`; the card line has no speaker).
- Scene packet and context verified: done (numbers against `src/domain/dodge.ts`, `CYCLE` in `src/domain/combat.ts`, hull traits in `content/hulls.json`).
- Purpose and layer A: done (above).
- Jokes listed: done.
- Diagnosis with codes: done.
- Surgical revision with kept lines: done (nothing to revise).
- Automated release check: done for the shipped line (no em dash, no `[[` references, 6 words); the barks are not in content.
- Ids and links untouched: done (no dialogue ids touched).
- Per-scene rubric: skipped, one status line and a draft bark are not a scene.
- Fit in the real box: not done. The browser play-test had no target selected during the lock, so the card line was not seen on screen; only the selector test shows it (`tests/integration/dodge.test.ts`). Not checked on a phone.
- Owner review: not yet. The barks need the owner's yes and a voice render before they are wired (`src/application/combat-barks.ts`).
