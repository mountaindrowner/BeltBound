# Deep Core, with clue M5 (M7-WORLD-07, phase D batch Pale)

Branch `m7-world-07`. The Procession's heart: the black nucleus venting ice in slow jets, the frozen hulls of earlier
expeditions on its horizon, and the Hollow something large keeps clear. Chapter 5.1 ends here (read Hesper Long's old
marker, plant a new tag). The quietest place in Pale, and where clue M5 sits. Candidate until the owner approves it.
Additive only (schema 37). Words: `narrative/passes/2026-12-23-world-07-words.md`. Evidence:
`docs/testing/evidence/m7-world-07/` (M5 toast and Journal > Messages). Tests: `tests/integration/world-07-life.test.ts`,
the M5 terms in `tests/unit/spoiler-gates.test.ts`.

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Radio captions | In flight in the Deep Core ("Open channel", "Red Wake channel"), three chances in four quiet (`radioPace` quietShare 3, the Armada's pace), cooldowns 40-50 minutes | 3: 1 any time (on the beat), 1 once the Overreach is charted, 1 Red Wake during the event |
| Signature sound | Open flight in the sector: a core vent's jet, ice groaning; 35-100 s apart, level 0.38 (the lowest and sparsest in Pale) | 2 synthesized cues |
| Clue M5 | Chapter 5.1's core stage (`mission.ch5.tail-of-the-giant`, stage `core`): PIP, once a save, at the First Haul's bins or, as the fallback, when the tag goes in; voiced; in Journal > Messages | 1 clue in 2 tellings (6 lines of text each) |
| Port board, hails | None: no station | 0 |
| Inspectable history | None new: the sector already has eleven (the old marker, the First Haul, the ice tender, five shed plates, the sounding rod, the Overreach) | 0 |

### Clue M5 (`PALE_CLUE`, `src/application/event-news.ts`)

At the First Haul's bins (the core stage's optional `cache` objective), if the core stage is not yet complete:

> Bins aboard. Her cutter logged the same beat, forty years ago.
> The core vents on a beat. The ice rings a second before every jet.
> Here that has a reason: pressure.
> Our core at the home rock. Tikk's gauge. The Ninth Hour. Each answered first… and nothing was pushing.
> The Choir hears the core sing before it breathes. My instruments read strain. Neither is wrong.
> I have moved the old text from the Armada out of mythology. Into unexplained. A smaller drawer.

Fallback, when the core stage completes (the tag planted) and the bins were not salvaged: the same, opening "Tag
planted. I read the core as it went in." instead of the bins line.

Toast "PIP: the core keeps time · logged", category discovery, 2.6 s after the salvage (bins) or 4.2 s after the
stage's own news (tag), so it comes after Nim and Tave's call. Clips `audio/voice/clean/pipnews.pale-clue-bins.mp3`
(28.8 s) and `pipnews.pale-clue-tag.mp3` (27.9 s), Kokoro offline, Whisper WER 4.9% and 3.7%.

**Once a save, with no flag or save field.** Both tellings are worked out from the state after the batch and its events
(`paleClue`): the bins tell it only while the core stage is still open; the tag tells it only if the bins were not
salvaged by then. Each act happens once a save (a landmark is salvaged once; the core stage completes once), and the two
exclude each other, so the clue is told exactly once whatever the order, and a fresh reader after a load decides the
same way. Missing the optional bins never loses it. Salvaging the bins after the core stage (in the report stage or
after the mission) says nothing. A save from an older build already past the core stage never hears it (as M1 to M3).

