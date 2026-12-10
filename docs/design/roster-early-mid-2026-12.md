# More early and mid-tier ships: a roster paper (M7-ROSTER-01)

Status: **paper for the owner. Nothing is built.** No game file, content, art recipe or save changes. Names, numbers
and descriptions are drafts. Written 2026-12-10 on branch `m7-roster-01`.

The owner, 2026-12-10:

> "I think we need some more early to mid-tier ships. More variations, more options. But we want the unique ships to
> have unique animations just like you have on the Jackal. I think that's going to be a lot of our treasure ...
> that's our secret sauce."

> "I wanted them to feel like dynamic ships. Like dynamic, practical, logical things. Obviously within this specific
> world, but I don't want them to feel like JPEGs that just are dragged."

The rule that follows from it (DECISIONS 2026-12-10): every moving part has a job in the world, a ship is not
finished until it moves, and a ship you can tell apart by name gets at least one move only it makes.

![The seven proposals beside today's Kestrel and Jackal](roster-early-mid/lineup-3x.png)

*Row 1: the Kestrel and Jackal as they are today (for size), then the early proposals. Row 2: the mid-tier proposals.
The Murmur, Bell, Bloom, Vow and Rookery are drawings that already exist in the project (candidate art from
2026-11-27, never reviewed by you, never flown). The Ox and Claw are rough flat sketches, not art. Game size:
`roster-early-mid/lineup-1x.png`. Drawn by `node tools/art/roster-sketches.ts`.*

## In short

- **Everything you can buy before 38,000 Cr is human-built.** You meet the Klykk, Varkuun, Nimbri and Quor in
  chapters 1 to 3, but you cannot fly a single ship of theirs until the Atlas (38,000) or the Osprey (42,000).
- **Some jobs have one ship or none early on:** no tug, no cheap scout, no precision miner, no support ship before
  42,000, one brawler. Small ships stop at 5,500 Cr. Nothing costs between 8,000 and 14,000.
- **Seven new ships,** all early or mid-tier, each from a different maker and each with a different job: Ox (tug),
  Murmur (scout), Bell (precision miner), Claw (brawler and salvager), Bloom (hot-work ship), Vow (escort) and
  Rookery (missile ship). Each has a signature move with a reason.
- **Not new scope.** All seven are ship families the masterplan already plans (v1.1 §6, "30 additional base hull
  silhouettes"): Ox is its "Pebble", the rest keep their names. I only picked makers and pulled them forward.
- **Cost:** about 155 working hours for all seven, plus about 16 hours of your review rounds. No PixelLab needed.
  **Suggested first batch: Murmur, Bell and Vow** (about 67 hours), because their drawings already exist.

## 1. Where the roster is thin

### How to read the table

- **Sizes:** S small, M medium, H heavy, C capital (the game's `class`).
- **Tools / guns / utility:** the slot counts in `content/hulls.json`. Guns include the main gun on top.
- **Where sold today:** the station hangars in `content/sectors.json`, with the chapter you first reach that station.
  **Dock Nine sells every ship from the very start**, so today the price is the only thing between you and a ship.
- **Planned chapter:** when the masterplan expects you to get it (v1.0 §8).
- **Moves:** whether the ship has its own ship life yet (`art/recipes/ship-life/`).

### Every flown ship up to 45,000 Cr (chapters 1 to 4)

| Ship | Size | Maker | Job | Price | Tools / guns / utility | Where sold today (chapter) | Planned chapter | Moves |
|---|---|---|---|---:|---|---|---:|---|
| Gnat | S | Ragline scavengers | swarm skiff | 1,800 | 0 / 4 / 1 | capture only | (not in plan) | yes |
| Kestrel | S | Union Works | starter miner | 2,000 | 1 / 2 / 2 | you start in it; Dock Nine (1), Foundry Exchange (2), Freeport (3) | 1 | yes |
| Pipit | S | Vela Dynamics | courier | 3,200 | 1 / 3 / 3 | Dock Nine (1), Procession Watch (5), Farwatch (6) | 1 | yes |
| Burro | S | Union Works | cargo skiff | 4,200 | 2 / 3 / 2 | Dock Nine (1), Foundry Exchange (2), Crown Watch (4) | 1 | yes |
| Needle | S | Vela Dynamics | light fighter | 5,500 | 0 / 3 / 2 | Dock Nine (1), Helix Gate (4) | 2 | yes |
| Mole | M | Union Works | prospector | 6,800 | 2 / 3 / 3 | Dock Nine (1), Crown Watch (4) | 2 | **no** |
| Sifter | M | Ragline | salvager | 7,200 | 2 / 2 / 3 | Dock Nine (1), Freeport (3) | 2 | **no** |
| Lantern | M | Vela Dynamics | survey ship | 8,000 | 2 / 3 / 4 | Dock Nine (1), Freeport (3), Helix Gate (4), Procession Watch (5), Farwatch (6) | 2 | yes |
| *nothing* | | | | *8,000 to 14,000* | | | | |
| Jackal | M | Ragline | boarding raider | 14,000 | 2 / 3 / 3 | Dock Nine (1), Freeport (3) | 3 | yes |
| Mule | M | Union Works | freighter | 18,000 | 1 / 3 / 3 | Dock Nine (1), Foundry Exchange (2), Freeport (3), Crown Watch (4), Procession Watch (5) | 3 | yes |
| Dredger | H | Union Works | deep miner | 22,000 | 2 / 6 / 3 | Dock Nine (1), Foundry Exchange (2), Crown Watch (4) | 3 | **no** |
| Wasp | M | Helix Forge | interceptor | 24,000 | 0 / 6 / 3 | Dock Nine (1), Helix Gate (4) | 3 | yes |
| Shade | M | Ragline | blockade runner | 25,000 | 0 / 4 / 4 | Dock Nine (1), Freeport (3) | 3 | **no** |
| Tern | M | Helix Forge | escort corvette | 30,000 | 0 / 5 / 3 | Dock Nine (1), Helix Gate (4) | 4 | **no** |
| Atlas | H | Klykk Foundries | heavy hauler | 38,000 | 2 / 4 / 4 | Dock Nine (1), Foundry Exchange (2) | 4 | **no** |
| Osprey | M | Tessel Assembly | drone tender | 42,000 | 1 / 3 / 5 | Dock Nine (1) | 4 | yes |
| Specter | H | Helix Forge | stealth frigate | 45,000 | 0 / 6 / 4 | Dock Nine (1), Helix Gate (4, permit only) | 4 | **no** |

After that the next ships are the Hammerhead (56,000), Hearth (65,000, Glubbi), Manta (68,000, Pelagi), Bastion,
Nomad, Chimera, Reliquary and Titan (72,000 to 125,000), then the capital ships (220,000 to 360,000), the Meridian
One and the Worldbreaker (story only).

### The gaps

**Makers.** 15 of the 17 ships above are human-built (Union Works, Vela, Helix, Ragline). The first alien-built ship
is the Klykk Atlas at 38,000, then the Tessel Osprey at 42,000. Yet you meet Brrk-of-Seven (Klykk, flying a Vow) at
Dock Nine in chapter 1, Tikk-of-Two at the Klykk exchange in chapter 2, and at Freeport in chapter 3 the Nimbri
harbourmaster Sorrel Vane, the Varkuun broker Vess Nine and the Quor bell-ships of Glass Shoal. You can see their
ships, but not buy one. Seven of the twelve peoples' ship traditions have no ship you can fly at any price: Quor,
Varkuun, Ool, Nimbri, Morrow, Thrum and Eidu. The Klykk exchange at Cinder sells no Klykk ship you can afford.

**Jobs with one choice or none, before 45,000:**

| Job | Ships today | Gap |
|---|---|---|
| Tug, rough work | none | nothing built to shove rocks and take knocks |
| Scout, hard to see | Lantern (survey, 8,000) | no stealthy scout before the Shade (25,000) and Specter (45,000) |
| Precision miner | none | every miner is Union Works and they all work the same way (Kestrel, Mole, Dredger) |
| Brawler | Jackal (14,000) | one tough close-in ship; the Needle and Wasp are fast and fragile |
| Support (escort, shields, drones, heat) | Tern (30,000), Osprey (42,000) | nothing before 30,000 |
| Missile or long-range ship | none | missiles fit anywhere, but no ship is built around them |
| Courier | Pipit (3,200) | one ship; fine for now |
| Salvage | Sifter (7,200), Jackal (14,000) | fine for now |

**Size.** After the Needle (5,500) every new ship is medium or bigger. The masterplan says small ships keep "superior
acceleration, cheap upkeep, scanner agility or stealth", but there is no small ship to buy after chapter 2.

**Price jumps.** Nothing between the Lantern (8,000) and the Jackal (14,000), a 75% jump right where players start to
earn well. The second hauler step is also big: the Burro holds 115, the next real hauler (the Mule) holds 300 and
costs four times as much.

**Shops.** Crown Watch (chapter 4) sells nothing you could not buy at Dock Nine in chapter 1. Freeport, the Freeport
Compact's neutral market, sells only human ships and two late alien ones.

**Motion.** 7 of the 17 ships above have no ship life yet: Mole, Sifter, Dredger, Shade, Tern, Atlas and Specter. By the rule "a ship is not finished until it moves", these are unfinished too (see section 3).

## 2. Seven new ships

All seven come from the masterplan's planned list (v1.1 §6). Prices sit inside the masterplan's bands for each, and
fill the gaps above. Numbers are first drafts for the balance harness, not tuned.

| Ship | Maker (people) | Size | Price | Job | First sold | Signature move |
|---|---|---|---:|---|---|---|
| **Ox** | Union Works (human) | S | 4,800 | tug and rough-work miner | Dock Nine, chapter 1 | sprung push plate takes the knock; grab arms brace on the rock |
| **Murmur** | Morrow quiet-hulls | S | 10,500 | scout | Freeport, chapter 3 | horns rise and turn to listen; fold flat to hide |
| **Bell** | Quor Resonance | S | 11,500 | precision miner and scanner | Freeport, chapter 3 | crystal tines spread and ring on the rock; shiver when a Quor bell is struck |
| **Claw** | Varkuun yards | M | 19,000 | brawler and salvager | Freeport, chapter 3 | slab pincers close into a shield wall in a fight |
| **Bloom** | Glubbi Fluidworks | M | 27,000 | hot-work ship (mining and guns) | Crown Watch, chapter 4 | tanks swell with heat; the liquid crew sloshes |
| **Vow** | Klykk Foundries | M | 31,000 | escort and support | Foundry Exchange, chapter 2 (affordable in 3 to 4) | steers by swinging its engine arms, a notch at a time |
| **Rookery** | Nimbri wing-yards | M | 34,000 | missile ship and spotter | Freeport, chapter 3 (affordable in 4) | each missile drops from between two feather-vanes, which flick |

The price ladder up to 45,000 becomes: 1,800 Gnat, 2,000 Kestrel, 3,200 Pipit, 4,200 Burro, **4,800 Ox**, 5,500 Needle,
6,800 Mole, 7,200 Sifter, 8,000 Lantern, **10,500 Murmur**, **11,500 Bell**, 14,000 Jackal, 18,000 Mule,
**19,000 Claw**, 22,000 Dredger, 24,000 Wasp, 25,000 Shade, **27,000 Bloom**, 30,000 Tern, **31,000 Vow**,
**34,000 Rookery**, 38,000 Atlas, 42,000 Osprey, 45,000 Specter. Small ships continue to 11,500. The Morrow, Quor,
Varkuun and Nimbri get their first ship you can fly, and the Klykk and Glubbi get one much earlier.

How each plays differently uses today's rules first: slot mix, where the guns sit, side thrusters (STRAFE), size (a
smaller ship is harder to hit: the game's accuracy rule takes the target's size into account), speed, power, and hull
against shield (hull damage costs money at the repair dock; shields come back free). Three ships would play best with
one small rule of their own. Those are marked **own rule** and are question 3.

Each ship's moves use the motion vocabulary (`docs/design/ship-life/motion-vocabulary.md`): continuous responses,
modes (warp, dock, mining, scan, combat, cruise, park), reflexes and thruster puffs. "Cue" says what in the game sets
the move off; all but one cue already exists in the flight scene.

### Ox (Union Works tug), early

- **Size and price:** small, about 4,800 Cr (masterplan band for this family: 3,000 to 6,000).
- **Slots:** 1 tool, 2 guns (the main gun on top, one side gun), 3 utility. Hold 70. Draft stats: hull 220, shield 45,
  power 42, speed 92. No side thrusters.
- **How it plays:** the toughest small ship, slower than a Burro. It shoves loose rocks out of its way (the game
  already lets a ship knock small meteoroids loose), shrugs off bumps and keeps working in the rough fields and the
  wilds band, where a Kestrel has to be careful. It takes damage into its hull, so it pays at the repair dock rather
  than dying. **Own rule (optional):** towing a wreck home costs half while you fly an Ox (you are the tug).
- **Where and when:** Dock Nine (chapter 1) and the Foundry Exchange at Cinder (chapter 2). Affordable late in
  chapter 1. The first sidegrade that is not a Union miner or a Vela courier.
- **Silhouette:** a square ochre cab behind a wide hazard-striped push plate on two rams, with two short grab arms at
  its shoulders and one standard thruster each side.
- **Signature move: the push plate.** When the Ox noses into a rock, the plate's rams compress two pixels and spring
  back with one overshoot, and the cab barely moves. When it mines, the plate presses a pixel forward and the grab arms
  swing in and close round the rock like hands. Docking, the plate kisses the station clamp and settles one pixel in.
  - **Why:** a tug pushes things for a living. The springs are there so neither the tug nor what it pushes cracks, and
    the arms hold the rock still against the beam's kick.
  - **Cue:** rock bumps, the mining beam, docking. All exist.
- **Other moves (Union feel, heavy and clunky):** the thrusters push back on a burn and gimbal in turns; the cages
  sag a pixel when the hold is full; vents on the thruster tops puff on a brake.
- **Draft description:** "Union Works tug: a sprung push plate on the nose and two grab arms. Slow, very hard to
  dent, and happy to shove." (Masterplan name: Pebble. I suggest Ox, because "Pebble" is already the pebble mite,
  a creature in the game, and Ox sits well beside the Burro and the Mule.)
- **Owner's rule:** every move is the tug doing its job: taking a knock, holding a rock, meeting a dock.

### Murmur (Morrow scout), early

- **Size and price:** small, about 10,500 Cr (band 7,000 to 11,000). Fills the empty 8,000 to 14,000 gap.
- **Slots:** no tools, 2 guns (main on top, one fixed at the nose), 3 utility. Hold 30. Draft stats: hull 100,
  shield 90, power 48, speed 170. Side thrusters yes.
- **How it plays:** a low flat crescent, so it is a small target (the existing accuracy rule makes it hard to hit). It
  sees first: three utility slots for the scanner and the phase screen. It can pick a fight or slip past one, but it
  carries almost nothing, so it is a ship for scouting, bounties and getting somewhere alive. Uses today's rules only.
- **Where and when:** Freeport (chapter 3), through the Freeport Compact's broker. The Morrow keep to dark stations and
  concealed markets, so a neutral broker is where a human buys one. (The masterplan places this family in chapter 2;
  I moved it to 3 because Freeport is the first neutral market.)
- **Silhouette:** a dark crescent with two forward horns, almost no lights, two small eye-lights. Already drawn.
- **Signature move: the listening horns.** The two forward horns are the ship's ears (the Morrow are long-eared
  burrowers). On a scan pulse they rise and spread, then turn slowly toward each other and back as the echoes come
  in. At cruising speed they fold flat back along the hull. When a shot just misses, the horn on that side flicks flat.
  Parked, the intakes close and the horns lie down.
  - **Why:** a listening array needs a wide spread to hear where a sound comes from, and flat and folded is how you
    make yourself small and quiet.
  - **Cue:** scan pulse, cruise, near miss (with its side), park. All exist.
