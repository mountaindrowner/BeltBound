# Pilot 3: The Broken Armada (M7-WORLD-04)

Branch `m7-world-armada`. The third environmental pilot (World Bible 2.0 §7.3 phase B, CAMPAIGN_MAP chapter 3): a
graveyard that is silent first, with sparse expedition radio, wrecks that show a network failure rather than a battle,
and the third quiet anomaly at the Ninth Hour. Everything here is candidate text and candidate sound until the owner
approves it. Additive only: no gameplay, economy, mission, reward or save change (schema 35).

Format: `../AMBIENCE_FORMAT.md` (new: "A sector's radio pace"). Words, jokes and diagnosis:
`narrative/passes/2026-12-12-armada-living-words.md`. Evidence: `docs/testing/evidence/m7-world-armada/` (tool
`tools/qa/m7-world-04-capture.ts`). Tests: `tests/integration/armada-life.test.ts`, the Armada clue in
`tests/integration/chapter3.test.ts`, the manuscript term in `tests/unit/spoiler-gates.test.ts`.

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Radio captions | In flight in the Armada sector, chapter 3 on, only once the expedition is on (flag `credentials.offered`): a chip with its source label, 45-120 s between chances, about three chances in four quiet (`radioPace` quietShare 3; Dock Nine keeps 1 in 2) | 5 lines: 3 salvor exchanges ("Open channel"), 1 Red Wake picket (only while Kade's crew is out and not fought), 1 Union marker recording (only after the marker is charted) |
| Overheard talk, notices | None, on purpose: the Armada has no port and no crowd | 0 |
| Environmental evidence | Three dead hulls, no salvage, charted by the passive scanner, read on the target details and the map | 3 landmarks |
| Signature sound | Open flight in the Armada: hull creak, hull tick, an isolated sensor ping; one at a time, 30-95 s apart, level 0.4 (Dock Nine: 14-40 s, 0.55); stops near any fight like Dock Nine's | 3 synthesized cues |
| Clue M3 | The Ninth Hour's handshake stage (`mission.ch3.broken-armada`, stage `handshake`): PIP, once, 4.2 s after the stage's own news, voiced, in Journal > Messages | 1 line (5 lines of text) |

### The evidence wrecks (`content/sectors.json`)

| Id, name, hull | Where | Text |
|---|---|---|
| `landmark.armada.recurring-decimal` Courier Recurring Decimal (`hull.helix.tern`) | (2900, -2100), between the marker and the bow wrecks | A Combine courier, whole and cold. Its route log asks the gate for one destination every eleven minutes, until the power ran out. No chart aboard lists that destination. Neither does yours. |
| `landmark.armada.carry-the-one` Service tender Carry the One (`hull.tessel.osprey`) | (-2000, 400), west of the core | A Tessel-built service tender, panel still lit. Drive, power, seals: every reading green, every one matching your scan. Beside them, the navigation fix reads "Arrived". It has not moved. |
| `landmark.armada.partial-sum` Ore ark Partial Sum (`hull.union.titan`) | (3100, 900), south-east | A Combine ore ark. Its berth list is ticked off at the lock, berth by berth, in order, two thirds of the way down. Then the ticks stop. The bunks below the last tick are still made. |

The names follow the Armada's arithmetic naming (Sovereign Margin, Long Division, Rounding Error). Placed in patches
where the rock field never placed a rock (tested: the field is identical with and without them), more than 900 from any
other landmark, outside the core clearing, more than 1200 from Kade, clear of the gate and the waypoints.

### Clue M3 (`ARMADA_CLUE`, `src/application/event-news.ts`)

> Handshake logged. The Ninth Hour is awake.
> One thing. Its answer is stamped before our scan reached it. Before it had read a single seal. The answer first, then the question… like our core at the home rock.
> I compared its signal with my archive. I have found a partial textual match. I would prefer a better explanation.
> A digitised manuscript, filed under mythology. Older than the archive's dates for spaceflight.
> The part that matches is accurate. I dislike the implications of that sentence.

Toast: "PIP: the tender answered first · logged". Clip `audio/voice/clean/pipnews.armada-clue.mp3` (29.8 s, Kokoro
offline, Whisper WER 4.8%). It rides on `MissionStageCompleted` for the handshake stage, which every Kade route reaches
exactly once (fight, negotiate, bypass), so no flag or save field is needed.

## Location worksheet (Living World Template §5)

```yaml
id: sector.drift.broken-armada
name: The Broken Armada
status: PROPOSED (candidate text and sound; owner review pending)
scope: sector (no station, no port)
parent_location: the Drift (system.drift)
identity_one_sentence: A fleet that stopped in the middle of a sentence, and still sounds like it.
primary_function: salvage field and the chapter 3 expedition to wake the Ninth Hour
why_here: the fleet stopped here; nobody agrees why (the evidence says the network failed, not the guns)
who_built_it: the hulls are Combine, Tessel and Union build; nobody built the graveyard
current_operators: none; salvors work it, the Red Wake pickets it while Kade is out, the Union left a marker
inhabitants_and_visitors: salvors and their boss (radio only), Red Wake picket and officer (radio only), Captain Kade (existing contact)
physical_conditions: vacuum, cold hulls, panels still lit on some; sound only through the hull
resource_flows: salvage out (existing wrecks); nothing in
magic_and_technology: ordinary engineering that answered a question before it was asked (M3); no explanation offered
historical_layers: [the fleet underway, the stop (route logs, fixes, berth lists), the first salvage team and its marker, salvors today]
visible_history: [Recurring Decimal's route log, Carry the One's "Arrived" fix, Partial Sum's berth list, the graveyard marker]
laws_and_customs: [salvors count before they go in; nobody goes through a gap first; the marker's advice]
local_conflicts: [the Red Wake's picket and its captain's count; Kade's routes (existing)]
ordinary_day: [salvors counting hulls, a picket logging nothing]
local_food_entertainment_and_services: [] # none: nobody lives here
language_signage_and_media: [open channel, Red Wake channel, the Union marker's recording]
qualia:
  dominant_feeling: silent, orderly, wrong
  contrast: Dock Nine's warm traffic against long silence; correct readings beside an impossible fix
  visual_signature: existing wreck art, tinted dead; no new art
  sound_signature: hull creak, hull tick, a lone sensor ping; long gaps, low
  motion_and_rhythm: still; nothing scheduled
  implied_tactile_or_other_sensory_cues: made bunks, full tool racks, a lit panel
  interface_feedback: the same dashed radio chip as Dock Nine (never PIP's teal); PIP's clue in his own toast
walla:
  crowd_beds: [] # none (CANON_LEDGER C7)
  ambient_conversations: []
  barks: []
  announcements: []
  radio: [still-counting, gap, tool-racks, picket, marker]
background_actions: []
environmental_clues: [M3 at the Ninth Hour (PIP, partial textual match in a manuscript filed as mythology)]
player_interactions: [chart and read the three wrecks, hear the radio, wake the Ninth Hour (existing mission)]
state_variants: [radio only after the expedition starts; picket only while Kade is out and not fought; marker line only after the marker is charted]
spoiler_gate: "manuscript" allowed from chapter 3 in this clue only (test); "prophecy" still forbidden; no faces, Earth, place names or ancestry
unknowns: [an interior or close-up of any wreck (no art), a voiced radio (text only)]
dependencies: [content/ambience.json (radio, sound pool, radioPace), content/sectors.json (3 landmarks), content/audio.json (3 cues), src/application/event-news.ts (ARMADA_CLUE)]
asset_and_implementation_notes: no new art, no recordings, no PixelLab; three synthesized cues; one PIP clip rendered offline
acceptance_checks: [see below]
```

## Acceptance: World Bible 2.0 §7.4

| Test | Result | Evidence |
|---|---|---|
| Canon preservation | PASS | Additive: 5 radio lines, 1 sound pool, 3 new landmarks, 3 cues, 1 news line; no id removed or renamed; Kade, Vess and the mission data untouched. |
| Progress preservation | PASS | The new wrecks have no salvage or tow; the clue changes no mission, reward, flag or gate key. |
| Plot causality | PASS | M3 sits on the player's own act (the handshake scan) on every route; PIP says it and the log keeps it. |
| Historical credibility | PASS (pilot scope) | The failure is shown in objects (a route log, a fix, a berth list) and left unexplained; no date, no battle. |
| Spoiler control | PASS | Spoiler scan green; the manuscript term is chapter-gated to this one line; no quote, author, age beyond "older than the archive's dates for spaceflight". |
| Culture depth | PARTIAL | Salvors and the Red Wake are roles only; the Armada has no living culture by design. |
| Location identity | PASS (needs players) | Its own sound, pace and silence, clearly unlike Dock Nine (lower, rarer, no crowd, no board). Untested with players. |
| Walla realism | PASS | No crowd; radio captioned; one item at a time; three chances in four silent. |
| Qualia and game feel | PASS | No critical information in ambience; the sound carries none; the clue is text plus voice. |
| Pixel and mobile feasibility | PASS | Existing art and systems; phone and PC captures. Browser emulation only. |
| Accessibility | PASS | Same caption chip as Dock Nine (Text size, Ambient chatter Off/Fewer, Reduce motion); nothing audio-only. |
| Ending consistency | N/A | Endings untouched. |
| Asset provenance | PASS | Synthesized cues; PIP clip from the offline Kokoro pipeline, provenance in `audio/provenance/voice.m5-voice-03.md`. |
| Implementation integrity | PASS | One optional field in the ambience format (`radioPace`, defaults to Dock Nine's behaviour); no save change. |

## Acceptance: Worldbuilding Pass 1.1 §14 pass/fail gates

| Gate | Result | How it is held |
|---|---|---|
| No asset or progression loss | PASS | Additive; save schema 35 unchanged. |
| No broken missions | PASS | Chapter 3 integration test green on all three Kade routes, with the clue checked on each. |
| No mandatory new systems | PASS | The wrecks are optional reading; the radio can be turned off. |
| No wrong speaker, context or spoiler in chapter-state tests | PASS | Radio silent before the expedition and before chapter 3 (tested); picket gated on Kade's own flags. |
| No required cue only through audio | PASS | The sound carries no information. |
| No overlapping intelligible ambient conversations | PASS | One caption at a time, never over PIP or a toast (shared system). |
| No stale chatter after transition | PASS | Shared radio scheduler cancels on sector change. |
| No repeated exact line within its cooldown | PASS | Cooldowns 45-60 minutes, tested over an hour. |
| No unlicensed asset | PASS | Synthesized cues; offline voice. |
| No recurring speech that interrupts routine play | PASS | At most 14 captions an hour (tested), less than half of Dock Nine's rate. |

Subjective target (silent, distinct, unsettling, non-exhausting): not claimed; needs players.

## Decisions taken (owner may overrule)

1. **M3 rides on the handshake stage completing**, as a news line like M1: it reaches every route once by construction
   and touches no mission or dialogue data. Kade's routes and the Ninth Hour's own lines are unchanged.
2. **Mostly quiet radio is a per-sector setting** (`radioPace`, quietShare 3 for the Armada), not fewer chances; other
   sectors keep their pace.
3. **Vess does not chart the evidence wrecks.** Her deal charts "every hull out there worth the fuel"; these have no
   salvage, so the player finds them by flying.
4. **The marker's recording repeats its own text** ("Do not."), only after the player has charted the marker.

## Open questions for the owner

1. Should the three evidence wrecks get their own close-up art later (a lit panel, the berth list)? Suggested: no, the
   text on the target details is enough for the pilot; revisit with the bespoke art budget.

## Not verified

- On a real phone (browser emulation at 844x390 only), with players, or by ear (nobody has listened to the three cues
  or the clip; Whisper only checks intelligibility).
- The captures use the `?e2e=1` probe to skip the radio wait; the game clock is real time.
