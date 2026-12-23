# Comet Approach and Procession Watch (M7-WORLD-07, phase D batch Pale)

Branch `m7-world-07`. The Choir of Routes' comet watch on the edge of the Procession's coma: a pier station that comes
alive once every forty years, when the comet comes close and every crew in the Reach comes home to haul it. Chapter 5
happens here. This card covers the sector and its port together (Procession Watch is the sector's only station).
Candidate until the owner approves it. Additive only (schema 37). Words:
`narrative/passes/2026-12-23-world-07-words.md`. Evidence: `docs/testing/evidence/m7-world-07/` (tool
`tools/qa/m7-world-07-capture.ts`). Tests: `tests/integration/world-07-life.test.ts`,
`tests/integration/procession-watch-port.test.ts`.

## What shipped

| Channel | Where the player meets it | Count |
|---|---|---|
| Berth hails | Docking at any of the nine berths: Rill sings the way in, then "That one's free. The catchy ones cost." Toast: "Rill (sung): Nose to the tip." (piers), "Keep to the line." (First and Second in Line), "Nose down to the sac." (The Long Line); the whole line in the log, once a visit, as the docking starts | 9 (three drafted songs, the pier named) |
| Port board: notices | Docked, People tab: two a visit | 3 during the event (loading slots, spare bunks, travel cover) + 1 after it (slots closed, the after-state variant of loading slots) + 2 any time = 6 |
| Port board: overheard | Same column, labelled OVERHEARD: one a visit (none on Ambient chatter Off) | 5 during the event + 1 during the haul + 2 after + 2 any time = 10 |
| Radio captions | In flight in Comet Approach ("Watch traffic", "Open channel", "Choir lamp crew", "Red Wake channel"), default pace, cooldowns 15-40 minutes | 8: 3 during the event, 1 during the haul, 1 after, 1 once the core is tagged, 1 once the Long Winter is charted, 1 any time |
| Inspectable history | `landmark.procession-watch.third-verse` "Choir tender Third Verse" (-3300, 300), on the west approach between the Drift Lane and the Watch, no salvage | 1 |
| Signature sound | Open flight in the sector: a tender passing, the lane beacon's song, ice ticking on the hull; 16-45 s apart, level 0.5 | 3 synthesized cues |

All entries are chapter 5 on (`minChapter` 5). "During the event" means chapter 5 under way and A Thousand Tons not yet
done (`notMissions: [mission.ch5.thousand-tons]`); "the haul" adds Tail of the Giant done; "after" is A Thousand Tons
done. None names the player. The core-tag radio line ("New tag on the core. Singing.") is heard by the crowd, not about
the captain.

### The hails (existing drafted content, wired first)

From `narrative/passes/2026-12-10-station-batch-5-words.md` (M7-STATION-05), Rill, sung on the pier beacon. Wired as
Banda's, Varga's and Sorrel's (text on each berth's `hail`, no voice): "Rill (sung): “Pier 3, slow, and nose to the tip,
the clamp does the holding, you just fly the ship.” That one's free. The catchy ones cost." The draft's two musical lines
join with a comma (the log shows a hail as one line); the berth's own name stands for `{berth}`; the after line follows
every song, as drafted. The pier hails run to 139 characters and the Long Line's to 144, over the old 120 limit for a
berth hail: the limit is now 160, like the sanctum and patrol hails (`src/content/load.ts`; the log holds 600, the toast
shows the short form).

## Location worksheet (Living World Template §5)

