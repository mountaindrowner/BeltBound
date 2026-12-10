# M7-SHIP-SCALE-MEDIUM: the nine other medium hulls redrawn bigger (2026-12-10, candidate)

Owner, 2026-12-10, after the pilot: "Yes keep going." This batch redraws the nine medium hulls the pilot left (the Mole was in the pilot) at their new lengths from `docs/design/ship-scale/README.md`, with the pilot's method (`docs/testing/evidence/m7-ship-scale-pilot/README.md`). All art here is **candidate** (ART_REVIEW).

| Hull | Drawn length (opaque, nose up) | Drawn width | Canvas | Collision radius |
|---|---|---|---|---|
| Lantern `hull.vela.lantern` | 53 → **65** | 32 → 38 | 40x56 → 48x68 | 16 → 20 |
| Jackal `hull.ragline.jackal` | 53 → **65** | 48 → 59 | 50x54 → 62x68 | 20 → 25 |
| Wasp `hull.helix.wasp` | 55 → **67** | 44 → 52 | 44x55 → 54x68 | 18 → 22 |
| Shade `hull.ragline.shade` | 57 → **70** | 39 → 48 | 42x58 → 52x72 | 18 → 22 |
| Tern `hull.helix.tern` | 58 → **71** | 42 → 50 | 44x58 → 54x72 | 20 → 24 |
| Sifter `hull.ragline.sifter` | 59 → **72** | 45 → 54 | 48x60 → 58x74 | 20 → 24 |
| Osprey `hull.tessel.osprey` | 59 → **72** | 56 → 68 | 56x59 → 68x74 | 24 → 29 |
| Manta `hull.pelagi.manta` | 60 → **74** | 58 → 70 | 60x68 → 74x84 | 22 → 27 |
| Mule `hull.union.mule` | 68 → **84** | 56 → 70 | 56x72 → 72x88 | 26 → 32 |

Hostiles and scenario ships that fly these hulls grow in the same proportion (`content/enemies.json`, `content/scenarios.json`): the Red Wake skirmisher (Jackal) 18 → 22, runner (Shade) 15 → 18, missile raider (Sifter) 18 → 22; the Helix patrol corvette (Tern) 20 → 24; the Tallyman and the Long Count (Mule) 26 → 32.

## Redrawn, not stretched

Each hull is a new recipe at the same pixel size, in its maker's palette and grammar (`art/recipes/hulls/*.json`). The old outline, parts and colour plan stay so each ship still reads as itself; the extra pixels go into structure. No scaling of the old picture was used.

- **Lantern** (Vela survey ship): the dish, the feed horn, the thin body, the swept fins and the starboard sampling arm kept. New: a wider dish with a deeper rim and a taller collared feed horn, a large blue window, a panelled spine, longer swept wings with teal edges and a flared root, a jointed sampling arm with its red tip. Three small shape choices keep its mount kinds (below).
- **Jackal** (Ragline pirate scrapper): the boarding claw on its boom, the patched main hull, the stolen Vela engine pod to starboard and the little port engine on a strut kept. New: hooked claw jaws on a boxed head, a hydraulic line along the boom, more hull patches with a hazard strip, a grilled Vela pod with its teal stripe and a rust band and a bigger bell, a whip aerial with a red tip light.
- **Wasp** (Helix interceptor): the spike nose, the mandible prongs, the stepped side blades with their four blue stones and the outer vanes kept, mirrored. New: a taller spike with a stepped collar, longer mandible prongs (set a pixel further out so they stay clear of the body when they lean), gold-framed windows down each blade, a longer panelled spine, a notched stern.
- **Shade** (Ragline stealth runner): the dark needle nose with its red eye, the chevron spine, the long port nacelle on its strut, the starboard pylon and the rust engine box kept. New: a taller nose with a stepped tip, more chevrons, a longer nacelle, a boxed pylon, a riveted engine box with two bells.
- **Tern** (Helix patrol corvette): the twin gun towers, the sponsons, the dome bridge with its blue stone, the flank blocks and the twin thrusters kept. New: taller towers with windows and twin barrels, ribbed flank blocks with blue lights, a stern deck with brass trim.
- **Sifter** (Ragline crane barge): the torch at the nose, the crane clamp on its neck to starboard, the rust hull with the ore window, the big port engine and the small starboard one kept. New: a longer torch housing, a lattice crane boom, a boxed clamp head, a bigger ore window, a grilled port engine with a wide bell.
- **Osprey** (Tessel modular): every module still a separate block on the Tessel grid with one-pixel seams; the stone prow, the side columns, the pods, the wings and tips and the three stern bays kept. New: a bigger stone prow, a lit core block, longer slotted columns, wider wings, bays with twin nozzles.
- **Manta** (Pelagi living ship): the soft swept wing with its frilled edge, the coral mantle down the middle, the steel mouth, the barbels, the siphons and the tail whip kept. New: more veins and pale spots, chromatophores in rows, a riveted mantle edge, a bigger mouth grille.
- **Mule** (Union hauler): the bridge block with the cutter and the aerial, the spine, the cargo racks either side, the hazard crossbar and the stern block over four thrusters kept. New: bigger cargo crates (two rows more of rack), a grilled stern block, a larger bridge window. The canvas is 72x88 with a pixel of room each side so the Union standard frame stays on the 4-px grid (`tests/integration/art-pipeline.test.ts`).

