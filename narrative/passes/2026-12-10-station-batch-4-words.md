# Writing pass: Helix Gate words, 2026-12-10 (draft, candidate)

Ticket M7-STATION-04, branch `m7-station-04`. Helix Gate became a port (`docs/design/stations/station-looks-2026-12.md` §4.6). The words are: the berth names in content (UI), the words painted on the station (art), and the berth board's hails. The hails are **drafts for the owner and are not in the game**: the paper gives Helix Gate a printed berth board, not a speaker, and the owner signs off text before anything is wired. All words here are candidate.

## Architecture

- **Berth names** (layer A): the card line and the DOCK reason say "Cleared for {berth}" (`stationCard`, `dockingWords` in `src/application/selectors.ts`), so the name is where the ship is going. Helix register: codes, not names. Each berth's name is its painted code with the kind in front, so the card and the paint agree.
- **Painted words** (layer B): 3x5 stencils in the art (`tools/art/helix-gate-port.ts`), read at a glance. The station says its name once, and every berth wears its code beside its door or clamp.
- **Berth board** (layer C): a printed line on the docking toast, budget 4 to 25 words, shown once a visit. No speaker, so no card and no voice. The player needs nothing from it to proceed. Its job is to say Helix in one line: polite, exact, and selling.
- **Cards loaded:** none needed (no speaker). Rook's card (`narrative/style/cards-factions.md`) was read to keep the board out of her mouth: the board is the Consortium's print, not Rook.
- **Checked in content and code:**
  - docking costs nothing: no fee in `src/domain/docking.ts` or the Dock command;
  - Helix Gate's hangar sells the Leviathan, on the restricted list (`content/sectors.json`, `hangar` and `restricted.hulls`);
  - a Leviathan lies moored in Slip A for sale (`HELIX_GATE_KIT.moored`, `src/render/ports/helix-gate.ts`); when you take Slip A it is not drawn, and the welding arcs on it stop while you are in the slip;
  - slots have doors (they open as you arrive); bays and slips have clamps, no doors.

## Lines

### Berth names (content, shipped as candidate)

| Berth | Names | Why |
| --- | --- | --- |
| six slots on the south pier (S, M) | Slot S1 to Slot S6 | the paper's codes S1 to S6, painted beside each door; odd east, even west, as an airport gate |
| four bays on the north pier (H) | Bay N1 to Bay N4 | the paper's N1 to N4, painted on the pier face beside each bay |
| two capital slips at the north tip (C) | Slip A, Slip B | from the paper; painted on each gantry rail |

Alternative considered: "Slot 6" (the paper's Appendix A example). Rejected because slots and bays would then share the numbers 1 to 4 on the card, and the paint says S6. The doubled S ("Slot S6") is how a Helix board would print it.

### Painted words (art, candidate)

| Words | Where |
| --- | --- |
| HELIX GATE | the south pier's root, below the pyramid, read from the south approach |
| S1, S3, S5 / S2, S4, S6 | the south pier faces, beside each slot door |
| N1, N3 / N2, N4 | the north pier faces, beside each bay |
| SLIP A, SLIP B | each gantry rail, out from the T-head |

### Berth board hails (draft, not in the game)

| When | Line | Words |
| --- | --- | --- |
| a slot (S, M) | {berth}. Docking is free. Everything past the door has a price. | 10 + berth |
| a bay (H) | {berth}. Docking is free. Everything past the clamp has a price. | 10 + berth |
| Slip B, the Leviathan beside you | Slip B. Docking is free. The capital beside you is not. | 10 |
| Slip A, in the Leviathan's place | Slip A. Docking is free. Welding resumes when you leave. | 9 |

Alternatives considered:
- One line for every berth ("Everything past the door has a price"): bays and slips have no door, so the line would be wrong at the north pier.
- Slip B: "The Leviathan beside you is for sale." States the joke; "is not" lets the player do the sum. Kept the short one.
- Slip A: "Please do not weld anything you have not bought." Funnier, but the welders are Helix's, not the player's (T26 in reverse: it gives the player a verb they do not have). "Welding resumes when you leave" is true (the arcs stop while you are in the slip) and still says you are in the way of a sale.

## Diagnosis

- **Jokes:**
  - "Everything past the door has a price" (the paper's line; Helix sells everything at the listed price). Kept word for word for the slots.
  - "Everything past the clamp has a price" (the same joke where there is no door). Added.
  - "The capital beside you is not" (the Leviathan for sale in Slip A, priced, restricted). Added.
  - "Welding resumes when you leave" (you are parked in the yard's work). Added.
- "Docking is free." repeats on every board line, on purpose: it is the board's fixed header, and the turn comes after it. Not a mirrored cadence across speakers (T06); it is one printed template.
- No speaker, so no T18 risk from a person; the register is a printed notice, the Consortium's, and stays polite.
- Every claim checked: no docking fee exists; the Leviathan is for sale here; the arcs do stop while you are in Slip A.
- No em dashes. No soft-flag words. Berth names and stencils carry no jokes (T23).

## Checklist

- Cards loaded: done (no speaker; Rook's card read to keep the board out of her voice).
- Scene packet and context checked against content and code: done (above).
- Purpose and layer per line: done.
- Jokes listed: done; kept 1 (the paper's), added 3, cut 0.
- Diagnosis with codes: done.
- Surgical revision: the paper's slot line is kept word for word with `{berth}` in place of "Slot 6"; the bay and slip lines are new.
- Release check: no `[[` references; `{berth}` is the only token; no em dashes; every line under 25 words. The hails are not in content, so no ids change.
- Fit in the real box: berth names checked on the station card in the evidence (`docs/testing/evidence/m7-station-04/`). The hails: not possible yet (not wired).
- Voice: none (a printed board).
- Owner review: pending.

## Wired (M7-WORLD-06, 2026-12-23)

The four board lines are now on Helix Gate's twelve berths in `content/sectors.json` as text hails (shown once a visit
on docking, kept in the message log), with `{berth}` filled in per berth and the label "Berth board: " in front so the
log names the board as the speaker, like the other hails. Words otherwise unchanged. Toasts: "Board: past the door, a
price", "Board: past the clamp, a price", "Board: the capital is not free", "Board: welding resumes on leaving". No
voice (a printed board). Pass record and tests: `narrative/passes/2026-12-23-world-06-words.md`,
`tests/integration/kepler-life.test.ts`. Owner review: still pending.
