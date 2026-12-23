# Narrow Crossing and Crossing Customs (M7-WORLD-06)

Branch `m7-world-06`. Phase D (World Bible 2.0 §7.3), Kepler batch: the first place a captain meets Helix rules, an
ordered checkpoint that turns customs into comedy without making it stupid. Everything here is candidate text and
candidate sound until the owner approves it. Additive only: no mission, objective, reward, economy, route, encounter or
save change (schema 37). Same system as the pilots (`../AMBIENCE_FORMAT.md`), no code change.

Words, jokes and diagnosis: `narrative/passes/2026-12-23-world-06-words.md`. Evidence:
`docs/testing/evidence/m7-world-06/` (tool `tools/qa/m7-world-06-capture.ts`). Tests:
`tests/integration/kepler-life.test.ts`.

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Port board: notices | Docked at Crossing Customs, People tab, under Varga: two a visit | 3 public + 1 state variant |
| Port board: overheard exchange | Same column, OVERHEARD: one a visit (none on Ambient chatter Off) | 6 public + 2 state variants |
| Radio captions | In flight in Narrow Crossing; paced quieter than a hub (two thirds of chances silent, `radioPace` 2) | 4 public + 1 state variant |
| Signature sound | Open flight in Narrow Crossing: a two-note queue tone, the lane's scan sweep, a toll pylon's chirp; 18-50 s apart, level 0.45 | 3 synthesized cues (new) |
| Berth hails | Already wired before this ticket (M7-STATION-01 drafts, Varga's lane hails); unchanged | 0 new |
| Inspectable history | None added: the sector already charts seven landmarks (the toll pylon still billing a convoy of nine, the impounded runner, the scales) | 0 new |

State variants:
- `crown.by-ceasefire` (Varga signs the ceasefire, her own `closed` node opens on the same flag): the board posts the
  amendment, and a clerk says the inspector signed against her own directive. Not on the fight or hold routes.
- `supply.contract` until `supply.delivered`: the Union paying for a convoy again; someone has to find the convoy stamp.
- `crown.secure` (every route of 4.3): Helix Security notes the Wake pickets are off the Crown corridor because "their
  captain called them in": Kade's costly agreement, heard from his opponents' side.

Quiet: Customs has the longest radio silences of the three Kepler sectors; the sound pool is the sparest after Ore Crown.

## Location worksheet (Living World Template §5)

```yaml
id: station.kepler.crossing-customs
name: Crossing Customs (Narrow Crossing)
status: PROPOSED (candidate text and sound; owner review pending)
scope: the station and its sector (sector.kepler.narrow-crossing); radio in the sector
parent_location: Kepler system (system.kepler)
identity_one_sentence: Helix's lane-shaped checkpoint at the mouth of Kepler, where everything is declared, scanned and logged, and the forms have forms.
primary_function: customs and inspection (the lane you fly through), corvette patrols, Varga's checkpoint
why_here: the narrows between Cinder's licensed lane and Kepler's market; the old toll pylons mark the same choke point
who_built_it: the Helix Consortium, on a corridor first tolled by Meridian pylons (still billing)
current_operators: Helix Customs (inspection lane, desk), Helix Security (corvettes, sensor watch)
inhabitants_and_visitors: customs clerks and officers, inspectors and a trainee, lane control, sensor watch, hauler crews, travellers with heirlooms; Inspector Varga as a contact
physical_conditions: a lane of scanner slits and a ward curtain; patrol corvettes; rock against the north wall
resource_flows: everything into Kepler passes the desk; convoys for the Crown after the supply contract
magic_and_technology: heirloom sigils declared on their own addendum (form P, page two); scans read transponders and logs; nothing mysterious about the ward curtain
historical_layers: [the Meridian toll pylons, Helix's directives on top of them, this year's form (the old form on a bigger screen)]
visible_history: [the toll pylon still billing a convoy of nine (landmark and radio), the old form still accepted, the convoy stamp at the back of a drawer]
laws_and_customs: [declare before the desk; household enchantment on the personal form; everything logged, pleasant or not; closures posted in advance after the hearing]
local_conflicts: [small: a declaration changed at the desk, an aunt's not-a-pet, a coffee machine that fails its own inspection]
ordinary_day: [shift change at the last ship, holds at the lane mouth, a rock logged as a contact]
local_food_entertainment_and_services: [the staff coffee machine, under review]
language_signage_and_media: [Crossing Customs and Helix Customs notices; Helix Security, Customs traffic and an open channel on the radio]
qualia:
  dominant_feeling: ordered, measured, faintly absurd
  contrast: polite precision against travellers' improvisation
  visual_signature: the lane, scanner slits, the scan bar's length read-out, the ward curtain (existing port)
  sound_signature: a queue tone, a scan sweep, a pylon chirp; long silences between
  motion_and_rhythm: holding, advancing one at a time
  implied_tactile_or_other_sensory_cues: forms on screens, ink in the right box, a warm teapot heirloom
  interface_feedback: the same dashed ochre board and radio cards as the pilots
walla:
  crowd_beds: [] # vacuum (CANON_LEDGER C7)
  ambient_conversations: [heirloom, new-form, declaration, shift-end, aunt, unusual, signed, convoy-stamp]
  barks: []
  announcements: [desk, sigil-forms, coffee, amendment]
  radio: [corvette, lane, pylon, north-wall, pickets-gone]
background_actions: [ships through the lane, corvettes, the scan bar (existing port animation)]
environmental_clues: [none required; the pylon's bill is texture for M4's "salvage" and "licensed" plans, never a clue]
player_interactions: [read the board, hear the radio, fly the lane]
state_variants: [ceasefire amendment, convoy stamp during the supply contract, pickets gone after the Crownbreaker]
spoiler_gate: every entry public, chapter 4 and on (minChapter 4)
unknowns: [Customs CU-01..04 scene pairs that need a named officer; Varga's ambient presence beyond her own scenes]
dependencies: [content/ambience.json, content/audio.json (three ambient cues)]
asset_and_implementation_notes: no new art, no recordings, no PixelLab; text only
acceptance_checks: [kepler-life tests: board shows only Customs lines over many visits and states, variants gated, radio only in Narrow Crossing, quieter than Helix Gate, pool cues unique]
```

## Decisions taken (owner may overrule)

- Heirloom sigils are filed as household enchantment on the personal form: Customs treats the old craft as paperwork,
  in keeping with the homeworld's "magic is engineering now" disdain; no rule about sigils is implied.
- No new landmark: the sector already charts seven, and the toll pylon carries the place's history.
- The quiet radio pace (2) is the Customs qualia: ordered and measured, less talk than a hub.

## Not verified

No human play or listening; no phone. The sound cues are synthesized in the browser and rendered for evidence only.
