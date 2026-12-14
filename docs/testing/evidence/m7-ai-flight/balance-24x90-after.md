# Balance report (seeded agents)

Commit `aiflight-final`, content hash `e69fd3d7853e`. 24 seeds × 4 agents, 90 minutes of game time each (96 runs, 339 s of computer time). Produced by `node tools/balance/run.ts 24 90`; every run is in `runs.csv`.

**Read this first.** These are scripted pilots playing the real game through its commands at full attention: no dialogue, no exploring, no hesitation beyond a seeded reaction time. They measure what the systems allow, an upper bound on earning, not how a person paces. The masterplan says the same (§13.2): this finds balance problems, it does not prove pacing or fun.

Agents: **miner** (mines and sells at Dock Nine, climbs a ladder of upgrades and hulls), **contractor** (the same, taking raw-ore delivery jobs), **colonist** (claims the rock, refines, buys a mining and a cargo drone), **hunter** (stakes the claim so raiders come, then fights them). Seeds vary reaction time, favourite ore and how much hull a pilot will risk.

Values are median (10th–90th percentile) across seeds. Net worth is credits, the hold at reference price and every owned ship at the Dock Nine broker's price. Credits/hour is the gain in net worth over the first hour.

"Spot affordable" is the first minute the pilot is docked at a yard with a locked extra spot on the ship it flies and the fee in hand (M6-HARDPOINTS-02); only the hunter's plan buys one (the Kestrel's first spot, for its spare autocannon).

| Agent | Credits/hour, first 60 min | Net worth at 30 / 60 min | First sale (min) | First upgrade | Second ship | Medium hull | 18k+ hull | First drone | Spot affordable | First spot | Tows |
|---|---|---|---|---|---|---|---|---|---|---|---|
| miner | 20,282 (13,728–25,967) | 14,761 / 21,682 | 0.5 (0.5–0.9) | 0.5 (0.5–0.9) | 8.4 (6.1–10.3) · 22/24 runs | 16.5 (13.9–17.3) · 22/24 runs | 45.4 (42.4–52.1) · 22/24 runs | never · 0/24 runs | 0.5 (0.5–0.9) | never · 0/24 runs | 0 (0–0) |
| contractor | 28,519 (26,427–33,312) | 19,117 / 29,919 | 0.5 (0.5–0.9) | 0.5 (0.5–0.9) | 6.2 (6.1–7.7) | 13.1 (12.8–14.6) | 41.5 (36.9–42.6) | never · 0/24 runs | 0.5 (0.5–0.9) | never · 0/24 runs | 0 (0–0) |
| colonist | 34,473 (34,383–35,053) | 19,817 / 35,873 | 0.5 (0.5–0.5) | 0.5 (0.5–0.5) | never · 0/24 runs | never · 0/24 runs | never · 0/24 runs | 4 (3.9–4.1) | 0.5 (0.5–0.5) | never · 0/24 runs | 0 (0–0) |
| hunter | 2,086 (2,086–2,086) | 2,496 / 3,486 | 0.5 (0.5–0.5) | 0.5 (0.5–0.5) | never · 0/24 runs | never · 0/24 runs | never · 0/24 runs | never · 0/24 runs | 0.5 (0.5–0.5) | never · 0/24 runs | 0 (0–0) |

## Extra spots: first affordable, by hull flown (minutes, median of the runs that flew it)

| Agent | Hull | Runs | Minute |
|---|---|---|---|
| miner | union.kestrel | 24 | 0.5 (0.5–0.9) |
| miner | union.mole | 22 | 17.5 (14.8–18.4) |
| miner | union.dredger | 22 | 47.3 (44.4–56.3) |
| contractor | union.kestrel | 24 | 0.5 (0.5–0.9) |
| contractor | union.mole | 24 | 14.1 (13.6–15.5) |
| contractor | union.dredger | 24 | 44.5 (38.4–45.7) |
| colonist | union.kestrel | 24 | 0.5 (0.5–0.5) |
| hunter | union.kestrel | 24 | 0.5 (0.5–0.5) |

## Combat

| Agent | Enemy | Kills | Seconds to kill, median (10th–90th) |
|---|---|---|---|
| colonist | red-wake.skirmisher | 61 | 11 (10.6–11.6) |
| colonist | scavenger.gnat | 168 | 3.5 (3–4.1) |
| colonist | red-wake.runner | 81 | 12 (11–13) |
| hunter | red-wake.skirmisher | 96 | 6 (5.8–6.4) |
| hunter | scavenger.gnat | 96 | 2.4 (2–2.7) |
| hunter | red-wake.runner | 72 | 6.1 (6–6.7) |

## Where the money comes from (total over the run, median)

| Agent | Mining sales | Contracts | Bounties | Drone sales |
|---|---|---|---|---|
| miner | 74,353 | 0 | 0 | 0 |
| contractor | 78,955 | 4,890 | 0 | 0 |
| colonist | 38,428 | 0 | 3,450 | 11,665 |
| hunter | 606 | 0 | 3,440 | 0 |

