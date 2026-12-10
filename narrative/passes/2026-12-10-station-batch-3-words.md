# Writing pass: the Freeport and the Ninth as ports, words, 2026-12-10 (draft, candidate)

Ticket M7-STATION-03, branch `m7-station-03`. Two stations became ports (`docs/design/stations/station-looks-2026-12.md` §4.3 and §4.4). The words are: the berth names in content (UI), the words painted on the stations (art), and one docking hail. The hail is a **draft for the owner and is not in the game**: every spoken line is voiced (narrative rules), voice renders are out of this ticket's budget, and the owner signs off text before voices. Held-Chord's shipped hail at the Ninth is kept word for word and is still the only line the Ninth speaks.

## Architecture

- **Berth names** (layer A): the card line and the DOCK reason say "Cleared for {berth}" (`stationCard`, `dockingWords` in `src/application/selectors.ts`), so the name is where the ship is going. At the Freeport the spars are numbered, because that is how a harbour of first come, first served would say it, and the number is painted at each spar's root; the heavy and capital berths are named for the part of the old carrier they are on. At the Ninth the berths are named for where they are on the gate, in the tuners' plain register.
- **Painted words** (layer B/C): 3x5 stencils in the art (`tools/art/freeport-port.ts`, `tools/art/ninth-port.ts`).
- **Hail** (layer C): what docking at the Freeport feels like (§4.3: "chaotic and friendly"). One toast-length line, budget 4-25 words, once a visit, as the autopilot takes the helm. The player needs nothing from it to proceed.
- **Cards loaded:** Sorrel Vane (`narrative/style/cards-factions.md`: harbourmaster and registrar; "short official sentences, then one dry addition"; the Compact's one true rule; "there is no rule four"), Held-Chord (`narrative/style/cards-reach.md`, for the Ninth's readouts only).
- **Checked in content and code:** the Freeport is the Compact's harbour in the Drift with Sorrel's office and Vess Nine's salvage board (`content/sectors.json`, `sorrel-books`, `vess-salvage-broker`); the Klykk pod is real in the new art (north-west, outside the ring, on a brass strut: `FREEPORT.pod` in `src/render/ports/freeport.ts`); the spar the harbour gives you is the one whose mouth is nearest (`assignBerth`, src/domain/docking.ts), and its tip lamp lights for you as you come in. The Ninth's numbers: the rock turns once in 61 s (`SANCTUM.periodMs`), its pitch is 432 Hz (the sanctum paper), and a Kestrel (40 wide) through the ward reads 46 (40 plus a six-metre margin, `NINTH_KIT`).

## Lines

### Berth names (content, shipped as candidate)

| Station | Berth | Name | Why |
| --- | --- | --- | --- |
| Freeport | twelve spars (S, M) | Spar 1, Spar 2, Spar 3, Spar 5 ... Spar 13 | numbered as painted; there is no Spar 4 (Sorrel: "there is no rule four, but people feel better with four"), only the empty bracket with a painted 4 |
| Freeport | the hold door on the port side (H) | Port Hold | the carrier's own name for it, painted PORT |
| Freeport | the hold door on the starboard side (H) | Starboard Hold | painted STBD |
| Freeport | the bow's towing yoke (C) | The Yoke | from the design paper |
| Freeport | the bollards past the stern (C) | Stern Bollards | from the design paper |
| The Ninth | through the ward gate (S, M) | Inner Landing | the collar's landing inside the bubble (paper: "the collar's inner landing") |
| The Ninth | the gate's outer clamp face, west (H) | Outer Face West | the paper calls the whole beam "the outer clamp face"; the tuners would add which side |
| The Ninth | the gate's outer clamp face, east (C) | Outer Face East | as above |

The paper asked for fourteen spars; a station holds at most sixteen berths (src/domain/docking.ts) and the heavies and capitals need four, so there are twelve working spars and the bracket, numbered to 13.

### Painted words (art, candidate)

| Station | Words | Where |
| --- | --- | --- |
| Freeport | FREEPORT | across the carrier's bow, in Compact white |
| Freeport | PORT, STBD | beside each hold door, in Union ochre (the carrier's own paint) |
| Freeport | 1, 2, 3, 5 ... 13 | at each spar's root, in the colours of the section it hangs from (mismatched on purpose) |
| Freeport | 4 | on the empty bracket, in Ragline rust |
| The Ninth | NINTH | on the tower's plinth, the rest of the carved name chiselled off (codex: the tuners kept "one word of the name") |
| The Ninth | APERTURE (the live width) M | on the west beam; the number is drawn live by the game, in whole metres |
| The Ninth | PERIOD 61 S, PITCH 432 HZ | on the east beam |

### Docking hail (draft, not in the game)

| Speaker | When | Line | Words |
| --- | --- | --- | --- |
| Sorrel Vane | docking anywhere at the Freeport | Harbour office. {berth} is free. Mind the Klykk pod; it is newer than the chart. | 13 + berth |

The paper's line was "Spar eleven is free"; the surgical revision takes the berth as a token, because the harbour gives you whichever spar is free and the holds and the Yoke take the same line ("The Yoke is free" reads as harbour talk). Alternatives considered: "Harbour office. Tie up where the lamp is lit." (tells the player what the lamp means, which the lamp already shows: T29); "Harbour office. Welcome to the Freeport. {berth} is free." (a greeting the register does not need, T18).

## Diagnosis

- **Jokes:** Sorrel's Klykk pod "newer than the chart" (the Freeport keeps growing; dry addition after the official sentences, her rhythm); Spar 4 on an empty bracket (a painted joke, and her rule-four line in the paper); NINTH left on the tower (the tuners' economy with the poet's name). All kept.
- Sorrel: short official sentences, then one dry addition: on card. No "not X, but Y" (T04), no triplet (T05), no em dash.
- Berth names and readouts carry no jokes, on purpose (T23): the Ninth's readouts are its point ("magic is measured").
- No soft-flag words. No em dashes anywhere in this pass (checked).

## Checklist

- Cards loaded: done (Sorrel Vane, Held-Chord; no new card).
- Scene packet and context checked against content and code: done (the spar choice, the pod, the readout numbers).
- Purpose and layer per line: done (above).
- Jokes listed: done; kept 3, added 0, cut 0.
- Diagnosis with codes: done.
- Surgical revision: Sorrel's paper line takes `{berth}` instead of "Spar eleven"; otherwise word for word.
- Release check: no `[[` references; `{berth}` is the only token; no em dashes. The hail is not in content, so no ids change.
- Fit in the real box: berth names on the station card in the capture (`docs/testing/evidence/m7-station-03/`), where it was run. The hail: not possible yet (not wired).
- Voice: not rendered (not in the game; needs owner sign-off and a voice budget).
- Owner review: pending.