- **Other moves (Morrow feel: no bounce, nothing moves that does not have to):** tiny one-pixel surges; side puffs on
  a STRAFE so faint they are almost not there.
- **Draft description:** "Morrow quiet-hull scout: a dark crescent that listens with its horns. Small, quick and hard
  to hit. Carries almost nothing."
- **Owner's rule:** the horns move to hear and to hide, which is the whole job of the ship.

### Bell (Quor precision miner), early

- **Size and price:** small, about 11,500 Cr (band 8,000 to 13,000).
- **Slots:** 2 tools (side by side between the tines), 1 gun (the main gun on top), 3 utility. Hold 45. Draft stats:
  hull 85, shield 130, power 70, speed 140. No side thrusters.
- **How it plays:** the miner that cannot really fight. Enough power to run two good beams at once, a strong shield
  and a weak hull, and a single gun. **Own rule (suggested):** its deep scans take half as long (the masterplan calls
  this family a "Quor resonance scanner"), so it finds the best rocks and the humstone seams first. Without the rule it
  is a fragile Lantern, which is not worth adding.
- **Where and when:** Freeport (chapter 3), sold for the Quor bell-ship crews who work Glass Shoal next door. (Masterplan
  chapter 2, moved to 3 for the same reason as the Murmur.)
- **Silhouette:** twin crystal tines like a tuning fork, held in a segmented crystal ring round a faceted heart
  crystal, with a glowing rear prism. Already drawn.
