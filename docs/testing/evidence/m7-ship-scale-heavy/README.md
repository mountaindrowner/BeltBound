# M7-SHIP-SCALE-HEAVY: the other nine heavy hulls redrawn bigger, and more detail on the Specter (2026-12-10, candidate)

Owner, 2026-12-10, after the resize pilot: "Yes keep going. The largest ships also need a bit more detailing so they're not too blocky and plain." This batch redraws the nine heavy hulls the pilot left at their new lengths (`docs/design/ship-scale/README.md`), using the pilot's method, and adds a detailing pass to each. The pilot's Specter keeps its 104 px length and gets the same detailing pass. All art here is **candidate** (ART_REVIEW).

| Hull | Drawn length (opaque, nose up) | Canvas | Collision radius |
|---|---|---|---|
| Dredger `hull.union.dredger` | 81 → **115** | 64x84 → 88x120 | 33 → 47 |
| Bastion `hull.helix.bastion` | 84 → **118** | 64x88 → 88x124 | 32 → 45 (arcshell frigate 32 → 45) |
| Reliquary `hull.meridian.reliquary` | 86 → **121** | 74x88 → 100x124 | 28 → 39 |
| Hearth `hull.glubbi.hearth` | 88 → **123** | 72x96 → 100x128 | 32 → 45 |
| Chimera `hull.ragline.chimera` | 90 → **126** | 68x92 → 96x128 | 34 → 48 (Breaker 30 → 42, Kade's contact 34 → 48) |
| Hammerhead `hull.union.hammerhead` | 94 → **130** | 72x96 → 104x132 | 38 → 53 |
| Nomad `hull.vela.nomad` | 96 → **133** | 60x100 → 80x136 | 30 → 42 |
| Atlas `hull.klykk.atlas` | 97 → **134** | 76x100 → 108x136 | 34 → 47 |
| Titan `hull.union.titan` | 107 → **146** | 80x108 → 112x148 | 42 → 58 |
| Specter `hull.helix.specter` | 104 (unchanged) | 76x108 | 35 |

## Redrawn, not stretched, with structure instead of flat areas

Each hull is a new recipe at the same pixel size, in its maker's palette and grammar. Each keeps the old silhouette and parts, so it still reads as itself, and spends the extra pixels on structure: panel seams, plate layers, hatches, vents and grilles, lit ports, pipes, armour edges, sensor bumps and docking points. Big flat areas and the old checker fills are broken up. There is no noise, no single-pixel speckle and no dither.

- **Dredger** (Union Works deep miner): three cutters on the forward rig, two outrigger ore hoppers, the crate hold and canopy, the stern block and two banks of three thrusters, all kept. New: toothed cutter crowns with ribbed housings, a windowed rig with a louvred walkway, diagonal hazard bands, riveted hopper ribs with lumped ore, strapped crates, stern louvres, hatches, feed pipes and warning lights.
- **Bastion** (Helix Forge defence frigate, the arcshell frigate's hull): the shield arc on struts, the bridge pod, three stepped armour tiers with gun batteries, the spine, the stern bar and four bells, all kept. New: rows of lit ports on each step face, lap seams, louvred radiator banks, conduits beside the spine, hex joints, docking hard points and worn tier lips.
- **Reliquary** (Meridian Legacy relic ship): the two interlocked rings round the floating violet core, the monoliths fore and aft, and the floating slabs and shard, all kept. New: segment joints and a lit groove on the upper ring, engraved joints on the lower ring, carved glyph bands and a light seam along the fracture on both monoliths, channelled slabs, a crack across the shard, sensor beads, and shadows where the rings interlock.
- **Hearth** (Glubbi Fluidworks mobile refinery): twin scoops on arms, the crew bubble on its neck, the furnace drum between two coolant vessels, the swept fins, the low block and the broad nozzles, all kept. New: riveted scoop lips with grates, flanged arms with sight glasses, two crew visible behind the bubble glass, a furnace window with a grate bar and hinges, gauge dials, louvres in place of the old checker grille, clamp bands on the vessels, pipe flanges, fin spars, portholes, lap seams and a hatch.
- **Chimera** (Ragline, Kade's Breaker; asymmetric): two harpoon launchers on mismatched booms, the welded ram, the cable reel, the hauled rock and the trophy hide on chains, three bells and an offset auxiliary engine, all kept. New: weld seams, riveted patch plates, a hazard collar on the ram, slatted vents, lit ports, exposed pipe runs, a painted Red Wake chevron, cable wound on the reel, and cord lacing on the hide.
- **Hammerhead** (Union Works industrial cutter): the wide head with four cutters and the crusher intakes, the braces, the long caged spine, the radiator wings, the rear bar with its end walls (the owner's missile-rack seats) and six thrusters, all kept. New: red emitter tips and cooling rings on the cutters, louvred intakes, riveted end caps with warning lights, hazard bands, rivet rows on the cage rails, proper fuel canisters in place of the checker cells, louvred wings on struts, and a lit exhaust housing.
- **Nomad** (Vela Dynamics expedition cruiser): the long white spine with its teal stripe, the survey masts and two cutters, the habitat ring, four pods a side and four thrusters, all kept. New: a lit chine and panel seams, a docking collar and hatches, mast dishes with lit tips, lit window pairs and joints on the ring with red and teal nav lights, and latches, hatches and labels on the pods.
- **Atlas** (Klykk Foundries heavy hauler): the fore container stack on its clamp and neck, the hex core, two jointed arms gripping side stacks, and three engines, all kept. New: corrugated containers (2:1 ribs, not a dither) with doors, lock bars and corner castings; brass collars on the neck; plate seams, rivets, amber lamps and a vent on the core; hydraulic rams on the arms; ribbed nozzles.
- **Titan** (Union Works bulk excavator): the rotary drum with five cutter heads, the latticed yokes, the conveyor spine, three pairs of hoppers on chutes and the wide stern on eight thrusters, all kept. New: toothed heads with lamps, a helical ridge round the drum with bearing bands and riveted caps, lattice holes in the yokes, conveyor rollers with lumped ore on the belt, a framed canopy, lit rims and dividers in the hoppers with lumped ore (no checker), a hazard band, vent bays, a hatch and conduits on the stern.
- **Specter** (detail pass only, same 104 px): a seam along each leading edge of the nose, a sensor blister and flush access hatches; plate layering, a radiator grille, a hatch and step-face trim on the sliding middle plate; panel seams, a second lap plate, a grille and a docking hard point on the stern layer; four nozzle cells in the drive in place of one flat mouth.

Pictures (cropped to the drawn ship, whole-number scale only):
- `{dredger,bastion,reliquary,hearth,chimera,hammerhead,nomad,atlas,titan}-old-vs-new-1x.png` and `-4x.png`: the old and new hulls side by side.
- `specter-pilot-vs-detailed-1x.png` and `-4x.png`: the pilot's Specter beside the detailed one.
- `lineup-by-class-1x.png`, `-2x.png`: all 31 flown hulls at true scale by class, cheapest first; this batch's ten labelled in gold. The medium and capital hulls are as they are on this branch (two other batches redraw them).

## What follows the hull

- **Gun spots:** the owner's marks scaled to the new length (`RESIZED_MARKS` in `tools/art/hardpoint-plan.ts`; the owner's marks file is untouched), then `hardpoint-plan --apply`, `main-mounts --apply`, `hull-arcs` and `hull-turning` regenerated. Every slot and extra mount keeps its id, count and mount kind, so saves load unchanged (no save schema change). The Hammerhead's owner seats (missile racks in the rear bar's end walls) were carried to the new walls (`OWNER_SEATS`, seam rows 46..50). The Reliquary's two extras, which used to be converted from turrets, now land on side faces as port and starboard guns under the plain rules (same kinds). Two signature pieces moved so no gun kit sits on them: the Titan's ward shard sits higher on the drum and the Nomad's prism seam runs aft of its main gun. The Chimera's crystal sits two rows higher on its boom, so it still sways when the boom leans.
- **Turning:** the stern pivot is set from the measured length (`content/hull-turning.json`).
- **Engines, lights, utility seats, ward stones, gems, signature pieces, glass:** placed again on the new pixels in each recipe. The damage and light layers are compiled from the new pictures.
- **Collision:** the hull radius grows with the length (table above). Hostiles and contacts that fly these hulls follow in the same proportion. Landmarks drawn from these hulls have no collision.
- **Docks:** unchanged. The widest hull is still the Leviathan's 78; the Titan's 58 fits every dock.

## Ship life, re-cut

The same parts, moves, lags, cycles and signature moves (`docs/design/ship-life/README.md`) are cut again on the new pixels (`art/recipes/ship-life/<hull>.json`). The Specter's manifest is unchanged: its detail pass is inside its existing parts.

`node tools/qa/ship-life-sheet.ts` on all ten: rest pose identical to the atlas sprite; 0 cracks (moments 0, tour none); no part comes away; no holes. In `life/`: `{hull}-strip-1x.png`, `-strip-4x.png`, `-moves.txt` and a tour GIF (`python3 -I tools/qa/ship-life-gif.py`) for each hull.

## In the game

`node tools/qa/m7-ship-scale-heavy-capture.ts` (after `npm run build`): production build, headless Chromium, 1280x720, combat tester with "Can't die".
- `ingame/ingame-breaker.png` and crops: the starter ship fighting the Red Wake's Breaker (Chimera hull).
- `ingame/ingame-arcshell.png` and crops: the starter ship fighting the Helix arcshell frigate (Bastion hull).
- `ingame/ingame-titan.png` and crops: the player in the Titan (standard fit), the longest heavy.
- `ingame/ingame-log.txt`: canvas sizes, positions, console errors.

## Not verified

- Nobody has played it, and it has not run on a phone (browser emulation is not a device). `npm run qa:capture` was not run, per the brief.
- Each new hull and each detail was judged by the agent at 1x and 4x only; the owner has not seen them.
- Stations stay their old size, so a heavy (115 to 146 px) is now longer than Dock Nine's sprite (96). That is the separate station-scale question in `docs/design/ship-scale/README.md`.
