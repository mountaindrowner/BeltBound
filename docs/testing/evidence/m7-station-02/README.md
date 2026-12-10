# M7-STATION-02: the Foundry Exchange as a port

Paper: `docs/design/stations/station-looks-2026-12.md` §4.2. System: `docs/design/stations/README.md`. Choices: DECISIONS 2026-12-10 "the Foundry Exchange as a port". All art is candidate. The words are a draft pass (`narrative/passes/2026-12-10-foundry-port-words.md`).

The run was captured by `node tools/qa/m7-station-02-capture.ts docs/testing/evidence/m7-station-02 <frames-dir>` after `npm run build`, not by `npm run qa:capture`. It uses the production build in headless Chromium on a free port, the same way as the pilot's tool. Real saves are built through the game's own pure functions: past the tutorial, in Cinder, raids held off, the Foundry selected. The Worldbreaker's save grabs its rock through the real `GrabRock` command. The GIFs were made by `python3 -I tools/qa/station-pilot-gif.py <frames-dir> <out-dir>` from four chosen runs.

Logs:
- `capture-log.txt` is the full run.
- `capture-log-heavy.txt` re-ran the heavy and capital steps after the lock screenshot was moved earlier, because in the first run the station screen had already opened.
- `capture-log-sheets.txt` redrew the sheets after a fix: the old sprite had been placed on a half pixel and did not draw.

No log has a console error.

There are two windows:
- **phone:** 844x390, touch, 2x pixels;
- **PC:** 1280x720, mouse and keys.

## In the running game

| Still | What it shows |
| --- | --- |
| `1-approach-*.png` | A Kestrel out of reach with the Foundry selected. DOCK is greyed: "Fly closer". |
| `2-prompt-*.png` | In reach, south-west of the core. The card line and the DOCK reason both say "Cleared for Pod 2-7". |
| `3-auto-lineup-*.png`, `3-auto-lineup-tugs-*.png`, `3-auto-enter-*.png`, `3-auto-lock-*.png` | The autopilot. Three Klykk tugs leave their pads on the apron, meet the Kestrel and push at its stern and flanks into Pod 2-7. The pod's claw closes in the lock. The toast reads "[TRANSLATOR: A DEBT IS OPEN.]", and the log keeps the whole line. The run took 2.93 s (phone) and 3.03 s (PC) of game time. |
| `dock-tugs-phone.gif` | The same run on the phone, at the times the frames were really taken. Screenshots are slow, so it is choppy; the game ran at full rate. |
| `4-docked-*.png` | Docked: the station screen. |
| `5-undock-*.png`, `6-clear-*.png` | UNDOCK: release, out, turn. The ship is clear, nose out, below Pod 2-7. |
| `7a`/`7b`, `8a`/`8b` | SKIP while docking ("Docking at Pod 2-7"), which docks at once, and SKIP while leaving ("Leaving Pod 2-7"), which frees the ship outside the mouth. |
| `9-heavy-cradle-enter-*.png`, `9-heavy-cradle-lock-*.png` | A Titan (H) from the east: "Cleared for Cradle Three". The tugs push it in and the brass clamps reach its hull. The target card sits over part of the cradle (the pilot's rule for a target bigger than the screen). |
| `10-capital-third-arm-enter-*.png`, `10-capital-third-arm-lock-*.png`, `dock-capital-third-arm-phone.gif` | A Dominion (C) from the west: "Cleared for The Third Arm". There are no tugs. The Third Arm's claw takes the ship by the nose at the north tip, and the view widens to frame the whole ship. |
| `11a-hand-caught-*.png`, `11b-hand-docked-*.png` | Docking by hand. The Kestrel starts 60 below Pod 2-7's mouth and creeps north on short burns. The capture zone takes it (`dock`/`hand`), then the enter and the lock run. |
| `12a-hopper-prompt-*.png` | The Worldbreaker holding a whole copper boulder (`asteroid.260`) east of the crusher: "Cleared for The Hopper". With empty arms the same ship is cleared for the Third Arm (`12e`, and tested). |
| `12b-hopper-lock-*.png`, `hopper-dock-phone.gif` | The lock at the Hopper. The three-fingered claw closes round the rock in the Worldbreaker's cradle. The toast reads "[TRANSLATOR: WEIGHING IT THRICE.]". |
| `12c-hopper-docked-*.png`, `12d-rock-sold-*.png` | Docked with the rock in the jaws, then SELL ROCK. The rock is gone from the cradle (`holding false`). The test save's first objective counted the sale too, as it does at any station; that behaviour is older than this ticket. |
| `12e-intake-00600ms` to `08800ms-*.png`, `hopper-intake-phone.gif` | UNDOCK from the Hopper (release, out). The claw keeps the rock. Once the ship has backed out, the claw draws it into the crusher's intake and it breaks up. The crucible then pours and throws sparks (brightest at 5.2 s on PC). The tally board's tick and the ore chunks on the east arm's belt are only a pixel or two across and hard to pick out in these stills; the unit tests check their cues. The phone's target card covers part of the crusher. The PC view shows it clear. |

## Offline, from the art build

| Picture | What it shows |
| --- | --- |
| `foundry-old-new-1x.png`, `-2x.png` | The old Foundry Exchange (`station.klykk.foundry-exchange`, 96 px, drawn at its old in-game scale 2) beside the new port at scale 1 (510x453). |
| `foundry-scale-1x.png`, `-2x.png` | The port with a Kestrel in Pod 2-7, a Titan in Cradle One and a Dominion at the Third Arm, each at its true size. |

## Found and fixed while capturing

- **The hails showed "[TRANSLATOR".** The toast cuts a message at its first ": ". A berth hail now carries its own short form (34 characters at most, the toast's limit).
- **The Worldbreaker sold at the Hopper but left from the Third Arm.** A docked ship now leaves from the berth it sits at.
- **The lock screenshots of the heavy and the capital came after the station screen had opened.** They are now taken early in the half-second lock.
- **The old sprite was missing from the old-against-new sheet** (placed on a half pixel); fixed.

## Not verified

- A person has not played it. There has been no device run, and no sound has been heard (the docking cues are the pilot's).
- The Hopper's draw-in, belt and pour are seen only in frames taken about every 0.3 s.
- `npm run qa:capture` was not run.
- This run was made before a hand dock was changed to need the ship to come into a mouth's zone from outside it (DECISIONS). The hand dock here starts 60 below the mouth. It was run again on the phone after the change and docked the same way (96 ticks). The rule itself is tested.
