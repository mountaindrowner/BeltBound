# Writing pass: PIP's combat barks, 2026-12-04 (candidate, unvoiced)

Ticket M6-COMBAT-03c, branch `m6-combat-03c`. The owner, asked "Should PIP (the ship AI) say short lines in fights? Those would need recording too", answered: "Minor lines or phrases". The narrative-writing skill was run for 21 new lines (7 moments, 3 variants each). Speaker: PIP only, who has a card (`narrative/style/character-voices.md`), so no new card. Lines live in the module's table with stable ids (`src/application/combat-barks.ts`, `PIP_BARKS`), like PIP's beacon-edge lines in `src/application/event-news.ts`. **Every line is candidate, pending owner review, and unvoiced** (text only; queued for voicing after review).

## Architecture

- **Surface.** A combat bark (bible I.5: "immediately intelligible in peripheral attention; short, varied and state-valid"; budget 1-8 words, "no overlap with essential warning"). Shown for 2.8 s as "PIP" and the line in a small card like his lesson cards in flight, under the vitals, under his lesson card when one is up, or under the minimap: never over the outage row, the "UNDER ATTACK" banner, the boss bar, the target chip, the action buttons or the toast (`src/ui/pip-bark.ts`).
- **Purpose.** Layer C (character), with a little layer B in three lines (shields come back, a dock is near, the guns need an angle). No line carries layer A: the banner, the vitals, the outage row and the firing state on the big button already say everything the player must know, so no bark repeats their words.
- **Sparse by rule** (bible §1065: once-only flags, cooldowns, priority, no chatter over a tutorial or dialogue): at least 8 s of game time between barks and after any other PIP line in flight (beacon edge, random encounters); each moment once per engagement except a hostile destroyed; never in a conversation, docked, behind a screen or menu, while PIP coaches a tutorial step, or while a boss's telegraph banner flashes. Variants rotate per moment from an index seeded by the tick (deterministic).
- **PIP's present goal in a fight:** the ship kept in one piece (card: he lives in it; a hull breach is personal). His knowledge: readings, the log, the rules he can measure. He never cheers and never names a feeling.

## Lines (source: `src/application/combat-barks.ts`)

`{hull}` is the hull reading in percent, rounded down (never 0 while flying); `{left}` is the knocked-out system's restart countdown ("6 seconds").

