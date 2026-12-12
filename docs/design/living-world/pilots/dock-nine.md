# Pilot 1: Dock Nine (M7-WORLD-02)

Branch `m7-world-core`. The first of the three environmental pilots (World Bible 2.0 §7.3 phase B): a warm, populated
home port that feels lived in before the player arrived, with the first chapter's quiet anomaly at the home claim.
Everything here is candidate text and candidate sound until the owner approves it. Additive only: no gameplay, economy,
mission, reward or save change (schema 35).

Format: `../AMBIENCE_FORMAT.md`. Words, jokes and diagnosis: `narrative/passes/2026-12-12-dock-nine-living-words.md`.
Evidence: `docs/testing/evidence/m7-world-dock-nine/` (tool `tools/qa/m7-world-02-capture.ts`).

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Port board: notices | Docked at Dock Nine, People tab, under the contacts: two a visit | 4 public + 1 state variant (Cinder Lane open) |
| Port board: overheard exchange | Same card column, labelled OVERHEARD: one a visit (none on Ambient chatter Off) | 7 public + 3 state variants |
| Radio captions | In flight in the Dock Nine sector: a chip with its source label, 45-120 s apart, about half the opportunities quiet | 4 public + 1 state variant |
| Berth hails | Docking at Bay One, Bay Two, The Long Arm, Breakwater Pier: toast and log, once a visit | 4 |
| Inspectable history | `landmark.dock-nine.first-cradle` "Old cargo cradle", north of the station (200, -1000): charted by the passive scanner, read on its target card and the map | 1 |
| Wreck stories | Every charted salvage or tow wreck (all sectors) keeps its description on the info panel under the salvage, and on the map after it is stripped | existing text, newly shown |
| Signature sound | Open flight in the Dock Nine sector: a latch, a cargo motor, a vent sigh, one at a time 14-40 s apart, Ambience volume | 3 synthesized cues |
| Clue M1 | The home claim (`site.anchor.first-claim`): PIP, once, 3.2 s after "Claim registered", voiced, in the message log | 1 line |
| Setting | Settings > Ambient chatter: Off / Fewer / Normal (`beltborn.settings.chatter`, default Normal) | 1 row |

State variants: the Hollow-17 filing went through (after `mission.ch1.hollow-17`, chapters 1-2); whose drone keeps
selling (after `mission.ch2.more-hands`, chapter 2+, overheard and radio); a claim made its own hull (after
`mission.ch5.rock-to-ship`); Cinder Lane open (flag `unlock.cinder`).

Quiet: radio leaves about half its opportunities silent, "Fewer" thins talk and radio further, the place sound has long
gaps and stops near any fight, and the board's talk is one exchange a visit.

## Location worksheet (Living World Template §5)

