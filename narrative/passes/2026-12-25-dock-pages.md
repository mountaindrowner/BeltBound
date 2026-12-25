# Writing pass: the Market, Jobs and People pages' words, 2026-12-25 (candidate, to the owner)

Ticket M6-UI-STATION, second half. Owner: "keep building, do Market, Jobs and People". Screen words only: no dialogue, no
mission text, no content JSON, no voice render. They live in `src/application/dock-view.ts` (`DOCK_WORDS`) and are
candidate until the owner has read them.

**What they are for.** Labels, buttons and short refusals (layer A: what the player must know to trade, take work or
talk). Budget: 1 to 8 words on a button, chip or red message; one or two short sentences elsewhere. The old pages held no
jokes, so none was kept or cut; one dry line is new ("Empty. Go and dig something up.").

## The Market

| Where | Before | After |
|---|---|---|
| The two shelves | YOUR HOLD 37/50, FOR SALE | Your hold, 37 of 50; For sale |
| Empty hold | The hold is empty. | Empty. Go and dig something up. |
| Sell everything | Sell all ore: 36 for 498 Cr | Sell all ore, +498 Cr under it. With none: No ore |
| A good nobody takes | Not bought here. | no buyer, on its crate |
| The counter | Quantity: Sell 1, All 23; Buy 5, Fill | "Sell ferrite ore · 23 of 23 at about 12 Cr each", a slider with −, + and All or Fill |
| Do it | Sell 23 · +282 | Sell 23, +282 Cr under it; Buy 5, −343 Cr under it |
| Cannot buy | a grey button | Hold full; Sold out; Not for you; Not enough credits. Pressed: "Hold full. Sell something first.", "Not enough credits: one costs 43 Cr" |
| Best run | a sentence among the notes | a button, Best run, +579 Cr under it; the sentence stays under the crates |
| Protected goods | Protected: Sell all never takes it | the same, with a full stop |

"About" stands before the price only when the price moves as you trade.

## The Jobs board

| Where | Before | After |
|---|---|---|
| Sort of job | the job's own name | Deliver, Fight, Explore |
| The job itself | the name and a paragraph | "24 ferrite plates", "Raider bounty: 1 ship", "Chart Wreck of the Patience", then the job's own paragraph, unchanged |
| Take, refuse | Accept, Decline | Take it; a cross (read out as "Turn it down") |
| Finish | Hand in · +750 | unchanged |
| Give up | Abandon, Confirm abandon | Hand it back, then "Lose 2 standing?" |
| No room for more | You hold 3 contracts already | Hands full |
| They will not have you | the reason in a tooltip | Not for you; the reason on the slip |
| Empty board | The board is empty for now. Come back later. | The board is bare. New slips go up when you take or turn one down, and while you are away. |
| A taken slip | | the port's own stamp word (FILED, OWED), as when you took it |

## The People page

| Where | Before | After |
|---|---|---|
| Those further off | | Out in the sector (over the second group; the first needs no heading) |
| Never spoken to | | NEW |
| Spoken to | | You’ve spoken |
| A job wants them | | the job's own short words, with its flag: "Answer the signal" |
| Talk | (undock and fly to them) | Talk |
| Too far to call over | | Undock & fly over; then "Course set: Pell Achterberg" |
| Nobody about | | Nobody here wants a word right now. |
| Refusal from the rule itself | undock first | They are not at this dock. Undock and fly to them. |

## Kept on purpose

- PIP's first-talk lesson still says to undock and fly to Brrk. It teaches flying up to someone, which most of the Reach
  still needs, and his voice clip says it. Talking to Brrk from the People page completes the same step.
- Mara's "Fit it in place of something you love less" (the ion cannon) is right and unchanged: beside an autocannon the
  ion cannon loses the prize, because the autocannon wrecks it first.

## Pass checklist

- Voice cards: nobody speaks here. Not needed.
- Numbers: every price, total, count and refusal comes from the function the command itself uses
  (`tests/integration/docked-talk.test.ts`). Done.
- Watchlist and em dashes: none found. Done.
- Fit in the real boxes: measured at 844×390, 667×375, 1280×720, 1920×1080, Largest text and mirrored
  (`tools/qa/station-menus-capture.ts`). Done.
- Per-scene rubric: skipped, there is no scene.
- Owner review: not yet.
