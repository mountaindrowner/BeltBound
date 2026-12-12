# Pilot 2: Cinder (M7-WORLD-03)

Branch `m7-world-cinder`. The second of the three environmental pilots (World Bible 2.0 §7.3 phase B): an industrial
loop with the rhythm of productive work, a mixed crew, old tools kept beside new ones, and chapter 2's second instance
of the early humstone reading (clue M2). Everything here is candidate text and candidate sound until the owner approves
it. Additive only: no gameplay, economy, mission, reward or save change (schema 35). It reuses Dock Nine's system
unchanged (`../AMBIENCE_FORMAT.md`); Dock Nine's entries, pool and behaviour are untouched (tested).

Words, jokes and diagnosis: `narrative/passes/2026-12-12-cinder-living-words.md`. Evidence:
`docs/testing/evidence/m7-world-cinder/` (tool `tools/qa/m7-world-03-capture.ts`).

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Port board: notices | Docked at the Foundry Exchange, People tab, under the contacts: two a visit | 5 public |
| Port board: overheard exchange | Same column, labelled OVERHEARD: one a visit (none on Ambient chatter Off) | 8 public + 2 state variants |
| Radio captions | In flight: the Foundry Exchange (4 public + 1 state variant), the Ember Ring (1), the Slag Fields (1) | 6 public + 1 state variant |
| Inspectable history | `landmark.foundry.old-grade-board` "Old grade board" (900, -700) and `landmark.foundry.assay-mast` "Old assay mast" (-2200, 250, on the approach from the Anchor Lane): charted by the passive scanner, read on the target card and the map | 2 |
| Signature sound | Open flight in the Foundry Exchange: a motor rhythm, the ore belt, a valve, the furnace kept low; one at a time 4-15 s apart, the first 4 s after arriving; Ambience volume | 4 synthesized cues |
| Clue M2 | Tikk-of-Two's farewell at the Ember Run's fee: his line (text) 1.2 s after the conversation closes, PIP's (voiced) 5.6 s after; once a save; both in the message log (Discovery) | 2 lines |

Berth hails were not added: the Foundry's berths already hail in the translator's voice (M7-STATION-02).

State variants: some claim in Anchor has drones (after `mission.ch2.more-hands`, chapter 2+); two hulls under one
contractor's mark, the ledger's second line (after `mission.ch2.second-seat`, overheard and radio). The second captain
is treated as a milestone: the port notices it only once it is true, in passing, without naming the player.

Quiet: the radio leaves about half its opportunities silent and the Ember Ring and Slag Fields have one line each on
long cooldowns; "Fewer" thins talk and radio further; the place sound stops docked, in conversation and near a fight.

## Location worksheet (Living World Template §5)

