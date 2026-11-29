# M5-ART-04 part 2: Tuesday, Ink-in-a-Cup and Prism-Under-Rain in the game's dialogue panel

All screenshots are 844×390 @2x (Chromium through Playwright, `?e2e=1`, `vite preview` on port 4294). Each conversation was reached by real `Talk` and `ResolveChoice` commands on a save that was then loaded into the build, and the script checked that the panel's portrait image was the expected `<portrait>.<expression>.png` and loaded at 96 px wide (all nine matched, no page errors).

## Neutral: the committed build

`dialogue-tuesday-neutral.png`, `dialogue-ink-in-a-cup-neutral.png`, `dialogue-prism-under-rain-neutral.png` come from `npm run build` of this branch as committed: each speaker's own conversation (`dialogue.tuesday.garden`, `dialogue.ink-in-a-cup.nursery`, `dialogue.prism-under-rain.vault`, node `meet`). No node of those conversations carries an expression tag in this branch, so the game shows each neutral portrait.

## The other expressions: a scratch build (not committed)

No dialogue node in this branch uses `cooking`, `sleuthing`, `polite`, `alarmed` (for Ink-in-a-Cup), `listening` or `resonant` yet (the chapter 6 missions work writes those lines). To see them in the game's own panel, the other six screenshots come from a **scratch build** (`vite build` into the session's scratchpad, outside the repository) in which six nodes of the same three conversations temporarily carried an expression tag:

| Screenshot | Conversation node | Temporary tag |
|---|---|---|
| `dialogue-tuesday-cooking.png` | `dialogue.tuesday.garden` `again` | `cooking` |
| `dialogue-tuesday-sleuthing.png` | `dialogue.tuesday.garden` `who` | `sleuthing` |
| `dialogue-ink-in-a-cup-polite.png` | `dialogue.ink-in-a-cup.nursery` `meet` | `polite` |
| `dialogue-ink-in-a-cup-alarmed.png` | `dialogue.ink-in-a-cup.nursery` `again` | `alarmed` |
| `dialogue-prism-under-rain-listening.png` | `dialogue.prism-under-rain.vault` `vault` | `listening` |
| `dialogue-prism-under-rain-resonant.png` | `dialogue.prism-under-rain.vault` `again` | `resonant` |

The three content files were copied aside before the tags were added and restored byte for byte straight after that build (`git status` showed them unchanged); the tags were never committed. The lines in the screenshots are the committed ones; only which face shows was changed. The speaker entries used are the committed ones in `content/portraits.json`.

## Other part 2 evidence in this folder

- `part2-base-candidates-3x.png`: the four candidates of each base call (rows: Tuesday, Ink-in-a-Cup, Prism-Under-Rain; picks 1, 1, 1).
- `part2-expression-candidates-3x.png`: each edit call's four candidates after the cleaned neutral they edit (rows: Ink-in-a-Cup alarmed, polite; Prism-Under-Rain listening, resonant; Tuesday cooking, sleuthing; picks 4, 1, 2, 1, 3, 2).
- `part2-raw-vs-clean-3x.png`: each chosen expression raw, then its cleaned file (Tuesday cooking, sleuthing; Ink-in-a-Cup polite, alarmed; Prism-Under-Rain listening, resonant).
- `part2-clean-sheet@1x.png`, `part2-clean-sheet@4x.png`: the nine cleaned portraits, neutral first in each row.
- `part2-face-crops-4x.png`: the 48 px head crops the journal and the coach card show, at the face centres in `content/portraits.json` (Tuesday [54, 54] takes in both faces' eyes; Ink-in-a-Cup [48, 44]; Prism-Under-Rain [60, 48]).