- **Signature move: the tuning fork.** When the beam is on, the two tines spread a pixel and shiver on a steady beat,
  and the ring steps round one segment at a time, as if tuning to the rock. Before a warp or Fold the tines close
  together into one point and the ring draws tight. And when a Quor bell is struck nearby (the existing chord puzzle),
  the tines shiver once in answer.
  - **Why:** a fork has to be free to ring, and you damp it by pressing the tines together. The Quor read resonance as
    speech, so their ship answers another bell the way a tuning fork does across a room.
  - **Cue:** mining beam, scan pulse, warp and Fold all exist. "Bell struck" exists in the game rules (the
    `BellStruck` event) but the flight scene does not pass it to ship life yet: a small new cue.
- **Other moves (Quor feel: exact steps on a beat, no springs):** turns are clean one-pixel steps; the prism brightens
  a step on a burn.
- **Draft description:** "Quor resonance miner: two crystal tines in a ring, held apart so they can ring. Mines well.
  Fights badly."
- **Owner's rule:** the tines move to ring, to be quiet and to answer; that is how a Quor ship works.

### Claw (Varkuun brawler and salvager), mid

- **Size and price:** medium, about 19,000 Cr (band 18,000 to 25,000).
- **Slots:** 1 tool (a cutter in the mouth between the pincers), 3 guns (the main gun on top and two fixed guns
  inside the pincers, firing forward), 2 utility. Hold 80. Draft stats: hull 340, shield 60, power 70, speed 112. No
  side thrusters.
