# The Charter Ring (M8-WORDS, chapter 7, Red Meridian): planned

A Klykk Mutual hall ring at the west of the Siege Line, where four fleets agree only on who counts the votes. Chapter 7's
hub: the vote, the Long Slip, the truce table, Lantern Row's refuge, and the council of 8.3. **Planned, not built**: the
station is T2's (`docs/design/campaign-ch7-8-2026-12.md` §3.2), the entries are appended by T6. Words:
`narrative/passes/2026-12-23-campaign-ch7-8-words.md` ("Ambience", Charter Ring). Candidate until the owner reads them.

## What is planned

| Channel | Where the player meets it | Count |
|---|---|---|
| Port board (notices) | Docked at the Ring: the vote, house rules, the Long Slip, Lantern Row's appeal; the licensed-lanes desk (license) and the public reading (open) | 6 |
| Overheard | Docked: the chair's counting, the free lunch, one line per pledge, the relay's log, the meal service (WC-02), after the war, after the seal | 10 |
| Radio captions | In flight in the Siege Line: the neutral hall, berth six, the confirmed arrival (WC-01), Lantern Row's arrivals, the coalition desk (license) | 5 |
| Signature sound | Shared with the Siege Line (one pool per sector, open flight only): berth bell and gavel tap join the Line's guns and relay pulse | 2 new cues in the Line's pool |
| Running gag | The Long Slip's missing kettle: Ivo's dialogue, Rook's war table, the Long Slip notice | 1 |

## Location worksheet (Living World Template §5)

```yaml
id: station.red-meridian.charter-ring
name: The Charter Ring
status: PLANNED (station by T2; candidate words, owner review pending)
scope: station
parent_location: The Siege Line (sector.red-meridian.siege-line), Red Meridian
identity_one_sentence: A hall where four fleets agree only on who counts the votes.
primary_function: the vote of captains (7.1), the Long Slip capital berth (7.2), Varga's truce table (7.3), the council (8.3)
why_here: neutral water at the west of the line, out of both fleets' guns
who_built_it: the Klykk Mutual (hall ring); not restated in the lines
current_operators: Klykk Mutual (Zekk-of-Nine in the chair)
inhabitants_and_visitors: Klykk clerks and servers; Union riggers and deckhands; Helix aides; free captains; Lantern Row residents after 7.3
physical_conditions: a ring hall with berths for every class, crowded, loud
resource_flows: war chests in (alloy plates at each side's port), power cores to Lantern Row, capital hulls out of the Long Slip
magic_and_technology: nothing claimed
historical_layers: none stated; the hall is new to the player
visible_history: [none new]
laws_and_customs: [no weapons drawn in the hall, no debts called in the hall, pledges filed with the chair]
local_conflicts: [four sides at one table, the kettle]
ordinary_day: [counting, filing, berth disputes, lunch]
local_food_entertainment_and_services: [the Mutual lunch, the lower-deck soup after 7.3]
language_signage_and_media: [vote board, house rules, Long Slip notice, coalition desk, public reading]
qualia:
  dominant_feeling: busy, polite, everyone watching everyone
  contrast: chapter 7 tense and crowded; after the war, arguments billed by the hour
  visual_signature: T2's port art
  sound_signature: berth bell, gavel tap (in flight, in the Line's pool)
  motion_and_rhythm: the busiest port board of chapter 7
  implied_tactile_or_other_sensory_cues: []
  interface_feedback: the existing port board and radio chip
walla:
  crowd_beds: []
  ambient_conversations: [counting, free-lunch, pledge-union, pledge-helix, pledge-red-wake, pledge-charter, meal-service, log-read, after-war, sealed]
  barks: []
  announcements: [vote-board, house-rules, long-slip, lantern-row, licensed-lanes, public-reading]
  radio: [neutral-hall, berth-six, confirmed-arrival, row-arrivals, coalition-desk]
background_actions: []
environmental_clues: [the log-read line after reveal point M7; nothing from the term list]
player_interactions: [read the board, hear the hall, hear the radio]
state_variants: [pledge.union, pledge.helix, pledge.red-wake, pledge.charter, siege.begun, relay.read, siege.civilians-safe, unlock.terminus, ending.open, ending.license, ending.seal]
spoiler_gate: all public; every entry carries minChapter 7; no total-control word even after relay.read
unknowns: []
dependencies: [T2 station and port, content/ambience.json (T6), content/audio.json (two cues)]
asset_and_implementation_notes: no new art for ambience; two synthesized cues (ambient.berth-bell, ambient.gavel-tap); no PixelLab
acceptance_checks: [see below]
```

## Acceptance (to run when T6 wires it)

| Test | Planned result | How |
|---|---|---|
| Format | loader accepts every entry | `src/content/ambience.ts`; the pass's script already checks lengths, roles and dashes |
| Spoiler control | public; no term before its gate | `tests/unit/spoiler-gates.test.ts` reads ambience at `minChapter` |
| State fit | one pledge line per save; the meal-service and arrival lines stop when Lantern Row is safe or the war ends | gates in the pass |

## Decisions taken (owner may overrule)

1. **The Ring's radio pace is the Siege Line's** (quietShare 2): pace is per sector and the Ring sits in the Line. The
   plan gave the Ring 1 and the Line 2; the Ring's busyness shows in its 16 docked lines instead.
2. **No hall murmur cue:** sound pools play only in open flight, never docked, so the murmur would never be heard. The
   berth bell and gavel tap carry the Ring outside.
3. **WC-01 is radio and WC-02 overheard**, both gated on `relay.read` (the plan's "variants on relay.read").

## Not verified

Everything: nothing is built. By ear, on a phone, with players, after T2 and T6.
