# The Silent Vault (M7-WORLD-08, phase D, Nacre)

Branch `m7-world-08`. A field of fallen Meridian rubble round a sealed vault where no band carries a sound. This card
keeps it near silent, like the Armada and the Glass Shoal: three radio lines, four chances in five silent, and the
sparsest, lowest sound pool of any place. The Heart carries clue M6 part 2 (PIP). Candidate until the owner approves it.
Additive only (schema 37). Words: `narrative/passes/2026-12-23-world-08-words.md`. Tests:
`tests/integration/world-08-life.test.ts`.

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Radio captions | In flight in the Vault: "Red Wake channel" and "Open channel"; `radioPace` quietShare 4 (four chances in five silent, the quietest); cooldowns 60 minutes | 2 public + 1 state variant |
| Signature sound | Open flight: a hum below hearing, one small tick, black glass settling; 50-150 s apart, level 0.35 (no pool lower, no shortest gap longer) | 3 synthesized cues |
| Port board, overheard | None: no station | 0 |
| Inspectable history | None new: 23 landmarks already (18 pylons, the Heart, the Reliquary, the door sigil, the Unreturned, the toppled pylon) | 0 |
| Clue M6, part 2 | PIP, as the Heart is reached: a register of settlement projects, one candidate world, unnamed | 1 toast and log entry (voiced) |

State variant: the vault rang once and is quiet again (`opened.vault.nacre.silent`).

## Location worksheet (Living World Template §5)

```yaml
id: sector.nacre.silent-vault
name: The Silent Vault
status: PROPOSED (candidate text and sound; owner review pending)
scope: sector
parent_location: Nacre (system.nacre)
identity_one_sentence: A place so quiet that relic hunters whisper on the radio.
primary_function: the vault (existing mission 6.3); relic salvage (existing)
why_here: existing canon
who_built_it: existing canon (not restated)
current_operators: nobody; Prism-Under-Rain listens (existing)
inhabitants_and_visitors: Red Wake relic hunters, salvors (radio); Prism (existing)
physical_conditions: vacuum, rubble, no sound on any band
resource_flows: relic stone out, sold at Farwatch
magic_and_technology: nothing new is claimed
historical_layers: existing landmarks only
visible_history: [existing landmarks only]
laws_and_customs: [] # none
local_conflicts: [relic hunters (existing threat note)]
ordinary_day: [listening to nothing]
local_food_entertainment_and_services: []
language_signage_and_media: [open channel, Red Wake channel]
qualia:
  dominant_feeling: hushed, a little afraid of the quiet
  contrast: after the vault rings once, quieter than before
  visual_signature: existing art
  sound_signature: almost nothing; a deep hum, a tick, a settle
  motion_and_rhythm: 50-150 s gaps; four radio chances in five silent
  implied_tactile_or_other_sensory_cues: []
  interface_feedback: the same radio chip
walla:
  crowd_beds: []
  ambient_conversations: []
  barks: []
  announcements: []
  radio: [whisper, poetry, after]
background_actions: []
environmental_clues: [clue M6 part 2 at the Heart]
player_interactions: [hear the radio, hear the place, reach the Heart (existing)]
state_variants: [after the vault opens]
spoiler_gate: every ambient entry public; the clue names no world, no place and no people
unknowns: []
dependencies: [content/ambience.json, content/audio.json, src/application/event-news.ts]
asset_and_implementation_notes: no new art, no recordings, no PixelLab; three synthesized cues
acceptance_checks: [see below]
```

## Acceptance

| Test | Result | How |
|---|---|---|
| Keep quiet places quiet | PASS | Four chances in five silent; the fewest captions an hour of the three (tested); the lowest level and the longest shortest gap of every pool (tested). |
| Canon preservation | PASS | Prism's and PIP's vault calls untouched; the register sits "under the chart" PIP already names. |
| Spoiler control | PASS | All public; the clue held to chapter 1's spoiler rule (tested). |

## Decisions taken (owner may overrule)

1. **No landmark:** 23 already.
2. **Quieter than the Armada and the Shoal** (quietShare 4 against their 3): the sector's own words are "no sound on any band".

## Not verified

- By ear, on a phone, with players. The Vault caption is not captured (same box as Farwatch's). Its cues were turned down after the first render so its loudest (-35.1 dB) sits under Farwatch's (-29.7 dB).