- **How it plays:** you fight nose first. Lots of hull and very little shield: it wins by taking hits, and then pays
  for them at the repair dock, so it is cheap to buy and costly to run. Slow to turn (the heavy brow is far forward),
  no STRAFE. It strips wrecks after the fight. The Varkuun earn their standing by deeds, and their "salvage duels" are
  their thing (masterplan). Uses today's rules only.
- **Where and when:** Freeport (chapter 3), from Vess Nine, the Varkuun salvage broker. Masterplan chapter 3.
- **Silhouette:** two blunt slab pincers either side of a short cutter, a heavy brow slab with six small eye-lights and
  tally marks, then overlapping slabs stepping back to wide engines buried under the rear slab. Needs drawing.
- **Signature move: the shield wall.** When a fight starts, the two pincers grind forward and inward until their slabs
  overlap into one wall in front of the cockpit. A hit on one side rocks that slab back a pixel and it grinds forward
  again. When it mines or salvages, the pincers open wide and close on the rock like jaws.
  - **Why:** Varkuun armour is a record of what it survived, so it is worn where the trouble is: in front. Slabs on
    rails can face a threat; the same slabs are the jaws for work.
  - **Cue:** combat, hit direction, mining beam. All exist.
- **Other moves (Varkuun feel: slow, heavy, grinding, no bounce):** a one-pixel judder when a slab stops; the rear
  slab lifts a pixel to vent heat.
