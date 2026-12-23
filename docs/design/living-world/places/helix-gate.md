# Helix Gate (M7-WORLD-06)

Branch `m7-world-06`. Phase D (World Bible 2.0 §7.3), Kepler batch: Helix's polished exchange beside the Gate of
Record, where everything has a price and the price is listed. Candidate text and sound until the owner approves it.
Additive only: no mission, objective, reward, economy, route, encounter or save change (schema 37).

Words: `narrative/passes/2026-12-23-world-06-words.md` (new lines) and
`narrative/passes/2026-12-10-station-batch-4-words.md` (the board hails, drafted in M7-STATION-04 and wired here).
Evidence: `docs/testing/evidence/m7-world-06/`. Tests: `tests/integration/kepler-life.test.ts`.

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Berth board hails | Docking at any of the twelve berths: a toast and a message-log line, once a visit (the existing hail system) | 12 (drafted words, wired as text) |
| Port board: notices | Docked at Helix Gate, People tab, under Rook: two a visit | 4 public |
| Port board: overheard exchange | Same column, OVERHEARD: one a visit | 4 public + 1 state variant |
| Radio captions | In flight in the Helix Gate sector; default pace | 4 public + 1 state variant |
| Signature sound | Open flight at Helix Gate: an exchange chime, a mirror array slewing, the yard's welding arcs, a slot door; 10-28 s apart, level 0.5 (the busiest of the three) | 4 synthesized cues (new) |
| Inspectable history | None added: the Gate of Record, two arrays, the returned goods and the repossessed courier are already charted | 0 new |

### Board hails (existing drafted content first)

The batch 4 draft is kept word for word; only the "Berth board: " label is added, so the log names the speaker the way
the other hails do (a printed board, no voice; CANON_LEDGER C8, like every berth hail).

| Berths | Text | Toast |
|---|---|---|
| Slot S1 to S6 | Berth board: Slot S{n}. Docking is free. Everything past the door has a price. | Board: past the door, a price |
| Bay N1 to N4 | Berth board: Bay N{n}. Docking is free. Everything past the clamp has a price. | Board: past the clamp, a price |
| Slip A | Berth board: Slip A. Docking is free. Welding resumes when you leave. | Board: welding resumes on leaving |
| Slip B | Berth board: Slip B. Docking is free. The capital beside you is not. | Board: the capital is not free |

State variants:
- After the Broken Armada (gate on `mission.ch3.broken-armada`, always true by chapter 4): records clerks note the Gate
  of Record wrote a line in its log, "dark, and writing", and Acquisitions wants a copy. Texture that sets up M4's Helix
  request without saying it.
- `crown.secure`: the Leviathan in Slip A draws questions since the Crown (does it ram; the warranty says no), and
  scheduled traffic to the Ore Crown gate resumes.

## Location worksheet (Living World Template §5)

```yaml
id: station.kepler.helix-gate
name: Helix Gate
status: PROPOSED (candidate text and sound; owner review pending)
scope: the station and its sector (sector.kepler.helix-gate); radio in the sector
parent_location: Kepler system (system.kepler)
identity_one_sentence: The Consortium's symmetric exchange, where docking is free and everything past the door is listed, financed or for sale.
primary_function: exchange, standards office, finance (terms), shipyard (the Leviathan in Slip A), restricted list for permit holders
why_here: beside the Gate of Record, the Meridian transit ring, dark forty years; Ledger (the beige planet) below
who_built_it: the Helix Consortium; exactly symmetric by design
current_operators: Helix Standards, the finance office, the Gate concierge, Gate traffic, the Helix yard
inhabitants_and_visitors: inspectors, brokers and trainees, records clerks, sales clerks, a yard foreman, welding and array crews, Union haulers, couriers; Rook as a contact
physical_conditions: twelve berths on two piers and two slips; mirror arrays (one retired, facing where it likes); welding arcs in Slip A
resource_flows: standardised plate and parts out; repossessions in (the courier with its terms on its hull); capital hulls for sale
magic_and_technology: standards to the micron; nothing in the ring is explained here
historical_layers: [the Gate of Record (Meridian, dark forty years, writing again since the Ninth Hour), Helix's arrays (Array Nine retired), today's exchange]
visible_history: [the returned goods and repossessed courier (landmarks), the ring from the north windows, the retired array]
laws_and_customs: [the price is listed; a discount is listed separately, at a price; inspection by hand is a purchase; the ring is not for sale, enquiries welcome]
local_conflicts: [a micron-thin plate, a short restricted list, a customer who wants a discount]
ordinary_day: [doors opening in the listed time, arcs on in Slip A, a first-time hauler asking about the planet]
local_food_entertainment_and_services: [the north windows, the exchange floor for visitors]
language_signage_and_media: [berth board; Standards, finance and concierge notices; Gate traffic, the yard and an open channel on the radio]
qualia:
  dominant_feeling: polished, precise, transactional
  contrast: a forty-year-dark Meridian ring beside a spotless exchange
  visual_signature: the symmetric port, slot doors, the Leviathan under arcs (existing port)
  sound_signature: chime, servo, weld crackle, door slide; busy but never unbroken
  motion_and_rhythm: scheduled, listed, on time
  implied_tactile_or_other_sensory_cues: plates you may inspect with your eyes only; paint that is Helix's until paid
  interface_feedback: berth hail toasts; the dashed ochre board and radio cards
walla:
  crowd_beds: []
  ambient_conversations: [micron, restricted, discount, ring-log, leviathan]
  barks: []
  announcements: [standards, terms, north-windows, floor, berth board x12]
  radio: [ledger, slip-arcs, array-nine, door, crown-traffic]
background_actions: [welding arcs on the Leviathan (src/render/ports/helix-gate.ts), slot doors and collars (existing)]
environmental_clues: [the ring-log talk and the north-windows notice prepare M4 (Helix's interest in the Ninth Hour); neither carries it]
player_interactions: [dock at any berth (hail), read the board, hear the radio]
state_variants: [ring log after the Armada; Leviathan questions and Crown traffic after crown.secure]
spoiler_gate: every entry public, minChapter 4
unknowns: [the paper's turning mirror arrays and tracking turrets (art); a named Helix voice beyond Rook]
dependencies: [content/sectors.json (12 hails), content/ambience.json, content/audio.json (four ambient cues)]
asset_and_implementation_notes: no new art, no PixelLab; hails text only
acceptance_checks: [kepler-life tests: every berth hails once a visit with its own code; board and radio only Helix Gate's lines; variants gated]
```

## Decisions taken (owner may overrule)

- The board hails are wired as text now (the draft said "wire once signed off; a printed board needs no voice"): the
  task put existing drafted content first, and a printed board is never voiced. The owner can still strike any line.
- No new landmark: the sector already charts five, including the Gate of Record.

## Not verified

No human play or listening; no phone.
