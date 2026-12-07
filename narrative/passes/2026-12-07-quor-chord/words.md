# Writing pass: the Quor chord field, 2026-12-07 (candidate)

Ticket M7-ALIEN-01, branch `m7-alien-01`. The first alien magic that works in play: Quor bells sweep rings, nodes hold where rings cross (Arcshell recharge x3, heat bleeds off), a lone ring holds the recharge, and striking both bells shows a humstone seam at a standing node. This pass covers the words that feature needs: the HUD tag, the scanner readout on a bell, the STRIKE button and its refusals, one toast and two PIP news lines (voiced). **Candidate, pending owner review.**

Cards loaded: PIP (`narrative/style/character-voices.md`), Quor (`narrative/style/cards-reach.md`), house voice. The doctrine for magic words: `narrative/passes/2026-12-07-magitech-voice/` (Arcshell on screen; poetry about magic held in disdain, humans describe it dry and measured) and the design's instrument words (`docs/design/magitech/alien-magic/v2/README.md`, "Quor: the answer": `BEAT 2:1`, `NODE 2S`, `PITCH: OFF SCALE`). No new speaker, so no new card.

## Architecture

- **HUD tag** beside the Arcshell bar (`CHORD_WORDS`, `src/application/chord-views.ts`). Purpose: tell a pilot mid-fight what the field is doing to the ship now. Layer A. Three states: in a node, under a lone ring, the next node coming (countdown).
- **Bell readout** (scanner lines on the target card). Purpose: the field is measurable and the bell's beat is a fact; the pitch is past the instruments. Layers B and D.
- **STRIKE** (context action on a bell) and its refusals (`STRIKE_REFUSALS`, `src/domain/chord-bells.ts`). Purpose: what one shot does, and why not now. Layer A.
- **Toast, bell struck** (`CHORD_NEWS.struck`). Purpose: confirmation and what changed. Layer A.
- **PIP, first node** (`CHORD_NEWS.firstNode`, once per save; flag `chord.node-met`). Purpose: name the effect the first time it happens, with numbers. Layer A (recharge, heat, how long), C (PIP's joke).
- **PIP, the seam** (`CHORD_NEWS.seam`, when the last bell is struck). Purpose: there is a new rock worth mining at the standing node. Layer A, C.

## Lines

| Where | Line | Words | Checked against |
|---|---|---|---|
| HUD tag, node | RECHARGE x3 | 2 | `CHORD.rechargeTimes` 3 (`nodeRecharge`) |
| HUD tag, ring | RECHARGE ON HOLD | 3 | `stepCombat`: a ring adds the ship to `noRecharge` |
| HUD tag, next | NODE 1.5S | 2 | `nextNode`, half-second rounding (`chordSeconds`) |
| Readout, beat | BEAT 4S / BEAT 2:1 once struck | 2 | `bellBeat` (Tuning Fork 4 s, Overtone 3.4 s, rounded up to the half second); struck doubles it |
| Readout, pitch | PITCH: OFF SCALE | 3 | design §7 |
| Readout, both struck | STANDING NODE: SEAM | 3 | `standingNode` non-null |
| Target card, the seam | Humstone seam | 2 | `seamId`; without it the rock read "Boulder" (its size class), which said nothing about where it came from |
| STRIKE reason, ready | One shot: it answers at half the beat | 8 | `strikeBell`: one shot, beat x2, reach x1.4 |
| Refusals | Undock first / Select a Quor bell / Struck already; it is still answering / Fit a weapon at a station workshop first / Guns are down / Out of range: fly closer / Out of arc: turn to bring guns to bear | 2-8 | `strikeBlocker`; the range and arc words match the attack refusals |
| Toast | Bell struck. It answers at half the beat. (short: Bell struck) | 8 | `BellStruck` |
| PIP, first node | PIP: Node. Arcshell recharge 300%, heat bleeding off. Nodes hold about two seconds.\nThe Quor call this a chord. I log it as 300%. | 24 | rate x3; `heatBleedPerSecond` 12; `nodeHoldTicks` 60 (2 s from when it forms, so "about") |
| PIP, seam | PIP: Both bells answering. Their rings cross on one fixed point, and there is a [[HUMSTONE]] seam on it.\nIt was not on the chart a minute ago. I have updated the chart. | 32 | `SeamShown`; the seam is a new rock (`resource.quartz-crystal`, named Humstone) at `standingPoint` |

## Jokes

- "The Quor call this a chord. I log it as 300%." (PIP). Humour mode: a reading where a word would go; it also carries the doctrine (humans measure, they do not hymn). Added.
- "It was not on the chart a minute ago. I have updated the chart." (PIP). Same mode: an impossible thing met with paperwork. Added.
- Nothing else is meant to be funny. The tag, readout and refusals are instruments and controls (T23 check: two jokes, both PIP's, in his own mode, on lines that come once).

## Diagnosis (draft 1)

- First node, draft "It holds about two seconds": "it" could be the recharge or the node. Clarity, no T code. Revised to "Nodes hold".
- First node: the two sentences of the joke mirror each other ("call this a chord" / "log it as 300%"). T06 is a reflex cadence; here the mirror is the joke itself, said once. Kept on purpose.
- Seam, draft "a humstone seam under it": space has no under, and the resource was not marked as an in-game reference. Revised to "on it" and `[[HUMSTONE]]` (as `lesson.humstone`).
- Seam, draft "Deep scan, then mine": an instruction the target card already gives (the seam is an ordinary rock with deep scan and MINE). Cut in favour of the chart joke; the player still sees the new rock and its buttons.
- HUD tag, draft "RECHARGE HELD": "held" can read as "kept up", the opposite of the rule. Clarity. Revised to "RECHARGE ON HOLD" (the strike-through style also shows it stopped).
- Em dashes: none. "Not X, but Y": none. Soft-flag words: none. No poetry in human mouths; the only image of sound is the Quor's own word, reported by PIP as a unit conversion.

## Surgical revision

| Before | After | Fixes |
|---|---|---|
| It holds about two seconds. | Nodes hold about two seconds. | clarity |
| …with a humstone seam under it. Deep scan, then mine. | …and there is a [[HUMSTONE]] seam on it.\nIt was not on the chart a minute ago. I have updated the chart. | clarity, reference marking, the joke |
| RECHARGE HELD | RECHARGE ON HOLD | clarity |

Kept word for word: the bell readout, the STRIKE words, the toast, the refusals.

## Voice

Both PIP lines are voiced (`pipnews.chord-first-node`, `pipnews.chord-seam`), offline with Kokoro in his cast voice; provenance in `audio/provenance/voice.m5-voice-03.md`. Whisper hears "Quor" and "chord" as "core" in the first clip; the subtitle carries the words. Nobody has listened.

## Rubric (0-4)

| | Score | Evidence |
|---|---|---|
| Attention fit | 3 | The tag is two words in the vitals; PIP speaks once per save per event. |
| Momentum | 3 | No line stops play; the seam line points at a new rock. |
| Voice | 3 | PIP in readings and logs; instruments in capitals. |
| Human truth | N/A | |
| Economy | 3 | 24 and 32 words for one-off lines; tags of 2-3 words. |
| Interactivity | 3 | Every line names something the pilot can do (sit in the node, strike, mine). |
| Clarity | 3 | "ON HOLD" over "HELD"; numbers stated. "Half the beat" needs the readout's BEAT 2:1 beside it to be clear. |
| Continuity | 3 | Arcshell; humstone as in the lesson; the design's instrument words. |
| Delivery | 2 | The voice blurs "Quor" and "chord" (recogniser). |
| Distinctiveness | 3 | Magic measured by a cheap navigation assistant. |

Mean 2.9. No hard failure.

## Pass checklist

- Load cards: done (PIP, Quor, house voice; no new speaker).
- Scene packet and context verified: done (numbers checked against `src/domain/chord.ts`, `chord-bells.ts`, `content/resources.json`).
- Purpose and layer A per surface: done.
- Jokes listed: done (two added, none cut).
- Diagnosis with codes: done.
- Surgical revision with kept lines: done.
- Automated release check: done by the narrative lint and the HUD view tests (no em dashes, `[[` closed).
- Ids and links untouched: done (no content dialogue touched).
- Rubric: done.
- Fit in the real box: done in the capture (`docs/testing/evidence/m7-alien-01/`).
- Owner review: not yet. Open question for the owner: is "half the beat" clear enough on the STRIKE button, or should it say "slower, wider rings"?