- **Draft description:** "Varkuun salvage brawler: two slab pincers and a brow built to be hit. Lots of hull, little
  shield, and repair bills to match." (Masterplan name: Claw, "grappler salvager, twin pincers", maker not yet set.)
- **Owner's rule:** the armour moves to stand between you and the shot; the same armour is the jaw.

### Bloom (Glubbi hot-work ship), mid

- **Size and price:** medium, about 27,000 Cr (band 25,000 to 40,000).
- **Slots:** 2 tools, 3 guns (main on top, one each side), 3 utility. Hold 120. Draft stats: hull 230, shield 150,
  power 100, speed 118.
- **How it plays:** the ship for long hot jobs: long mining runs in the heat vents of Cinder, long fights. **Own rule
  (needed):** it holds more heat before it locks out (for example a quarter more). Without it, the Bloom is only an
  all-rounder and does not earn its place.
- **Where and when:** Crown Watch at the Ore Crown (chapter 4), the Belt Union's mining hub. Masterplan chapter 4.
  This gives Crown Watch a ship of its own.
- **Silhouette:** a glass crew vessel and three pressure tanks in steel collars, pipes looping outside the hull, swept
  heat-exchanger fins and broad low steam nozzles. A Glubbi is visible in its tank. Already drawn.
- **Signature move: the liquid crew and the breathing tanks.** The crew is liquid, so it sloshes: on a burn the Glubbi
  in the crew tank slides a pixel aft, on a brake a pixel forward, in a turn a pixel outward, then settles. As the heat
  bar climbs, the three tanks swell a pixel each, one after another, and the fins open. When the heat lockout ends,
  the steam nozzles blow and the tanks shrink back.
  - **Why:** a liquid crew feels every push of the engines, like water in a glass. Hot coolant expands, and pressure
    vessels show it.
  - **Cue:** throttle, brake, turn, the heat bar, the end of a heat lockout. All exist.
