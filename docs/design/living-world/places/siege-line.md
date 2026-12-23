# The Siege Line (M8-WORDS, chapter 7, Red Meridian): planned

Two fleets an arm's length apart round an old Meridian relay, both waiting for the other to blink. Radio only: the
Charter Ring (its own card) is the sector's station. **Planned, not built** (sector by T2, plan §3.2; entries by T6).
Words: `narrative/passes/2026-12-23-campaign-ch7-8-words.md` ("Ambience", Siege Line).

## What is planned

| Channel | Where the player meets it | Count |
|---|---|---|
| Radio captions | In flight: the two lines measuring distance; the Wake told the relay is not a prize; Lantern Row dark; salvors (fight), the array dark (sabotage), both fleets claiming victory (truce) | 6 |
| Radio pace | `radioPace` quietShare 2 (two chances in three silent): tense, not empty | 1 |
| Signature sound | far guns, a relay pulse, plus the Ring's berth bell and gavel tap; 12-36 s apart, level 0.5 | 4 new cues |

## Location worksheet (Living World Template §5)

```yaml
id: sector.red-meridian.siege-line
name: The Siege Line
status: PLANNED (sector by T2; candidate words and sound, owner review pending)
scope: sector
parent_location: Red Meridian (system.red-meridian)
identity_one_sentence: Two fleets an arm's length apart, both waiting for the other to blink.
primary_function: mission 7.3 (relay, Lantern Row, the standoff); the lane to Terminus
why_here: the line relay holds the last lane shut
who_built_it: the relay is Meridian; the lines say no more
current_operators: Union and Helix pickets, Red Wake crews; the Charter Ring
inhabitants_and_visitors: pickets, salvors, Lantern Row residents until 7.3
physical_conditions: red sun, a flare shoal to the north-west, slag and ice clusters
resource_flows: tungsten, salvage after the standoff
magic_and_technology: nothing claimed in ambience
historical_layers: an old Union claim post from the first rush (T2 landmark)
visible_history: [T2's landmarks only]
laws_and_customs: [hold your distance]
local_conflicts: [the two lines, the Wake round the relay]
ordinary_day: [measuring distance]
local_food_entertainment_and_services: []
language_signage_and_media: [Siege Line traffic, Red Wake channel, Lantern Row, Salvage channel, Charter Ring]
qualia:
  dominant_feeling: held breath
  contrast: after the standoff, salvage chatter or a truce's two victory claims
  visual_signature: T2's background
  sound_signature: far guns, a relay pulse, a berth bell, a gavel tap
  motion_and_rhythm: radio two chances in three silent
  implied_tactile_or_other_sensory_cues: []
  interface_feedback: the radio chip
walla:
  crowd_beds: []
  ambient_conversations: []
  barks: []
  announcements: []
  radio: [distances, not-a-prize, row-dark, salvors, array-dark, both-won]
background_actions: []
environmental_clues: []
player_interactions: [hear the radio]
state_variants: [siege.begun, relay.read (the Wake line stops), siege.civilians-safe, siege.by-fight, siege.by-sabotage, siege.by-truce, unlock.terminus (the lines stop)]
spoiler_gate: all public; minChapter 7 on every entry
unknowns: []
dependencies: [T2 sector, content/ambience.json, content/audio.json]
asset_and_implementation_notes: four synthesized cues (ambient.far-guns, ambient.relay-pulse, ambient.berth-bell, ambient.gavel-tap); no PixelLab
acceptance_checks: [see below]
```

## Acceptance (to run when T6 wires it)

| Test | Planned result | How |
|---|---|---|
| Tension without noise | two chances in three silent; at most 3 lines eligible at once | radio pace and gates |
| State fit | exactly one standoff line, matching the route taken | `siege.by-*` gates |

## Decisions taken (owner may overrule)

1. **The plan's union and Helix picket lines became one caption** ("Siege Line traffic"), to keep 6 lines and still
   leave room for one line per standoff route.

## Not verified

Everything: nothing is built.
