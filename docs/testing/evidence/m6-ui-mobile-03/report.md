# M6-UI-MOBILE-03: the key stats always on screen; the header's small print folds for PIP

Status: **built, candidate.** Merged into `claude/optimistic-newton-c2ems9` (merge 0ed826f of branch commit d9b1c1e), plus a fix from the lead (below). The lead wrote this report from the build agent's hand-off; STATUS and DECISIONS have the details.

## Input
The owner's answers to M6-UI-MOBILE-02:
- Stats on the small phone: "they just need to be appropriate. Let's make sure we keep that in mind." This is now a standing rule in DECISIONS: the key stats are always appropriately visible.
- Fold the colony header's small print while PIP's card shows: "yes".

## What changed
- **Workshop stat strip.** At 700 px wide and up, six stat chips sit across the top of the list and detail columns: Hull, Shield, Damage, Speed, Cargo and Power.
  - The chosen module's effect shows on the chips as old → new (e.g. "Cargo 50→70"): teal for a rise, red for a fall, no colour for Power.
  - The detail lists only the other changes.
  - The values come from the same trial fit as Install. A test checks every offer at full and at damaged hull.
- **Ship column and drawn ship:** unchanged.
- **Header fold.** When the header is too full for PIP's strip, its small print (e.g. "Dock Nine · Claim 1 of 1 · licence 1/1") folds away while the card shows and comes back when it goes. The colony card on phones now sits in the strip.
- **Words:** no new player-facing words; the chips reuse the existing labels.

## Measurements: key stats wholly on screen without scrolling (Kestrel)
| View | Before | After |
|---|---|---|
| 844×390 | 0 of 6 | 6 of 6 |
| 932×430 | 3 of 6 | 6 of 6 |
| 1280×720 | 3 of 6 | 6 of 6 |

The Jackal and the Largest text size reach 6 of 6 everywhere. The tool's problem count was 9 before and 0 after.

## Lead's fix after merging
- **The bug.** The full `mobile-layout-capture` run on the merged build (every scene, including the forced-chip scene the 02 and 03 runs left out) found 27 problems. In the forced-chip scene, the card showed over the sheet while folded into the chip.
- **The cause.** M6-UI-MOBILE-02 made the card visible before the header-strip trial. The "spot still clear, keep it" early return then left it visible in chip mode, so every 250 ms rescan brought it back. A player would see it at the Largest text size on a phone.
- **The fix** (`src/ui/coach.ts`): on that early return, a card folded into the chip hides again unless the chip is opened.
- **After the fix:** 0 problems across all scenes and all four sizes, with no console errors. The kept log and images are in `lead-merge-check/`.

## Verification (lead, merged branch, after the fix)
- `npm run art:compile`: exit 0.
- `npm run check`: exit 0 (99 files, 1,289 tests).
- `npm run build`: exit 0.

## Not verified
- Not seen on a device.
- `qa:capture` was not run.
- Screens under 700 px wide still put the stats below the ship.
- At the Largest text size on an 844 phone, Buy & fit sits about 10 px below the fold with the detail open.
- On PC the strip text is at 0.8 of the normal size.

## Open for the owner
1. Is the smaller stat text on PC comfortable to read?
2. Is it right that the chips show the six main changes and the detail shows the rest?
3. A follow-up for Buy & fit at the Largest text size on small phones?
