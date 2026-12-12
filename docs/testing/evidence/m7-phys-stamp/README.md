# M7-PHYS-03-STAMP: the station terminal's stamp and Undock lever

Proposal 3 of `docs/design/interactive-physicality-2026-12.md` (owner approved 2026-12-12). UI only: the stamped
buttons and the lever send exactly the commands the plain buttons sent (`Sell`, `SellAll`, `AcceptContract`,
`Undock`); no domain or save change.

Captured by `QA_BASE_DIST=<a clean build of 2b0a0cc>/dist node tools/qa/m7-phys-stamp-capture.ts` after `npm run build`
(not `npm run qa:capture`): the production build in headless Chromium, with the base commit's build served beside it for
the timing. The run's log is `capture-log.txt` (77 checks, all passed, no page errors); numbers and boxes are in
`measurements.json`.

Three windows: **phone-844x390** (touch, 3 device pixels per CSS pixel; every press a real finger tap, the drag a CDP
touch), **pc-1280x720** and **pc-1920x1080** (mouse; keyboard for the keyboard checks). A built save: past the
tutorial, docked at Dock Nine (a Belt Union port, so jobs are stamped FILED) with 30 ferrite ore and two other goods,
every lesson learned so no coach card sits on the buttons. The stamp's date reads 00:00 because the save is a fresh game
(it is the ship's clock, hours and minutes of play).

Frames are exact: the page's finite CSS animations are paused at set times through the Web Animations API. For the lever
frames the screen's close timer is held, so the closing screen stays up long enough to be photographed (evidence only).

## What is in each folder

| Picture | What it shows |
|---|---|
| `sell-strip.png` | Sell 1 on ferrite: frames top to bottom at 0, 20, 40, 60, 80, 100, 120, 160, 200 and 260 ms. The stamp (drawn at 2x) falls in four whole-pixel steps, lands at 80 ms with its pad over the ink box, presses one pixel down until 120 ms, and lifts away by 260 ms. The ink, SOLD and the time, shows from the landing. |
| `contract-strip.png`, `contract-page.png` | Accept on a board job: the same fall onto the job, which has moved to YOURS, then FILED (Dock Nine is a Union port). |
| `marks.png` | After three Sell 1 taps on ferrite (three presses, the older two dim and peeking out to the right) and a good sold to its last unit (its line stays on the manifest, stamped, until the page changes). |
| `marks-sell-all.png` | Then Sell all ore: the bar is stamped; ferrite, now sold out, keeps its stamped line too. |
| `lever-tap-before.png` | The Undock lever in the bottom bar: the housing and its red handle, in the plain button's place, label "Undock". |
| `lever-tap.png` | A tap on the lever: the closing screen at 0, 30, 60, 90, 140, 200 and 260 ms. The handle slams down the slot and bounces a pixel, the screen flickers twice, holds 120 ms lit with the lever down, then closes as before. The ship was released on the tap. |
| `lever-drag.png` | The handle dragged 0, 4, 8 and 11 px (a 4 px wobble is still a tap; it follows from 6 px), then past the detent: it catches, the ship releases and the closing screen shows it down. |
| `still-sell.png`, `still-lever.png` | Reduce motion on: the ink is there at once with no stamp head and no travel; the lever is drawn down on the closing screen with no slam and no flicker. |
| `klykk-settled.png`, `klykk-owed.png` (phone) | At the Foundry Exchange the Klykk Mutual's own stamp: SETTLED on a sale, OWED on a job. |

## Checks (all in `capture-log.txt`)

- The command sent: Sell 1 sent one `Sell` of one unit; Sell all ore one `SellAll`; Accept one `AcceptContract`; the lever, tapped and dragged, one `Undock` each (state through the `?e2e=1` probe, one processed command each).
- A refused command leaves no ink: a stale Sell button (its page drawn before Sell all emptied the hold) pressed through its handler is refused; its row gets no ink, only the Sell all bar is stamped.
- The ink is wiped when the page changes: Market, Jobs, Market again shows a clean manifest.
- Keyboard: Enter on a focused Sell 1 sells one and stamps the row; Space on the focused lever undocks.
- The lever is still the plain button: `BUTTON`, role `tab`, label "Undock".
- Fit: the ink sits inside its row, and the lever inside the Undock button, at all three sizes (boxes in `measurements.json`).

## Timing: a burst of fast sales

Each burst is 20 sales of one ferrite in a row through the button's click (the time in the click handler: dispatch, ink,
redraw), then 6 real taps as fast as Playwright makes them. Four bursts each on the stamp build and the base build
(2b0a0cc), taken in turn, per window.

| Window | Per sale, stamp (mean / max) | Per sale, base (mean / max) | 20 sales, stamp | 20 sales, base | 6 real taps, stamp | 6 real taps, base |
|---|---|---|---|---|---|---|
| phone-844x390 | 4.9 / 7.0 ms | 4.1 / 5.4 ms | 98 ms | 82 ms | 1,763 ms | 1,689 ms |
| pc-1280x720 | 4.9 / 8.1 ms | 4.0 / 6.6 ms | 98 ms | 81 ms | 1,454 ms | 1,506 ms |
| pc-1920x1080 | 4.7 / 7.1 ms | 4.0 / 6.0 ms | 94 ms | 80 ms | 1,156 ms | 1,092 ms |

Every tap sold one, in every burst, on both builds. The stamp adds about 0.7 to 0.9 ms to each sale's handler (the ink
and the stamp head are built in the same redraw the sale already makes), so a sale still finishes in under a third of a
60 Hz frame. Real taps run at the same rate as before (the differences are within the run-to-run spread). Nothing waits
for the stamp: the command is sent first, the animation is CSS, and the ink never takes a pointer.

## Not verified here

- Browser emulation, not a phone: no device was used (masterplan §16.1).
- The sounds `ui.stamp` and `ui.lever` were not listened to: headless Chromium plays no audio. Their recipes, routing and
  timing are checked by `tests/integration/stamp-lever.test.ts`; a listening pass is owed.
- The haptics another ticket keys on these cue ids were not tried (that adapter is not on this branch).
- A refused Undock (the lever pulled while undocking is not allowed) was not staged in the browser; the code path is
  the plain button's (the refusal toast) with the lever left up.
- Single-pane layouts (the Largest text size, or a window under 700 px wide): the stamp lands on the detail's title
  there; not captured.
