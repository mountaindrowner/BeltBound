# Balance report (seeded agents)

Commit `7ce47b6` with the uncommitted branch `m6-hardpoints-02` working tree (the commit is written before the run), content hash `394118d6ecc5`. 20 seeds × 4 agents, 90 minutes of game time each (80 runs, 169 s of computer time). Produced by `node tools/balance/run.ts 20 90`; every run is in `runs.csv`.

**Read this first.** These are scripted pilots playing the real game through its commands at full attention: no dialogue, no exploring, no hesitation beyond a seeded reaction time. They measure what the systems allow, an upper bound on earning, not how a person paces. The masterplan says the same (§13.2): this finds balance problems, it does not prove pacing or fun.

Agents: **miner** (mines and sells at Dock Nine, climbs a ladder of upgrades and hulls), **contractor** (the same, taking raw-ore delivery jobs), **colonist** (claims the rock, refines, buys a mining and a cargo drone), **hunter** (stakes the claim so raiders come, then fights them). Seeds vary reaction time, favourite ore and how much hull a pilot will risk.

Values are median (10th–90th percentile) across seeds. Net worth is credits, the hold at reference price and every owned ship at the Dock Nine broker's price. Credits/hour is the gain in net worth over the first hour.

"Spot affordable" is the first minute the pilot is docked at a yard with a locked extra spot on the ship it flies and the fee in hand (M6-HARDPOINTS-02); only the hunter's plan buys one (the Kestrel's first spot, for its spare autocannon).

| Agent | Credits/hour, first 60 min | Net worth at 30 / 60 min | First sale (min) | First upgrade | Second ship | Medium hull | 18k+ hull | First drone | Spot affordable | First spot | Tows |
|---|---|---|---|---|---|---|---|---|---|---|---|
| miner | 31,433 (26,286–32,987) | 22,225 / 32,833 | 0.5 (0.5–0.8) | 0.5 (0.5–0.8) | 7.8 (6.1–8.3) | 13.7 (12.7–16.2) | 34.8 (33.3–43.5) | never · 0/20 runs | 0.5 (0.5–0.8) | never · 0/20 runs | 0 (0–0) |
| contractor | 32,418 (25,428–37,346) | 16,609 / 33,818 | 0.5 (0.5–0.8) | 0.5 (0.5–0.8) | 6.2 (5.9–7.3) | 13.3 (12.7–16.5) | 39.1 (33.2–46.5) | never · 0/20 runs | 0.5 (0.5–0.8) | never · 0/20 runs | 0 (0–0) |
| colonist | 37,848 (36,097–38,763) | 19,828 / 39,248 | 0.5 (0.4–0.5) | 0.5 (0.4–0.5) | never · 0/20 runs | never · 0/20 runs | never · 0/20 runs | 3.7 (3.6–3.8) | 0.5 (0.4–0.5) | never · 0/20 runs | 2 (0–3) |
| hunter | -374 (-822–1,446) | 824 / 1,026 | 0.5 (0.4–0.5) | 0.5 (0.4–0.5) | never · 0/20 runs | never · 0/20 runs | never · 0/20 runs | never · 0/20 runs | 0.5 (0.4–0.5) | 5.2 (5.1–46.7) · 9/20 runs | 0 (0–0) |

## Extra spots: first affordable, by hull flown (minutes, median of the runs that flew it)

| Agent | Hull | Runs | Minute |
|---|---|---|---|
| miner | union.kestrel | 20 | 0.5 (0.5–0.8) |
| miner | union.mole | 20 | 14.6 (13.5–17.4) |
| miner | union.dredger | 20 | 38.1 (36–45) |
| contractor | union.kestrel | 20 | 0.5 (0.5–0.8) |
| contractor | union.mole | 20 | 14.4 (13.5–17.7) |
| contractor | union.dredger | 20 | 40.5 (36.4–47.7) |
| colonist | union.kestrel | 20 | 0.5 (0.4–0.5) |
| hunter | union.kestrel | 20 | 0.5 (0.4–0.5) |

## Combat

| Agent | Enemy | Kills | Seconds to kill, median (10th–90th) |
|---|---|---|---|
| colonist | scavenger.gnat | 134 | 7.5 (3–10.5) |
| colonist | red-wake.skirmisher | 30 | 25.6 (14.1–52) |
| colonist | red-wake.runner | 4 | 22.5 (15.5–26.3) |
| hunter | red-wake.skirmisher | 39 | 10.3 (9.1–25.4) |
| hunter | scavenger.gnat | 78 | 3.3 (1.9–9.3) |
| hunter | red-wake.runner | 22 | 10.6 (9.3–11.1) |

## Where the money comes from (total over the run, median)

| Agent | Mining sales | Contracts | Bounties | Drone sales |
|---|---|---|---|---|
| miner | 87,593 | 0 | 0 | 0 |
| contractor | 81,079 | 700 | 0 | 0 |
| colonist | 43,576 | 0 | 1,420 | 11,833 |
| hunter | 606 | 0 | 830 | 0 |

