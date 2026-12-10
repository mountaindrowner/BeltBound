# M7-STATION-04: Helix Gate as a port

Paper: `docs/design/stations/station-looks-2026-12.md` §4.6. System: `docs/design/stations/README.md`. Choices: DECISIONS 2026-12-10 "Helix Gate as a port". All art is candidate. The berth board's hails are a draft pass, not in the game (`narrative/passes/2026-12-10-station-batch-4-words.md`).

The run was captured by `node tools/qa/m7-station-04-capture.ts docs/testing/evidence/m7-station-04 <frames-dir>` after `npm run build`, not by `npm run qa:capture`. It uses the production build in headless Chromium on a free port, the same way as the earlier station tools. Real saves are built through the game's own pure functions: past the tutorial, in Helix Gate's sector, raids held off, the station selected. The GIFs were made by `python3 -I tools/qa/station-pilot-gif.py <frames-dir> <out-dir>` from the four phone runs.

Logs:
- `capture-log.txt` is the full run. Its capital lines are from a first start that was later moved (below).
- `capture-log-capital.txt` re-ran the capital step from a start lying east-west north-east of the gantry. In the first run the Dominion started nose north with its stern drawn over the gantry rail (its collision circle, 113, was clear; its 288 px length was not). The `10-capital-slip-*` stills and `phone-10-capital-slip.gif` are from these runs.
- `capture-log-sheets.txt` redrew the two sheets with room above the body for the ships in the slips, which lie north of the gantry and were cut off in the first drawing.

No log has a console error.

There are two windows:
- **phone:** 844x390, touch, 2x pixels;
- **PC:** 1280x720, mouse and keys.

## In the running game

| Still | What it shows |
| --- | --- |
| `1-approach-*.png` | A Kestrel south of the station, out of reach, Helix Gate selected. DOCK is greyed: "Fly closer". |
| `2-prompt-*.png` | In reach on the south apron. The card line and the DOCK reason both say "Cleared for Slot S5". The south pier's tip and its slot codes are in view; the card sits beside the pier, not over the slots. |
| `3-auto-lineup-*.png`, `3-auto-lineup-late-*.png`, `3-auto-enter-*.png`, `3-auto-lock-*.png`, `phone-dock.gif` | The autopilot round to Slot S5's mouth and in, nose west to the pier. The amber status strip runs up the pier to S5. In the lock the boarding collar reaches from the pier face to the Kestrel's nose. 3.1 to 3.3 s of game time. |
| `4-docked-*.png` | Docked: the station screen. |
| `5-undock-*.png`, `5b-undock-turn-*.png`, `6-clear-*.png`, `phone-undock.gif` | UNDOCK: release, out backwards from S5, then round. The ship ends clear of the pier, nose east (heading 1.57). |
| `7a`/`7b`, `8a`/`8b` | SKIP while docking ("Docking at Slot S5"), which docks at once, and SKIP while leaving ("Leaving Slot S5"), which frees the ship at the same place the full undock ends (161 to 162, 246 station-local). |
| `9-heavy-bay-enter-*.png`, `9-heavy-bay-lock-*.png`, `9-heavy-bay-docked-*.png`, `phone-9-heavy-bay.gif` | A Titan (H) from the north-east: "Cleared for Bay N3". It comes in sideways past the gantry end, nose to the north pier, and the bay's two clamps reach its nose. The Leviathan for sale lies in Slip A at the top left, held by the west gantry's three clamps. 3.7 to 3.9 s. |
| `10-capital-slip-enter-*.png`, `10-capital-slip-lock-*.png`, `10-capital-slip-docked-*.png`, `phone-10-capital-slip.gif` | A Dominion (C) from north-east of the gantry: "Cleared for Slip B". It crabs south into the slip, nose east, its flank a few pixels off the rail, and the east gantry's three clamps reach up to it. The Leviathan lies beside it in Slip A. The view widens to frame the whole ship. |
| `11a-hand-caught-*.png`, `11b-hand-docked-*.png` | Docking by hand. The Kestrel starts 60 east of Slot S3's mouth, nose west, and creeps in on short burns of A (thrust is screen-relative). The capture zone takes it (`dock`/`hand` into Slot S3), then the enter and the lock run. |

The HUD target card: on the phone it sits at the top of the view beside the south pier during the slot docking, and at the bottom of the view during the heavy and capital dockings; it does not cover the slot, the bay or the slip being used. In `11a` it covers part of the pyramid, not the pier.

## Offline, from the art build

| Picture | What it shows |
| --- | --- |
| `helix-gate-old-new-1x.png`, `-2x.png` | The old Helix Gate (`station.helix.gate`, 112 px, drawn at its old in-game scale 2) beside the new port at scale 1 (602x610), with its slot doors shut and the Leviathan for sale in Slip A. Each header sits over its own picture; the old one is on two short lines so it ends well before the new one starts. |
| `helix-gate-scale-1x.png`, `-2x.png` | The port with a Kestrel in Slot S3, a Mule in Slot S2, a Titan in Bay N1, a Dominion in Slip B and the Leviathan in Slip A, each at its true size and berth pose (turned in whole quarter turns). |

## Found and fixed while capturing

- **The hand dock flew north.** Thrust keys are screen-relative, so the tool now burns A (west) into an east-side slot.
- **The capital's first frame drew its stern over the gantry rail.** The capture start now lies east-west, clear (the docking itself was already checked by the drawn hull in the tests).
- **The sheets cut off the ships in the slips**, which lie north of the body's top edge; the sheets now leave room above.
- **The phone's lock still of the capital came after the station screen had opened** (a 2x phone screenshot is slower than the half-second lock); it was retaken in a run without GIF frames (`QA_NOFILM`).

## Not verified

- A person has not played it. There has been no device run, and no sound has been heard (the docking cues are the pilot's).
- Motion (doors, strips, clamps, welding arcs, glints, work craft) is seen only in frames taken about every 0.1 to 0.4 s; the welding arcs and the door's slide are small and hard to pick out in these stills. The unit tests check their cues.
- `npm run qa:capture` was not run.
- A Mule is wider (72) than a slot's spacing (56): two Mules in neighbouring slots on the same side would overlap in the picture. Only the player and lane traffic use the slots; it was not seen in the run.
