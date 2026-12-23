# The Freeport (M7-WORLD-05, phase D batch 1)

Branch `m7-world-05`. The Freeport Compact's harbour in the Drift: a ring of borrowed hulls round an ore carrier that
never left. Anyone may dock, nobody asks where the cargo came from, and the brokers buy what the Armada gives up. The
second populated port after Dock Nine, and the first with the whole board, radio, sound and hails at once. Candidate
until the owner approves it. Additive only (schema 37). Words: `narrative/passes/2026-12-23-world-05-words.md`.
Evidence: `docs/testing/evidence/m7-world-05/` (port board and hail at 844x390 and 1280x720). Tests:
`tests/integration/world-05-life.test.ts`, `tests/integration/station-hails.test.ts`,
`tests/integration/freeport-port.test.ts`.

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Berth hails | Docking at any of the 16 berths (Spar 1 to 13 without 4, Port Hold, Starboard Hold, The Yoke, Stern Bollards): toast "Sorrel: Mind the Klykk pod." and the whole line in the log, once a visit, as the docking starts | 16 (one drafted line, the berth named) |
| Port board: notices | Docked, People tab, under the contacts: two a visit | 5 public + 1 state variant |
| Port board: overheard exchange | Same column, labelled OVERHEARD: one a visit (none on Ambient chatter Off) | 7 public + 4 state variants |
| Radio captions | In flight in the Freeport sector ("Freeport harbour", "Ring works", "Brokers' channel", "Open channel"), default pace | 4 public + 1 state variant |
| Signature sound | Open flight in the sector: impound chains, a mooring line under load, the ring works' welder, a spar lamp's relay; 12-36 s apart, level 0.5 | 4 synthesized cues |
| Inspectable history | None new: the sector already has four (impound row, the dead antenna field, Ninth Chance, the hoarding), and the board and radio point at them | 0 |

### The hail (existing drafted content, wired first)

From `narrative/passes/2026-12-10-station-batch-3-words.md` (M7-STATION-03), Sorrel Vane, "docking anywhere at the
Freeport": "Harbour office. {berth} is free. Mind the Klykk pod; it is newer than the chart." Wired exactly as Banda's
and Varga's (DECISIONS 2026-12-11): text on each berth's `hail` in `content/sectors.json`, "Sorrel: “…”", the berth's
own name in place of `{berth}`, short form for the toast, no voice. One surgical change: "Stern Bollards are free" (the
plural berth). The short form is "Sorrel: Mind the Klykk pod." (the joke; 27 of 34 characters).

State variants: Vess Nine at the Freeport (flag `freeport.broker`: the brokers' guess about her torpedoes); papers or no papers (flags `freeport.registered`, `vess.deal`: the stamp the whole harbour heard, or a
captain in the column for people who are not in the ledger); the Ninth Hour's handshake reaching the Freeport mast
(flag `credentials.debrief`, until the credentials are filed); the credentials filed (`mission.ch3.broken-armada`); a
Red Wake Jackal brought in as a prize (`mission.ch3.no-captain`). None names the player.

## Location worksheet (Living World Template §5)

