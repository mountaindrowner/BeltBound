# M6-UI-MOBILE-01: room on phones (the ship and PIP's card)

Status: **built, candidate.** Merged into `claude/optimistic-newton-c2ems9` (merge 2efdbda; branch commits 70416d2 and the lead's 546d084). The lead wrote this report from the build agent's hand-off and checked the after images.

## Input
The owner's phone screenshots (`owner/`) and words:
> We definitely need to expand the side or space that the ship is in … I would like the right section to be less. And the center section to take up about the same, if not less. And then the actual window that has the picture of the ship, for the ship to be bigger … the icons for the pickaxes and stuff … it's all hard to see. It's all covered … we need to make sure that windows aren't covering over the most important parts.

What the screenshots showed:
- PIP's side card squeezed the station and colony sheets to about half width (`body.coach-side`).
- Names broke mid-word: "Quart z…", "Nicke l ore" and the refinery recipe names.
- The Workshop ship was small, with sockets drawn over the hull.
- In flight, the PIP card sat over the south-west, where its target was.

## What changed
- **PIP's card on sheets** (`src/ui/coach.ts`, `coach.css`, `monitor.css`):
  - The sheet keeps the full screen.
  - The card docks in the sheet's own free space, found by a 6 px grid search.
  - It keeps clear of names, prices, buttons, pictures, stat boxes, rows and the tab bar, and stays 10 px from its target.
  - It tries four widths, widest first, nearest the target.
  - With no room it folds to a 44 px PIP chip. Tapping the chip opens the card where it covers least.
- **PIP's card in flight:** it also avoids the player's ship and the line from the ship to the target, and prefers the side away from the target. HUD bars, minimap, pause and action buttons stay clear as before.
- **Workshop** (`menus.css`, `hub.ts` `shipCallout`, `icons.ts` `drawSpriteScaled`):
  - Columns are ship / list / detail, with the ship column at about 46%.
  - The hull is drawn at a whole number of device pixels per sprite pixel, so the pixel art stays crisp.
  - Sockets sit in lanes beside the hull, with leader lines to their anchors. Each is at least 44 CSS px, and none sit over the hull.
- **Names:** list names wrap only between words, up to three lines. Job-row buttons shrink before names do.
- **QA:**
  - New tool `tools/qa/mobile-layout-capture.ts`.
  - **The `qa:capture` coach check changed.**
    - The agent replaced "card covers the open panel", which described the removed side strip, with "card or chip covers the sheet's tab bar".
    - So that the check is not weaker, the lead added a content rule: a card docked on a sheet covers no button, row, price chip or ship picture. Rows scrolled out of view don't count.
- **Unchanged:** no words, saves or game state.

## Measurements (CSS px)
| View | Workshop ship / list / detail, before → after | Kestrel drawn | Jackal drawn |
|---|---|---|---|
| 844×390 DPR 3 | 170/190/188 → 383/216/233 | 120×144 → 200×240 | 96×106 → 208×230 |
| 932×430 DPR 3 | 170/190/276 → 423/239/258 | 120×144 → 227×272 | 96×106 → 240×265 |
| 1280×720 | 170/190/561 → 572/299/373 | 160×192 → 360×432 | 192×212 → 384×424 |
| 1920×1080 | 170/190/1123 → 867/452/565 | 160×192 → 480×576 | 192×212 → 576×636 |

**Sockets:**
- Before: the closest were 34–35 px apart, and 3–9 sat over the hull.
- After: the closest are 46 px apart (66 at 1920), the smallest is 44 px (64), and none sit over the hull.

## Evidence
- `before/` (62 files, from 7def8a5) and `after/` (64 files), each with `capture-log.txt` and `measurements.json`.
- File names are `<view>-<scene>.png`.
  - Views: phone-844, phone-932, pc-1280 and pc-1920.
  - Scenes: market, Workshop (Kestrel, Jackal, chip), colony recipe, Build, Drones and Storage, flight (caller near and far), Hangar, Jobs, People.
- `pairs/`: before over after for five phone-844 scenes (the lead composed these for the owner).
- Problems found by the tool: 24 before (names clamped or split), 0 after. No console errors.
- **Lead's review:** after images for the phone-844 Workshop (Kestrel and Jackal), Market, colony recipe and flight, and the pc-1920 Workshop Jackal.
  - The card sits in the header strip or free space.
  - Names are whole, and the ship fills its column with sockets beside it.

## Lead's verification on the merged branch
- `npm run art:compile`: exit 0.
- `npm run check`: exit 0 (95 files, 1,254 tests).
- `npm run build`: exit 0.

## Not fixed
- A list's sub line can still be cut mid-word by its ellipsis (e.g. "hot work i…"). Names themselves are whole.
- On phones, the Workshop stats sit below the ship and need a scroll.
- The colony Overview tab highlight reaches past the sheet's edge, as it did before.
- The hub's Ship page keeps the old figure.

## Unverified
- Not seen on a device or by a person; headless Chromium only.
- `qa:capture` was not run, so its changed coach check has only been type-checked.
- Not captured: the mirrored layout, 1600×900, the colony Yard tab and Expedition.

## Open for the owner
1. Is the thin header-strip card fine, or should it fold to the chip more often?
2. On phones, should the stats stay below the ship (scroll) or move into the detail column?
3. Keep the ship column at about 46% on PC too?
4. Are the ship sizes on PC right? At 1920 the Jackal is drawn at 576×636.
5. Should the hub's Ship page get the same figure?
