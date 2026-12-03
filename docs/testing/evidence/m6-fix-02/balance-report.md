# Balance report (seeded agents)

> M6-FIX-02 copy: `npm run balance` on the M6-FIX-02 working tree (the commit line names its parent, `1ee68cd`; the content hash is this tree's). Not copied into `docs/balance/`. The differences from the committed report come from tickets since `57fe8be`: the agents' runs are byte-identical with and without this fix (16 runs compared).

Commit `1ee68cd`, content hash `db41511e8ebb`. 100 seeds × 4 agents, 90 minutes of game time each (400 runs, 1,321 s of computer time). Produced by `node tools/balance/run.ts 100 90`; every run is in `runs.csv`.

**Read this first.** These are scripted pilots playing the real game through its commands at full attention: no dialogue, no exploring, no hesitation beyond a seeded reaction time. They measure what the systems allow, an upper bound on earning, not how a person paces. The masterplan says the same (§13.2): this finds balance problems, it does not prove pacing or fun.

Agents: **miner** (mines and sells at Dock Nine, climbs a ladder of upgrades and hulls), **contractor** (the same, taking raw-ore delivery jobs), **colonist** (claims the rock, refines, buys a mining and a cargo drone), **hunter** (stakes the claim so raiders come, then fights them). Seeds vary reaction time, favourite ore and how much hull a pilot will risk.

Values are median (10th–90th percentile) across seeds. Net worth is credits, the hold at reference price and every owned ship at the Dock Nine broker's price. Credits/hour is the gain in net worth over the first hour.

| Agent | Credits/hour, first 60 min | Net worth at 30 / 60 min | First sale (min) | First upgrade | Second ship | Medium hull | 18k+ hull | First drone | Tows |
|---|---|---|---|---|---|---|---|---|---|
| miner | 33,273 (26,314–37,766) | 19,288 / 34,673 | 0.5 (0.5–0.8) | 0.5 (0.5–0.8) | 6.1 (5.1–7.3) | 14.9 (13.6–16.4) | 37.6 (35.9–42.3) | never · 0/100 runs | 0 (0–0) |
| contractor | 29,515 (19,457–40,518) | 17,688 / 30,915 | 0.5 (0.5–0.8) | 0.5 (0.5–0.8) | 4.4 (4.2–6.4) | 14.7 (13.1–15.7) | 41.4 (36–50) | never · 0/100 runs | 0 (0–0) |
| colonist | 36,684 (35,619–38,509) | 19,704 / 38,084 | 0.5 (0.5–0.5) | 0.5 (0.5–0.5) | never · 0/100 runs | never · 0/100 runs | never · 0/100 runs | 3.7 (3.6–3.8) | 2 (2–4) |
| hunter | -1,137 (-1,150–-394) | 846 / 263 | 0.5 (0.5–0.5) | 0.5 (0.5–0.5) | never · 0/100 runs | never · 0/100 runs | never · 0/100 runs | never · 0/100 runs | 0 (0–2) |

## Combat

| Agent | Enemy | Kills | Seconds to kill, median (10th–90th) |
|---|---|---|---|
| colonist | scavenger.gnat | 679 | 16.5 (8–22.1) |
| colonist | red-wake.skirmisher | 159 | 47.1 (15.7–60.5) |
| colonist | red-wake.runner | 1 | 18.5 (18.5–18.5) |
| hunter | scavenger.gnat | 244 | 21.3 (8.4–32.2) |
| hunter | red-wake.skirmisher | 62 | 48.9 (47.1–50.3) |

## Where the money comes from (total over the run, median)

| Agent | Mining sales | Contracts | Bounties | Drone sales |
|---|---|---|---|---|
| miner | 93,621 | 0 | 0 | 0 |
| contractor | 89,631 | 2,910 | 0 | 0 |
| colonist | 43,751 | 0 | 1,420 | 11,833 |
| hunter | 606 | 0 | 240 | 0 |

