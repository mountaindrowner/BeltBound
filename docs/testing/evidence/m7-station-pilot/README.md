# M7-STATION-PILOT: Dock Nine as a port, docking as a sequence

System: `docs/design/stations/README.md`. Choices: DECISIONS 2026-12-10 "stations as ports". All art is candidate.

The run was captured by `node tools/qa/m7-station-pilot-capture.ts docs/testing/evidence/m7-station-pilot <frames-dir>` after `npm run build`, not by `npm run qa:capture`. It uses the production build in headless Chromium on a free port. Real saves are built through the game's own pure functions and put on the page's IndexedDB first: past the tutorial, in Dock Nine's sector, raids held off, the station selected. The GIFs come from the frames, made by `python3 -I tools/qa/station-pilot-gif.py <frames-dir> <out-dir>`. `capture-log.txt` has the card line, the actions, each sequence's phases, its length in game ticks and wall time, and the console errors (none).

There are two windows:
- **phone:** 844x390, touch, 2x pixels. DOCK and SKIP are tapped; the hand dock's short burns are W.
- **PC:** 1280x720, mouse and keys. DOCK and SKIP are E.

## In the running game

| Still | What it shows |
| --- | --- |
| `1-approach-*.png` | A Kestrel out of reach with Dock Nine selected. DOCK is greyed: "Fly closer". The port itself is off a phone's screen this far out. |
| `2-prompt-*.png` | In reach, 300 below the station's centre. DOCK is live, and the card line and the button's reason both say "Cleared for Bay Two". |
| `3-auto-lineup-*.png`, `3-auto-enter-*.png`, `3-auto-lock-*.png` | The autopilot. In the line-up, SKIP replaces DOCK with "Docking at Bay Two" and the ring filling. In the enter, the ship is at the bay's roller door. In the lock, the ship is under the hangar roof and the view pulls toward the berth. Each run took 3.6 to 3.9 s of game time. |
| `dock-autopilot-phone.gif` | The same run on the phone, about 12 frames at the real times they were taken. Screenshots are slow, so it is choppy; the game itself ran at full rate. |
| `4-docked-*.png` | Docked: the station screen. |
| `5-undock-*.png`, `6-clear-*.png` | UNDOCK: the ship backs out under the lip with "Leaving Bay Two", swings round, and is clear, nose out, at (51, 6). No lane ship comes out of that bay meanwhile. |
| `7a-skip-button-*.png`, `7b-skipped-*.png` | DOCK, then SKIP part way through the line-up: docked at once. |
| `8a-undock-skip-button-*.png`, `8b-undock-skipped-*.png` | UNDOCK, then SKIP ("Leaving Bay One"): free at once, outside the mouth. |
| `9-heavy-arm-lock-*.png` | A Titan (class H) in the lock under the Long Arm, with the clamps down on its hull. Prompt: "Cleared for The Long Arm". |
| `10-capital-clamp-lock-*.png`, `dock-capital-clamp-phone.gif` | A Dominion (class C) in the lock alongside the Breakwater Pier, with the side clamps out and the whole ship in view. Prompt: "Cleared for Breakwater Pier". |
| `11a-hand-caught-*.png`, `11b-hand-docked-*.png` | Docking by hand. The Kestrel starts 60 below Bay One's mouth and creeps north on short burns. The capture zone takes it (`dock`/`hand`), then the enter and lock run and it docks. |

## Offline, from the art build

| Picture | What it shows |
| --- | --- |
| `dock-nine-old-new-1x.png`, `-2x.png` | The old Dock Nine (`station.union.dock-nine`, 96 px, which is still Crown Watch's, drawn at its in-game scale 2) beside the new port at its in-game scale 1 (526x484), doors closed, roof on. |
| `dock-nine-scale-1x.png`, `-2x.png` | The port with the hangar roof lifted. A Kestrel sits in Bay One, a Titan at the Long Arm (a quarter turn, as its berth heading) and a Dominion at the Breakwater Pier, each at its true size. |

## Found and fixed while capturing

- **The player's ship was drawn over the hangar roof.** Raising the hull above new sprites (kits, riders) also lifted it over the roof. The roof is now raised back over it each time (`StationRig.raiseRoof`).
- **Lane traffic came out of the bay the player was leaving.** A lane ship now carries its bay and its distance from that bay's mouth, and it fades in only well clear of the mouth while the player uses that bay.
- **The target card sat over the mission pill.** The port fills more than the screen, so the card had no place beside it and was pushed onto the HUD. Now a target that big lets the card sit over its art, still clear of the HUD boxes.
- **A hand dock in the browser needs thrust.** Flight assist slows a coasting ship to a stop short of the mouth, so the capture uses short burns, as a player would.

## Not shown

- The doors rolling, the chase lights running, the crane and the radar are in the frames, but only as single moments. The GIFs are too choppy to judge their motion.
- No sound (headless).
- Not on a device.
- Reduce motion was not captured. It is covered by `tests/unit/station-life.test.ts`.
