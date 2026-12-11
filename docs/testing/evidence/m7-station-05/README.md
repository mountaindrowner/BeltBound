# M7-STATION-05: Procession Watch and Farwatch Lab as ports, the second atlas page, the Ninth's camera aim

Paper: `docs/design/stations/station-looks-2026-12.md` (Procession Watch and Farwatch Lab). System: `docs/design/stations/README.md`. Choices: DECISIONS 2026-12-10 "station batch 5". All art is candidate. The words are a draft pass (`narrative/passes/2026-12-10-station-batch-5-words.md`), not wired.

The run was captured by `node tools/qa/m7-station-05-capture.ts docs/testing/evidence/m7-station-05 <frames-dir>` after `npm run build`, not by `npm run qa:capture`. It uses the production build in headless Chromium on a free port, as the batch 3 tool does. Real saves are built through the game's own commands; nothing in the game is changed for the run. The GIFs were made with `python3 -I tools/qa/station-pilot-gif.py <frames-dir> docs/testing/evidence/m7-station-05`.

Logs:
- `capture-log.txt` is the full run (both ports, both windows, every step, the Ninth's landing, the sheets).
- `capture-log-dock.txt` is an early PC run of the Procession Watch dock and undock, kept because it was the first run on the second atlas page.
- `capture-log-hand.txt` re-ran the Procession Watch hand dock into Pier 3. In the full run it went into Pier 2, and on both windows the target card hid Pier 2. The tool now uses Pier 3.
- `capture-log-heavy.txt` re-ran the Farwatch heavy on the phone with `QA_NOFILM` (no GIF frames). In the full run the phone took so long over each GIF frame that the lock still showed the station screen.
- `capture-log-capital.txt` re-ran both capital docks on the phone with `QA_NOFILM`, for the same reason.
- `capture-log-landing.txt` re-ran the Ninth's landing on the phone with `QA_NOFILM`, for the same reason. Its lock numbers are the ones to trust.
- `capture-log-sheets.txt` is the offline sheets on their own (`QA_STEP=sheets`).

No log has a console error.

There are two windows:
- **phone:** 844x390, touch, 2x pixels;
- **PC:** 1280x720, mouse and keys.

Files start with `procession-`, `farwatch-` or `ninth-`.

## The second atlas page

Step 0 of every run reads the loaded textures through the `beltbornSprites` hook: 2 sources, 761 frames on page 0 and 6 on page 1, and no sprite in the registry without a frame. The six page 1 sprites are the two port bodies and their parts. Everything that was on page 0 stays there (`tests/unit/art-pipeline.test.ts` checks this).

## Procession Watch, in the running game

| Still | What it shows |
| --- | --- |
| `1-approach-*.png` | A Kestrel out of reach south-west of the Watch. DOCK is greyed: "Fly closer". |
| `2-prompt-*.png` | In reach, west of the ring. The card line and the DOCK reason both say "Cleared for Pier 3". The comet goes past behind. |
| `3-auto-lineup-*.png`, `3-auto-lineup-late-*.png`, `3-auto-enter-*.png`, `3-auto-lock-*.png`, `procession-dock-phone.gif` | The autopilot to Pier 3: round the hull, along the pier's line, then the clamp closes. |
| `4-docked-*.png` | Docked: the Procession Watch station screen (market as before). |
| `5-undock-*.png`, `6-clear-*.png`, `procession-undock-phone.gif` | UNDOCK: release, out, turn. Clear of Pier 3, nose out. |
| `7a`/`7b`, `8a`/`8b` | SKIP while docking ("Docking at Pier 4"), which docks at once, and SKIP while leaving ("Leaving Pier 4"), which frees the ship outside the mouth. |
| `9-heavy-enter-*.png`, `9-heavy-lock-*.png`, `procession-9-heavy-phone.gif` | A Titan (H): "Cleared for First in Line". It comes up into the first procession bay, beside the hearth moored at Second in Line. |
| `10-capital-enter-*.png`, `10-capital-lock-*.png`, `procession-10-capital-phone.gif` | A Dominion (C): "Cleared for The Long Line". It comes in along the north-east strut to the line clamp. |
| `11a-hand-caught-*.png`, `11b-hand-docked-*.png` | Docking by hand: the Kestrel starts 60 out from Pier 3's mouth and burns along the pier's line; the capture zone takes it (`dock`/`hand`), then the enter and the lock run and the station screen opens (`capture-log-hand.txt`). |

## Farwatch Lab, in the running game

| Still | What it shows |
| --- | --- |
| `1-approach-*.png` | A Kestrel out of reach south-west of the Lab. DOCK is greyed: "Fly closer". |
| `2-prompt-*.png` | In reach, east of the quiet approach spine. "Cleared for Cradle 4". A Pipit work craft crosses close to the ship here (see below). |
| `3-auto-*.png`, `farwatch-dock-phone.gif` | The autopilot to Cradle 4: down the spine's east side and into the soft cradle. |
| `4-docked-*.png` | Docked: the Farwatch Lab station screen. |
| `5-undock-*.png`, `6-clear-*.png`, `farwatch-undock-phone.gif` | UNDOCK: release, out, turn. |
| `7a`/`7b`, `8a`/`8b` | SKIP both ways ("Docking at Cradle 2", "Leaving Cradle 2"). |
| `9-heavy-*.png`, `farwatch-9-heavy-phone.gif` | A Titan (H): "Cleared for Padded Bay", at 30 degrees into the padded bay (`capture-log-heavy.txt` for the phone lock). |
| `10-capital-*.png`, `farwatch-10-capital-phone.gif` | A Dominion (C): "Cleared for The Standoff". It holds broadside south of the Lab, off the hull, as the paper asks (the Lab does not like big engines near its ears). |
| `11a-hand-caught-*.png`, `11b-hand-docked-*.png` | Docking by hand into Cradle 1, from 60 out along its line. |

## The Ninth's Inner Landing, with the camera aim

| Still | What it shows |
| --- | --- |
| `ninth-landing-enter-*.png`, `ninth-landing-lock-*.png`, `ninth-landing-phone.gif` | The Inner Landing now has a camera offset of 120 up while docking there. The tower stays in view: its foot is at y 193 of 720 at the lock on PC (`capture-log.txt`) and at y 112 of 390 on the phone (`capture-log-landing.txt`). In batch 3 it sat at the top edge or above it. |

## Offline, from the art build

| Picture | What it shows |
| --- | --- |
| `procession-old-new-1x.png`, `-2x.png` | The old Procession Watch (`station.choir.procession-watch`, 104 px, at its old in-game scale 2) beside the new port at scale 1 (406x539 body). Each header sits over its own column. |
| `farwatch-old-new-1x.png`, `-2x.png` | The old Farwatch Lab (`station.farwatch.lab`, 112 px, at scale 2) beside the new port (375x483 body). |
| `procession-scale-1x.png`, `-2x.png` | A Kestrel at Pier 2, a Mule at Pier 5, a Titan at First in Line and a Dominion at The Long Line, each at its true size. |
| `farwatch-scale-1x.png`, `-2x.png` | A Kestrel at Cradle 1, a Mule at Cradle 4, a Titan in the Padded Bay (turned 30 degrees, nearest neighbour, as the game turns it) and a Dominion at The Standoff. |

## Looked at

Every still, the GIFs (first frames and samples) and the eight sheets were looked at. The sheets' headers do not overlap.

The HUD target card covers part of the picture in these places, never the ship or the berth in use:
- Procession Watch: the hall's dome during the dock (both windows), the top of the heavy bay's frame on the phone, and one sac at the bottom in the phone's capital lock.
- Farwatch Lab: the top of the spine and the dish's foot during the Cradle 4 dock, and the spine's foot north of the Dominion in the phone's capital lock.
- The Ninth's landing: the tower's rock, on both windows (the tower's top is clear).

## Known, not fixed

- On Farwatch, a Pipit courier's work path passes near the prompt point; in `farwatch-2-prompt-phone.png` it is beside the Kestrel. It is drawn traffic and does not collide.
- The Farwatch hydrophone dishes are 24 px wide and overhang their 6 px hull circle when they turn to listen.

## Not verified

- A person has not played it. There has been no device run, and no sound has been heard. Browser emulation is not device verification (masterplan §16.1).
- The breaths, ribbons, walkers, fan, dish, hydrophones, bubbles and fronds are seen only in frames taken about every 0.3 s, and Reduce motion is checked by unit tests only.
- `npm run qa:capture` was not run.
