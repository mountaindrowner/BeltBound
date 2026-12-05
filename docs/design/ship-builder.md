# Ship builder: growing and customising your ship (design paper, draft)

Status: **parked by the owner on 2026-12-05** ("Not yet. Later. Maybe. Eventually."). Draft for the owner. Nothing is built. Lead's proposal, 2026-12-05. Owner decisions are needed before any code or art (see "Questions for the owner").

## The owner's words

> It would also be wonderful if we can customize the ships to be able to expand a little bit, right? Like small ships can only stay within a certain range, but they can expand, add sections, you know, like more of a custom ship builder kind of thing. So you can add stuff much like you would see maybe like in a Star[field] … where you can customize the ship with parts and change colors and stuff. I wonder if that's possible. I'd like for you to think that through, but let me do this first. Like I'm thinking of a full custom ship suite within reason and logic, and the concept of expanding ships with more fuselage or more boosters or faster boosters or whatever. But that would require you to create more of a catalog to be used.

Before that, the owner asked for the Hardpoint Grid ("simple grid, simple snap-on … you do the hard work of aligning and organizing and figuring out the logic") and for extra hardpoints bought at a shipyard. Both fold into this paper. An extra hardpoint becomes one kind of section.

## Short answer: yes, it's possible, and most of the plumbing exists

What the game already has:
- **Ships compiled from recipes**: 41 hull recipes in `art/recipes/hulls/`, built by `npm run art:compile` from pixel primitives, with a pivot and anchors. A section is a smaller recipe of the same kind.
- **Snap-on kits**: 17 kit recipes in `art/recipes/kits/`, e.g. turret ring, cargo rack, thruster, shield emitter and armour plate. They are drawn at a hull's anchor when the module is fitted. That is the first, presentation-only form of snap-on parts.
- **Firing arcs from the art**: `tools/art/lib/hull-arcs.ts` ray-casts gun arcs from a ship's pixels. A built ship needs the same calculation run in the game (once, when the build is saved) instead of at compile time.
- **Engine styles**: these exist per maker (`art/recipes/engines.json`), and the plume already reads the nozzle anchors.
- **Strafe and slots**: the strafe boost (`HullDef.strafe`) and slot lists already live in data. Sections can add to them.

Missing pieces:
- a catalogue of sections, made per maker;
- the rules for how sections join;
- a builder screen;
- a saved record of each ship's build;
- in-game compositing of the built sprite.

## The idea in one picture

The ship sits on the same coarse grid as the Hardpoint Grid page:
- **The core** (cockpit, chassis, the hull you bought) is fixed and keeps the ship's identity.
- **A build box** around the core shows how far the ship may grow. Its size depends on the hull's class.
- **Connectors** are glowing squares on the core and on each section, where the next part can snap.

To add a part:
1. Pick a part from a tray.
2. Its compatible connectors light up.
3. Tap one and the part snaps on.
4. Mirror is on by default, so a left wing brings its right twin.

Stats update live: speed, turning, cargo, hull, power and price. Paint is a separate tab.

## Parts (the catalogue)

| Family | What it does | Trade-off | Examples |
|---|---|---|---|
| Fuselage section | Longer or wider body: hull points, cargo or utility slots | Mass: slower, turns worse | cargo bay, armoured midsection, crew module |
| Booster | Thrust and top speed; bigger and faster grades | Power draw, heat, price; a brighter plume shows on scanners (later) | S/M/L boosters per maker, afterburner pod |
| Wing or outrigger | Side hardpoint spots; can add the strafe boost | Width (a bigger target), mass | gun wing, strafe vanes, sensor fin |
| Weapon mount | The "extra spot" from the Hardpoint Grid: a fixed, side or turret mount | Price; power | turret ring, side sponson, nose mount |
| Mining gantry | A second mining laser or a better emitter | Mass; power | twin cutter fork, bore arm |
| Utility pod | Shield emitter, scanner mast, drone bay, coolant | Power, mass | the existing kits, promoted to sections |
| Paint and decals | Colour scheme, maker trim, decals, running lights | None (cosmetic) | 3-zone paint: main, trim, accent; decals; light colour |

