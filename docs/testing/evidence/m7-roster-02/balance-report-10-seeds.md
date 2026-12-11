# Balance report (seeded agents)

Commit `95184f8`, content hash `cd81dbdc6416`. 10 seeds × 4 agents, 90 minutes of game time each (40 runs, 199 s of computer time). Produced by `node tools/balance/run.ts 10 90`; every run is in `runs.csv`.

**Read this first.** These are scripted pilots playing the real game through its commands at full attention: no dialogue, no exploring, no hesitation beyond a seeded reaction time. They measure what the systems allow, an upper bound on earning, not how a person paces. The masterplan says the same (§13.2): this finds balance problems, it does not prove pacing or fun.

Agents: **miner** (mines and sells at Dock Nine, climbs a ladder of upgrades and hulls), **contractor** (the same, taking raw-ore delivery jobs), **colonist** (claims the rock, refines, buys a mining and a cargo drone), **hunter** (stakes the claim so raiders come, then fights them). Seeds vary reaction time, favourite ore and how much hull a pilot will risk.

Values are median (10th–90th percentile) across seeds. Net worth is credits, the hold at reference price and every owned ship at the Dock Nine broker's price. Credits/hour is the gain in net worth over the first hour.

"Spot affordable" is the first minute the pilot is docked at a yard with a locked extra spot on the ship it flies and the fee in hand (M6-HARDPOINTS-02); only the hunter's plan buys one (the Kestrel's first spot, for its spare autocannon).

| Agent | Credits/hour, first 60 min | Net worth at 30 / 60 min | First sale (min) | First upgrade | Second ship | Medium hull | 18k+ hull | First drone | Spot affordable | First spot | Tows |
|---|---|---|---|---|---|---|---|---|---|---|---|
| miner | 20,282 (13,728–25,967) | 15,793 / 21,682 | 0.5 (0.5–0.9) | 0.5 (0.5–0.9) | 8.6 (6.1–10.3) · 9/10 runs | 16.9 (13.7–17.2) · 9/10 runs | 45 (41.8–52.7) · 9/10 runs | never · 0/10 runs | 0.5 (0.5–0.9) | never · 0/10 runs | 0 (0–0) |
| contractor | 28,107 (26,127–33,386) | 18,690 / 29,507 | 0.5 (0.5–0.9) | 0.5 (0.5–0.9) | 6.2 (6.1–7.6) | 13.2 (13–14.5) | 42.3 (36.9–42.8) | never · 0/10 runs | 0.5 (0.5–0.9) | never · 0/10 runs | 0 (0–0) |
| colonist | 34,483 (34,335–35,095) | 19,803 / 35,883 | 0.5 (0.5–0.5) | 0.5 (0.5–0.5) | never · 0/10 runs | never · 0/10 runs | never · 0/10 runs | 4.1 (4–4.1) | 0.5 (0.5–0.5) | never · 0/10 runs | 0 (0–0) |
| hunter | 2,086 (2,086–2,086) | 2,496 / 3,486 | 0.5 (0.5–0.5) | 0.5 (0.5–0.5) | never · 0/10 runs | never · 0/10 runs | never · 0/10 runs | never · 0/10 runs | 0.5 (0.5–0.5) | never · 0/10 runs | 0 (0–0) |

## Extra spots: first affordable, by hull flown (minutes, median of the runs that flew it)

| Agent | Hull | Runs | Minute |
|---|---|---|---|
| miner | union.kestrel | 10 | 0.5 (0.5–0.9) |
| miner | union.mole | 9 | 18 (14.5–18.3) |
| miner | union.dredger | 9 | 46.8 (43.8–56.9) |
| contractor | union.kestrel | 10 | 0.5 (0.5–0.9) |
| contractor | union.mole | 10 | 14.1 (13.9–15.4) |
| contractor | union.dredger | 10 | 45.2 (38.4–45.8) |
| colonist | union.kestrel | 10 | 0.5 (0.5–0.5) |
| hunter | union.kestrel | 10 | 0.5 (0.5–0.5) |

## Combat

| Agent | Enemy | Kills | Seconds to kill, median (10th–90th) |
|---|---|---|---|
| colonist | red-wake.skirmisher | 27 | 11 (10.5–11.7) |
| colonist | scavenger.gnat | 68 | 3.5 (3–4) |
| colonist | red-wake.runner | 31 | 12 (11.9–13) |
| hunter | red-wake.skirmisher | 40 | 9.5 (8.2–10) |
| hunter | scavenger.gnat | 40 | 2.1 (2–2.5) |
| hunter | red-wake.runner | 30 | 9.5 (9.3–10.5) |

## Where the money comes from (total over the run, median)

| Agent | Mining sales | Contracts | Bounties | Drone sales |
|---|---|---|---|---|
| miner | 74,353 | 0 | 0 | 0 |
| contractor | 77,803 | 4,890 | 0 | 0 |
| colonist | 38,433 | 0 | 3,450 | 11,665 |
| hunter | 606 | 0 | 3,440 | 0 |