```yaml
id: station.cinder.foundry-exchange
name: Foundry Exchange (Cinder)
status: PROPOSED (candidate text and sound; owner review pending)
scope: the station and its sector (sector.cinder.foundry-exchange), with radio in sector.cinder.ember-ring and sector.cinder.slag-fields
parent_location: Cinder system (system.cinder)
identity_one_sentence: The Klykk Mutual's smelter exchange, where the red system's ore is weighed three times and poured on the count.
primary_function: ore market, smelting (the great crucible), contracts, stores and hangar; Tikk-of-Two's crucible office
why_here: beside the Ember Ring's rich copper and the Slag Fields' iron; lanes to Anchor and (licensed) Kepler
who_built_it: the Klykk Mutual (three-armed port, hex pods in threes); rebuilt once (the cold crucible was cut loose then)
current_operators: the Klykk Mutual (crucible office, assay office, stores, traffic, intake)
inhabitants_and_visitors: smelter hands, furnace operators, assay clerks, apprentices, a Quor tuner, Klykk weighers, tally clerks and pod hands, hauler crews; Tikk-of-Two as a contact
physical_conditions: pressurised port around a domed crucible; a red star; heat vents in the Ember Ring; slag heaps next door
resource_flows: copper and ferrite in by the shipload and through the Hopper; plate out; the Ember Run's copper (chapter 2)
magic_and_technology: humstone gauges calibrated by hand against the assay office's own weights; Quor tuning forks before the gauges
historical_layers: [the first grade board and the Quor assay mast, the rebuild (cold crucible), today's tally board and digital gauges]
visible_history: [Old grade board (painted wrong, corrected in red, the old marks left, still used to teach), Old assay mast (Quor fork beside a digital gauge, both logged), the old grade chart kept beside the new one, the older safety sign under the newer]
laws_and_customs: [weighed three times, once per arm; everything counted in threes; debts as relationships or settled by choice; stand clear of the pour]
local_conflicts: [small: a batch graded under because of a label, who takes the extra shift, half a shift invoiced]
ordinary_day: [shift swaps, maintenance after the shift, pours marked on the tally, batches graded after the test]
local_food_entertainment_and_services: [meals in "the other room", the kitchen a hauler crew calls ahead to, the stores desk's gloves]
language_signage_and_media: [port board notices from the crucible office, assay office and the Mutual; Exchange intake, traffic and furnace deck on the radio; Clicktrade chatter (existing)]
qualia:
  dominant_feeling: productive, rhythmic, competent
  contrast: furnace colour against cool readouts; the motor's beat against long quiet gaps
  visual_signature: the domed crucible pouring, the tally board in threes, the ore belt, the Hopper (existing art)
  sound_signature: a regular motor rhythm, the belt's rollers, a valve, the furnace low; never unbroken
  motion_and_rhythm: steady, repeating with variation (four cues, random gaps)
  implied_tactile_or_other_sensory_cues: heat, gloves in threes, a pry bar on loan
  interface_feedback: the same dashed ochre board and radio cards as Dock Nine
walla:
  crowd_beds: [] # no airborne crowd in vacuum (CANON_LEDGER C7)
  ambient_conversations: [extra-shift, batch-label, meal-outside, older-furnace, reading-first, old-manual, bring-it-back, half-a-shift, drones-somewhere, second-line]
  barks: []
  announcements: [maintenance, grade-chart, two-signs, shift-swap, calibration]
  radio: [batch-received, hopper, tally, kitchen, second-hull, ember-heat, strongboxes]
background_actions: [furnace pours, the tally counts, the belt runs, tugs and claws at the berths (src/render/station-life.ts, existing)]
environmental_clues: [M2 at Tikk's farewell (directly delivered); the calibration notice and the assay mast reinforce it optionally]
player_interactions: [read the board, chart and read two landmarks, hear the radio, hear the clue once]
state_variants: [ch2+ drones somewhere in Anchor, after Second Seat the second line (talk and radio)]
spoiler_gate: every Cinder entry is public; the spoiler test scans all text, Tikk's clue line included
unknowns: [a Quor technician's own anomaly (World Bible 4.1 scene pair, second half) needs a named Quor; Klykk translator garble for ambient Klykk (kept plain); Ember Ring and Slag Fields sound pools]
dependencies: [content/ambience.json, content/sectors.json (two landmarks), content/audio.json (four ambient cues), src/application/event-news.ts (CINDER_CLUE)]
asset_and_implementation_notes: no new art (existing sprites: Union solar array as the board, Farwatch buoy as the mast), no recordings, no PixelLab; four synthesized cues; one PIP clip rendered offline
acceptance_checks: [see below]
```

## Clue M2

