# Writing pass: chapter 7 and 8 polish, 2026-12-24 (candidate)

Ticket M8-POLISH-01, branch `m8-polish-01`. A check of the chapter 7 and 8 words that were written outside the
2026-12-23 pass (`2026-12-23-campaign-ch7-8-words.md`): the Gatewatch berth hails, five contract briefs, the PIP lines
of two random encounters, Meridian One's description, the two chapter 8 shipyard locked texts, the Heart arcs band
description and the command center's text, plus Ivo's war-chest page (7.1), which pointed the player at a market that
cannot fill it. Ids, speakers, `{tokens}`, `next` links and effects are unchanged. Voiced lines that changed were
rendered again with local Kokoro (`audio/provenance/voice.m5-voice-03.md`).

## Architecture

- **Purpose:** every one of these is a small surface (hail, brief, locked text, description, bark). Each should give
  its layer A fact plainly and stop. Nothing here is a scene; no conversation was added.
- **Cards loaded:** Auntie Ool, Ivo Serrat, PIP (`narrative/style/character-voices.md`), house voice. No new speaker.
- **Context checked in data and code:**
  - Gatewatch berths (`content/sectors.json`): Tie-ups 1 to 4 at x -150, -60, 60, 150 (west to east), the East Tether
    at x 314, the North Mooring at y -240. Directions in the hails are checked against these.
  - Contract boards: `charter-war-supply` on the Charter Ring's board, `den-salvage` on the Den's, `gatewatch-relic`
    and `gatewatch-research` on Gatewatch's, `farwatch-heart-survey` on Farwatch's. `{station}` is always the board's
    own station (`src/domain/contracts.ts`, `src/application/selectors.ts`). `charter-war-supply` needs
    `meridian.charter`, which 7.1 sets and nothing clears, so its brief is read before the vote, during the war and
    after the endings.
  - `encounter.random.coalition-checkpoint`: the checkpoint only hails; "nothing else happens"
    (`src/domain/random-encounters.ts`). Its PIP line is voiced (`pipnews.coalition-checkpoint-announce`).
  - The Heart arcs (`content/expeditions.json`, three bands): headings a third of a turn apart, 50 s apart in a 150 s
    period, `warnSeconds` 3, two lanes at -1600 and 1600 that every sweep keeps clear.
  - Meridian One's and the Worldbreaker's plans are rewards of `mission.ch8.future-of-the-reach` (8.3); the
    Worldbreaker is also one of Ivo's four capitals in 7.2.
  - The command center: 6 command points, one capital's command (`content/fleet.json` C = 6); the plan is 7.1's
    reward. Every other player-facing use, the masterplan included, spells it "command center"; only the building
    said "centre".
  - Ivo's war chest (7.1, union route): the objective sells 40 alloy plates at Crown Watch. Crown Watch stocks 20
    plates; the Charter Ring, where Ivo stands, stocks 60. Crown Watch's own stores board (after 4.2) has plate on the
    shelves again, so "never has plate" would be wrong; "can't spare forty" is true.

## Jokes listed before revising

Ool: "The lantern is older than the Reach. The rope is older than the lantern." (Tie-ups 1 to 4, the same line four
times); "The tents have opinions about engines."; "We sing everything on. Tents, crates, Rill." PIP: "Its last order
appears to be us."; "Logged as off duty."; "in that order … Forms to follow." Briefs: "The charter pays promptly, and
in writing."; "Asking where the parts go costs extra."; "The lanterns notice."; "The old version is kept." Ivo (page
1): "the only one with a kettle".

## Lines (before, after, codes)

