# The Nursery (M7-WORLD-08, phase D, Nacre)

Branch `m7-world-08`. Where Nacre's creatures are born: a living reef, a spore meadow, Tuesday's garden at the reef's
edge, Farwatch's buoys playing the rule, and the Glassmother in the Cradle. This card keeps it quiet round her: a few
radio lines, two chances in three silent, and a soft sound with nothing in it that sounds like her. Candidate until the
owner approves it. Additive only (schema 37). Words: `narrative/passes/2026-12-23-world-08-words.md`. Tests:
`tests/integration/world-08-life.test.ts`.

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Radio captions | In flight in the Nursery: "Accord channel" and "Open channel"; `radioPace` quietShare 2 (two chances in three silent); cooldowns 45-60 minutes | 4 public + 2 state variants |
| Signature sound | Open flight: spores pattering on the hull, the reef's low groan, a shoal fluttering past; 22-65 s apart, level 0.4 | 3 synthesized cues |
| Port board, overheard | None: no station | 0 |
| Inspectable history | None new: five landmarks already (the boundary buoy, the glass moult, Sticky Fingers, buoy South, Butterfingers) | 0 |

State variants: the Cradle ringing (chapter 6, until `glass.over`); then quiet, with the same words on the hunt and the
calm route (`glass.over`; Quill's own "the shoals settled within the minute").

## Location worksheet (Living World Template §5)

```yaml
id: sector.nacre.nursery
name: The Nursery
status: PROPOSED (candidate text and sound; owner review pending)
scope: sector
parent_location: Nacre (system.nacre)
identity_one_sentence: A nursery with a rule on loop, where the loudest thing is the one you are asked not to wake.
primary_function: the Glassmother (existing mission 6.2); Tuesday's garden; Ink-in-a-Cup (existing)
why_here: the reef breeds here
who_built_it: nobody; Farwatch set the buoys, the Verdant Accord keeps the rule (existing)
current_operators: the Verdant Accord (existing)
inhabitants_and_visitors: Accord wardens, haulers, poachers' skiffs (radio); Tuesday, Ink-in-a-Cup (existing)
physical_conditions: vacuum, spores, a living reef
resource_flows: none new
magic_and_technology: none new
historical_layers: [the poachers' wrecks (existing), today's rule]
visible_history: [existing landmarks only]
laws_and_customs: [no cutting near anything that moves (existing buoy)]
local_conflicts: [the Glassmother's frenzy (existing)]
ordinary_day: [the buoy's rule, going round the meadow, the garden cooking]
local_food_entertainment_and_services: [] # Tuesday's garden (existing dialogue)
language_signage_and_media: [the boundary buoy, the Accord channel]
qualia:
  dominant_feeling: hushed, a little wary
  contrast: the Cradle's ringing, then a silence everyone notices
  visual_signature: existing art
  sound_signature: soft patter, a low groan, a flutter; no chime, no glass
  motion_and_rhythm: 22-65 s gaps; two radio chances in three silent
  implied_tactile_or_other_sensory_cues: spores on the hull
  interface_feedback: the same radio chip
walla:
  crowd_beds: []
  ambient_conversations: []
  barks: []
  announcements: []
  radio: [boundary, only-small, meadow, cooking, ringing, quiet]
background_actions: []
environmental_clues: [] # clue M6 part 1 is PIP's, told as the Glassmother's stage closes; it is in the Farwatch and chapter 6 records
player_interactions: [hear the radio, hear the place]
state_variants: [ringing, quiet]
spoiler_gate: every entry public; nothing says what the Glassmother is or recognises
unknowns: []
dependencies: [content/ambience.json, content/audio.json]
asset_and_implementation_notes: no new art, no recordings, no PixelLab; three synthesized cues
acceptance_checks: [see below]
```

## Acceptance

| Test | Result | How |
|---|---|---|
| Keep quiet places quiet | PASS | Two chances in three silent; fewer captions an hour than Farwatch, more than the Vault (tested); level below Farwatch's. |
| Route parity | PASS | The after line is the same on both routes; Farwatch's board carries the one line each (tested). |
| Canon preservation | PASS | Tuesday's and Ink's lines untouched; the radio never names Tuesday. |
| Spoiler control | PASS | All public; spoiler test green. |

## Decisions taken (owner may overrule)

1. **No landmark:** five already, and the place is meant to be quiet.
2. **No glass in the sound:** the pool avoids chimes so nothing in the ambience sounds like the Glassmother.

## Not verified

- By ear, on a phone, with players. The Nursery caption is the same box as the Farwatch one captured; not captured itself.
