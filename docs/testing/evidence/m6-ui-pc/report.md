# M6-UI-PC: menus and HUD at PC sizes (evidence)

Owner playtest on PC, 2026-11-30: "Menus and HUD at PC sizes: detail panes leave large empty areas at 1600×900; scale
type and use the space." Built on branch `m6-ui-pc`. Status: **built, candidate**; nobody but the author has looked.

## What changed

Two PC breakpoints (plus a third type step), in one place for CSS (`src/ui/hud.css`) and JS (`src/ui/sheet.ts`
`PC_LARGE`, `PC_XL`):

| Screen | Breakpoint | Type (`--ui-k`) | Pixel pictures (`--ui-px`) | Root font |
|---|---|---|---|---|
| Phone, landscape phone | none | 1 | 1 | 14 px (unchanged) |
| Laptop / small monitor | 1200×700 and up (1280×720) | 1.15 | 1 | 16.1 px |
| Desktop monitor | 1500×850 and up (1600×900) | 1.3 | 2 | 18.2 px |
| Large monitor | 1800×1000 and up (1920×1080) | 1.45 | 2 | 20.3 px |

The text-size setting multiplies on top (Largest at 1920×1080: 26.4 px). Pixel images only scale by whole multiples
(CSS `zoom: 2` on 24-px icons, portraits and PIP's face; item art from 2x to 3x; plates 3x; sprite pictures get a
larger box and `drawSprite` picks the largest whole scale, at most 4x).

- **Every list + detail page** (Journal, Lessons, Comms, Messages, Cargo, Fleet, Claims, Codex incl. Factions, the
  station's Jobs, People, Hangar): the list takes `minmax(17em, 30%)`; the detail pane is a size container, and when it
  is wider than 46em a detail with words and a body goes into two columns: words and buttons on the left, the body
  (objectives, facts, standing, phrases) on the right behind a rule. On phones `.dt-body` is `display: contents`, so
  the old flow is untouched.
- **Market**: three columns as before, larger type; with PIP's card beside it the detail keeps the larger share; a
  detail narrower than 27em puts the picture above the words.
- **Workshop (ship fitting)**: the ship column is never narrower than its larger figure (box 160 → 240 / 320).
- **Ship**: figure box 220 → 330, its column sized to it; the Advanced stats are unfolded on PC screens.
- **Cargo**: wider grid column, goods at 3x in the cells on a desktop monitor.
- **Rail, bottom bar, header** (desktop monitor): rail 60 → 84 px with 48-px icons, header 64 px, lead button 56 px,
  bottom bar 76 px. The reserved Crew place keeps its small icon.
- **Largest text on PC**: list and detail side by side (phones and tablets still show one pane).
- **Title**: wordmark up to 400 / 470 px (whole pixels, rounded down), the title column and its sheets scale with the type.
- **Flight HUD**: type with `--ui-k`; bars, icon buttons (44 → 51 / 57 px), context button, minimap (92×62 → 120×81),
  course line, objective chip, target chip, boss bar, toast and info sheet by `--hk` (1.15 / 1.3); HUD icons at 2x on
  a desktop monitor. At 1600×900 the HUD still covers a smaller share of the screen than on a landscape phone.
- **Coach cards**: card widths grow with `--ui-k`; PIP's face at 2x on a desktop monitor.
- **Bug fixed: tab labels overlapping when a coach card sits beside the menu** (landscape phone). Tabs no longer shrink
  under their labels (`flex: none`, the row scrolls), and the header is a size container: below 640 px the tabs show
  icons only (the label stays the button's accessible name and tooltip). Before: `before-land-coach-menu-codex.png`,
  `before-land-menu-codex.png`; after: the `after-` pair.
- Fixed in passing: the system map threw "radius is negative" when laid out at no size (behind the rotate hint on a
  portrait phone).

No game state is touched: CSS, picture box sizes, a `<details open>` and the detail pane's split layout. No wording changed.

## What was checked

- `npm run check`: validate, typecheck, lint, content and art:compile pass; the test step: see STATUS (load-related
  timeouts in two untouched simulation tests in one run; both pass alone).
- `npm run build` passes.
- The built game served locally, Playwright headless Chromium (not `qa:capture`), prepared saves from `tests/fixtures`
  put into IndexedDB the way `tools/qa/capture.ts` does: in flight (`save-v24`), docked at Foundry Exchange
  (`save-v10`), fleet and colony (`save-v9`), onboarding docked with PIP's card (`save-v13`), onboarding in flight
  (`save-v22`); the title with `&intro=1`.
- Views: 1280×720, 1600×900, 1920×1080 (dpr 1), 844×390 landscape phone and 390×844 portrait (dpr 2, touch); 115
  shots before and 115 after. A layout lint on each (header items overlapping, tab labels clipped, the panel off
  screen, a coach card over a tab or chip): **no issues after** (`shots-report-after.json`); before, the Codex, Journal
  and Map headers overlapped on phones. No page errors after (before: the negative-radius error on portrait).
- Phones unchanged: pixel diff before/after of every landscape and portrait shot (`phone-landscape-diff.txt`,
  `phone-portrait-diff.txt`). Portrait: 0.00% everywhere (the rotate hint). Landscape: 0% on 14 of 23; the rest are
  the Codex header fix and animation phase (coach highlight pulse, comms blink, the boot focus ring).
- Mirrored controls + Largest text (journal, market), mirrored workshop, Reduce motion in flight, Largest text at
  1920×1080 (Codex Peoples with a plate): `after-pc1600-mirrored-*.png`, `after-pc1600-reduce-motion-flight.png`,
  `after-pc1920-largest-codex-peoples.png`.
- Monitor themes: the CRT skin is unchanged CSS over the same frame; the shots show the patched-up CRT (ship menu) and
  the station terminal; the other themes were not shot at PC sizes in this run.

## Not verified

- No real phone, tablet or PC monitor; no real GPU; headless Chromium only, at dpr 1 (laptops at 125%/150% scaling get
  non-integer device pixels whatever we do). Not run in Safari or Firefox (CSS `zoom` and container queries need
  Safari 16+, Firefox 126+, Chrome 105+).
- `npm run qa:capture` not run (owner approval needed).
- Not shot at PC sizes: the conversation screen, the colony sheet's pages (no colony in reach in the fixture),
  Expedition and shipyard pages, the target info panel, a boss fight.
- Tablet sizes (e.g. 1180×820, 1366×1024) fall into the laptop tier; not looked at.

Screenshots are 256-colour PNGs (quantised to keep the folder small).
