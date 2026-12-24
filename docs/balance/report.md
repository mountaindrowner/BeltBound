# Balance report (seeded agents)

Commit `35d0bc6`, content hash `aafb47206730`. 100 seeds × 4 agents, 90 minutes of game time each (400 runs, 2,391 s of computer time). Produced by `node tools/balance/run.ts 100 90`; every run is in `runs.csv`.

**Read this first.** These are scripted pilots playing the real game through its commands at full attention: no dialogue, no exploring, no hesitation beyond a seeded reaction time. They measure what the systems allow, an upper bound on earning, not how a person paces. The masterplan says the same (§13.2): this finds balance problems, it does not prove pacing or fun.

Agents: **miner** (mines and sells at Dock Nine, climbs a ladder of upgrades and hulls), **contractor** (the same, taking raw-ore delivery jobs), **colonist** (claims the rock, refines, buys a mining and a cargo drone), **hunter** (stakes the claim so raiders come, then fights them). Seeds vary reaction time, favourite ore and how much hull a pilot will risk.

Values are median (10th–90th percentile) across seeds. Net worth is credits, the hold at reference price and every owned ship at the Dock Nine broker's price. Credits/hour is the gain in net worth over the first hour.

"Spot affordable" is the first minute the pilot is docked at a yard with a locked extra spot on the ship it flies and the fee in hand (M6-HARDPOINTS-02); only the hunter's plan buys one (the Kestrel's first spot, for its spare autocannon).

| Agent | Credits/hour, first 60 min | Net worth at 30 / 60 min | First sale (min) | First upgrade | Second ship | Medium hull | 18k+ hull | First drone | Spot affordable | First spot | Tows |
|---|---|---|---|---|---|---|---|---|---|---|---|
| miner | 18,250 (3,197–25,817) | 14,761 / 19,650 | 0.5 (0.5–0.9) | 0.5 (0.5–0.9) | 8.5 (6.1–10.3) · 78/100 runs | 16.7 (13.8–17.3) · 78/100 runs | 45.2 (42.1–52.3) · 78/100 runs | never · 0/100 runs | 0.5 (0.5–0.9) | never · 0/100 runs | 0 (0–0) |
| contractor | 28,079 (26,479–32,676) | 18,862 / 29,479 | 0.5 (0.5–0.9) | 0.5 (0.5–0.9) | 6.2 (5.7–7.6) | 13.1 (12.7–14.6) | 41.8 (37.1–43) | never · 0/100 runs | 0.5 (0.5–0.9) | never · 0/100 runs | 0 (0–0) |
| colonist | 34,493 (34,353–35,123) | 19,789 / 35,893 | 0.5 (0.5–0.5) | 0.5 (0.5–0.5) | never · 0/100 runs | never · 0/100 runs | never · 0/100 runs | 4 (4–4.1) | 0.5 (0.5–0.5) | never · 0/100 runs | 0 (0–0) |
| hunter | 2,086 (2,086–2,086) | 2,496 / 3,486 | 0.5 (0.5–0.5) | 0.5 (0.5–0.5) | never · 0/100 runs | never · 0/100 runs | never · 0/100 runs | never · 0/100 runs | 0.5 (0.5–0.5) | never · 0/100 runs | 0 (0–0) |

## Extra spots: first affordable, by hull flown (minutes, median of the runs that flew it)

| Agent | Hull | Runs | Minute |
|---|---|---|---|
| miner | union.kestrel | 100 | 0.5 (0.5–0.9) |
| miner | union.mole | 78 | 17.7 (14.6–18.4) |
| miner | union.dredger | 78 | 47 (44–56.6) |
| contractor | union.kestrel | 100 | 0.5 (0.5–0.9) |
| contractor | union.mole | 100 | 14 (13.6–15.5) |
| contractor | union.dredger | 100 | 44.8 (38.6–45.7) |
| colonist | union.kestrel | 100 | 0.5 (0.5–0.5) |
| hunter | union.kestrel | 100 | 0.5 (0.5–0.5) |

## Combat

| Agent | Enemy | Kills | Seconds to kill, median (10th–90th) |
|---|---|---|---|
| colonist | red-wake.skirmisher | 260 | 11.1 (10.8–11.8) |
| colonist | scavenger.gnat | 708 | 3.5 (2.8–3.9) |
| colonist | red-wake.runner | 321 | 12.2 (11.2–13.2) |
| hunter | red-wake.skirmisher | 400 | 5.9 (5.5–6.4) |
| hunter | scavenger.gnat | 400 | 2.3 (2–2.6) |
| hunter | red-wake.runner | 300 | 6.2 (5.8–6.7) |

## Where the money comes from (total over the run, median)

| Agent | Mining sales | Contracts | Bounties | Drone sales |
|---|---|---|---|---|
| miner | 72,785 | 0 | 0 | 0 |
| contractor | 77,803 | 4,890 | 0 | 0 |
| colonist | 38,433 | 0 | 3,450 | 11,665 |
| hunter | 606 | 0 | 3,440 | 0 |

