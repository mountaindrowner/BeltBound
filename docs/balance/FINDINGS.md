# Balance findings

## 2026-12-23 rerun (M7-COMBAT-FIXES)

Two changes: hostiles that broke off for docking, the safe zone or a boss's leash now come back once that clears (`src/domain/combat.ts`), and the time-to-kill harness's strafing pilot now brakes and holds inside its guns' range (`tools/balance/ttk.ts`). No enemy, weapon or price number changed.

**`npm run balance` (100 seeds, 90 minutes), before (`1ae645a`) and after (`0821b75`).** Same content hash (`a2115e482b6e`); each run took about 50 minutes on the shared machine. Everything is the same except the colonist's raider counts and its sales, which move by about 1%: raiders that broke off at Dock Nine now sometimes come back. Kills over 100 runs: skirmisher 264 → 260, gnat 699 → 708, runner 325 → 321. Kill times are unchanged (11.1, 3.4 → 3.5, 12.2 s). Colonist mining sales 38,428 → 38,433. The miner, contractor and hunter are identical. `report.md`, `runs.csv`, `worth-series.json` and `net-worth.svg` are the after run. The 2026-11-28 numbers below come from `57fe8be`, many tickets ago. The current report differs a lot from them (for example, the miner gets a second ship in only 78 of 100 runs, at a median 8.5 minutes, and the hunter kills a skirmisher in 5.9 s, not 11.4). That difference was already there before this ticket, and this ticket did not look into it.

**Strafing duels (`node tools/balance/ttk.ts --strafe`), before → after, the holding pilot in brackets.** These are the hulls with side thrusters (Needle, Shade).

| Fit | Missile raider (Sifter) | Shield frigate | Frigate's hit rate on the strafer |
|---|---|---|---|
| ch2 Needle AC+AC | 8.8 → 7.4 s [7.3] | won 40.0 s → lost at 40 s [lost at 32 s] | 14% → 68% [74%] |
| ch2 Needle AC+PL | 8.1 → 7.6 s [7.0] | won 46.7 s → lost at 36 s [lost at 32 s] | 19% → 68% [74%] |
| ch3 Shade AC+PL+PL | 5.9 → 5.2 s [4.8] | 26.5 → 26.1 s, hull and shield lost 11% → 54% [57%] | 22% → 70% [74%] |
| ch4 Shade AC+PL+ION | 7.4 → 6.3 s [6.1] | 31.5 → 30.9 s, 17% → 62% [65%] | 25% → 71% [73%] |
| ch6 Shade ION+ION+AC sink+shield+armour | 11.0 → 8.5 s [9.2] | 30.9 → 30.9 s, 3% → 30% [34%] | 29% → 69% [74%] |
| ch5 Shade PL+PL+PL sink+shield+armour | 5.6 → 5.1 s [4.8] | 19.6 → 19.9 s, 33% → 36% [40%] | 67% → 70% [74%] |

- Against the missile raider the strafing pilot used to be 0.1 to 1.8 s slower than the holding pilot. Now it is between 0.7 s faster and 0.6 s slower. The loss to the Sifter that M7-AI-FLIGHT recorded (Needle AC+AC) was measured on its own branch. On the merged branch, before this fix, the strafer already won, in 8.8 s.
- Against the skirmisher, gnat, runner and patrol corvette, kill times are the same or up to 1.8 s quicker than before. The strafer now takes a little more damage from the skirmisher and runner (5–12% lost, was 0–9%), because it stays in its guns' range instead of drifting out of the fight.
- **Why the shield frigate landed so few shots on the strafer (about 70% before M7-AI-FLIGHT, 14–32% after).** It was the test pilot, not the frigate.
  - The frigate circles at 70% of its 210 range, 147 units. The strafing pilot's hold ring sat 15 inside its shortest gun's range: 145 for an autocannon fit (160 − 15).
  - Since M7-AI-FLIGHT the frigate flies with momentum and keeps to its 147 circle. So after every kick the pilot was a few units outside its ring and went to full throttle, which it never braked.
  - It then chased round the frigate's circle at top speed. In one Needle duel, 61 of the frigate's 73 shots were fired while the pilot was chasing, at a mean of about 140 units a second across the frigate's line of fire. That is close to the 160 at which evasion is full, so the frigate's 75% accuracy fell to near the 25% floor.
  - Before M7-AI-FLIGHT the frigate slid on a fixed circle with no momentum, so the pilot reached its ring at once, braked and sat still. The frigate then hit it about 70% of the time.
  - Also, the pilot strafed only inside its ring, so against a frigate at 147 it hardly ever strafed.
  - With the new pilot the frigate lands 68–71% (74% on a pilot that never strafes). The two Needle fits now lose to it, as the holding pilot does; they won before only because the old pilot zig-zagged at full speed by accident.
