# Glass Shoal and the Ninth (M7-WORLD-05, phase D batch 1)

Branch `m7-world-05`. A shallow of humstone under a red static nebula: crystal clusters that hum as you pass, black
carbon reefs, glare to hide in. The Ninth, Held-Chord's sigil sanctum, sits in it. This card keeps both quiet: the
Shoal gets a little radio, paced like the Armada, and its own low hum; the Ninth gets nothing new. Candidate until the
owner approves it. Additive only (schema 37). Words: `narrative/passes/2026-12-23-world-05-words.md`. Evidence: a Glass
Shoal caption at 844x390 and 1280x720 in `docs/testing/evidence/m7-world-05/`. Tests:
`tests/integration/world-05-life.test.ts`.

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Radio captions | In flight in the Glass Shoal, "Open channel": a hauler crew and a Quor prospector; `radioPace` quietShare 3 (three chances in four silent, as the Armada), cooldowns 45-60 minutes | 3 public + 2 state variants |
| Signature sound | Open flight in the Shoal: humstone humming at 432 Hz with a slow beat (the Ninth's painted pitch), a high chime, the nebula's static; 25-80 s apart, level 0.35, the lowest of any pool | 3 synthesized cues |
| The Ninth | Nothing new. A sanctum shows the Keeper tab, not a port board; Held-Chord's hail stays the only line the Ninth speaks (tested) | 0 |
| Inspectable history | None new: the Shoal already has six landmarks (the Tuning Fork, Clearwater, the old claim marker, the Dazzle, Overtone, the glare mirror) besides the Ninth | 0 |

State variants: the Jackal Dazzle gone from the glare, towed (flag `recovered.landmark.dazzle`); or the limping Jackal
gone after a boarding or terms (flag `jackal.done` without the tow). One line for each route, never both.

## Location worksheet (Living World Template §5)

```yaml
id: sector.drift.glass-shoal
name: Glass Shoal (with the Ninth, station.drift.ninth)
status: PROPOSED (candidate text and sound; owner review pending)
scope: sector; the sanctum is left as it is
parent_location: the Drift (system.drift)
identity_one_sentence: A field that sings when you pass it, where the only voice that speaks to you directly is a tuner's.
primary_function: humstone and carbon mining; the Ninth's sigils (existing); chapter 3's Jackal (existing)
why_here: humstone grows out of the stone here
who_built_it: nobody built the Shoal; a poet built the Ninth, the tuners kept it (existing codex)
current_operators: Held-Chord at the Ninth (existing)
inhabitants_and_visitors: haulers, a Quor prospector (radio); Red Wake runners in the glare (existing threat); Held-Chord (existing)
physical_conditions: vacuum, crystal clusters, red static nebula, glare
resource_flows: humstone and carbon out to the Freeport
magic_and_technology: humstone that hums; the Ninth's tuning against the reference rock (existing); nothing new is claimed
historical_layers: [the old claim nobody recognises (existing marker), the Quor prospector rung to pieces (existing), today's haulers]
visible_history: [existing landmarks only]
laws_and_customs: [a Quor tells you a cluster's interval and asks you not to hit it]
local_conflicts: [the Jackal in the glare (existing mission)]
ordinary_day: [loads of humstone, the hum, the glare]
local_food_entertainment_and_services: [] # none; the Ninth sells sigils (existing)
language_signage_and_media: [open channel only]
qualia:
  dominant_feeling: hushed, glittering, a little uneasy in the glare
  contrast: the Freeport's chatter one lane away against long silence and a hum
  visual_signature: existing art (crystal clusters, the red nebula, the Ninth)
  sound_signature: a beating hum at 432 Hz, a chime, static; low and rare
  motion_and_rhythm: long gaps (25-80 s), radio mostly silent
  implied_tactile_or_other_sensory_cues: frost of humstone on a canopy (existing Clearwater)
  interface_feedback: the same dashed radio chip
walla:
  crowd_beds: [] # none (CANON_LEDGER C7)
  ambient_conversations: []
  barks: []
  announcements: []
  radio: [closer, fifth, flat-wreck, dazzle-towed, quiet-again]
background_actions: []
environmental_clues: [] # no clue; the hum is the place, not a hint
player_interactions: [hear the radio, hear the Shoal]
state_variants: [the Jackal towed, or taken]
spoiler_gate: every entry public; no magic, affinity or Meridian word; the Quor line is a measurement, not a reading of fate
unknowns: [whether the hum should follow the player's distance to clusters (not built: the pool is the same everywhere in the sector)]
dependencies: [content/ambience.json (radio, pool, radioPace), content/audio.json (three cues)]
asset_and_implementation_notes: no new art, no recordings, no PixelLab; three synthesized cues
acceptance_checks: [see below]
```

## Acceptance (as the pilots)

| Test | Result | How |
|---|---|---|
| Keep quiet places quiet | PASS | Three chances in four silent; at most 14 captions an hour (tested, fewer than the Freeport's); the quietest pool level and the longest shortest gap; nothing at the Ninth. |
| Canon preservation | PASS | Held-Chord's three lines untouched (tested); no sanctum, sigil or mission data changed. |
| Culture depth | PASS (Quor) | A Quor measuring intervals and insisting a wreck is "a flat wreck": exact about pitch, never mystic (species card). |
| Spoiler control | PASS | All public; spoiler test green. |
| Fit in the real box | PASS | A Shoal caption captured at both sizes, clear of the HUD. |

## Decisions taken (owner may overrule)

1. **The Ninth gets nothing.** Its quiet is the point, and its People tab is the Keeper page, so a board would need a
   UI change anyway.
2. **The hum is pitched at 432 Hz**, the pitch painted on the Ninth's east beam, so the Shoal and the sanctum sound
   like one place.

## Not verified

- By ear (renders in `docs/testing/evidence/m7-world-05/sound/`), on a phone, with players.