| Moment (trigger) | Id | Line | Words | Why it fits |
|---|---|---|---|---|
| Fight starts (the combat-start alert shows) | bark.fight-start.1 | Logging this one as hostile. | 5 | Log-entry phrasing (card). Says a judgement the banner doesn't: the banner says who and what, PIP files it |
| | bark.fight-start.2 | Recording, in case of a tow. | 6 | A defeat here means a tow and a fee (`ShipDisabled`); PIP plans for the paperwork. Dry, true to the mechanic |
| | bark.fight-start.3 | Odds of a friendly visit: revised. | 6 | A reading where a feeling would go (card's humour mode) |
| Shields at zero (ship has shields) | bark.shields-down.1 | Shields at zero, hull next. | 5 | Plain reading plus the consequence; no emotion |
| | bark.shields-down.2 | Shield reading: zero. | 3 | The flattest possible report; the joke is the register |
| | bark.shields-down.3 | Shields recharge once the shooting stops. | 6 | Layer B, true: shields recharge after a delay without hits (`content/combat.json` shields.delaySeconds 5) |
| Hull at or under 30% | bark.hull-low.1 | Hull {hull}%, and I live here. | 6 | His want (card): the hull is his home. Close to the card's own example without copying it |
| | bark.hull-low.2 | Hull {hull}%… nearest dock, perhaps? | 5 | A suggestion left as a question (4a: a pause where he hesitates). Raiders break off near a dock (lesson.raider detail) |
| | bark.hull-low.3 | Hull {hull}%, rounded down. | 4 | Precise answer at the wrong level of detail (card's humour mode); true, the reading is floored |
| A system of yours knocked out | bark.system-out.1 | That hit tripped a breaker. | 5 | The outage row says which system and why; PIP says it in a mechanic's words, no repeat of "GUNS OFFLINE" or "Heavy hull damage" |
| | bark.system-out.2 | Something important just went quiet. | 5 | Understatement; works for guns, engines or the shield generator |
| | bark.system-out.3 | Back in {left}… I'm counting. | 5 | A reading with the countdown (state-valid); the pause is him counting |
| A hostile destroyed, fight goes on (repeatable) | bark.kill.1 | One fewer contact. | 3 | A tally, not praise (card: never "great job") |
| | bark.kill.2 | Off my scope. | 3 | Plain, his instruments |
| | bark.kill.3 | Logged. | 1 | The shortest line in the set; repeated kills stay light |
| Fight over (no hostile left; not by docking or a lull) | bark.fight-over.1 | Scope's clear. | 2 | True whether they died or fled |
| | bark.fight-over.2 | Clear… I'll start counting dents. | 5 | Callback to his "fewer trips means fewer dents" (tutorial fit detail); the pause is the fight letting go (4a) |
| | bark.fight-over.3 | Incident log closed. | 3 | Bookends "Logging this one as hostile" |
| Guns firing with none able to bear for 4 s | bark.no-arc.1 | Turn us; the guns can't bear. | 6 | Layer B for the playtester's "I'm not sure if I'm doing it": the fix, in a sailor's phrase PIP would log |
| | bark.no-arc.2 | They're outside our gun arcs. | 5 | Plain, names the rule the arc-edge tick shows |
| | bark.no-arc.3 | No angle from here. | 4 | Short variant for a repeat |

Priority when moments meet in one frame: hull low, a system out, fight starts, fight over, shields at zero, a kill, no arc.

## Jokes (listed before revising)

1. "Recording, in case of a tow." (planning for the defeat's paperwork)
2. "Odds of a friendly visit: revised." (a reading instead of alarm)
3. "Shield reading: zero." (register)
4. "Hull {hull}%, and I live here." (his want)
5. "Hull {hull}%, rounded down." (precision at the wrong moment)
6. "Something important just went quiet." (understatement)
7. "Back in {left}… I'm counting." (counting as comfort)
8. "Clear… I'll start counting dents." (callback)
9. "Incident log closed." (bookend)

Kept 9, added 9 (all new), cut 0 from this list. Not every line jokes (T23): the kill lines, two shield lines, the no-arc lines and "Scope's clear" are plain readings.

## Diagnosis (draft → codes)

| Draft | Codes | Outcome |
|---|---|---|
| "They didn't come to trade." (fight start) | T34 (echoes the raiders encounter's "None came to trade.", `content/random-encounters.json`) | Replaced by "Odds of a friendly visit: revised." |
| "Contact is armed… and interested." | T34 (echoes the creature encounter's "And interested.") | Cut |
| "Hull at {hull}%. I'd like it to stop." | Two sentences (bark rule: one); near-copy of the card's example | Rebuilt as "Hull {hull}%, and I live here." |
| "Hull {hull}% and falling." | Not state-valid (the bark can wait out the gap, the hull may be steady by then) | Replaced by "Hull {hull}%, rounded down." |
| "Hull {hull}%. I'm not rounding up." | Two sentences | Rebuilt as "Hull {hull}%, rounded down." (the reading is floored in code so it stays true) |
| "That one won't be back." (kill) | Genre stock line (bible V.0 rule 7), action-hero register not PIP's | Cut |
| "That's a debris field now." (kill) | Not state-valid for a creature or a construct | Cut |
| "All quiet; hull still attached." (fight over) | T34 (echoes the raiders encounter's done line "Hull still attached.") | Replaced by "Incident log closed." |
| "Restart in six seconds." | Not state-valid (the countdown may be under way) | The countdown is a reading: "Back in {left}… I'm counting." |
| "Rebooting it, please hold." | T18 (call-centre register) | Cut |

Watchlist on the final set: no em dashes, no "not X, but Y" (T04), no triplets (T05) or mirrors (T06), no emotion words about himself, no soft-flag words, no pep talk. Three lines use the log ("Logging", "Logged.", "Incident log closed.") in three different moments: his card's log-entry phrasing, watched for T34 across the set; owner may prefer fewer. Three `…` pauses (hull-low.2, system-out.3, fight-over.2) where he hesitates, counts or lets the fight go; the rest stay fast (PIP's readings are brisk, M6-TEXT-05).

## Rubric (the set, as barks)

| Dimension | Score | Evidence |
|---|---|---|
| Attention fit | 3 | 1-6 words, 2.8 s, one at a time with an 8 s gap; never over a warning or a tutorial card |
| Momentum | 3 | Nothing to tap; no line asks the player to stop |
| Voice | 3 | Readings, log phrasing, his want; distinct from the translator's brackets and Brrk's exclamations |
| Human truth | 3 | He worries through numbers, never names the worry |
| Economy | 4 | Average 4.3 words |
| Interactivity | N/A | Barks take no input |
| Clarity | 3 | No line needs another to make sense; the readings are exact |
| Continuity | 3 | Checked: tow on defeat, shield recharge delay, 6 s outages, arcs; callbacks to "dents" |
| Delivery | 3 | Fits one line at 844×390 and 1600×900 (captures below); not yet heard (unvoiced) |
| Distinctiveness | 3 | "and I live here", "rounded down" only PIP would say |

Mean 3.1; nothing under 2.

## Pass checklist

- Load cards: done (PIP's card; no new speaker).
- Scene packet and context verified: done (`src/domain/combat.ts` events, `src/application/combat-clarity.ts` alert, outages and fire state, `content/combat.json` shields and subsystems, PIP's lines in `content/random-encounters.json`, `src/application/event-news.ts`, `content/tutorial.json`, `content/dialogues/pip-*.json`).
- Purpose and layer A: done (above; layer A stays with the HUD).
- Jokes listed: done (9).
- Diagnosis with codes: done.
- Surgical revision with kept lines: done (all lines new; drafts revised as listed).
- Automated release check: `tests/unit/combat-barks.test.ts` (six words or fewer with readings filled, one sentence, no em dashes, no `[[ ]]`, only `{hull}` and `{left}`, unique ids, 2-4 variants per moment).
- Ids and links untouched: N/A (no content file changed).
- Rubric: done.
- Fit in the real box: done (`docs/testing/evidence/m6-combat-03c/barks/`: start, hull and outage at phone 844×390 and PC 1600×900).
- Owner review: pending. Voicing: pending owner review (unvoiced).
