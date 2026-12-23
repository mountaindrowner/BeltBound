# Tail Field (M7-WORLD-07, phase D batch Pale)

Branch `m7-world-07`. Inside the Procession's tail: a river of ice pouring away from the comet's head, the richest
volatile ice in the Reach, and its own weather. Chapter 5's haul works here (Nim and Tave, the Great Haul's route).
A working place, not a port: kept mostly quiet, with a little haulers' radio and the Choir's buoys. Candidate until the
owner approves it. Additive only (schema 37). Words: `narrative/passes/2026-12-23-world-07-words.md`. Tests:
`tests/integration/world-07-life.test.ts`.

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Radio captions | In flight in the Tail Field ("Open channel"), two chances in three quiet (`radioPace` quietShare 2), cooldowns 30-50 minutes | 3: 1 during the haul (counting), 1 any time (the buoy), 1 once the Brief Optimism is charted |
| Signature sound | Open flight in the field: ice hissing off the tail, a Choir buoy's song; 25-70 s apart, level 0.42 | 2 synthesized cues |
| Port board, hails | None: no station | 0 |
| Inspectable history | None new: the field already has five (Brief Optimism, Tonnage, Second Helping, the route buoy, the lost buoy), and the radio points at two of them | 0 |

All entries chapter 5 on. The haul line is gated on Tail of the Giant done and A Thousand Tons not yet done.

## Location worksheet (Living World Template §5)

```yaml
id: sector.pale.tail-field
name: Tail Field
status: PROPOSED (candidate text and sound; owner review pending)
scope: sector (no station)
parent_location: Pale (system.pale)
identity_one_sentence: Open water full of falling ice, where everyone counts their own load and the buoys sing where the ice used to be.
primary_function: volatile ice and xenon mining; the Great Haul's working field; the route to the Deep Core
why_here: the comet's tail streams through it
who_built_it: nobody; the Choir's buoys are the only fixtures
current_operators: none; haulers and the Choir's route buoys
inhabitants_and_visitors: haulers (radio only); Nim and Tave (existing contact)
physical_conditions: ice walls falling from the north, a crosswind half a turn later (Auntie Ool's routes), an opalescent cloud
resource_flows: ice and xenon out to Procession Watch
magic_and_technology: Choir buoys sing the route; accurate an hour late
historical_layers: [haulers caught by past passages' weather (Tonnage, two processions ago), the ones who tried too much (Brief Optimism, Second Helping), today's haul]
visible_history: [the existing wrecks and buoys]
laws_and_customs: [count your own load and the one ahead of you; do not argue with a buoy]
local_conflicts: [none beyond the weather]
ordinary_day: [haulers in and out of the clear columns]
local_food_entertainment_and_services: []
language_signage_and_media: [open channel]
qualia:
  dominant_feeling: busy work inside something much bigger; cold
  contrast: the Watch's warm crowd against open water and two voices on a channel
  visual_signature: existing tail-field art; no new art
  sound_signature: ice hiss, a buoy's song; sparse (25-70 s), lower than the Approach
  motion_and_rhythm: the weather's (existing hazard bands); the radio mostly quiet
  implied_tactile_or_other_sensory_cues: ice on the hull, a full hopper
  interface_feedback: the same dashed radio chip as Dock Nine
walla:
  crowd_beds: [] # none (C7)
  ambient_conversations: []
  barks: []
  announcements: []
  radio: [counting, buoy, brief-optimism]
background_actions: []
environmental_clues: []
player_interactions: [hear the radio; read the existing wrecks]
state_variants: [the haul (counting), the Brief Optimism charted]
spoiler_gate: every entry public
unknowns: [voiced radio (text only)]
dependencies: [content/ambience.json (3 radio, 1 pool, radioPace), content/audio.json (2 cues)]
asset_and_implementation_notes: no new art, no PixelLab; two synthesized cues
acceptance_checks: [see below]
```

## Acceptance (as the pilots)

| Test | Result | How |
|---|---|---|
| Canon and progress preservation | PASS | Additive: 3 radio entries, 1 pool, a radio pace; nothing else changed. |
| Quiet place kept quiet | PASS | No board, no talk; radio two chances in three silent (tested: the pace and the gating). |
| No required cue in ambience | PASS | The safe columns and the crosswind stay Auntie Ool's and the map's; the radio says none of it. |
| Spoiler control | PASS | All public; spoiler test green. |

## Decisions taken (owner may overrule)

1. **No new landmark**: five wrecks and buoys already tell the field's story; a sixth would crowd the haul.

## Not verified

- By ear, on a phone, with players.