```yaml
id: station.anchor.dock-nine
name: Dock Nine
status: PROPOSED (candidate text and sound; owner review pending)
scope: station and its sector (sector.anchor.dock-nine)
parent_location: Anchor system (system.anchor)
identity_one_sentence: The Union's last working market in Anchor, where everything still fits something.
primary_function: market, repairs, claims office, first berth; the player's home port
why_here: on the Anchor approach between the Shale Gate and the Hollow gate; the claims office for the rim's new filings
who_built_it: the Belt Union (Union Works gantries in the backdrop art); older fittings kept from before
current_operators: Belt Union (claims office, harbour office, traffic); the Klykk Mutual keeps a desk and an assembly berth
inhabitants_and_visitors: dock workers, crane hands, repair techs, traffic clerks, hauler crews, Klykk clerks and traders; Brrk-of-Seven and Mara Venn as contacts
physical_conditions: pressurised port, ochre gantries and crates, the ring giant through the viewport; vacuum outside
resource_flows: ore in, plates and fuel cells out; the player's drone loads on the market board from chapter 2
magic_and_technology: ordinary engineering; humstone tuning is measured, not mystical (the clue lives at the claim, not here)
historical_layers: [the first cradle before the dock, refits under three adapters, the Union Works dock of today]
visible_history: [Old cargo cradle (three adapters of three refits; still used), The Long Arm "older than the dock", charts dated before the rim reopened kept for reference]
laws_and_customs: [keep the service lane clear, hold short for the tug, Klykk favours and ledgers (open ledger at lunch, favour tokens)]
local_conflicts: [small: the kettle queue, whose drone is selling, a settled Klykk account by choice]
ordinary_day: [late shifts, shift swaps, a tug between the heavy bay and the capital pier, shuttles off the gates]
local_food_entertainment_and_services: [the kettle by the other counter, sandwiches in shift swaps, lunch]
language_signage_and_media: [port board notices, harbour office, claims office, Mutual desk, Dock Nine traffic on the radio]
qualia:
  dominant_feeling: warm, busy, intelligible
  contrast: amber and ochre against black space; talk docked, machinery heard through the hull in flight
  visual_signature: ochre gantries, crates, the ring giant (existing art); render-only traffic (shuttles, drones, tug)
  sound_signature: latch, cargo motor, vent sigh, sparse; the berth hail as you dock
  motion_and_rhythm: steady traffic, never urgent
  implied_tactile_or_other_sensory_cues: worn fittings, a pallet left on the apron, lamps that half work
  interface_feedback: dashed ochre cards for the board and radio (never PIP's teal)
walla:
  crowd_beds: [] # none: no airborne crowd in vacuum (CANON_LEDGER C7)
  ambient_conversations: [late-shift, still-fits, kettle, buoy-counts, ledger-open, off-shift, settled, filing-went-through, drone-sales, made-a-hull]
  barks: []
  announcements: [service-lane, shift-swap, lost-token, old-charts, cinder-lane, four berth hails]
  radio: [hold-short, cleared-bay-one, nothing-wrong, buoy, drone-inbound]
background_actions: [shuttles bay to gate, work drones tank farm to container yard, the tug Long Arm to Breakwater Pier (src/render/station-traffic.ts, existing)]
environmental_clues: [M1 at the home claim north-east of the dock (PIP calls it calibration)]
player_interactions: [read the board, dock at a berth, chart and read the old cradle, set Ambient chatter]
state_variants: [ch1-2 filing went through, ch2+ drone sales (talk and radio), after ch5 made a hull, Cinder Lane open]
spoiler_gate: every Dock Nine entry is public; the spoiler test scans all text
unknowns: [the faded sign of DN-06 (no art for it), named-character lines DN-07 to DN-09 (need voice), mouth frames]
dependencies: [content/ambience.json, content/sectors.json (hails, cradle), content/audio.json (ambient cues)]
asset_and_implementation_notes: no new art, no recordings, no PixelLab; three synthesized cues; one PIP clip rendered offline
acceptance_checks: [see below]
```

## Acceptance: World Bible 2.0 §7.4

| Test | Result | Evidence |
|---|---|---|
| Canon preservation | PASS | Additive only: new content file, four hails on existing berths, one new landmark; no id removed or renamed. |
| Progress preservation | PASS | No loss, reset or confiscation; the clue changes no mission, reward or flag. |
| Plot causality | PASS | M1 sits on the player's own act (the claim beacon) and is not buried in chatter: PIP says it, the log keeps it. |
| Historical credibility | PASS (pilot scope) | History is shown in objects and habits (cradle, adapters, old charts, the Long Arm), not dated; no amnesia asserted. |
| Spoiler control | PASS | `tests/unit/spoiler-gates.test.ts`: no author-only term in any text before its chapter; the clue names no history. |
| Culture depth | PASS (Klykk) | Klykk dock hand, clerk and trader: help as the start of a relationship vs an account settled by choice (variation pair). |
| Location identity | PASS (needs players) | Dock Nine has its own board, traffic, hails and sound; other sectors stay quiet. Players naming it by sound is untested. |
| Walla realism | PASS | No crowd bed in vacuum; talk is text in the dock; radio is captioned; one item at a time; most lines not about the player. |
| Qualia and game feel | PASS | No critical information in ambience; the place sound is decoration only; the clue is text plus voice. |
| Pixel and mobile feasibility | PASS | Existing art and systems; phone and PC captures; no walkable scene. Browser emulation only, not a device. |
| Accessibility | PASS | Captions 5-9 s, respect Text size (largest-text capture), Ambient chatter Off/Fewer, Reduce motion respected by the chip; nothing audio-only. |
| Ending consistency | N/A | Endings untouched. |
| Asset provenance | PASS | Synthesized cues (no samples); PIP clip from the existing offline Kokoro pipeline, provenance in `audio/provenance/voice.m5-voice-03.md`. |
| Implementation integrity | PASS | Captions cancelled on a sector change and when the player gets busy; no save change; old saves load (no schema bump). |

