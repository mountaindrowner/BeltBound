# Every sector doubled (M6-WORLD-SCALE)

Owner, 2026-11-30 PC playtest (`docs/design/owner-feedback-2026-11-30.md`, World; `docs/production/DECISIONS.md`, "Sector size: Double every sector now"): *"I'm at the top of a level. How long does it take for me to get to the bottom … about 23 seconds … I think it's too small … I'd like it if the whole map, each map was double the size. That'd be cool, because that means each map would have good content in it and plenty to explore."*

Every one of the 18 sectors is now twice as wide and twice as tall. Everything placed in a sector moved to the same place in the doubled sector; things that are one object kept their size; every range the game uses to decide what you can reach kept its reach. Speeds did not change, so crossing a sector takes about twice as long (Dock Nine top to bottom at full throttle in the starting Kestrel: 21.6 s before, 43.7 s after in the simulation; 21.7 s and 46.7 s in the built game). The space this made was filled with places of the kinds the game already has.

## 1. The scale rule, per kind

| Kind | Rule | Examples |
|---|---|---|
| **Positions** | x2 | stations, gates, contacts, claim sites, landmarks, fixed rocks, the start, cluster and clearing centres, vents, nests, mission reach points, scripted encounter posts, convoy paths, defended-zone wave origins, evasion-run start, waypoints and interceptor origins, band lanes (`at`) |
| **Places that sit against one object** | move with that object (its centre x2, the offset kept) | 1.3's three survey faces round the home rock; 2.2's two vent rims; 5.1's crossing point beside the Deep Core gate; the whole Silent Vault (below); Dock Nine's onboarding yard (below) |
| **Region radii** (areas made of open space or of many rocks) | x2 | rock clusters, clearings, the defended zone at the Ore Crown claim |
| **Rock counts** | x4 (twice the width, twice the height: the same density) | `field.count`, every cluster's `count` |
| **Object sizes** | unchanged | station, contact, claim and landmark collision radii, dock radii, claim sockets, vent radii (a vent is one feature), rock sizes |
| **Interaction ranges** | unchanged | mining range, docking, talking, managing a claim, jump range, scanner (600 passive, 1,500 pulse), weapons, point defence, lure, surrender, boarding, scripted engagement radii, leash margins, objective arrival radii, run waypoint radii and lock range, convoy escort and arrival radii, ambush spawn distance, threat safe radius and spawn distance, fauna wake, guard, heat and leash ranges |
| **Nests** | centre x2, **radius unchanged** | A nest's radius is the ring its creatures rest in, measured against their guard, heat and leash ranges, which are all kept; doubling it alone would have put resting rays at the edge of their own guard. (The brief listed nests with the regions; this is the one place it was decided the other way, on purpose.) |
| **Speeds** | unchanged | ships, hostiles, drones, missiles, bands. **One exception:** the Crown supply convoy (below) |
| **The wilds band** | unchanged | 400 deep past the beacon net, the wall 140 past that: it is a margin before the autopilot takes over, not a region |
| **Moving bands** (Pale) | lanes x2, cycle (`periodSeconds`, `offsetSeconds`) x2; width, speed, warning, burn unchanged | A band crosses twice the distance at the same speed, so its sweep takes twice as long; the cycle doubled with it so a band still sweeps for the same share of its cycle (otherwise the Tail Field's two bands overlapped). |
| **Abstract flight times** | x2 | fleet ships (`fleet.json` `travelSeconds`: same sector 20 → 40 s, per gate 40 → 80 s) and the trade dock shuttle (`sameSector` 20 → 40 s, `perGate` 40 → 80 s): the same flight at the same speed over twice the distance |
| **Timers that depended on distance** | scaled, each recorded below | the evasion run's interceptor launches, Mara's wager clock |
| **Everything else** | unchanged | fuel (one cell a lane jump, nothing inside a sector), tow fees (capped, not distance based), threat cadence in seconds, prices, yields, hull and damage |

**The Silent Vault** moved as one rigid body: its centre went from (900, -100) to (1800, -200) and everything that makes up the structure kept its offset from it: the Heart, the 18 pylons (820 out, three doorways), the seal, the three consoles and their alcoves, the sentries, the Nave, the two side-door clearings and the west threshold. Scaling it would have doubled the gaps between pylons and turned the walls into a sieve. The causeway from the gate doubled like any other open water, so a new clearing, *Causeway, east*, joins its end to the vault's threshold again.

**Dock Nine's onboarding yard** moved with the station ((0, -40) to (0, -80)), every offset from it kept: the new-game start, the first rock, Brrk's ship, Mara's tug and 1.1's three calibration buoys. Doubled, the first screen of the game was empty space (the station, the first rock and Brrk all off screen; `minimap-*.png` shows it put back). The rest of Dock Nine, the claim rock and the Tallow included, doubled.

The mechanical part was done by a one-shot script that rewrote only the numbers it changed, in place (so every file kept its formatting) and printed every change (777 numbers). It is kept with the hand-back, not in `tools/`: run twice it would double the world again.

## 2. Rock fields and performance

Same density everywhere: 2,690 rocks across the Reach before, 10,757 after the doubling, 11,509 with the new clusters (most in one sector: the Tail Field, 1,020; the save keeps at most 2,000 a sector). Every rock a sector asks for is placed (`tests/integration/world-scale.test.ts`). The rock look rule (`rockForm`, a hash of the seed and the rock id) is untouched.

| Measure | Before | After |
|---|---|---|
| Simulation, one tick, one sector (Node, laptop class) | 0.024–0.037 ms | 0.058–0.064 ms |
| Laying out a sector's rocks on first arrival | 0.2–2.6 ms | 1.4–25 ms (once per sector; the Tail Field is the most) |
| A save with every sector visited (all rock fields stored) | 414 KB, encode 2 ms, decode 18 ms | 1,757 KB, encode 8 ms, decode 40 ms (the payload limit is 3,906 KB) |
| Browser frame, Shale Belt's big cluster (headless Chromium, software GL; not a device) | 178 rocks; frame 16.7 ms; draw 0.23–0.26 ms | 752 rocks; frame 16.7 ms; draw 0.37–0.39 ms (`docs/testing/evidence/m6-world-scale/frames.md`) |

Every rock is a Phaser image whether on screen or not (as before); the minimap and the chart draw every rock of the sector. A save holding every sector's fields is 45% of the payload limit: if more sectors or denser fields come, saves should stop storing rocks nobody has touched.

## 3. Filling the space

Doubling alone would have left points up to 4,540 units from anything authored. With the places below no point of any beacon net lies more than 2,800 from a station, gate, contact, claim, landmark, cluster, clearing, vent or nest (checked in `world-scale.test.ts`). All are existing kinds; no new mechanic, sprite or rule. Salvage is modest (60–240 Cr and a few units of the sector's own goods); new clusters are 110–160% yield, never relic stone.

| Sector | Rock cluster | Salvage cache / derelict | Scenic point |
|---|---|---|---|
| Dock Nine | Grey Scatter (silicate, ferrite) | Dropped cargo pallet (120 Cr, 6 ferrite plates) | Dock Nine approach buoy |
| Shale Belt | Flint Run (silicate, copper) | Dredger Grindstone (180 Cr, 18 silicate) | Belt survey stake |
| Hollow-17 | Rime Shards (ice, silicate) | Ice tender Slush (120 Cr, 20 water ice) | Hollow-17 dish |
| Foundry Exchange | Clinker Field (ferrite, copper) | Spilled ladle (100 Cr, 8 plates); scrap tug Owed Favour (80 Cr, 10 copper) | — |
| Ember Ring | Cinder Cap (copper, ferrite) | Vent-watcher probe (160 Cr, 6 coolant); Abandoned kiln (60 Cr, 10 glass) | — |
| Slag Fields | Cold Slag (ferrite, silicate) | Hauler Last Pour (200 Cr, 12 plates) | Slag chimney |
| Freeport | Berth Tailings (carbon, silicate) | Lifeboat Ninth Chance (140 Cr, 2 fuel cells) | Freeport hoarding; a clearing at the Pale lane's mouth |
| Broken Armada | Hull Shards (carbon, ferrite) | Pinnace Rounding Error (240 Cr, 4 quartz) | Graveyard marker (both charted by Vess's manifest with the rest) |
| Glass Shoal | Prism Flats (quartz, silicate) | Bell-ship Overtone (200 Cr, 8 quartz) | Glare mirror |
| Narrow Crossing | Toll Tailings (nickel, ferrite) | Scow Short Weight (150 Cr, 10 nickel) | East toll pylon |
| Helix Gate | Mirror Dust (nickel, silicate) | Repossessed courier (180 Cr, 8 nickel) | Mirror array Nine |
| Ore Crown | Crown Foothills (nickel, ice) | Prospector Mild Interest (160 Cr, 10 nickel) | Third filing |
| Comet Approach | Frost Trail (ice, volatile ice) | Pilgrim skiff Small Hours (140 Cr, 16 water ice) | Procession lamp |
| Tail Field | Rime Veil (volatile ice, ice) | Ice sledge Second Helping (200 Cr, 8 xenon) | Lost Choir buoy |
| Deep Core | Cold Shoulder (volatile ice, xenon, nickel) | Ice hopper Overreach (220 Cr, 14 volatile ice) | Sounding rod |
| Farwatch Lab | Pale Silt (ice, silicate) | Lab supply cache (100 Cr, 8 coolant) | Moult ring (Farwatch keeps its three survey buoys) |
| Nursery | Shell Drift (carbon, silicate) | Poacher skiff Butterfingers (90 Cr, 10 biomass) | Nursery buoy South |
| Silent Vault | Black Glass (quartz, silicate, carbon) | Pilgrim Unreturned (200 Cr, 6 quartz) | Toppled pylon; *Causeway, east* (clearing) |

All new landmark text is candidate copy, written in the existing voice; the sprites are existing candidate art.

## 4. Timers, set pieces, fuel and balance

| What | Before | After | Why |
|---|---|---|---|
| Evasion run (4.3) interceptor launches | 6, 10, 15, 20, 26 s | 12, 20, 30, 40, 52 s | They launch from twice as far onto a route twice as long; the starter Kestrel flying the line still escapes (lock climbs past 30%, never fills) |
| Crown supply convoy speed (4.2) | 38 | **76** | The one speed changed. At 38 on the doubled path the freighters spent twice as long under the first ambush: a passive escort lost all three (it arrived with two before). At 76 the run takes the same 83 s and ends the same way (two arrive). A convoy is a set piece whose length is its difficulty. |
| Mara's wager clock (5.2) | 45 min (2,700 s) | 70 min (4,200 s) | Measured: the solo hauling run (`chapter5.test.ts`, "trips") took 18.8 expedition minutes before and 27.7 after (x1.47); 45 x 1.47 = 66, rounded up to 70. Her two dialogues and the event text say seventy. Auntie Ool's route call, Kade's call, the skimmers and Rill's broadcast keep their times (story beats, not deadlines). |
| Band cycles (5.1/5.2) | 140–160 s | 280–320 s | See the rule above |
| Fleet and shuttle flight | 20 s a sector, 40 s a gate | 40 s, 80 s | See the rule above |
| Fuel | one cell a lane jump | the same | Nothing inside a sector costs fuel |
| Tow | fee capped at 300 Cr (a tenth of credits) | the same | Not distance based |
| Threat cadence | first raid 200–420 s, then every 420–720 s | the same | Raids per minute of flying unchanged; a trip twice as long sees about twice the raids |
| Mission time estimates (`minutes`) | | unchanged | Estimates shown in the journal, not timers; not re-measured (no human play) |

**Balance harness** (`node tools/balance/run.ts 100 90`, 100 seeds x 4 agents, 90 game minutes) and **TTK** (`node tools/balance/ttk.ts`, the boss post moved to (-2400, 600) in the doubled Shale Belt with the pilot 1,100 west of it as before): the before and after tables are in `docs/testing/evidence/m6-world-scale/balance.md`. In short: the upgrade milestones barely move; the miner earns half as much again per hour only because old Dock Nine (101 rocks) ran dry by minute 45 and new Dock Nine (437) does not; the contractor reaches its first 18k hull later (34.5 → 42 min) because contract ore is often far from the station; the colonist is unchanged; no tows; every time to kill unchanged.

## 5. Saves: schema 22

`src/application/save-codec.ts`, `migrateV21toV22`. No new field; the migration moves a v21 world into the doubled one:

- The ship goes to the same place in the doubled sector (`scaledPointV22`: inside the beacon net a point doubles; past it, in the wilds band, it keeps its depth past the net, since the band did not grow).
- Everything flying round it in that sector keeps its offset from the ship: the lead hostile and the wing, convoy freighters, missiles in flight, hired escorts. A fight, a boarding link, a missile on its way or an escort's formation carries on exactly as saved.
- Things tied to authored places go to the same place in the doubled sector: colony drones and armed encounter posts (their engagement radius is a range and stays).
- Every rock field the save holds (the current sector and every parked one) is laid out afresh from the doubled content. Doubling the old rocks would have left every visited sector at a quarter of its density for good. What a pilot loses is how far some rocks had been mined (they grow back after 15 minutes away anyway); a knocked meteoroid is home. The target, the mining beam, a deep scan, scanned yields and each drone's rock let go of any rock id, so nothing points at a different rock under an old id; a drone picks the nearest rock again.

Fixture `tests/fixtures/save-v21-crossing-convoy-ambush-loose-meteoroid.json`, written by the 1ad4c85 build's own code: a claim at Dock Nine with a mining drone outbound (parked sector), the Crown convoy under escort in the Narrow Crossing with its first ambush's two raiders out, the marked Jackal's post armed in the Glass Shoal, a meteoroid knocked loose, the ship coasting. `world-scale.test.ts` checks it loads with every rule above, everything else exactly as written, plays on and round-trips; and the older fixtures (v5, v15, v16, v18, v19, v20) now load into the doubled world by the same rule.

## Not verified

- Nobody has flown the doubled sectors. Whether 44–80 s to cross a sector feels like "plenty to explore" or like a long commute is the owner's call.
- `tools/qa/capture.ts` was updated by the same rule (unverified; no approved run).
- Frame timing is headless Chromium on a server, not a phone.
