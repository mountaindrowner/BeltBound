# The Forge Graveyard (M8-WORDS, chapter 7, Red Meridian): planned

Where capitals go when their makers stop paying: four derelict capitals, an old Union range, the tungsten shelf claim.
Quiet. **Planned, not built** (sector by T2, plan §3.2; entries by T6). Words:
`narrative/passes/2026-12-23-campaign-ch7-8-words.md` ("Ambience", Forge Graveyard). Vess Nine is the voice here
(`dialogue.vess.graveyard`).

## What is planned

| Channel | Where the player meets it | Count |
|---|---|---|
| Radio captions | In flight: the old range machine calling target nine; the reactor bloom warning; the Unfinished Promise still drifting | 3 |
| Radio pace | `radioPace` quietShare 3 (three chances in four silent) | 1 |
| Signature sound | hull creak, a range target's ping, a hull tick; 30-90 s apart, level 0.4 | 1 new cue + 2 existing |

## Location worksheet (Living World Template §5)

```yaml
id: sector.red-meridian.forge-graveyard
name: The Forge Graveyard
status: PLANNED (sector by T2; candidate words and sound, owner review pending)
scope: sector
parent_location: Red Meridian (system.red-meridian)
identity_one_sentence: Where capitals go when their makers stop paying.
primary_function: the derelict route of 7.2; the tungsten shelf (third claim, 7.1)
why_here: an old Union range, out of the way
who_built_it: the Union range (not restated)
current_operators: nobody; salvors and Vess Nine
inhabitants_and_visitors: salvors, scavengers, Red Wake breakers (threat)
physical_conditions: a reactor bloom to the north-east; heavy tungsten
resource_flows: tungsten out; wrecks towed to the Charter Ring
magic_and_technology: nothing claimed
historical_layers: four named wrecks (Unfinished Promise, Final Word, Long Memory, Open Hand), the range hulk
visible_history: [T2's landmarks]
laws_and_customs: []
local_conflicts: [salvors against the bloom]
ordinary_day: [a range machine still calling targets nobody shoots]
local_food_entertainment_and_services: []
language_signage_and_media: [Old Union range, Salvage channel]
qualia:
  dominant_feeling: abandoned, patient
  contrast: none (no state variants)
  visual_signature: T2's background
  sound_signature: hull creak, a range ping
  motion_and_rhythm: three chances in four silent; long gaps
  implied_tactile_or_other_sensory_cues: []
  interface_feedback: the radio chip
walla:
  crowd_beds: []
  ambient_conversations: []
  barks: []
  announcements: []
  radio: [range, bloom, promise]
background_actions: []
environmental_clues: []
player_interactions: [hear the radio]
state_variants: []
spoiler_gate: all public; minChapter 7
unknowns: []
dependencies: [T2 sector, content/ambience.json, content/audio.json]
asset_and_implementation_notes: one synthesized cue (ambient.range-ping), with ambient.hull-creak and ambient.hull-tick; no PixelLab
acceptance_checks: [see below]
```

## Acceptance (to run when T6 wires it)

| Test | Planned result | How |
|---|---|---|
| Directions true | the bloom is north-east of the sector's centre | plan §3.2 (2600, -2200); T6 checks the built sector |

## Decisions taken (owner may overrule)

1. **The range machine repeats itself** (two identical lines): a machine nobody has switched off.

## Not verified

Everything: nothing is built.