**What it does (ledger §3).** It answers a question M1 to M3 left open: those early readings had no cause; this one has
one (pressure), so the pattern now has a natural example to measure against. It sharpens another: the Choir's reading
and the instruments describe the same second differently, and PIP keeps both. PIP takes the Armada's text seriously: he
moves it out of mythology. No quotation, no author, no age, no "manuscript" (that word stays M3's alone, by test), no
Meridian, no magic or affinity.

### The first made ship kept (`FIRST_SHIP_KEPT`, the Comet Approach beat in 5.3)

Taken from World Bible PR-07 and placed on From Rock to Ship's `fate` stage, `keep` route only (the made hull flown out
of the hangar; the sell route has Ivo's own line and nothing more):

> Registration complete. The registry calls it yours.
> I have retained the Kestrel's maintenance history. For comparative purposes.
> Oldest entry, taped inside the manual: hit it on the left, by the dent.
> This one has no entries yet. I have opened a page.

8.6 s after the route (after "Mission complete" and Ivo's call at 4.6 s), voiced (`pipnews.first-ship-kept`, 16.3 s,
Whisper WER 0%), in Journal > Messages. "Hit it on the left, by the dent" is the previous owner's note already in Brrk's
first contact. Once a save (the route is taken once).

## Location worksheet (Living World Template §5)

```yaml
id: sector.pale.deep-core
name: Deep Core
status: PROPOSED (candidate text and sound; owner review pending)
scope: sector (no station)
parent_location: Pale (system.pale)
identity_one_sentence: The comet's heart keeps time; everyone who came here before stopped.
primary_function: chapter 5.1's goal (the old marker, the new tag), the richest rock in Pale, the Hollow
why_here: the nucleus
who_built_it: nobody; earlier expeditions left their hulls and a marker
current_operators: none; a few core miners, the Red Wake working the far side of the Hollow
inhabitants_and_visitors: core miners and Red Wake crews (radio only)
physical_conditions: the nucleus fills the sky; slow ice jets on a beat; shards from the south-west; the Hollow kept clear
resource_flows: rock and comet specimens out
magic_and_technology: the core rings a second before each jet, and here there is a reason (pressure); M5
historical_layers: [the first expedition's sounding rod, the First Haul and Hesper Long's marker (forty years ago), the ice tender that stayed, the player's tag]
visible_history: [the existing marker, wrecks and shed plates]
laws_and_customs: [work this side of the Hollow; the Choir pays for a true tag (existing)]
local_conflicts: [the Red Wake keeps its distance from the Hollow]
ordinary_day: [miners counting the vents]
local_food_entertainment_and_services: []
language_signage_and_media: [open channel, Red Wake channel]
qualia:
  dominant_feeling: awe, cold, held breath
  contrast: the haul's noise behind; a beat you can count
  visual_signature: existing deep-core art; no new art
  sound_signature: a vent's jet, ice groaning; lowest and rarest in Pale (35-100 s, 0.38)
  motion_and_rhythm: the core's beat; the radio three chances in four silent
  implied_tactile_or_other_sensory_cues: the ice ringing through the hull before a jet (in M5's words only)
  interface_feedback: the same dashed radio chip as Dock Nine; PIP's clue in his own toast
walla:
  crowd_beds: [] # none (C7)
  ambient_conversations: []
  barks: []
  announcements: []
  radio: [on-the-beat, overreach, hollow]
background_actions: []
environmental_clues: [M5 (PIP, at the bins or the tag)]
player_interactions: [read the marker, plant the tag, salvage the bins (existing mission); hear the radio and M5]
state_variants: [the Red Wake line during the event; the Overreach charted]
spoiler_gate: every ambient entry public; M5 scanned as a chapter 1 PIP line (strictest) plus its own test
unknowns: [a sound of the core's beat itself (the vent cue is random, not on a beat); the Choir's own words for the reading (only the route reading notice and sang-twice)]
dependencies: [content/ambience.json (3 radio, 1 pool, radioPace), content/audio.json (2 cues), src/application/event-news.ts (PALE_CLUE, FIRST_SHIP_KEPT, paleClue), src/application/pip-voice.ts (3 PIP lines)]
asset_and_implementation_notes: no new art, no PixelLab; two synthesized cues; three PIP clips rendered offline with the local Kokoro pipeline
acceptance_checks: [see below]
```

## Acceptance (as the pilots)

| Test | Result | How |
|---|---|---|
| Canon and progress preservation | PASS | Additive: 3 radio entries, 1 pool, a radio pace, 2 news lines; no mission, objective, reward, route or save change. |
| Plot causality | PASS | M5 sits on the player's own act (the bins or the tag) on every path of the core stage, once. |
| Fallback | PASS | Tested: bins first, tag first, bins before the core stage, bins after it, after a save and load. |
| Spoiler control | PASS | Spoiler test green; M5 has no "manuscript", quotation, Meridian or magic (test). |
| Quiet place kept quiet | PASS | No board, no talk; three chances in four silent; the sparsest sound in Pale. |
| No required cue in ambience | PASS | The safe channel and shard direction stay Auntie Ool's; M5 is not required to finish anything. |

## Decisions taken (owner may overrule)

1. **M5 has two tellings** with one body, so the first line always says what just happened (the bins, or the tag);
   both voiced.
2. **M5 does not say "manuscript"**: the spoiler test keeps that word to M3's one line, and PIP's "the old text from
   the Armada" points back to it plainly.
3. **The Kestrel beat is on the keep route only.** Selling the made hull is not keeping a page for it.

## Not verified

- By ear (nobody has listened to the clips or the cues; Whisper only checks intelligibility), on a phone, with players.