## Acceptance: Worldbuilding Pass 1.1 §14 pass/fail gates

| Gate | Result | How it is held |
|---|---|---|
| No asset or progression loss | PASS | Additive; save schema 35 unchanged. |
| No broken missions | PASS | No mission data touched; full test suite green except two known timeouts (below). |
| No mandatory new systems | PASS | Everything ambient is optional; Off hides talk and radio and blocks nothing. |
| No wrong speaker, context or spoiler in chapter-state tests | PASS | Roles only (loader refuses named speakers); gates checked per chapter in `tests/unit/ambience.test.ts`; spoiler scan over all text. |
| No required cue only through audio | PASS | The place sound carries no information. |
| No overlapping intelligible ambient conversations | PASS | One exchange per pick; one radio caption at a time; never with PIP's bark or a toast. |
| No stale chatter after transition | PASS | Sector change cancels the caption and the schedule (`stepRadio`, tested); the board is per dock visit. |
| No repeated exact line within its cooldown | PASS | Cooldown and the recent ring, tested over 400 picks and an hour of radio. |
| No unlicensed asset | PASS | Synthesized cues; offline voice with recorded provenance. |
| No recurring speech that interrupts routine play | PASS | Radio waits while anything else has the player's attention; captions are text, not speech. |

Subjective target (inhabited, distinct, non-exhausting): not claimed; needs players (World Bible 7.3 phase E).

## Decisions taken (owner may overrule)

1. **The board lives on the People tab**, under the contacts, as cards rather than a new tab: no new navigation, and the
   Market's controls are never covered.
2. **Notices always show; Ambient chatter controls talk and radio only.** A notice is the port's sign, not chatter.
3. **Radio and overheard talk are not written to the saved log** (they repeat by design; the log is the player's history).
   Berth hails stay logged, as before.
4. **Ambient memory is session-only** (what was heard and when); nothing saved, no schema change.
5. **Radio may repeat a line in a long stay** (cooldowns 10-30 minutes, recent ring) rather than going silent for good.
6. **Clue M1 rides on the existing `Claimed` event at the home claim**: once a save by construction, no flag needed.
   Saves already past the claim never see it (no retroactive line).
7. **Hails use an unnamed "Dock Nine traffic" voice**, not Mara (she reads the traffic board; she is not traffic control).

## Open questions for the owner

1. Should old saves that already made the home claim get the M1 line once on their next load? Suggested: no (it belongs
   to the moment of the beacon; chapter 2's M2 can carry the thread for them).
2. Are the berth hails and port board text-only for good, or voiced later with the ambient roles? Suggested: text-only
   (CANON_LEDGER C8), voices only for named characters.

## Not verified

- On a real phone (browser emulation at 844x390 only), with players (location identity, repetition over a 30-minute
  session), or by ear (nobody has listened to the three cues or the PIP clip).
- The game's clock in the capture is real time; the radio wait was skipped through the `?e2e=1` probe.
