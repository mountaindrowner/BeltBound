# Writing pass: docking words, 2026-12-10 (candidate)

Ticket M7-STATION-PILOT, branch `m7-station-pilot`. These are the few words for docking as a sequence (`docs/design/stations/README.md`). They cover the DOCK button's reason and the card line, the SKIP button's reason, four refusals, and the berth names in content. All of it is UI voice. Nothing is voiced, so nothing needs a render.

## Architecture

- **Purpose:** the pilot knows where the ship will go before tapping DOCK, that the autopilot has the helm while it runs, and how to get control back (SKIP). Every line is layer A.
- **Voice:** house-voice UI register: plain, sentence case, no jokes. These are chips and refusals that the player reads in under a second.
- **Context checked in code:**
  - `stationCard` and `dockingWords` in `src/application/selectors.ts`.
  - The refusal ids `docking` (worded for a dock or a leave), `no-berth` and `not-docking` in `src/domain/commands.ts`.
  - The berth names in `content/sectors.json`.
  - The card line (`#target-cradle`) shows `berthLine`. The owner's earlier rule keeps hints in the info panel, so the berth goes on the card's own line, not under the button.
  - Checked in the running game: the card line, the DOCK reason, the SKIP reason (`docs/testing/evidence/m7-station-pilot/capture-log.txt`).

## Lines

| Surface | Line | Words |
| --- | --- | --- |
| DOCK reason and card line, in reach | Cleared for Bay Two | 4 |
| DOCK reason, no berth for this hull | No berth here takes your hull | 6 |
| DOCK reason, out of reach (existing) | Fly closer | 2 |
| SKIP reason and card line, docking | Docking at Bay Two | 4 |
| SKIP reason and card line, leaving | Leaving Bay Two | 3 |
| Refusal `docking`, docking | Docking under way. Tap SKIP to finish it. | 8 |
| Refusal `docking`, leaving | Leaving the berth. Tap SKIP to finish it. | 8 |
| Refusal `no-berth` | No berth here takes your hull. | 6 |
| Refusal `not-docking` | Nothing to skip. | 3 |
| Berth names (content) | Bay One, Bay Two, The Long Arm, Breakwater Pier | |

"Cleared for" is what traffic control says, and it matches the two-note `dock.cleared` cue. The berth names follow the dock's working register: bays are numbered, and the arm and the pier have the nicknames a crew would give them.

## Diagnosis

- Jokes: none, and that is on purpose. These are chips (T23 does not apply).
- No em dashes (checked). No soft-flag words. No recaps.
- "Tap SKIP" names the button as it is labelled. On a PC, E also works; the text does not say so, because the button shows on both.

## Checklist

- Cards: none needed (UI voice, no speaker). Done.
- Scene packet and context checked against the code and the running game. Done.
- Release check: ids untouched, no `{tokens}`, no `[[` references. These lines name the SKIP button as a word, as other refusals name buttons. The owner may prefer `[[SKIP]]` styling in refusals; the toast renderer accents references only in lesson text today. Done.
- Fit in the real box: the longest card line ("Docking at Breakwater Pier") fits on the phone card (screenshot `10-capital-clamp-lock-phone.png`). Done.
- Owner review: pending.
