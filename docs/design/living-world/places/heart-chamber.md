# The Heart Chamber (M8-WORDS, chapter 8, Terminus): planned

The room that tried to hold everything still. A round arena, the Heart's core at the centre, three stabiliser consoles,
arcs sweeping between them, and the Guardian at rest. **Silent by design**: no radio, no captions. **Planned, not
built** (sector by T3, plan §3.3). Its words are all in dialogue and on the boss: `narrative/passes/2026-12-23-campaign-ch7-8-words.md`
(Prism, the Guardian, the M8 transmission, the decision).

## What is planned

| Channel | Where the player meets it | Count |
|---|---|---|
| Radio captions | none | 0 |
| Radio pace | none (the loader refuses a pace for a sector with no radio lines) | 0 |
| Signature sound | the core's drone and the arcs' crackle; 20-60 s apart, level 0.4. If T1's arc band brings its own crackle, the pool keeps the drone only | 2 new cues (or 1) |
| Boss words | the Guardian's name, title, description, phase telegraphs and banners, pacify text | in the pass |

## Location worksheet (Living World Template §5)

```yaml
id: sector.terminus.heart-chamber
name: The Heart Chamber
status: PLANNED (sector by T3; candidate sound, owner review pending)
scope: sector
parent_location: Terminus (system.terminus)
identity_one_sentence: The room that tried to hold everything still.
primary_function: mission 8.2 (power, the Guardian, stabilise) and 8.3's decision
why_here: existing plan
who_built_it: Meridian (named only in the M8 transmission)
current_operators: nobody; Prism listens; Archivist-7's voice after heart.provenance
inhabitants_and_visitors: the Guardian
physical_conditions: arcs (band.terminus.heart-arcs), core heat at the centre, heavy exotic matter
resource_flows: exotic matter (slow without the exotic cutter)
magic_and_technology: described only by what the player does (power, calm, stabilise)
historical_layers: an older console beside the new (T3 landmark, "kept beside")
visible_history: [landmark.heart.core, landmark.heart.first-console]
laws_and_customs: []
local_conflicts: [the Guardian, agitated by the emitters]
ordinary_day: []
local_food_entertainment_and_services: []
language_signage_and_media: []
qualia:
  dominant_feeling: awe, then quiet
  contrast: in the seal ending the arcs stop (band quietWith, T1)
  visual_signature: T3's background and the core
  sound_signature: the core's drone, the arcs' crackle
  motion_and_rhythm: no radio at all
  implied_tactile_or_other_sensory_cues: []
  interface_feedback: none beyond the boss bar
walla:
  crowd_beds: []
  ambient_conversations: []
  barks: []
  announcements: []
  radio: []
background_actions: []
environmental_clues: [M8 is told here in four sources, by dialogue]
player_interactions: [the set piece]
state_variants: [ending.seal (arcs quiet)]
spoiler_gate: nothing ambient to gate
unknowns: [what the Guardian recognises (OPEN)]
dependencies: [T3 sector, T1 arc band, content/audio.json]
asset_and_implementation_notes: synthesized cues ambient.core-drone and, unless the band supplies one, ambient.arc-crackle; no PixelLab
acceptance_checks: [see below]
```

## Acceptance (to run when T6 wires it)

| Test | Planned result | How |
|---|---|---|
| Silence | no radio entry and no radio pace for this sector | content check |

## Decisions taken (owner may overrule)

1. **No radio at all**, as the plan's 0/0/0: the chamber's words are the Guardian's and the Archivist's.

## Not verified

Everything: nothing is built.
