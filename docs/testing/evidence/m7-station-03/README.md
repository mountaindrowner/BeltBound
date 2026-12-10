# M7-STATION-03: the Freeport and the Ninth as ports

Paper: `docs/design/stations/station-looks-2026-12.md` §4.3 and §4.4. System: `docs/design/stations/README.md`. Choices: DECISIONS 2026-12-10 "station batch 3". All art is candidate. The words are a draft pass (`narrative/passes/2026-12-10-station-batch-3-words.md`).

The run was captured by `node tools/qa/m7-station-03-capture.ts docs/testing/evidence/m7-station-03 <frames-dir>` after `npm run build`, not by `npm run qa:capture`. It uses the production build in headless Chromium on a free port, as batch 2's tool does. Real saves are built through the game's own commands; nothing in the game is changed for the run. The GIFs were made with `python3 -I tools/qa/station-pilot-gif.py <frames-dir> docs/testing/evidence/m7-station-03`.

Logs:
- `capture-log.txt` is the full run.
- `capture-log-heavy.txt` and `capture-log-capital.txt` re-ran the heavy and capital steps after the lock screenshot was moved earlier (in the first run the station screen had already opened on the phone).
- `capture-log-hand.txt` re-ran the Freeport hand dock: the first run held W, but the keys steer in screen directions, so the Kestrel flew north instead of east into Spar 11. The tool now burns along the berth's line.
- `capture-log-dock.txt` re-ran the Ninth's dock and undock from east of the bubble, so the tower is in view (from the first run's south start it never was).

No log has a console error.

There are two windows:
- **phone:** 844x390, touch, 2x pixels;
- **PC:** 1280x720, mouse and keys.

Files start with `freeport-` or `ninth-`.

## The Freeport, in the running game

| Still | What it shows |
| --- | --- |
| `1-approach-*.png` | A Kestrel out of reach south of the Freeport. DOCK is greyed: "Fly closer". |
| `2-prompt-*.png` | In reach, east of the ring. The card line and the DOCK reason both say "Cleared for Spar 8". Spar 8's tip lamp is the one lit (the harbour office's offer). |
| `3-auto-lineup-*.png`, `3-auto-lineup-late-*.png`, `3-auto-enter-*.png`, `3-auto-lock-*.png`, `freeport-dock-phone.gif` | The autopilot to Spar 8. The mooring line hangs slack from the spar tip as the ship comes and is drawn taut in the lock. |
| `4-docked-*.png` | Docked: the Freeport's station screen (market as before). |
| `5-undock-*.png`, `6-clear-*.png`, `freeport-undock-phone.gif` | UNDOCK: release, out, turn. The ship is clear, nose out, past Spar 8's mouth. |
| `7a`/`7b`, `8a`/`8b` | SKIP while docking ("Docking at Spar 9"), which docks at once, and SKIP while leaving ("Leaving Spar 9"), which frees the ship outside the mouth. |
| `9-heavy-enter-*.png`, `9-heavy-lock-*.png`, `freeport-9-heavy-phone.gif` | A Titan (H) from the north-west: "Cleared for Port Hold". It comes in beside the carrier and the hold's three clamps reach its hull. |
| `10-capital-enter-*.png`, `10-capital-lock-*.png`, `freeport-10-capital-phone.gif` | A Dominion (C) from the north: "Cleared for The Yoke". It comes down nose first onto the Yoke at the carrier's bow, and the view widens to frame the whole ship. |
| `11a-hand-caught-*.png`, `11b-hand-docked-*.png` | Docking by hand: the Kestrel starts 60 out from Spar 11's mouth and burns east along the spar's line; the capture zone takes it (`dock`/`hand`, Spar 11's lamp lights), then the enter and the lock run and the station screen opens (`capture-log-hand.txt`). The jib crane's load hangs over the scaffold at the bottom. |

## The Ninth, in the running game

| Still | What it shows |
| --- | --- |
| `1-approach-*.png` | A Kestrel out of reach south of the Ninth. |
| `2-prompt-*.png` | In reach, east of the bubble: the tower on its rock, the bubble's rim, the ring and an orbiting stone, the landing rails under the bubble. "Cleared for Inner Landing". The target card sits over part of the rock on the phone. |
| `3-auto-*.png`, `ninth-dock-phone.gif` | The autopilot goes round to the ward gate's mouth, south of the beams, and flies north through the gate. The hex ward opens a hole just wider than the Kestrel (the readout under the west beam says 46), ripples as the hull crosses it and closes behind it. The ship stops on the landing at the bubble's foot. |
| `4-docked-*.png` | Docked: the Ninth's sanctum screen, as before. |
| `5-undock-*.png`, `6-clear-*.png`, `ninth-undock-phone.gif` | UNDOCK: back out through the gate and turn; clear below the beams. |
| `7a`/`7b`, `8a`/`8b` | SKIP both ways ("Docking at Inner Landing", "Leaving Inner Landing"). |
| `9-heavy-*.png`, `ninth-9-heavy-phone.gif` | A Titan (H): "Cleared for Outer Face West". It comes up under the west beam, nose to it, and the three clamps take it. The moored Vela Nomad that sits there otherwise is not drawn while the berth is in use. |
| `10-capital-*.png`, `ninth-10-capital-phone.gif` | A Dominion (C): "Cleared for Outer Face East", nose to the east beam. On the phone the target card covers the Dominion's nose and the clamps in the lock (the pilot's rule for a target bigger than the screen); on PC they are clear. |
| `11a-hand-caught-*.png`, `11b-hand-docked-*.png` | Docking by hand: from 60 south of the gate's mouth, short burns north. The capture zone takes it, then the enter through the gate and the lock. |

The ward is open fully (the readout shows 79) whenever a traffic ship is coming in, so in some frames it shows only its frame.

## Offline, from the art build

| Picture | What it shows |
| --- | --- |
| `freeport-old-new-1x.png`, `-2x.png` | The old Freeport (`station.compact.freeport`, 104 px, drawn at its old in-game scale 2) beside the new port at scale 1 (522x539 body with the Yoke and the bollards). |
| `ninth-old-new-1x.png`, `-2x.png` | The old Ninth (`station.sanctum.ninth` in its 88 bubble) beside the new port: the tower grown 1.5 times in its 176 bubble, the gate, the landing rails and the beams. |
| `freeport-scale-1x.png`, `-2x.png` | A Kestrel at Spar 11, a Titan in the Port Hold and a Dominion at the Yoke, each at its true size. |
| `ninth-scale-1x.png`, `-2x.png` | A Kestrel on the Inner Landing, a Titan at Outer Face West and a Dominion at Outer Face East. |

## Looked at

Every still, the GIFs (frames sampled) and the four sheets were looked at. The sheets' two headers do not overlap. The HUD target card covers part of the picture in three places: the Freeport carrier's top during the Spar 8 dock on the phone (the berth is clear), the Ninth's rock in the prompt on the phone, and the Dominion's nose at Outer Face East on the phone.

## Not verified

- A person has not played it. There has been no device run, and no sound has been heard (the docking cues are the pilot's).
- The crane, the lines, the dish, the tank bubbles and the ward are seen only in frames taken about every 0.3 s.
- `npm run qa:capture` was not run.
- During docking at the Inner Landing the camera frames the gate and the landing; the tower stays at the top edge or above it, on both windows.
