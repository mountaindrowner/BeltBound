# The Archive (M8-WORDS, chapter 8, Terminus): planned

A long Meridian stack of shelved vaults round a lit lens where Archivist-7 answers. Shelves without words; index plates
with numbers only. **Planned, not built** (sector by T3, plan §3.3; the one ambient line by T6). The Archivist's lines
and voice card are in `narrative/passes/2026-12-23-campaign-ch7-8-words.md` and `narrative/style/character-voices.md`
(card **to the owner**).

## What is planned

| Channel | Where the player meets it | Count |
|---|---|---|
| Radio captions | In flight: the lens's standing call ("Archive index open. Readers welcome.") | 1 |
| Radio pace | quietShare 4 (four chances in five silent) | 1 |
| Signature sound | a page-turn tick and a deep hum; 50-150 s apart, level 0.33 | 1 new cue + `ambient.deep-hum` |
| Inspectable history | the reading room's index plates, numbers and no words (T3 landmark) | 0 new from this ticket |

## Location worksheet (Living World Template §5)

```yaml
id: sector.terminus.archive
name: The Archive
status: PLANNED (sector by T3; candidate words and sound, owner review pending)
scope: sector
parent_location: Terminus (system.terminus)
identity_one_sentence: Shelves without words, and a lens that answers.
primary_function: 8.1's archive stage (Archivist-7 authenticates the settlement register); the two caches
why_here: existing plan
who_built_it: Meridian (not restated)
current_operators: Archivist-7
inhabitants_and_visitors: readers (the player, Dr. Quill, the Choir asking about names)
physical_conditions: a long stack, a lens, two caches east and west; no threat
resource_flows: relic cores and phase matrices from the caches
magic_and_technology: nothing claimed
historical_layers: the register (index plate four), the Heart's records after 8.2
visible_history: [landmark.archive.reading-room, landmark.archive.stacks]
laws_and_customs: [state your request at the lens]
local_conflicts: []
ordinary_day: [waiting for a reader]
local_food_entertainment_and_services: []
language_signage_and_media: [Archive]
qualia:
  dominant_feeling: hushed, orderly
  contrast: none
  visual_signature: T3's background and the lens
  sound_signature: a page-turn tick, a low hum
  motion_and_rhythm: four chances in five silent
  implied_tactile_or_other_sensory_cues: []
  interface_feedback: the radio chip
walla:
  crowd_beds: []
  ambient_conversations: []
  barks: []
  announcements: []
  radio: [index]
background_actions: []
environmental_clues: [the seeding is told at the lens (dialogue), not in ambience]
player_interactions: [hear the radio, ask the Archivist]
state_variants: []
spoiler_gate: public; minChapter 8; the seeding words appear only in ARCHIVE_CLUE after archive.authenticated
unknowns: [what Archivist-7 is (kept open; species ship-ai only for the contact, decision D19)]
dependencies: [T3 sector, content/ambience.json, content/audio.json]
asset_and_implementation_notes: one synthesized cue (ambient.page-tick); no PixelLab
acceptance_checks: [see below]
```

## Acceptance (to run when T6 wires it)

| Test | Planned result | How |
|---|---|---|
| Spoiler control | no term at minChapter 8 | spoiler test |

## Decisions taken (owner may overrule)

1. **One line only, from the lens itself**, as the plan's count; no role but "archive lens" (an ambient role may not
   name Archivist-7).

## Not verified

Everything: nothing is built.