- **Other moves (Glubbi feel: swell and relax, soft):** docking, the pipes draw in and the nozzles fold under; puffs
  are teal steam.
- **Draft description:** "Glubbi Fluidworks coolant ship: three pressure tanks, pipes on the outside and a crew you can
  watch slosh. Made for hot work."
- **Owner's rule:** everything that moves is liquid or pressure doing what it would.

### Vow (Klykk escort), mid

- **Size and price:** medium, about 31,000 Cr (band 30,000 to 45,000).
- **Slots:** 1 tool (on the trident), 4 guns (main on top, one on each engine arm, one on the core's nose plate), 4
  utility. Hold 110. Draft stats: hull 300, shield 210, power 115, speed 128.
- **How it plays:** the escort that can still work. Against the Helix Tern (30,000) it gives up a gun for a mining
  tool and a fourth utility slot (shields, point defence, cargo, drones). Klykk ships are built for escort contracts,
  which is the Klykk "reciprocal trade, escort contracts" hook in the masterplan. Uses today's rules only.
- **Where and when:** the Foundry Exchange at Cinder (chapter 2), the Klykk Mutual's yard, so you see the ship your
  first alien friend flies long before you can afford it (chapters 3 to 4). Masterplan chapter 4.
- **Silhouette:** a hexagonal three-plate core with three jointed ribbed arms: a trident manipulator forward and two
  swept engine arms aft, brass joints, amber eye-lamps, three engines in a triangle. Already drawn (it is Brrk's ship
  in the game today).
- **Signature move: steering with its arms.** A Vow has no nozzles that turn. To turn, it swings its two engine arms
  at the joints, a notch at a time with a click, the outer arm swinging out and the inner arm in, and the engines push
  the nose round. On a hard brake both arms ratchet forward so the engines face ahead. In a fight the trident lifts
  and points toward the threat; mining, its three tines open and close on the rock.
  - **Why:** the Klykk build every member to be jointed and counted. Their ships move by moving their limbs, and a
    ratchet means a joint cannot slip under load. (The alien-magic proposal has a Klykk ship move "because something
    owes it motion": the arms are where you see the debt being paid.)
  - **Cue:** turn, brake, combat, mining beam. All exist.
- **Other moves (Klykk feel: ratcheting a notch at a time, from the ship-life README):** each arm answers in a
  different count; the core lamp beats in thirds.
- **Draft description:** "Klykk Foundries contract escort: a hex core on three jointed arms. It steers by swinging its
  engines and keeps count of every favour."
- **Owner's rule:** the arm moves are how the ship flies, not decoration.

### Rookery (Nimbri missile ship and spotter), mid

- **Size and price:** medium, about 34,000 Cr (band 32,000 to 45,000).
- **Slots:** no tools, 4 guns (main on top, three mounts under the vanes that suit missile racks), 4 utility. Hold 60.
  Draft stats: hull 180, shield 200, power 105, speed 170. Side thrusters yes.
- **How it plays:** a ship that fights from far away. Fast, fragile, with room for missile racks and a long-range
  scanner: lock on, launch, keep your distance, slide away with STRAFE. The first ship built around missiles. Uses
  today's rules only.
- **Where and when:** Freeport (chapter 3), from Sorrel Vane, the Nimbri harbourmaster; affordable in chapter 4.
  Masterplan chapter 4.
- **Silhouette:** a slim alloy body on spread fans of overlapping feather-vanes, a head crest, antenna quills and one
  engine in the tail fan. Already drawn.
- **Signature move: the missile vanes.** The missiles ride in the roots of the vanes. When one launches, the vane above
  it flicks up a pixel and the flick runs out to the tip. On a scan pulse the whole fan spreads wide and the crest
  quills rise. In a turn the tail fan tilts and bends the single engine's push. For a warp the fans close to one blade.
  - **Why:** the vanes are the racks and the antennas: a wider fan hears further. With one engine, the tail fan is the
    rudder. Anything sticking out has to be pulled in before space folds.
  - **Cue:** missile launch, scan pulse, turn, warp and Fold. All exist.
- **Other moves (Nimbri feel: light and flicking, root to tip):** the crest dips on a brake; side puffs from the
  wingtips on a STRAFE.
- **Draft description:** "Nimbri wing-yards relay: a slim body on fans of feather-vanes, with missiles tucked between
  them. Sees far. Fights from further."
- **Owner's rule:** the fan moves to launch, to listen and to steer.

## 3. Cost and path

### What every new ship needs before it counts as done

1. **Hull drawing.** A hand-drawn recipe in `art/recipes/hulls/`, compiled by `npm run art:compile` like every ship so
   far. Five of the seven already have one (candidate, 2026-11-27); each needs a pass to today's rules (the
   depth-in-flat-pixels rule, the main gun ring, the weak spots noted in `ART_REVIEW.md`: Vow's thin rear arms, Bell's
   ring reading as one band, Bloom's busy rear, Rookery's feathers reading as flame, Murmur's invisible detail) and
   joints that can be cut into moving parts. The Ox and Claw need drawing from scratch: three silhouette sketches,
   pick one, draw, check at 1x and 4x.
2. **Anchors and guns.** Engine, exhaust, tool and beam anchors; slots; gun seats by `tools/art/hardpoint-plan.ts`,
   the main gun by `tools/art/main-mounts.ts`, arcs by `tools/art/hull-arcs.ts`, the turn point by
   `tools/art/hull-turning.ts`. The guns and tools use the shared kits; no new kit art is needed.
3. **Ship life.** A manifest in `art/recipes/ship-life/`: its parts, its maker's feel (six of the seven makers have
   no feel yet, so each first ship sets one), modes, vents and its signature move; sheets and an in-game capture.
4. **Content and balance.** The entry in `content/hulls.json`, the shop, a build plan in `content/shipyard.json`, a
   run of the balance tools (`tools/balance/ttk.ts`, `tools/balance/run.ts`) and the tests that walk every hull. No
   save change: a new ship is new content.
5. **Words.** Name and description through the narrative pass; no spoken lines.
6. **Evidence.** Review sheets, `ART_REVIEW.md` rows (all candidate until you approve), provenance, STATUS.

### Hours per ship

Working hours, my estimate from the M7 ship work. The first ship of each maker costs a little more (it sets the feel).

| Ship | Drawing | Anchors and guns | Ship life | New cue | Content and balance | Own rule | Words | Evidence | **Total** |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Ox | 10 (new) | 3 | 4 | 0 | 2.5 | (4, optional) | 1 | 2 | **22.5** (26.5) |
| Murmur | 4 (pass) | 3 | 4.5 | 0 | 2.5 | 0 | 1 | 2 | **17** |
| Bell | 5 (pass) | 3 | 5 | 1.5 | 2.5 | 4 | 1 | 2 | **24** |
| Claw | 13 (new) | 3 | 5 | 0 | 3 | 0 | 1 | 2 | **27** |
| Bloom | 5 (pass) | 3 | 5 | 0 | 2.5 | 8 | 1 | 2 | **26.5** |
| Vow | 5 (pass) | 3 | 6 | 0 | 2.5 | 0 | 1 | 2 | **19.5** |
| Rookery | 5 (pass) | 3 | 5 | 0 | 3 | 0 | 1 | 2 | **19** |
| **All seven** | | | | | | | | | **about 155** |

Plus your review rounds and fixes, about 16 hours across the batches. Counts: 2 new hull drawings, 5 drawings
revised, 7 ship-life manifests, 6 new maker feels, 1 new cue, 0 new kits, up to 3 small own rules.

**PixelLab.** Not needed: every hull so far is hand-drawn, and a generated draft would still have to be redrawn as a
recipe (palette, hard pixels, cuttable joints, anchors). If you wanted generated concept drafts for the two new
drawings (Ox, Claw), a batch of about 4 to 6 calls, roughly 40 to 60 generations, would cover it. I am not asking for
that and would not spend it without your approval.

**Cheaper and worth doing first or alongside:** the 7 early and mid ships that do not move yet (Mole, Sifter, Dredger,
Shade, Tern, Atlas, Specter) cost about 2.5 to 3 hours each, about 20 hours in all (ship-life README, §6).

### Suggested first batch: Murmur, Bell and Vow (about 67 hours with review)

- **All three are already drawn,** so the work is a drawing pass, not new art.
- **They fill the worst gaps:** the first alien-built ships you can afford (10,500 and 11,500), the empty
  8,000 to 14,000 band, a scout, a precision miner and an escort that can still mine.
- **Three peoples you already meet** in chapters 1 to 3 (the Klykk through Brrk, the Morrow and the Quor), with three
  very different signature moves: listening horns, a ringing fork, steering arms.
- **Almost no new engine work:** one small new cue (Bell's answer to a struck bell) and one small own rule (Bell's
  faster deep scan).

Then the Claw and Ox (the two new drawings), then the Bloom and Rookery.

## 4. Questions for the owner

1. **May the first three new ships be the Murmur (Morrow scout), Bell (Quor miner) and Vow (Klykk escort, the ship
   Brrk flies)?** Suggested answer: yes. They are already drawn, so they are the quickest, and they fill the biggest
   gaps.
2. **Where should the new ships be sold: only where their makers trade (Freeport, the Klykk exchange at Cinder, Crown
   Watch), or also at Dock Nine, which today sells every ship from the start?** Suggested answer: only where their
   makers trade (the Ox also at Dock Nine, since it is a Union ship). Then travelling to a new system finds new ships.
3. **May a ship have one small rule of its own when its job needs it? Three would: the Bell's deep scans take half as
   long, the Bloom holds more heat, and towing a wreck costs half in an Ox.** Suggested answer: yes, at most one rule
   per ship, each tested and shown in the Workshop. Without it the Bell and the Bloom are not worth adding.

Unless you say otherwise, I am going ahead with: the names (all drafts), the makers I picked for the Ox and Claw, moving the
Murmur and Bell from chapter 2 to chapter 3, and hand drawing with no PixelLab.

## Appendix: the words pass (narrative-writing skill)

Scope: seven ship names and seven one-line hangar descriptions, drafts for the owner, not in content. Checked against
the house voice (practical first, dry, aliens reasonable on their own terms) and the existing descriptions in
`content/hulls.json` ("Union Works cargo skiff: standard cages around a standard cockpit. Slow, cheap, holds more
than its size suggests."), which they copy in shape: maker and type, a colon, what you see, then what it is like.

- **Names:** six keep the masterplan's planned names (Murmur, Bell, Claw, Bloom, Vow, Rookery). Ox replaces Pebble,
  which clashes with the pebble mite (`species.pebble-mite`). Audited for sound-alikes against the cast and ship list:
  no clash. "Bell" matches the "bell-ship" the game already uses for Quor ships at Glass Shoal; risk: the Quor bells of
  the chord puzzle are also called bells, which I think helps more than it confuses.
- **Jokes listed:** Ox "happy to shove"; Bell "Mines well. Fights badly."; Claw "repair bills to match"; Bloom "a crew
  you can watch slosh"; Vow "keeps count of every favour"; Rookery "Sees far. Fights from further." Murmur has none on
  purpose (the Morrow are the quiet ones; T23, not everyone jokes).
- **Diagnosis:** no em dashes; no "not X, but Y" (T04); one triplet by design in the Murmur line ("Small, quick and
  hard to hit", T05 checked: three real facts, kept); no emotion labels; no soft-flag words. Rookery's two short
  sentences mirror each other (T06), kept as the line's joke.
- **Facts checked:** Murmur "hard to hit" (the accuracy rule uses the target's size, `src/domain/accuracy.ts`); the
  Vow is Brrk's ship (`content/sectors.json`, Dock Nine); Vess Nine and Sorrel Vane are at Freeport; Quor bell-ships
  are at Glass Shoal; the struck-bell event exists (`src/domain/chord-bells.ts`).
- **Checklist:** cards loaded (no speaker, so no voice card needed); context verified (above); purpose: name and sell
  a ship in one line; jokes listed; diagnosis with codes; revision: none needed beyond the above; release check (em
  dashes, `[[ ]]`, page length) not applicable until the words go into content; ids untouched (no content changed);
  rubric and fit in the real hangar box not possible yet (no content, no screen); owner review: pending.

## Not verified

- Every number here is a draft. No balance run was made with these ships; the balance harness findings
  (`docs/balance/FINDINGS.md`) say the whole early price ladder may move, pending your decision, and these prices
  would move with it.
- The hours are estimates. Six makers get their first ship-life feel; the first of each may take longer.
- The existing drawings were not re-reviewed beyond the notes in `ART_REVIEW.md` and the line-up picture; the Ox and
  Claw sketches are flat shapes, not art, and do not pass the style gate.
- Whether each signature move reads at 1x on a phone is untested until it is built.
