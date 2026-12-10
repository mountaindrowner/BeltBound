# M7-WORLDBREAKER-03: rock capture's controls in the running game

Ticket 3 of rock capture (paper `docs/design/worldbreaker-rock-capture-2026-12.md`; choices in DECISIONS 2026-12-10 "rock capture's controls"). Captured by `node tools/qa/m7-worldbreaker-controls-capture.ts` after `npm run build` (not `npm run qa:capture`): the production build in headless Chromium on port 4237. The run's log is `capture-log.txt` (button states, card line, toasts, the hold, the jaws, console errors).

Two windows: **phone** (844x390, touch, 2x pixels; the buttons pressed by real touches, LET GO held by a CDP touch; the short burn and the brake are keys, the stick is not driven) and **PC** (1280x720, mouse and keys: click to select, G, E).

## Combat tester: Worldbreaker on its Standard fit, Rock field on, no enemies, "Can't die" on

| Still | What it shows |
|---|---|
| `0-setup-*.png` | The Rock field toggle on, its note, and the enemies at none. |
| `1-grab-refused-*.png` | The boulder selected (out of reach): GRAB greyed (dashed), pressed anyway; the toast says "Out of reach" ("Out of reach. Bring the jaws closer."). The card still says "Fits the jaws": it would, closer. |
| `2-card-line-*.png` | The meteoroid in reach selected: the card line "Fits the jaws · 22 copper", GRAB live, MINE greyed. |
| `3-grab-*.png` | GRAB (a tap on the phone, G on the PC): the meteoroid in the jaws, LET GO and CRUSH shown, toast "Meteoroid locked · 22 ore". |
| `4-held-in-flight-*.png`, `4-held-in-flight-crop-*.png` | A short burn with the rock held (37 units/s), and a crop on the jaws (the PC crop at 2x). |
| `5-crush-*.png` | CRUSH (the context button on the phone, E on the PC): STOP shown, toast "Crushing", the hold filling (7 copper ore after 1.2 s). |
| `6a-let-go-early-*.png` | LET GO lifted at 0.2 s: still held, toast "Hold to let go". |
| `6b-let-go-holding-*.png` | LET GO held 0.45 s: the red ring about half full. |
| `7-let-go-*.png` | After 1.15 s: the jaws empty, the rock gone for good, toast "Rock let go". |

## Selling whole: a built save

The arena has no station, so the sale uses a second real save built through the game's own pure functions: past the tutorial, in the Ore Crown, a Worldbreaker (four Mk II cutters, an autocannon) with a whole boulder of nickel ore in the jaws, stopped beside Crown Watch with it selected; every PIP lesson marked learned so no card holds the buttons.

| Still | What it shows |
|---|---|
| `8-dock-sale-*.png` | DOCK (a tap on the phone, E on the PC), the Market: "IN THE JAWS", "Boulder of 141 nickel ore", "Sell whole · +5,355 Cr" above the hold. |
| `9-sold-*.png` | After SELL WHOLE: credits 900 → 6,255 (+5,355), the jaws empty, the row gone. The toast on screen is the starter mission's "Done" (it came in the same batch); the message log has "Sold whole: 141 nickel ore for 5,355 Cr." |

## Found and fixed while capturing

- **A quick tap or key press could be missed:** a tap on GRAB (or a quick G) can go down and up between two frames, and the first build never saw it (no grab on the phone, no refusal toast on either). Both are now latched for one frame (`takeGripRequest`, the button's `gripButtonTapped`).
- **DOCK tapped on a phone undocked at once:** the station opened during the tap, and the browser's click after the touch landed on Undock, right under the finger. Older than this ticket. Fixed in `src/ui/press.ts` (a touch on a press button cancels that click).
- **The boulder was off screen** in the first field layout (dx 420 is past a PC's right edge in the big-ship view); the field was drawn in to fit a phone, with a clear lane ahead.
- **The card line was cut off** ("22 copper …"); it now drops "ore" and has more room.
- **The card hid the units of a rock the jaws could take:** the card's yield rule measures from the ship's centre, which sits far behind a capital's jaws.

## Not shown or not verified

- Not on a device; browser emulation only (masterplan §16.1). Nobody has played it.
- No sounds heard (headless). The cues pass the audio tests (content, routing, duration) only.
- Refusals for alive, too big, cargo full, credit cap and not traded, and the core lines, were not seen in the running game (tested in code).
- A rock chipped or cracked by a hit in a fight, and chips and cracks on the held rock (not drawn; optional in the ticket).
- The target chip sits over the Worldbreaker's own hull when the target is at its jaws (its placement predates this ticket).