**Paint is cheap.** Ship art already uses indexed palette ramps, so a colour scheme is a palette swap with no new art. Three zones (main, trim, accent) with a curated swatch set per maker keep every result looking hand-made. This can ship before the rest.

## Extra spots take different weapons (owner, 2026-12-05)

> Of course, those extra slots could be used for different weapons or different types of weapons, obviously. So let's keep that in mind too, what that would look like.

The owner has finished marking the Hardpoint Grid: 109 built-in guns, 68 extra spots and 45 mining lasers across 31 hulls (`docs/design/hardpoints/owner-marks-2026-12-05.json`). The lead's proposal for what an extra spot is:

- **An extra spot is an empty hardpoint with a mount kind.** It takes the mount (fixed, side or turret) that its position implies, the same as a built-in gun. It is empty and locked until a shipyard opens it for a price. After that it behaves like any other slot.
- **What it takes.** An opened spot takes any weapon of its size: autocannon, pulse laser, ion cannon, railgun, missile rack or plasma lance. It also takes the hardpoint-mounted defences: **point defence** (shoots down missiles) and the **phase emitter**. Those are utility modules today; they would be allowed on a weapon spot as well. A spot near the nose can instead take a **mining laser**, so a miner can trade firepower for a second cutter.
- **Size gates the big guns.** Spot sizes follow the hull's class, as the combat content already does (`combat.json` `sizes`: Small takes S only, Medium S/M, Heavy and Capital up to L). A Small hull's extra spot can't carry a plasma lance. A Heavy's can.
- **What it looks like.** Each weapon already has its own snap-on kit sprite (`art/recipes/kits/`: autocannon, pulse laser, railgun, ion cannon, plasma lance, missile pod, point defence, phase emitter, turret ring). A fitted extra spot draws that kit on the hull at the spot, swivels within its arc and fires from its muzzle, so a ship with a missile pod on one wing and a railgun on the other reads at a glance. An unopened spot is drawn as a small capped socket plate, so the player can see where the ship could grow.
- **Price.** Opening a spot costs more each time and scales with hull class. It is a one-off yard fee, separate from the price of the weapon.
- **Power still rules.** More guns draw more power, so an over-gunned ship needs a better generator or runs guns in turns. That keeps "fill every spot" a real choice.

A sheet from M6-HARDPOINTS-01 shows six hulls with their extra spots filled with different weapon kits, so the owner can see the idea before any of it is built.

## The logic ("within reason")

1. **The build box by class.** A ship may grow up to about one class step:
   - **Small:** about 25% more length and width.
   - **Medium:** about 35%.
   - **Heavy:** about 50%.
   - **Capital:** not buildable by the player. These are the boss and story ships.

   A grown Small ship stays smaller than a stock Medium, so buying a bigger hull still matters.
2. **Everything connects.** A part snaps only to a connector of its own size (S, M or L) and type (body, side, rear, top). Every part must chain back to the core. The game refuses a floating part and says why in plain words.
3. **Mass against thrust.** Speed and turning come from total thrust ÷ total mass:
   - more fuselage makes the ship slower;
   - boosters win the speed back;
   - more of everything costs power.

   Power is the hard limit. Fitting the generator decides how much the ship can run.
4. **Section limits by class.** For example, a Small ship gets at most 4 sections and 1 extra weapon mount, and a Heavy gets 10 sections and 3 extra mounts. Each ship keeps a clear role and can't be stacked into an all-rounder.
5. **Every part has a cost.** There are no strict upgrades. Balance is checked with the existing ttk and economy harness before any part ships.
6. **Makers stay recognisable.** Parts come from a maker's yard and match that maker's look. Mixing makers is allowed. A Ragline salvage yard sells odd mixed parts on purpose: that's its personality.
7. **Collision and hit size come from the built art**, so a wider ship really is easier to hit.
8. **Hostile ships may be built ships too**, which gives variety without drawing new hulls.

