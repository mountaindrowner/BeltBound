# M6-HARDPOINTS-03: counts in the text, Mara's line, half the spot fees back

Status: **built, candidate.** Merged into `claude/optimistic-newton-c2ems9` (merge 400aeef of branch commit d77af8e). Save schema **29**. The lead wrote this report from the build agent's hand-off. The full write-up is in STATUS, `notes.txt` and `narrative/passes/2026-12-05-hardpoint-counts.md`.

## The owner's answers (2026-12-05)
- "With fists" meant fees. Confirmed.
- Fix the ship descriptions and re-record Mara's line: yes.
- Selling an upgraded ship gives back half of what was paid to open its extra spots: yes.
- Custom ship building: later. The paper is parked.

## Text (narrative pass; facts only, voice kept)
| Where | Change |
|---|---|
| Jackal | "three weapon mounts … no mining gear" → "two gun mounts to starboard, two cutting lasers at the port bow" |
| Wasp | three → five gun mounts |
| Dredger | three → two cutters |
| Titan | five → four excavation tools |
| Lantern | one → two light mining tools |
| Leviathan, and the Crownbreaker in `enemies.json` | "eight turrets" → "eight gun mounts" |
| Gnat (as a hull) | one → three welded-on guns |
| Mara (`mara-prize.report` p1) | "three gun mounts" → "two" |
| New Hangar sale line | "Includes half the yard fee for 1 extra spot (850 Cr)" |

- A new test, `hull-description-counts.test.ts`, checks the counts in each description against the hull's slots.
- Mara's clip was re-rendered, WER 10.3% (the same as before; "two gun mounts" is heard exactly). The other 1,230 voice files are byte-identical.
- **Lead:** the amount and "Cr" are joined by a non-breaking space so they never split across lines on a phone (the agent's suggestion). Tests and the capture script were updated to match.

## Resale
- Each ship stores what was actually paid for each opened spot (`spotFees`). The sale price is the bare-hull price plus half the fees paid (`resalePermille: 500`).
- Saves before v29 are credited the list fee with no standing.
- Example: a Jackal at Dock Nine sells for 3,500 bare, or 4,350 with one spot opened at 1,700.
- Opening a spot and selling straight away always loses half the fee.
- Economy (`run.ts 20 90`): credits are identical. Hunters' net worth is +250 after opening the Kestrel spot.

## Verification
- **Tests:** `spot-resale.test.ts` (11 tests) and the v28 fixture.
- **Headless:** `node tools/qa/spot-resale-capture.ts`, rerun by the lead on the merged build (phone and PC). The refund line shows on one line, Sell · +4,350 pays +4,350, and there were no console errors.
- **Lead, merged branch:** `npm run art:compile`, `npm run check` (1,289 tests) and `npm run build` all exit 0.

## Not verified
- Not played by a person or on a device; `qa:capture` was not run.
- Nobody has listened to Mara's new clip.
- The changed descriptions were not captured in the game.

## Open for the owner
1. The Tern says "Guns forward", but its guns are on the flanks and can swing to fire forward. Keep the wording?
2. Should an enemy Gnat fire three guns like a captured one does, or stay a one-gun pest?
3. Should a badly damaged ship refund less of its spot fees?