Pictures (cropped to the drawn ship, whole-number scale only):
- `{hull}-old-vs-new-1x.png` and `-4x.png` for each of the nine.
- `lineup-by-class-1x.png`, `lineup-by-class-2x.png`: every flown hull at true scale by class; this batch labelled in gold, the pilot's three in blue.

## What follows the hull

- **Gun spots:** the nine are added to `RESIZED_MARKS` in `tools/art/hardpoint-plan.ts` (the owner's marks file untouched), then `hardpoint-plan --apply`, `main-mounts --apply`, `hull-arcs` and `hull-turning` regenerated. Every slot and extra mount keeps its id, count and mount kind on all nine (compared with HEAD), so saves load unchanged; no save schema change. Only these nine hulls' entries changed in the generated files.
- **The Lantern's mount kinds:** on the first redraw the planner made its two side guns turrets and its extra a main mount. Three shape choices bring the old kinds back: the body between the guns is a pixel narrower (the guns sit on an edge, not a solid block), the wing root flares (the straight wall face is too short for a side rack), and the feed-horn collar sits higher with a stepped dish horn (no 3-px straight face for the extra, so it is a deck turret, promoted to the main mount as before).
- **Turning, engines, lights, utility and mining seats, ward stones, gems, signature seams, glass:** re-placed on the new pixels in each recipe; damage and light layers compiled from the new pictures. The Jackal's claw kit anchor moved to (-21,-27) so it lies within reach of the jaw base.
- **Docks:** the widest of the nine (Mule, radius 32) is far inside every dock radius; no dock changed.
- **Tests whose numbers follow the sizes:** `tests/integration/sigils.test.ts` (the Jackal's fold, two lengths of 50), `hardpoints-escort-arcs.test.ts` (the Jackal's and Sifter's new gun spots), `combat-style-stick.test.ts` (one target moved so the skirmisher's larger edge does not touch the aim line).

## Ship life, re-cut

Same parts, moves, lags, cycles and signature moves (`docs/design/ship-life/README.md`), cut again on the new pixels (`art/recipes/ship-life/*.json`; each part's rectangle includes its own outline ring). `node tools/qa/ship-life-sheet.ts` on the nine: **rest pose identical to the atlas sprite on all nine**; palette and hard alpha clean.

Cracks (hull pixels that open with hull on both sides) and holes, HEAD before the redraw against now:

| Hull | HEAD | Now |
|---|---|---|
| Lantern | 0 cracks; 1 hole | **0; no holes** |
| Mule, Sifter | 0 | **0** |
| Shade | 4 moments, 4 px; 1 hole | **0** (tour: 3 frames of 4 px in a fast swing) |
| Tern | 0 moments; tour 14 frames of 2 px | same |
| Wasp | 0 moments; tour 3 frames of 5 px | 0 moments; tour 3 frames of 6 px |
| Jackal | 19 moments, at most 4 px; 1 hole | 28 moments, at most 8 px; 2 holes |
| Manta | 34 moments, at most 10 px; 7 holes | 28 moments, at most 6 px; 10 holes |
| Osprey | 324 moments, at most 41 px; 12 holes | 402 moments, at most 51 px; 15 holes |

The cracks left are of the kinds HEAD already had: the Jackal's jaw hinges and claw lean, the Manta's barbel roots and wing-sweep notches, and the Osprey's Tessel seams (its modules are separate blocks that open a one-pixel seam by design; `tests/unit/ship-life-polish.test.ts` expects them to open). In the game the polish pass's hole fill closes the pinholes. In `life/`: `{hull}-strip-1x.png`, `-strip-4x.png`, `-moves.txt` (every move with its crack count) and a tour GIF (`python3 -I tools/qa/ship-life-gif.py`) per hull, and `contact-sheet-1x.png`.

## In the game

`node tools/qa/m7-ship-scale-medium-capture.ts` (after `npm run build`): production build, headless Chromium, 1280x720, combat tester with "Can't die".
- `ingame/ingame-mule.png` and crops: the player in the Mule (standard fit) against a scavenger Gnat.
- `ingame/ingame-skirmisher.png` and crops: the starter ship against the Red Wake skirmisher (a Jackal).
- Canvas 640x270 in both (no big-ship view for mediums). No console errors (`ingame/ingame-log.txt`).

## Not verified

- Nobody has played it; not on a phone (browser emulation is not a device). `npm run qa:capture` not run (per brief).
- Cracks are not 0 on the Jackal, Manta and Osprey (HEAD's were not either); no stretch joints added for them.
- Only the Mule and the Jackal were seen in the running game; the other seven were checked on the sheets, strips and tours only.
- The heavies and capitals are in other batches, so for now the mediums may sit close to some heavies' lengths.
