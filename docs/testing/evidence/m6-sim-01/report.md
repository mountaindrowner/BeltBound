# M6-SIM-01: the battle sim in the Workshop

Status: **built, candidate.** Merged into `claude/optimistic-newton-c2ems9` (merge dc053d7 of branch commits 18787e3 and d72f757). **Save schema 30.** The lead wrote this report from the build agent's hand-off and looked at the phone trial sheet. Full write-up: STATUS, DECISIONS and `narrative/passes/2026-12-05-battle-sim.md`.

## Input
The owner, 2026-12-05:
> I would love it if we can build within the workshop … a battle sim where your ship can fight in a simulated arena against different enemies, basic, harder, and then harder, just so that we can try the weapons and stuff.

The design is in `docs/design/ship-builder.md` §10.

## What changed
- **SIM in the Workshop** at stations that sell hulls. It is disabled with "Opens after your first fight" until you have traded fire with something.
- **Opponents from PIP's log.** The log is the new `hostileLog` (schema 30): the kinds of hostile you have fought.
  - **Basic:** the weakest ordinary hostile.
  - **Harder:** the strongest, or a pair of them when the strongest is under 4× Basic's threat.
  - **Hardest:** the most recent boss met, at real stats; with no boss logged, three of the strongest kind.
  - Limits are 3:00, and 8:00 for Hardest.
- **A round** runs a sandbox copy of the state through the same simulation, in open Shale space with no rocks, raids or finds.
  - The real game pauses.
  - Every command except fight commands is refused with "Leave the sim first".
  - Boarding is allowed but captures nothing.
  - A lost round ends on the hit, before any tow.
  - The HUD shows a SIM tag with the clock and an End button.
- **Trial fit:** "Try in sim" on a Workshop offer (sold here or owned) flies it unbought.
- **Result card:**
  - The time to kill, or "Not beaten in 3:00".
  - Shield and hull damage, damage per second, accuracy, and damage per gun (missiles counted per rack).
  - Peak heat, lock-out seconds, power, and the change since your last round against that opponent (this session only).
  - After a trial, it ends with the ordinary Buy & fit at this yard's price. The sim never buys.
- **Code:**
  - Domain: `src/domain/hostile-log.ts` and `src/domain/sim.ts` (new). Combat hit events now carry damage per gun.
  - Application: `game.ts` hosts the round as a second state; `sim-view.ts` holds all the sim's words.
  - The Workshop UI, HUD tag and flight scene follow the round.
  - `tools/balance/ttk.ts` shares `postDuel`/`postBoss`; its output is byte-identical to before.
- **Save:** schema 30. The migration from v29 seeds the log from scripted fights the save shows were met, using the new fixture `save-v29-jackal-dock-nine-breaker-beaten-comet-maw-phase-two.json`.
- **PIP:** a lesson card pointing at SIM, plus three lines (trial, round over, first Hardest round). These are the §10 candidates word for word, voiced as 5 Kokoro clips.

## Evidence (`docs/testing/evidence/m6-sim-01/`)
- Production build at phone 844×390 (DPR 2) and PC 1280×720, from `node tools/qa/sim-capture.ts`.
- **Trial round** (9 steps each, with a sheet):
  - The Workshop with SIM, the ion cannon's Try in sim, and the tier pick.
  - The round flying with the SIM tag, then "Sim over. The damage was imaginary".
  - The card ("Beaten in 0:07"), Buy & fit −1,400, and the ion cannon fitted after buying.
- **Hardest:** the Breaker with its boss bar; stopping with End gives "Stopped at 0:03".
- **Locked**, and the lesson card.
- **The log:** the real state before and after each round differs only in `tick`. The real tick stood still while the arena ran 233 ticks.
- No console errors.
- **Lead's look at `phone-trial-sheet.png`:**
  - SIM sits under the ship.
  - The tier list names the opponents.
  - The trial line and PIP's line are in the detail.
  - The card's numbers read clearly.
  - Buy & fit charged 1,400 (20,000 → 18,600).

## Tests
- `tests/unit/hostile-log.test.ts` (18 tests).
- `tests/integration/sim.test.ts` (20 tests):
  - The real state is SHA-256 identical after a round of every tier.
  - Rounds are deterministic, and only fight commands are accepted.
  - A trial never charges, and Buy & fit charges the offer price.
  - Real commands are refused and the real tick pauses.
  - The v29 migration works.
- Ten existing tests were updated for schema 30's new field. No bound was loosened.

## Lead's verification on the merged branch
- `npm run art:compile`: exit 0.
- `npm run check`: exit 0 (102 files, 1,342 tests).
- `npm run build`: exit 0.
- `node tools/art/hardpoint-plan.ts --check`: agrees.

## Not verified
- Not on a device; `qa:capture` was not run. Nobody has played a round by hand.
- Nobody has listened to the clips. Whisper heard "SIM" as "some" and "sim rig" as "simmering" (WER 18.2% and 20.8%). They were not re-rolled.
- Tier feel. Headless, the test Jackal beat the gnat, the corvette and the Breaker. It lost to three corvettes and to every later boss.
- **A coach bug the agent found, not fixed here.** On an 844×390 phone, opening Why? on a Workshop lesson card pushes the card off the right edge. The existing extra-spots lesson does the same. The fault is in `src/ui/coach.ts` placement, and the lead takes it as a follow-up.

## Open for the owner (agent's questions with suggestions)
1. Pause the real game during a round? Suggested: yes.
2. Older saves start the log with only the boss and story fights they show, so Basic and Harder wait for the next fight. Is that acceptable? Suggested: yes.
3. Trial fit limited to modules sold here or owned? Suggested: yes.
4. Keep round results for this play session only? Suggested: yes.
5. Harder is a pair when the strongest is under 4× Basic. Keep that? Suggested: keep, and retune after play.
6. Creatures are in the log, but PIP says "ships". Keep "ships"? Suggested: keep for now.
7. PIP's Hardest line on the first Hardest round per session only? Suggested: yes.
8. Listen to and approve the five clips? Suggested: start with the two lesson clips.
9. Keep "sim rig … my logs" alongside "my log"? Suggested: keep.
