# Stations larger, life round them, random encounters (M6-WORLD-02)

Owner, 2026-11-30 PC playtest (`docs/design/owner-feedback-2026-11-30.md`): *"Stations larger. More life around them: traffic, drones and ships that drift a little rather than being locked in place."* and *"Random encounters now and then, matched to the area and the player's strength."*

All art used is existing candidate art; nothing new was generated.

## 1. Stations drawn larger

| Rule | Value |
|---|---|
| Drawn size | every station at **2x** its sprite (`scale` in `content/sectors.json`, whole numbers only, so the pixel grid stays exact; nearest-neighbour) |
| Collision radius | the drawn size: doubled (Dock Nine 46 → 92) |
| Dock reach | as far past the hull as before (`dockRadius` grew by the same amount: Dock Nine 120 → 166); the loader now refuses a dock that leaves less than the widest hull (72) beyond the hull, so every ship can dock |
| Freeport | 192 → 200, so it keeps the widest dock ring in the Reach (its "flexible docking"; the reach past its hull 108 → 116) |
| Tows, cargo drones | leave the ship / wait on the station's apron: halfway between hull and dock edge, below the station (was 0.6 / 0.5 of the dock radius, which is now inside the larger hull) |
| Rock fields | unchanged: the generator keeps each station's 1x footprint, so no saved, authored or tested rock moved; a test checks no rock touches a larger station |

Owner question: 2x makes a station about 190 px of a 270 px tall view. A re-drawn larger station (more detail, not just bigger pixels) is the art ticket M6-ART-LIGHT-01; the scale is one number per station if 2x reads too big.

## 2. Traffic round the stations (render only)

`src/render/station-traffic.ts`, a pure function of the sector and the game tick: no game state, no collision, never selectable, a few sums per sprite a frame (about 15 sprites at a station with three gates).

- **Lanes:** a shuttle or hauler outbound and one inbound between the station and each of its nearest three gates, at 46 units/s, fading in at the gate (a jump) and out at the station (docking), with a slight sway.
- **Drones:** three work drones circling just outside the hull.
- **Berths:** two or three ships moored on the north side (the south is the player's apron), bobbing a pixel or two and swinging a little.
- **Reduce motion:** a still picture. Paused: everything holds.

## 3. Random encounters

`content/random-encounters.json` (loaded by `src/content/random-encounters.ts`), `src/domain/random-encounters.ts`, stepped in `stepWorld` after combat. Nothing new is saved for the schedule; it is derived from the game's seed (`state.rng`, fixed at the new game) and the tick.

**When.** Time is cut into 150 s windows. Each window rolls 50%; a window right after one that rolled stays quiet (the cooldown). So about one window in four holds one: **6 an hour of play at most, at least 210 s apart (median 513 s)**, and the same for every save of the same game.

**What, where.** The sector picks an entry by weight; the player's strength picks the lineup.

| Entry | Kind | Where | Weight | Tier 1 | Tier 2 | Tier 3 | Paid on beating the lead (on top of its bounty) |
|---|---|---|---|---|---|---|---|
| `encounter.random.raiders` | raiders | Anchor, Cinder, Drift, Kepler, Pale: **sectors without a station** | 4 | 2 scavenger skiffs | skirmisher + skiff | runner + skirmisher + missile raider | 80 / 150 / 400 Cr |
| `encounter.random.distress` | a trader in trouble | the same systems, any sector | 2 | 1 skiff | 2 skirmishers | runner + missile raider | 200 / 500 / 900 Cr |
| `encounter.random.salvage` | a salvage find | every system | 3 | a cargo pod: 90 Cr and 4 of the sector's commonest ore (any hold overflow paid at reference) | | | |
| `encounter.random.nacre-creature` | a creature | Nacre | 4 | 2 shardlings | a spore ray | armoured crawler + spore ray | spoils only |

Resulting rates (schedule only, 20 seeds x 2,000 windows): Dock Nine salvage 3.6/h, distress 2.4/h; Shale Belt raiders 2.7/h, salvage 2.0/h, distress 1.3/h; Nacre creature 3.5/h, salvage 2.6/h. Hostile ones then happen only if the moment allows (below), so fewer in practice.

**Strength** (points): hull class S 0, M 1, H 2, C 3; +1 per 25 nominal weapon DPS (up to 3); +1 per two chapters past the first. Tier 1 below 2 points, tier 2 from 2, tier 3 from 4. The starting Kestrel is tier 1; an M hull in chapter 3 is tier 2; an H hull in chapter 5 is tier 3.

**Never:** before the onboarding is over or during its replay; docked; in a fight (any hostile out, boarding, the autopilot at the wilds limit); during a set piece in the sector; within reach of an armed scripted post (its radius + 500 + 380); within 900 of a station's centre; out in the wilds band. **Hostiles only while raids are on** (from the first claim, or when a mission calls raids in): before that, a pilot meets finds, not raiders.

**Hostiles** are an ordinary raid out of schedule: the first ship of the lineup takes the lead slot (bounty, contracts, boarding and surrender as usual), the rest are its escorts and leave with it. The lead carries the mark `random:<entry>:<window>:<lineup>`, so the reward is paid once, on a kill or a capture. The raid timer carries on from there as after any raid.

**A find** drifts for 150 s at a point picked from the seed (inside the beacon net, 900 clear of stations, 300 clear of gates), with an amber ring and an edge marker; flying within 70 takes it aboard. One flag, `random.found.<window>`, remembers it and replaces the last one.

**A trader in trouble** is drawn (render only) near the player with its raiders behind it, limping sideways; once its raiders are gone it makes off and fades.

Lines are PIP's: `narrative/passes/2026-12-01-random-encounters.md`.

## Tuning knobs (all in `content/random-encounters.json`)

`windowSeconds` (150), `chancePermille` (500), `stationClearance` (900), `spawnDistance` (380), `findSeconds` (150), `pickupRadius` (70), the weights, lineups and rewards, and `strength`.

## Saves

No schema change. A random lead is saved like any lead hostile with its mark; the save codec now accepts the `random` group (older saves are unchanged and still valid). The find flag is an ordinary flag.
