# Writing pass: the Bell's words, 2026-12-11 (candidate)

Ticket M7-ROSTER-02-BELL, branch `m7-roster-bell`. The words the new ship needs: its name, its one-line hangar
description (`content/hulls.json`), and the words for its own rule (deep scans in half the time) in the Workshop's
advanced stats, the hangar summary and the DEEP SCAN button (`src/application/selectors.ts`, `ownRuleWords`,
`deepScanAction`). Starting point: the roster paper's drafts (`docs/design/roster-early-mid-2026-12.md`, section 2 and
its words appendix). No speaker, so no voice card; the house voice and the existing hangar lines are the reference.

## Architecture

- **Purpose:** sell the ship in one line on the hangar card, and tell the pilot once, where they compare ships, what
  is different about it. Layer A: it scans fast; layer B: it mines well and fights badly; layer C: why it looks the
  way it does.
- **Context checked in data and code:** maker `quor-resonance` (shown as the description's first words, as the other
  hulls do: "Union Works cargo skiff", "Vela Dynamics survey ship"); 2 mining tools, 1 gun (the main mount), 3 utility,
  hold 45, hull 85, Arcshell 130 (`content/hulls.json`); a deep scan is 2 s on every other hull and 1 s on the Bell
  (`DEEP_SCAN_TICKS`, `deepScanTicks`, tested in `tests/unit/bell-own-rule.test.ts`); the masterplan names the family
  a "Quor resonance scanner" (§ ship table, "Bell | 2 | S | Quor resonance scanner, crystal ring"). The ship is drawn
  as two crystal tines over a ring of six crystals (`art/recipes/hulls/bell.json`).

## Lines

| Surface | Before (draft) | After | Codes, notes |
|---|---|---|---|
| Name | Bell | Bell | kept (the masterplan's name; matches the "bell-ship" wrecks at Glass Shoal) |
| Hangar description | Quor resonance miner: two crystal tines in a ring, held apart so they can ring. Mines well. Fights badly. | Quor Resonance miner: two crystal tines over a ring of crystals, held apart so they can ring. Mines well. Fights badly. | maker capitalised as the other hulls write theirs; "in a ring" was wrong for the drawing (the tines stand over the ring) and doubled "ring" as a noun and a verb in one clause; the joke kept word for word |
| Workshop row label | (none) | Resonance scanner | the masterplan's own term for the family |
| Workshop row value | Deep scans take 1 s, not 2 s (first code draft) | Deep scans take 1 s (usually 2 s) | the draft's "X, not Y" is T04's shape; the bracket gives the comparison without the contrast |
| Hangar summary chip | (none) | Deep scans in 1 s | 4 words, after the slot counts |
| DEEP SCAN reason | 2 s · reveals contents or yield | 1 s · reveals contents or yield (on the Bell) | the number now comes from the same count the scan uses; the words are unchanged |

The seconds are computed, never typed: a change to `scanPermille` changes every line above (`scanSeconds`).

## Diagnosis

- **Jokes:** one, "Mines well. Fights badly." (two short sentences that mirror each other, T06 on purpose: it is the
  line's joke, as the roster paper kept Rookery's). Kept.
- **Checked:** no em dashes; no "not X, but Y" (T04, fixed above); no triplet; no soft-flag words; no emotion labels.
  The description is 20 words, inside the hangar card's line like the Lantern's (16) and the Gnat's (21).
- **Facts:** "Mines well": two mining tools and the power for two mk2 lasers with 16 to spare (the Lantern has 6).
  "Fights badly": one gun and the thinnest hull of the small ships (85). Both verified in data and the balance note.

## Checklist

Cards: none needed (no speaker). Context and facts verified (above). Purpose and layer A per surface: done. Jokes
listed: done. Diagnosis with codes: done. Surgical revision, kept lines: done. Release check: no `{tokens}`, no
`[[ ]]` marks needed (no button named), no em dashes, ids untouched. Fit in the real box: the hangar card and the
Workshop's advanced list wrap long lines; not seen on a phone yet (the in-game capture covers flight, not the
hangar). Owner review: pending.
