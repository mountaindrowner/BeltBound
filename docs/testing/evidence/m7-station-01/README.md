# M7-STATION-01: Crown Watch and Crossing Customs as ports (station batch 1)

Looks: `docs/design/stations/station-looks-2026-12.md` §4.7 (Crown Watch) and §4.5 (Crossing Customs). System: `docs/design/stations/README.md`. Choices: DECISIONS 2026-12-10 "station batch 1". All art is candidate.

The run was captured by `node tools/qa/m7-station-01-capture.ts docs/testing/evidence/m7-station-01 <frames-dir>` after `npm run build`, not by `npm run qa:capture`. It uses the production build in headless Chromium on a free port. Real saves are built through the game's own pure functions and put on the page's IndexedDB first: past the tutorial, in the station's sector, raids held off. The GIFs come from the phone frames, made by `python3 -I tools/qa/station-pilot-gif.py <frames-dir> <out-dir>` (the PC GIFs were left out to keep the folder small; the PC stills are here). `capture-log.txt` has the card line, the actions, each sequence's phases, its length in game ticks and wall time, and the console errors (none).

Two windows: **phone** 844x390, touch, 2x pixels (DOCK and SKIP tapped); **PC** 1280x720, mouse and keys (DOCK and SKIP are E). Every still is `<station>-<step>-<phone|pc>.png`.

## In the running game (both stations, both windows)

| Still | Crown Watch | Crossing Customs |
| --- | --- | --- |
| `1-approach` | Out of reach: DOCK greyed, "Fly closer". | The same. |
| `2-prompt` | 250 below the centre: "Cleared for Bay Two" on the card and the button. | West of the lane's mouth, nose east: "Cleared for Inspection Lane". |
| `3-auto-lineup`, `-enter`, `-lock`; `*-phone-dock.gif` | Line-up round to Bay Two's mouth, the door up, in under the roof, the clamps; 3.6 to 3.8 s of game. | Into the lane from the west: the slits light beside the hull, the scan bar sweeps it and the bracket reads its length (48 for a Kestrel), the ward curtain shut across the east end; 3.6 to 3.7 s. |
| `4-docked` | The station screen. | The station screen. |
| `5-undock`, `6-clear`; `*-phone-undock.gif` | Backs out of the bay, turns, clear at (47, 248) nose south. | Forward through the lane, the curtain parted, out past the exit at (242, 120) nose still east: no turn. |
| `7a`, `7b`, `8a`, `8b` | SKIP while docking (docked at once) and while leaving (free at once). | The same, "Docking at Inspection Lane" / "Leaving Inspection Lane". |
| `9-heavy-enter`, `-lock`; `*-phone-9-heavy.gif` | A Titan to the Shelf Berth at the cradle past the shelves. | A Titan in the lane (H goes through the lane too); the bracket reads 148. |
| `10-capital-enter`, `-lock`; `*-phone-10-capital.gif` | A Dominion to the Far Clamp over the tank farm's gantry, nose west. | A Dominion to the Inspection Boom outside the south wall; nothing that big goes in. |
| `11a-hand-caught`, `11b-hand-docked` | By hand: a Kestrel creeps north on short W burns from 60 below Bay One's mouth and is caught (`dock`/`hand`). | By hand: short D burns east from 60 west of the lane's mouth, caught into the lane. |
| `12-marks` (Crown Watch only) | With missions 4.1 and 4.2 done: the shelves stocked and their lamps lit, the hoist working, the beacon's plain blink. | |

The `-lock` stills of the capitals and heavies are sometimes the station screen already: the lock is half a second and a screenshot takes about that long. The `-enter` stills show the ship going in.

## Offline, from the art build

| Picture | What it shows |
| --- | --- |
| `crown-watch-old-new-1x.png`, `-2x.png` | The old sprite Crown Watch used (`station.union.dock-nine`, 96 px at scale 2) beside its port (427x398 at scale 1), doors shut, roof on. |
| `crossing-customs-old-new-1x.png`, `-2x.png` | The old `station.helix.checkpoint` (64 px at scale 2) beside the port (389x288 at scale 1). |
| `crown-watch-scale-1x.png`, `-2x.png` | Roof lifted: a Kestrel in Bay One, a Titan at the Shelf Berth, a Dominion at the Far Clamp (quarter turns only). |
| `crossing-customs-scale-1x.png`, `-2x.png` | A Titan in the lane, a Kestrel at the queue's holding mark, a Dominion at the boom. |

## Found and fixed while capturing

- **The lane read as a closed box.** The first art had thin frames across both mouths; in the game they looked like walls. They are gone; only the ward curtain (in code) crosses the lane.
- **The prompt still showed little of Crown Watch** from 300 below; the capture stands 250 below, by Bay Two's mouth.
- **The claims room's roof was a loud checkerboard** at 1x; its panels are plain now.
- **UNION CLAIMS read "UNTON"**: stencil wear took the foot of the I. The sign has no wear now. The `12-marks` stills and the Crown Watch sheets were taken again after the fix; the other Crown Watch stills in the game still show the worn sign (one pixel).

## Not shown

- Motion is in frames only (the GIFs are choppy at screenshot speed); the hoses reaching a moored capital and the boom's run along one happen while the station screen is open, so they are tested (`tests/unit/station-parts.test.ts`) but not pictured.
- No device, no sound heard (headless).
