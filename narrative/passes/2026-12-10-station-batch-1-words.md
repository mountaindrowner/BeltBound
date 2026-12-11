# Writing pass: Crown Watch and Crossing Customs words, 2026-12-10 (draft, candidate)

Ticket M7-STATION-01, branch `m7-station-01`. Two stations became ports (`docs/design/stations/station-looks-2026-12.md` §4.5 and §4.7). The words are: the berth names in content (UI), the words painted on the stations (art), and two docking hails. The hails are **drafts for the owner and are not in the game**: every spoken line is voiced (narrative rules), voice renders are out of this ticket's budget, and the owner signs off text before voices. Nothing here needs a render yet.

## Architecture

- **Berth names** (layer A): the card line and the DOCK reason say "Cleared for {berth}" (`stationCard`, `dockingWords` in `src/application/selectors.ts`), so the name is where the ship is going. Working register, as at Dock Nine: bays are numbered; the other berths are named for the part of the station they are on.
- **Painted words** (layer B/C): read from the screen at a glance, so the station says what it is and what to do there. 3x5 stencils in the art (`tools/art/crown-watch-port.ts`, `tools/art/crossing-customs-port.ts`).
- **Hails** (layer C): what the docking feels like (§4.5, §4.7: "Varga reads checklist"; "Banda logs you"). Each is one toast-length line, budget 4-25 words, shown once a visit as the autopilot takes the helm. The player needs nothing from them to proceed.
- **Cards loaded:** Inspector Ilse Varga (`narrative/style/cards-factions.md`), Oriel Banda (`narrative/style/cards-klykk.md` and the lightweight card in `cards-factions.md`).
- **Checked in content and code:** Crown Watch is the Union claims office in Ore Crown, filing K-114 (`content/sectors.json`, `banda-crown-watch` dialogue, mission 4.1-4.3); Crossing Customs is Helix's post in Narrow Crossing; Varga's shipped line "I have a stamp and a coffee machine, and only one of them works" (the coffee machine's fault lamp blinks in her window, `src/render/ports/crossing-customs.ts`).

## Lines

### Berth names (content, shipped as candidate)

| Station | Berth | Name | Why |
| --- | --- | --- | --- |
| Crown Watch | two hangar bays (S, M) | Bay One, Bay Two | numbered, as Dock Nine's (and painted 1 and 2 on the roof) |
| Crown Watch | cradle at the shelves' end (H) | Shelf Berth | it is where the shelves are; crews would call it that |
| Crown Watch | clamps under the tank gantry (C) | Far Clamp | from the design paper; it is the far side of the tank farm |
| Crossing Customs | the lane (S, M, H) | Inspection Lane | says what happens there |
| Crossing Customs | the boom outside the south wall (C) | Inspection Boom | the capital's version of the lane |

### Painted words (art, candidate)

| Station | Words | Where |
| --- | --- | --- |
| Crown Watch | UNION CLAIMS, CROWN WATCH | the claims room roof |
| Crown Watch | K-114 | the filing plate on the beacon mast |
| Crown Watch | 1, 2 | the hangar roof, over each bay |
| Crown Watch | SHELF, FUEL, C | the outrigger, the tank farm, the gantry cab |
| Crossing Customs | CUSTOMS | the customs block |
| Crossing Customs | LANE | both walls, at the west mouth |
| Crossing Customs | HOLD FOR SCAN | both walls, over the inspection berth |

### Docking hails (draft, not in the game)

| Speaker | When | Line | Words |
| --- | --- | --- | --- |
| Banda | docking at Crown Watch | Crown Watch, Union claims office. {berth}. Your arrival is logged, dated and, I am pleased to say, stapled. | 17 + berth |
| Varga | docking in the lane | Crossing Customs. Hold still in the lane. Length: logged. Transponder: read. Coffee: pending. | 13 |
| Varga | a capital at the boom | Crossing Customs. Hold still for the boom. Length: logged. Transponder: read. Coffee: pending. | 14 |

Alternatives considered for Varga: "Coffee: out of order" (states the joke instead of letting "pending" carry it, and "pending" is her word: "Pending is not the same as forgotten"); "Stamp: ready. Coffee: no" (the shipped line already did stamp-and-coffee; a third reuse would wear it out). For Banda: "Your arrival is filed" (plain, loses her joy in the staple).

## Diagnosis

- **Jokes:** Banda's staple (a clerk's small joy, her humour mode); Varga's "Coffee: pending" (deadpan about her own job, and her word "pending"). Both kept.
- Banda's "logged, dated and ... stapled" is a triplet (T05), kept on purpose: the third item is the punchline, and the aside "I am pleased to say" is the joke's timing. No contractions (her card).
- Varga's checklist is clipped by design (card: "clipped checklist first"); no "not X, but Y" (T04), no mirrored cadence (T06).
- "Length: logged" matches what the station does: the scan bracket reads the hull's length out over the lane.
- No em dashes (checked). No soft-flag words. Berth names and stencils carry no jokes, on purpose (T23).

## Checklist

- Cards loaded: done (both speakers have cards; no new card).
- Scene packet and context checked against content and code: done.
- Purpose and layer per line: done (above).
- Jokes listed: done; kept 2, added 0 (both from the design paper's Appendix A), cut 0.
- Diagnosis with codes: done.
- Surgical revision: Banda's paper line takes the berth as a token ({berth}) instead of a fixed "Bay two", because the shelf berth and the far clamp exist too; otherwise word for word.
- Release check: no `[[` references; `{berth}` is the only token; no em dashes. The hails are not in content, so no ids change.
- Fit in the real box: berth names checked on the station card in the capture (`docs/testing/evidence/m7-station-01/`). The hails: not possible yet (not wired).
- Voice: not rendered (not in the game; needs owner sign-off and a voice budget).
- Owner review: pending.

## Wired, 2026-12-11 (candidate)

The owner said "keep going, finish it" after the lead asked whether to put the two hails in as written (suggested answer: yes, once a visit as docking starts). The lead went with the suggested answer; the owner can overrule. Wired as berth hails in `content/sectors.json` (the field the Foundry added): Banda on all four Crown Watch berths with the berth named (`{berth}` written out per berth, since the field takes no tokens), Varga's lane line on the Inspection Lane and the boom line on the Inspection Boom. Each shows as `Banda: “…”` / `Varga: “…”` in the log (102-120 characters, the field's limit is 120).

Short toast forms (new, 34 characters at most):

| Speaker | Short | Why |
| --- | --- | --- |
| Banda | Banda: Logged, dated, stapled. | the joke survives compressed; her triplet's punchline kept |
| Varga | Varga: Hold still. Coffee: pending | her checklist voice and "pending"; no final stop to fit 34 |

Diagnosis: no em dashes; jokes kept 2, added 0, cut 0. Text only: voices stay on hold until the owner signs off the words. Test: `tests/integration/station-hails.test.ts`.