```yaml
id: sector.pale.comet-approach
name: Comet Approach (with Procession Watch, station.pale.procession-watch)
status: PROPOSED (candidate text and sound; owner review pending)
scope: sector and its only station
parent_location: Pale (system.pale)
identity_one_sentence: A harbour that waits forty years for one week, and then has no spare bunk.
primary_function: the Choir of Routes' comet watch; chapter 5's port (Rill, Auntie Ool, the Great Haul launch); Pale's crossroads (Drift, Kepler, Nacre lanes and the Tail Field gate)
why_here: the nearest calm water to the Procession's path; the Choir sings the lanes home from here
who_built_it: the Choir of Routes (Nimbri), a pier station with beacons and a mast
current_operators: the Watch harbour office and housing desk, the Choir's lamp crew and route readers, Rill (beacon keeper)
inhabitants_and_visitors: Watch residents, returning haulers and tender crews, pier hands, stall keepers, first-time visitors and the ones who came last passage, a Klykk escort clerk, Ool navigators, a Helix surveyor, Eidu pair-craft (Nim and Tave's kind); Rill and Auntie Ool (existing contacts)
physical_conditions: the outer coma; ice shelves calving off the comet; cold blue light
resource_flows: the haul's ice and xenon in; crews, tenders and families in for the passage and out after it
magic_and_technology: the Choir reads routes by song; the instruments read the same water as numbers (both kept, see M5 in deep-core.md)
historical_layers: [the first comet watch (the old watch array), past passages' crews and their marks, the last passage forty years ago (the lamp still lit, the slots board painted over), this passage]
visible_history: [Third Verse's painted hull, the procession lamp, the Long Winter (existing), the loading-slots board painted over the last one, a crate from two passages back]
laws_and_customs: [the Choir sings ships in, and back; a new lamp is hung beside the old one, never in place of it; returning crews bring the same dents, not always the same tender; bunks are shared and the desk watches for whoever you are waiting for]
local_conflicts: [small: loading slots and queues, hot meals sold out, the Red Wake picking at the shelves]
ordinary_day: [during: slots, queues, bunks two to a cabin, reunions on the piers; after: quiet, the board left up, people saving seats for next passage]
local_food_entertainment_and_services: [hot-meal stalls by the loaders, the lantern hall's bunks, Eidu travel cover, the lost-and-found at the pier office]
language_signage_and_media: [harbour office, housing desk and pier office notices, the Choir's route reading, Watch traffic, Choir lamp crew, open channel]
qualia:
  dominant_feeling: homecoming; crowded and warm against the cold; then quiet
  contrast: forty years of waiting against one busy week; the Choir's song against the gauge
  visual_signature: the pier station and its nine berths (existing art), Third Verse's layered marks (text)
  sound_signature: a tender passing, the beacon's song, ice ticking; brighter and busier than the Tail or the Core
  motion_and_rhythm: busy during the event (16-45 s), the board's state changing after the haul
  implied_tactile_or_other_sensory_cues: paint over paint, blankets at the desk, a pencil correction, a crate repaired twice
  interface_feedback: the same dashed ochre board and radio cards as Dock Nine; Rill's hail on the system toast
walla:
  crowd_beds: [] # none (CANON_LEDGER C7)
  ambient_conversations: [same-tender, extra-seat, first-time, niece, hot-meals, watch-a-minute, sang-twice, three-favours, quiet-after, next-passage]
  barks: []
  announcements: [9 berth hails, loading-slots, spare-bunks, lost-and-found, route-reading, travel-cover, slots-closed]
  radio: [loading-slot, return-route, long-winter, new-lamp, core-tag, fourth-load, slots-closing, watching]
background_actions: [the station's existing traffic (render, unchanged)]
environmental_clues: [the route reading notice ("the core sings, then breathes, on the beat it kept last passage") and sang-twice prepare M5 without carrying it; M5 itself is PIP's, in the Deep Core]
player_interactions: [dock and hear Rill, read the board, hear the radio, chart and read Third Verse]
state_variants: [during the event, during the haul, after the haul; the core tagged; the Long Winter charted]
spoiler_gate: every entry public; no Meridian, no history beyond the passages
unknowns: [Rill's sung hails voiced (text only until signed off); a crowd bed (C7 says none)]
dependencies: [content/ambience.json, content/sectors.json (9 hails, 1 landmark), content/audio.json (3 cues), src/content/load.ts (hail limit 160)]
asset_and_implementation_notes: no new art (Third Verse uses the existing Nimbri rookery hull), no recordings, no PixelLab; three synthesized cues
acceptance_checks: [see below]
```

## Acceptance (as the pilots)

| Test | Result | How |
|---|---|---|
| Canon and progress preservation | PASS | Additive: 24 ambient entries, 9 hails on existing berths, 1 landmark, 1 pool; no mission, price or berth geometry changed. The rock field is identical with and without Third Verse (tested). |
| Existing content first | PASS | Rill's three drafted songs and her after line are wired word for word; only the line break became a comma. |
| Culture depth | PASS | The Choir hangs a new lamp beside the old; a Klykk owes favours to the comet; an Ool and a Helix surveyor describe one vent two ways. |
| Location identity | PASS (needs players) | Homecoming talk, the painted-over board, Third Verse; nothing of it fits Dock Nine or the Freeport. |
| No required cue in ambience | PASS | No slot time, price or direction the player needs; the haul is run from the mission and Expeditions. |
| Spoiler control | PASS | All public; spoiler test green. |
| Quiet after | PASS | The event's talk ends with A Thousand Tons; the after lines are fewer and slower (tested by state). |
| Fit in the real box | see STATUS | Board and hail captured at 844x390 and 1280x720. |

## Decisions taken (owner may overrule)

1. **Rill's songs are one line in the log**, the draft's musical lines joined by a comma, and the after line follows
   every song as drafted.
2. **The berth hail limit rises to 160** (from 120) rather than cutting the drafted songs.
3. **Third Verse is the one new landmark**: the sector already had the lamp, the array, the skiff and the Long Winter;
   the tender shows the passages' layers (marks painted over marks), which none of them did.

## Not verified

- Voice: the hails are text; no render.
- By ear, on a phone, with players.
