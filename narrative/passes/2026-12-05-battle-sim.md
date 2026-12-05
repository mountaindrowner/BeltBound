# Writing pass: the battle sim in the Workshop, 2026-12-05 (candidate)

Ticket M6-SIM-01, branch `m6-sim-01`. The owner's request (2026-12-05): "a battle sim where your ship can fight in a simulated arena against different enemies, basic, harder, and then harder, just so that we can try the weapons and stuff." Design: `docs/design/ship-builder.md` §10, which gives five candidate lines for PIP. This pass covers every word the feature adds: PIP's lesson card and three news lines (voiced), the Workshop's SIM button, tier list and round detail, the result card, the HUD's SIM tag, and the refusals. **Candidate, pending owner review.** PIP's five lines are voiced (see "Voice" below); nobody has listened to them yet.

## Architecture

- **SIM button** (Workshop, under the ship; only at a station that sells hulls). Purpose: the way in. Layer A. Disabled before the first fight, with its reason as a note under it.
- **Tier list** (`BATTLE SIM` head; a row per tier: Basic, Harder, Hardest, each with its line-up or "Not in the log yet"; "Last round" on top once a round has been flown). Purpose: pick an opponent. Layer A: who you will fight.
- **Tier detail** (title "Basic: Gnat", the time limit, one line on how the opponent was chosen, the fit line, the rules line, Start round). Purpose: what this round is and that it is free. Layers A (opponent, limit, fit) and B (how it was chosen).
- **Try in sim** (a button on any module offer in the Workshop) and the **trial line** ("Your ship flies with the X in WEAPON-2, not bought.") with **Fly as fitted** to drop it. Purpose: test before buying. Layer A.
- **SIM tag** (HUD, top centre, in flight): "SIM 0:07 / 3:00 | End". Purpose: you are in the sim, how long, and the way out. Layer A. The objective strip hides while it shows.
- **Result card** (title by outcome, the tier and line-up, then the numbers §10 lists, the change since the last round against that opponent, and for a trial the note and **Buy & fit**). Purpose: what the fit did. Layer A (time, damage taken, DPS) and B (accuracy, per gun, heat, power).
- **PIP**: the lesson card (`lesson.sim`, `content/tutorial.json`; due docked at a yard once the log has a fight; points at SIM; learned when SIM is tapped), and three news lines in `SIM_PIP` (`src/application/sim-view.ts`): on Try in sim, at the end of every round, and at the first Hardest round of a session.
- **Refusals** (`SIM_REFUSALS`, `src/domain/hostile-log.ts`; `trialBlocker` and `simCommand`, `src/domain/sim.ts`). Purpose: why not now. Layer A.

## Lines