## How the art stays good (and allowed by the masterplan)

The masterplan forbids a random hull generator (§08.2), and this design isn't one:
- Every section is an art-directed recipe with its own connectors.
- The player only chooses among curated parts and fixed snap points.
- Pixel alignment is the lead's job: connectors sit on whole pixels, and each section's light, outline and palette follow the maker rules (§08.3).
- Catalog sheets of built example ships go through the usual style gate.

**Catalogue size**, using Claude-authored recipes (no PixelLab needed for parts):

| Stage | Pieces |
|---|---|
| Pilot, 1 maker (Union Works: the Kestrel family) | 1 fuselage bay + 1 armoured midsection + boosters S/M + 1 gun wing + 1 turret ring + 1 cutter fork + 1 utility pod ≈ 8 pieces, plus 6 paint schemes |
| 3 makers (Union, Vela, Ragline) | ≈ 24 pieces |
| All 10 makers | ≈ 70–90 pieces, made in batches with the owner's approval per batch |

All of it is candidate art until the owner approves it.

## How it fits the code (for the record)

- **Domain (pure):** a `ShipBuild` with a hull id, sections (part, connector, mirror) and paint. `buildStats(build)` gives mass, thrust, speed, turn, cargo, hull, power, slots and strafe. `validateBuild` covers the box, connection, limits and power. Pieces ship as content (`content/sections.json`), validated by `npm run validate:content`.
- **Save:** each owned ship gets a build record, so the schema version goes up with a migration and fixture. Stock ships migrate as a build with no sections.
- **Render:** on save, the built ship is composited once into a cached texture. Flight draws one sprite as today. Arcs and collision are worked out at the same moment from the composite.
- **UI:** the builder lives in the Workshop (P3 station menu rework). On a phone it shows the ship on top, the parts tray at the bottom, stats in a strip, and big tap targets.
- **Application commands:** `fitSection`, `removeSection` and `paintShip`, validated like every other command. Nothing in the render or UI layer writes state.

## Order of work (proposal)

1. **Interactive mock-up page**, like the Hardpoint Grid: the Kestrel, 8 pilot pieces and paint swatches. You snap parts on and see the stats move, before anything enters the game. Cheap, and it settles the feel.
2. **Paint schemes in the game**: small, high-joy, no new pieces.
3. **Builder core on the Union pilot**: the domain rules, save record, Workshop screen, runtime composite and arcs. Extra hardpoints from the Hardpoint Grid ship here.
4. **Maker kits rollout** in batches; hostile and NPC ships start using built variants.

This replaces the vague "modularity retrofit / larger parts catalogue" in P9 (`M6-SHIP-MOD`). Whether it moves earlier is the owner's call.

## Risks

- **Size:** this is a full system, comparable to the mission engine. A 20–30 h campaign doesn't need it to be huge; the pilot proves whether it earns its place.
- **Looking like a pile of parts:** connectors, mirror-by-default and per-maker kits are the guard; catalog sheets are reviewed by eye.
- **Balance creep:** class limits, power and mass, and the harness.
- **Phone UX:** a builder is fiddly on touch. The mock-up tests it first.

## Questions for the owner

Each has the lead's proposal; "yes" to all is a fine answer.

1. **The core stays.** You can't swap the cockpit or chassis; you grow around it. (Proposal: yes.)
2. **How big?** About one class step at most, so a Small never outgrows a stock Medium. (Proposal: yes.)
3. **Where parts come from:** maker yards sell their own parts, and salvage yards and loot give odd ones. (Proposal: both.)
4. **Mixing makers:** allowed, looks only, no penalty. (Proposal: allowed.)
5. **When:** after you finish the Hardpoint Grid, the mock-up page comes first; the in-game builder stays in P9 unless you move it up.
