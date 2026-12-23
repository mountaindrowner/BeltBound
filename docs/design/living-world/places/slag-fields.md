# Slag Fields (M7-WORLD-05, phase D batch 1)

Branch `m7-world-05`. Centuries of smelter waste next to the Foundry: heaped slag, half-buried wrecks, raiders in the
heaps, and the Drift Lane out of Cinder. The Cinder pilot gave it one radio line (`ambience.cinder.radio.strongboxes`,
kept); this card gives it its own depth: the heaps as a record that keeps growing, and things that are still cooling.
Candidate until the owner approves it. Additive only (schema 37). Words: `narrative/passes/2026-12-23-world-05-words.md`.
Tests: `tests/integration/world-05-life.test.ts`.

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Radio captions | In flight in the Slag Fields: the Foundry's dump run ("Dump run") and salvors ("Open channel"); default pace, cooldowns 25-40 minutes | 3 public + 1 state variant (the pilot's strongboxes line kept) |
| Inspectable history | `landmark.slag.heap-marker` "Heap marker" (2000, 800), mid-field, clear of both vents | 1 |
| Signature sound | Open flight in the fields: a cooling crackle, slag sliding down a heap face, a heap settling; 18-55 s apart, level 0.45 | 3 synthesized cues |
| Port board, hails | None: no station | 0 |

State variant: somebody is running the Drift Lane again (flag `unlock.drift`, after Second Seat).

## Location worksheet (Living World Template §5)

```yaml
id: sector.cinder.slag-fields
name: Slag Fields
status: PROPOSED (candidate text and sound; owner review pending)
scope: sector (no station)
parent_location: Cinder system (system.cinder)
identity_one_sentence: The Foundry's memory, kept as heaps, numbered over and over and still warm.
primary_function: ferrite and silicate mining among the heaps, salvage, and the Drift Lane gate
why_here: where the Foundry (and the Union smelters before it) put their waste
who_built_it: everyone who ever poured in Cinder; the Union's old smelter modules are sunk in it (existing foundry graveyard)
current_operators: the Foundry's dump runs (radio only)
inhabitants_and_visitors: dump haulers and Foundry dispatch, salvors and salvage crews (radio); Red Wake raiders in the heaps (existing threat)
physical_conditions: vacuum, slag heaps, two slag vents (existing hazards)
resource_flows: waste in from the Foundry; ferrite, plate and salvage out
magic_and_technology: ordinary engineering
historical_layers: [Union smelting (the graveyard, the lowest heap number), the Klykk Foundry's heaps on top, today's dump runs]
visible_history: [Heap marker (new: numbers painted over numbers), Slag chimney (existing, still ticking), Hauler Last Pour (existing, its rating plate)]
laws_and_customs: [a full heap gets a new number; salvors keep finding the welded strongboxes]
local_conflicts: [small: which heap is full]
ordinary_day: [dump runs, salvage, a chimney ticking]
local_food_entertainment_and_services: [] # none
language_signage_and_media: [dump run channel, open channel]
qualia:
  dominant_feeling: old, heavy, still warm
  contrast: the Foundry's tidy count against heaps that keep getting renumbered
  visual_signature: existing art (heaps, wrecks, the chimney)
  sound_signature: crackle, slide, settle; low and slow
  motion_and_rhythm: irregular, long gaps
  implied_tactile_or_other_sensory_cues: warm slag, flaking paint on a marker
  interface_feedback: the same dashed radio chip
walla:
  crowd_beds: [] # none (CANON_LEDGER C7)
  ambient_conversations: []
  barks: []
  announcements: []
  radio: [heap-nine, chimney, rating-plate, drift-lane, strongboxes (pilot)]
background_actions: []
environmental_clues: []
player_interactions: [hear the radio, chart and read the heap marker]
state_variants: [the Drift Lane open (unlock.drift)]
spoiler_gate: every entry public; "centuries" is the sector's own existing word, no date is added
unknowns: [the marker reuses the Union claim beacon sprite (no new art)]
dependencies: [content/ambience.json, content/sectors.json (the marker), content/audio.json (three cues)]
asset_and_implementation_notes: no new art, no recordings, no PixelLab; three synthesized cues
acceptance_checks: [see below]
```

## Acceptance (as the pilots)

| Test | Result | How |
|---|---|---|
| Canon and progress preservation | PASS | Additive: 4 radio entries, 1 landmark, 1 pool; the pilot's line and every wreck untouched. |
| Historical credibility | PASS | Layers in one object: Klykk numbers over a Union number, no date. Consistent with the existing Union smelter graveyard. |
| Location identity | PASS (needs players) | Heaps and cooling, not the Foundry's furnace; no cue shared with the Foundry (tested). |
| Spoiler control | PASS | All public; spoiler test green. |
| Rock field unchanged | PASS | Tested with and without the marker. |

## Not verified

- By ear, on a phone, with players. No Slag Fields caption was captured; the loader and tests cover its lines.