| Where | Line | Words | Checked against |
|---|---|---|---|
| Button | SIM | 1 | `#btn-sim`, shown where `hasShipyard` |
| Button title / locked note | Opens after your first fight | 5 | `simUnlocked` (log non-empty) |
| Refusal: undocked | Dock at a shipyard to use the sim | 7 | `simBlocker`; the Workshop is only open docked (forged command) |
| Refusal: no yard | No sim here: try a station that sells hulls | 9 | `simBlocker`; the button is hidden there (forged command) |
| List head | BATTLE SIM | 2 | |
| Tier labels | Basic · Harder · Hardest | 1 each | the owner's "basic, harder, and then harder" |
| Empty tier | Not in the log yet | 5 | `simOpponents` null for that tier |
| Empty tier text | Fight one first. The sim only knows ships you have met. | 11 | PIP's log fills from real fights only |
| Limit | 3:00 limit · 8:00 limit | 2 | `SIM_CAP_SECONDS` (180 s; 480 s Hardest) |
| Basic text | The weakest hostile you have fought. | 6 | lowest threat in the log |
| Harder text, alone | The strongest hostile you have fought. | 6 | highest threat, at least 4× Basic |
| Harder text, pair of one kind | Two of the strongest kind you have fought. | 8 | only one ordinary kind logged |
| Harder text, pair | The two strongest hostiles you have fought, together. | 8 | strongest under 4× Basic |
| Hardest text, boss | The last boss you met, at its real strength. | 9 | most recent boss in the log, full hull |
| Hardest text, wing | Three of the strongest kind you have fought. No boss in the log yet. | 14 | no boss logged |
| Fit line | Your ship flies as fitted. | 5 | no trial |
| Trial line | Your ship flies with the Ion cannon Mk I in WEAPON-2, not bought. | 13 | the trial picked |
| Rules | No rewards and no costs. Nothing from a round is saved. | 11 | `pinned`, no save during a round |
| Buttons | Start round · Try in sim · Fly as fitted · Again · Done · End | 1-3 each | |
| SIM tag | SIM 0:07 / 3:00 End | 4 | the round's ticks / cap |
| Card titles | Beaten in 0:07 · Driven off in 0:40 · Ship disabled at 1:12 · Not beaten in 3:00 · Stopped at 0:03 | 3-4 | `SimOutcome` |
| Card kind | Basic · Scavenger swarm skiff | 4 | tier and line-up |
| Card facts | Shield damage taken · Hull damage taken · Damage per second · Accuracy · WEAPON-1 Autocannon Mk I · Peak heat · Heat lock-out · Power | 1-4 each | `simResult` |
| Accuracy, no rolled shots | No shots fired · Beams only: no shots to miss · Beams and missiles: no shots to miss | 3-6 | `cadenceTicks`, `missile` (src/domain/combat.ts rolls only shots) |
| Since | Since last round: 12 s faster · 20 less damage taken · DPS +6 | 11 | `sinceLast` |
| Trial note | Flown with the Ion cannon Mk I in WEAPON-2 on trial. Buy & fit pays this yard's price. | 17 | the Workshop's own offer for that slot |
| Buy button | Buy & fit · −1400 | 3 | the existing Workshop button |
| Refusal: trial not sold | Railgun Mk I is not sold here | 6 | `moduleShop` or owned |
| Refusal: trial slot | Ion cannon Mk I needs a weapon slot | 7 | `slotTakes` |
| Refusal: trial power | Power deficit: needs 80/72 | 4 | `evaluateFit` |
| Refusal while a round runs | Leave the sim first | 4 | `simCommand` (`sim-open`) |
| Lesson text (PIP) | Tap [[SIM]] to test this fit against ships you have fought. | 11 | §10 candidate, word for word |
| Lesson detail (PIP) | The yard's sim rig plays back my logs. Every ship we have met, at full strength. None of it is real. I checked twice. | 23 | §10 candidate, word for word |
| News: trial (PIP) | Trial fit. Not bought. I will remember the price for you. | 11 | §10 candidate; on Try in sim |
| News: round over (PIP) | Sim over. The damage was imaginary. | 6 | §10 candidate; every round's end |
| News: Hardest (PIP) | Hardest: the worst thing in my log. I kept it accurate. | 11 | §10 candidate; first Hardest round per session. Toast shows "Hardest: the worst thing in my log" (34 characters, the toast's limit); the whole line is voiced and is the toast's label |

## Jokes

- "None of it is real. I checked twice." (lesson detail). PIP's mode: literal diligence where reassurance would go. Kept from §10.
- "I will remember the price for you." (trial). PIP as a bookkeeper who cannot help himself. Kept.
- "The damage was imaginary." (round over). Deadpan. Kept.
- "I kept it accurate." (Hardest). Pride in a bad thing being exact. Kept.
- Four jokes in five PIP lines; all in the same mode (flat precision). Watch for T23 across the batch: these are spread across separate moments (lesson, trial, end of round, first Hardest once a session), never two in a row, so kept. Nothing else in the feature is meant to be funny; the card and buttons are controls and numbers.
- Added: none. Cut: none.

## Diagnosis (draft 1)

- Harder text, pair of one kind, draft: "The strongest hostile you have fought, two of them." The tag-on clause reads as an afterthought and mirrors nothing else on screen. Clarity, no T code. The Hardest wing line already says "Three of the strongest kind you have fought"; match it.
- Trial note, draft: "… on trial. Buying it costs the price here now." Hard to parse ("costs the price"). Clarity. The point is that Buy & fit charges the normal quote at this yard, nothing special for having tried it.
- "ships" for creatures: the log and the sim include creatures (the Comet Maw). The §10 lines say "ships"; the player-facing lines keep "ships" (PIP's and the lesson's words are the design's), and the plain UI uses "hostile". Owner question below.
- "my logs" (lesson detail) and "my log" (Hardest): both from §10. Kept as written; "logs" is the recordings, "log" the list. Not changed without the owner.
- "Damage taken" draft was one fact, "Shield 26/110 · Hull 0/250", which wrapped into three lines on the phone's narrow detail column. Split into two facts (layout, not wording).
- Accuracy draft said "Beams only: no shots to miss" whenever there were no rolled shots, including a round stopped before a single autocannon shot (seen in the Hardest capture). Wrong statement: fixed to say "No shots fired" when a gun that fires shots stayed quiet.
- Em dashes: none. The minus sign in "−1400" and "DPS −3" is the existing price convention. "×2" in line-ups matches the game's counts.
- `[[SIM]]` is a real button with that label. The tier names are the owner's words.
- Watchlist words: none.

## Surgical revision

| Before | After | Fixes |
|---|---|---|
| The strongest hostile you have fought, two of them. | Two of the strongest kind you have fought. | clarity; matches the Hardest wing line |
| … on trial. Buying it costs the price here now. | … on trial. Buy & fit pays this yard's price. | clarity |
| Damage taken: Shield 26/110 · Hull 0/250 | Shield damage taken: 26/110; Hull damage taken: 0/250 | fit in the phone's box |
| Accuracy: Beams only: no shots to miss (always, with no shots) | Accuracy: No shots fired (when a shot-firing gun stayed quiet) | a false statement |

All PIP lines and every other line kept word for word.

## Voice

PIP's five lines are voiced through the project's pipeline (`node tools/voice/pip-lines.ts`, `node tools/voice/render.ts --stale`, Whisper base.en ASR). Clips and ASR are recorded in `audio/provenance/voice.m5-voice-03.md` ("The battle sim's PIP lines"): `pipcard.lesson-sim` (WER 18.2%: "SIM" heard as "some", "fought" as "gone"), `pipcard.lesson-sim-why` (20.8%: "sim rig" as "simmering", "logs" as "lungs", "checked" as "check"), `pipnews.sim-trial` (9.1%: "bought" as "bot"), `pipnews.sim-over` (0%), `pipnews.sim-hardest` (0%). Not re-rolled. Nobody has listened to them.

## Pass checklist

- Load cards: done (PIP's card; no new speaker).
- Scene packet and context verified: done (tiers, caps and unlock from `src/domain/hostile-log.ts`; outcomes, tally and trial rules from `src/domain/sim.ts`; the shop list at Dock Nine from `content/sectors.json`; the toast limit from `src/application/hud-views.ts`).
- Purpose and layer A per surface: done (above).
- Jokes listed: done (four kept, none added or cut).
- Diagnosis with codes: done (clarity fixes; no T or A codes triggered; T23 checked across the batch).
- Surgical revision with kept lines: done.
- Automated release check: the narrative lint in the existing tests (em dashes, `[[ ]]` closed, page length) over `content/tutorial.json`; `tests/integration/sim.test.ts` (lesson text, toast fit, card words); `tests/unit/pip-voice.test.ts` (every PIP line has a clip); `npm run check`.
- Ids and links untouched: done (new ids only: `lesson.sim`, trigger `sim-at-yard`, target `sim`, clips `pipcard.lesson-sim`, `pipcard.lesson-sim-why`, `pipnews.sim-trial`, `pipnews.sim-over`, `pipnews.sim-hardest`).
- Rubric: N/A (UI labels and PIP's short lines, not a scene).
- Fit in the real box: done at 844x390 and 1280x720 (`docs/testing/evidence/m6-sim-01/`): the Workshop with SIM, the tier list and detail with a trial, the SIM tag in flight, both toasts, the result card (wraps on the phone, scrolls to Buy & fit), the locked note, and the lesson card. The lesson card with "Why?" open runs off the right edge on the phone; the existing extra-spots lesson does the same in the current build, so it is the coach's placement, not this text (reported separately).
- Owner review: not yet.
