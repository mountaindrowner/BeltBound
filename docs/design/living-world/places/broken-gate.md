# The Broken Gate (M8-WORDS, chapter 8, Terminus): planned

A dead Meridian ring with three masts, its heading still held. Gatewatch (its own card) is the sector's station; this
card is the ring's own telemetry. **Planned, not built** (sector by T3, plan §3.3; entries by T6). Words:
`narrative/passes/2026-12-23-campaign-ch7-8-words.md` ("Ambience", Broken Gate).

## What is planned

| Channel | Where the player meets it | Count |
|---|---|---|
| Radio captions | In flight: ring telemetry dark (no power, three masts, heading held); lit after 8.1 (power steady, lane open) | 2 |
| Radio pace and sound | shared with Gatewatch (one sector): quietShare 3; held tone, lantern tick, static | see Gatewatch |

## Location worksheet (Living World Template §5)

```yaml
id: sector.terminus.broken-gate
name: The Broken Gate
status: PLANNED (sector by T3; candidate words, owner review pending)
scope: sector
parent_location: Terminus (system.terminus)
identity_one_sentence: A dead ring with its lights still pointing the way they always pointed.
primary_function: mission 8.1 (survey the masts, power the ring, open the gate to the Heart Chamber)
why_here: the last gate
who_built_it: Meridian (not restated)
current_operators: nobody; the Choir camps beside it
inhabitants_and_visitors: the Choir, rare Meridian sentries
physical_conditions: an arc-scorched debris field; three masts; the ring at the east
resource_flows: silicate, quartz, relic fragments, a little exotic matter
magic_and_technology: nothing claimed
historical_layers: the ring, the masts, the first camp
visible_history: [T3's landmarks]
laws_and_customs: []
local_conflicts: []
ordinary_day: [telemetry with nobody to read it]
local_food_entertainment_and_services: []
language_signage_and_media: [Ring telemetry]
qualia:
  dominant_feeling: stillness
  contrast: dark ring, then lit ring
  visual_signature: T3's background
  sound_signature: static like wind
  motion_and_rhythm: three chances in four silent
  implied_tactile_or_other_sensory_cues: []
  interface_feedback: the radio chip
walla:
  crowd_beds: []
  ambient_conversations: []
  barks: []
  announcements: []
  radio: [dark, lit]
background_actions: []
environmental_clues: []
player_interactions: [hear the radio]
state_variants: [unlock.heart-chamber]
spoiler_gate: all public; minChapter 8
unknowns: []
dependencies: [T3 sector, content/ambience.json]
asset_and_implementation_notes: no new cue beyond Gatewatch's pool
acceptance_checks: [see below]
```

## Acceptance (to run when T6 wires it)

| Test | Planned result | How |
|---|---|---|
| State fit | the dark line stops when the ring is lit | `not unlock.heart-chamber` |

## Decisions taken (owner may overrule)

1. **"Heading held", not "pointing home"**: the plan's identity line said the ring's lights point "home"; in a radio
   line before reveal point M8 that word leans on the ancestry reveal, so the telemetry says only that its heading is
   held.

## Not verified

Everything: nothing is built.
