# Ship builder v2: frames, couplers and trade-offs (design paper)

Status: **design deep dive in progress (owner, 2026-12-05)**. Ticket D-SHIPBUILDER-02, lead's proposal, 2026-12-05. **Everything here is a proposal.** Nothing is built, and nothing will be until the owner approves this paper. Building starts after M6-HARDPOINTS-04 ("guns sit on the hull") is finished.

- Research behind it: `docs/design/ship-builder-research.md` (Starfield, Armored Core VI and eleven others, with sources).
- The owner's words: `docs/design/owner-feedback-2026-12-05.md`.
- Player-facing names in this paper (part names, button labels, PIP's lines) are **candidates** for the owner, not final text.

## The owner's brief, in short

The full message is in the owner-feedback file. The points this paper answers:

- Ships are **modular** and **customisable**, with parts that have **logic**. "Complexity should be light."
- **Two ways to a ship:** build your own, or buy "cool ships that you can't build, that have their own inherent advantages".
- **Armored Core trade-offs:** mobility against a thousand rockets, stability against speed, armour and shields for close work, ramming, or getting close enough to **penetrate the hull and send in the boarding party**.
- **Starfield logic:** "if you're going to add another portion, it needs a coupler". No stacking of fuselages, no 50 chassis, no 200 rockets. "The core still can only provide so much power."
- **Mid-tier sci-fi:** it must make sense and feel cool, but not engineering-exact (no core that "only produces 8.9 gigawatts of power in this one specific thing").
- Customise speed, storage, guns, "tactical or industrial" kit, and **access points**.
- Earlier rules that still hold: parts dock magnetically, balanced, intentional, flush and symmetrical; guns on top or on solid areas fire all round, edge guns are side guns; extra hardpoints are bought at a yard, with half the fee back on resale.
- **Later the same day:** build inside the **Workshop**, and a **battle sim** to try weapons against basic, harder and hardest opponents.

## Changes from v1

v1 of this paper (earlier on 2026-12-05) was parked by the owner ("Not yet. Later. Maybe. Eventually."). The owner's 2026-12-05 message reopens it. What v2 keeps and changes:

- **Kept from v1:**
  - the fixed core you grow around;
  - a build box of about one class step, with capitals not buildable;
  - connectors by type and size, and the chain to the core;
  - mass against thrust;
  - per-maker part kits authored as recipes;
  - 3-zone paint as a palette swap;
  - a runtime composite with arcs cast from it;
  - the extra spots;
  - the order: mock-up page first.
- **New in v2:**
  - **couplers** as real parts;
  - the "midsections join the core only" rule against fuselage stacking;
  - a **frame load limit** (Armored Core's leg load);
  - **power as whole pips**;
  - three frame types (light, standard, heavy);
  - **signature ships** that can't be built, with all 31 hulls sorted;
  - seven worked archetype builds, including the **boarder**;
  - a **build draft** applied in one command;
  - the **Workshop Build mode** and the **battle sim**.
- **Answers to v1's five questions:**
  - Q1 "core stays" and Q2 "about one class step" are carried into v2's questions 1 and 2.
  - Q3 "where parts come from" and Q4 "mixing makers" become question 6.
  - Q5 "when" becomes question 8.
  - The owner's answer to all five on v1 was "later". This message is the "later".

## 1. Pillars

1. **Light complexity, real trade-offs.** Three numbers decide every build: **power** (pips), **mass** (tonnes) and the **frame's load**. Each part moves one or two of them. Like Armored Core, an illegal build can't launch, and inside the limits weight trades smoothly against speed.
2. **Logic you can say aloud.** Every rule is a sentence a player could guess:
   - "a bay needs a coupler";
   - "wings carry pylons, pylons carry guns";
   - "a midsection only joins the core";
   - "everything chains back to the cockpit".

   This is Starfield's strength, without its loose parts or 3D camera.
3. **Not a sandbox.** Parts go only on lit connectors. Each class has a build box and hard caps: sections, guns, bays, mining slots and how much cargo it may add.
4. **Mid-tier sci-fi.** Parts look engineered: flanges, collars, bolted plates and a vent where heat goes. Numbers are whole and few.
5. **Balanced and flush (owner).**
   - Parts dock magnetically onto connectors that sit on whole pixels, flush with the hull edge.
   - Side parts always come in matched pairs.
   - Centre-line parts sit on the axis.
6. **Phone first.** The builder is a mode of the Workshop. You tap a glowing connector, pick from a tray that only shows what fits, and the stat chips show old→new. There is undo, and no free dragging.

## 2. Two paths to a ship

- **Buildable frames** (13 hulls): production ships on a maker's standard frame. You grow them with parts at a yard.
- **Signature ships** (18 hulls): one-off, alien, legacy, living or capital ships. Their shape is fixed:
  - they take modules, their own extra spots and paint, but no parts;
  - each has an advantage no build in its class can reach, either in today's numbers or as a proposed trait;
  - you buy, capture, recover or earn them.

**The test used to sort them:**
1. Is it a maker's production model on a standard frame, with a symmetric core that sections could grow from?
2. Is its role one of the archetypes?
3. Can a build in its class not copy what makes it special?

Yes, yes and no means a **frame**. Anything with a special trait, alien or legacy tech, a living hull, capital size, or capture or story-only acquisition means **signature**.

Each frame's **type** works like Armored Core's legs:
- **light**: fast, low load;
- **standard**;
- **heavy**: slow, high load.

### Buildable frames (13)

| Hull | Class | Maker | Type | Why a frame |
|---|---|---|---|---|
| Kestrel | S | Union Works | standard | The inherited starter on Union's square core: the pilot frame. Growing it is the "little junker to fleet" heart the owner named (owner feedback 2026-12-04). |
| Pipit | S | Vela | light | "Courier on the standard frame" (its own text). A light, fast base. |
| Burro | S | Union Works | heavy | "Standard cages around a standard cockpit": built to take bays. |
| Needle | S | Vela | light | A production light fighter, 2 guns + 4 spots: the interceptor base. |
| Mole | M | Union Works | standard | "The usual next step up from a Kestrel": the Kestrel's design line, one size up. |
| Lantern | M | Vela | light | Survey frame with a sensor mast: a utility base. |
| Mule | M | Union Works | heavy | "Rows of standard cages on a long spine": the freighter base. |
| Sifter | M | Ragline | standard | "Built from other people's ships, and proud of it": Ragline's salvage base, where mixed parts belong. |
| Jackal | M | Ragline | standard | The Red Wake raider and the masterplan's "boarding raider": the boarder base. |
| Tern | M | Helix Forge | standard | "A production model on the standard frame": the brawler and escort base. |
| Dredger | H | Union Works | heavy | Deep miner, "two cutters on a forward rig and bunkers": the miner and artillery base. |
| Hammerhead | H | Union Works | heavy | Industrial cutter, the heavy unlock at the end of chapter 5. |
| Nomad | H | Vela | standard | Expedition cruiser with "a long cargo spine": the long-haul base. |

Union Works has 6 frames, Vela 4, Ragline 2 and Helix 1, so **three maker kits (Union, Vela, Ragline) cover 12 of the 13 frames**.

Jackal and Sifter are lopsided cores (mirror match 0.73 and 0.71, M6-HARDPOINTS-01). Their **connectors** are still placed in mirrored pairs or on the axis, so the parts stay balanced; the lopsidedness belongs to the core's own art.

### Signature ships (18)

"Today" is checked against `content/hulls.json` and the class caps in §5. A "proposed trait" is new and needs the owner's approval.

| Hull | Class | Its advantage no build can copy | Proposed trait (new rule) | How you get it |
|---|---|---|---|---|
| Gnat | S | Smallest target in the game (radius 9; accuracy reads target size); three guns on a Small for 1,800 Cr | none | capture only |
| Shade | M | 174 speed with strafe; a built Medium tops out near 170 (speed cap ×1.2 on the Lantern's 142) | none | capture or broker |
| Wasp | M | 5 built-in guns + 4 spots = 9 gun mounts, and 182 speed; a built Medium stops at 8 mounts | none | Helix yards |
| Osprey | M | 27 pips and 5 utility slots on a Medium; the best built Medium reaches 25 pips (Tern 22 + hot core) | open drone bays: one escort drone (waits for the drone design language, M6-SHIP-MOD) | Tessel yards |
| Manta | M | 360 shield and strafe on a Medium; the best built Medium reaches 310 | none (a living wing: nothing bolts on) | chapter 6 blueprint |
| Atlas | H | 580 cargo at 67 speed, with its whole load free | **Klykk arms**: cargo held in the arms is never lost to an emergency tow (today 10% of raw cargo is lost, `disableShip` in `src/domain/combat.ts`) | Klykk yards |
| Hearth | H | 6 guns + 480 cargo + 5 utility slots on a Heavy | **refinery aboard**: refine ore in flight (not built today) | Glubbi yards |
| Titan | H | 850 cargo and 4 excavation tools; a built Heavy can at most double its hold (Hammerhead 400 → 800) | none | Union yards (125k) |
| Specter | H | Radius 24, the smallest Heavy (the others are 28–42), so it is the hardest Heavy to hit; 4 all-round turrets | low signature: noticed later (stealth not built) | Helix yards |
| Bastion | H | Hull 760 and five gun batteries; the "forward shield projector" | **shield projector**: a shield field that covers an ally or convoy ship behind it (the colony shield array's rule, `src/domain/defence.ts`, on a ship) | Helix yards |
| Chimera | H | The ram prow and harpoon booms are built in; 500 shield | built-in ram stronger than any ram prow part (§3); harpoon later | capture (Kade's Breaker) or broker |
| Reliquary | H | 650 shield, the highest below capitals; 6 utility slots; Meridian parts nobody alive can make | none | vault wreck or broker |
| Leviathan | C | 8 gun mounts + 4 spots on an armoured spine; capitals are outside the builder | none | capture (Crownbreaker) or broker |
| Forge Ark | C | 1,200 cargo, 3 tools, "a fabrication bay on a flying deck" | the parts fabricator: makes parts from materials (late game) | project contract |
| Mothership | C | 7 utility slots, "rows of open launch bays" | drone wing (with the drone design language) | Tessel yards |
| Dominion | C | 10 gun mounts + 4 spots, 2,100 hull | none | Helix yards |
| Worldbreaker | C | 1,800 cargo, 4 excavation tools | none | story (Heart schematic) |
| Meridian One | C | 1,400 shield, 8 guns, older than the Reach | none | story, final chapter |

Why capitals are all signature: they exceed every build box, they carry the story and the boss fights, and the masterplan caps them at a handful per zone. The 10 extra hull recipes already in `art/recipes/hulls/` (Bell, Bloom, Cuttle, Jellyjar, Murmur, Palisade, Rookery, Sporelight, Thread, Vow) are not in `content/hulls.json` yet. When they arrive, each gets sorted by the same test.

## 3. The core and the part families

**Parts and modules are different things.**
- **Parts** give the ship its shape, its connectors, its mass and its slots. You see every part.
- **Modules** are today's 18 (guns, lasers, shields, armour tiles, pods and so on, with their editions). They still fill slots in the Workshop exactly as now.

A wing is a part; the railgun on its pylon is a module. This keeps the 42-entry module catalogue and the Workshop's fitting rules (`evaluateFit`) as they are.

| Family | Connector | Job | Trade-off |
|---|---|---|---|
| **Core (cockpit + chassis)** | (it is the frame) | The hull you bought: identity, built-in slots, extra spots, base hull, shield, cargo and speed. Everything chains to it. Can't be swapped or removed | Its load limit and connectors cap what can grow |
| **Power core (reactor)** | core socket (one, inside) | Sets the pips. Stock (the frame's own), **hot core** (+25% pips, cooling −20%), **armoured core** (+15% pips, + hull) | Mass and price; the hot core makes everything run hotter |
| **Booster pair** | rear (pair) | + thrust: speed and turn back | Draws pips; mass; a bright plume |
| **Coupler** | spine | Joins a section to the core or to a midsection. The collar every section needs | A little mass and money; uses up the connector |
| **Midsection** | spine, **on the core only** | Longer body: + hull, and its own side pair, top connector and aft spine | Heavy; counts as a section |
| **Cargo bay** | spine end | + cargo; carries a side pair and the stern | Mass; counts as a section and a bay |
| **Ore hopper** | spine end | More capacity than a bay, raw ore only | Ore only; counts as a section and a bay |
| **Boarding bay** | spine end (M, H) | + boarding strength; holds the boarding team and 2 or 4 boarding charges outside the hold | Draws a pip; a section and a bay, so less room for cargo |
| **Cargo pod pair** | side (pair) | + cargo without a section | Uses the side pair a wing or armour could have |
| **Gun wing pair** | side (pair) | Two **pylons** of its size; each pylon is a side mount (port or starboard) for a gun of that size or smaller | Width (a bigger target), mass |
| **Turret ring** | top | One turret mount (all round, like a top extra spot) | Mass; tops are few |
| **Cutter fork** | nose | + 1 mining slot with its own emitter, fixed forward | Takes the nose (no clamp, no ram) |
| **Armour skirt pair** | side (pair) | + hull, + armour | Heavy: the brawler's price is speed |
| **Shield mast** | top | + shield capacity | Draws pips |
| **Utility pod** | top | + 1 utility slot (one per ship) | Takes a top connector |
| **Radiator pair** | side (pair) | + cooling (heat sheds faster) | Uses a side pair |
| **Breaching clamp** | nose (M, H) | Contact boarding (§6, boarder) | Takes the nose; useless without a boarding pod or bay |
| **Ram prow** | nose (M, H) | + hull at the nose, and ramming (below) | Heavy; takes the nose |
| **Salvage crane** | top, centre line | + salvage reach; a wreck that lists a part gives it to you | Takes the spine top |
| **Tow rig** | top, centre line | Towing a vacant wreck home costs half | Takes the spine top |
| **Paint** | (whole ship) | Main, trim and accent from the maker's swatches | Cosmetic only |

Weapon mounts are not a separate family. A gun always sits on one of four things, and its **mount kind comes from where it sits**, by the M6-HARDPOINTS-01 rule (turret on top, side at the edge, fixed at the nose). Sizes follow `content/combat.json` `sizes`: a Small takes S, a Medium S/M, a Heavy S/M/L. The four places are:
- a built-in slot (fixed, port, starboard or turret, as today);
- an extra spot (opened for the yard fee, as today);
- a wing pylon (side);
- a turret ring (turret).

**Ramming (needs the owner, question 4).** The masterplan v1.0 §9 says "collision is soft and capped (no destructive ramming exploit)". The owner now names "ramming damage". The proposed compromise:
- Ram damage exists only with a ram prow, or on the Chimera.
- A ram hit at full speed does impact damage capped at 15% of the target's hull, and the rammer takes a fifth of it.
- There is an 8 s cooldown, and no ram on bosses' protected phases.
- Soft collisions stay for everyone else.

## 4. Connection logic: the couplers

### Connector types

| Connector | Where | Takes | Always |
|---|---|---|---|
| **Spine** (fore or aft) | on the centre line, front or back of the core and of a midsection | a coupler, then a section | single, on the axis |
| **Side** | the flanks | wings, pods, armour skirts, radiators | in a mirrored pair |
| **Top** | on solid deck (the top extra spots are top connectors already) | turret ring, shield mast, utility pod, crane, tow rig | on the axis, or a mirrored pair |
| **Rear** | the stern of whatever is last | booster pairs | a mirrored pair |
| **Nose** | the bow | cutter fork, breaching clamp, ram prow | single, on the axis |

Each connector has a size, S, M or L. A part fits a connector of its own size. A reducer coupler lets a smaller section hang from a bigger spine connector; it is not offered the other way round.

### The rules (short table)

| # | Rule | Plain words in the game (candidate) |
|---|---|---|
| R1 | Parts go only on lit connectors of their type and size | (illegal ones are never offered) |
| R2 | A section (midsection or bay) always joins through a **coupler** | "A bay needs a coupler to join." |
| R3 | **A midsection joins the core only.** Bays end a spine: they have no spine connector out | "A midsection can only join the core." |
| R4 | Every part chains back to the core. Removing a part takes off what hangs from it (to storage, with a confirm) | "The wing's guns come off with it." |
| R5 | Side, rear and off-axis top parts come in matched pairs (owner's balance rule) | (mirror places both) |
| R6 | The whole ship stays inside the class **build box** | "Outside the build box: a Small grows about a quarter at most." |
| R7 | Class caps: sections, gun mounts, bays, mining slots, utility pods, cargo added (§5) | "The Kestrel takes 2 sections. This would be 3." |
| R8 | Total mass ≤ the frame's **load** | "Too heavy for the Tern frame: 70 of 66 t." |
| R9 | Pips drawn ≤ pips made | "Not enough power: 9 of 8 pips. Take off a gun, or fit a hotter core." |
| R10 | One power core, one nose part, one utility pod | "Only one ram, clamp or fork on the nose." |

**Why you can't stack fuselages:**
1. A midsection only joins the core (R3), and bays end the spine. The longest spine is core → coupler → midsection → coupler → bay at each end.
2. The section cap (2 / 3 / 4 by class) and the build box (+25% / +35% / +50%) stop it well before that on most frames.
3. Mass against the frame's load (R8) makes a long ship slow and full.

So 50 chassis is impossible three ways. 200 rockets is impossible because of gun-mount caps and pips.

### Diagram 1: the Kestrel frame's connectors (proposal)

```
                 [N]              N  nose (S)        one of: cutter fork
              /\ ___ /\
             /  |   |  \          T  top pair: the two extra spots
     [S]====|   | T T |   |====[S]    (turret only, opened for the yard fee)
             \  |___|  /          S  side pair (S): wings, pods, skirts, radiators
              \_|_A_|_/
             [R]  |  [R]          A  aft spine (S): coupler, then a section
                                  R  rear pair: on the stern piece (booster pair)
```

When a section is added aft, the **rear pair moves to the new stern**. The frame's own drawn engines stay where they are; boosters add to them.

### Diagram 2: how parts chain (Kestrel, every kind of connector in use)

```
              [fork]                 nose: cutter fork (+1 mining slot)
                 |
   [wing]==[ KESTREL CORE ]==[wing]  side pair: gun wing S (2 pylons, side mounts)
                 |
            (coupler S)              R2: every section joins through a coupler
                 |
   [pod]===[ CARGO BAY S ]===[pod]   the bay's own side pair: cargo pods
                 |
          [boost]   [boost]          rear pair moved to the new stern
```

Every part traces back to the core: fork → core; wings → core; bay → coupler → core; pods → bay → coupler → core; boosters → bay → coupler → core.

All of these at once weigh 20 + 2 + 3 + 1 + 4 + 2 + 3 = 35 t, over the Kestrel's 30 t load, so the flight check refuses it (R8). The player picks: the hauler (§5) keeps the bay and boosters and drops the rest. That choice is the point.

### Diagram 3: refused

```
 CORE -(c)- MIDSECTION -(c)- MIDSECTION        R3  "A midsection can only join the core."
 CORE -(c)- CARGO BAY -(c)- CARGO BAY          R3  bays end the spine: no connector to join
 CORE ===[wing]                                R5  a side part needs its twin (mirror places both)
            [turret ring]   (floating)         R1  can't happen: parts are only offered on lit connectors
 CORE + 6 guns on a Small                      R7  "A Small takes 6 gun mounts. This would be 7."
```

## 5. Budgets, kept light

### Three numbers

1. **Power, in whole pips.** The power core makes pips and every part and module draws whole pips.
   - Proposal: **1 pip = 5 of today's power units**.
   - A frame's pips are its `base.power` ÷ 5, rounded down: Kestrel 8, Jackal 14, Tern 22, Dredger 18, Nomad 38.
   - Modules round to the nearest pip: autocannon 2, pulse laser 3, ion 3, railgun 5, missile rack 4, plasma lance 7, cutting laser Mk I 2, Mk II 4, thruster tune 2, scanner 2, boarding pod 1, shield booster 2, adaptive plating 1, point defence 2, phase screen 2; cargo rack, armour tile and thermal sink 0.
   - Editions: Heavy-Duty draws +1 pip. Efficient draws −1 pip on modules of 3 pips or more; on 1–2 pip modules it cuts heat 15% instead, because a whole pip would halve their draw.
   - Rounding moves some draws by up to 2 power units, so the harness reruns every fit before this ships (§10, risks).
   - Like FTL and Starfield, the pips are drawn as a bar of squares: the **Power chip** reads "Power 7/8" and the builder shows the squares by group (guns, shields, drive, tools).
   - **Allocation is fixed by the fit.** There is no in-flight juggling by default (question 3).
2. **Mass, in whole tonnes.**
   - The frame has a mass. Parts add mass. Modules keep their current speed effects (armour tile −6% and so on) and add no mass, so nothing in today's Workshop rebalances.
   - **Thrust**: the frame's thrust equals its own mass (ratio 1.00 = today's speed), and booster pairs add thrust.
   - **Drive ratio** r = thrust ÷ mass, one number for both speed and turn:
     - **Speed** = base speed × r, kept between ×0.4 (today's floor) and **×1.2** (the class speed cap);
     - **Turn** = today's 4.2 rad/s × r, kept between ×0.6 and ×1.1.
   - Turn is new: today every hull turns at the same rate (`BASE_PROFILE`, `src/domain/stats.ts`).
3. **Load, the frame's hard limit.** Total mass must stay at or under the frame's **load** (R8), as Armored Core's leg load. Over it the ship can't leave the yard. The same tonnes slow you down (soft) and fill the frame (hard), so there is one number to watch, not two.

**Heat:** today's real-time heat stays as it is (`content/combat.json` `heat`). Radiator pairs add cooling, the hot core costs 20% of it, and the thermal sink module still works. No new heat stat.

### Frames (proposal)

| Frame | Type | Mass (t) | Load (t) | Pips | Base speed |
|---|---|---:|---:|---:|---:|
| Kestrel | standard | 20 | 30 | 8 | 110 |
| Pipit | light | 16 | 22 | 7 | 153 |
| Burro | heavy | 24 | 40 | 8 | 87 |
| Needle | light | 16 | 22 | 9 | 165 |
| Mole | standard | 40 | 60 | 11 | 101 |
| Lantern | light | 36 | 48 | 12 | 142 |
| Mule | heavy | 48 | 80 | 17 | 75 |
| Sifter | standard | 40 | 62 | 11 | 104 |
| Jackal | standard | 40 | 64 | 14 | 139 |
| Tern | standard | 44 | 66 | 22 | 136 |
| Dredger | heavy | 80 | 124 | 18 | 87 |
| Hammerhead | heavy | 90 | 140 | 32 | 78 |
| Nomad | standard | 84 | 120 | 38 | 113 |

### Class caps

| | Small | Medium | Heavy |
|---|---|---|---|
| Build box (length and width) | +25% | +35% | +50% |
| Sections (midsections + bays) | 2 | 3 | 4 |
| Bays (cargo, hopper, boarding) | 1 | 2 | 3 |
| Gun mounts in all (built-in + spots + pylons + rings) | 6 | 8 | 10 |
| Mining slots in all | 2 | 3 | 5 |
| Utility pods | 1 | 1 | 1 |
| Cargo added by bays and pods | at most the frame's own hold (a build can double its hold, no more) | same | same |
| Speed | ≤ base × 1.2 | same | same |

A grown Small stays smaller than a stock Medium, so buying a bigger hull still matters.

### Part numbers, Small / Medium / Large (proposal)

| Part | Mass (t) | Pips | Effect | Price (Cr) |
|---|---|---|---|---|
| Coupler | 1 / 2 / 4 | 0 | joins one section | 150 / 400 / 1,000 |
| Midsection | 4 / 8 / 16 | 0 | +30 / +60 / +120 hull; side pair, top, aft spine | 1,000 / 2,500 / 6,000 |
| Cargo bay | 4 / 8 / 16 | 0 | +30 / +80 / +150 cargo; side pair; stern | 900 / 2,200 / 5,500 |
| Ore hopper | 3 / 6 / 12 | 0 | +40 / +100 / +180, raw ore only | 700 / 1,800 / 4,500 |
| Boarding bay | – / 6 / 12 | – / 1 / 2 | +20 / +40 boarding; holds 2 / 4 boarding charges | – / 3,000 / 7,000 |
| Cargo pod pair | 2 / 8 / 16 | 0 | +20 / +60 / +100 cargo | 600 / 1,800 / 4,500 |
| Booster pair | 3 / 6 / 12 | 1 / 2 / 3 | +8 / +16 / +32 thrust | 1,200 / 3,000 / 7,500 |
| Gun wing pair | 3 / 6 / 12 | 0 | 2 pylons of its size (side mounts) | 1,400 / 3,500 / 8,500 |
| Turret ring | 1 / 2 / 4 | 0 | 1 turret mount | 1,000 / 2,500 / 6,000 |
| Cutter fork | 2 / 4 / 8 | 0 | +1 mining slot (fixed forward, own emitter) | 1,100 / 2,800 / 7,000 |
| Armour skirt pair | 4 / 8 / 16 | 0 | +40 / +100 / +150 hull, +100‰ armour | 1,000 / 2,500 / 6,000 |
| Shield mast | 1 / 2 / 4 | 1 / 2 / 3 | +30 / +80 / +120 shield | 900 / 2,200 / 5,500 |
| Utility pod | 1 / 2 / 4 | 0 | +1 utility slot | 600 / 1,500 / 3,800 |
| Radiator pair | 2 / 4 / 8 | 0 | +4 / +8 / +12 cooling a second | 800 / 2,000 / 5,000 |
| Breaching clamp | – / 4 / 8 | 0 | contact boarding (§6) | – / 2,500 / 6,000 |
| Ram prow | – / 6 / 12 | 0 | +60 / +150 hull, ramming | – / 2,800 / 7,000 |
| Salvage crane | 2 / 4 / 8 | 0 | salvage reach 70 → 110; part drops | 900 / 2,200 / 5,500 |
| Tow rig | 2 / 3 / 6 | 0 | wreck tow fee halved | 700 / 1,800 / 4,500 |
| Hot core | +1 / +2 / +4 | +2 / +3 / +5 | cooling −20% | 1,500 / 4,000 / 10,000 |
| Armoured core | +2 / +4 / +8 | +1 / +2 / +3 | +30 / +60 / +150 hull | 1,500 / 4,000 / 10,000 |

A worked Small example, the Kestrel "hauler":
- **Parts:** coupler S + cargo bay S + booster pair S on the bay's stern.
- **Mass:** 20 + 1 + 4 + 3 = 28 of 30 t.
- **Drive:** thrust 28, r = 1.00, so speed 110 and turn 100%.
- **Cargo** 50 → 80. **Power** 5 of 8 (laser 2, autocannon 2, boosters 1).
- **Cost** 2,250 Cr.
- **Without the boosters:** 25 t, r = 0.80, speed 88, turn 80%. The boosters cost a pip and 1,200 Cr to win the speed back.
- **What it gives up:** almost all its load headroom (2 t), a pip, and its size: the bay makes it about a quarter longer, an easier target.

### The live stat diff (Workshop chips)

The Workshop already shows the six key stats as chips with old→new values ("Cargo 50→70", M6-UI-MOBILE-03, a standing layout rule). Build mode keeps them and adds two:
- **Turn** ("Turn 100→80%");
- **Load**, a bar under the ship as well as a chip ("Load 28/30 t").

Eight chips sit in two rows of four. Measure first on the 844×390 phone. If eight don't fit, Turn goes inside the Speed chip ("Speed 110→88 · 80%").

## 6. Archetype builds (worked examples)

All numbers come from §5 and today's content. They are proposals for the harness to test, not tuned values. "Pips" counts what the fit draws. Boarding numbers use `contest()` in `src/domain/boarding.ts`: attacker = class security + pods + bay; defender = security × hull share × ½ when its guns and engines are down, + size penalty.

### 1. Artillery barge: Dredger, "four railguns, no hurry"
- **Parts:**
  - gun wing L pair: 2 L pylons, side mounts;
  - hot core H;
  - radiator pair L;
  - both top extra spots opened (yard fees 4,000 + 6,000).
- **Fit:** 4 railguns (2 on pylons, 2 in turrets) and 1 autocannon on a built-in side mount. Both cutters empty.
- **Mass:** 80 + 12 + 4 + 8 = 104 of 124 t. Thrust 80, r = 0.77.
- **Stats:**
  - speed 87 → 67, turn 77%;
  - pips 22 of 23;
  - nominal 4 × 24 + 16 = 112 dps at 280 range;
  - 7 gun mounts of 10.
- **Gives up:**
  - mining (both cutters empty);
  - a quarter of its speed;
  - steady fire: 4 rails heat 52/s against 21 + 12 cooling, so it fires in volleys and cools;
  - close defence: railgun tracking is 550‰.
- **Cost** about 66k on top of the 22k hull, so chapters 5–6.

### 2. Interceptor: Needle, "first in, already gone"
- **Parts:** booster pair S. One turret spot opened (650 Cr: 12% of 5,500, to the nearest 50).
- **Fit:** 2 pulse lasers (side) and 1 autocannon in the turret.
- **Mass:** 16 + 3 = 19 of 22 t. Thrust 24, r = 1.26, capped.
- **Stats:**
  - speed 165 → 198 (×1.2 cap), turn ×1.1, strafe as today;
  - pips 9 of 9;
  - nominal 52 dps at 160–190 range.
- **Gives up:**
  - hull 115 with no armour (3 t of load left);
  - cargo 25;
  - light guns only (a Small takes S).
- **Cost** about 9,650 Cr with the hull (5,500 + boosters 1,200 + spot 650 + two pulse lasers and an autocannon 2,300).

### 3. Brawler: Tern, "closes, absorbs, rams"
- **Parts:** armour skirt M pair, shield mast M, ram prow M, armoured core M. Both turret spots opened (3,600 + 5,400).
- **Fit:** 4 pulse lasers (side), 2 autocannons (turrets), 1 shield booster module.
- **Mass:** 44 + 8 + 2 + 6 + 4 = 64 of 66 t. r = 0.69.
- **Stats:**
  - speed 136 → 94, turn 69%;
  - hull 350 → 570, armour +100‰, shield 230 → 310 (+40 module);
  - pips 20 of 24; ramming.
- **Gives up:** a third of its speed, turning, and anything past 190 range.
- **The load limit at work:** adding a booster pair M (6 t) is refused: "Too heavy for the Tern frame: 70 of 66 t."

### 4. Boarder: Jackal, "get close, cut in, send the boarding team"

The game's word is **boarding team**: the HUD says "Boarding team aboard" (`src/application/selectors.ts`), Kade's call says "your boarding team", and the news says "Boarders repelled". This paper uses those words and invents no new one.

- **Parts:**
  - coupler M + **boarding bay M**: +20 boarding, holds 2 boarding charges outside the hold;
  - **breaching clamp M** on the nose;
  - booster pair M.
- **Fit:**
  - 2 autocannons (built-in starboard mounts);
  - 1 ion cannon in an opened turret spot (1,700 Cr), which takes shields down and knocks systems out;
  - 2 boarding pods and 1 shield booster in the 3 utility slots;
  - both port cutters left empty.
- **Mass:** 40 + 2 + 6 + 4 + 6 = 58 of 64 t. Thrust 56, r = 0.97, so speed 134 and turn 97%.
- **Pips:** 14 of 14 (guns 4 + ion 3 + bay 1 + boosters 2 + pods 2 + shield 2).
- **Boarding strength:** 25 (Medium security) + 60 (two pods) + 20 (bay) = **105**, against the stock Jackal with one pod at 55.
- **What it can take**, a Helix shield frigate (security 300, a Bastion prize, size penalty 25) at 40% hull with its systems down:
  - defender = 300 × 0.4 × ½ + 25 = **85**;
  - a stock Jackal: 55/85 = 65%, "too strong";
  - the boarder: 105/85 = 124%, **certain**, without spending a charge.
  - So the boarder is how you take a **signature ship** (§2) from its crew.
- **Gives up:**
  - mining;
  - firepower (two autocannons and an ion that barely scratches hull);
  - armour: it has to finish fast.

**What boarding needs from this** (a domain change, question 5):
- **Breaching clamp:** when the clamp touches the target (collision radii + 8 units), the boarding link takes **3 s instead of 5**. It may start while the target's shields are **at 25% or less** instead of 0.
- **Boarding bay:** adds strength and holds charges outside the hold.
- Everything else stays as `boarding.ts` has it: range, the deterministic contest, a charge from 75%, capture flow and reputation.
- Later, not in this paper's scope: hostile boarders that try it on you (the masterplan's Red Wake "boarding frigate").

### 5. Deep-core miner: Dredger, "three cutters and a hopper"
- **Parts:** cutter fork L (third cutter), coupler L + ore hopper L, radiator pair L.
- **Fit:** 3 cutting lasers Mk II, 2 autocannons (2 of the 4 side mounts empty).
- **Mass:** 80 + 8 + 4 + 12 + 8 = 112 of 124 t. r = 0.71.
- **Stats:**
  - speed 87 → 62, turn 71%;
  - mining 2 → 3 lasers, 6 → 9 units/s (the rule "rate = sum of fitted modules" is unchanged);
  - cargo 180 + 180 ore-only = 360 (its doubling cap);
  - heat 21/s against 38 cooling, so it can run all three non-stop;
  - pips 16 of 18.
- **Gives up:** speed, half its gun mounts, and it is a big slow target.

### 6. Long-haul freighter: Mule, "more spine, more boxes"
- **Parts:** coupler M + cargo bay M, cargo pod pair M on the bay's sides, booster pair M on the bay's stern.
- **Fit:** 2 autocannons (fixed), 2 shield boosters. Extra spots left shut to save fees.
- **Mass:** 48 + 2 + 8 + 8 + 6 = 72 of 80 t. Thrust 64, r = 0.89.
- **Stats:** speed 75 → 67, turn 89%; cargo 300 → **440**; pips 10 of 17.
- **Gives up:** guns (two forward only), turning, and size: it is a long, easy target.
- **The signature ship still wins:** the Atlas carries 580 at the same speed, with its load free and the Klykk-arms trait.

### 7. Salvager: Sifter, "crane, tow, room for spoils"
- **Parts:** salvage crane M (spine top), tow rig M (second top connector), coupler M + cargo bay M, utility pod M.
- **Fit:** 1 autocannon, 2 cutting lasers Mk I, survey scanner (in the pod's slot), shield booster.
- **Mass:** 40 + 4 + 3 + 2 + 8 + 2 = 59 of 62 t. r = 0.68.
- **Stats:**
  - speed 104 → 71, turn 68%;
  - cargo 95 → 175;
  - salvage reach 70 → 110;
  - wrecks that list a part give it to you;
  - tow fees halved;
  - pips 10 of 11.
- **Gives up:** speed and firepower. Ragline's yard sells odd mixed parts, which suits it.

## 7. Fit with what exists

- **Extra spots (M6-HARDPOINTS-02/03) stay exactly as they are**, on every hull. In the builder they are the frame's **top connectors that take a turret only**, with the padlock and yard fee as today: the fee rule, the escalation, half back on resale (`spotFees`) and the save record all stay. On signature ships they remain the only way to add guns. New gun mounts from wings and turret rings are bought as parts (the price is in the part), not as fees.
- **The Hardpoint Grid's counts:**
  - **109 built-in guns** and **68 extra spots** are unchanged.
  - **45 mining marks** became 46 mining slots, because the Mule keeps one unmarked slot (`UNMARKED_MINING_KEPT`).
  - Built-in guns are core slots; parts only add mounts. The class gun caps (§5) count built-in guns and spots, so no frame loses a gun it has today: the largest frame count is Needle 6 = the Small cap, and Dredger 8 against the Heavy cap of 10.
- **The seated-gun rule (M6-HARDPOINTS-04, in progress on another branch).** Its branch had no commits when this paper was written, so its exact rule was not read; this paper assumes guns sit on a mount plate on solid hull. Every part that carries a gun (pylon, turret ring) gets that plate drawn into the part's art, so a gun on a part is seated by construction. **The pylon and turret-ring art, the mount anchors' z-order and the runtime arcs wait for -04's rule.**
- **Modules and slots:** unchanged. Parts add slots: a pylon is a weapon slot with a mount, a cutter fork a mining slot, a utility pod a utility slot. `evaluateFit` sees the built ship's slots through the same function that adds opened spots today (`withOpenedSpots`, extended).
- **Strafe:** stays on the hulls that have it (`HullDef.strafe`), and is not a part, so the Needle, Pipit, Shade, Wasp and Manta keep their edge.
- **Arcs, ray-cast from the art:**
  - `tools/art/lib/hull-arcs.ts` casts each gun's and emitter's arcs from the sprite's pixels at compile time. A built ship needs the same cast on its composite. It runs once, when a build is applied (and on load), from a shared pure copy of that method, cached by build hash and not saved.
  - A test holds the runtime cast to `content/hull-arcs.json` for every stock frame.
- **Mining rate rules:** unchanged (sum of fitted modules). A cutter fork adds an emitter with its own beam and arcs, as M6-HARDPOINTS-01 did per mining slot.
- **Combat ttk windows:** ordinary 30–75 s, elite 2–4 min, boss 5–8 min (masterplan §9), and the boss-window tests stay as the gate. Each archetype is flown in `tools/balance/ttk.ts` at its intended chapter. A build that beats a boss under 5 minutes is retuned (part numbers or caps), not the bound.
- **Economy and prices:** §10.
- **Saves:**
  - The schema goes up by one after -04's own bump. Each owned ship (flown and hangar) gets `build: { parts: [{ id, part, on }], paint: { main, trim, accent }, buildVersion }`.
  - Owned spare parts live in storage like modules.
  - The migration gives every ship `{ parts: [], paint: maker default }`, so **stock ships become builds with no parts** and fly the same. A fixture from the previous build proves it.
  - Saves with a part on a missing connector, a broken chain or an over-load mass are refused.
- **Hostile ships from parts:**
  - Hostile variants are compiled, not built at runtime: `art/recipes/loadouts/` already composes hull + kits at compile time (`composeLoadout`, `tools/art/lib/composite.ts`). A variant is a loadout with parts.
  - Examples: a Red Wake skirmisher on a Jackal with a boarding bay and clamp; a scavenger Mule with cargo pods for a convoy.
  - This gives variety without new hulls, and arcs are cast at compile time like today's hulls.

## 8. Art pipeline

- **Parts are recipes.** Each part is a sprite recipe of a new kind `part` in `art/recipes/parts/<maker>/`, drawn at true pixel size from the palette ramps, lit from the upper-left, hard alpha, facing north (art rules).
  - It has one **joint** anchor: the flange that meets the parent connector, with type, size and edge.
  - It may have more **connector** anchors (`conn-side-l/r`, `conn-top`, `conn-aft`, `conn-rear-l/r`, `conn-nose`).
  - Paired parts are authored once with `mirror: true`, the way kits mirror today.
- **Frames get connector anchors.** The 13 frame recipes gain `conn-*` anchors at whole pixels, flush with the hull edge. Frame data in `content/hulls.json` gains `frame: { type, mass, load, connectors }`. Signature hulls have no `frame` and show their trait in the builder instead.
- **`npm run art:compile` checks every part:**
  - palette, alpha and outline;
  - the joint lies on the connector line with at most 1 px of overlap into the parent's outline (flush, no gap);
  - mirrored twins match;
  - every connector sits inside the part.

  It also writes a **combination sheet**: every part on every compatible connector of every frame, at 1x and 4x, so the owner reviews real assemblies, not loose parts.
- **The composite.** When a build is applied, the frame and its parts are composed once into one cached texture: hull first, then parts by layer, each part's joint on its connector, the same placement `composeLoadout` uses for kits today. Flight draws one sprite as now.
  - The texture is keyed by build hash, made lazily and released when unused (masterplan §08.5: cache by content hash, no texture churn).
  - Collision radius and arcs come from that composite.
- **Per-maker kits** follow masterplan §08.3:
  - Union: square, bolted, ochre and hazard stripes;
  - Vela: swept, light alloy, cyan;
  - Ragline: patchwork, mismatched on purpose;
  - Helix: wedges and amber strips.

  A Vela wing on a Union Kestrel looks Vela: mixing makers is allowed (question 6).
- **Catalogue size by phase:**

  | Phase | Parts (recipes) | Notes |
  |---|---|---|
  | Mock-up | ~10 Union S | candidate recipes, used only on the page |
  | Union pilot | ~22 (S and M) + 6 paint schemes | Kestrel, Burro, Mole, Mule frames |
  | Union, Vela, Ragline | ~60 | covers 12 of 13 frames |
  | + Helix and Large | ~80 | Tern, Heavy frames |

  The masterplan's §08.4 module-library target (12 engines, 8 pods, 6 armour pieces and so on) is in the same range.
- **What the lead can mass-produce well (the owner's point):**
  - families of parts in one design language at three sizes;
  - maker variants by ramps and detail stamps;
  - mirrored twins;
  - connector anchors placed to the pixel;
  - the checks, and contact and combination sheets for every part on every frame;
  - the numbers tables and harness runs for every archetype.

  All of it offline and deterministic.
- **What needs the owner:** taste. Silhouettes, whether a part looks bolted-on or pasted-on, and approval. All parts are **candidate** until approved in `docs/production/ART_REVIEW.md`; the style gate's rubric applies (no category under 3, average 4 or more on hero assets). Masterplan §08.2 bans a random hull generator: none is used here, since every part is art-directed and the player only picks among curated parts and fixed connectors.
- **No PixelLab** for any of it without an owner-approved batch budget. Recipes need none.

## 9. Phone UX: the Build mode in the Workshop

The owner wants to build inside the Workshop. Build is a **mode of the Workshop**, beside today's fitting, not a new screen.

**Layout on the 844×390 phone (landscape):**

```
+------------------------------------------------------------------------------+
| WORKSHOP · Dock Nine     [FIT] [BUILD] [PAINT]       PIP strip      [SIM]  X |
+----------------------------------+--------------------------------------------+
|                                  | Hull 130  Shield 60  Damage 16  Speed 110→88|
|         .   [N]   .              | Cargo 50→80 Power 4/8 Turn 100→80% Load 25/30|
|      [S]  KESTREL  [S]           +---------------------+----------------------+
|           [ T  T ]               | TRAY: aft spine (S)  | CARGO BAY S          |
|             [A] <- lit, selected | > Cargo bay S   900  | +30 cargo · 4 t      |
|        ( ghost: cargo bay )      |   Ore hopper S  700  | "A bay needs a       |
|                                  |   Midsection S 1000  |  coupler": included  |
|   Load [#######  ···] 25/30 t    |   (greyed) Boarding  | [ADD · 1,050 Cr]     |
|   [UNDO] [REDO]  Draft 1,050 Cr  |    bay: Medium only  | [APPLY BUILD 1,050]  |
+----------------------------------+---------------------+----------------------+
```

It keeps the current Workshop's grid: the ship column at about 46%, the list and detail beside it, and the chip strip across the shop side (DECISIONS, M6-UI-MOBILE-01 and -03). PIP's card uses the header strip or its chip as today.

**Flow:**
1. Tap **BUILD**. The ship shows its connectors as glowing squares, with leader lines like today's sockets (`shipCallout`).
2. Tap a connector. The **tray** lists only parts that fit it (type and size), with price and one effect line. A part that would break a rule is shown greyed with the reason before you can pick it ("Medium only", "Too heavy: 32 of 30 t"). This is how Starfield's surprise errors are avoided.
3. Tap a part. A ghost shows on the ship, the chips show old→new, and the tray shows **ADD**. A section's coupler is added with it automatically and shown in the price ("coupler included").
4. **Mirror is on by default.** A side part brings its twin, priced as a pair. With mirror on, guns and modules fitted to one pylon are copied to its twin; turn it off to fit different guns on each side. The parts themselves always pair (owner's balance rule).
5. Everything goes into a **draft**:
   - **UNDO** and **REDO** step through it;
   - the draft total shows the price of new parts (owned spare parts from storage are free);
   - leaving the Workshop keeps the draft;
   - nothing is paid until **APPLY BUILD**, which asks once ("Pay 2,250 Cr?") and sends one command.
6. **Removing** a part (tap it, then REMOVE) puts it and what hangs from it into storage, after a confirm that lists them.

**Snapping:**
- Parts never move freely. A part's joint sits on the connector at whole pixels.
- There is no rotate and no flip: every part has one orientation, and pairs are mirrored for you.
- The ship is drawn at whole device pixels per sprite pixel, as today.

**Validation messages in plain words** (candidates; the tray greys most of these before they can happen):
- "Too heavy for the Kestrel frame: 32 of 30 t. Take off a part or fit a lighter one."
- "Not enough power: 9 of 8 pips. Take off a gun, or fit a hotter core."
- "The Kestrel takes 2 sections. This would be 3."
- "A midsection can only join the core."
- "Outside the build box: a Small grows about a quarter at most."
- "The wing's guns come off with it. Keep them in storage?"
- "Size M: a Small frame's pylons take S."

**Starfield's pain points, avoided:**

| Starfield pain | Here |
|---|---|
| 3D camera | 2D top-down at whole-pixel scale |
| Hunting loose parts | impossible by construction |
| Errors found after placing | rules shown in the tray first |
| Flip breaks things | no flip; automatic mirror |
| Doors and ladders | none |
| Can't save mid-build | the draft keeps |
| Repainting part by part | one paint for the whole ship, per zone |
| Controls differ between builder and menus | the same taps as fitting |

**P3 station menu rework (M6-UI-STATION).** Build and Paint are designed on today's Workshop parts (`shipCallout`, the chip strip, the tray-as-list), so P3 restyles them rather than redoing them. P3's mock-up should show Fit, Build and Paint as the Workshop's three modes, and the SIM button.

## 10. The battle sim (owner, 2026-12-05)

> "a battle sim where your ship can fight in a simulated arena against different enemies, basic, harder, and then harder, just so that we can try the weapons and stuff."

### What it is
A **SIM** button in the Workshop flies your ship, as fitted or as drafted, in an empty arena against one of three opponents, then shows a result card. It is for **trying weapons and builds before paying**.

### Try before you buy
Yes:
- The sim flies the **draft**: unbought modules chosen in Fit, and unbought parts in Build. They are marked "trial" with their prices ("Trial fit: Railgun 2,600 Cr, not bought").
- The result card ends with **Buy & fit** (or **Apply build**) and the total. That is the normal command with its normal quote.
- The sim itself never buys anything.

### No consequences
- It runs on a **copy** of the state: full hull and shield, cold heat, the draft fitted.
- There are no rewards, no kills counted and no damage to your ship.
- No missile charges, fuel cells or boarding charges are spent.
- There are no news, journal or reputation events, and no save write.
- When you leave, the copy is thrown away, and the real state is untouched by construction.
- It is deterministic: the round's seed comes from a counter in the sim, never from the clock.

### Opponents, scaled to the campaign point
**Fiction (candidate):** the yard's sim rig plays back PIP's logs. PIP keeps records of everything; that is his character. So the sim only knows ships you have met, which scales it to the campaign with no extra rule.

| Tier | Opponent | Examples from `content/enemies.json` |
|---|---|---|
| **Basic** | the weakest ordinary hostile you have fought | scavenger gnat, Red Wake skirmisher, shardling |
| **Harder** | the strongest ordinary hostile you have fought, or a pair | missile raider + skirmisher, Helix patrol corvette, Helix shield frigate |
| **Hardest** | the most recent boss you have met, at its real stats; before any boss, a wing of three | Kade's Breaker, Crownbreaker, Comet Maw, Glassmother |

- Opponents fly with their real content stats, AI and telegraphs: no special scaling formula.
- Creatures fight as they do in the wild.
- Boarding is allowed in the sim against crewed ships. It shows the contest odds but captures nothing.

### The result card
- **Time to kill**, or "not beaten in 3:00". The cap is 3 minutes for basic and harder, 8 for hardest (the boss window).
- **Damage taken:** shield and hull.
- **Your DPS:** actual, from hits that landed. Accuracy % and damage per gun.
- **Heat:** the peak, and seconds locked out.
- **Power:** pips used of the total.
- **The change** since the last round with this opponent ("TTK 74 s → 52 s").

### Where and when
- In the Workshop at any station with a shipyard, like extra spots.
- Unlocked after your first fight, so the log has a ship in it.
- PIP's first SIM lesson is a card on the Workshop tab (candidate text below).

### How it's built
- **Domain:** a pure `simRound` helper builds the sandbox state:
  - your ship with the draft fit;
  - an arena sector with no rocks;
  - the opponent posted as an encounter, the same way `tools/balance/ttk.ts` posts its bosses (`encounter.ttk-boss`).
  
  It steps the same `stepWorld` and combat code. The ttk tool and the boss-window tests can call the same helper, so the sim and the harness agree.
- **Application:** `game.ts` hosts the sandbox as a second state while the sim runs. Commands from the flight controls go to the sandbox. The real state's commands are refused while the sim is open.
- **Render:** the existing flight scene draws the sandbox, the same scene and HUD with a "SIM" tag. It needs no new art beyond a plain arena backdrop from existing backgrounds.

### Size and timing
- **M** (one ticket): the sandbox, arena, button, result card, trial fit, lesson and tests.
- It **can ship before the builder**: it works with today's Workshop (try a railgun or an opened spot before paying). Its draft support grows when Build lands.

### Candidate words (narrative-writing skill; PIP's card; not final, not voiced)

PIP's voice card: dry, readings and logs, precise at the wrong level of detail, never sarcastic at the player.

| Where | Candidate | Words |
|---|---|---|
| Lesson `text` | "Tap [[SIM]] to test this fit against ships you have fought." | 11 |
| Lesson `detail` (PIP) | "The yard's sim rig plays back my logs. Every ship we have met, at full strength. None of it is real. I checked twice." | 24 |
| Trial fit note (PIP) | "Trial fit. Not bought. I will remember the price for you." | 11 |
| Round over (toast) | "Sim over. The damage was imaginary." | 6 |
| Hardest tier, first time (PIP) | "Hardest: the worst thing in my log. I kept it accurate." | 11 |

Pass checklist for these lines:
- **Done:** PIP's card loaded; budgets checked; no em dashes; `[[ ]]` balanced.
- **Jokes listed:** "I checked twice" (precision at the wrong level), "I will remember the price" (he remembers every price), "The damage was imaginary", "I kept it accurate".
- **Not done:** the content file and box fit (nothing is in content), voice clips (on hold until the owner signs the text), owner review.

## 11. Balance and economy

**Part prices** are in §5. Small parts are 150–1,500 Cr: one to three ordinary early fights' earnings, and similar to today's modules (400–5,200). Medium parts are ×2.5, Large ×6.

**Where parts come from:**
- **Maker yards:** stations whose hangar sells that maker's hulls sell that maker's parts.
- **Ragline salvage** (the Sifter's character): odd mixed parts at salvage brokers, sometimes cheaper.
- **Loot:**
  - wrecks that list a part (the salvage crane collects it);
  - a captured ship's parts, if it was a built hostile variant.
- A part you take off goes to storage and can go on any frame of a size that takes it.
- Selling a part to a broker pays **half** its price, the same share as spot fees.

**Unlock pacing across the 20–30 h campaign (proposal):**

| Chapter | What opens |
|---|---|
| 1–2 | Paint (all swatches of makers you have met); Union S parts at Dock Nine (coupler, cargo bay, booster pair, turret ring, cutter fork); the battle sim after the first fight |
| 2–3 | S wings, armour skirts, shield masts; Vela S parts; Ragline odd parts |
| 3–4 | M parts at maker yards; boarding bay and breaching clamp (the Red Wake chapters, where boarding and capture already sit) |
| 5 | L parts and the Heavy frames, with the existing heavy-hull unlock (`unlock.heavy-hulls`) |
| 6–8 | Hot and armoured cores at L, ram prow L; Klykk and Glubbi odd parts as loot |

**How the tools test builds:**
- `tools/balance/ttk.ts` gains the seven archetypes and the Kestrel hauler as fixtures, applied with the real command.
- Every row's TTK against each chapter's ordinary, elite and boss opponents is checked against the windows.
- Any build that beats a boss in under 5 minutes, or a class cap that lets one, is retuned.
- `tools/balance/run.ts` gets a "builder" pilot that buys the hauler parts on the Kestrel. Credits per hour and net worth are compared before and after (no money loop: parts sell at half).
- The balance findings already say progression runs about ten times faster than the masterplan's pacing (`docs/balance/FINDINGS.md`). Part prices are tuned *with* that retune, not before it.
- The pip rounding (§5) reruns every existing boss-window test and fit; any fit that stops fitting is listed for the owner, not silently changed.

## 12. Phased plan

**Waits for M6-HARDPOINTS-04:** everything below that draws guns on parts (pylon and turret-ring art, mount z-order, runtime arcs), and by the owner's word the start of the work ("After we finish this gun seat situation").

| Step | Ticket (proposal) | What | Size | Depends on |
|---|---|---|---|---|
| (a) | D-SHIPBUILDER-03 | **Interactive mock-up page** like the Hardpoint Grid: the Kestrel frame, about 10 Union S parts as candidate recipes, live chips (Power, Mass/Load, Speed, Turn, Cargo, Hull, Shield, guns), the rules and plain-words refusals, mirror and undo; the owner's taps saved for the lead to read back | M | -04 merged |
| (a′) | M6-SIM-01 | **Battle sim** in today's Workshop: sandbox, three tiers from PIP's log, result card, trial fit of unbought modules | M | -04 merged (it uses the seated guns) |
| (b) | M6-SHIPBUILD-01 | **Domain rules and save**: `content/parts.json`, `frame` data on 13 hulls, `buildStats`, `validateBuild`, the `ApplyBuild {ship, draft, expectedBuildVersion, quotedPrice}` command, parts in storage, pips (with the module rounding), drive ratio and turn, the schema bump with migration and fixture, tests for every rule including refusals | L | (a) approved by the owner |
| (c) | M6-SHIPBUILD-02 | **Build mode in the Workshop**: connectors, tray, draft, undo and redo, mirror, chips with Turn and Load, runtime composite and arcs and collision, flight draws the composite, phone and PC captures | L | (b) |
| (d) | M6-SHIPBUILD-03 | **Union pilot catalogue**: ~22 S/M parts and 6 paint schemes, combination sheets, owner art review; the battle sim flies drafts | L | (c); owner art review |
| (e) | M6-SHIPBUILD-04…06 | **Rollout**: Vela, then Ragline, then Helix and Large parts; hostile variants from parts; ram and clamp rules; the archetype harness pass per batch; signature traits the owner approves | M each | (d) |
| (opt.) | M6-PAINT-01 | Paint alone (palette swaps, no new art) can ship any time after (b) if the owner wants it early | S | (b) |

It replaces P9's `M6-SHIP-MOD` "modularity retrofit / larger parts catalogue". `M6-SHIP-MOD`'s drone design language and weapons research stay with it.

## 13. Risks

- **Size.** This is a full system, comparable to the mission engine. The mock-up and the Union pilot prove it earns its place before any rollout.
- **Looking like a pile of parts.** Guarded by connectors on whole pixels, flush joints checked by the compiler, pairs always mirrored, per-maker kits, and combination sheets reviewed by the owner.
- **Balance creep.** Builds could make the boss windows easy. Guarded by class caps, the load limit, pips, the speed cap, and the harness on every archetype. Signature ships must keep their edge, and §2's table is the check.
- **Pip rounding** moves some module draws by up to 2 power units and changes what Efficient editions do; some existing fits may stop fitting. The harness lists them first.
- **Turn rate is new.** Today every hull turns alike, so heavy builds will feel different in the hand, and boss fights tuned for today's turning need a rerun.
- **Runtime composite and arcs** move a compile-time tool into the game. Memory: one cached texture per owned built ship, released when unused. Cost: arcs cast once per apply or load.
- **Phone UX.** Eight chips plus the tray in 390 px of height is tight. The mock-up measures it first.
- **Ramming and contact boarding** relax two masterplan rules (soft collisions; boarding only with shields down). The owner decides (questions 4 and 5).
- **M6-HARDPOINTS-04 is unread.** Its rule may change how parts carry guns; this paper's gun-carrying parts are redrawn to it.
- **Save growth.** A build record per ship and parts in storage; the schema bump and migration follow the existing pattern.

## 14. Questions for the owner

Each has the lead's suggested answer. "Yes" to all is a fine answer.

1. **Two kinds of ship.** Should 13 ships be buildable frames you grow with parts (Kestrel, Pipit, Burro, Needle, Mole, Lantern, Mule, Sifter, Jackal, Tern, Dredger, Hammerhead, Nomad)? The other 18 would be signature ships you can't build, each with something no build can copy: the Gnat, Shade, Wasp, Osprey, Manta, Atlas, Hearth, Titan, Specter, Bastion, Chimera and Reliquary, and all six capital ships. *Suggested: yes.*
2. **How far a ship grows.** The ship you buy is the core and can't be swapped. A Small grows about a quarter, a Medium about a third and a Heavy about half, so a grown Small stays smaller than a stock Medium. Capital ships can't be built. *Suggested: yes.*
3. **Power.** Should power be whole pips that the parts and guns you fit use up in the Workshop, with no shifting of power between guns, shields and engines during a fight on the phone? A one-tap "stance" could come later if playtests want it. *Suggested: pips set in the Workshop only, for now.*
4. **Ramming.** Should a ram prow (and the Chimera) do real ramming damage, capped at 15% of the target's hull with a short cooldown, while every other bump stays harmless as now? *Suggested: yes, only with a ram.*
5. **Breaking in to board.** Should a breaching clamp let the boarding team cross faster (3 seconds instead of 5) when you are touching the target, and start while its shields are at a quarter or less instead of empty? *Suggested: yes.*
6. **Where parts come from.** Each maker's yards sell that maker's parts, salvage brokers sell odd mixed ones, and wrecks and captured ships give some. Parts from different makers can go on one ship with no penalty, and each keeps its maker's look. *Suggested: yes to all.*
7. **The battle sim.** A SIM button in the Workshop flies your ship as fitted, including parts and guns you haven't bought yet, against three opponents: the weakest and strongest ships you have fought, and the last boss you met. Nothing is won, lost or spent. It opens after your first fight. *Suggested: yes, and build it before the ship builder.*
8. **Order of work.** When the gun-seat work (M6-HARDPOINTS-04) is finished, should the battle sim and a mock-up page of the Kestrel with about 10 parts come first, side by side? You would try the mock-up, and only after your yes would the builder go into the game, on Union Works parts first. Paint on its own could come early if you want it. *Suggested: yes; paint whenever you like.*
