# Gun re-seat to the owner's rules (M6-HARDPOINTS-05)

Status: **candidate**, waiting for the owner. All art here is candidate until the owner approves it in `docs/production/ART_REVIEW.md`.

The owner confirmed the gun seating rules on 2026-12-06 (`../gun-placer/owner-rules.md`, DECISIONS 2026-12-06). This ticket re-seats the guns on all 31 hulls with guns to those rules through the normal pipeline: the gun part art (`art/recipes/kits/`), the seating rules (`tools/art/lib/hardpoint-seat.ts`), the plan and hull anchors (`node tools/art/hardpoint-plan.ts --apply`), `content/hull-arcs.json` (`node tools/art/hull-arcs.ts`) and the art hashes (`npm run art:compile -- --update-hashes`).

## The sheets

Each hull twice, before (today's game, commit `a833062`) on the left and after on the right, every built-in gun and every extra spot fitted. Every spot carries an autocannon, except the Hammerhead's rear-bar spots (`extra-3`, `extra-4`), which carry a missile pod as in the owner's example. Nearest-neighbour, whole-number scale per class.

| Sheet | Hulls | Scale |
|---|---|---|
| `reseat-small.png` | Burro, Gnat, Kestrel, Needle, Pipit | 5x |
| `reseat-medium.png` | Jackal, Lantern, Manta, Mole, Mule, Osprey, Shade, Sifter, Tern, Wasp | 4x |
| `reseat-heavy.png` | Atlas, Bastion, Chimera, Dredger, Hammerhead, Hearth, Nomad, Reliquary, Specter, Titan | 3x |
| `reseat-capital.png` | Dominion, Forge Ark, Leviathan, Meridian One, Mothership, Worldbreaker | 3x |

Made by `node tools/qa/reseat-sheet.ts render <dir>` (once on the tree before the change, once after) and `node tools/qa/reseat-sheet.ts sheets <before> <after> docs/design/hardpoints/reseat`.

`lantern-explainer.png`: the Lantern before and after at 8x, its extra spot (`extra-1`) circled in each, for the owner's open question about it. Made by `node tools/qa/reseat-sheet.ts explain <before> <after> hull.vela.lantern extra-1 docs/design/hardpoints/reseat/lantern-explainer.png "before: extra gun spot on the right side" "after: the same spot as a turret in the middle"`.

## How each rule was applied

1. **A base touches the ship along a full edge.** Every edge gun's base is a flat plate whose wide edge (the seam) lies on the hull's own outline along one straight face, every seam pixel on the face, nothing past the face's end, no other base pixel on the hull. There are no more "touching a rounded edge" seats. Tested on every seat.
2. **Side guns on outer walls; the side mount is the front base turned sideways.** The side bases are now generated from the front base by a quarter turn (`kit-parts.ts` `turned`), so they are the same plate. The barrel is hinged on the middle of the plate's outer edge and points forward at rest.
3. **Nose and pod guns follow the same rule**: the same plate on a forward face.
4. **Turrets inside the outline, apart, never over an edge.** Every ring pixel is on the hull, every two rings are at least one clear pixel apart, and no ring lies under an edge gun or a rack. Rings are 12 px (the even-width ring) on every hull whose mirror line falls between two pixels (and on the asymmetric hulls), so a ring on the line is exactly centred; 11 px only on the Mothership, whose mirror line runs through a pixel column. A pair that will not fit apart first moves apart, then goes onto the mirror line one behind the other, and only if neither fits does it change (see "Mount changes").
5. **Missile racks built into the hull.** A missile pod on an edge seat is now a rack of tubes set into the hull at the seat, its outer edge on the face, and nothing that turns. Every edge seat leaves room for one (4 deep by 5 long with the long plate, 3 by 3 with the short one), so a pod can be fitted on any spot. On a turret spot it is a deck rack with no ring.
6. **Turrets keep the outline; side-gun parts drop it.** Bases, barrels and racks have no outline; turret kits and rings keep it. Because the outline-free plate read too small (the lead's note and the Kestrel zoom), the plate is the longer, flatter one the owner allowed: **5 px long, 2 deep** (6 on the mirror line). Where a face is too short for it (a rounded wing tip, a narrow prong) the **short plate** (3 px, the long one without its end columns) is used; on the Wasp's needle nose, the only face for its centred nose gun is 2 px wide, so it takes a 2 px **tip plate**.
7. **No overlapping turrets; exact mirror symmetry.** Mirrored pairs are seated together and drawn as exact pixel mirrors for every gun kit (tested), including the owner's Kestrel, Hammerhead and Meridian One placements.

The owner's examples are matched exactly: Kestrel `weapon-1` and `extra-1` on the outer walls of the two nose prongs, on the owner's rows (-20 to -16, centred on -18), mirrored; one 12 px turret (`extra-2`) centred on the mirror line at 0,7. Hammerhead `extra-3` and `extra-4` are racks built into both ends of the rear bar, centred on the bar's end wall, mirrored. Meridian One `weapon-1` and `weapon-2` (owner, 2026-12-07) are a mirrored pair of side guns on the two flat side faces of the nose.

## Mount changes (mechanics)

Every hull keeps its number of built-in guns and extra spots, and every slot and spot keeps its id, so saves load unchanged (no save schema change). Ten spots change mount kind; this changes where those guns can fire (their arcs in `content/hull-arcs.json`), not what can be fitted there (weapons fit any mount; point defence fits every mount; mining lasers only fixed spots, and no fixed spot changed).

| Hull | Spot | Before | After | Why |
|---|---|---|---|---|
| Kestrel | extra-1 | turret | port (side gun on the left nose prong) | Owner's example |
| Hammerhead | extra-3, extra-4 | turret pair | port and starboard (racks in the rear bar's ends) | Owner's example |
| Meridian One | weapon-1, weapon-2 | turret pair | port and starboard side guns on the nose's flat side faces | Owner, 2026-12-07: the rules had stacked the two turrets on the nose tip, which read cramped |
| Needle | extra-1, extra-2 | turret pair | port and starboard side guns | No room for two rings apart, side by side or on the mirror line |
| Reliquary | extra-1, extra-2 | turret pair | port and starboard guns on the tail's forward face | Same |
| Lantern | extra-1 | starboard | turret, centred on the mirror line | No straight face for a base anywhere in reach on that side: a base there would float or its barrel would cross the hull |

The owner's rule 4 says "if two won't fit apart, the ship gets one, centred". Taken literally that removes a spot, which would break saves that opened or fitted it, so it was not applied that way: the pair keeps both spots and becomes two mirrored side guns instead. The owner agreed on 2026-12-07 (see "Owner answers").

## Other notable moves

- **Manta** `weapon-1`/`weapon-2`: the hull's edges are stepped curves with no straight run near the old points, so the guns moved 27 px to the wing ends (the outer walls, 5 rows straight), as rule 2 allows. A big visual and arc change.
- **Meridian One** `weapon-1`/`weapon-2` (owner, 2026-12-07): the two turrets on the ring's front arms could not stay there (their rings did not fit wholly on the arms); the rules first stacked them one behind the other on the nose tip, which the owner found cramped. They are now a mirrored pair of side guns on the nose's two flat side faces (its widest run, rows -59 to -54), long plates flush at the face's front end, hinges at -11,-57 and 11,-57, barrels forward at rest: 16.6 px from the original points. Each fires over 138 degrees centred 49 degrees off the nose to its own side (was 356 degrees as a turret). No TTK row changed (no fight in `ttk.ts` flies the Meridian One).
- **Forge Ark** `weapon-1`/`weapon-2`: from the claws' side walls (a corner contact) to their forward faces, 20 px; `weapon-3`/`weapon-4` 10 px.
- **Titan** `weapon-3`/`weapon-4` 15 px, **Mole** `extra-1`/`extra-2` 11 px (rings moved inside the hull and apart).
- **Wasp** `weapon-1`: the centred nose gun on the needle tip with the tip plate.
- **Gnat** `weapon-2` (asymmetric hull): from a fore face to the starboard wall behind it, 15 px. **Tern** `weapon-3`/`weapon-4` 8 px, **Shade** `weapon-2` 7 px, **Sifter** `extra-2` 7 px, **Needle** `weapon-1`/`weapon-2` 6 px; every other move is under 5 px.
- Every turret pair on an even-width hull now uses the 12 px ring centred on its point (before: an 11 px ring and its mirror), so pairs mirror exactly and a ring on the line is centred.
- No seat is left with a compromise (nested under a step, barrel across the hull).

## Balance (`node tools/balance/ttk.ts`)

Before (`a833062`) and after, only rows flown on the re-seated Shade and one Jackal row changed (positions move the guns, so hit rates and timing shift slightly):

| Boss | Loadout | Minutes before -> after | Notes |
|---|---|---|---|
| Breaker | ch3 Shade AC+PL+PL | 3.3 -> 3.3 | its hit rate 80% -> 79% |
| Breaker | ch3 Shade AC+PL+PL sink+shield | 3.0 -> 2.9 | |
| Crownbreaker | ch4 Shade AC+PL+ION | not beaten -> not beaten | your hit rate 83% -> 82% |
| Crownbreaker | ch4 Shade RAIL+PL+MSL sink+PD+armour | 3.2 -> 2.9 | |
| Comet Maw | ch4 Jackal RAIL+PL+spot MSL | 4.2 -> 4.2 | your hit rate 87% -> 86% |
| Comet Maw | ch5 Shade AC+RAIL+ION | not beaten -> not beaten | phase changes 2 -> 1, overheats 3 -> 2 |
| Glassmother | ch6 Shade AC+RAIL+ION | 8.0 -> 9.0 | |
| Glassmother | ch5 Shade AC+AC+MSL | 5.4 -> 5.6 | |
| Glassmother | ch5 Shade PL+PL+PL | 10.0 -> 8.0 | overheats 6 -> 8 |
| Glassmother | ch4 Shade RAIL+PL+MSL | 5.3 -> 5.2 | |
| Glassmother | ch4 Shade AC+PL+ION | not beaten -> not beaten | its hit rate 78% -> 79% |

No fight changed between beaten and not beaten.

## Owner answers (2026-12-07)

1. Rule 4 ("the ship gets one, centred"): a hull with no room for two turrets keeps both spots as a mirrored pair of side guns (Needle, Reliquary). **Yes.**
2. The long plate (5 by 2) with short (3 by 2) and tip (2 by 2) fallbacks reads as bolted on. **Yes.**
3. The Manta's front guns on its wing tips. **Yes, for now.**
4. The Lantern's lone extra spot as a centred turret: the owner asked for a picture, `lantern-explainer.png` (the Lantern before and after at 8x, the spot circled in each). Still open: keep the Lantern's extra spot as a turret in the middle? Suggested answer: yes, because its right side has no flat place to bolt a gun base.
5. Meridian One: the owner asked for the two nose guns on the nose's flat side faces instead of stacked on the tip. **Done** (OWNER_SEATS in `tools/art/hardpoint-plan.ts`).

## Per hull: what moved

Every slot and spot, before -> after: its seat (side wall, fore face or turret ring, with the hand and plate where they are not the default), its point (`at`, the barrel's hinge or the turret's swivel, pixel offsets from the hull pivot, ship facing north) and how far it moved, then where along its face it sits (`tip`, `end`, `centre`, `held`, `axis`, `owner` or `deck`). A seat with no change shown kept its seat and only its point moved (the plate is a different shape now).

### Dominion (C)
Built-in guns 10 -> 10, extra spots 4 -> 4.

- weapon-1: turret ring -> turret ring (centred); at -21,-43 -> -21,-43 (0.0 px); deck
- weapon-2: turret ring -> turret ring (centred); at 21,-43 -> 21,-43 (0.0 px); deck
- weapon-3: turret ring -> turret ring (centred); at -35,-1 -> -35,-1 (0.0 px); deck
- weapon-4: turret ring -> turret ring (centred); at 35,-1 -> 35,-1 (0.0 px); deck
- weapon-5: turret ring -> turret ring (centred); at -35,13 -> -35,13 (0.0 px); deck
- weapon-6: turret ring -> turret ring (centred); at 35,13 -> 35,13 (0.0 px); deck
- weapon-7: turret ring -> turret ring (centred); at -7,27 -> -7,27 (0.0 px); deck
- weapon-8: turret ring -> turret ring (centred); at 7,27 -> 7,27 (0.0 px); deck
- weapon-9: turret ring -> turret ring (centred); at -35,41 -> -35,41 (0.0 px); deck
- weapon-10: turret ring -> turret ring (centred); at 35,41 -> 35,41 (0.0 px); deck
- extra-1: turret ring -> turret ring (centred); at -49,41 -> -49,41 (0.0 px); deck
- extra-2: turret ring -> turret ring (centred); at 49,41 -> 49,41 (0.0 px); deck
- extra-3: turret ring -> turret ring (centred); at -35,69 -> -35,69 (0.0 px); deck
- extra-4: turret ring -> turret ring (centred); at 35,69 -> 35,69 (0.0 px); deck

### Forge Ark (C)
Built-in guns 4 -> 4, extra spots 4 -> 4.

- weapon-1: port wall -> fore face; at -43,-49 -> -38,-30 (19.6 px); held
- weapon-2: starboard wall -> fore face; at 43,-49 -> 38,-30 (19.6 px); held
- weapon-3: fore face -> fore face (short plate); at -35,52 -> -45,53 (10.0 px); tip
- weapon-4: fore face -> fore face (short plate); at 35,52 -> 45,53 (10.0 px); tip
- extra-1: at -49,-7 -> -50,-6 (1.4 px); held
- extra-2: at 49,-7 -> 50,-6 (1.4 px); held
- extra-3: turret ring -> turret ring (centred); at -12,54 -> -12,54 (0.0 px); deck
- extra-4: turret ring -> turret ring (centred); at 12,54 -> 12,54 (0.0 px); deck

### Leviathan (C)
Built-in guns 8 -> 8, extra spots 4 -> 4.

- weapon-1: turret ring -> turret ring (centred); at -11,-36 -> -10,-36 (1.0 px); deck
- weapon-2: turret ring -> turret ring (centred); at 11,-36 -> 10,-36 (1.0 px); deck
- weapon-3: at -27,-10 -> -28,-8 (2.2 px); tip
- weapon-4: at 27,-10 -> 28,-8 (2.2 px); tip
- weapon-5: turret ring -> turret ring (centred); at -22,8 -> -22,8 (0.0 px); deck
- weapon-6: turret ring -> turret ring (centred); at 22,8 -> 22,8 (0.0 px); deck
- weapon-7: turret ring -> turret ring (centred); at -33,30 -> -31,30 (2.0 px); deck
- weapon-8: turret ring -> turret ring (centred); at 33,30 -> 31,30 (2.0 px); deck
- extra-1: at 0,-14 -> 0,-14 (0.0 px); axis
- extra-2: at 0,8 -> 0,8 (0.0 px); axis
- extra-3: turret ring -> turret ring (centred); at -11,41 -> -11,41 (0.0 px); deck
- extra-4: turret ring -> turret ring (centred); at 11,41 -> 11,41 (0.0 px); deck

### Meridian One (C)
Built-in guns 8 -> 8, extra spots 0 -> 0.

- weapon-1: **mount turret -> port**; turret ring -> port wall; at -18,-42 -> -11,-57 (16.6 px); owner
- weapon-2: **mount turret -> starboard**; turret ring -> starboard wall; at 18,-42 -> 11,-57 (16.6 px); owner
- weapon-3: port wall -> port wall (short plate); at -46,-21 -> -47,-20 (1.4 px); tip
- weapon-4: starboard wall -> starboard wall (short plate); at 46,-21 -> 47,-20 (1.4 px); tip
- weapon-5: port wall -> port wall (short plate); at -46,18 -> -47,19 (1.4 px); tip
- weapon-6: starboard wall -> starboard wall (short plate); at 46,18 -> 47,19 (1.4 px); tip
- weapon-7: at -9,53 -> -10,56 (3.2 px); end
- weapon-8: at 9,53 -> 10,56 (3.2 px); end

### Mothership (C)
Built-in guns 4 -> 4, extra spots 4 -> 4.

- weapon-1: at 0,-72 -> 0,-72 (0.0 px); axis
- weapon-2: at 0,-60 -> 0,-60 (0.0 px); axis
- weapon-3: at -12,-36 -> -13,-36 (1.0 px); deck
- weapon-4: at 13,-36 -> 14,-36 (1.0 px); deck
- extra-1: at -36,12 -> -36,12 (0.0 px); deck
- extra-2: at 37,12 -> 37,12 (0.0 px); deck
- extra-3: at -12,24 -> -13,26 (2.2 px); deck
- extra-4: at 13,24 -> 14,26 (2.2 px); deck

### Worldbreaker (C)
Built-in guns 2 -> 2, extra spots 2 -> 2.

- weapon-1: at -45,-32 -> -46,-30 (2.2 px); tip
- weapon-2: at 45,-32 -> 46,-30 (2.2 px); tip
- extra-1: turret ring -> turret ring (centred); at -28,41 -> -28,41 (0.0 px); deck
- extra-2: turret ring -> turret ring (centred); at 28,41 -> 28,41 (0.0 px); deck

### Atlas (H)
Built-in guns 2 -> 2, extra spots 2 -> 2.

- weapon-1: at -15,-10 -> -16,-8 (2.2 px); tip
- weapon-2: at 15,-10 -> 16,-8 (2.2 px); tip
- extra-1: turret ring -> turret ring (centred); at -24,26 -> -24,26 (0.0 px); deck
- extra-2: turret ring -> turret ring (centred); at 24,26 -> 24,26 (0.0 px); deck

### Bastion (H)
Built-in guns 5 -> 5, extra spots 2 -> 2.

- weapon-1: at 0,-26 -> 0,-26 (0.0 px); axis
- weapon-2: at -16,-21 -> -17,-19 (2.2 px); tip
- weapon-3: at 16,-21 -> 17,-19 (2.2 px); tip
- weapon-4: at -22,-11 -> -23,-9 (2.2 px); tip
- weapon-5: at 22,-11 -> 23,-9 (2.2 px); tip
- extra-1: turret ring -> turret ring (centred); at -7,16 -> -7,16 (0.0 px); deck
- extra-2: turret ring -> turret ring (centred); at 7,16 -> 7,16 (0.0 px); deck

### Chimera (H)
Built-in guns 2 -> 2, extra spots 2 -> 2.

- weapon-1: turret ring -> turret ring (centred); at -9,-7 -> -8,-7 (1.0 px); deck
- weapon-2: turret ring -> turret ring (centred); at 12,-7 -> 11,-7 (1.0 px); deck
- extra-1: turret ring -> turret ring (centred); at 5,14 -> 5,14 (0.0 px); deck
- extra-2: turret ring -> turret ring (centred); at -2,21 -> -4,23 (2.8 px); deck

### Dredger (H)
Built-in guns 4 -> 4, extra spots 4 -> 4.

- weapon-1: at -29,-4 -> -30,-3 (1.4 px); held
- weapon-2: at 29,-4 -> 30,-3 (1.4 px); held
- weapon-3: at -29,15 -> -30,15 (1.0 px); end
- weapon-4: at 29,15 -> 30,15 (1.0 px); end
- extra-1: turret ring -> turret ring (centred); at -6,-9 -> -7,-9 (1.0 px); deck
- extra-2: turret ring -> turret ring (centred); at 6,-9 -> 7,-9 (1.0 px); deck
- extra-3: turret ring -> turret ring (centred); at -6,15 -> -7,15 (1.0 px); deck
- extra-4: turret ring -> turret ring (centred); at 6,15 -> 7,15 (1.0 px); deck

### Hammerhead (H)
Built-in guns 2 -> 2, extra spots 4 -> 4.

- weapon-1: port wall -> port wall (short plate); at -36,-34 -> -37,-33 (1.4 px); tip
- weapon-2: starboard wall -> starboard wall (short plate); at 36,-34 -> 37,-33 (1.4 px); tip
- extra-1: at -21,4 -> -22,5 (1.4 px); held
- extra-2: at 21,4 -> 22,5 (1.4 px); held
- extra-3: **mount turret -> port**; turret ring -> port wall; at -18,33 -> -30,34 (12.0 px); owner
- extra-4: **mount turret -> starboard**; turret ring -> starboard wall; at 18,33 -> 30,34 (12.0 px); owner

### Hearth (H)
Built-in guns 6 -> 6, extra spots 2 -> 2.

- weapon-1: port wall -> port wall (short plate); at -32,-42 -> -33,-41 (1.4 px); tip
- weapon-2: starboard wall -> starboard wall (short plate); at 32,-42 -> 33,-41 (1.4 px); tip
- weapon-3: turret ring -> turret ring (centred); at -18,-9 -> -18,-9 (0.0 px); deck
- weapon-4: turret ring -> turret ring (centred); at 18,-9 -> 18,-9 (0.0 px); deck
- weapon-5: turret ring -> turret ring (centred); at -4,19 -> -7,19 (3.0 px); deck
- weapon-6: turret ring -> turret ring (centred); at 4,19 -> 7,19 (3.0 px); deck
- extra-1: at -32,16 -> -33,18 (2.2 px); tip
- extra-2: at 32,16 -> 33,18 (2.2 px); tip

### Nomad (H)
Built-in guns 4 -> 4, extra spots 0 -> 0.

- weapon-1: at 0,-22 -> 0,-22 (0.0 px); axis
- weapon-2: port wall -> port wall (short plate); at -26,-15 -> -27,-14 (1.4 px); tip
- weapon-3: starboard wall -> starboard wall (short plate); at 26,-15 -> 27,-14 (1.4 px); tip
- weapon-4: at 0,2 -> 0,2 (0.0 px); axis

### Reliquary (H)
Built-in guns 3 -> 3, extra spots 2 -> 2.

- weapon-1: at 0,-26 -> 0,-27 (1.0 px); axis
- weapon-2: at -30,-15 -> -31,-17 (2.2 px); tip
- weapon-3: at 30,-15 -> 31,-17 (2.2 px); tip
- extra-1: **mount turret -> port**; turret ring -> fore face; at -4,30 -> -5,25 (5.1 px); tip
- extra-2: **mount turret -> starboard**; turret ring -> fore face; at 4,30 -> 5,25 (5.1 px); tip

### Specter (H)
Built-in guns 4 -> 4, extra spots 1 -> 1.

- weapon-1: turret ring -> turret ring (centred); at -12,-5 -> -10,-5 (2.0 px); deck
- weapon-2: turret ring -> turret ring (centred); at 12,-5 -> 10,-5 (2.0 px); deck
- weapon-3: turret ring -> turret ring (centred); at -18,7 -> -16,7 (2.0 px); deck
- weapon-4: turret ring -> turret ring (centred); at 18,7 -> 16,7 (2.0 px); deck
- extra-1: at 0,13 -> 0,13 (0.0 px); axis

### Titan (H)
Built-in guns 6 -> 6, extra spots 0 -> 0.

- weapon-1: at -39,-41 -> -40,-41 (1.0 px); end
- weapon-2: at 39,-41 -> 40,-41 (1.0 px); end
- weapon-3: turret ring -> turret ring (centred); at -4,-26 -> -7,-11 (15.3 px); deck
- weapon-4: turret ring -> turret ring (centred); at 4,-26 -> 7,-11 (15.3 px); deck
- weapon-5: turret ring -> turret ring (centred); at -4,38 -> -7,38 (3.0 px); deck
- weapon-6: turret ring -> turret ring (centred); at 4,38 -> 7,38 (3.0 px); deck

### Jackal (M)
Built-in guns 2 -> 2, extra spots 2 -> 2.

- weapon-1: at 22,-2 -> 23,-1 (1.4 px); held
- weapon-2: at 22,16 -> 23,16 (1.0 px); end
- extra-1: turret ring -> turret ring (centred); at -4,-5 -> -7,-5 (3.0 px); deck
- extra-2: turret ring -> turret ring (centred); at 4,-5 -> 7,-5 (3.0 px); deck

### Lantern (M)
Built-in guns 2 -> 2, extra spots 1 -> 1.

- weapon-1: at -7,-1 -> -8,-3 (2.2 px); centre
- weapon-2: at 7,-1 -> 8,-3 (2.2 px); centre
- extra-1: **mount starboard -> turret**; starboard wall -> turret ring (centred); at 7,-8 -> 0,4 (13.9 px); axis

### Manta (M)
Built-in guns 2 -> 2, extra spots 2 -> 2.

- weapon-1: fore face -> port wall; at -12,-20 -> -30,0 (26.9 px); tip
- weapon-2: fore face -> starboard wall; at 12,-20 -> 30,0 (26.9 px); tip
- extra-1: turret ring -> turret ring (centred); at -8,-7 -> -8,-7 (0.0 px); deck
- extra-2: turret ring -> turret ring (centred); at 8,-7 -> 8,-7 (0.0 px); deck

### Mole (M)
Built-in guns 2 -> 2, extra spots 2 -> 2.

- weapon-1: at -4,-21 -> -4,-20 (1.0 px); held
- weapon-2: at 4,-21 -> 4,-20 (1.0 px); held
- extra-1: turret ring -> turret ring (centred); at -4,2 -> -7,13 (11.4 px); deck
- extra-2: turret ring -> turret ring (centred); at 4,2 -> 7,13 (11.4 px); deck

### Mule (M)
Built-in guns 2 -> 2, extra spots 4 -> 4.

- weapon-1: fore face -> fore face (short plate); at -3,-36 -> -3,-35 (1.0 px); tip
- weapon-2: fore face -> fore face (short plate); at 3,-36 -> 3,-35 (1.0 px); tip
- extra-1: at -26,-12 -> -27,-10 (2.2 px); tip
- extra-2: at 26,-12 -> 27,-10 (2.2 px); tip
- extra-3: at -28,2 -> -27,-2 (4.1 px); end
- extra-4: at 28,2 -> 27,-2 (4.1 px); end

### Osprey (M)
Built-in guns 2 -> 2, extra spots 2 -> 2.

- weapon-1: at -28,-2 -> -29,0 (2.2 px); tip
- weapon-2: at 28,-2 -> 29,0 (2.2 px); tip
- extra-1: at 0,3 -> 0,3 (0.0 px); axis
- extra-2: at 0,18 -> 0,19 (1.0 px); axis

### Shade (M)
Built-in guns 3 -> 3, extra spots 2 -> 2.

- weapon-1: at 3,-27 -> 4,-25 (2.2 px); tip
- weapon-2: at -3,-27 -> -4,-20 (7.1 px); end
- weapon-3: at 16,-22 -> 17,-20 (2.2 px); tip
- extra-1: at -17,-2 -> -18,-4 (2.2 px); tip
- extra-2: at -17,10 -> -18,10 (1.0 px); end

### Sifter (M)
Built-in guns 1 -> 1, extra spots 2 -> 2.

- weapon-1: at 26,-29 -> 27,-25 (4.1 px); end
- extra-1: turret ring -> turret ring (centred); at 1,3 -> 1,3 (0.0 px); deck
- extra-2: turret ring -> turret ring (centred); at 1,8 -> 1,15 (7.0 px); deck

### Tern (M)
Built-in guns 4 -> 4, extra spots 2 -> 2.

- weapon-1: at -15,-28 -> -16,-26 (2.2 px); tip
- weapon-2: at 15,-28 -> 16,-26 (2.2 px); tip
- weapon-3: at -21,2 -> -17,-5 (8.1 px); end
- weapon-4: at 21,2 -> 17,-5 (8.1 px); end
- extra-1: turret ring -> turret ring (centred); at -5,9 -> -7,9 (2.0 px); deck
- extra-2: turret ring -> turret ring (centred); at 5,9 -> 7,9 (2.0 px); deck

### Wasp (M)
Built-in guns 5 -> 5, extra spots 4 -> 4.

- weapon-1: fore face (centred) -> fore face (centred, tip plate); at 0,-31 -> 0,-30 (1.0 px); axis
- weapon-2: at -15,-10 -> -16,-8 (2.2 px); tip
- weapon-3: at 15,-10 -> 16,-8 (2.2 px); tip
- weapon-4: turret ring -> turret ring (centred); at -8,5 -> -8,5 (0.0 px); deck
- weapon-5: turret ring -> turret ring (centred); at 8,5 -> 8,5 (0.0 px); deck
- extra-1: at -22,15 -> -23,13 (2.2 px); tip
- extra-2: turret ring -> turret ring (centred); at -4,17 -> -7,17 (3.0 px); deck
- extra-3: turret ring -> turret ring (centred); at 4,17 -> 7,17 (3.0 px); deck
- extra-4: at 22,15 -> 23,13 (2.2 px); tip

### Burro (S)
Built-in guns 2 -> 2, extra spots 0 -> 0.

- weapon-1: turret ring -> turret ring (centred); at -4,-4 -> -7,-4 (3.0 px); deck
- weapon-2: turret ring -> turret ring (centred); at 4,-4 -> 7,-4 (3.0 px); deck

### Gnat (S)
Built-in guns 3 -> 3, extra spots 0 -> 0.

- weapon-1: at 9,-13 -> 10,-11 (2.2 px); tip
- weapon-2: fore face -> starboard wall; at 6,-15 -> 11,-1 (14.9 px); tip
- weapon-3: at -9,-3 -> -10,-1 (2.2 px); tip

### Kestrel (S)
Built-in guns 1 -> 1, extra spots 2 -> 2.

- weapon-1: at 8,-20 -> 9,-18 (2.2 px); owner
- extra-1: **mount turret -> port**; turret ring -> port wall; at -4,7 -> -9,-18 (25.5 px); owner
- extra-2: turret ring -> turret ring (centred); at 4,7 -> 0,7 (4.0 px); owner

### Needle (S)
Built-in guns 2 -> 2, extra spots 4 -> 4.

- weapon-1: at -15,-8 -> -17,-2 (6.3 px); tip
- weapon-2: at 15,-8 -> 17,-2 (6.3 px); tip
- extra-1: **mount turret -> port**; turret ring -> port wall; at -4,3 -> -7,-5 (8.5 px); tip
- extra-2: **mount turret -> starboard**; turret ring -> starboard wall; at 4,3 -> 7,-5 (8.5 px); tip
- extra-3: at -16,14 -> -17,15 (1.4 px); held
- extra-4: at 16,14 -> 17,15 (1.4 px); held

### Pipit (S)
Built-in guns 2 -> 2, extra spots 2 -> 2.

- weapon-1: at -13,-3 -> -14,-1 (2.2 px); tip
- weapon-2: at 13,-3 -> 14,-1 (2.2 px); tip
- extra-1: at -13,11 -> -14,8 (3.2 px); held
- extra-2: at 13,11 -> 14,8 (3.2 px); held
