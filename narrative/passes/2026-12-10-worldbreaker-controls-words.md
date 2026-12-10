# Writing pass: Worldbreaker rock capture words, 2026-12-10 (candidate)

Ticket M7-WORLDBREAKER-03, branch `m7-worldbreaker-controls`. The words for the controls on top of the rock capture rules (`docs/design/worldbreaker-rock-capture-2026-12.md`): the 18 refusal ids the domain sends, the buttons, the target card's line, the toasts for the cradle events, the Market's sell-whole row, the tester's option, and PIP's lesson for the first grab (drafted, not wired). All in `src/application/cradle-hud.ts`.

## Architecture

- **Purpose:** the pilot knows, at a glance, whether this rock goes in the jaws and what to do if not (fly slower, closer, nose on), what happened when the jaws closed, cracked, opened or sold, and what a whole rock is worth at this dock. Layer A on every surface; PIP's lesson adds layer B (sell whole or crush) and one C line.
- **Voice:** the game's UI voice (house-voice: plain, sentence case) for the buttons, card, refusals and toasts. PIP's card (`narrative/style/character-voices.md`) for the lesson only.
- **Context checked in code:** the blocker order in `grabBlocker` (`src/domain/cradle.ts`: no grip, docked, jaws full, no rock, alive, cut, too big, too fast, out of reach, not ahead) so each refusal names the one thing to change; `crushBlocker` (no tool, cargo full); `rockSaleBlocker` (no rock, not docked, not traded, cargo full for a core's goods, credit cap); `jaws-busy` (a mining start while holding) and `rock-held` (a ship change while holding) in `src/domain/commands.ts`. The sizes are the look's size classes (`SIZE_CLASS`: meteoroid, rock, boulder). The tester arena has no station (checked: Shale Belt).
- **The single required fact per surface:** GRAB, the jaws can close now or why not; LET GO, holding it lets the rock go for good; CRUSH, ore goes to the hold; card, fits and how much; toasts, what changed; Market, what is sold and for how much.

## Lines

Refusals (full text: the button's reason, the log, the toast's accessible name; short: the toast, 8 words at most):

| Id | Full | Short |
|---|---|---|
| no-grip | This ship has no jaws. | No jaws on this ship |
| docked | Not while docked. Sell the rock whole in the Market, or undock first. | Not while docked |
| jaws-full | The jaws are full. Sell or let go of this rock first. | Jaws full |
| no-rock | No rock there. | No rock there |
| alive | The jaws will not close on it. Something in it is alive. | Something in it is alive |
| cut | Already cut. It would crack in the jaws. | Already cut |
| too-big | Too big for the jaws. | Too big for the jaws |
| too-fast | Too fast. Slow right down to grab. | Too fast to grab |
| out-of-reach | Out of reach. Bring the jaws closer. | Out of reach |
| not-ahead | Turn the nose onto it to grab. | Turn the nose onto it |
| no-tool | No mining tool fitted. The jaws can hold, but not crush. | No mining tool |
| cargo-full | Hold full. Make room first. | Hold full |
| not-docked | Dock at a station to sell it whole. | Dock to sell it |
| not-traded | This station does not buy that ore. | Not bought here |
| credit-cap | Your account is at its limit. | Account at its limit |
| jaws-busy | The cutters are on the rock in the jaws. CRUSH it, or let go. | Jaws busy |
| rock-held | Sell the rock in the jaws first. | Sell the rock first |
| bad-command | The jaws did not take that order. | Jaws refused |

Buttons and lines: GRAB ("Close the jaws on it"), LET GO ("Hold to let go. The rock is lost."), early lift: "Hold LET GO to open the jaws." (short "Hold to let go"); CRUSH ("Grind it into the hold"), STOP ("Crushing into the hold"). Card: "Fits the jaws · 22 copper · core found", or the short refusal for jaws full, cut, too big, alive. Market: head "IN THE JAWS", line "Boulder of 141 nickel ore" (with a fee: "· 5,355 Cr less 12 brokerage"), button "Sell whole · +5,355 Cr", a core: "Sealed core: 6 crystal to the hold". Tester: "Rock field", note "Meteoroids, rocks and a boulder ahead, and mining tools in empty mining slots. No station here, so no selling whole.", enemies head "Enemies: No enemies".

Toasts: "Meteoroid locked in the jaws. 22 copper ore." (short "Meteoroid locked · 22 ore"; a core: "A sealed core came with it."); first chip only: "The rock took the hit for you. 4 ore knocked off."; "The rock split under fire. 50 ferrite ore lost."; "Let go. 9 copper ore drifts off for good."; towed: "The tow opened the jaws. The rock is lost."; "Crushing. Ore runs aft to the hold."; "Hold full. The cutters stop." / "No mining tool. The cutters stop." (a stop by hand or by docking is quiet: the button already says it); "Rock crushed to the last unit." (+ "The sealed core went with it."); "Sold whole: 141 nickel ore for 5,355 Cr." (+ the core's goods).

PIP's lesson (drafted, `CRADLE_LESSON`, not wired: no voice renderer here, the coach is not shown in the tester, and the campaign does not hand out the Worldbreaker yet):

- text: "Nose onto a rock that fits, slow right down, then [[GRAB]]." (11 words)
- detail: "Sell it whole at a station, or [[CRUSH]] it into the hold as you fly. / Let go and it is gone. I have logged that in advance." (27 words)

## Diagnosis

- **Jokes:** PIP's "I have logged that in advance." (his dry bookkeeping; the pilot will let one go, and he has already written it down). "The rock took the hit for you." (the rock as a shield, said straight). Everything else is plain on purpose (controls at speed; T23 avoided).
- First drafts cut: the lesson's detail opened with "The jaws carry it whole." (a recap of the text, T29, and over budget at 32 words); `docked` first read "Not at a dock", which says the opposite of the case (fixed to "Not while docked").
- "alive" stays vague on purpose: the Lurker's waking is a later ticket, and naming it would spoil it (T26 avoided).
- No em dashes, no "not X, but Y" (T04), no flagged words.

## Pass checklist

- Load cards: done (PIP's card for the lesson; no other speaker).
- Scene packet and context verified: done (the blockers and events above, read in code; the tester arena's stations checked).
- Purpose and layer A: done.
- Jokes listed: done (two kept, none cut).
- Diagnosis with codes: done.
- Surgical revision with kept lines: done (two fixes above).
- Automated release check: done in `tests/integration/worldbreaker-controls.test.ts` (every id the domain can send is worded, shorts 8 words or fewer, no em or en dashes, the lesson's `[[` closed and within budget).
- Ids and links untouched: done (no content JSON changed for words).
- Per-scene rubric: N/A (UI lines; the lesson is not wired).
- Fit in the real box: done for the button, card line, toasts and Market row at 844x390 and 1280x720 (`docs/testing/evidence/m7-worldbreaker-controls/`); the card line first cut off at "22 copper …" and was shortened ("ore" dropped from the card only) and widened. Not seen: the refusals for alive, too big, cargo full, credit cap, not traded in a running game (tested in code only).
- Owner review: pending. The lesson needs the owner's yes and a voice render before it is wired.
