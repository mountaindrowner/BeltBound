# Writing pass: extra spots at the yard, 2026-12-05 (candidate)

Ticket M6-HARDPOINTS-02, branch `m6-hardpoints-02`. The owner's answer: extra hardpoint spots are bought at a shipyard for a fee, stay with the ship, and take an ordinary gun of their size (plus point defence, and a cutting laser on a fixed nose spot). This pass covers the words the feature needs: the Workshop's locked-spot card and buttons, the refusal lines, the toast, and one PIP lesson card. No dialogue and nothing voiced (lesson cards are not voiced yet; the voiced PIP console is M6-DIALOGUE-02). **Candidate, pending owner review.**

## Architecture

- **The locked socket** (Workshop ship picture, `SPOT_WORDS` in `src/ui/station.ts`). Purpose: show that a spot exists and can be bought. A padlock socket on the ship at the spot's anchor, labelled for screen readers with its fee. Layer A: it is locked, a yard opens it.
- **The figure note** under the picture. Purpose: explain the padlocks once, on the screen that shows them. Layer A.
- **The spot card** (list head, title, kind line, text, power line). Purpose: what this spot is, where on the ship, what it takes, what it costs, that it is permanent and draws power. Layers A (fee, takes) and B (power).
- **Open and confirm** (`confirmBtn`: first tap arms, second pays). Purpose: spend money only on purpose. Layer A: the price on both taps.
- **Refusals** (`openSpotQuote`, `src/domain/extra-spots.ts`, shown as the disabled button's reason). Purpose: why not now and what to do. Layer A.
- **Toast** (`ExtraSpotOpened`, `src/application/event-news.ts`). Purpose: confirmation and the amount paid. Layer A.
- **PIP lesson** (`lesson.extra-spots`, `content/tutorial.json`). Purpose: point at the padlock the first time the player is docked at a yard with a locked spot on the flown ship (after onboarding, last in priority, only on the Workshop tab). Learned when a spot is opened. Layer A in `text`; the rule for repeat prices and power in `detail` (layer B), with PIP's one joke.
- **Places** (`SPOT_PLACE`, `src/application/selectors.ts`): Nose, Port side, Starboard side, Turret on top. **Takes** (`spotTakes`): "small guns", "small and medium guns" or "guns of any size", plus "point defence" and "a cutting laser" where the yard rules allow them on that mount.

## Lines

| Where | Line | Words | Checked against |
|---|---|---|---|
| Socket accessible label | locked extra spot, 1,700 Cr | 5 | `extraSpotFee` for the flown ship |
| Figure note | Padlocks are extra spots. A shipyard opens them for a fee. | 11 | the lock icon on `.socket.locked` (`src/ui/hub.ts`) |
| List head | EXTRA-1 · LOCKED SPOT | 3 | the spot id from the hull |
| Card title | Extra spot · Turret on top | 5 | `SPOT_PLACE[mount]` |
| Card kind | Locked · yard fee 1,700 Cr | 5 | the quote (with reputation and standing via `priceAt`) |
| Card text | The yard cuts a new hardpoint here. It stays with this ship for good and takes small and medium guns or point defence. | 23 | `withOpenedSpots`, `slotTakes`, content `extraSpots.alsoTakes` |
| Power line | Whatever you fit here draws power like any other module. | 10 | `evaluateFit` power check covers opened spots |
| Open button | Open · −1,700 | 2 | the quoted price, sent as `quotedPrice` (stale quote refused) |
| Confirm | Pay 1,700 Cr? | 3 | `confirmBtn` second tap |
| Refusal: no rules | No yard opens extra spots | 5 | content without `extraSpots` (not reachable with shipped content) |
| Refusal: unknown ship | You do not have that ship | 6 | forged command only |
| Refusal: unknown spot | The Jackal has no spot extra-9 | 6 | forged command only |
| Refusal: already open | That spot is already open | 5 | forged or replayed command |
| Refusal: undocked | Dock at a shipyard to open spots | 7 | the Workshop is only reachable docked; forged command |
| Refusal: no yard here | No shipyard here: try a station that sells hulls | 9 | `hasShipyard` (hangar list non-empty); only Crossing Customs today |
| Refusal: parked elsewhere | The Needle is parked at another station | 7 | hangar ship at another station |
| Refusal: on a job | The Needle is out on a job | 7 | hangar ship assigned |
| Refusal: in the yard | The Needle is in the shipyard | 6 | a colony yard job holding the ship |
| Refusal: credits | Needs 1,700 Cr | 3 | the existing "Needs … Cr" wording |
| Toast | Extra spot open on your Jackal (1,700 Cr) | 8 | `ExtraSpotOpened`; short form "Extra spot open" |
| Lesson text | Tap a padlock in the [[WORKSHOP]]. This yard opens extra spots for a fee. | 14 | the coach points at the Open button, else a locked socket, else the note |
| Lesson detail | An opened spot stays with this ship. Each new one costs half as much again as the last.\nAnything fitted there draws power. The reactor has been informed. | 27 | `stepPermille` 1500; the power check |

## Jokes

- "The reactor has been informed." (PIP, lesson detail). Humour mode: a reading where a feeling would go; PIP treats the power budget as a colleague who needs memos. Added. It sits after the useful sentence, in `detail` behind "Why?", so it costs nothing to a player in a hurry.
- Nothing else is meant to be funny: the card and the refusals are controls and prices. Kept: none before (new text). Cut: none.

## Diagnosis (draft 1)

- Lesson detail, draft: "Each one after the first costs half as much again." Ambiguous (half as much again as what? the first, or the one before?). The rule compounds: 1,700, then 2,500, then 3,800 on a Jackal. Clarity failure (rubric: clarity), no T code.
- Card text: "The yard cuts a new hardpoint here." Concrete verb, says what the fee buys. Kept. "for good" instead of "permanently": plainer, kept.
- "Turret on top": every turret spot in content sits on the upper hull. Checked against `content/hulls.json` (all extra spots are turret, port or starboard; none is fixed). "Nose" is in the map for a future fixed spot.
- Em dashes: none. The minus sign in "Open · −1,700" is the existing price-button convention (Repair, Buy).
- Refusals reuse existing shapes ("Needs X Cr", "Undock first" style). No T codes.
- T23 check: one joke, from PIP, in his own mode. The toast and refusals stay plain.
- "spot" vs "slot" vs "socket": the owner's word is "spots"; the Workshop already says "socket" for fitted positions. Locked ones are "extra spots"; once opened, they appear as ordinary sockets, with their place in the list head. Owner question: confirm "extra spot" as the player-facing name.

## Surgical revision

| Before | After | Fixes |
|---|---|---|
| Each one after the first costs half as much again. | Each new one costs half as much again as the last. | clarity (compounding rule) |

All other lines kept word for word.

## Pass checklist

- Load cards: done (PIP's card; no new speaker).
- Scene packet and context verified: done (prices from `extraSpotPrice` and `content/shipyard.json`; places and takes from `content/hulls.json` and the yard rules; the lesson's trigger, target and done rule in `src/domain/tutorial.ts` and `src/application/coach.ts`).
- Purpose and layer A per surface: done (above).
- Jokes listed: done (one added, none cut).
- Diagnosis with codes: done (one clarity fix; no T or A codes triggered).
- Surgical revision with kept lines: done.
- Automated release check: the narrative lint in the existing tests (em dashes, `[[ ]]` closed, page length), `tests/integration/extra-spots.test.ts` (Workshop view words, lesson due, point and learned), `npm run check`.
- Ids and links untouched: done (new ids only: `lesson.extra-spots`, trigger `spots-at-yard`, done `spot-opened`, target `extra-spot`).
- Rubric: N/A (UI labels and one lesson card, not a scene).
- Fit in the real box: done for the Workshop card, buttons, the disabled Open with its reason, and PIP's lesson card with its "Why?" open at 844x390 and 1280x720 (`docs/testing/evidence/m6-hardpoints-02/`). The toast was not captured. The list row's subtitle ("small and medium guns…") is cut with an ellipsis on the phone; the full text is in the card beside it.
- Owner review: not yet.
