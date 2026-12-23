# Farwatch (M7-WORLD-08, phase D, Nacre)

Branch `m7-world-08`. Farwatch Lab sits in a living reef: a greenhouse dome, a habitat ring, five specimen tanks (the
north one holds a humstone sample under study), a telescope and two hydrophone arrays west of the ring. It is built to
be quiet, and it keeps everything it got wrong: a revised entry goes up beside the old one, struck through. This card
gives the Lab Quill's drafted berth hails, a port board, radio, its own sound and the first reef chart; it also carries
the last part of clue M6. Candidate until the owner approves it. Additive only (schema 37). Words:
`narrative/passes/2026-12-23-world-08-words.md`. Evidence: `docs/testing/evidence/m7-world-08/`. Tests:
`tests/integration/world-08-life.test.ts`, `tests/integration/station-hails.test.ts`,
`tests/integration/farwatch-lab-port.test.ts`, `tests/integration/chapter6.test.ts`.

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Berth hails | As a docking starts at any of the Lab's six berths, once a visit: Quill's drafted words (station batch 5), the toast short, the log whole | 6 berths, 3 lines |
| Port board notices | Station, People tab, two a visit | 4 public + 1 until the cache is found + 2 state variants |
| Overheard | Station, People tab, one a visit | 5 public + 4 state variants |
| Radio captions | In flight in Farwatch: "Buoy relay", "Farwatch traffic", "Open channel"; cooldowns 40-50 minutes; no extra quiet pacing | 4 public + 1 state variant |
| Signature sound | Open flight in Farwatch: a hydrophone's slow sweep, a listening buoy's two soft blips, a padded cradle's sigh, a gas-shell creature's far call; 16-48 s apart, level 0.45 | 4 synthesized cues |
| Inspectable history | The first reef chart, north-west of the Lab: the shardlings drawn as rocks, the corrected chart painted beside it; no salvage; a Union solar-array sprite reused (the Lab's three buoy sprites stay its only buoys) | 1 landmark |
| Clue M6, part 3 | Quill, as her research clearance closes Silent Vault: she revises her theory on her own buoys' evidence | 1 toast and log entry (text) |

State variants: the Nursery ringing (chapter 6, until `glass.over`), then quiet by the calm route (`glass.calmed`) or
the hunt route (`glass.hunted`), one line each and never both; the probe home after Distress at Farwatch; the vault's
chart pinned beside the Lab's and the clearance on the wall after Silent Vault; the false moon's catalogue entry after
The Moon That Moves; the lost cache asked for until it is salvaged.

## Location worksheet (Living World Template §5)

```yaml
id: sector.nacre.farwatch (station.nacre.farwatch-lab)
name: Farwatch
status: PROPOSED (candidate text, sound and landmark; owner review pending)
scope: sector and station
parent_location: Nacre (system.nacre)
identity_one_sentence: A lab that listens for a living, and leaves its old mistakes on the wall.
primary_function: creature research and cataloguing (existing); the chapter 6 hub (existing)
why_here: the reef and the Nursery are next door
who_built_it: Farwatch (existing)
current_operators: Dr. Lian Quill (existing)
inhabitants_and_visitors: hydrophone and lab techs, a catalogue clerk, sample runners, a Glubbi archivist, a Pelagi liaison (board); haulers and poachers' skiffs (radio)
physical_conditions: vacuum, a living reef, spores
resource_flows: samples in, relic stone sold here by Vault salvors (radio)
magic_and_technology: hydrophones and listening buoys; nothing new is claimed
historical_layers: [the first reef chart, the catalogue's struck lines, today's revisions]
visible_history: [landmark.farwatch.first-chart]
laws_and_customs: [revise beside, never over; quiet approach; leave the moult ring be]
local_conflicts: [poachers after small creatures (existing threat note)]
ordinary_day: [hull washes, buoy logs, the catalogue watched like weather]
local_food_entertainment_and_services: [hull wash (existing, Quill)]
language_signage_and_media: [the catalogue wall, the board, the buoy relay]
qualia:
  dominant_feeling: hushed and attentive, a little funny
  contrast: data-literal staff against a reef that sings
  visual_signature: existing art (the dome, the tanks, QUIET APPROACH)
  sound_signature: soft sweeps and blips; nothing clangs
  motion_and_rhythm: gaps of 16-48 s; radio at the normal pace
  implied_tactile_or_other_sensory_cues: padded cradles
  interface_feedback: the same board, hail toast and radio chip as every port
walla:
  crowd_beds: [] # none (CANON_LEDGER C7)
  ambient_conversations: [not-food, weather, struck-out, wrong-tank, old-chart, ringing, calmed, hunted, two-charts]
  barks: []
  announcements: [hull-wash, catalogue, tanks, cache, moult-ring, false-moon, clearance]
  radio: [shallows, east-two, quiet, small-ones, probe-home]
background_actions: []
environmental_clues: [clue M6 part 3 (Quill's revision); the catalogue notice and the first reef chart set up the habit it follows]
player_interactions: [read the board, hear the talk and the radio, inspect the chart, dock to a hail]
state_variants: [ringing, calmed or hunted, probe home, vault chart, clearance, false moon, cache found]
spoiler_gate: every ambient entry public; no Meridian, magic, Earth, ancestry or seeding word; the clue holds to chapter 1's spoiler rule
unknowns: []
dependencies: [content/ambience.json, content/audio.json, content/sectors.json, src/application/event-news.ts]
asset_and_implementation_notes: no new art, no recordings, no PixelLab; four synthesized cues; one reused sprite
acceptance_checks: [see below]
```

## Acceptance

| Test | Result | How |
|---|---|---|
| Existing drafted content first | PASS | Quill's three drafted hails on all six berths before any new line; two cut to the 120-character box, not the box raised. |
| Canon preservation | PASS | No mission, dialogue, encounter or reward changed; the Lab's three buoys still its only buoys (tested). |
| Culture depth | PASS | A Glubbi who apologises for remembering; a Pelagi whose colour says she is telling a truth carefully (species cards). |
| Spoiler control | PASS | All ambient entries public; spoiler test green with the clue added. |
| Rock field unchanged | PASS | `generateSectorRocks` equal with and without the chart (tested). |
| Fit in the real box | PASS | Board and hail captured at both sizes. |

## Decisions taken (owner may overrule)

1. **Hails cut, not the box raised:** the bay drops ", on the ring"; the standoff drops ", past the buoy" and
   "Broadside, ". Raising the hail limit would weaken a check.
2. **The first reef chart uses the Union solar-array sprite:** a flat panel reads as a survey board, and the Lab's
   buoy sprite is counted (three) by `tests/integration/nacre.test.ts`.
3. **The cache notice comes down once the cache is salvaged**, so the board never asks for something the player has.

## Not verified

- By ear, on a phone, with players. The four cues are synthesized and unheard (rendered in `docs/testing/evidence/m7-world-08/sound/`; loudest peak -29.7 dB).
