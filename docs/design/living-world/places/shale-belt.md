# Shale Belt (M7-WORLD-05, phase D batch 1)

Branch `m7-world-05`. The road out of Anchor: a wide, crowded belt under a blue gas giant, no station, good rock, and
nobody patrolling. Everything here is candidate text and candidate sound until the owner approves it. Additive only: no
mission, objective, reward, economy, route, encounter or save change (schema 37). Format: `../AMBIENCE_FORMAT.md`.
Words, jokes and diagnosis: `narrative/passes/2026-12-23-world-05-words.md`. Evidence:
`docs/testing/evidence/m7-world-05/` (tool `tools/qa/m7-world-05-capture.ts`). Tests:
`tests/integration/world-05-life.test.ts`.

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Radio captions | In flight in the Shale Belt, "Open channel": miners and haulers on the long haul, default pace (about half the chances quiet), cooldowns 25-40 minutes | 4 public + 2 state variants |
| Inspectable history | `landmark.shale.tally-buoy` "Lane tally buoy" (4200, 1300), short of the Cinder Lane gate: charted by the passive scanner, read on the target card and the map | 1 |
| Signature sound | Open flight in the belt: grit on the plating, a rock knocking off the hull, a far grind; one at a time 20-60 s apart, level 0.45 | 3 synthesized cues |
| Port board, hails | None: the belt has no station | 0 |

State variants: the Cinder Lane takes new filings (flag `unlock.cinder`, after Hollow-17); somebody finally emptied the
Kettle (flag `salvaged.landmark.kettle`). Neither names the player.

## Location worksheet (Living World Template §5)

```yaml
id: sector.anchor.shale-belt
name: Shale Belt
status: PROPOSED (candidate text and sound; owner review pending)
scope: sector (no station, no port)
parent_location: Anchor system (system.anchor)
identity_one_sentence: The long way out of Anchor, where everybody has a good rock and nobody has heard of it.
primary_function: open mining between Dock Nine and the Cinder Lane; the lane's waiting room
why_here: dense silicate and ferrite, copper in the Copper Seam, the only road to Cinder
who_built_it: nobody; the Union mapped it by hand once (the survey stake, out by a thousand units)
current_operators: none; the Union's Cinder Lane office at the far gate (existing locked-gate text)
inhabitants_and_visitors: independent miners and rock hoppers, haulers bound for the lane (radio only); Red Wake runners and scavengers (existing threat)
physical_conditions: vacuum, crowded rock, a blue gas giant (background.anchor.blue-dusk)
resource_flows: ore out to Dock Nine and, once the lane is open, to Cinder
magic_and_technology: ordinary engineering; nothing here
historical_layers: [the hand-mapped survey, the Grindstone's twenty years on one rock, the lane buoy's tallies, today's filings]
visible_history: [Belt survey stake (existing), Dredger Grindstone (existing), Lane tally buoy (new): strokes in fives by humans, in threes by Klykk]
laws_and_customs: [you do not say where the good rock is; you wait at the buoy for the lane office; you scratch a stroke while you wait]
local_conflicts: [small: who is on the Copper Seam; whose filing is real]
ordinary_day: [a long haul past the same wrecks, the giant mentioned every trip]
local_food_entertainment_and_services: [] # none: nobody lives here
language_signage_and_media: [open channel only]
qualia:
  dominant_feeling: open, plain, a little lonely; working people passing through
  contrast: Dock Nine's warm traffic behind you against the belt's grit and the big blue giant
  visual_signature: existing art (the blue giant, crowded rock, the stake, the Grindstone)
  sound_signature: grit patter, a rock knock, a far grind, sparse; no machinery
  motion_and_rhythm: long gaps; nothing scheduled
  implied_tactile_or_other_sensory_cues: grit on the hull, scratched tallies
  interface_feedback: the same dashed radio chip as Dock Nine
walla:
  crowd_beds: [] # none (CANON_LEDGER C7)
  ambient_conversations: []
  barks: []
  announcements: []
  radio: [copper-seam, stake, grindstone, blue, lane-open, kettle-emptied]
background_actions: []
environmental_clues: [] # no clue here; M1 is at Hollow-17
player_interactions: [hear the radio, chart and read the tally buoy]
state_variants: [lane open to new filings (unlock.cinder), the Kettle emptied (salvaged.landmark.kettle)]
spoiler_gate: every entry public; the spoiler test scans all text
unknowns: [the buoy's sprite is the Farwatch buoy reused (no new art)]
dependencies: [content/ambience.json, content/sectors.json (the buoy), content/audio.json (three cues)]
asset_and_implementation_notes: no new art, no recordings, no PixelLab; three synthesized cues
acceptance_checks: [see below]
```

## Acceptance (World Bible 2.0 §7.4 and Pass 1.1 §14, as the pilots)

| Test | Result | How |
|---|---|---|
| Canon and progress preservation | PASS | Additive: 6 radio entries, 1 landmark with no salvage, 1 pool; no id removed or renamed; schema 37. |
| Historical credibility | PASS | History in objects: the stake, the Grindstone, the tallies (five, then three). |
| Spoiler control | PASS | All public; `tests/unit/spoiler-gates.test.ts` green. |
| Location identity | PASS (needs players) | Its own grit and rock sound, unlike Dock Nine's latch and motor; talk about rock and the road. |
| Walla realism, no overlap, no stale chatter | PASS | Shared system: one caption at a time, cancelled on a sector change. |
| No required cue in ambience | PASS | No warning, price or direction: "nobody patrols" stays in the sector's own threat note. |
| Rock field unchanged | PASS | The buoy stands where no rock was ever placed (tested: the field is identical with and without it). |

## Decisions taken (owner may overrule)

1. **Radio only, default pace.** The belt is a road with people on it, so it talks as often as Dock Nine, but only about
   rock, the road and the giant.
2. **The tally buoy is the belt's one new object**: the lane's waiting room, with two peoples' ways of counting on it.

## Not verified

- By ear (nobody has listened to the three cues; renders in `docs/testing/evidence/m7-world-05/sound/`), on a phone, or
  with players. The radio wait in the capture was skipped through the `?e2e=1` probe.
