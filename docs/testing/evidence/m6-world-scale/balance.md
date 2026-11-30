# M6-WORLD-SCALE: balance before and after

`node tools/balance/run.ts 100 90` (100 seeds x 4 agents, 90 game minutes) on the 1ad4c85 tree (before) and on this branch (after: commit 606bcb0 plus the onboarding-yard content of the next commit, content hash `f2c0439d211d`; that report was not committed, `docs/balance/` is left as it was). Scripted pilots, not people: an upper bound on earning, not pacing.

| Agent | Credits/hour, first 60 min | Worth at 30 / 60 min | Second ship | Medium hull | 18k+ hull | First drone |
|---|---|---|---|---|---|---|
| miner, before | 20,748 (20,707–21,351) | 20,170 / 22,148 | 6.1 | 15.4 | 37.7 | — |
| miner, after | 31,753 (26,314–37,069) | 18,524 / 33,153 | 6.3 | 15.1 | 38.2 | — |
| contractor, before | 24,373 (23,970–27,093) | 23,565 / 25,773 | 4.9 | 12.8 | 34.5 | — |
| contractor, after | 27,321 (19,218–39,268) | 17,638 / 28,721 | 4.6 | 15.0 | 42.0 | — |
| colonist, before | 39,828 (38,395–40,635) | 21,239 / 41,228 | — | — | — | 3.4 |
| colonist, after | 39,715 (39,202–40,339) | 21,236 / 41,115 | — | — | — | 3.8 |
| hunter, before / after | 2,086 / 2,086 | 2,496 / 3,486 both | — | — | — | — |

Income mix (median totals over 90 minutes), before → after: miner mining 47,978 → 92,025; contractor mining 44,739 → 87,839 and contracts 5,770 → 2,910; colonist mining 41,042 → 42,730, drone sales 10,153 → 11,833; bounties unchanged (3,440). Tows: none in any run, before or after. Time to kill every raider: unchanged (skirmisher 12.3–12.5 s, gnat 3.2–3.5 s, runner 12.2–12.8 s).

**Reading it.**

- **The milestones barely move** (second ship, medium hull, the first 18k hull within a minute or two for the miner). The world got bigger, not slower to earn in: rocks are as dense round Dock Nine as before, and the agents mine within 1,400 of the station.
- **The miner's credits/hour went up by half. That is not a buff, it is the old sector running dry.** Before, Dock Nine held 101 rocks; a miner with a Dredger cut every one of them by about minute 45 and earned nothing more (seed 3: worth 22,751 from minute 45 to 90, flat). Now Dock Nine holds 437, and nobody empties it in 90 minutes. A person who never leaves Dock Nine can mine longer before it runs dry; rocks still regrow only when a sector is left for 15 minutes.
- **The contractor is slower to its big hull** (34.5 → 42 minutes; contract income halved): raw-ore delivery jobs often want an ore that is not near the station, and that ore is now twice as far away.
- **The colonist is unchanged** once the onboarding yard stayed by the station (first drone 3.4 → 3.8 minutes: the claim rock is twice as far from Dock Nine).

## Time to kill and boss fights (`node tools/balance/ttk.ts`)

Every duel is identical. The boss post moved to its doubled place in the Shale Belt with the pilot the same 1,100 from it, so the rocks round it differ; three boss rows moved a little:

| Boss | Loadout | Before | After |
|---|---|---|---|
| Comet Maw | ch4 Jackal AC+PL+ION | not beaten (27 overheats) | 12.2 min (21 overheats) |
| Comet Maw | ch5 Jackal AC+RAIL+ION sink+shield+armour | 5.6 min | 5.3 min |
| Glassmother | ch5 Jackal AC+AC+MSL sink+shield+armour | 4.0 min | 3.8 min |

## Chapter 5's haul (`tests/integration/chapter5.test.ts`, expedition clock minutes)

| Route | Before | After |
|---|---|---|
| Trip by trip, alone (the Mule) | 18.8 | 28.2 |
| Escort under the compact | 35.5 | 62.9 |
| The fleet | 9.3 | 13.3 |
| The specimens | 16.8 | 28.7 |
| The Maw fought | 5.3 | 5.6 |

The solo run is what set Mara's new 70-minute wager (x1.47 on 45, rounded up). The escort run now takes longer than the solo one because the scripted pilot waits for its pickets on every trip; it is not wagered on.
