# M7-SHIP-LIFE-POLISH evidence

Branch `m7-ship-life-polish`. Render only: nothing in `src/domain`, no save schema change, no manifest change. All art is candidate.

## 1. Hostile cues (`src/render/hostile-life.ts`, `src/render/flight-scene.ts`)

| Cue | Hostile source | Result |
|---|---|---|
| Gun recoil | the scene's own hostile bolt (`drawHostile`, every `HOSTILE_BOLT_EVERY` ticks while firing) calls `ShipFx.fired(angle)` once per bolt tick | Jackal (skirmisher), Gnat, Shade (runner) show it. The Tern's recoil spring is too stiff to reach a whole pixel, on the player's ship too (not changed). |
| Missile `launch` | `MissileLaunched` events with `from` = a hostile id | Wired; no hostile flying a hull with a launch move fires missiles today (the Breaker's Chimera has guns only; the missile raider's Sifter has no launch move). Tested through `stepLife`. |
| `wardCharging` (Arcshell refill) | the hostile's shield rising below full; held 400 ms after the last rise | Bastion (shield frigate) and Tern. In game below. |
| `wardBroke` | the hostile's shield falling to 0 | Added as the refill's pair (the shell-break reflex). |
| `heat` | none: hostiles have no heat | neutral (0) |
| `cargo` | none: hostiles carry no cargo | neutral (0) |

`ingame-frigate-refill.png`, `-1x.png`, `-3x.png`: the combat tester against the Helix arcshell frigate (Bastion), production build, headless Chromium. The player fired for 6 s (shield 360000 to 152478), then held fire; the scene reported the refill after 4.5 s (the 5 s shield delay) and the burst shows the Bastion with its ward tiers in the refill pose. `ingame-skirmisher-fire*.png`: the Red Wake skirmisher (Jackal) firing, recoil count rising across the burst. `ingame-log.txt`: per crop tick, distance, shield, pose letters and the scene's recoil, launch and refill counters (`window.beltbornHostileLife`, e2e builds only). No console errors. Tool: `node tools/qa/m7-ship-life-polish-capture.ts` (after `npm run build`).

## 2. Lean the attachments (`src/render/ship-fx-layer.ts`, `src/render/ship-magic-layer.ts`)

Plumes and retro puffs turn by their part's lean (`lifeTilt` = atan of lean over the part's reach, quantised to half heading steps, 64 a turn) at the seat pixel already memoised for the shift. The R2b signature piece now follows its seat pixel (`mountPixel`, so a lean or a part with no box still carries it) instead of the part box. Lamps already sat on the leaned seat pixel; no lamp on a living hull sits on a leaning part.

`lean-kestrel-4x.png` (turn, nacelles lean 1: the side plumes tilt with them), `lean-needle-4x.png` (turn, nozzles lean 1), `lean-chimera-4x.png` (turn and slide, port arm leans 3: the crystal rides the arm). Each: REST, BEFORE (shift only), AFTER. Tool: `node tools/qa/ship-life-lean-sheet.ts`.

## 3. One-pixel holes (`composeLife` in `src/render/ship-life.ts`)

Two small fills after the layers are drawn; the rest pose is untouched (tested on every living sprite):

- **Joints (`fillJoints`):** where a part leans or sweeps and the pixel beside it at rest belonged to another part, a 1 to 2 px gap opened toward that neighbour is filled with the leaning pixel's colour. Plain slides are left alone, so the Osprey's seams and the Reliquary's slabs still open.
- **Pinholes (`fillPinholes`):** a hull pixel open in the pose is filled with its rest colour when all four neighbours are drawn, or three are and it was inside the hull at rest without running into an open seam.

`holes-*-8x.png`: every hole the tear check logged before, rebuilt from its pose; before left, after right, 1x pixels at 8x on magenta, the hole ringed.

Sheet tear check (`node tools/qa/ship-life-sheet.ts <dir> -`; all 26 living sprites, rest-pose notches counted separately; reflex windows widened 300 to 700 ms so a 400 ms lag is caught in both runs' after):

| Hull | Moments with holes | Hole px (beside a rest notch) | Cracks |
|---|---|---|---|
| Shade | 5 -> 1 | 5 (1) -> 1 (1) | moments 10 -> 4 |
| Sifter | 2 -> 0 | 2 -> 0 | moments 2 -> 0 |
| Burro | 1 -> 0 | 2 -> 0 | moments 1 -> 0 |
| Gnat | 3 -> 0 | 4 -> 0 | moments 16 -> 0, tour 41 -> 8 frames |
| Jackal | 6 -> 1 | 12 (2) -> 2 (2) | moments 26 -> 19 |
| Lantern | 1 -> 1 | 1 (1) -> 1 (1) | tour 12 frames -> none |
| Mule | 1 -> 0 | 2 -> 0 | moments 2 -> 0 |
| Wasp | 7 -> 0 | 13 -> 0 | moments 34 -> 0, tour 169 -> 3 frames |
| Osprey | 17 -> 12 | 39 (25) -> 23 (19) | unchanged (seams by design) |
| Bastion | 4 -> 0 | 16 -> 0 | none |
| Chimera | 11 -> 0 | 15 -> 0 | none |
| Hammerhead | 4 -> 0 | 9 -> 0 | moments 3 -> 0 |
| Hearth | 3 -> 0 | 3 -> 0 | none |
| Nomad | 2 -> 0 | 2 -> 0 | none |
| Reliquary | 2 -> 0 | 2 -> 0 | moments 12 -> 10 |
| Needle | 13 -> 1 | 25 (2) -> 2 (2) | moments 17 -> 3 |
| Manta | 16 -> 7 | 63 -> 33 | moments 46 -> 34 |
| Kestrel | 26 -> 16 | 107 (1) -> 56 (1) | moments 362 -> 301 |
| Taproot | 23 -> 21 | 182 (18) -> 75 (13) | moments 330 -> 251 |

Atlas, Dredger, Mole, Pipit, Specter, Tern and Titan had none before or after. What is left: the Shade, Jackal, Lantern and Needle each keep one moment where a notch the hull already has at rest moves with its part (the hole is the notch, not a tear). The Osprey keeps its seam ends on brake and park (by design) and its wing notches. The Kestrel, Manta and Taproot (the first four showcase ships, not on the ticket's list) keep holes in many moments: they are plain part slides (forks, struts, plates, barbs, crystals by 1 to 2 px) with no stretching rider, which the joint fill leaves alone on purpose so slides still read as parts moving; fixing them belongs in their manifests (a `stretch` or a rider per joint, the M7-SHIP-LIFE-04 pattern), not done here.