- A strafe (one 110 u/s kick every 2.5 s) now takes off only a few points of hit rate against the frigate's 2.5 s of fire in each 4 s cycle. Whether the strafe should dodge more is a design question for the owner, not a number this ticket changes.

## Earlier: 2026-11-28

From the report of that date (100 seeds × 4 agents × 90 minutes, commit `57fe8be`; `report.md`, `runs.csv` and the chart now hold the 2026-12-23 run).

These pilots play the real game at full attention. A person will be slower; nobody has measured how much (the masterplan's pacing targets need human sessions). The gaps below are large enough to matter even after allowing for that.

### What the numbers say

1. **Progression is roughly ten times faster than the masterplan's campaign pacing for an attentive pilot.** Second ship at a median **5–6 minutes** (masterplan: hours 4–5); first medium hull at **13–15 minutes**; an 18k+ hull at **34–38 minutes** (masterplan: medium hulls typically 18–45k by the middle game). Early net-worth gain is **21–25k Cr per hour** for mining and contracting against the masterplan's **1.5–3k per hour** of mixed active play. Even a person at a quarter of the bot's pace would reach the second ship in under half an hour.
   - Why: the masterplan's own mining numbers (Kestrel ~2 units/s, 50 cargo) combined with rocks that start 260 units from Dock Nine, so a full run takes about a minute, where the masterplan expects "3–5 minutes including decisions"; and hull prices at the bottom of the masterplan's ranges.
   - The market already follows the masterplan formula exactly (scarcity clamped 0.70–1.55, 0.88/1.12 spreads, unit-by-unit slippage); dumping drives prices to the floor, which slows income but not enough.
2. **A colony with drones is the strongest path by far**: about **38k per hour** and still climbing at 90 minutes; first mining drone at a median **3.4 minutes**. The masterplan puts the first drone at hours 2–3.
3. **Combat is not a viable career.** A pirate hunter gains about **2k per hour**: raids come one at a time every eight minutes and pay 120–520 Cr. The masterplan wants combat/salvage to be a real route.
4. **Combat is not dangerous for an attentive pilot.** **0 tows in 400 runs.** The starter autocannon kills a skiff in about 3.5 s, a skirmisher in about 11 s, a runner in 11–37 s.
5. **Contracts add about a fifth** on top of mining (median 5.8k over 90 minutes for the contractor). They work as intended.
6. **The home field runs out.** An efficient miner exhausts Dock Nine in about 40–50 minutes; rocks only regrow after 15 minutes away (by design). Players are pushed to Shale Belt and Cinder, which is right; the bots do not follow, so numbers after ~50 minutes understate what is possible.

### Recommended tuning (owner decision: these change numbers the masterplan states)

| Lever | Proposal | Effect |
|---|---|---|
| Starter mining rate | Kestrel Mk I from 2.0 to 1.0 unit/s (masterplan says ~2) | runs closer to the masterplan's 3–5 minutes with decisions |
| Rock distance | Dock Nine `clearRadius` 260 → 450 | a little more flying per run; masterplan warns against lengthening travel to hit a quota, so modest only |
| Market recovery | implement the masterplan's stock normalisation over ~20 active minutes, with lower Dock Nine targets | selling steadily earns steadily; dumping stays capped |
| Hulls | move the early ladder to the top of the masterplan's ranges (sidegrade 5.5k, medium 25–45k) | second ship takes hours of mixed play, not minutes |
| Drones | mining drone 1,250 → 2,500 and a slower cycle; the drone bay needs a colony milestone | first drone around hour 2 |
| Combat | raids that grow with your colony; bounty contracts paying 2–3× the bounty; groups of skiffs; a real chance to lose cargo | combat becomes a route, and a risk |

Re-run `node tools/balance/run.ts 100 90` after any change; the report records commit and content hash so runs can be compared.