```yaml
id: station.drift.freeport
name: The Freeport
status: PROPOSED (candidate text and sound; owner review pending)
scope: station and its sector (sector.drift.freeport)
parent_location: the Drift (system.drift)
identity_one_sentence: A harbour made of everybody's hulls, where nobody asks and somebody always counts.
primary_function: open harbour, brokers' market, salvage board (Vess Nine), registry (Sorrel Vane), the Drift's crossroads (Cinder, Armada, Shoal, Kepler, Pale lanes)
why_here: on the Drift's lanes, next to the Armada's salvage
who_built_it: the Freeport Compact, out of other peoples' hull sections round a Union ore carrier (src/render/ports/freeport.ts)
current_operators: the Compact (harbour office, brokers' desk), ring riggers; the Klykk pod (newer than the chart)
inhabitants_and_visitors: harbour clerks, brokers and runners, salvors, deckhands, ring riggers and crane hands, a Nimbri courier, a Klykk pod clerk, Red Wake crews off shift, haulers; Sorrel Vane, Vess Nine, Mara (existing contacts)
physical_conditions: pressurised ring, mismatched sections, one stretch still scaffolding; vacuum outside
resource_flows: Armada salvage, carbon and humstone in cheap; water, coolant and copper bought dear (sector note)
magic_and_technology: ordinary engineering; the mast that catches the handshake (existing dialogue)
historical_layers: [the ore carrier that never left, the ring welded from borrowed sections, the hoarding's nine-year-old prices, today's new section]
visible_history: [impound row, the dead antenna field, the hoarding (existing landmarks), the door signs in the newest section, Spar 4's empty bracket]
laws_and_customs: [anyone may dock; nobody asks where cargo comes from; the brokers' cut is shown before you sign; the lane stays open (the Compact's one rule)]
local_conflicts: [small: impound fees, Spar 4, Vess's "torpedoes", papers or no papers]
ordinary_day: [ships tying up first come first served, an auction at the hold door, the crane fitting a section]
local_food_entertainment_and_services: [the brokers' board, auctions, the lost-and-found at the brokers' desk]
language_signage_and_media: [harbour office and brokers' desk notices, ring riggers' notice, harbour, ring works and brokers' channels]
qualia:
  dominant_feeling: chaotic and friendly (station paper §4.3), dry
  contrast: everybody's colours on one ring; the strict harbour office against the no-questions custom
  visual_signature: the ring of mismatched sections, numbered spars, the empty bracket (existing art)
  sound_signature: chains, a line creak, a welder, a relay click; busy, unlike Dock Nine's latch and motor
  motion_and_rhythm: busy, irregular (12-36 s)
  implied_tactile_or_other_sensory_cues: an upside-down sign, one Klykk glove, chains on impound row
  interface_feedback: the same dashed ochre board and radio cards as Dock Nine
walla:
  crowd_beds: [] # none (CANON_LEDGER C7)
  ambient_conversations: [spar-four, not-written, door-signs, flat-beacons, impound-cousin, torpedoes, other-end, off-shift, new-column, stamp, mast]
  barks: []
  announcements: [16 berth hails, spar-four, impound, ring-works, glove, hoarding, kepler-filed]
  radio: [lamp, section, auction, hoarding, prize]
background_actions: [the station's existing traffic and crane (render, unchanged)]
environmental_clues: [] # M3 is at the Ninth Hour; the mast line only says something was caught
player_interactions: [dock and hear the hail, read the board, hear the radio]
state_variants: [registered or unpapered, the handshake caught, the lane filed, a prize Jackal]
spoiler_gate: every entry public; the mast line says nothing of what the burst was
unknowns: [voices for the hail (text only until signed off); Vess Nine's and Sorrel's own talk frames (phase C)]
dependencies: [content/ambience.json, content/sectors.json (16 hails), content/audio.json (four cues)]
asset_and_implementation_notes: no new art, no recordings, no PixelLab; four synthesized cues
acceptance_checks: [see below]
```

## Acceptance (as the pilots)

| Test | Result | How |
|---|---|---|
| Canon and progress preservation | PASS | Additive: 22 ambient entries, 16 hails on existing berths, 1 pool; no mission, price, brokerage or berth changed. |
| Existing content first | PASS | The drafted hail is wired word for word but for the plural berth. |
| Culture depth | PASS | A Klykk inside the no-questions custom ("Same ledger, read from the other end"), a Nimbri courier on flat beacons, a raider off shift; Vess's cover story kept as the brokers believe it. |
| Location identity | PASS (needs players) | Borrowed hulls, Spar 4, impound row, the hoarding; nothing of it fits Dock Nine. |
| No required cue in ambience | PASS | No price, fee or direction the player needs; the brokers' cut is already on the Market and in Sorrel's rules. |
| Spoiler control | PASS | All public; spoiler test green. |
| Fit in the real box | PASS | Board and hail captured at 844x390 and 1280x720; the hail in the log once, the berth named (Spar 11). |

## Decisions taken (owner may overrule)

1. **The hail is Sorrel's**, labelled "Sorrel:" like Banda and Varga, though the player meets her a moment later: she
   is the harbour office, and her own first line opens "Harbour office" too.
2. **No new landmark**: the Freeport's four are enough; the board and radio point at them (impound row, the hoarding).
3. **The mast line lasts only between the handshake and the filing**, then the notice that the lane is filed takes over.

## Not verified

- Voice: the hail is text, as Banda's and Varga's; no render.
- By ear, on a phone, with players.
