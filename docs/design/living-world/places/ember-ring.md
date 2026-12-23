# Ember Ring (M7-WORLD-05, phase D batch 1)

Branch `m7-world-05`. Cinder's hot ring by the red star: the richest copper in the system beside vents that cook a hull.
The Cinder pilot (`../pilots/cinder.md`) gave it one radio line and no sound, on purpose, so the Foundry Exchange stayed
Cinder's identity. This card gives the ring its own character without the Foundry's rhythm: heat, greed, and a star
used as an oven. Everything here is candidate until the owner approves it. Additive only (schema 37). Words:
`narrative/passes/2026-12-23-world-05-words.md`. Tests: `tests/integration/world-05-life.test.ts`.

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Radio captions | In flight in the Ember Ring: the Klykk warning beacon ("Klykk beacon"), miners and a Klykk prospector ("Open channel"); default pace, cooldowns 25-40 minutes | 2 public + 3 that follow the story (the pilot's `ambience.cinder.radio.ember-heat` kept as it was) |
| Inspectable history | `landmark.ember.mirror-crucible` "Mirror crucible" (0, 2600), south, far from every vent | 1 |
| Signature sound | Open flight in the ring: a vent's low breath, the hull ticking in the heat, the beacon's krak-krak on the comm; 10-35 s apart, level 0.45 | 3 synthesized cues |
| Port board, hails | None: no station | 0 |

State variants: Dory Kask's Good Enough got home warm (flag `dory.rescued`) or cold, without her ore pod (flag
`dory.claimed`), never both; the kiln line goes quiet once the player has taken the kiln's last batch (`notFlags`
`salvaged.landmark.old-kiln`).

## Location worksheet (Living World Template §5)

```yaml
id: sector.cinder.ember-ring
name: Ember Ring
status: PROPOSED (candidate text and sound; owner review pending)
scope: sector (no station)
parent_location: Cinder system (system.cinder)
identity_one_sentence: Rich copper on a hot stove, worked by people who keep an account with the star.
primary_function: copper and ferrite mining by the vents; the Ember Run (chapter 2) and Dory's rescue
why_here: the Ember Seam and the Iron Bloom sit beside the vents
who_built_it: nobody; prospectors' leftovers (the kiln, the glass garden, a Klykk mirror rig from before the Foundry)
current_operators: none
inhabitants_and_visitors: miners, a Klykk prospector, the Klykk warning beacon on the scorched hauler (radio); Dory Kask (existing contact)
physical_conditions: vacuum, hot rock close to a red star, four heat vents (existing hazards)
resource_flows: copper and ferrite out to the Foundry Exchange
magic_and_technology: ordinary engineering; nothing here
historical_layers: [the mirror rig (smelting by starlight, before the Foundry), the kiln and the glass garden, today's miners]
visible_history: [Mirror crucible (new: its own crane still in the crucible), Abandoned kiln (existing), Glass garden (existing), Scorched hauler's beacon (existing)]
laws_and_customs: [a Klykk counts what the star takes as payment; you answer the beacon politely; salvage law (Dory)]
local_conflicts: [small: how long to stay by the vents]
ordinary_day: [loads out, paint off, the beacon clicking]
local_food_entertainment_and_services: [] # none
language_signage_and_media: [open channel, the Klykk beacon in Clicktrade (krak-krak: warning, content/languages.json)]
qualia:
  dominant_feeling: hot, rich, a little reckless
  contrast: the Foundry's rhythm against the ring's breath and ticks; plenty of copper against the heat
  visual_signature: existing art (the red star, the vents, the wrecks)
  sound_signature: vent breath, heat tick, beacon click; no machinery
  motion_and_rhythm: irregular, closer together than the belt's (10-35 s), never the Foundry's 4-15 s beat
  implied_tactile_or_other_sensory_cues: blistered paint, warm hull
  interface_feedback: the same dashed radio chip
walla:
  crowd_beds: [] # none (CANON_LEDGER C7)
  ambient_conversations: []
  barks: []
  announcements: []
  radio: [beacon, even, kiln, dory-warm, dory-cold, ember-heat (pilot)]
background_actions: []
environmental_clues: [] # M2 stays at Tikk's farewell
player_interactions: [hear the radio, chart and read the mirror crucible]
state_variants: [Dory rescued or claimed, the kiln emptied]
spoiler_gate: every entry public
unknowns: [the mirror rig reuses the Union refinery sprite (no new art)]
dependencies: [content/ambience.json, content/sectors.json (the crucible), content/audio.json (three cues)]
asset_and_implementation_notes: no new art, no recordings, no PixelLab; three synthesized cues
acceptance_checks: [see below]
```

## Acceptance (as the pilots)

| Test | Result | How |
|---|---|---|
| Canon and progress preservation | PASS | Additive: 5 radio entries, 1 landmark, 1 pool; the Cinder pilot's line, the vents, Dory's dialogue and the Ember Run untouched. |
| Not crowding the Foundry | PASS | No Foundry rhythm, no tally, no shift talk; the cues share nothing with the Foundry's pool (tested). |
| Culture depth | PASS (Klykk) | A third Klykk stance, unlike Dock Nine's or the Foundry's: a cost counted is a payment ("Losing it is when you do not count it"). |
| No required cue in ambience | PASS | No sound or line warns of a vent or times one (the vents are constant hazards; the hazard itself warns). |
| Spoiler control | PASS | All public; spoiler test green. |
| Rock field unchanged | PASS | Tested with and without the crucible. |

## Decisions taken (owner may overrule)

1. **The beacon speaks Clicktrade on the radio** ("Krak-krak", the warning glyphs the scorched hauler teaches), and a
   miner answers it. The translator is not used: it stays on the Foundry's berth hails.
2. **Dory's outcome is mentioned, never judged.** Both lines use her own words from `dialogue.dory.stranded`.

## Not verified

- By ear, on a phone or with players. No Ember Ring caption was captured (the two captured sectors are the Shale Belt
  and the Glass Shoal); its lines are checked by the loader and the tests.
