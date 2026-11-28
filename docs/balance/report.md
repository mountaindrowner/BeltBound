# Balance report (seeded agents)

Commit `57fe8be`, content hash `b55dd809530e`. 100 seeds × 4 agents, 90 minutes of game time each (400 runs, 83 s of computer time). Produced by `node tools/balance/run.ts 100 90`; every run is in `runs.csv`.

**Read this first.** These are scripted pilots playing the real game through its commands at full attention: no dialogue, no exploring, no hesitation beyond a seeded reaction time. They measure what the systems allow, an upper bound on earning, not how a person paces. The masterplan says the same (§13.2): this finds balance problems, it does not prove pacing or fun.

Agents: **miner** (mines and sells at Dock Nine, climbs a ladder of upgrades and hulls), **contractor** (the same, taking raw-ore delivery jobs), **colonist** (claims the rock, refines, buys a mining and a cargo drone), **hunter** (stakes the claim so raiders come, then fights them). Seeds vary reaction time, favourite ore and how much hull a pilot will risk.

Values are median (10th–90th percentile) across seeds. Net worth is credits, the hold at reference price and every owned ship at the Dock Nine broker's price. Credits/hour is the gain in net worth over the first hour.

| Agent | Credits/hour, first 60 min | Net worth at 30 / 60 min | First sale (min) | First upgrade | Second ship | Medium hull | 18k+ hull | First drone | Tows |
|---|---|---|---|---|---|---|---|---|---|
| miner | 20,937 (20,314–20,950) | 18,979 / 22,337 | 0.9 (0.5–0.9) | 0.9 (0.5–0.9) | 6.2 (5.9–9.4) | 15.4 (13.8–18.2) | 38 (36.1–41.2) | never · 0/100 runs | 0 (0–0) |
| contractor | 24,666 (23,435–26,410) | 23,822 / 26,066 | 0.9 (0.5–0.9) | 0.9 (0.5–0.9) | 5 (4.6–5.9) | 13 (11.3–14.8) | 33.7 (32.1–36.5) | never · 0/100 runs | 0 (0–0) |
| colonist | 38,436 (37,692–40,426) | 21,167 / 39,836 | 0.5 (0.5–0.5) | 0.5 (0.5–0.5) | never · 0/100 runs | never · 0/100 runs | never · 0/100 runs | 3.4 (3.3–3.6) | 0 (0–0) |
| hunter | 2,086 (2,086–2,086) | 2,496 / 3,486 | 0.5 (0.5–0.5) | 0.5 (0.5–0.5) | never · 0/100 runs | never · 0/100 runs | never · 0/100 runs | never · 0/100 runs | 0 (0–0) |

## Combat

| Agent | Enemy | Kills | Seconds to kill, median (10th–90th) |
|---|---|---|---|
| colonist | red-wake.skirmisher | 399 | 11.6 (11.1–12.7) |
| colonist | scavenger.gnat | 393 | 3.2 (2.9–4.2) |
| colonist | red-wake.runner | 296 | 22.1 (11.7–36.6) |
| hunter | red-wake.skirmisher | 400 | 11.4 (11.2–11.4) |
| hunter | scavenger.gnat | 400 | 3.6 (3.5–3.6) |
| hunter | red-wake.runner | 300 | 11.5 (11.5–11.5) |

## Where the money comes from (total over the run, median)

| Agent | Mining sales | Contracts | Bounties | Drone sales |
|---|---|---|---|---|
| miner | 48,179 | 0 | 0 | 0 |
| contractor | 44,403 | 5,770 | 0 | 0 |
| colonist | 41,065 | 0 | 3,440 | 10,069 |
| hunter | 606 | 0 | 3,440 | 0 |

