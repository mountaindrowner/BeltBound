# Gatewatch (M8-WORDS, chapter 8, Terminus): planned

A Choir of Routes camp of plate tents on a truss, singing at a ring that does not answer. Auntie Ool and Rill live here
in chapter 8; Quill borrows a desk. **Planned, not built** (station by T3, plan §3.3; entries by T6). Words:
`narrative/passes/2026-12-23-campaign-ch7-8-words.md` ("Ambience", Gatewatch).

## What is planned

| Channel | Where the player meets it | Count |
|---|---|---|
| Port board (notices) | Docked: camp rules; survey crews wanted (open), checkpoint forms (license), the research rota (seal) | 4 |
| Overheard | Docked: rings are shy, scarves, the Archive's polite "no record", the ring singing back, the first camp's lanterns, imported prices | 6 |
| Radio captions | In flight in the Broken Gate: the beacon chain in tune, berth by the lanterns, a sentry by the south mast | 3 |
| Signature sound | shared with the Broken Gate (one pool per sector): a held tone, a lantern tick, wind-like static | 2 new cues + `ambient.static-wash` |
| Radio pace | quietShare 3 for the Broken Gate's sector (shared) | 1 |

## Location worksheet (Living World Template §5)

```yaml
id: station.terminus.gatewatch
name: Gatewatch
status: PLANNED (station by T3; candidate words and sound, owner review pending)
scope: station
parent_location: The Broken Gate (sector.terminus.broken-gate), Terminus
identity_one_sentence: A camp of route-readers singing at a ring that does not answer.
primary_function: mission 8.1's base (survey, beacons, supplies, the Choir's relay); relic cores and phase matrices at a premium
why_here: beside the dead ring
who_built_it: the Choir of Routes, in chapter 8
current_operators: Choir of Routes (Auntie Ool)
inhabitants_and_visitors: Choir singers and elders, a beacon keeper, a trader, pilots; survey crews, coalition inspectors or Farwatch researchers by ending
physical_conditions: tents of plate on a truss, lanterns, the seam star
resource_flows: relic cores, phase matrices, circuits in at a premium; exotic matter bought
magic_and_technology: nothing claimed
historical_layers: the first camp, abandoned in good order (T3 landmark landmark.broken-gate.first-camp)
visible_history: [the first camp]
laws_and_customs: [sing on the hour, not on the half hour; leave a lantern lit]
local_conflicts: [the ring's silence]
ordinary_day: [singing at the ring, asking the Archive things]
local_food_entertainment_and_services: [the tea urn]
language_signage_and_media: [camp rules, survey notice, checkpoint forms, research rota; Choir beacon chain, Gatewatch]
qualia:
  dominant_feeling: patient, hopeful, a little absurd
  contrast: before the ring wakes it is shy; after, it sings, and the ending decides who fills the tents
  visual_signature: T3's port art
  sound_signature: a held tone, a lantern tick, static like wind
  motion_and_rhythm: sparse radio, three chances in four silent
  implied_tactile_or_other_sensory_cues: []
  interface_feedback: the port board and radio chip
walla:
  crowd_beds: []
  ambient_conversations: [shy, scarves, no-record, singing-back, first-camp, imported]
  barks: []
  announcements: [camp-rules, survey-crews, checkpoint-forms, research-rota]
  radio: [beacons, lanterns, sentry]
background_actions: []
environmental_clues: [the Archive answers "no record" (the Archivist's limit, played as a joke)]
player_interactions: [read the board, hear the camp, hear the radio]
state_variants: [gate.beacons-lit, unlock.heart-chamber, ending.open, ending.license, ending.seal]
spoiler_gate: all public; minChapter 8 on every entry; no seeding or ancestry word (minChapter 8 alone is before the Archive)
unknowns: [where the first camp went (left open; it is flavour, not a mystery the plan tracks)]
dependencies: [T3 station, content/ambience.json, content/audio.json]
asset_and_implementation_notes: two synthesized cues (ambient.held-tone, ambient.lantern-tick) and ambient.static-wash; no PixelLab
acceptance_checks: [see below]
```

## Acceptance (to run when T6 wires it)

| Test | Planned result | How |
|---|---|---|
| Spoiler control | no term from the list at minChapter 8 | spoiler test |
| Ending fit | one ending notice per save, matching the plan's "survey crews on open, checkpoint forms on license, research rotas on seal" | `ending.*` gates |

## Decisions taken (owner may overrule)

1. **One pace and one pool for Gatewatch and the Broken Gate** (they share a sector): quietShare 3, between the plan's
   3 (Gatewatch) and 4 (Broken Gate), so the camp's few lines are still heard.

## Not verified

Everything: nothing is built.