| Where | Before | After | Codes / why |
| --- | --- | --- | --- |
| `berth.gatewatch.tie-2` hail | "…Tie-up 2, dear. Tie on to the lantern rope, gently. The lantern is older than the Reach. The rope is older than the lantern." | "…Tie-up 2, dear. Second rope from the west. Tie on gently. A watched rope never frays." | Four berths shared one line, so the joke wore out by the third; the card asks for exact directions and one wrong proverb. |
| `berth.gatewatch.tie-3` hail | (the same line) | "…Tie-up 3, dear. Third rope from the west. Tie on gently. Many hands make the rope tangle." | as above |
| `berth.gatewatch.tie-4` hail | (the same line) | "…Tie-up 4, dear. The rope at the east end. Tie on gently. Every rope has a silver lantern." | as above |
| `contract.template.charter-war-supply` | "Every captain in the vote is arming, and the Mutual takes a fee on each crate. …" | "Every side at the Ring keeps its fleet armed, and the Mutual takes a fee on each crate. …" | Continuity: the board posts it before the vote and after the war too. |
| `contract.template.gatewatch-relic` | "… Gatewatch needs {units} {resource} at {station}, packed gently. …" | "… Bring {units} {resource} to {station}, packed gently. …" | `{station}` is Gatewatch, so it read "Gatewatch needs … at Gatewatch". |
| `pipnews.coalition-checkpoint-announce` (voiced) | "PIP: Coalition checkpoint on the lane. They want our hold manifest and our name, in that order. I have sent both. Forms to follow." | "PIP: Coalition checkpoint on the lane. They wanted our hold manifest and our name, in that order. Both sent, both stamped. We may carry on." | Layer A: nothing follows the hail, so the line closes the event instead of promising forms. The joke ("in that order") is kept. |
| `band.terminus.heart-arcs` (three copies) | "… Three seconds of crackle warn of each; its two gaps hold still." | "… Each one crackles for three seconds before it comes. Its two gaps are always in the same place." | "its" had no clear owner after "each"; "hold still" read as if the arc stopped. |
| `building.industry.command-center` name, locked text | "Command centre", "Needs the command centre plan …" | "Command center", "Needs the command center plan …" | One spelling: the missions, three voiced lines and the masterplan say "center". |
| `plan.hull.union.worldbreaker` locked text | "Needs the Worldbreaker plan (Ivo's capital in chapter 7.2, or the end of chapter 8)" | "Needs the Worldbreaker plan (Ivo's capital, chapter 7.2, or the reward for chapter 8)" | Matches the other locked texts' "(source, chapter)" form; says what gives it. |
| `plan.hull.meridian.meridian-one` locked text | "Needs the Meridian One plan (the end of chapter 8)" | "Needs the Meridian One plan (the reward for chapter 8)" | as above |
| `hull.meridian.meridian-one` description | "… from the plan in the Heart's record (the end of chapter 8). …" | "… from the plan in the Heart's record (the reward for chapter 8). …" | Same words as its locked text. The rest kept. |
| `ivo-long-slip` meet, page 2 (voiced) | "Pledge with us and the Union flies with you. The chest is 40 [[ALLOY PLATES]] sold at Crown Watch, and 8 [[ARC COILS]] to me, now." | (same) + new line: "Buy the plates here at the Ring. Crown Watch can't spare forty of its own. That is why the chest goes there." | Hard failure fixed (essential information missing): the only port named could not supply the 40 plates; the test of the route buys them at the Ring. 46 words, one page. |

Kept unchanged on purpose: Tie-up 1 and the East Tether and North Mooring hails, `den-salvage`,
`gatewatch-research`, `farwatch-heart-survey`, the terminus machine's two PIP lines, the command center's
description, the rest of Meridian One's description.

## Jokes after

Kept: every joke listed above (the lantern line now on Tie-up 1 only). Added: three wrong proverbs for Ool (one per
berth, so one per visit), Ivo's dry "That is why the chest goes there." Cut: "Forms to follow." (it promised a
follow-up that never comes; "Both sent, both stamped." keeps PIP's paperwork joke).

## Release check

Ids, `{units}`, `{resource}`, `{station}`, `{landmark}`, `{sector}` tokens unchanged; no em dash added; `[[`
references closed; Ivo's page 46 words; the hails 15 to 17 words (budget 4 to 25); `npm run validate:content`,
`node tools/voice/lines.ts --check` and `node tools/voice/pip-lines.ts --check` clean after the change. The two voiced
lines that changed were rendered again (Whisper word error in DECISIONS 2026-12-24).

## Rubric (0 to 4, the changed surfaces together)

Attention fit 3 (each line short, on its surface); momentum N/A; voice 3 (Ool's directions and proverbs per her card,
PIP literal); human truth N/A; economy 3; interactivity N/A; clarity 4 (the war chest's source and the relic order now
read right); continuity 3 (the war-supply brief fits every time it is posted); delivery 3 (the box sizes unchanged or
shorter, but not checked in a real box for each); distinctiveness 3. Mean 3.1, nothing under 2.

## Pass checklist

Cards loaded: done. Scene packet and context verified: done (data and code above). Purpose and layer A per surface:
done. Jokes listed: done. Diagnosis with codes: done (table). Surgical revision with kept lines: done. Automated
release check: done. Ids and links untouched: done. Rubric: done. Fit in the real box: partly (the berth hail, the
contract board and the shipyard texts are not captured in this ticket; Ivo's page is the same box as before). Owner
review: not yet; all of it is candidate.
