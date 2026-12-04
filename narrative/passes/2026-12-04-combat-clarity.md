# Writing pass: combat clarity HUD words, 2026-12-04 (candidate)

Ticket M6-COMBAT-03, branch `m6-combat-03`. The narrative-writing skill run over the new player-facing words that the combat-clarity HUD shows. All of them are plain UI (house voice: toasts, chips, barks, 1-8 words; a reason line is one idea). None is spoken by a character and none is voiced. Every word here is **candidate, pending owner review**.

## Architecture

- **Combat-start banner.** Purpose: the player knows a fight has started, who started it, and whether shots are coming now or soon. Layer A: "you are under attack, by this". Nothing else.
- **Knocked-out system row.** Purpose: the player knows what stopped working, why it happened, and that it comes back on its own (the playtester: "your guns are offline … I don't even know what that was"). Layer A: which system, how long, what it means for flying. Layer B: the cause (heavy hull damage).
- **Back to flight.** Purpose: one tap out of the colony sheet (the only screen in flight that does not pause the game) when a fight starts behind it.

## Lines (source: `src/application/combat-clarity.ts`, `index.html`)

| Where | Text | Words | Checked against |
|---|---|---|---|
| Banner title | UNDER ATTACK | 2 | shows only when a hostile charges or fires at you (`engagersNow`) |
| Banner line, firing | {name} is firing on you / {name} and {n} more are firing on you | 5-9 | intent `firing` |
| Banner line, charging | {name} is charging its guns / {name} and {n} more are charging their guns | 5-10 | intent `charging` (the telegraph before a volley) |
| Banner line, creature | {name} is attacking / {name} and {n} more are attacking | 3-7 | `creature: true` (no guns to charge) |
| Banner button | Back to flight | 3 | shown only over the colony sheet |
| Big button while the guns are knocked out | OFFLINE (was FIRING) | 1 | ATTACK is on and `subsystemDown(weapons)` |
| Outage label (kept from M4-13) | GUNS OFFLINE 4s, ENGINES HIT 4s, SHIELD GENERATOR DOWN 4s | 3-4 | `content/combat.json` subsystems: 6 s outage |
| Outage reason, guns | Heavy hull damage jammed your guns. They restart by themselves. | 10 | guns hold fire until `subsystemDown` ends; no repair needed |
| Outage reason, engines | Heavy hull damage tripped your engines. Half speed until they restart. | 11 | `enginesSpeedPermille` 500 (thrust 250) |
| Outage reason, shields | Heavy hull damage tripped the shield generator. No recharge until it restarts. | 12 | shields do not recharge while it is down |

The three reasons never show together: one subsystem is knocked out at a time (`takeHullLoss`), so "Heavy hull damage" is not seen repeated.

## Jokes

None. These are status lines under fire; no line here asks for one (T23: not every line needs a joke).

## Diagnosis

- Em dashes: none (checked by `tests/unit/combat-clarity.test.ts`).
- T04 contrasts, T05 triplets, T06 mirrors: none.
- T30 inflated stakes: "UNDER ATTACK" over "COMBAT", "HOSTILE CONTACT" or "ENGAGED". It says the one thing that is true and urgent; "contact" would also fire for patrols that only pass by, which never alert.
- Draft "Your guns are offline due to hull damage." (T18 corporate register, "due to") became "Heavy hull damage jammed your guns." with a second short sentence for what happens next.
- Draft "Engines damaged: reduced thrust." was checked against the rule: the player feels the top speed halve before the thrust; "Half speed until they restart." says the thing they will notice.
- "SHIELD GENERATOR DOWN" is the longest label; it is kept from M4-13 because it renames nothing the player has already learned. Only the GUNS OFFLINE row was captured (it fits at 844 px wide with room to spare); the shields row was not seen on screen.

## Owner questions

1. "UNDER ATTACK" or a shorter/longer banner word (for example "HOSTILES", "AMBUSH" for a lurker)?
2. Should PIP say anything when a fight starts or a system drops (a 1-4 word bark)? None was written: a spoken bark would need voicing, and voices are on hold. The banner and sting carry it for now.
3. The reasons name the cause ("heavy hull damage"). The rule is every 30% of max hull lost; say if you want that number on screen.

## Pass checklist

- Load cards: skipped, no character speaks (plain UI).
- Scene packet and context: done (the rules each line states were read in `src/domain/systems.ts`, `src/domain/combat.ts` and `content/combat.json`).
- Purpose and layer A: done (above).
- Jokes listed: done (none).
- Diagnosis with codes: done.
- Surgical revision: done (two drafts revised, above).
- Automated release check: em dashes and length in `tests/unit/combat-clarity.test.ts`; no `{tokens}` or `[[` marks in these strings.
- Ids and links untouched: N/A (no content-file text changed).
- Rubric: N/A for status lines.
- Fit in the real box: done in the 844x390 and 1600x900 captures (`docs/testing/evidence/m6-combat-03/`).
- Owner review: pending.
