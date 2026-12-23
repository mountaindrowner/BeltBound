# The Den (M8-WORDS, chapter 7, Red Meridian): planned

The Red Wake's hall in a hollowed rock: a pirate port with house rules and a guest book. Kade's rule, "no shooting in
the house", is the place's whole law. **Planned, not built** (station and sector by T2, plan §3.2; entries by T6).
Words: `narrative/passes/2026-12-23-campaign-ch7-8-words.md` ("Ambience", The Den).

## What is planned

| Channel | Where the player meets it | Count |
|---|---|---|
| Port board (notices) | Docked: the house rule, the guest book, the prize row, the Crownbreaker's plate | 4 |
| Overheard | Docked: dice, shooting outside, the share, a pledged captain (Red Wake pledge), a Helix visitor, the Choir's soup, after the war, the Heart's record summarised | 8 |
| Radio captions | In flight in the Den's sector: the clamp, a prize on tow, the scrap burn, the muster | 4 |
| Signature sound | a clamp groan, dice, a chain clank; 10-30 s apart, level 0.5 | 2 new cues + `ambient.chain-clank` |
| Radio pace | default (quietShare 1, about half silent): rowdy | none set |

## Location worksheet (Living World Template §5)

```yaml
id: station.red-meridian.den
name: The Den
status: PLANNED (station by T2; candidate words and sound, owner review pending)
scope: station (and its sector, sector.red-meridian.red-wake-den)
parent_location: Red Meridian (system.red-meridian)
identity_one_sentence: A pirate hall with house rules and a guest book.
primary_function: the Red Wake pledge (7.1); weapons salvage market; prize hulls
why_here: a hollowed rock with one mouth, easy to hold
who_built_it: the Red Wake (not restated)
current_operators: Captain Kade's Red Wake
inhabitants_and_visitors: prize crews, gunners, deckhands, a bosun, a cook, the prize master; Helix and Union visitors under the house rule
physical_conditions: inside a rock; a clamp for a mouth; a scrap burn to the south-east
resource_flows: weapons salvage in, boarding charges and tungsten out
magic_and_technology: nothing claimed
historical_layers: the Crownbreaker's plate (chapter 4 callback, T2 landmark)
visible_history: [landmark.den.crownbreaker-plate, landmark.den.prize-row]
laws_and_customs: [no shooting in the house, sign the guest book, ask before boarding a prize]
local_conflicts: [visitors from the sides the Wake fights outside]
ordinary_day: [dice, prizes on tow, arguing about shares]
local_food_entertainment_and_services: [dice, the Choir's soup, badly cooked]
language_signage_and_media: [house rule, guest book, prize row, the plate; Den clamp, Prize row, Den traffic, Red Wake channel]
qualia:
  dominant_feeling: rowdy but safe, by rule
  contrast: after the war, every side at one bar, not shooting
  visual_signature: T2's port art
  sound_signature: the clamp's groan, dice, a chain
  motion_and_rhythm: the default radio pace; short sound gaps
  implied_tactile_or_other_sensory_cues: []
  interface_feedback: the port board and radio chip
walla:
  crowd_beds: []
  ambient_conversations: [dice, outside, share, pledged, visitors, soup, never-over, summary]
  barks: []
  announcements: [house-rule, guest-book, prize-row, the-plate]
  radio: [clamp, prize-in, scrap-burn, muster]
background_actions: []
environmental_clues: []
player_interactions: [read the board, hear the hall, hear the radio]
state_variants: [pledge.red-wake, siege.begun, unlock.terminus, heart.provenance]
spoiler_gate: all public; minChapter 7 on every entry; the summary line names nothing
unknowns: []
dependencies: [T2 station and sector, content/ambience.json, content/audio.json]
asset_and_implementation_notes: two synthesized cues (ambient.clamp-groan, ambient.dice-rattle) and one existing (ambient.chain-clank); no PixelLab
acceptance_checks: [see below]
```

## Acceptance (to run when T6 wires it)

| Test | Planned result | How |
|---|---|---|
| The house rule holds | no hostile caption implies shooting inside | read-back; the Den's threat is gnats only (plan) |
| Callback fits every save | the plate "came off the Crownbreaker" and "what the Crown cost": true whether the Crown ended by fight, hold or ceasefire | read-back against `crown.by-*` |

## Decisions taken (owner may overrule)

1. **The plate's notice is written for every Crown outcome**, since a ceasefire save never sank the Crownbreaker.
2. **The soup is "the Choir's"**, not Auntie Ool's by name: an ambient role may not name a speaker.

## Not verified

Everything: nothing is built.
