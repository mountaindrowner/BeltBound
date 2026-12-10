# M7-SHIP-SCALE-PILOT: Mole, Specter and Leviathan redrawn bigger (2026-12-10, candidate)

Owner, 2026-12-10: ships "aren't really bigger" class to class, and capitals "should be a bit bigger". The pilot redraws one ship per class at its new length from `docs/design/ship-scale/README.md` and shows it in the game before the other 23. All art here is **candidate** (ART_REVIEW).

| Hull | Class | Drawn length (opaque, nose up) | Canvas | Collision radius |
|---|---|---|---|---|
| Mole `hull.union.mole` | M | 51 → **62** | 48x56 → 60x64 | 21 → 26 |
| Specter `hull.helix.specter` | H | 72 → **104** | 52x76 → 76x108 | 24 → 35 |
| Leviathan `hull.helix.leviathan` | C | 145 → **210** | 96x150 → 136x212 | 54 → 78 (Crownbreaker 50 → 72) |

## Redrawn, not stretched

Each hull is a new recipe at the same pixel size, in its maker's palette and grammar (`art/recipes/hulls/{mole,specter,leviathan}.json`); the extra pixels go into structure and detail. No scaling of the old picture was used.

- **Mole** (Union Works digger): same silhouette, a gantry over a caged core with two hung cutters and two thruster pods. New: three-tooth red cutter crowns with hazard-banded heads and a knuckle on each stalk; warning lights, bolts and a two-row chevron hazard band on the gantry; doubled struts; the ore cages as 3-wide ochre bars; checker crates and a grilled hopper in the core; thruster pods with tank caps and wider bells; a riveted crossbar and a grilled stern block.
- **Specter** (Helix stealth frigate): the three stepped layers and the long nose kept. New: recessed brass step faces between the layers, a diagonal fold on the stern layer, boxed weapon flats, nav lights, notched nacelles and a longer drive; the signature seam runs further down the spine.
- **Leviathan** (Helix battlecruiser, the Crownbreaker): ram, armoured spine, three stepped armour flats, stern block, fins and six nozzles kept. New: a grooved ram on a collared neck; studs, seams, rivets and hatches on the first deck; a straight side-battery face on the second flat; a hex-stone hatch and bridge slit on the third; four turret domes a side; a grilled stern with a brass band and bolts; fin posts with lights; brass glow in the nozzles.

Pictures (cropped to the drawn ship, whole-number scale only):
- `{mole,specter,leviathan}-old-vs-new-1x.png` and `-4x.png`: old and new side by side.
- `lineup-by-class-1x.png`, `lineup-by-class-2x.png`: all 31 flown hulls at true scale by class, cheapest first; the three redrawn ones labelled in gold.

## What follows the hull

- **Gun spots:** the owner's marks are scaled to the new length in `tools/art/hardpoint-plan.ts` (`RESIZED_MARKS`; the owner's marks file `docs/design/hardpoints/owner-marks-2026-12-05.json` untouched), then `hardpoint-plan --apply`, `main-mounts --apply`, `hull-arcs`, `hull-turning` regenerated. Every slot and extra mount keeps its id, count and mount kind, so saves stay valid (no save schema change). Mole: tools ±22,-32, fixed guns ±4,-23, main 0,0, extras ±7,15. Specter: turrets ±18,-7 and ±26,10, main 0,-4, extra main 0,19. Leviathan: turrets ±16,-52, port/starboard ±35,-23, turrets ±32,12 and ±47,43, main 0,42, extra main 0,12, extras 0,-20 and ±16,59.
- **Turning:** stern pivot from the measured length (Mole 62/22, Specter 104/40, Leviathan 210/84 aft px).
- **Engines, lights, utility seats, ward stone, gems, signature seam, glass:** re-placed on the new pixels in each recipe; damage and light layers are compiled from the new pictures.
- **Docks:** a station's dock must reach past the widest hull (now 78), so Dock Nine's dock radius 166 → 172 and the Foundry Exchange's and the Ninth sanctum's 164 → 168 (`content/sectors.json`).
- **Size ceiling:** the recipe limit rises from 192 to 288 px (capitals 210 to 280 to come); the hangar size bands in `tests/integration/hangar.test.ts` widen to the owner's scale.

## Ship life, re-cut

Same parts, moves, lags, cycles and signature moves (`docs/design/ship-life/README.md` §4c to §4e), cut again on the new pixels (`art/recipes/ship-life/{mole,specter,leviathan}.json`). Two moves scale up where one pixel was lost on the bigger hull: the Specter's plates slide 2 px (was 1); the Leviathan's combat signature runs ram 3 out, inner flats 2 back, outer flats 3 back (was 2, 1, 2).

`node tools/qa/ship-life-sheet.ts` on the three: rest pose identical to the atlas sprite; 0 cracks; no part comes away; no holes. In `life/`: `{hull}-strip-1x.png`, `-strip-4x.png`, `-moves.txt` and a tour GIF (`python3 -I tools/qa/ship-life-gif.py`) per hull, and `contact-sheet-1x.png`.

## The big-ship view (camera)

`BIG_SHIP_VIEW` in `src/render/flight-camera.ts` (render only; `enabled: true`). When the player flies a hull of 180 px or more, or has a hostile of that length locked within 600 px, the logical canvas widens in whole 4 px steps so the ship takes about 62% of the rest height, never wider than zoom 0.75; it eases in and out at the camera's rate (instant under Reduce motion). The speed widening stays off (`SPEED_EFFECTS_ENABLED` unchanged); the view takes the wider of the two. Turn it off with `enabled: false`.

In game: the Mole fight stays at 640x270; the Leviathan and the Crownbreaker fight widen to 801x338 (`ingame/ingame-log.txt`).

## In the game

`node tools/qa/m7-ship-scale-pilot-capture.ts` (after `npm run build`): production build, headless Chromium, 1280x720, combat tester with "Can't die".
- `ingame/ingame-mole.png` and crops: the player in the Mole (standard fit) against a scavenger skiff.
- `ingame/ingame-leviathan.png` and crops: the player in the Leviathan (standard fit).
- `ingame/ingame-crownbreaker.png` and crops: the starter ship fighting the Crownbreaker.
- No console errors.

## Not verified

- Nobody has played it; not on a phone (browser emulation is not a device). `npm run qa:capture` not run (per brief).
- The other 23 medium, heavy and capital hulls are unchanged, so the Mole and Specter now sit at the top of their classes until the rest grow.
- Whether 62% of the screen height is the right fill for a capital, and whether the view should also widen for a large rock or station, is a judgement for the owner.
