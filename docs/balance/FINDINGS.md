# Balance findings (2026-11-28)

From `report.md` (100 seeds × 4 agents × 90 minutes, commit `57fe8be`). Chart: [net-worth.svg](net-worth.svg). Every run: `runs.csv`.

These pilots play the real game at full attention. A person will be slower; nobody has measured how much (the masterplan's pacing targets need human sessions). The gaps below are large enough to matter even after allowing for that.

## What the numbers say

1. **Progression is roughly ten times faster than the masterplan's campaign pacing for an attentive pilot.** Second ship at a median **5–6 minutes** (masterplan: hours 4–5); first medium hull at **13–15 minutes**; an 18k+ hull at **34–38 minutes** (masterplan: medium hulls typically 18–45k by the middle game). Early net-worth gain is **21–25k Cr per hour** for mining and contracting against the masterplan's **1.5–3k per hour** of mixed active play. Even a person at a quarter of the bot's pace would reach the second ship in under half an hour.
   - Why: the masterplan's own mining numbers (Kestrel ~2 units/s, 50 cargo) combined with rocks that start 260 units from Dock Nine, so a full run takes about a minute, where the masterplan expects "3–5 minutes including decisions"; and hull prices at the bottom of the masterplan's ranges.
   - The market already follows the masterplan formula exactly (scarcity clamped 0.70–1.55, 0.88/1.12 spreads, unit-by-unit slippage); dumping drives prices to the floor, which slows income but not enough.
2. **A colony with drones is the strongest path by far**: about **38k per hour** and still climbing at 90 minutes; first mining drone at a median **3.4 minutes**. The masterplan puts the first drone at hours 2–3.
3. **Combat is not a viable career.** A pirate hunter gains about **2k per hour**: raids come one at a time every eight minutes and pay 120–520 Cr. The masterplan wants combat/salvage to be a real route.
4. **Combat is not dangerous for an attentive pilot.** **0 tows in 400 runs.** The starter autocannon kills a skiff in about 3.5 s, a skirmisher in about 11 s, a runner in 11–37 s.
5. **Contracts add about a fifth** on top of mining (median 5.8k over 90 minutes for the contractor). They work as intended.
6. **The home field runs out.** An efficient miner exhausts Dock Nine in about 40–50 minutes; rocks only regrow after 15 minutes away (by design). Players are pushed to Shale Belt and Cinder, which is right; the bots do not follow, so numbers after ~50 minutes understate what is possible.

## Recommended tuning (owner decision: these change numbers the masterplan states)

| Lever | Proposal | Effect |
|---|---|---|
| Starter mining rate | Kestrel Mk I from 2.0 to 1.0 unit/s (masterplan says ~2) | runs closer to the masterplan's 3–5 minutes with decisions |
| Rock distance | Dock Nine `clearRadius` 260 → 450 | a little more flying per run; masterplan warns against lengthening travel to hit a quota, so modest only |
| Market recovery | implement the masterplan's stock normalisation over ~20 active minutes, with lower Dock Nine targets | selling steadily earns steadily; dumping stays capped |
| Hulls | move the early ladder to the top of the masterplan's ranges (sidegrade 5.5k, medium 25–45k) | second ship takes hours of mixed play, not minutes |
| Drones | mining drone 1,250 → 2,500 and a slower cycle; the drone bay needs a colony milestone | first drone around hour 2 |
| Combat | raids that grow with your colony; bounty contracts paying 2–3× the bounty; groups of skiffs; a real chance to lose cargo | combat becomes a route, and a risk |

Re-run `node tools/balance/run.ts 100 90` after any change; the report records commit and content hash so runs can be compared.
