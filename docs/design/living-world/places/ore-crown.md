# Ore Crown and Crown Watch (M7-WORLD-06)

Branch `m7-world-06`. Phase D (World Bible 2.0 §7.3), Kepler batch: a rich rock nobody has been allowed to dig, a
Union claims office on a stake rock, and the workers who wait on the paperwork. Chapter 4's clue M4 is placed here.
Candidate text and sound until the owner approves it. Additive only: no mission, objective, reward, economy, route,
encounter or save change (schema 37).

Words, jokes and diagnosis: `narrative/passes/2026-12-23-world-06-words.md`. Evidence:
`docs/testing/evidence/m7-world-06/`. Tests: `tests/integration/kepler-life.test.ts`, `tests/integration/chapter4.test.ts`.

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Port board: notices | Docked at Crown Watch, People tab, under Banda, Ivo, Pell, Zekk: two a visit | 7 (4 during the dispute, 3 after; each pair swaps on its milestone) |
| Port board: overheard exchange | Same column, OVERHEARD: one a visit | 10 (2 always, 8 tied to the chapter's state) |
| Radio captions | In flight in Ore Crown; default pace | 5 (1 always, 4 tied to state) |
| Signature sound | Open flight at Ore Crown: the Crown ringing at three pitches (Pell's "ringing"), a filing beacon's pip; 25-70 s apart, level 0.45 (the sparest of the three) | 2 synthesized cues (new) |
| Berth hails | Banda's hails already wired (M7-STATION-01); unchanged | 0 new |
| Inspectable history | None added: the union stake, the Helix stake, the survey camp, the third filing and two more are already charted | 0 new |
| Clue M4 | PIP, voiced, in the message log (Discovery): at the survey camp during 4.1, or from Banda's copy when the deed is registered | 1 clue, 2 readings |

The place follows the chapter. During the dispute (`deed.registered` not set): layered claim stamps, the crew list with
eleven-year-old names, the beacon duty, "who signs the next contract", which stamp goes on top, two filing beacons
talking past each other on the radio. After registration: the stamps settle (nobody takes the old ones off), the crew
list asks who is hiring, the old beacons are still up, a drill eleven years in its box. Stores: empty shelves until
`supply.delivered`, full after (the clerk counts them). The Crownbreaker on the commons (`kepler.kade` until
`crown.secure`): a tenth of every ton, a Red Wake picket writing names down. After `crown.secure`, on every route:
"He keeps his word. Even the expensive ones."

### Kade's costly agreement

Kade already keeps a costly agreement in the existing scenes on every route (the hearing's `deal`, the held claim, and
`dialogue.kade.after-crownbreaker`: "I keep my word… no toll on the Crown, not from me and not from my crews"). No scene
was changed. The world now notices it twice, after `crown.secure` only: Crown Watch's miners (`ambience.crown.kept-word`)
and Helix Security in Narrow Crossing ("Their captain called them in").

## Clue M4: three plans for one ring

`CROWN_CLUE` in `src/application/event-news.ts`. PROPOSED (CANON_LEDGER §3).

- **What it says.** The old survey camp's work log (Zekk: forty hours, by a surveyor who belonged to neither side;
  Pell: the only real work log anyone made here, mostly about the ringing) holds three sets of survey orders. All three
  also cover the Gate of Record: the Union's as public works, Helix's as a licensed network, the surveyor's defunct
  company's as salvage. "One ring. Three plans. None carried out." Then, separately, Helix asks for the Ninth Hour's
  handshake log, only the page with the timestamps: one faction taking notice of the captain's way with Meridian
  devices, once.
- **Where (optional).** Salvaging `landmark.surveyors-camp` while `mission.ch4.ore-crown-dispute` is under way. Optional
  on the work, buy and standing routes; part of the arbiter's route (`walk-camp`). PIP reads it 3.4 s after the salvage
  news.
- **Fallback (required beat).** The `register` stage of 4.1, which every route passes exactly once: if the camp was not
  salvaged, Banda's deed file holds a copy of the camp's log, and PIP reads it 5.4 s after the registration news (after
  "Incoming transmission: PIP").
- **Once a save, no new state.** The two exclude each other by the landmark's existing `salvaged.` flag; the camp
  reading needs 4.1 active, and registration ends 4.1. Edge: an old save that salvaged the camp on an earlier build and
  has not registered yet never hears it (as M2's old-save edge).
- **Voiced.** Both readings rendered offline with the repo's local Kokoro pipeline, the same tool, model and cast as
  M1 to M3 (`audio/provenance/voice.m5-voice-03.md`); Whisper word error 11.1% and 7.3%; nobody has listened.
- **Spoilers.** No Earth, ancestry, seeding, manuscript or prophecy; "Meridian" appears only as the ring's name.

## Location worksheet (Living World Template §5)

```yaml
id: station.kepler.crown-watch
name: Crown Watch (Ore Crown)
status: PROPOSED (candidate text and sound; owner review pending)
scope: the station and its sector (sector.kepler.ore-crown); radio in the sector
parent_location: Kepler system (system.kepler)
identity_one_sentence: A Union claims office on a stake rock, watching a rich rock that eleven years of filings have kept anyone from digging.
primary_function: claims registry (filing K-114), stores, the crew list; Banda's window
why_here: the Ore Crown, rich and contested, filed by the Union, by Helix a day earlier, and by a company that no longer exists
who_built_it: the Union of Free Miners, as a claims post
current_operators: the Union claims office, Crown Watch stores, the miners themselves
inhabitants_and_visitors: miners old and young, dock hands, claims clerks, the station cook, residents with brothers on the rock, haulers; Banda, Ivo, Pell Achterberg, Zekk-of-Nine and Kade as contacts
physical_conditions: a stake rock with two hangar bays, the Shelf Berth and the Far Clamp; filing beacons; the Crown rings when pinged
resource_flows: none out until the deed; plate and fuel in after the supply line (shelves fill, existing port art)
magic_and_technology: survey scanners; the Crown's three-note ring is a known fact, not a mystery
historical_layers: [the third filing (a defunct company), the survey teams' shared camp, the Union and Helix stakes, the deed]
visible_history: [layered stamps on the claim notice, the old crew list, the old beacons left up, the camp's work log]
laws_and_customs: [first filed goes on the bottom, neatly; a beacon dark a full day is a lapse filing; you write down who asked]
local_conflicts: [whose stamp is on top; who takes the old beacons down; who hires]
ordinary_day: [checking the beacon lamp, asking the stores anyway, sending the kids' supplies if the route holds]
local_food_entertainment_and_services: [the station cook, a kettle borrowed by someone at Customs]
language_signage_and_media: [claims, stores, work and duty notices; the miners' channel, the beacons, the Red Wake channel]
qualia:
  dominant_feeling: patient, stuck, then cautiously working
  contrast: a rich rock against empty shelves
  visual_signature: the stake rock, beacons, the shelves (existing port)
  sound_signature: the Crown's three-note ring, a beacon pip; long quiet
  motion_and_rhythm: waiting, then the first digging
  implied_tactile_or_other_sensory_cues: ink stamps layered thick, a drill still in its box
  interface_feedback: the dashed ochre board and radio cards; the M4 toast and message
walla:
  crowd_beds: []
  ambient_conversations: [next-contract, my-brother, which-stamp, kids-supplies, empty-shelves, rings, old-beacons, no-wait, tenth, kept-word]
  barks: []
  announcements: [stamps, stamps-settled, stores-empty, stores-full, crew-list, crew-list-after, beacon-duty]
  radio: [two-beacons, coolant, picket, drill, kettle]
background_actions: [shelves fill after 4.2 and the beacon's rhythm changes after 4.1 (existing port)]
environmental_clues: [M4 at the survey camp (optional) or registration (fallback); ambience carries none of it]
player_interactions: [read the board, hear the radio, salvage the camp, hear M4 once]
state_variants: [dispute / registered; empty / full stores; Kade on the commons / his word kept]
spoiler_gate: every ambient entry public, minChapter 4; M4 scanned by the spoiler test like every news line
unknowns: [CW-02..06 scene pairs that need named workers; a beacon rhythm cue tied to the port's own change after 4.1]
dependencies: [content/ambience.json, content/audio.json (two ambient cues), src/application/event-news.ts (CROWN_CLUE), src/application/pip-voice.ts, two PIP clips]
asset_and_implementation_notes: no new art, no PixelLab; two PIP clips rendered offline with Kokoro
acceptance_checks: [kepler-life and chapter4 tests: M4 at the camp, fallback at registration on every route, once a save across save and load; board variants by state]
```

## Decisions taken (owner may overrule)

- M4 is placed on the survey camp (it is already "the only real record anyone made here") with registration as the
  fallback, because the camp is optional on three of the four routes.
- Helix's interest in the captain is a single request for one page of timestamps, inside the same news line. That is
  the "sparingly" in Creative Directions; nothing follows from it yet.
- No new landmark and no new save field.

## Not verified

No human play or listening; no phone. Nobody has listened to the two M4 clips.
