# M6-UI-MOBILE-02: the header strip, stats beside the ship, the Ship page figure

Status: **built, candidate.** Merged into `claude/optimistic-newton-c2ems9` (merge 782be1a of branch commit 64ca27b). The lead wrote this report from the build agent's hand-off and checked the after images. The full write-up is in STATUS and DECISIONS.

## Input
The owner's answers to M6-UI-MOBILE-01:
- "That access strip on the top is much better."
- "Stats go to the right hand column."
- PC proportions stay as they are.
- "Yes" to the big ship on the hub's Ship page.

## What changed
- **PIP's card tries the header strip first** (`placeOnStrip` in `src/ui/coach.ts`): the gap between the title and the chips, one or two lines. If that doesn't fit, it falls back to free space, then to the chip.
  - It lands in the strip on the Market and the Workshop (Kestrel and Jackal, both also at Largest) on every view measured, and on the colony screens on PC.
  - On phones, the colony header has only about 170 px free, so the card stays in free space there.
- **The coach highlight** is clipped to its sheet. It no longer re-centres a target that is already in view.
- **Workshop stats:**
  - On phones and tablets, the stats, the padlock note and Advanced move to the column right of the ship (the list's column at Largest).
  - PC is unchanged.
  - The ship goes up one scale step where the freed space allows. At 932×430 the Kestrel went from 240×288 and the Jackal from 256×283.
- **Hub Ship page:** it uses `shipCallout`, and stays read-only.
  - The ship column is about 53%.
  - The Jackal on an 844 phone went from 144×159 to 240×265 (DPR 2).
- **List sub lines** wrap between words, up to three lines.
- **Unchanged:** no words, saves or game state.

## Evidence
- `before/` (from e44d141) and `after/`, each with `capture-log.txt` and `measurements.json`. 18 MB in total.
- The `mobile-layout-capture` tool found 33 problems before (29 sub lines cut short, 4 highlights past the sheet) and 0 after.
- **Stats on screen next to the whole ship, after:**

| View | Kestrel | Jackal |
|---|---|---|
| 844 | 0% (one scroll down in the detail column) | 25% |
| 932 | 87% | 100% |

- **Lead's review:** the after images for the phone-844 Workshop Kestrel, phone-932 Workshop Jackal and phone-844 hub Ship page.
- **Lead's verification on the merged branch:** `npm run art:compile`, `npm run check` (1,271 tests) and `npm run build` all exit 0. `pip-voice-check` passes with the strip placement, and an opened "Why?" card moves to free space.

## Not fixed
- The colony strip on phones.
- On the 844 phone, the stats start below the fold in the detail column.

## Not verified
- No device and no person; headless Chromium only.
- `qa:capture` was not run.
- Not captured:
  - the mirrored layout;
  - 1600×900;
  - other sheets' strips;
  - a stats column change after resizing across the PC breakpoint (it only updates on the next redraw).

## Open for the owner
1. On phones, should part of the colony header shorten while PIP talks, so his strip fits?
2. On the 844 phone, should the stats come above the module details?