| | |
|---|---|
| Hook | `dialogue.tikk.ember-run`, node `bye`, choice "Klik-klik." (the only reply; it closes the conversation). Both Ember Run routes reach `bye` through the fee (`tools`), which sets `ember.paid`; after that the conversation opens on `after`, so `bye` is reached once a save. `EventNews` also checks the node had not paid out before (`resolvedChoices`), so a replay says nothing. Existing events only (`ChoiceResolved`); no flag, no save field. |
| Tikk (text) | "One more count. / Three pours this cycle, my crucible's [[HUMSTONE]] gauge read a second before the metal moved. All three times, your ship was in my lane. The other pours: on time. / I have filed it under favours. The stone owes me an explanation." |
| PIP (voiced) | "Hollow-17 did that too. Our core's [[HUMSTONE]] went sharp a second before the claim beacon came on. I called it calibration. / Tikk's gauge is Klykk, calibrated by hand. Nothing to do with ours… and it saw the same second. Near us. / Nothing is broken. I checked. Second entry, logged." |
| Stands alone | PIP says what happened at Hollow-17, so a save that never heard M1 (past the home claim before M7-WORLD-02) still gets the whole fact. |
| Not | dangerous, a failure, a mechanic, a reward, a flag, or a word about magic, affinity, the captain, Meridian or anything older (spoiler test). |
| Edge | A save loaded at the farewell still hears it (a fresh reader). A save already past the Ember Run never hears it (like M1; chapter 3's M3 carries the thread). |

## Acceptance: World Bible 2.0 §7.4

| Test | Result | Evidence |
|---|---|---|
| Canon preservation | PASS | Additive: new entries, two new landmarks, four new cues, one news constant; no id removed or renamed; Tikk's dialogue, missions and berths untouched. |
| Progress preservation | PASS | No loss, reset or confiscation; the clue changes no mission, reward or flag (`tests/integration/cinder-life.test.ts`). |
| Plot causality | PASS | M2 sits on the player's own act (closing the Ember Run with Tikk), said directly by Tikk and PIP, kept in the log; it answers M1 a little (another people's instruments) and sharpens it (near the ship). |
| Historical credibility | PASS (pilot scope) | History in objects and habits: the corrected grade board, the Quor fork beside a gauge, two safety signs, the old manual kept in the drawer, the older furnace; Klykk and Quor history, none of it Meridian. |
| Spoiler control | PASS | `tests/unit/spoiler-gates.test.ts`: no author-only term in any text (Tikk's line added to the scan); an M2 check of its own. |
| Culture depth | PASS (Klykk, Quor) | Klykk pair varied from Dock Nine's (a loan returned in person vs half a shift invoiced out of respect); Klykk exactness at lunch; a Quor tuner teaching "the reading first"; humans picking up counting. |
| Location identity | PASS (needs players) | Counting in threes, the Hopper's arms, the pour and tally on the radio, its own rhythm sound; nothing of it would fit Dock Nine. Players naming it by sound is untested. |
| Walla realism | PASS | No crowd bed in vacuum; talk is text docked; radio captioned; one item at a time; most lines not about the player. |
| Qualia and game feel | PASS | Rhythm with variation and long gaps (no unbroken clanging); low end kept modest (the deepest tone 84 Hz at low gain, the furnace low-passed and the quietest cue); nothing required in ambience. |
| Pixel and mobile feasibility | PASS | Existing art and systems; phone and PC captures. Browser emulation only, not a device. |
| Accessibility | PASS | Captions 5-9 s, Text size respected, Ambient chatter Off/Fewer; the clue is text plus voice; the place sound carries no information. |
| Ending consistency | N/A | Endings untouched. |
| Asset provenance | PASS | Synthesized cues (no samples); PIP clip from the offline Kokoro pipeline, provenance in `audio/provenance/voice.m5-voice-03.md`. |
| Implementation integrity | PASS | Dock Nine unchanged (tested); no save change; captions cancelled on a sector change (shared system). |

## Acceptance: Worldbuilding Pass 1.1 §14 pass/fail gates

| Gate | Result | How it is held |
|---|---|---|
| No asset or progression loss | PASS | Additive; save schema 35 unchanged. |
| No broken missions | PASS | No mission or dialogue data touched; the hook only reads the existing farewell. Full suite: see Not verified. |
| No mandatory new systems | PASS | No new system: Dock Nine's ambience format, picker, board, radio and pool, used as they are. |
| No wrong speaker, context or spoiler in chapter-state tests | PASS | Roles only (loader); variants gated and tested per milestone; Tikk speaks only in his own office at his own contract. |
| No required cue only through audio | PASS | The place sound carries no information; the clue is in toasts and the log, PIP's half also voiced. |
| No overlapping intelligible ambient conversations | PASS | One exchange a pick; one caption at a time; the clue's two lines 4.4 s apart. |
| No stale chatter after transition | PASS | Shared system (sector change cancels; board per dock visit). |
| No repeated exact line within its cooldown | PASS | Shared cooldowns and ring; Cinder radio over an hour tested Cinder-only. |
| No unlicensed asset | PASS | Synthesized cues; offline voice with recorded provenance. |
| No recurring speech that interrupts routine play | PASS | Radio waits for a free moment; the clue fires once, after the conversation closes. |

Subjective target (inhabited, distinct, non-exhausting): not claimed; needs players (World Bible 7.3 phase E).

## Decisions taken (owner may overrule)

1. **M2 rides on Tikk's farewell** at the close of the Ember Run (once a save by the conversation's own design), not on
   selling, the Hopper or the first meeting (repeats or too early), and not on the mission's completion toast (it shares
   those seconds with "Mission complete" and Mara's call).
2. **Tikk's half is a text line (toast and log), not a new dialogue node.** A new node would change a mission
   conversation and need a new Tikk clip; text follows the hail rule (CANON_LEDGER C8). PIP's half is voiced, as M1.
3. **Ambient Klykk speak plainly**, as Klykk do after the translator is fixed (Tikk's own lines); the translator's
   bracketed capitals stay on the berth hails, where they already are.
4. **The Ember Ring and the Slag Fields get one radio line each and no sound pool**: Cinder's identity is the
   Foundry; the vents and the heaps stay quiet places.
5. **The sound's first cue comes 4 s after arriving** (pool gap 4-15 s, under the shared rule that the first cue
   comes after the smaller of 8 s and the pool's shortest gap), so Cinder is heard as itself within five seconds.

## Open questions for the owner

1. Should Tikk say the M2 line in his own voice (a new last page in his Ember Run conversation, voiced), instead of a
   text line after it? Suggested: no for now; keep the text line and voice it with the next Tikk batch if you like it.
2. Is the Quor tuner at the Foundry's gauges right for Cinder, or should Quor stay with the wizard houses and the
   Choir? Suggested: keep it (World Bible 4.1 puts Quor at inspection benches; it is one unnamed role).

## Not verified

- On a real phone (browser emulation only), with players (location identity, repetition over 30 minutes), or by ear:
  nobody has listened to the four cues or the PIP clip (Whisper heard the clip at 8% word error).
- The capture's clock is real time; the radio wait was skipped through the `?e2e=1` probe.
