# Decisions and assumptions

Owner-approved decisions and recorded reversible defaults. Technical detail lives in `docs/adr/`.

## 2026-11-27 — M0 bootstrap

Owner instruction: "Execute" the delivered masterplan v2.1. Interpreted as the §17.1 bootstrap prompt: **M0 only**.

Reversible defaults taken without asking (masterplan §18 allows safe small decisions):

| Topic | Default taken | Revisit when |
|---|---|---|
| Toolchain versions | See ADR 0001 | before bulk content production |
| Art compiler in Node/pngjs rather than Python/Pillow | ADR 0001 | never, unless a needed capability is missing |
| Palette | Masterplan §07.3 ramps + two additions (`belt-rock`, `exhaust`), status `provisional` | owner approves a golden board |
| Kestrel design | Original Union Works split-nose miner, 40×43 px hull, candidate | owner art review |
| Content ID for the hull | `hull.union.kestrel` (manufacturer-namespaced, per §04.5.1 example) | fixed once approved; IDs are immutable after that |
| Kestrel handling numbers | Provisional feel values in `src/domain/simulation.ts`, not derived from the v1.0 stat table | M1-02 |
| Asteroids collide but are not mineable | Circle push-out only | M1-01 / M1-03 |
| Development branch | `claude/optimistic-newton-c2ems9` (assigned by the session) instead of a `docs/m0-…` ticket branch | owner chooses the branch model |
| Mirror-controls preference stored in `localStorage` | A convenience setting only; not game state | settings move into the save in M1-06 |

Deliberately **not** done (needs owner approval):

- No PixelLab or other paid/external generation, although PixelLab credentials are available to this session. The M0 portrait is therefore outstanding.
- No pull request, issues, labels, tags, branch rules or repository settings changes.
- No `LICENSE`, no `CODEOWNERS`, no app identifier, no Capacitor/native project.
- No third-party art; the OpenGameArt reference mentioned in the masterplan was not supplied.

## 2026-11-27 — ship design languages per species

Owner instruction: "Exquisite design behind ships. Make great variety and design languages depending on races and species."

| Topic | Decision | Status |
|---|---|---|
| Design authority for ship looks | `art/style/design-languages.md`: one written language per engineering tradition (idea, silhouette grammar, materials, signature details, engines, "never" list) | provisional, owner review |
| Six traditions beyond the masterplan's ten manufacturers | Added Varkuun yards, Ool drift-craft, Nimbri wing-yards, Morrow quiet-hulls, Pelagi tide-works, Eidu pair-craft so every species has its own language. This extends §08.3; it does not add hull families — every hull used is already in the masterplan roster | owner-directed; names are proposals |
| First hull per tradition | Kestrel, Needle, Wasp, Jackal, Vow, Osprey (assigned to Tessel Assembly), Bell, Bloom, Jellyjar, Sporelight, Rookery, Murmur, Cuttle, Palisade, Thread, Reliquary | all candidate |
| Content IDs | `hull.<maker>.<family>` (e.g. `hull.klykk.vow`). Still changeable while candidate; immutable once approved | proposal |
| Palette | v2 adds 15 provisional per-culture ramps. Known cross-tradition borrowing to clean up: Helix/Nimbri/Vow lamps use `klykk-brass` or `exhaust`; Morrow plume uses `quor-violet`; Vela plume and Bell core use Meridian ramps | follow-up in NEXT |
| Authoring method | Workers drafted some pixel grids with throwaway local drawing scripts, then hand-edited. Only the JSON grids are tracked; no external generator or reference image was used | recorded in provenance |
| In-game "Next hull" button | An art-review control, labelled as such, so hulls can be judged in motion at phone scale. Not a gameplay feature; ship ownership arrives with M2-07 | temporary |

## 2026-11-27 — M1 five-minute loop

Owner instruction: "Keep building the whole game." Taken as approval to proceed past the M0 gate into M1 with the M0 blockers (device tests, native spike, portrait, art approval) still open. Work continues milestone by milestone; no later milestone was started.

| Topic | Default taken | Revisit when |
|---|---|---|
| Starting state | 900 Cr, Kestrel, Mk I laser, 50 cargo, per masterplan | — |
| World scale | Mining range 70 world units (the masterplan's 260 assumed a larger world scale); Kestrel top speed 110 u/s | handling/scale pass with a human player |
| Mining | 2 units/s with the Mk I on ordinary ore; ore goes straight to the hold (collector assumed built in); no heat, weak points or overflow bundles yet | M2 mining depth |
| Market | Masterplan formula, priced unit by unit; station stock does not yet drift back to target over time | M2 economy |
| Modules | Five: Mk I and Mk II lasers, cargo rack, thruster tuning, survey scanner. Spare modules live in a ship locker and take no cargo space; modules cannot be sold back yet | M2 |
| Visible fitting | Only the cargo rack changes the ship sprite | per-tradition kits (M0-06d) |
| Brrk's reward | 100–250 Cr depending on the answer, plus Klykk Mutual reputation; "leads" at the end are advice and a flag, not missions | M2 quests |
| Tutorial | Eight steps driven by real state; skip available from the menu with no penalty | after novice playtest |
| Saves | Schema 1, IndexedDB, two rotating slots, FNV-1a checksum, autosave on transactions / 30 s / backgrounding | native storage adapter with Capacitor |
| Art-review hull switcher | Moved behind `?review=1`; not part of the game | remove when a real hangar exists (M2-07) |
| State probe for the play-through | `?e2e=1` exposes a read-only state getter; it cannot issue commands | keep read-only |
| Runtime validation | zod now ships in the game bundle (content and save validation) | — |

## 2026-11-27 — M2 part one: first home

| Topic | Default taken | Revisit when |
|---|---|---|
| How the claim is obtained | Free, using the transponder the player inherits (masterplan Part IV §1), instead of a deed earned from three Chapter 1 jobs — those jobs do not exist yet | Chapter 1 missions |
| Claim site | One authored 8-socket rock near Dock Nine; one claim per transponder | more sites in later sectors |
| Starter machinery | The claim kit grants one free refinery (masterplan: "the tutorial supplies the first one"); later refineries cost 650 Cr + 12 plates per the masterplan | — |
| Other building costs | Solar array 300 Cr / +20 power; depot 250 Cr / +200 storage; base storage 100. Not in the masterplan tables: provisional | economy pass |
| Power model | Supply minus demand, allocated in build order; machines with no recipe set draw nothing | priorities UI (masterplan "reserve priorities") |
| Recipes | Three refinery recipes at masterplan rates and times | — |
| Presence | Building, orders and transfers require flying to the rock; production runs regardless | drones and remote orders (M2-04, M3) |
| Socket choice | The build button uses the next free socket; no manual placement yet | when adjacency or layout matters |
| Offline production | Not implemented: the colony advances only while the game runs | capped offline accounting (masterplan §05.4) |
| Save schema | Bumped to 2; v1 saves migrate (`colony: null`) and finished-tutorial players are led to the claim | every future schema change gets a fixture |

## 2026-11-27 — M2 part two: drones and offline production

| Topic | Default taken | Revisit when |
|---|---|---|
| Drone bay | 500 Cr + 6 plates, two cradles, no power draw | power and upkeep pass |
| Drone prices | Mining drone 1,250 Cr (masterplan retail); cargo drone 900 Cr (masterplan lists 650 as manufacturing value only) | drone fabrication from parts (masterplan "drone fab") |
| Mining drone | 1 unit/s, 10-unit loads, picks the nearest live rock of the chosen ore to the colony and moves on when it runs dry | targeting a specific rock |
| Cargo drone | 30-unit loads, flies only once a third of a load is ready, sells at Dock Nine at the live price; can only sell | routes between colonies and stations, buy orders (M3) |
| Giving orders | Requires flying to the rock, like other colony orders | remote orders (M3) |
| Offline cap | 30 minutes, masterplan initial value; machines only, never drones, markets, ship or story | economy pass |
| Offline anchor | `wallClockMs` stamped on every save; old saves anchor to when they were written | — |
| Objective strip | Hidden once onboarding finishes; the closing line is shown once as a toast | hints setting |
| Prepared saves in the play-through | The browser test writes a save built with real commands into IndexedDB to reach mid-game without minutes of scripted mining | — |

## 2026-11-27 — M2-06: first pirate encounter

| Topic | Default taken | Revisit when |
|---|---|---|
| World scale for weapons | Masterplan ranges scaled to this world (autocannon 330 → 160, pulse laser 400 → 190); DPS and damage multipliers as in the masterplan table | world-scale pass |
| Aiming | Weapons auto-aim at the selected hostile in range, from any heading (masterplan "configurable auto-aim"); no cone yet | manual aim option, M7 tuning |
| Heat | Superseded by M4-13 (2026-11-28, combat depth below) | — |
| Starter weapon | New Kestrels carry the autocannon (masterplan: Kestrel has one weapon). v3 saves receive one in migration | — |
| First pirate | Red Wake skirmisher (salvaged Ragline hull): 140 hull, 40 shield, 9 dps, 85 speed, 350 Cr bounty; first 4 min after claiming, then every 8 min; flees below 15% hull at 60% speed | balance pass; the first scripted fight ended with the Kestrel barely scratched |
| Safe zone | 230 units around Dock Nine: pirates never spawn there and break off when you enter | — |
| Defeat | Towed to Dock Nine at 30% hull; fee 10% of credits capped at 300 Cr; 10% of each raw resource lost; processed goods kept (masterplan Part IV §9) | — |
| Repairs | 2 Cr per hull point at Dock Nine, partial if short of money | — |
| Not in this slice | Pirates do not attack drones or the colony; no boarding, capture, salvage or surrender yet (M3) | M3 |

## 2026-11-27 — M2-07: ship ownership and second ship

| Topic | Default taken | Revisit when |
|---|---|---|
| Hulls on sale | Needle (Vela, 5,500 Cr) and Jackal (Ragline, 14,000 Cr) at Dock Nine; stat lines from the masterplan roster; speeds scaled by Kestrel 190 → 110 | chapter gating and more hulls (M4) |
| Why these two | They already have candidate art and differ clearly: a fast fighter with no mining slot and a tough raider; masterplan lists Jackal as "capture/broker" | capture route (M3) |
| Fleet size | Six ships | fleet orders (M3) |
| Hangar location | Ships park at the station where you switch; switching only while docked there | more stations |
| Fits | Each ship keeps its own fit; one shared module locker; a module is fitted to one ship at most | — |
| Shields | Full after any stay in the hangar; hull damage persists per ship | — |
| Art-review hull switcher | Still behind `?review=1`; the real hangar replaces it for play | remove when all hulls are in content |

## 2026-11-27 — standardized ship catalogue

Owner instruction: "Let's build lots of the other types of ships. Common types. Raider types. More industrial. Standardized."

| Topic | Decision | Revisit when |
|---|---|---|
| "Standardized" | Taken two ways: (1) one standard frame of shared parts for mass-produced human hulls (design guide), and (2) one catalogue shape for every hull: role, size class, price, stats and slot layout | owner says otherwise |
| Which hulls | 15 new from the masterplan's 30-hull roster (Pipit, Burro, Mole, Lantern, Mule, Sifter, Dredger, Atlas, Osprey, Hammerhead, Hearth, Titan, Shade, Wasp, Tern, Specter), plus the Gnat as a pirate-only skiff | remaining roster hulls (Needle–Meridian One) and the 30 v1.1 bases |
| Stats | Masterplan roster table (hull/shield, speed, cargo, power, mining/weapon/utility slots, price); speed scaled 190 → 110 | balance pass |
| Makers | Most new hulls are Union, Vela, Helix or Ragline; Atlas is Klykk, Hearth Glubbi, Osprey Tessel, so heavy industry is not only human | — |
| Availability | Everything is sold at Dock Nine, gated only by price (no chapters yet); a second Kestrel is buyable | chapter gating (M4) |
| Pirates | Three types take turns: skirmisher, scavenger skiff (45 hull, never flees, 120 Cr), blockade runner (120 hull / 70 shield, 520 Cr) | balance pass |

## 2026-11-27 — full roster and capital ships

| Topic | Decision | Revisit when |
|---|---|---|
| Capital class | Class C, 112–192 px long (masterplan §07.2); a test ties every hull's class to its sprite length, which reclassed Osprey and Manta as medium | — |
| Story-only hulls | Worldbreaker and Meridian One are listed locked with how they are obtained (masterplan: Heart schematic; final recovery or postgame broker), and cannot be bought | campaign (M5) |
| Other capitals | Sold at Dock Nine at roster prices (Leviathan 220k, Forge Ark 245k, Mothership 280k, Dominion 360k); masterplan gates them by chapter and project contracts | chapter gating (M4) |
| Manta, Reliquary | Bought at roster prices (68k, 110k); masterplan routes are a research blueprint and restoring a vault wreck | research and salvage (M3) |

## 2026-11-27 — the Anchor system: large sectors, gates, maps

Owner instruction: "make sure that every section is massive, large, explorable. It's a whole solar system... break it up into a map and visualize the map."

| Topic | Decision | Revisit when |
|---|---|---|
| Structure | Masterplan model: a system is a hub and zones, each a bounded local sector; travel between them through gates. Anchor's three sectors: Dock Nine (3,600 × 2,400), Shale Belt (5,200 × 3,400), Hollow-17 (4,400 × 4,400), against 1,800 × 1,200 before | after play: are they too big or too empty? |
| Content in a sector | 70–120 field rocks plus 1–2 named rich clusters, 2–3 landmarks (wrecks and ruins) with one-time salvage, a gate per neighbour; Shale Belt and Hollow-17 have no station | masterplan's 8–16 nodes per zone is much sparser; owner asked for large and explorable |
| Travel | Gates two-way; JUMP inside the ring (70 units); arrival 90 units inside the far gate; no fuel in Anchor (masterplan: starter sectors need none); a 0.45 s fade instead of the masterplan's 2–5 s transition | fuel and system-to-system lanes |
| Persistence | Visited sectors keep their rocks; a sector left for 15 active minutes grows its rocks back | economy pass |
| Scanner | Passive range 600 (masterplan) charts landmarks permanently; no active pulse yet | scanning depth (M3) |
| Map | Minimap plus a full map with Sector / System / The Reach. Charts show only what has been visited or scanned; the seven other systems appear locked with their chapter | the campaign opens lanes |
| Map pauses the game | Like the menu (masterplan: tactical pause everywhere) | — |
| Courses | Player intent held by the app, not saved; routed through gates | save it if players ask |
| Towing | A ship lost in a sector without a station is towed to the system's first station (Dock Nine) | more stations |

## 2026-11-27 — M3-03: boarding and capture

| Topic | Decision | Revisit when |
|---|---|---|
| Contest | Masterplan formula, made deterministic: attacker = crew security (S 15 / M 25 / H 40 / C 60) + pod 30; defender = target security × hull fraction × 0.5 if disabled + size penalty (S 0 / M 10 / H 25 / C 50). ≥ 100% certain, 75–99% needs a charge, < 75% impossible. No dice: the odds are shown before you commit | balance pass; crew and skills |
| Range | 60 units (masterplan 120) to match this world's scale: weapon ranges here are 120–190 | — |
| Disable | Ion cannons fill a disable meter at 2× their damage once shields are down (others 0.3×); full meter = 20 s with engines and guns down; it then resets | more weapons, EMP |
| Link | 150 ticks uninterrupted; broken by range, shields returning, docking or a jump; firing stops when the link starts or the target is disabled, so a prize is not shot to pieces by accident | — |
| Prize | Hull rescaled from the pirate's remaining hull, empty fit, parked at the system's first station; −10 reputation with the owner's faction; no bounty (no duplicate loot); counts as a defeat for the spawn timer | faction consequences (M3-06) |
| Broker | Dock Nine buys parked ships at 25% of price × condition (never below half condition); fitted modules go back to the locker; a confirm tap | economy pass |
| Transfer | The prize appears at the station at once (an abstracted prize crew flies it home); no escort or tow yet. Not counted as a wreck and gives no bounty, so a reload cannot pay twice | fleet orders (M3-05) |
| Gnat | New capture-only hull entry (Ragline swarm skiff, existing sprite); Jackal and Shade come from skirmishers and runners | — |

## 2026-11-27 — M3-04: contracts at Dock Nine

| Topic | Decision | Revisit when |
|---|---|---|
| Templates | Four of the masterplan's eight now: mine-and-deliver, refine-and-deliver, bounty/disable, salvage survey (charting). Escort, arbitrage, creature and colony-emergency need systems that do not exist yet | those systems |
| Determinism | Offer *n* at a station is seeded from the station id and *n*; a board only changes by taking or declining (refill after two) or by returning after 10 active minutes. Re-docking or reloading cannot reroll | — |
| Board size | Four offers (masterplan: 3–5); three accepted at once; accepted contracts never expire (no timers yet) | after play |
| Pay | Deliveries 1.4–1.7× (raw) / 1.5–1.8× (refined) reference value, matching the masterplan's copper example; bounties 320–460 per raider on top of the normal bounty; surveys 260–420 (+120 for another sector) | balance harness |
| Delivery source | The ship's hold only, so goods cannot be both sold and delivered | colony deliveries |
| Abandon | Allowed anywhere; costs 2 standing with the issuer, no money | — |
| Standing | Dock Nine is a Belt Union station; jobs give +3 to +5. Shown on the board; no effects yet | M3-06 |
| Tab label | "Jobs": five tabs plus Undock must fit a phone header | — |

## 2026-11-28 — M3-06: faction reputation

| Topic | Decision | Revisit when |
|---|---|---|
| Factions | All ten from Part II §5 exist as content; only the Belt Union (Dock Nine), Red Wake and Klykk Mutual are met in Anchor. Scavenger crews are a minor local faction, listed after the ten | more systems |
| Bands | Masterplan thresholds exactly | — |
| Consequences | Prices at the owner's stations (allied −10%, trusted −5%, restricted +10%, hostile +25%) on modules, hulls and repairs, not commodities (those have their own market); one extra job when trusted or allied; no work when hostile; raids 25% sooner when hostile with a raiding faction. No stat bonuses (masterplan) | balance pass |
| Never locked out | Docking, commodity trade and repairs stay available at any standing; a station's owner always accepts restitution (40 Cr per point back to −24). The masterplan's Freeport route with three jobs comes with Freeport | Freeport |
| Pirate standing | −2 per kill, −10 per capture; no way to raise it yet | Red Wake content |
| Warnings | A toast on every band change, saying what changes; the Standing sheet shows the next threshold | — |
| Saves | No schema change; unknown faction ids are refused on load | — |

## 2026-11-28 — M3-02: active scanner

| Topic | Decision | Revisit when |
|---|---|---|
| Who has it | Every ship has the active pulse (masterplan treats it as baseline); the survey scanner module still extends the passive range for rock yields | advanced scanners |
| Signal classes | Wreck, ruin, rich field, hostile. Uncharted wrecks and ruins stay on the maps as unnamed signals; fields and hostiles are pinged only (fields are already charted in a visited sector) | new signal kinds (creatures, caches) |
| Deep scan | 2 s with the target selected and within 1,500; any target change, docking, a jump or drifting out of range breaks it. Charts a landmark and reveals contents; reveals a rock's yield for the rest of the visit | hazards |
| Wreck contents | Hidden until deep scanned or seen from salvage range (previously always shown) | — |
| Selecting far signals | A Target button on the sector map, because signals are usually off screen | tap-the-edge-ping, if players expect it |
| Saves | Schema 9 adds `scanner` (cooldown, scan in progress, rocks known this visit); signals and scans are flags | — |

## 2026-11-28 — M3-05: fleet orders

| Topic | Decision | Revisit when |
|---|---|---|
| Command points | Masterplan table; the game has no chapters yet, so it is chapter one: 1 point, one light hull working at a time. Medium hulls (2) wait for chapter two | campaign chapters |
| Captains | One-time hire per hull at masterplan prices, stored as a `captain.<ship>` flag so it survives switching ships | crew specialists |
| Jobs | Mine a sector's regional pool (not visible rocks, which the player and drones work) at the ship's laser rate; haul colony goods to the home station. Trip = out + work + back + unload; 20 s inside a sector, 40 s per gate | trade routes, salvage |
| Risk | 2% hull wear per trip where raiders operate; the captain comes home below 30%; no losses or combat yet | wingmen and escorts |
| Offline | No remote jobs while the game is closed (masterplan) | — |
| Parked repairs | Not possible: fly the ship to repair it | yard work orders |
| Where | Assign and recall in the Hangar where the ship is parked | a fleet page |

## 2026-11-28 — M3-07: Cinder

| Topic | Decision | Revisit when |
|---|---|---|
| Opening it | Cinder is open from the start (no chapters exist yet); the masterplan places it at chapter two | campaign chapters |
| Lane | One lane, Shale Belt ↔ Foundry Exchange, 1 fuel cell each way (masterplan: 1 per system jump; starter sectors free). Transit is a 2.6 s fade, not 5–12 s | after play |
| Fuel | A protected processed good, 45 Cr reference, sold at Dock Nine and the Foundry Exchange; a lane jump without one is refused with a reason | fuel production |
| Hub owner | Klykk Mutual (masterplan: bulk trade, fabrication), so Klykk standing now has price consequences | — |
| Station art | A new candidate sprite in the Klykk three-fold language, authored as a recipe (script output kept as rows) | owner art review |
| Vents | Content hazards; heat burns shield then hull at a per-vent rate with no recharge inside; drawn procedurally; never near stations, gates or starts | heat as a stat |
| Old saves | New stations and newly listed goods get content defaults on load; no schema change | — |

## 2026-11-28 — M3: language prototype

| Topic | Decision | Revisit when |
|---|---|---|
| Which language | Clicktrade (Klykk), because Brrk, the Foundry Exchange and Klykk jobs already exist | more species |
| Sources | Twelve phrases, twelve distinct sources in content: friendly exchange, lessons, a primer, radio chatter, two logs, two job milestones. Each source teaches once; no NPC can be farmed | more content |
| Utility | Favour clauses on the owners' jobs: +5% conversational, +10% fluent, +15% specialist; translations say more at each rank. Nothing required is gated | balance pass |
| Presentation | Glyph tokens always shown with the translation for your rank at once; known tokens lit | owner art review of the glyph look |
| Saves | Schema 11 adds `lexicon` and jobs completed per station; a migrated save that met Brrk gets the greeting that exchange now teaches | — |

## 2026-11-28 — sound

| Topic | Decision | Revisit when |
|---|---|---|
| Engine | Our own thin Web Audio adapter; Phaser's audio stays disabled (`noAudio`) so there is one context, one mixer and one lifecycle | native wrapper testing |
| Source | Prototype synthesis from a tracked manifest (masterplan §11: Claude implements cues and synth prototyping). No samples, no external generation, no runtime service | owner-approved composer or licensed score |
| Music | Two regional themes, three layers each (base, tension, combat); only gains change, so alerts never restart a track; moods debounced (combat 0.25 s, tension 1.2 s, back to calm 4 s) | listening review |
| Mix | Groups music 0.30, effects 0.80, ambience 0.60, dialogue 0.80 into a hard limiter; measured offline every run; peaks below -1 dBFS | phone listening |
| Unlock and lifecycle | Context on the first touch, suspended when hidden, resumed when visible | native lifecycle adapter |
| Settings | Music, effects, ambience and alien chatter sliders plus mute, stored on the device, not in the save | — |

## 2026-11-28 — game feel

| Topic | Decision | Revisit when |
|---|---|---|
| Where | Render and HUD only; driven by events the simulation already emits; nothing feeds back into the game | — |
| Shake | Whole-pixel offsets from a fixed six-step pattern, decaying; amplitudes 1–4 px by event | phone feel test |
| Flashes | Palette tints for under 100 ms; no full-screen flashes anywhere | photosensitivity review |
| Reduce motion | A menu setting, defaulting to `prefers-reduced-motion`; removes shake and flashes, keeps colour feedback | — |

## 2026-11-28 — accessibility and performance

| Topic | Decision | Revisit when |
|---|---|---|
| Text size | Three steps (1, 1.15, 1.3) on one root variable; layout offsets in em so plates move with the text; stored on the device, not in the save | native OS font scaling |
| Colour alone | Ore colours on the chart carry a named legend; hostility already has a red border plus words on the target card | owner colour-vision review |
| Frame timing | Measured in the flight scene with `performance.now()` around the fixed steps and our scene update; frame interval between updates; a 900-frame ring buffer read only by the e2e probe, no cost when nobody reads it | — |
| Budget evidence | Headless runs are a regression baseline only; §14.1 pass/fail needs real devices | devices available |

## 2026-11-28 — missions and chapter 1

| Topic | Decision | Revisit when |
|---|---|---|
| Opening vs 1.1 | Part I §06.3 (five-minute onboarding) overrides v1.0's 1.1 where they differ: 1.1's required objectives are the onboarding's (sell 10 ore, fit, answer Brrk) instead of "mine 25 ferrite"; v1.0's three training buoys are kept as optional calibration objectives; the onboarding ends with PIP offering the first free choice | first novice test |
| Claim, build, refine | Taught by mission 1.3 instead of the tutorial (Part I: teach claim and production later, one concept at a time) | — |
| Where Hollow-17 is | The masterplan's first claim is "Hollow-17"; this build's claim site (M2-01) is outside Dock Nine and Hollow-17 is already a separate sector. The deed is the Hollow-17 survey crew's filing for the Dock Nine rock (their planned depot); the sector Hollow-17 is their old operation | owner story review |
| Deferred rewards | 1.3's starter docking pad and the first three mastery nodes need systems that do not exist (docking at a colony, mastery); recorded as M4-03, not silently dropped. "Unlock workshop" is moot: Part I puts fitting in the first five minutes | M4-03 |
| Locks | Story gates are data (`requires` with the sentence the player sees): the first claim needs the deed, the Cinder lane needs Hollow-17. Saves from before the campaign keep both open | — |
| Old saves | v11 → v12 starts chapter 1; objectives already met by the state complete on the first tick and pay once (a save that sold ore has that counted) | — |
| Effects | One reviewed whitelist for dialogue choices, stage effects and rewards (masterplan §12.1); a delivery must require the goods it takes (validated) | new effect types |
| Raids before a claim | Raids still only recur once there is a claim; a mission can call one raid earlier (1.2's warning) | — |
| HUD strip | After onboarding it shows the pinned mission's next objective; with nothing pinned it shows the first accepted contract | — |
| System tests and bots | Tests of other systems and the balance bots start past the story gates (deed, lane), stated in their helpers; the campaign has its own tests | — |

## 2026-11-28 — touches on the stick side

| Topic | Decision | Revisit when |
|---|---|---|
| Stick-side taps | A quick touch that starts in the stick zone never clears the selection; it still selects an object it lands on. Rejected: ignoring stick-side taps entirely (the camera centres the ship, so nothing left of it could be tapped), and shrinking the stick zone (a larger UX change) | real-device touch test |
| Mirrored hint | Tutorial text names the stick's side with a `{stick}` placeholder filled from the mirrored setting; other placeholders are refused by validation | — |
| Transmission replay | Read-only, derived from existing state (finished transmissions), shows the answers given; no command, no state, effects never re-run | — |

## 2026-11-28 — chapter 2 and the bottleneck panel

| Topic | Decision | Revisit when |
|---|---|---|
| Alternatives | A mission's alternatives are routes within a stage (shared objectives plus any one route; only that route's effects apply), not branching stages | a mission needs diverging later stages |
| Command points | Follow the campaign chapter reached (masterplan table: 1 in chapter 1, 3 in chapter 2); without this, 2.3 could not use a medium hull | chapter 3 |
| 2.1 drones | The two Union drones arrive when the granted bay is built (so they can be deployed in the mission), or as their price (2,150 Cr) when the cradles are full | — |
| 2.2 rewards | No "advanced scanner" or "upgraded beam" exists: the choice is the survey scanner or the Mk II laser (Mara also offers the Mk II in 1.2). New modules need owner approval | module catalogue pass |
| 2.2 copper | 80 copper in two loads of 40 (a Kestrel holds 50, 70 with a rack). Both routes pay the same; recon also yields the hauler's salvage (120 Cr, 24 copper), the copper route spends about 1,440 Cr of ore. Balance not measured | balance pass |
| Standing | Rescuing Dory +10 Belt Union (between the masterplan's small and pivotal bands); 2.2 adds +5 Klykk Mutual | balance pass |
| 2.3 lease | A one-time Burro lease through Mara at 1,500 Cr (the masterplan gives no price) | owner |
| Deferred | Circuit recipe, storage reserves, captain voucher, assembler blueprint, Drift and jump-fuel unlock: systems that do not exist; listed as M4-03, nothing faked | M4-03 |
| New characters | Tikk-of-Two (Brrk's uncle, giver of 2.2: the masterplan names none) and Dory Kask (stranded miner); sprites reused (`hull.klykk.vow`, `hull.union.burro`) | owner story/art review |
| Bottleneck advice | Ranked: unplaced starter kit, nothing built, full storage blocking work, machines in build order, then drones. Recommendations use the commands' own blocker functions and never buy | playtest |
| Flow forecast | A one-minute forecast from machine status and exact drone trip timings; it ignores a rock running dry mid-minute | — |

## 2026-11-28 — the Drift and chapter 3

| Topic | Decision | Revisit when |
|---|---|---|
| Lane | Cinder ↔ Drift from the Slag Fields (masterplan graph Anchor—Cinder—Drift), locked by `unlock.drift`, chapter 2's exit | — |
| Old saves and new flag rewards | Flag rewards added to missions a save already finished are set on load (flags only; idempotent; nothing pays twice) | — |
| Freeport economics | "Higher brokerage fees" and "black-market access" read as: a station brokerage fee that Compact registration lowers (6% → 2%, 300 Cr), bad standing raises; cheap boarding charges; the best ship broker. Prices undercut other hubs on carbon, quartz and salvage | balance pass |
| Bosses | A scripted encounter takes the one enemy slot when you enter its radius (raids hold off inside it); leaving past the leash, docking, a tow or a jump makes it withdraw; it returns at the phase reached with shields full. The campaign cannot fail | — |
| Surrender | Beaten crews (shields down, disabled or under 25% hull) take terms for credits from content: −4 standing (capture −10), no bounty; bosses only in their last phase | balance pass |
| Wreck recovery | Towing and stripping are alternatives; a towed wreck leaves the world. 3.2's tow route counts a wreck towed early | — |
| Licences | Content `requires` on buildings and recipes; the smelter and chemical plant need nickel and volatile ice, which arrive with Kepler and Pale (masterplan order) | M4-09 |
| Chapter 3 mappings | "Trade rules": a flag and an authored rules card; "salvager or weapon upgrade plan": a Sifter hull or two pulse lasers (no blueprints exist; values differ: owner decision); "recovered hull or credit equivalent": the hull taken is the reward; Meridian fragments: three salvaged seals; Kepler: a flag only; nothing gates medium hulls | blueprints, Kepler |
| Dialogue payouts | A node pays out once, ever; a choice that pays or charges sits in a single-choice confirmation node | — |
| Characters | Sorrel Vane (Nimbri registrar), Vess Nine (Varkuun broker), Captain Kade (Red Wake; keeps his word, prices everything) | owner story review |

## 2026-11-28 — presentation batch (M5)

| Topic | Decision | Revisit when |
|---|---|---|
| PixelLab approval | Owner approved PixelLab for portraits and intro scenes ("we have a large budget"); batch M5-ART-01 capped at 400 calls; used 34 calls = 406 subscription generations. Raw results unmodified with request sidecars; per-asset provenance; all candidate; never in scripts or CI | next art batch (needs its own approval and cap) |
| Portrait palettes | Portraits keep their own ≤32-colour palettes instead of the sprite palette (a full repaint otherwise); compile gates enforce size, hard alpha, colour budget and provenance | owner art review |
| Portrait mapping | Speaker → portrait in `content/portraits.json`; an optional `expression` per dialogue node; validated against content and the compiled registry | — |
| Scenes | Bespoke scenes framed at integer scale with dithered edges, never resampled; the procedural scene remains the fallback; the title stays procedural (no key art generated) | key art |
| Front end | Title and intro on their own Canvas 2D with the game loop asleep, so nothing simulates behind them; New game over a save replaces it only at the hand-off; `?e2e=1` skips the front end unless `&intro=1`; audio themes carry `use: region/title/story`; boot text "A BELTBORN PROJECT" (no studio name chosen) | owner naming |
| Tutorial | Onboarding unchanged in order and rules, presented as PIP's coaching; lessons learned by doing or dismissing, never repeated; Hints is a device setting (off keeps the objective strip); replay is coaching only (a saved pointer; skips Brrk; starts in flight); in panels the card sits beside the sheet | novice test |
| Living sky | ADR 0002: one deterministic model, frame 0 compiled and hashed, later frames within a pixel budget; Reduce motion stops sky time; planets stay background (interaction needs world-space stand-ins, see the concept paper) | phone timing |

## 2026-11-28 — translator voices (future)

| Topic | Decision | Revisit when |
|---|---|---|
| Translator voices | Owner: the translator may speak in a deliberately synthetic voice; the route is **pre-rendered TTS clips** run through a live distortion chain (browser speech cannot be distorted). Deferred: needs an owner-approved TTS provider, a commercial-licence check, a budget and per-clip provenance | when the owner picks a provider |

## 2026-11-28 — PixelLab batch 2

| Topic | Decision | Revisit when |
|---|---|---|
| PixelLab approval | Owner approved batch M5-ART-02: portraits for the chapter 4 cast (Director Sable Rook, Inspector Ilse Varga, Oriel Banda, Pell Achterberg, Zekk-of-Nine) plus the title key art (`scene.title.keyart`); hard cap 400 subscription generations (balance 7,447.7 before the batch). Same rules as batch 1: manifest first, raw results unmodified with sidecars, per-asset provenance, all candidate | next batch |

## 2026-11-28 — PixelLab audio batch

| Topic | Decision | Revisit when |
|---|---|---|
| PixelLab audio approval | Owner: use PixelLab's music and sound tools "as soon as possible". Batch M5-AUDIO-01: region themes (Anchor, Cinder, Drift, Kepler) plus title and story, each calm with tension/combat restyles of the same melody made into seamless loops, and generated replacements for the most-heard sound effects; hard cap 800 subscription generations. Same discipline as the art batches (manifest first, raw unmodified with sidecars, provenance, all candidate, never in scripts or CI); offline playback with lazy per-region loading and the synthesised audio as fallback. Documented costs: music 10 generations per two takes, loop 4, sound effects ~0.614 per second | after listening |
| Audio licence | PixelLab's terms for commercial use of generated music and sound must be recorded with the batch (as for the images) | before any release |

## 2026-11-28 — Kepler and chapter 4 (M4-09)

| Topic | Decision | Revisit when |
|---|---|---|
| Several claims | Colonies are a list under a claim licence (`claimSlots`); every colony steps, offline too; owning a second base is never required by chapter 4 outside the trade-dock route | Pale |
| Helix restricted list | Alloy, the ion cannon and the heavy Helix hulls need a Helix trade permit or Trusted standing; the permit stands in for the masterplan's "larger ship plans" (no other hull-size gate exists) | shipyard |
| Patrols | Helix patrols hail and move on unless your standing is hostile; firing on a passing patrol costs standing once and it fights back | — |
| Rewards without a system yet | `shipyard.authorization` and `unlock.pale` are flags only (no shipyard exists; Pale's lane beacons are dark); the trade dock starter kit goes to the home claim if Ore Crown was never staked | shipyard, Pale |
| `sell` substitutes | A sell objective may list substitutes; 4.2's "100 alloy/plates mix" counts alloy plus ferrite plates, nothing else | — |
| Convoys | A lost convoy, or one that arrives short, re-forms while a mission still needs it; retries never fail the campaign | — |
| "Fight with escorts" | Read as the flagship's own escort screen; the game has no allied warships and freighters do not fight | allied wings |
| Manifest run | Moved into Narrow Crossing (Customs → Ore Crown Gate), named the Crown corridor, slowed (lock build 70/s, decay 110/s; interceptors at 6–26 s) so a starter Kestrel with a cargo rack can fly it; a Burro flying straight is caught | evasion pass |
| Crown Watch demand | Alloy and plate demand raised (target 150/200 → 400) because station stock never recovers and a fleet route stalled at 94 | M4-11 stock recovery |
| Balance notes for the owner | 4.3 fight also pays the 6,000 Cr Red Wake bounty (16k total); the fleet route costs ~12k against 8k (you keep the ship); the buy route nets +1.5k and a permit | balance pass |

## 2026-11-28 — combat depth (M4-13)

| Topic | Decision | Revisit when |
|---|---|---|
| Damage model | Four types (kinetic, energy, ion, explosive). Shields take the shield resistance for the type; hull takes 1 − (1 − armour)(1 − type resistance). Caps per masterplan: type 50%, armour 60%, total 75%; every hit does at least one point. With no resistances the result is exactly the old formula (tested). Each gun keeps its masterplan hull/shield multipliers | — |
| Heat | 0–100 shared by guns and mining tools; 80% output from 80, locked at 100 for 3 s, resume below 70 (masterplan marks). **Cooling by hull class instead of the masterplan's flat 4/s firing, 12/s idle**: small 9/14, medium 18/24, heavy 26/34, capital 38/50 per second, because every fitted gun fires at once since M4-09c (a 3-gun Jackal would fire ~35% of the time at the flat rate). Stock mining lasers cannot overheat alone; docking cools at once | heat feel on devices |
| Subsystems | Every 30% of max hull lost knocks out the next subsystem (engines → weapons → shield generator), one at a time, 6 s for the player and 5 s for enemies; docking repairs; a boss's phase change restores; never permanent | — |
| Slot sizes | By hull class (masterplan): small S; medium S/M; heavy and capital S/M/L. One adaptive plating and one phase screen per ship | reactors |
| Editions | Generated at load: Efficient (−15% power, −8% effect, ×1.05 price), Heavy-Duty (+15% effect, +20% power, heat and mass, ×1.15), Precision (+15% range, tracking or recharge, −8% effect, ×1.10). Masterplan prices where given, the rest reasoned in the content note; tested that no edition is a pure upgrade | balance pass |
| Weapon reconciliations | Plasma lance range 150 (owner brief "short"; masterplan 460 scales to ~220); the railgun's poor tracking is a damage multiplier by target size, not a hit chance (no randomness); missiles have no ammunition yet; enemies have no heat (their fire rhythm limits them); enemy missiles at convoys or structures hit at once | ammunition |
| Reactors | Deferred: hulls have no reactor slot (adding one changes every hull's slot list) | power pass |
| Boss retune | Breaker hull 900 → 3,600, shield 220, 15% armour, energy resistances, softer guns, thresholds 1000/720/200: 7.4 min with the starter autocannon (one retreat), 6.1 min with 3.2's ion cannon, 2.6 min with two lasers (an energy counter-fit). Crownbreaker hull 4,800 → 4,000, 15% armour, point defence, thresholds 850/550/180, a missile salvo last broadside: 4.9–5.9 min with the chapter 4 Jackal, 2.7 min with a railgun/missile fit. The Crownbreaker sits near a cliff (at 4,300 hull the plain chapter 4 Jackal loses) | balance pass |
| Retuned saves | A save made mid-fight before a retune has hostile hull and shield capped to the current maximum on load | — |

## 2026-11-28 — recorded audio (M5-AUDIO-01) and the HUD (M4-12)

| Topic | Decision | Revisit when |
|---|---|---|
| Recorded audio | PixelLab music and effects play through the same groups and limiter as the synthesis; the synthesised recipe stays as the fallback for every cue (missing, slow or undecodable file). Effects load after the first touch; a region's calm take on arrival, tension and combat when danger first asks; moods crossfade between restyles of one song at the same loop point | listening review |
| Audio storage | Cleaned files in `audio/pixellab/clean/` (copied to `public/assets/audio/` by `art:compile`, which never calls PixelLab and needs no ffmpeg); raw takes the cleaned files come from, every effect take and every sidecar in git (about 100 MB); unpicked music takes (181.5 MB) out of git, each still in the PixelLab library by id | repository size |
| Audio levels | Music one linear gain to −16 LUFS (true peak ≤ −1.5 dBTP; no dynamics, which would break the loop); effects peak-normalised to −1.5 dBFS (a recipe may lower it when MP3 encoding overshoots the −0.9 ceiling) and levelled in the mix by each cue's sample gain, allowing for the limiter's +3.4 dB makeup gain; combat-depth cues targeted per cue (frequent hit sounds −29 to −31 dBFS in the mix, warnings −22 to −23) because their synthesised versions were never measured | listening review |
| Audio spend | Batch total 318 subscription generations in 116 calls of the 800 cap (main batch 305; combat-depth addendum 13, written into the manifest before its calls) | — |
| HUD edge markers | A marker that would clamp under any measured HUD box (status, objective, buttons, minimap, course, target card, actions, sector name, coach card) slides along the edge band to the nearest clear place; boxes re-measured every ten frames and on mirror, text size or window change | phone screenshots |
| Target card | Tries its home beside the actions, the other side, then high on either side; moves when its target's screen circle (plus 10 px) is under it, holds its place while clear, and shrinks to name and telegraph when every place is covered | phone screenshots |
| Fleet events and touch | Only docking, undocking and conversations drop the held touch; a fleet ship's trip only refreshes the Hangar | — |

## 2026-11-28 — PixelLab batch 3 (chapter 5)

| Topic | Decision | Revisit when |
|---|---|---|
| PixelLab approval | Owner approved batch M5-ART-03 for chapter 5 (Pale, The Great Haul): portraits for chapter 5's new speakers (2–4 expressions each), the Pale Procession theme (calm, tension and combat loops), the Comet Maw creature art, and comet, xenon and shipyard sound effects; hard cap **600 subscription generations** (balance 6,948.7 before the batch). Same discipline as batches 1–2 and the audio batch: manifest first, raw results unmodified with sidecars, per-asset provenance, all candidate, never in scripts or CI | after review |

## 2026-11-28 — Pale and chapter 5 (M4-15)

| Topic | Decision | Revisit when |
|---|---|---|
| Who runs Procession Watch | The Choir of Routes (beacon songs, navigation, against tolls): the masterplan names no Pale faction, and it fits a navigation-heavy system and chapter 4's dark beacons. No brokerage | owner story review |
| Xenon mining | Frozen pockets the beam frees at 0.7 of the ore rate (masterplan: "gas uses a scoop module", but no scoop exists) | gas scoop module |
| Pale's "rare ore" | No new resource: the Deep Core has deep veins (230–260% yield) of xenon, volatile ice and comet-borne nickel | rare-ore design |
| Pale Anchor claim | Not built (the masterplan lists it among the claimable rocks); avoided scope growth | owner decision |
| Dormant content | An expedition or band whose system has no sectors is validated but not loaded | — |
| Hazard bands | Pure functions of the tick (telegraph, sweep, idle), burn shields first and drag thrust inside, fixed safe lanes always exist; the Maw regrows its plates inside a band | phone feel |
| Expeditions | No clock before launch; the clock runs only while launched, undocked and in the expedition's sectors; timed events fire once; coolant aboard vents an overheat. The Great Haul launches and hires escorts only at Procession Watch; free hold required 40 (not 60) so a starter Kestrel can launch | balance pass |
| Escrow | Hiring takes the escrow; paid out on haul delivery from your hold at a haul station; a lost ship refunds its share at once; dismissal, tow or recall refunds everything. Escorts take up to 60% of fire aimed at you, not rams | — |
| Comet Maw | 11,000 hull, ice plates (25% through until shattered by kinetic/explosive fire, 14 s open, 4 specimens shed), gulp, inhale; a lure of 30 volatile ice within 420 decoys it in any phase; a creature (no boarding, no standing). TTK 3.9–5.3 min with rail, missile or the chapter 5 kinetic fit; 9–11 min with energy or undefended fits | balance pass |
| Assembler | 1,100 Cr, 12 plates and 4 glass (glass stands in for the masterplan's circuits, which cannot exist before an assembler), power −15; `licence.assembler` from Ivo at the start of 5.1 (power cores need Pale's xenon) | — |
| Shipyard | Masterplan cost (8,000 Cr, 36 alloy, 4 cores), power −35 (the game's scale for 22 kW); three-job queue; 1/2/4 active minutes; finished hulls park at the colony's station; heavy bill reads the 12 armour tiles as 24 more alloy until tungsten exists; plans' extras within 20% of their class bill (checked at load); light plans need `licence.shipyard`, Helix plans `helix.permit`, the Hammerhead `unlock.heavy-hulls` | tungsten |
| Vouchers | Single-use, spent by the next matching build (a named-hull voucher first), returned on cancel. The 5.2 Hammerhead voucher is usable once heavy hulls unlock at chapter 5's exit (the Hammerhead is class H) | owner decision |
| Allied shipyard | Brrk's Mutual assembly berth at Dock Nine: parts from the hold, 1.5× the assembly fee, instant (the masterplan's Klykk rapid assembly), a favour owed | — |
| Chapter 5 reward mappings | "Chemical plans" is a bio-gel blueprint flag (the chemical licence came with 3.3; bio-gel needs biomass, not built); the "shipyard parts kit" is a free shipyard building (like 4.2's trade dock kit); the drone fabricator plan is a blueprint flag (no building yet); `unlock.nacre` is a flag (PIP: the lane is not yet charted) | Nacre, biomass |
| Comet specimens | A new good (220 Cr reference), shed by the Maw's plates and salvaged from five "shed plate" ruins in the Hollow (20 each, guarded by the Maw); sold at the Helix Gate | balance pass |
| Balance notes for the owner | Haul by route (game minutes from 5.2's start): escort in a Kestrel 35.5 min (+22.7k beyond the reward), trips in a Mule 18.9 min (+31.9k), specimens 16.9 min (+44.1k, the most lucrative), fleet 9.3 min of active time (+23.4k). Chapter rewards 40,000 Cr plus 20–45k from the haul; a focused run is much faster than the masterplan's 4 hours | balance pass |
| PixelLab batch 3 spend | 44 calls, 221 generations of the 600 cap (part 1: 101; part 2: 120 including two paid rerolls); 379 remain | — |
| Test timeouts | Tests that compile the whole art set inside a test carry `{ timeout: 30_000 }`; assertions unchanged | — |

## 2026-11-28 — PixelLab batch 4 (chapter 6)

| Topic | Decision | Revisit when |
|---|---|---|
| PixelLab approval | Owner approved batch M5-ART-04 for chapter 6 (Nacre, Things in the Dark): portraits for the chapter 6 cast (Dr. Lian Quill and others, 2–4 expressions each), the Glassmother boss with telegraph, damaged and pacified states, Nacre fauna sprites (shardling, spore ray, armored crawler), the Nacre Gardens theme (calm, tension and combat loops), and creature and vault sound effects; hard cap **700 subscription generations** (balance 6,727.7 before the batch). Batch 3's unused 379 are not carried over. Same discipline as earlier batches | after review |
| PixelLab batch 4 part 1 spend | 43 calls, 196 generations of the 700 cap (6,727.7 → 6,531.7); 504 remain, of which part 2 (the rest of the chapter 6 cast's portraits) plans 280 | — |
| PixelLab batch 4 part 2 spend | 9 calls, 90 generations (6,531.7 → 6,441.7), no rerolls; the batch stands at 286 of 700, **414 remain** (not to be spent without the owner) | owner |
| Refused take | The music service refused to loop one calm take as matching a recording in its catalogue; that take is rejected and used nowhere | if it recurs |

## 2026-11-29 — Nacre and chapter 6 mechanics (M4-17a, M4-17b)

| Topic | Decision | Revisit when |
|---|---|---|
| People vs creatures | `content/species.json` gives every species a `sentient` flag and a form (people, animal, growth); the loader refuses a contact without a species, a creature that is a person, a crew that is not people, and cargo cut from a person. Every catalogued creature, the Glassmother included, is not sentient (masterplan v1.1 §10) | story review |
| Nacre's entrance | A one-cell lane from Pale's Comet Approach, in the Procession roadstead; locked by `unlock.nacre` (5.3) | — |
| Farwatch's market | Sells the ion cannon and no killing guns; buys chitin and relics slightly below the hubs | owner balance |
| Harvesting | Biomass and chitin are cut by the mining beam at 0.7 and 0.55 of the ore rate (no scoop module exists) | gas/bio scoop module (M4-19) |
| Nacre Shell claim | Not built | owner decision |
| Saves | Nacre is content-only (schema 18 unchanged); the chapter 6 mechanics are schema **19** (fauna, vaults, organism scans, spores; v18 fixture) | — |
| Chapter 6 cast | Dr. Lian Quill (human, Farwatch), Tuesday (Thrum), Ink-in-a-Cup (Pelagi, Verdant Accord), Prism-Under-Rain (Quor); chosen from the masterplan's recurring cast | story review |
| Creature catalogue | Five of the masterplan's "six creature variants" (shardling, spore ray, armoured crawler, Glassmother, Comet Maw); the sixth needs story input | owner/story |
| Meridian beacons | Destroyable or EMP'able constructs of a minor faction `faction.meridian-legacy` that never changes standing; shield capped at 300 so the Helix shield frigate stays the most-shielded ordinary enemy | — |
| Glassmother rewards | Hunt: 20 chitin; calm route: 10 research samples (new, 160 Cr); 1,600 Cr each; the loader refuses a gap of more than a third | owner balance |
| Boss length | Hunt 5.9 min with the chapter 6 baseline fit (asserted 5–8), 3.8 with a double autocannon and missiles; the calm route 3.2–4.3 min (shorter than the boss target) | owner balance |
| Plans | "Lab plan" = `blueprint.plan.building.advanced-lab`; "relic technology plan" = `blueprint.plan.recipe.relic-core`; advanced lab power −30 on the game's scale (18 kW) | — |
| Placement at merge | The coordinator moved the spawning reef nest to the Reef Fringe (its wake reached Farwatch Lab) and the Silent Vault onto the Nave Nacre built: consoles north, south-east and south-west in the alcoves (sequence south-east → north → south-west), the seal on the Heart | missions agent's look in the built game |

## 2026-11-29 — chapter 6, Things in the Dark (M4-17c)

| Topic | Decision | Revisit when |
|---|---|---|
| 6.1 "adaptive plating" | 4 `resource.adaptive-plate` to the first claim's storage, exactly the Manta plan's extra; the masterplan's word also matches the Adaptive plating module | owner |
| Manta blueprint | A real shipyard plan: the medium-hull bill plus 4 adaptive plates (860 Cr, inside the 20% cap); locked until 6.2 | — |
| Equal rewards | Both 6.2 routes pay 15,000 Cr and the Manta plan; neither changes standing | owner balance |
| Probe | `landmark.farwatch-probe` at (1950, 1600), salvage exactly one probe, 750 from the spawning reef (its rays guard within 650); the sample sled stays an ordinary cache | — |
| Reliquary wreck | A claim flag only; recovering a 110k heavy hull would contradict the "no heavy hull" exit | chapter 7 |
| Chapter 7 hand-off | `unlock.red-meridian` and `unlock.capital-projects` are flags; Red Meridian is not built | M4 chapter 7 |
| Sentries objective | Optional and done once the vault opens ("Survive … or silence"), as the mechanic counts it | — |
| No lesson card | Heat and biological defences are taught by Quill, the target card and the catalogue toast; a lesson needs a new tutorial trigger | M4-22 |

## 2026-11-29 — play-through runs (owner)

| Topic | Decision | Revisit when |
|---|---|---|
| `qa:capture` runs | Owner: run the play-through "way less frequently and usually after I've approved". Agents do not run `qa:capture` (full or focused `QA_FROM` runs) unless the coordinator has the owner's approval for that run; ordinary verification is `npm run check`, `npm run build` and targeted preview screenshots. Harness changes are committed marked "not verified in a play-through" until an approved run passes | owner |

## 2026-11-29 — flight HUD redesign (owner)

| Topic | Decision | Revisit when |
|---|---|---|
| Direction | Owner: the gameplay screen is "way too full": too much text, data, scattering, worded buttons and boxes; icons matter more and it must be organised far better. Redesign the flight HUD icon-first: bars for vitals, one objective chip, a smaller minimap with one pause icon, one context button, target chips instead of prose cards, short boss banners, one toast at a time | mockup review |
| Process | A clickable mockup of the new flight HUD (cruising, target selected, boss fight) beside today's screen first; no game code changes until the owner reacts to it | owner review |
| Context button | Icon plus one word (MINE, ATTACK, DOCK…), as the masterplan requires a visible label and icon | — |
| Credits in flight | Hidden in flight; a short "+1,070 Cr" when they change; full amount at the dock and in the pause menu | — |
| Icons | Try both: the same ~12 sample HUD icons drawn by the art pipeline (tracked recipes) and by PixelLab, compared side by side | owner comparison |
| PixelLab icon batch | Owner approved batch **M5-ART-05** for the HUD icon comparison, hard cap **120 subscription generations**; same discipline as earlier batches (manifest before calls, raw with sidecars, provenance, candidate) | after the comparison |
| PixelLab icon batch spend | 10 calls, **82 of 120** generations (6,441.7 → 6,359.7); grouped prompts (2–4 symbols a call); 38 remain unspent | — |
| Icon comparison | Both sets exist (`art/recipes/icons/`, compiled as `icon.hud.<name>.<16|24>`; PixelLab picks in `art/pixellab/clean/icons/`, not compiled); evidence `docs/testing/evidence/m5-art-05/` and on the mockup page | owner pick |
| M4-21 | Its HUD items (PIP's lesson card placement, the target card's size, the mirrored Largest-text card, the big-boss HUD) fold into the redesign; the route-lock and map-label fixes remain to do (the agent stopped before committing) | redesign |
| Owner review of the mockup | Owner likes the whole proposal (bars, objective chip, minimap and pause icon, one context button with icon and word, target chip, boss bar and short banner, credits only on change) | — |
| Icon set | The **pipeline** set (our tracked recipes) goes forward; the PixelLab icon candidates stay unused | — |
| Target details | Not a hold-to-open sheet (too much on the left): an **info button** on the target chip opens a full info panel (large picture, what it is, what it is doing, defences, what a scan gives) and **pauses the game** while open; close or tap outside resumes | — |
| Menu system | Owner: apply the HUD redesign to the whole menu system so every menu, option and inventory connects. Plan in `docs/design/menu-system.md` (flight is home; two levels at most; one sheet frame; a pausing ship menu hub; station and colony on a bottom nav; one detail layout per kind of thing; a reserved place for crew) | owner review of the sketch |
| Routing (M4-21b) | `gateRoute` with the player's flags never uses a shut gate; fewest jumps, then least lane fuel, then gate id (no longer list order); without flags it plans over the whole chart (shuttles and fleets stay within a system). Some flagless routes changed by the tie-break (Cinder–Pale now via Kepler) | — |

## 2026-11-30 — owner answers on the HUD and menus; translator voices start

| Topic | Decision | Revisit when |
|---|---|---|
| Menu extras | Remote fleet job orders, remote colony orders, talking while docked, Protect/Jettison and per-line Translate: **saved for later** (not vital now) | later |
| Secondary buttons | **Icon only** (no small word under the icon) | — |
| Boss bar placement | Kept (bar and banner move to the bottom edge when the boss is high); the owner will try it | owner play |
| Message history | Keep an **organized history** of messages, saved (not session-only) | — |
| Target chip hint line | Moves to the **info panel** only | — |
| Chapter 7 | Waits | owner |
| Translator voices | Owner: start now, chapter 1 first, and show it. Voiced translator lines with digital warble, introduced in play as a balky translator the player has to bang into working, so the odd synthetic voice is part of the joke. Network for Hugging Face (Kokoro) was declined; the route is an offline engine from the standard package sources (eSpeak NG, GPL tool used at authoring time only; clips are tracked assets with provenance; nothing GPL ships) | owner listening |
| Voice engine (after research, owner-approved) | **Kokoro-82M** (hexgrad, Apache-2.0 code and weights, confirmed on the Hugging Face API 2026-11-30): the most-cited free commercial local TTS in 2026 roundups and user comments; small, CPU-fast, 54 preset voices. Rejected: XTTS-v2, F5-TTS, Fish Speech, Llasa (non-commercial); Piper (GPL engine, many English voices research-only); Chatterbox (MIT but GPU-oriented, watermarked, reportedly unmaintained). Qwen3-TTS VoiceDesign (Apache-2.0, 1.7B) noted for later distinct alien voices. eSpeak NG only for "broken translator" bursts. Download only from the official hexgrad repo (or its official ONNX export); record the CC BY training-data attribution in credits. Owner approved allowing huggingface.co and its download hosts on the personal environment | owner listening |

## 2026-11-30 — owner PC playtest decisions (M6)

| Topic | Decision | Revisit when |
|---|---|---|
| Feedback plan | Every idea from the owner's PC session sorted in `docs/design/owner-feedback-2026-11-30.md` with tickets and waves | — |
| Music direction | Move from "classical, symphonic, orchestra" to **neon / neo cyber folk**, with each region its own unique vibe and styling, "indie trendy quirky" | after the pilot |
| PixelLab batch M5-AUDIO-02 (music pilot) | Owner approved a pilot first: **Anchor of Home** (calm, tension, combat) and the **title theme** in the new direction, **hard cap 100 subscription generations**; same discipline as earlier batches (manifest before calls, raw with sidecars, provenance, candidate, no vocals) | owner listening |
| Sector size | **Double every sector now** (owner): scale all 18 sectors and move every place, then retune travel and missions; after wave 1 merges (M6-WORLD-01 touches the same content) | — |
| Music pilot spend | 11 calls, **74 of 100** generations (6,359.7 → 6,285.7); 26 unspent; no take refused; the orchestral takes kept under their ids with rollback notes | owner listening |
| Music pilot verdict | Owner: "a little too whimsical still … more gritty and folk … mid-speed … not so happy". Redo Anchor of Home (calm, tension, combat) and the title (calm, tension) in that direction | owner listening |
| Music redo budget | Owner added **60** generations to batch M5-AUDIO-02 (**86** available: 26 left plus 60) | — |
| Translator voices verdict | Owner: "cool", but wants more distortion and **pitch movement in the voice itself** (not only fuzz on top), keep the repeats and stutters; **a vocal profile per species**; the Klykk (Brrk, Tikk, Zekk) **androgynous, mid-pitched**, with little vocal "stim" pieces (clicks, chirps, tics) | owner listening |

## 2026-11-30 — readable combat: slower fire, side-coded shots, firing arcs (M6-COMBAT-01)

| Topic | Decision | Revisit when |
|---|---|---|
| Starter fire rates | Slower, bigger shots at the same damage per second (owner: "firing should be slower, so when you get faster fire later it's cool"): autocannon Mk I one shot every 15 ticks (2/s, 8 dmg a shot; was every tick, drawn as 10 bolts/s), pulse laser every 20 (1.5/s, 12 a shot), ion cannon every 24 (1.25/s, 7.2 a shot). Railgun (60), missile rack (45) unchanged; the plasma lance stays a continuous beam (the late, fast gun). Sounds follow the cadence | owner feel on devices |
| Faster fire is earned | Precision editions cycle 30% faster (`cadencePermille` 700: autocannon 11 ticks, pulse 14, ion 17, rail 42, missiles 32), sold from chapter 4 at Helix Gate; Efficient and Heavy-Duty keep the standard cadence. No Mk II guns were added (owner question) | Mk II guns |
| Firing arcs | Mount per hardpoint (`content/combat.json` `mounts`, `mount` on every hull weapon slot and every hostile): fixed forward 40°, port / starboard 220° on their own flank (20° across nose and stern, never the other flank), dorsal turret 300° (blind astern), hostile broadside two 120° flank arcs, omni for creatures and constructs only. Every hull mount covers the nose (checked at load). Stateless: turret aim is a pure function of the bearing, drawn eased; no save change | owner play |
| Bringing guns to bear | Firing with the stick at rest, the ship turns its nose to the target at its own turn rate when a gun is out of arc (and keeps a fixed gun centred); with the stick in hand the pilot steers and guns out of arc hold. Keeps touch play and the TTK harness pilots working | owner play |
| Hostiles | Fixed-mount raiders turn their nose onto you while circling (strafing), broadsides turn a flank, turrets fly their path; turn rates per hostile (Gnat 200°/s … Crownbreaker 35°/s); they fire only in arc | — |
| Out of arc | The info panel says "Out of arc: turn to bring guns to bear" (or "N of M guns bear · K out of arc"), and the big button reads NO ARC with a warning icon instead of FIRING | — |
| Boss retune | Arcs cost uptime when the pilot dodges (side guns and the turret's blind arc), so two bosses ran past their asserted windows (perturbed-start medians: Breaker with the chapter 3 AC+ION Jackal 6.1 → 8.8 min, Comet Maw with the chapter 5 fit 5.4 → 8.2). **Breaker hull 3,600 → 3,000, Comet Maw 11,000 → 8,800**; now 6.8 and 6.5 (asserted 5–8, unchanged). Crownbreaker (6.2 / 5.4) and Glassmother (7.1) left as they are, inside their tests' windows; the Crownbreaker's plain fit is now over the 3–6 recorded in M4-13 (owner question) | balance pass |
| Shot looks | Ours: teal-edged dash with a solid trail, teal-edged beams, teal-rimmed missiles with an unbroken trail, a pale muzzle cross. Theirs: coral-edged diamond with a broken (dotted) trail, coral-rimmed missiles with a dotted trail, a coral star flash. Shape and trail rhythm differ, not only hue. Colony turrets draw as ours | owner review |
| Hardpoints | Every shot leaves its gun's muzzle (the kit's barrel tip on its slot anchor); new anchors on the Kestrel, Needle, Jackal, Burro, Lantern, Osprey, Wasp and Reliquary, composites keep gun anchors; candidate kits for the autocannon, pulse laser, ion cannon and a turret ring; turret and side guns swivel, fixed guns do not. Missiles still launch from the ship's centre in the simulation (fixed in M6-FIX-02: from the rack's hardpoint) | owner art review |
| Turn assist | Owner: **fully manual** turning; remove the turn-to-bring-guns-to-bear assist | — |
| Turret kits | Owner: a bit bigger, or drawn on top of the ship so the swivel reads | — |
| Pelagi plumes | Owner: **bio-green** | — |
| Damage stage 1 | Owner: make it **stronger** (below 60% hull) | — |
| Long simulation tests | Campaign tests that simulate many game minutes over the doubled sectors get an explicit `{ timeout: 30_000 }` with a comment (the random-command stress test 60 s); assertions never change; vitest's 5 s default stays for everything else | if a test's runtime keeps growing |
| Music redo spend | 17 calls, 78 of 86 (6,285.7 → 6,207.7); batch total 152 of 160; one loop refused as matching a catalogue recording; the service caps the exclude list at 200 characters | — |
## 2026-11-30 — translator voices rework (M5-VOICE-02, authoring session; owner listening pending)

| Topic | Decision | Revisit when |
|---|---|---|
| Pitch movement | In the voice itself, before the fuzz: word repeats with pitch steps, TD-PSOLA pitch and formant motion (drift, wobble, jumps on stressed onsets), tape slow-downs and granular stretches, our own code (`tools/voice/motion.ts`), seeded per line. ffmpeg's rubberband was available but not used: a time-varying curve per 5 ms frame and per-grain formant control are simpler in our own PSOLA, and nothing new is needed | owner listening |
| Vocal profiles | One per people in `audio/voice/profiles.json` (validated against `content/species.json`), plus the translator's own voice (`bf_emma`, as before) for its status lines. Humans: no translator, no voice. Presets now scale each profile's motion (`booting` bends it hardest) | owner listening |
| Klykk voice | `af_heart` + `am_puck` averaged 50/50 (measured median 158 Hz, between 203 and 117 Hz), +0.4 semitone, formants ×0.97; procedural clicks, tics, chirps, hums and trills between phrases and in pauses | owner listening |
| Strength | The working preset is stronger (more warble, ring-mod, flange, 8-bit crush, more stutters); Whisper still keeps 77-100% of each working line's words | owner listening |
| Voice provenance | `audio/provenance/voice.m5-voice-02.md` now covers the clips; the M5-VOICE-01 record is kept as history | — |
| Voice casting plan (owner) | Humans get voices too (Trade Basic: no translator warble, only a light radio/comms colour). Named story characters each get a unique voice (today 12 aliens + 9 humans + PIP + the translator = 23). Generic NPCs use two base voices per race (A/B, 12 races = 24 templates) plus a **seeded per-NPC variation**: pitch ±2 semitones, formant ±4%, speed ±6%, a different voice blend, and 2–3 effects drawn from the race's own pool (never the same effect on everyone). About 47 voices to design now, about 55–60 for the full campaign; NPC variety is unlimited and costs nothing (local Kokoro) | owner listening |
| Voices on hold; phases | Owner: don't build voices or render lines yet; rework the wording first. The project is ordered in phases A–H in `docs/production/ROADMAP.md` | owner |
| Narrative bible as the writing authority | The owner's `MASTER_GAME_NARRATIVE_AND_DIALOGUE_BIBLE_V4.md` is installed in `narrative/doctrine/` and condensed into the project skill `.claude/skills/narrative-writing/`. House voice and character voice cards (PIP, the translator, Brrk, Mara) are drafts for review. A first sample pass (16 lines changed, 3 kept; 489 to 390 words; 3 em dashes to 0) is a proposal in `narrative/proposals/2026-11-30-sample-pass.md`; `content/` is unchanged until the owner approves | owner |
| Writing direction approved; in-game references | Owner: the sample pass reads better; continue. New rule: words that refer to something in the game (the cargo hold, buttons, items) appear in capitals and a brighter colour in subtitles. Marked `[[X]]` in content, rendered by the text boxes (M6-TEXT-02, not built). Mara pass proposed in `narrative/proposals/2026-11-30-mara-pass.md` | owner |
| Text layout and comedy (owner) | Not terse: keep passages as long as they need, but lay them out so each change of thought is visible (new line per thought, new page per subject). Preserve the comedy: every pass lists the jokes first and reports kept, added, cut. In house-voice and the skill; the box changes are M6-TEXT-02 | owner |
| Full skill pass | The earlier three passes skipped context checks. A full pass over all their scenes found stale directions (Ool) and a stale distance (Mara) from the sector doubling, and showed the tutorial card is already PIP's (no speaker tag or skip control needed). The skill now requires verifying numbers against data and ends every pass with a checklist | Claude, owner asked |

## 2026-11-30 — text layout markup (M6-TEXT-02)

| Topic | Decision | Revisit when |
|---|---|---|
| Markup format | Plain JSON strings, three marks: `\n` = a new line in the same page; a blank line (`\n\n`, any run of two or more newlines) = a new page; `[[TERM]]` = an in-game reference, shown without brackets, in capitals (the text is upper-cased on display too) and in the reference colour. No other markup. A mark that does not close, an empty `[[]]` or a nested `[[` is shown literally, never swallowed; `lintNarrativeText` reports it. Parser `src/application/text-layout.ts` (pure), renderer `src/ui/rich-text.ts` (text nodes only, never innerHTML) | a second kind of mark is needed |
| Paging | Only the conversation box pages: one page at a time, Continue (▸, 1/2, a 48 px button) or a tap on the text turns it; replies appear on the last page; a one-page line behaves exactly as before. The translator's glitch frames play over the first page only; turning a page stops them. The voice plays once per line (paging never restarts it). The coach card, the History aside, the Journal's comms replay and the Lessons detail show the whole text with its lines and references (a blank line is a gap, no paging) | owner play |
| Reference colour | CSS custom property `--text-ref`: warm amber `#FFD27A` by default and on the workhorse, corporate and holo-glass monitors; white-hot `#FFF6D8` on the amber patched CRT (whose text is already amber); brass `#F6E08E` on the green surplus CRT. Bold, slight letter spacing. All palette colours. Candidate until the owner sees it | owner review |
| One-line places | Toasts and the saved message log, the objective strip, the comms list's first line, the lesson list rows and titles, aria labels and the voice test's word check use `plainText` (references in capitals without brackets, breaks as spaces). Content keeps the raw string; the save schema is unchanged (the log already stored one-line toast text) | — |
| Lint rules | `lintNarrativeText`: unbalanced or nested `[[ ]]`, empty reference, lowercase in a reference, em dash, empty page or line, more than 3 newlines in a row, more than 50 words a page (markup stripped). Tested on fixtures only; a test over the shipped content is added by the coordinator after the parallel rewrite merges. The loader's length limits (dialogue 600, lessons 140/280 characters) count the markup and were not changed | the rewrite lands |
| All dialogue rewritten by the skill (owner) | Applied to all 84 dialogue files and the tutorial; a shipped-text lint test now enforces the mechanical rules; future writing follows `.claude/rules/narrative.md`. Voiced lines keep their words until re-voicing (owner hold) | owner |
| PIP's name and the pilot (owner) | Keep the name PIP, explained in a new boot sequence (Pilot Interface Programme; the previous owner called him Pip, the one light on the dash that never went out). Character selection: look and name only; characters keep calling the player Kestrel. Portraits: PixelLab batch M6-ART-PILOT, 12 portraits, cap 200 generations (owner-approved 2026-11-30). Built straight away, no mockup (owner) | owner |
| PixelLab batch M6-ART-PILOT (2026-11-30) | Twelve player pilot portraits `portrait.pilot.01…12.neutral` (96×112, Mara's neutral as style image), one generate-image-v2 call each, no rerolls: **120 of the 200-generation cap** (balance 6086.7 → 5966.7). Listed in `content/portraits.json` `pilots`, apart from the speakers; served by `npm run art:compile`. Records `art/provenance/pixellab-m6-art-pilot.md`; sheets `docs/testing/evidence/m6-art-pilot/`. Pilot 08 reads as an older man, not androgynous as prompted. All candidate | owner review |
| PixelLab M6-ART-PILOT addendum B: 10 men and 10 women (owner, 2026-11-30) | The owner extended the pilot set to exactly 10 men and 10 women within the same 200-generation cap. The twelve read as 6 men (01, 04, 05, 07, 08, 10) and 6 women (02, 03, 06, 09, 11, 12); manifest notes for 04, 08 and 12 now say so (prompts unchanged). Addendum B (`addendumB` in `art/pixellab/manifest-m6-art-pilot.json`, committed before any call): men 13-16, women 17-20, same settings, gender stated plainly in each prompt; one call each, no rerolls: **80 generations, batch total 200 of 200** (balance 5966.7 → 5886.7). Picks 13/2, 14/1, 15/2, 16/2, 17/2, 18/3, 19/1, 20/4; none needs a redo. Listed in `content/portraits.json` `pilots` and `content/pilot.json` (default face unchanged, 01). All candidate | owner review |
| PIP's boot sequence and the pilot built (M6-PILOT-01; save schema 23) | New game only (not Story replay, not Continue): the story, PIP's terminal boot and "I am PIP" as before, then a self-check, the pilot record (a portrait picker over `content/pilot.json`'s 12 faces `portrait.pilot.01`…`12`, placeholder frames until the M6-ART-PILOT art lands), a name (1-16 characters after trimming and NFC; letters incl. accented, digits, space, ' - .; default Kit Marrow; Random from 18 names), PIP's one-line confirmation, and the optional "What does PIP stand for?" / "Let's fly.". Skip anywhere = default face and name. Lines in `content/pilot.json` (content data, validated and linted), the step order in `src/render/pilot-script.ts` (pure). State: `pilot { name, portrait }` set only by the `SetPilot` command (new game hand-off; Ship tab Pilot card Edit); schema 23 migrates 22 with the default pilot (fixture `save-v22-onboarding-mining-first-rock.json`); a face no longer listed falls back to the default face. Shown on the title's Continue, the Ship tab's Pilot card, and as the reply label in dialogue History and the Journal's comms replay; no dialogue line changed. Writing pass `narrative/passes/2026-11-30-pip-boot.md` | owner review of the lines, names and look |
| Mission and journal text (M6-TEXT-04a) | Journal summaries say why the mission matters and its defining choice in 50 words or fewer, never the objective list; objectives are instructions, verb first, with no "Optional:" or "Or" (the journal adds those). Journal, HUD strip, map labels, Jobs and Expedition text render no layout markup, so they carry no `[[X]]` and no line breaks; buttons stay in plain capitals. Enforced by `tests/unit/mission-text.test.ts` | owner |
| Codex and item copy (M6-TEXT-04b, pending owner review) | Peoples entries: what they look like, then one custom acting on something ordinary (bible IV.3, T33), in a plain reference-book voice; not every entry jokes. Item copy: what it is and what it costs you, every number matching its effects. Toasts: the HUD shows only a 34-character chip, so the first clause (or an explicit `short`) must carry the news; the log keeps the sentence. No `[[ ]]` in codex or item content until those surfaces render it. | the owner reviews `narrative/passes/2026-12-01-codex.md` and `narrative/style/cards-codex.md` |
## 2026-12-01 — small fixes (M6-FIX-01; save schema 24)
| Topic | Decision | Revisit when |
|---|---|---|
| Rock fields saved as changes; missiles from the muzzle; info panel and standing lesson | Save schema 24 writes each rock list (current sector and every parked one) as only the rocks that differ in any field from `generateSectorRocks` for that sector, matched by id; the rest are laid out again from content on load. A list that cannot be rebuilt exactly (reordered, missing rocks, unknown sector) or a save written without content is stored whole and named in `wholeRocks`. The game state is unchanged; v23 saves migrate untouched (every mined, emptied and loose rock as written). Untouched rocks now follow this build's layout if a later content change moves a sector's field (the v22 migration already did this). Measured: a mid-campaign test save (14 sectors visited, 8,389 rocks, about a fifth of each field mined) 1,316,284 → 306,937 characters; the v23 fixture 368,154 → 50,089; a fresh game writes no rocks. Layouts are cached per content (first full save about 0.1 s in Node, then about 5 ms). Missiles: the simulation still puts a missile up at the launcher's centre (hardpoint positions are art anchors, not domain data); the render draws it from the launching rack's muzzle (identified by its launch tick and the gun stagger) and eases it onto its simulated path over 9 ticks, hostile missiles likewise from their gun anchor. Icons: a HUD icon drawn only at 24 px shows its 24 art in a 16 px line rather than nothing. A status already in a target's detail ("Shooting at you") is not repeated as its own line; a boss's Charging keeps its line. The standing lesson points at `#btn-standing` from any menu page (the menu opens on the Journal), revealed through the Codex rail button; tapping a revealing button no longer counts as having seen a lesson, and the tap is matched by selector, not the node last found | owner review; a sector's layout changes in content |
| Ship part animation is pre-rendered poses, not runtime rotation (M6-SHIP-ANIM-01) | Animation is data: a maker family's generic set (`art/recipes/ship-anim.json`) plus an optional `anim` block of articulated parts in a hull recipe (rectangles of the grid with whole-pixel travel per channel: thrust, brake, dock, hit, loose, idle). `art:compile` moves the parts in the character grid, re-shades and re-outlines, carries mounted kits along, and packs the poses into a second atlas (`poses.png`), so the sprite atlas and every existing hash stay as they were (142 new ids: 141 `<sprite>@<pose>` frames and `atlas.poses`). The flight scene picks a pose from what it already reads (throttle, brake input, dock radius and the Docked/Undocked events, hull share, hull hits) and never changes game state. Reduce motion: poses snap, no knock-back, jolt, rattle or idle cycle, steady lamp. All candidate art | agent (owner to review) |
| Stations larger, traffic, random encounters (M6-WORLD-02; no schema change) | Stations drawn at a whole 2x scale (`scale` in sectors.json) with collision doubled and the dock reach past the hull kept (Freeport 200 to stay the widest); tows and drones wait on the apron; rock fields keep the 1x footprint so no rock moved. Traffic is render only, a pure function of sector and tick. Random encounters are derived from the game seed and tick in 150 s windows (50%, never two running); hostile ones are an ordinary raid out of schedule (lead marked `random:…`, escorts), only while raids are on, never near stations, in fights, set pieces, scripted posts, the wilds or the onboarding; reward once on a kill or capture; a find uses one flag that replaces the last. Evidence `docs/testing/evidence/m6-world-02/`. Owner to tune: 2x size, rates, lineups, rewards, PIP's lines | candidate |
| Every line voiced; casting; per-page clips; review statuses (M5-VOICE-03, owner 2026-12-01) | The casting sheet `audio/voice/cast.json` maps all 23 speakers (21 dialogue speakers, PIP, the translator) to a Kokoro blend, speed, accent, pitch and formant offsets on their species profile, and named effects (plain words, partial overlays on the chain); humans are heard straight with a light radio colour (`comms`: no warble, stutter or glitch), PIP on the ship's intercom (`intercom`, his own bm_daniel/am_echo voice, never the translator's bf_emma), aliens through the translator (`working`). Unique within a people: no two named characters (and no two humans) share a lead voice and sit within 1.5 st, 3% formant and 5% speed (tested), and a measured report (median f0, f0 range, spectral centroid) flags pairs that sound alike; its first pass flagged Rook/Mara and Brrk/Zekk, both recast. Generic NPCs: templates A/B per people plus `npcVoice(people, id)`, a pure seeded variation (pitch ±2 st, formant ±4%, speed ±6%, a blend shift kept within the template's sex, 2-3 non-clashing effects from the people's pool). A paged line has one clip per page (`voice` is a string or a list as long as the pages, validated); page 1 speaks when the line opens and turning the page stops it and says that page (supersedes M6-TEXT-02's "the voice plays once per line"). Only the clips near the line (its pages and the next lines' first pages) decode ahead, and the rest are released. Recipes are generated per conversation into `audio/voice/lines/` by `tools/voice/lines.ts`; `[TRANSLATOR: ...]` parts keep the translator's voice, stage directions are unsaid, Rill's "(Sung...)" pages are sung. Every cast entry, generic template and species profile carries `review: candidate / approved / redo` for the owner. Mono 48 kbps, -18 LUFS, true peak -2 dBTP: 741 clips, 42.4 MB. Not voiced: the tutorial coach card and the pilot-boot panel (owner's option) | owner listening (auditions) |
| Sprite lighting by palette-ramp steps (M6-ART-LIGHT-01) | Light is applied in a shader as whole steps along each pixel's own palette ramp, from light data the art compiler lays out beside the atlas (tilt from the silhouette, plus tone relief for stations and rocks; ramp slot), so lit sprites stay on the palette and ship drawings are unchanged. Chosen over Phaser's Light2D (smooth colour gradients, off-style) and over pre-lit sprite copies per direction (atlas several times larger). Each background recipe names its star (`light`); planets, moons and comets must face it within 50°. Living planets are now softened with the far sky (owner: "blurred along with the rest of the background"); the sky budget rose from 5,000 to 6,000 units. Pose frames (M6-SHIP-ANIM-01) carry their own light data (`poses-light.png`), so a posed hull lights like its rest frame. No player quality setting: the in-page A/B showed no frame-interval change; `setLightQuality` and a QA hook stay for a phone run | agent; owner to review the look |

## 2026-12-01 — world art (M6-ART-WORLD; no schema change)

| Topic | Decision | Revisit when |
|---|---|---|
| PixelLab batch M6-ART-WORLD (owner, 2026-12-01) | Owner approved 8 dock backdrops, 2 glyph fonts, 31 item illustrations and 12 species plates, hard cap 560 generations. Used **402** (backdrops 200, fonts 45, items 37, plates 120) by the receipts; one font and six item retakes, each recorded in the manifest before its call. Record `art/provenance/pixellab-m6-art-world.md` | owner art review |
| Where the illustrations are mapped | A new presentation file `content/illustrations.json` (station → backdrop, resource → item art, people → plate; glyph fonts by language, the peoples whose garble they draw, or a vault), loaded by `src/content/illustrations.ts`. A station or vault that is not loaded (a dormant system, or cut from a test's content) is skipped rather than refused; resources, peoples and languages must exist. No game state reads it | — |
| New compiled kinds | `item.<name>` 64×64 and `plate.<name>` 128×128 (hard alpha, transparent background, at most 32 colours) in registry `items` and `plates`; `font.<name>.ttf` (TrueType, at most 256 KB) copied into `public/assets/fonts/` and listed in registry `fonts`; dock backdrops are ordinary `scene.dock.<name>` scenes. Each needs its provenance record | — |
| Dock backdrop presentation | Behind the station screens' body only (header and bottom bar unchanged), under a scrim in the monitor's screen colour (86% under the hold list, 70% elsewhere), at a whole number of device pixels per art pixel covering the body; a 24-step drift of 24 CSS px over 48 s, off under Reduce motion | owner look on a phone |
| Glyph fonts beside words | Glyph text is never alone: a garbled translator line draws its raw signal (the warm-up frame without its bracketed notes) in the speaker's people's font above the readable garble, and screen readers get the real line; hail tokens and Codex phrases show glyphs over the bracketed transliteration; a vault console shows its glyph word in the relic glyphs over "Glyph: <word>". Only Klykk has a speech font; other peoples' garble stays as it was | owner |
| Item art at phone widths | 2x beside the words on wide screens; 1x above the words below 900×560 so the narrow detail column keeps its width | — |

## 2026-12-02 — the Falserocks (M6-FAUNA-MIMIC; save schema 25)

| Topic | Decision | Revisit when |
|---|---|---|
| Falserocks (owner request 2026-12-02: all three, PixelLab cap 150, from chapter 2 on) | Ambush grazers that grow an iron crust and lie still among real rocks; animals following food, never monsters (codex, scan lines and PIP say so). **Glintback** (working name Lurker): a chosen large ferrite layout rock, drawn as the family's rich form; wakes on the mining beam, a 3 s hover within 80 of its surface (it stirs first), or a colony drone working it; holds still 1.2 s while its crust cracks (no fire; the end is fixed at the wake, so shooting cannot stretch it), then goes for engines above 35 heat; calm, it goes home and is a rock again; killed, half its rock's yield in ferrite plus 2 lure ore are scooped up and the rock is gone until the sector refreshes. **Pebble mites**: gravel beds beside small rocks; flying within 90 of one wakes four mites that chase (shootable, hull 10), latch within 28, each drinking 3 heat a second and costing 12.5% of speed and thrust (50% at most, 4 at most) for 8 s; a dock scrapes them off; the bed is empty for 5 minutes. **False moon**: one extra rock (radius 56) appended to the Ore Crown's layout; wakes on its second separate mining start or drones on it, rolls over (2.4 s), swats within 420 of where it lay, rolls back into a moon when calm; killing it costs 2 Farwatch standing. None wake before `mission.ch1.hollow-17` is complete, while the onboarding or its replay runs, or anywhere in Dock Nine's field (the loader refuses Falserocks in the new-game sector) | owner review of names, numbers and art |
| Placement | Per-sector counts in `content/fauna.json` `falserocks.sectors`, rare early (Shale Belt and Hollow-17: one Lurker and one bed each) and more in wilder sectors (Ore Crown 4 and 3, Narrow Crossing 3 and 3; Pale and Nacre have no ferrite, so beds only). Which rocks and where: a hash of the sector seed over the generated layout (no random draw, no rock moved, saves unaffected); only an untouched rock is a Lurker. 19 Lurkers and 34 beds in all; the wing cap of eight bounds what is awake at once | owner tuning |
| Lurkers mimic one family only | The Lurker's unfurl clip starts from one rock sprite, so Lurkers pass only for ferrite (the crust is what they eat). Other families would need their own awakened art and clips | owner wants more variety |
| Save schema 25 | `fauna` gains `beds`, `moonHits`, `dwell`, `latched`; wing groups `lurk:`, `moon:`, `bed:`. v24 saves migrate with nothing woken; a rock list stored whole gains the false moon (fixture `save-v24-ore-crown-whole-before-falserocks.json`). A sleeper's own rock is not solid, drawn or selectable while its creature is out | — |
| Catalogue past six | The Farwatch catalogue now has eight entries (the masterplan's explorer goal says six variants). The three Falserocks are ordinary entries recorded by a focused scan | owner: does the explorer goal become eight? |
| Farwatch contract 6.4 "The Moon That Moves" | A side mission (not primary, so it never takes the pin) that starts when chapter 6 ends (after 6.3, so it cannot steal the pin from 6.2 or 6.3): Quill's call; deep scan the moon (`falsemoon.bio`); wake it and scan it awake, then let it settle (`falsemoon.settled`, set only when a moon read awake settles); her verdict by transmission; 10,000 Cr and 5 Farwatch standing. A killed moon comes back when the Ore Crown refreshes | owner review |
| Lure ore | New raw resource (reference 260 Cr), only from glintbacks and the false moon. Listed only at Farwatch Lab (Nacre: target 60, 2 in stock), so before chapter 6 it can be carried but not sold; listing it at a Cinder or Kepler station was tried and left out (a buy-only listing breaks the no-profit trade rule tests, and the owner should choose where it sells); no recipe uses it yet | **owner decides its use** (a recipe, a lure for the Comet Maw, research) |
| Words | PIP lines and Quill's call and verdict through the narrative skill, voiced in their cast voices (13 clips). Names proposed in `narrative/passes/2026-12-02-falserocks.md` (Glintback for the Lurker; the others kept) | owner review |

## 2026-12-03 — missiles from hardpoints, escorts obey arcs (M6-FIX-02; no schema change)

| Topic | Decision | Revisit when |
|---|---|---|
| Hardpoints in content | Every hull weapon slot gains `at` in `content/hulls.json`: the hardpoint's place (world units from the pivot, ship facing north), copied from the art's slot anchor and held equal to it on the base sprite and every composite by `tests/unit/hardpoints.test.ts` (the loader refuses a weapon slot without one, or one on any other slot). The simulation reads only content, never the art registry | a hull's art anchors move (the test fails until `at` follows) |
| Missiles from the rack | The simulation launches a player missile from its slot's hardpoint turned with the hull (`playerLaunchPoint`), and a hostile flying a hull (the Sifter missile raider, the Crownbreaker's Leviathan) from the gun the renderer draws firing on that beat (`hostileHardpoint`: a broadside from the flank facing you, rippling every 9 ticks, the shared `HOSTILE_GUN_BEAT`); creatures (the spore ray) still launch from their centre. The renderer now eases only the barrel's few pixels (kit tip minus hardpoint) onto the simulated path. Missile state is unchanged in shape: positions are transient, so no schema bump | the kit barrel should count in the simulation too |
| Escort arcs | Escort offers gain a `mount` (kind and turn rate, as hostiles): Union pickets fixed at 160°/s, Klykk contract escorts turret at 80°/s; never omni. An escort ship fires only when its quarry is inside its mount's arcs at its own heading, and turns in its formation slot toward the heading `mountFacing` gives (the hostiles' rule) when its quarry is within 1.5 times its reach, else back to the formation heading; docked it sits at the formation heading. Its quarry is the hostile you selected, else the lead hostile while it attacks (the same rule as its guns). The saved escort `heading` already existed, so no schema change | owner: the pickets' and Klykk mounts and rates; escort shots are still not drawn |
## 2026-12-03 — menus and HUD at PC sizes (M6-UI-PC; no schema change)
| Breakpoints | 1200×700 (laptop), 1500×850 (desktop monitor), 1800×1000 (large monitor), by width and height, so phones in landscape match none and keep every size they had. Defined once for CSS (`src/ui/hud.css`) and JS (`src/ui/sheet.ts`); tablets fall in the laptop tier | owner looks on a tablet |
| Type scale | Root font ×1.15 / ×1.3 / ×1.45, multiplied by the text-size setting | owner: too big or small on the PC |
| Pixel pictures | Whole multiples only: `zoom: 2` from 1600×900 on 24-px icons, HUD icons, portraits and PIP's face; item art 2x → 3x where the detail has room; plates 3x; sprites drawn into larger boxes at whole scales (at most 4x, as before). 16-px icons in text stay 1x | owner art review |
| Detail split | A detail wider than 46em with words and a body: words and buttons left, body right (`.dt-body`, `display: contents` elsewhere) | owner |
| Largest text on PC | Two panes from 1280×720 (phones still one pane) | owner |
| Ship page on PC | Advanced stats unfolded | owner |
| Tab labels | Never squeezed (the row scrolls); icon-only below 640 px of header, measured on the header (a size container), not the window | — |

## 2026-12-04 — the brother playtest (`docs/design/owner-feedback-2026-12-04.md`)

| Topic | Decision | Revisit |
|---|---|---|
| Ships at Dock Nine | A small intro selection plus a peek at one larger hull (not the largest, not a battleship); the station's owner and the sector's situation decide the list later | owner, with the station's story |
| Rock regrowth | Rocks regrow in place over game time (not only when you leave a sector) | balance retune |
| Accuracy | Hostile fire can miss; the player can dodge | combat design |
| Docking | Prompt → autopilot or manual → a short entry sequence into a specific entrance; 3–5 s at most; skippable | build |
| Gate jumps | A spectacular jump sequence, not skippable; a Reduce motion version kept for accessibility | build |
| Defeat | Most of the game: disabled and robbed, shown cinematically; much later, enemies can kill and death reloads the latest save | design paper |
| Base building | A design paper first for building upgrades and the visual home rock (conduits, power, flows), with a visual design language | owner review of the paper |
| Phases | P1–P10 accepted as the order of the playtest work | owner |

## 2026-12-04 — combat clarity (M6-COMBAT-03; no schema change)

| Topic | Decision | Revisit when |
|---|---|---|
| Fixed guns gimbal | `mountAim` follows the target inside every mount's arcs, fixed mounts included (the Kestrel's gun sweeps its 40° cone); `tracks` now only says whether a gun swivels on a ring (32 hull headings) or gimbals (64 finer steps, seven poses in a 40° cone). Combat rules unchanged: a fixed gun already fired at anything inside its cone | owner: the gimbal should be hidden or coarser |
| A mount's art shows what it can reach | Outside its arcs a gun parks at its limit (never drawn past it), drawn in steel 2 as a multiply tint, with an ochre tick on a navy rim past the barrel (ochre 4 for 450 ms, then ochre 3; never blinks). Recorded in `art/style/design-languages.md` | owner art review; a remapped dark ramp instead of a tint |
| Your fire bigger | Player flash 2 (3 heavy) and rimmed, light 42 (50); hostile flash 1 (boss 2), light 28 (boss 40); a 1–2 px recoil for a tick. Hostile shots keep their shapes | owner |
| Your fire louder | Every player shot cue at least 3 dB over a hostile shot with its hit sound (measured sample RMS × gain, held by a test): autocannon, pulse laser and plasma samples mixed hotter; the hostile shot cue at most 4 a second (gap 140 → 250 ms), hit cues 220 ms; a shared missile launch at 1.8 (yours) and 0.6 (theirs) | owner listens |
| Auto-target | A hostile that shoots at or rams a ship with nothing selected becomes its target in the domain step (`autoTarget`, a `TargetChanged` event); never over a selection the pilot made, never while docked. Opening fire stays ATTACK | owner: auto-fire instead |
| Combat-start alert | Once per engagement (presentation memory in `src/app/main.ts`, never saved): starts when a hostile first charges or fires at you; ends with no hostile left, docking, or 12 s with nothing engaging. Banner below the ship, a 4 px coral frame pulsing twice in 1.2 s then fading over 2.6 s, a synth sting. Reduce motion and Screen effects off: steady frame, no slide | owner |
| Screens in flight | Each screen pauses or shows the alert with one tap out: the colony sheet (does not pause) gets the banner for 6 s with Back to flight; the rotate hint now pauses the game. Dialogue stops the world; docking stops attacks | — |
| Outages | Their own HUD row: icon, words with the countdown, a bar and one reason line; the big button says OFFLINE while the guns are down. Words plain UI (`narrative/passes/2026-12-04-combat-clarity.md`), not voiced | owner: a PIP bark (would need voicing) |

## 2026-12-04 — PIP's combat barks (M6-COMBAT-03c; no schema change)

| Topic | Decision | Revisit when |
|---|---|---|
| Barks at all | Owner, asked "Should PIP say short lines in fights? Those would need recording too": "Minor lines or phrases". Seven moments: fight starts, shields at zero, hull at or under 30%, a system of yours knocked out, a hostile destroyed, the fight over, guns firing with none able to bear for 4 s. Three variants each, six words or fewer, one sentence (`narrative/passes/2026-12-04-pip-combat-barks.md`) | owner reads the lines |
| How sparse | One bark at a time; at least 8 s of game time between barks and after any other PIP line in flight (beacon edge, random encounters); each moment once per engagement except a kill; a moment met in the gap is dropped if it was an event, said later if it is a state that still holds (hull, shields, outage, no arc). Never in a conversation, docked, behind a screen or menu, paused, while PIP coaches a tutorial step, or while a boss telegraph banner flashes | owner playtest: too many or too few |
| Where the rule lives | `src/application/combat-barks.ts` (pure, unit-tested), fed by combat-clarity's engagement (`stepEngagement`) and the game events of the frame; its memory is presentation memory in `src/app/main.ts`, never saved. Variants rotate per moment from an index seeded by the tick (no `Math.random`) | — |
| Where it shows | "PIP" and the line in a small card like his lesson cards in flight (`#pip-bark`, `src/ui/pip-bark.ts`), 2.8 s, no taps: under the vitals, under his lesson card when one is up, or under the minimap, whichever covers none of the outage row, the alert banner, the boss bar and banners, the target chip, the action buttons and the toast. No face (the 48 px portrait would make a bark as big as a lesson card; scaling it down would break whole-pixel art) | owner: a small face |
| Lines and voicing | Text only, in the module's table with stable ids (`bark.<moment>.<n>`), like PIP's beacon-edge lines; **unvoiced, candidate**. Not written to the message log (they are colour, not news) | owner approves the words; then voicing (a recipe per id) |
| Setting | None: PIP's other flight lines (beacon edge, random encounters) obey no setting either | owner: a "PIP in combat" toggle |

## 2026-12-04 — the FIRE button (M6-COMBAT-03b; no schema change)

| Topic | Decision | Revisit when |
|---|---|---|
| Opening fire | Stays a tap after selecting the target (owner: "Clicking on the target and then a big red glowing Fire Button"); no auto-fire. `autoTarget` still only selects | — |
| The word | ATTACK becomes FIRE on the button, its label and accessible name, the info panel, the raider toast and PIP's raider lesson (`[[FIRE]]`). While firing it keeps FIRING (tap again to cease), NO ARC and OFFLINE. The action kind stays `attack` in code and content (`target: attack`), so nothing saved or scripted changes | owner: a different firing word |
| Which targets glow | Only a hostile contact (`TargetView.hostile`: not a patrol checking papers, not a calm creature). A calm creature or a passing patrol, where firing starts a fight or costs standing, keeps the plain red-outlined FIRE, normal size | owner |
| Size | 1.25x the context button (130x90 px times the HUD scale `--hk`) whenever it is about a hostile: offered, firing or blocked, so it does not jump as it toggles. Coach placement already avoids the live action-cluster rect | owner |
| Look | Offered: hazard red 2 fill, hazard red 4 words with a red 0 pixel shadow, red 4 border, red 1 inner ring, a red 3 glow. Firing: red 3 fill, navy words, red 4 dashed ring (the cue that needs no colour), a stronger steady glow. Blocked: dark fill, ochre dashed border, dimmed icon, no glow; no gun fitted, steel. The palette's hazard-red ramp is now `--red-0..4` in `src/ui/hud.css` (tested equal to `art/style/palette.json`) | owner art review |
| Motion | The offered glow swells and settles in three held frames (`steps(3)`), 1 s each way: one pulse every 2 s, glow only, never the fill. Steady under Reduce motion or Screen effects off (the combat-edge rule) | owner |
| Blocked before pressing | `fireView` now says `guns-down` or `overheated` while the guns are knocked out or heat-locked even when FIRE is not pressed, so the button dims instead of inviting a tap. Out of range or out of arc before pressing still glows: arming is the useful tap, the guns open up once they bear | owner: OFFLINE as the word then |

## 2026-12-04 — the owner's answers on combat clarity (M6-COMBAT-03)

| Question | Owner's answer | Where |
|---|---|---|
| ATTACK opens fire, or auto-fire after auto-target? | "Clicking on the target and then a big red glowing Fire Button" | M6-COMBAT-03b (built, candidate) |
| Keep the gimbal (64 steps, ±20°) and the parked look? | "Yes" | Kept as built |
| Levels and the sting by ear | "I'll check later" | Open: owner listens |
| Banner and reason words; state the 30% rule? | "TBD" | Open |
| PIP barks in fights? | "Minor lines or phrases" | M6-COMBAT-03c (built, candidate, unvoiced) |

## 2026-12-05 — shield visuals (M6-SHIELD-01; no schema change)

Owner, 2026-12-05: "…and also the way that shields look, because right now they don't look like much." Render only (`src/render/{shield-look,shield-fx}.ts`); no domain rule, content or save change. **Built, candidate: the look waits for the owner.**

| Topic | Decision | Revisit when |
|---|---|---|
| The bubble | A pixel ellipse fitted to each shielded hull's sprite (half-size plus 2 px, at least 6, aspect at most 1.5), turning with the hull; drawn as hard 1 px fills in the overlay, palette colours only, no alpha | owner |
| Ours and theirs | Ours (you and shielded allies): coolant teal, honeycomb. Theirs: hazard red to coral, a pattern per maker: Ragline and most pirates a diagonal net, Helix slits, Meridian arcs. Teal is now only ours: a boss's wall, a hostile's shield shimmer and the regroup ring moved off teal | owner: per-maker patterns for player hulls too |
| At rest | Only in a fight (a hostile present, undocked): a sparse dotted crescent on the star's side (every other pixel, tone 1), longer with more charge, and a 2 px glint crawling along it; nothing at zero; nothing out of a fight | owner: always show, or never |
| A hit | The cells of the pattern light round where the shot lands (radius 6/8/11 px for small/medium/large hits: 2.5% and 8% of the shield maximum), a bright core for the first steps, the whole rim shown dotted for a moment, and a ripple running both ways along the rim; stepped every 70 ms, palette ramp tones, ordered dither only between two ramp tones. Bigger bubbles get a slightly bigger patch | owner |
| Shots stop on it | While a shield (or a boss's wall) holds, player and hostile bolts are drawn to the bubble's rim facing the shooter, not the hull. Presentation only: the simulation decided the hit | owner |
| Low shield | Under 30%: the rim shows as segments with 1 px gaps (fewer as it drains, dropping in a fixed scattered order), the weakest blinking (220 ms) | owner |
| Collapse | At zero: the whole rim and pattern flash, then shards (one per half-segment) fly outward and dim over 640 ms, with motes; the loudest shield moment, by design | owner: loudness |
| Recharge | From zero: the rim knits from the star's side round both ways over 560 ms, then the rest look; a segment coming back flares | — |
| Plating | Armour turning a hit aside (no shield left): a steel tick on the plate and five ochre sparks glancing off; no bubble | — |
| Flashes | Top-tone flashes (impact core, collapse) at most one per 340 ms across all ships (under 3 a second); later hits get their patch without the brightest tone. Patches per body 3, total 18, shards 56, sparks 32, glances 8; impacts per ship at most every 110 ms | — |
| Reduce motion | No ripple travelling; patches steady at full size; shards stay in place and fade; blink off | — |
| Screen effects off | Minimal: impacts at most 4 steps, no ripple, no dither blends, no top tone, a short dim shell; at zero the rim shows once and goes (no shards, no motes); no rest glint; no knitting sweep | — |
| Light | Lit by the sprite light: impacts and collapses add short local lights; the rest crescent sits on the star's side | — |

## 2026-12-05 — misses, accuracy and the strafe boost (M6-COMBAT-04; save schema 26)

The owner's answers to the seven questions in `docs/design/combat-misses-and-dodging.md` (2026-12-05, verbatim): "When it comes to missing dodging, I think some ships could come with like a strafe button or like a boost, a side boost, but not all. When it comes to missing, I think there should be a certain percentage of chance that like accuracy based on the gun or the gun part, so that it shoots and it misses, that there's some certain percentages. Same thing with my guns. There should be a accuracy percentage miss. I think enemies should be at least 75% accurate. Bosses maybe 80. Yeah, misses are shown by shots passing by and zooming past, either to the left or right above or below. I think difficulty should stay the same for now."

| Question | Reading (the lead's, recorded here) | Built as |
|---|---|---|
| Q1 when a miss is decided | Per shot, when it is fired; a miss is drawn flying past | `ShotMissed` event in the fire step; the renderer draws the bolt past the hull |
| Q2 whose guns miss | Every gun's weapon part has an accuracy, yours and theirs; it differs by type; the target's evasion lowers it inside a floor and a ceiling | `accuracyPermille` on every gun but missile racks (`content/modules.json`, `content/enemies.json`); the design note's "fire control 115%" is dropped |
| Q3 dodging | A strafe trait on some hulls only: a contextual button and a PC key; kick 110 u/s, cooldown 2.5 s, data-driven per hull; one save bump with migration, fixture and round-trip test | `strafe` on 5 hulls; `Strafe` command; schema 26 |
| Q4 hostile aim | Raiders 75%, bosses 80% | every hostile gun 750, the four bosses' guns 800 |
| Q5 how a miss looks | Passing either side and over or under; a near-miss whoosh; no MISS pop-ups | left 3/8, right 3/8, over 1/8, under 1/8; `combat.near-miss` cue; no text |
| Q6 difficulty presets | Unchanged | unchanged |
| Q7 danger | Fights about as dangerous as today: compensate the lower hit rates so expected DPS and the asserted boss windows hold; never weaken a test bound | hit damage scaled up (below); no test bound changed |

| Topic | Decision | Revisit when |
|---|---|---|
| Hit chance | `chance = clamp(accuracy × (1000 − evasion) / 1000, floor 250, ceiling 950)` permille (`src/domain/accuracy.ts`). Evasion = the size share (the target's collision radius between the tracking radii 10 and 40: 240 permille small, 80 large) × its crossing speed share (its own velocity across the line of fire, full at 160 u/s) × a range factor (800 close, 1200 at the gun's reach) × the gun's tracking factor (2000 − tracking)/1000. Constants in `content/combat.json` `accuracy`, validated by the loader | owner playtest: misses felt too many or too few |
| Gun accuracies | Autocannon 80%, pulse laser 88%, ion 85%, railgun 92% (tracking 550), lance 90% (tracking 650); missile racks home and never roll. Hostiles 75%, bosses 80% | owner: per-type numbers |
| Rolls | Deterministic and stateless: an FNV-1a seed of the run's RNG seed, the shooter, the gun, plus a golden-ratio Weyl step per shot number, so hits and misses are spread evenly (no runs of misses at 75%: tested). The miss's pass side comes from other bits of the same hash. No new saved state for rolls | — |
| Keeping DPS | A hit lands the gun's nominal shot over its reference share. Hostile guns: × 1000/accuracy (reference evasion 0, a ship holding course takes the old DPS). Your guns: × 1000/(accuracy × (1000 − 140)/1000): `playerReferencePermille` 140 is the evasion hostiles show flying their attack circle, chosen with `tools/balance/ttk.ts` and the boss-window tests. Beams take `chance/reference` of each tick instead of rolling (`beamDamage`). Missiles, rams, turret escorts and scripted hits are unrolled | owner: fights a little faster than before for some fits (Breaker 6.3 → 5.1 min) |
| Hostile guns fire per beat | A continuous hostile gun now fires one rolled shot every `HOSTILE_GUN_BEAT` (9 ticks) at the same DPS, so every drawn bolt is a hit or a miss | — |
| Phase screen | A shot at a phased ship has chance 0: `PhaseEvaded` plus `ShotMissed`, drawn passing by | — |
| Auto-target | A hostile becomes your target from its first shot, hit or miss (it used to be from its first hit) | — |
| Tracking (M4-13 change) | The old tracking rule (`hitPermille`: a slow gun lost damage on small targets) is removed; tracking now raises the target's evasion in the hit chance, so a rail or lance misses small, quick ships more instead of hitting them softer. The ship page says so ("slow to track, misses small, quick ships more") | — |
| Strafe hulls | Needle 110 u/s, Pipit 100, Shade 110, Wasp 120, Manta 100 (cooldown 3 s; the others 2.5 s). Light, agile hulls only; the Kestrel, the Jackal and the heavy hulls have none. The hangar summary says "Side thrusters (STRAFE)" | owner: the hull list; whether the Kestrel should have it |
| Strafe rule | `Strafe {side}` kicks the ship across its nose without turning, held to its top speed, then waits the cooldown (`systems.strafe.readyTick`). Side: the stick's push across the nose if clear (a third of a full push), else the way the ship already drifts across its nose (20 u/s or more), else the other side from the last kick. Refused docked, during an edge recall, with the engines knocked out, or recharging (`strafeBlocker`, shared by the command and the button) | owner playtest: kick and cooldown |
| Strafe button | Shown only on a strafe hull, undocked, with a hostile selected or one attacking you within 700 units; beside SCAN in the action cluster, before FIRE. Says "Strafe" or "Strafe 2s"; PC: Shift. Words: `narrative/passes/2026-12-05-strafe-and-accuracy.md` (candidate) | owner: the word STRAFE; a PIP lesson card |
| Save schema 26 | Adds `systems.strafe {readyTick, side}`; v25 saves migrate to `{readyTick: 0, side: null}`. Fixture `tests/fixtures/save-v25-shale-needle-under-raider-fire.json` (written by the 29a2d92 build) | — |
| How a miss looks | The bolt keeps flying past the hull's edge plus 6 px and on (a near-miss whoosh at the pass), on the hull's left or right, or over (lifted with a shadow on the hull) or under (drawn below the ship). With Reduce motion it stops just past. No MISS text | owner looks in play |
| Masterplan §13.3 (proposed, not applied) | Replace "Weapon visual beam/projectile reaches target independent of authoritative hit validation; no client-side display granting damage." with "Weapon visuals follow the authoritative hit result: a hit is drawn reaching the target, a miss is drawn passing by; no client-side display grants damage." | owner approves the masterplan edit |
| Tests changed (no bound weakened) | Fixed-damage gun tests now count landed and missed shot events; the Silent Vault sentry test repairs the ship first, because the soothe run before it leaves a path-dependent hull (comment in the test); the tracking test is rewritten for evasion; save-schema literals 25 → 26 | — |

## 2026-12-05 — cannon feel and wide gun arcs (M6-COMBAT-05)

The owner, 2026-12-05: "not a deep enough shot sound. It doesn't feel like it's firing cannons in space… The ship doesn't seem to be blasting. Also, the gun parabola doesn't seem to swivel enough. It should swivel at least in every area as far as it doesn't cross over the main ship. Or the mining laser." Branch `m6-combat-05`. No save schema change (arcs are content, never saved). **Built, candidate.**

| Decision | What | Why |
|---|---|---|
| Arcs from the hull | Each gun hardpoint's and mining emitter's clear bearings are cast from the compiled hull sprites (base and composites) by `node tools/art/hull-arcs.ts` into tracked `content/hull-arcs.json`; `npm run validate:content` fails when the file no longer matches the art, the loader checks it against the hulls (unknown hull, missing gun, moved hardpoint, extra gun, cutter on a mining hull only, cutter at least 90° and dead ahead) | Deterministic, offline, reviewable data; the domain only reads it (`src/domain/arc-set.ts`) |
| Cast method | Rays a bullet's width (3 lines 0.8 px apart, 0.25 px steps) from the hardpoint past its deck plate (shortest way off the hull + 3 px, 3–10 px) and a 4 px lip of hull; slits under 8° closed, 1–2° blocked spikes opened. A gun set so deep that its rim reach inside its cap is under 60° (or an emitter that cannot reach dead ahead) stands raised on a barbette, blocked only by its own engines' plumes (14 px). Turrets are always raised | A thin prong or lip should not blind a gun; a body should |
| Caps | `content/combat.json` mount `cap`: fixed 180° forward, port/starboard 300° (their flank and round past nose and stern), turret 300° (unchanged); broadside and omni none | The owner's "≤180° forward" for fixed mounts; turrets keep their blind stern (below) |
| Never lose a bearing | A gun's arcs are its mount's base arcs (M6-COMBAT-01) **united** with cap ∩ clear. A pure cap ∩ clear rule took the Jackal's port ION off the nose and made the Breaker and the missile raider far slower or unwinnable | Pointing the nose still brings every gun to bear; guns only gain reach |
| Turret stern | Cast clear, the Jackal's turret saw dead astern between its engines. With that (cap 360) the harness Breaker fell from 6.3 to 4.2 min (AC+ION), every boss shortened; capped at 300 every number is identical to before. Kept at 300; the cast data is there if the owner wants it | Balance held; the owner's words were "as far as it doesn't cross over the main ship" |
| Hostiles | Same rule: a hostile flying a hull gets its kind's base arcs united with the cap ∩ the union of its hull's gun clears (`EnemyDef.arcs`); its fire leaves from a gun whose line clears the hull, when any does. Creatures and constructs keep their kind's arcs. Turn rates unchanged | One rule for everyone |
| Mining laser | Drawn only: the emitter's head swivels toward the rock inside the cutter's cast arcs and parks at its limit; with the rock where the beam would cross the hull, the beam leaves the hull's edge facing the rock. The simulation still cuts at any bearing. A domain hold (mining waits until the pilot turns, like heat) was built and taken out: it changed the mining loop and broke ten mining and chapter tests | Core loop unchanged without the owner's say |
| Cannon low end | `src/audio/cannon-body.ts`: a synthesised sub thump (40–90 Hz, pitch drop, tanh drive so phone speakers hear harmonics), short low-pass noise body, high-pass crack; tail ≤ 300 ms with a 20 ms fade; per family (autocannon punch, railgun deepest and longest, plasma and pulse a softer whump, ion); seeded jitter, 6 variants per family cycled without repeats; rapid fire thinned (silent under 120 ms since the last body, half to full from 120 to 240 ms). Played under the recorded sample in the effects group through the existing limiter; cue `body` in `content/audio.json` (autocannon 0.55, pulse 0.3, ion 0.4, railgun 0.5, plasma 0.35) | No new dependency or paid service; the M6-COMBAT-03 3 dB rule only gains |
| Blast | `src/render/muzzle-blast.ts`: cannon rounds (autocannon, ion, railgun) draw a one-frame flash cone (ochre 4, steel-4 core), an expanding ring and smoke (ochre 3, steel 3→1), sparks and a casing over 4 ticks (5 heavy); slugs get a square hot head; the hull shoves 1 px back on the shot's tick; a heavy gun (ion, railgun) kicks the view 1 px for one frame. Reduce motion: a small first flash only, no shove or kick; Screen effects off: no kick | Owner: "doesn't seem to be blasting"; flash-safe, on palette |

## 2026-12-05 — the owner's hardpoints (M6-HARDPOINTS-01; save schema 27)

The owner marked all 31 player hulls on the Hardpoint Grid page (`docs/design/hardpoints/owner-marks-2026-12-05.json`, page and data from f93cf76): `gun` (a built-in gun), `extra` (a spot that can be opened later) and `mining` (a mining laser emitter). Their brief for the work: "Simple grid, simple snap-on, like indicators, and you do the hard work of aligning and organizing and figuring out the logic behind it." After the first plan, their correction: "study how I did it and understand that I sought symmetry for the most part, unless the ship wasn't symmetrical. And guns on top or in the center or on solid parts of the ship and not the edges are meant to be able to shoot in any direction. So they're supposed to be on top, not on the edge or the side."

Branch `m6-hardpoints-01`. **Built, candidate.** The placements, mount kinds, the Maw's retune and the extra spots all wait for the owner.

| Topic | Decision | Revisit when |
|---|---|---|
| Plan from the marks | `node tools/art/hardpoint-plan.ts` (rules in `tools/art/lib/hardpoint-plan.ts`) turns the taps into points from the compiled sprites' alpha masks and writes the reviewable `content/hardpoint-plan.json`. `--apply` writes the points into `content/hulls.json` (gun slots with mount and `at`, mining slots with `at`, `extraMounts`) and into the recipes' `weapon-N`, `mining-N` and `extra-N` anchors. `--check` fails on any drift. `tests/unit/hardpoint-plan.test.ts` recomputes the plan and holds the three files to it. Deterministic and offline | owner moves a mark |
| Shift reading | The page's grid was not centred on every ship, and the owner's notes say so ("Shift to the right three pixels"). The intended point is the tapped square's centre moved that many sprite px. "2 to 3" and "3 or 4" read as 3 | owner |
| Symmetry | A hull is symmetric if its best vertical mirror matches at least 92% of its opaque pixels. The asymmetric hulls are Jackal 0.73, Sifter 0.71, Gnat 0.87, Chimera 0.87 and Shade 0.91; they keep the owner's layout as placed. On a symmetric hull, two same-kind marks within about 1.25 squares of mirroring (raw or shifted) are placed exactly symmetric at their mean offset. A lone mark within 0.75 square of the axis goes on the axis; any other lone mark is kept and listed (Kestrel gun and mining, Lantern extra). Pairs closer than 8 px are spread to 8 so their kits do not overlap. Points move only as far as needed to stand on the hull; every move and pairing is a remark in the plan | owner reviews the sheets |
| Mount rule | A gun or spot whose 8×8 block is at least 90% solid sits on top of the ship and is a **turret**. An outline point is a side mount: **fixed** forward when it is in the front 40% of the hull and within 0.3 of the half-width from the axis, **port** or **starboard** by side otherwise. An outline point on the centre line astern is a turret | owner: "guns on top… shoot in any direction" |
| Turret arc 360 | `content/combat.json` turret base and cap 300 → **360**. This supersedes M6-COMBAT-05's "Turret stern", which was kept at 300 for balance; the owner's words now say "any direction". It applies to hostiles with turret kinds too (missile raider, shield frigate, Meridian sentry). Their duel rows against every non-Jackal pilot in `tools/balance/ttk.ts` are identical before and after | owner playtest |
| Mining emitters | One emitter per mining slot at its own `at`, with its own cast arcs in `content/hull-arcs.json` (`mining`), replacing the single per-hull cutter. Each fitted mining module draws its own head and beam from its emitter. The simulation's mining rule is unchanged (rate = sum of fitted modules) | — |
| The Mule | It has no mining marks. It keeps its 1 mining slot at the recipe's old tool anchor (`UNMARKED_MINING_KEPT`), now at (−10,−30) next to weapon-1 at (−5,−32). Removing it would make the Mule a miner without a laser | owner question |
| Jackal (owner's decision) | The marks give the Jackal 2 built-in guns (both starboard), 2 mining emitters and 2 extra spots, where it had 3 guns before. The owner, asked whether to keep that: "That's fine. We should be able to upgrade it. With fists." Read as "fees": keep the marks, and open extra spots at a shipyard for a fee. Nobody has confirmed that reading with the owner | owner confirms "fees" |
| Extra spots (planned) | Each hull's `extraMounts` entry is `{id, mount, at, size}` plus its cast arcs. The size is the largest the class takes in `content/combat.json` `sizes` (S → S, M → M, H → L, C → L), and the loader refuses any other size, or a spot on a slot's hardpoint. `withOpenedSpots(hull, ids)` (`src/domain/arcs.ts`) turns opened spots into ordinary weapon slots for fitting, arcs, firing and loadouts. **Nothing opens a spot in the game yet**: Install on `extra-N` is refused as an unknown slot. The purchase flow, the price, and the per-ship saved record of opened spots (with its own schema bump) are **M6-HARDPOINTS-02** | M6-HARDPOINTS-02 |
| Save schema 27 | v26 → v27 runs `fitOnHull` on the flown ship and on every hangar ship. A module fitted to a slot its hull no longer has is taken off and kept in storage (owned, unfitted), and `fitVersion` bumps; nothing is sold or lost. Fixture `tests/fixtures/save-v26-jackal-three-guns-chimera-worldbreaker-hangar.json` was written by the dc08e61 build: a Jackal with 3 guns, plus a Chimera with 6 guns and a Worldbreaker with 4 guns and 6 lasers in the hangar. It loses 9 modules to storage. v27 saves with a fit on a missing slot are refused | — |
| Comet Maw retune | **Cause.** The chapter 5 boss test's pilot is the intended ch4–6 pilot: a Jackal that has bought one spot, flying AC + RAIL with the ION in `extra-1`. That fight fell from 5.93 to 3.74 min (window 5–8). Most of the drop comes from the owner's placement: both Jackal guns are now starboard, so the railgun (the old port gun) bears 94% of the time instead of 55%. The fight takes 501 hits instead of 642, at 162 shots a minute instead of 134. The turret going to 360 accounts for about 0.47 min on its own (5.93 → 5.46 on the old geometry). The change is legitimate, so the boss was retuned rather than the test. **Comet Maw hull 8,800 → 13,000**: the intended fit is now 6.06 min (test pilot) and 6.1 in `tools/balance/ttk.ts`, against the old 5.9. The window stays 5–8 and no bound changed. The other Maw rows after the retune: ch4 RAIL+PL+spot MSL 3.1 → 4.2; ch5 AC+AC+spot MSL 4.3 → 5.0; ch5 PL+PL+spot PL 7.2 → 9.1; the bare ch5 Jackal AC+RAIL 5.7. The ch4 AC+PL+spot ION fit, unarmoured, is **not beaten** (34 overheats; it was 8.9). Coordinator's reading of "difficulty should stay the same for now": restore the previous difficulty | owner playtest; the unarmoured ch4 ION fit |
| Crownbreaker | No retune. Test pilot (intended): Jackal AC+PL with the ION in the spot, 6.60 min, inside its window. The bare 2-gun Jackal AC+PL takes 8.46 with the test pilot and 5.5 in `ttk.ts`. It is reported here and not pinned in a test | owner: whether the bare Jackal should be the reference |
| Tests re-piloted (no bound loosened) | Fits written for the Jackal's 3 guns now fly as the Jackal does. Boss-window tests fly the intended pilot (third gun in an opened spot via `withOpenedSpots`). Other chapter tests keep the first two guns, with the third stored as owned. Only tests that need three guns fly the Shade. `tools/balance/ttk.ts` shows every old fit three ways (Jackal now, Jackal + spot, Shade). `assertInvariants` now also fails on a fitted slot the hull does not have | — |
| Player-facing words | Hull descriptions that state counts are now wrong: Jackal, Wasp, Dredger, Titan, Lantern, Leviathan, and Mara's voiced line "Ragline hull, three gun mounts". They are **proposed, not applied** (narrative skill: the owner approves text). The proposals are in the ticket hand-off | owner approves wording; Mara's line needs a re-render |

## 2026-12-05 — extra spots bought at a shipyard (M6-HARDPOINTS-02; save schema 28)

The owner: extra hardpoint spots are bought at a shipyard for a fee ("We should be able to upgrade it. With fists.", read as fees; M6-HARDPOINTS-01). The lead's brief set the rule below. Branch `m6-hardpoints-02`. **Built, candidate**: the fee rule, the words and the cutter rule wait for the owner.

| Topic | Decision | Revisit when |
|---|---|---|
| Fee | max(class floor, 12% of the hull's list price) × 1.5 for each spot already opened on that ship, rounded to the nearest 50 Cr (half up, exact integer arithmetic). Floors: S 500, M 1,500, H 4,000, C 10,000. A list price of 0 (Meridian One) pays the floor. The numbers live in `content/shipyard.json` `extraSpots` (`listPermille` 120, `floors`, `stepPermille` 1500, `roundTo` 50); the loader refuses floors that fall with class. Jackal: 1,700, then 2,500. All 31 hulls are tabled in the ticket hand-off | owner reviews the fee |
| Standing | The fee goes through `priceAt` like the yard's other services (repairs, hulls): reputation and standing at that station move it. The brief did not say; this keeps one rule for every yard price | owner |
| Where | The Workshop at any station with a shipyard. A shipyard is a station that sells hulls (`hangar` not empty): every station but Crossing Customs. Undocked, or docked without a yard, the command is refused with a reason | owner |
| What the player sees | Each locked spot is a padlock socket on the ship picture at its `extra-N` anchor, with a note under the picture. Tapping it shows the place (Nose, Port side, Starboard side, Turret on top), what it takes, the fee and Open; Open asks "Pay … Cr?" and the second tap pays. Opened, it is an ordinary socket. Sockets closer than 34 CSS px are now spread apart on the picture (`spreadSockets`, `src/ui/hub.ts`): the Jackal's two spots, 8 sprite px apart, overlapped so the left padlock could not be tapped. This also separates the Jackal's two mining sockets on the Workshop and Ship pages | owner playtest |
| Command | `OpenExtraSpot {ship, spot, expectedFitVersion, quotedPrice}`, for the flown ship or a hangar ship parked at this station (not out on a job, not in a colony yard). Refused when stale (fit version or quote), unaffordable, unknown, already open or forged. It stores the ship's opened spots in hull order, takes the fee, bumps the fit version, sets `did.open-spot` and emits `ExtraSpotOpened`. Replaying the id is a no-op | — |
| Permanence | An opened spot stays with its ship: switching ships carries it both ways, and the hangar keeps it. There is no way to close a spot | owner |
| Resale | Unchanged: the broker pays for the bare hull, and the fee is not refunded (note in `content/shipyard.json`). This is simplest and cannot be farmed | owner, if spots should raise resale |
| What fits | An opened spot is a weapon slot of its own size and mount (`withOpenedSpots`): any gun up to that size, with that mount's arcs. It also takes point defence on any mount, and a cutting laser (Mk I or II) on a fixed mount only (`alsoTakes` in content). **No extra spot in content is fixed** (all are turret, port or starboard), so no spot takes a cutter today; the rule is tested on a synthetic fixed spot, where a cutter mines from it | owner: should any spot be fixed for cutters |
| Power | Whatever is fitted in a spot draws power like any other module; `evaluateFit` refuses a fit over budget | — |
| Flight | The flight scene builds the ship's hull with its opened spots (`shipHull`), so a fitted spot draws its weapon kit (a turret on its ring for a turret spot) at the `extra-N` anchor and fires from there; missiles launch from it; a cutter there would get its own beam | — |
| Save schema 28 | `openedSpots` on the flown ship and on each hangar ship, as spot ids in hull order. v27 → v28 opens none. Saves with an unknown, repeated or out-of-order spot are refused, and fits on an `extra-N` slot are allowed only when opened. Fixture `tests/fixtures/save-v27-jackal-docked-at-dock-nine-kestrel-needle-hangar.json` was written by the 7ce47b6 build | — |
| Lesson | `lesson.extra-spots` (PIP card, last in priority): due when docked at a yard with a locked spot on the flown ship, shown on the Workshop tab, pointing at Open or a padlock; learned when a spot opens. New players meet it at Dock Nine soon after onboarding, because the Kestrel has two spots (500 Cr) | owner |
| Balance tools | The boss-window tests and `tools/balance/ttk.ts` now open the spot with the real command at Dock Nine (`openSpot`; the fee is given first, so the fight starts with the same credits) instead of patching the content. Every TTK number is unchanged. The balance hunter now opens the Kestrel's first spot for its spare autocannon once it has the pulse laser; `tools/balance/run.ts` reports when each pilot could first afford a spot on each hull it flies | — |

## 2026-12-05 — PIP's card placement and the Workshop's proportions (M6-UI-MOBILE-01)

The owner's phone screenshots: the sheets were squeezed to make room for PIP's card, the Workshop ship was small, and names broke mid-word. Branch `m6-ui-mobile-01`. **Built, candidate.** Layout only: no words, game state or save change.

| Topic | Decision | Revisit when |
|---|---|---|
| Card on a sheet | The sheet keeps the whole screen; the card no longer takes a side strip. It docks inside the sheet's screen area (the monitor frame's padding box, not the bezel), in space no content uses. Blocked: every button, canvas, image, input, summary and svg, the ship picture, meters, chips, stat boxes, list rows, job rows, cards and the tab bar by their boxes; any other text by its words' tight boxes; each clipped to its scroll area. The target is blocked with a 10 px margin. A 6 px grid with a summed-area table finds free spots; four widths are tried, widest first (min(520, 62%), min(320, 42%), min(260, 34%), min(210, 28%) of the window, scaled by the UI scale), and the first width with a free spot wins, at the spot nearest the target. The spot holds while it stays free; the search reruns every 250 ms or when the card, target or window changes | owner review on a phone |
| No room | The card folds to PIP's chip (44×44 px, his face, a blinking dot) at a free spot nearest the frame's top right. Tapping the chip, or Why?, opens the card at the spot that covers least, never on the chip; tapping again folds it. A new card starts folded | owner: chip vs a smaller card |
| Card in flight | The existing left / bottom / right spots, scored: the target (8 px margin), the player's ship (±max(30, 26 × zoom) px) and the HUD (bars, minimap, pause, action buttons) must stay clear; the line from the ship to the target is sampled at 25 points and avoided; a spot on the target's side of the ship is penalised when the target is more than 12% of the width away | — |
| Workshop proportions | Columns ship / list / detail: phone `1fr / minmax(180px, 26%) / minmax(200px, 28%)`; PC `1fr / minmax(16em, 24%) / minmax(18em, 30%)`; mirrored layouts reversed. The ship column comes out about 46% on every view measured, the list the same or narrower than the detail. The Largest text size on phones keeps its two-column layout | owner: PC proportions |
| Ship drawing | `shipCallout` (`src/ui/hub.ts`) draws the hull with no smoothing at a whole number of device pixels per sprite pixel: floor of the room left after the socket lanes, × the device pixel ratio, from 1 to 12 × DPR. Sockets go beside the hull, on the side of their anchor (centre-line and anchorless ones to the shorter side), in lanes, sorted by anchor height, ≥44 CSS px (64 on large PC windows) and spaced a button plus 2 px apart; a 1 px leader line and a 3 px tick join each to its anchor (teal fitted, ochre dashed padlock, ochre when selected). This replaces `spreadSockets` on the Workshop (M6-HARDPOINTS-02); the hub's Ship page keeps the old figure | owner: the Ship page |
| Names in lists | A name wraps only between words (`overflow-wrap: normal`, no hyphens), up to three lines; the row's text column keeps its words' width (`min-width: auto`) and the sub line takes the space left with an ellipsis. Job rows: the button shrinks first and the name is never clamped. The detail always shows the full name | — |
| QA rule | `tools/qa/capture.ts`'s coach check "the card covers the open panel" is replaced by "the card (or chip) covers the sheet's tab bar": the old rule described the side-strip layout this ticket removes. Its target, highlight and action-button checks are unchanged; `tools/qa/mobile-layout-capture.ts` checks names, prices and buttons under the card | — |

## 2026-12-05 — PIP voiced everywhere (M6-VOICE-PIP-01)

The owner: "That access strip on the top is much better. Especially if we include voice for those lines. Basically anything he says, it would be good." Branch `m6-voice-pip-01`. **Built, candidate audio (nobody has listened).** No words, game state or save change; the UI only reads, and when a clip plays is decided by a pure function (`stepPipVoice`, `src/application/pip-voice.ts`).

| Topic | Decision | Revisit when |
|---|---|---|
| What is voiced | Every line said in PIP's name outside a conversation (his conversation pages were voiced in M5-VOICE-03): the onboarding steps (card, docked line, "Why?"; the last step's toast too), every lesson and its "Why?", the 21 combat barks, his news lines (the beacon-net edge warning and recalls, each random encounter's announce and outcome, the tutorial's last line), the story's last beat and his boot sequence. 207 clips: tutorial 17, lesson 60, bark 113, news 11, boot 6. One clip per distinct wording; a line shown as "left" or "right" (the mirrored setting) gets both | — |
| Not voiced | The player's own words in the boot sequence (the name prompt's button, "Fly"); toasts that are the game's, not PIP's; "That was the basics. The rest is in the JOURNAL lessons." (a replay toast with no speaker; owner question) | owner |
| Finding a clip | By the line's words (`pipVoiceBook`): the runtime looks up what the card, bark or toast shows, with layout marks and a leading "PIP:" ignored, so no content file names a clip and a word change in content leaves that line silent (and fails the unit test) until it is re-rendered | — |
| Lines with a value (no speech engine in the game) | A value with few possible readings is rendered once per reading: the three hull-low barks for every hull reading 1-30% (90 clips) and the restart countdown bark for 1-6 s (6 clips). A value that can be anything (credits, a cargo list, the pilot's name) is not voiced: the clip says the line's other sentences, and the screen keeps the whole line (four lines: the raider, distress and salvage outcomes and the boot confirm). Chosen over splicing a number clip into a sentence (audible joins on a talkbox voice, and a cargo list or a typed name still could not be said) and over dropping those lines (they are among his most frequent). Cost: 96 clips, 1.79 MB of the 5.45 MB (207 clips, 14.8 min of mono 48 kbps MP3) this ticket adds to the build | owner: a value said in full |
| Recipes | `tools/voice/pip-lines.ts` writes `audio/voice/pip/lines.json` from `pipLines` (`--check` in tests); `render.ts` renders them with the dialogue recipes (PIP's cast voice, intercom preset, the same chain, speech rules, pronunciations and `…` pauses); `tools/audio/build.ts` ships them like dialogue clips | — |
| One voice | The engine has one voice channel. A new card line, an opened "Why?" or a news line cuts PIP's last line; a bark is said only when PIP is silent (else only shown) | owner playtest |
| Never over | A conversation (a dialogue open or its sheet) or a boss telegraph banner: nothing of PIP's starts and his own line stops. A card line waits and is said when they end if its card is still up; barks and news are moments and are dropped. Only PIP's own clip is ever stopped, never a conversation's | — |
| Cards | A new card stops the old card's clip; a card put away (or done) stops its clip after 300 ms (a re-layout is not a dismissal); "Why?" plays the detail clip and "Less" stops it; a card line is said at most once a minute however often its card comes back. A card folded to PIP's chip still says its line (the owner asked for the strip's lines aloud) | owner: the chip |
| News | Voiced in full while the toast may show its short form (the full line is the toast's title and in the message log) | owner |
| Settings and first touch | The Voices setting off: nothing is asked for (and everything on screen counts as heard, so turning it on does not replay it). Voice volume and Master apply as for dialogue. Before the first touch (browsers start sound on a gesture) or in the background, a card line waits rather than being lost | — |
| Boot sequence | The front end asks for each of his boot lines as it appears (cutting his last) and stops his line when the game starts; Skip stops it too | — |

## 2026-12-05 — PIP's header strip first, the Workshop stats beside the ship (M6-UI-MOBILE-02)

The owner's answers to M6-UI-MOBILE-01's questions. Branch `m6-ui-mobile-02`. **Built, candidate.** Layout only: no words, game state or save change.

| Topic | Decision | Revisit when |
|---|---|---|
| Strip first | On a sheet the card first tries the header strip: the `.fr-space` gap between the title (with its sub line and tabs) and the chips, the header's inner height. It needs at least 240 px (× the UI scale); it takes the whole gap up to 760 px, placed as near the target's x as the gap allows and centred in the header's height. Two looks are tried: the usual docked card (head row, then the line), then `.strip` (the line on the left in one or two lines, the speaker over the buttons on the right, the middle 28 px of PIP's crop at its whole-pixel scale, 2 px padding). It fits when it is no taller than the header's inside and covers no blocked box (the M6-UI-MOBILE-01 list: words, buttons, chips, the target with 10 px). Otherwise the free-space search (four widths), then the chip, unchanged. A strip card is `data-place="sheet"` (so `qa:capture`'s docked-card rule applies) with `data-dock="strip"` | owner: the colony header on phones (too full for the strip) |
| Stats placement | The padlock note, the six stats and Advanced go beside the ship when the screen is not a PC size (1280×720 and up) and is at least 700 px wide: under the detail (after its button), stats first, then the note; at the Largest text size on those screens, where the detail replaces the list, under the list. PC sizes and single-pane screens keep them below the ship, the note first (PC proportions unchanged, as the owner asked; at 1920 they already show under the ship, at 1280 most of them do). Chosen when the Workshop is drawn. The ship's column keeps its width; with nothing below it the figure fills the column (`flex: 1 1 0`) | owner review on a phone |
| Ship page | The hub's Ship page draws the ship with `shipCallout` (as the Workshop), its column `minmax(0, 1.15fr)` beside a detail of `minmax(240px, 1fr)` (18em on PC), about 53 / 47%; at the Largest text size on phones 50 / 50. Read-only as before. `shipFigure` and `spreadSockets` are removed (no other users) | — |
| Sub lines | A list row's sub line wraps between words up to three lines instead of one line with an ellipsis; job rows and expedition lines stay unclamped | — |
| Highlight | The coach highlight (and the lit socket) is cut to its sheet's screen; when cut, its pulse rings inward. A target already wholly in view is not scrolled to the centre | — |

## 2026-12-05 — the owner's answers on PIP's voice; "hull" (M6-VOICE-PIP-02)

The owner answered M6-VOICE-PIP-01's questions (relayed by the lead). Branch `m6-voice-pip-02`. **Partly done:** the answers are recorded and acted on; the clearer "hull" was tried and not applied. No on-screen words, game rules or saves changed.

| Topic | Decision | Revisit when |
|---|---|---|
| PIP's voice | "Does PIP sound right?" **Yes.** Option B "talkbox robot" (pip-b, M5-VOICE-07) is PIP's voice: `review` approved in `audio/voice/cast.json` (speaker) and `audio/voice/profiles.json` (`pip`). Every clip stays candidate audio until approved on its own. `review` is never part of a clip's recipe hash, so no clip went stale | — |
| Values shown, not said | "Numbers (credits, cargo lists, pilot name) shown but not said: fine?" **Yes, fine.** The four lines with an open value (raider, distress and salvage outcomes; the boot confirm) keep their value on screen and leave that sentence out of the clip | — |
| Two outcome lines | "Reword the two outcome lines that lose their middle sentence?" **Later.** Not reworded; the raider and distress outcomes stay as they are | owner, a writing pass |
| The chip | "Should PIP talk when his tip is folded into the small PIP button (chip)?" **Yes.** Unchanged behaviour, now tested: `Coach.spoken` hands over the card whether docked, on the strip or folded, so a folded card is said at once, not repeated on open or close, "Why?" plays its detail, and the one-line-at-a-time, conversation and telegraph rules apply as for a docked card | — |
| "That was the basics…" | "Is it PIP's line?" **Yes.** `TUTORIAL_REPLAY_DONE` in `src/application/event-news.ts` is told with `pipSays` (News `pip: true`) and listed by `pipLines` as `pipnews.tutorial-replay-done`, voiced in his cast voice (3.9 s, 23 KB). The words are unchanged | — |
| Download size | "Is ~5 MB more voice in the download OK?" **Yes.** M6-VOICE-PIP-01's 5.2 MiB stays; this ticket adds 23 KB | — |
| "Hull" | "'Hull' sounds like 'whole'. Make him say it more clearly?" **Yes.** Tried, **not applied**. A speaker may carry their own pronunciations (`pronounce` on a `cast.json` speaker, over the sheet-wide table; `speakerPronounce` in `tools/voice/cast.ts`; used by `lines.ts` for the speaker's own parts, never the translator's, and by `pip-lines.ts`). 35 phoneme candidates for PIP's "hull"/"hulls" went through the unchanged pipeline and Whisper base.en. The bar: "hull" heard as "hull" in `pipbark.hull-low-1-1` and the WER down. None passed. "Hull" was heard 0 times in his 90 hull-low barks under every candidate. On all 108 clips the best (`hˈʌl,`, a small pause) moved "hull" from 6 to 8 of 109 and mean WER from 24.3% to 21.8%. A line-opening "Hull" is misheard even without his chain: Kokoro raw "Hole 1%"; eSpeak lost the word. Re-rendering 108 clips for that is not worth the risk, so no clip changed. Evidence and an ear test: `docs/testing/evidence/m6-voice-pip-02/` | owner: pick by ear, reword the hull-low lines, or more dry voice in the chain |
| Other speakers' "hull" | 44 non-PIP clips say it (Mara Venn 15, Ivo Serrat 10, Brrk-of-Seven 4, Vess Nine 3, eight others 1–2). Whisper hears it in 21 of 47 uses (humans 11/32, aliens 10/15). The same per-speaker `pronounce` could change any of them. Not touched | owner |

## 2026-12-05 — the owner's answers on hardpoints (M6-HARDPOINTS-03; save schema 29)

The owner answered the M6-HARDPOINTS-01 and -02 questions: (1) "with fists" meant **fees**, as built; (2) fix the ship descriptions and re-record Mara's line: yes; (3) selling an upgraded ship: get half the extra-spot fees back; (4) custom ship building: "Not yet. Later. Maybe. Eventually." Branch `m6-hardpoints-03`. **Built, candidate**: the words and Mara's clip wait for the owner.

| Topic | Decision | Revisit when |
|---|---|---|
| Fees, not fists | Confirmed by the owner: extra spots are bought at a shipyard for a fee, the M6-HARDPOINTS-02 rule unchanged. `content/shipyard.json`'s note says so | — |
| Hull text | Each count a description states must match the hull's slots (built-in weapon slots, their mounts, mining and utility slots; extra spots are not counted). The owner's approved proposals applied as written (Jackal, Wasp, Dredger, Titan, Lantern, Leviathan); the sweep also fixed the Gnat hull (three guns) and the Crownbreaker, which flies a Leviathan ("eight gun mounts"). Kept: the hostile Gnat's "a welded-on gun" (it fires one weapon of its own), wrecks' "cutter" (the rig), the Tern's "Guns forward" (placement). `tests/unit/hull-description-counts.test.ts` checks every count | owner reads the pass |
| Mara's line | `mara-prize.report` "two gun mounts"; re-rendered through `tools/voice/lines.ts` and `render.ts --stale`, every other voice file byte-identical | owner listens |
| Resale share | Selling a ship adds `resalePermille` (500) of the fees paid to open its spots to the broker's bare-hull price, rounded down (`spotRefund`, `saleOffer`). Not scaled by the broker's cut or the hull's condition: the owner said half the fees. `SellShip`, the Hangar's price and the balance net worth all use `saleOffer`; `ShipSold` carries `spotRefund`. No other path sells or trades in a ship | owner, if damage should cut it |
| Stored, not derived | Each ship keeps the fee actually paid per opened spot (`spotFees`, spot id → credits, standing included), recorded by `OpenExtraSpot` and carried by `SwitchShip`. Chosen over deriving from the fee rule so a discount or surcharge at the time of purchase is what comes back half of | — |
| Save schema 29 | `spotFees` on the flown ship and on each hangar ship; it must name exactly the opened spots, each a safe integer from 0 to the credit cap. **v28 saves kept no record**: each opened spot is credited the list fee with no standing, the spots taken in the hull's order (`listSpotFees`; the total equals any purchase order). Fixture `tests/fixtures/save-v28-jackal-one-spot-kestrel-two-spots-dock-nine.json` was written by the 4bdb869 build | — |
| Where it shows | The Hangar detail of a parked ship with opened spots, in its facts beside Sell: "Includes half the yard fee for 1 extra spot (850 Cr)" (plural "fees … spots"); the word "half" follows `resalePermille`. Sell's price includes the refund | owner on a phone |
| PIP's lesson | `lesson.extra-spots` unchanged: the resale note belongs at the broker, the detail is at 27 of its 30 words, and the lesson is voiced | — |
| Ship builder | `docs/design/ship-builder.md` parked by the owner on 2026-12-05; nothing else in the paper changed | owner picks it up |

## 2026-12-05 — the key stats always on screen; the header's small print folds for PIP (M6-UI-MOBILE-03)

The owner's answers to M6-UI-MOBILE-02's questions: on the stats below the fold on the 844×390 phone, "They just need to be appropriate. Let's make sure we keep that in mind"; on shortening the colony header while PIP talks, yes. Branch `m6-ui-mobile-03`. **Built, candidate.** Layout only: no words, game state, save or economy change; the UI only reads.

| Topic | Decision | Revisit when |
|---|---|---|
| **Standing layout rule: stats always appropriately visible** | While shopping in the Workshop, the ship's six key stats (Hull, Shield, Damage, Speed, Cargo, Power) are wholly on screen without scrolling, on every screen size and text size the list sits beside the ship, and the chosen module's effect on them is readable there, beside the module's name and its Buy & fit button, which stay on screen too. Any later layout change keeps this; `tools/qa/mobile-layout-capture.ts` reports a LAYOUT problem when any of the six, the detail's name or its button is not wholly on screen (inside the window and its scrolling column, not under PIP's card or chip) | owner |
| Stats strip | With the list beside the ship (every screen 700 px wide and up: phones, tablets and PCs, any text size) the six stats are a strip of chips across the top of the shop side, over the list and the detail, three to a row in two rows: the existing labels and values on one line ("Cargo 50"); a value too long for its chip moves whole to a second line. The ship keeps its whole column and its size (on PC still capped at 66% of the screen's height, now centred; owner: PC proportions stay). The padlock note and Advanced stay where M6-UI-MOBILE-02 put them (the detail under its button; the list at the Largest text size). A single pane (narrower than 700 px) keeps them below the ship. Placed by grid area, so the mirrored layout and the Largest text size only swap areas (mirrored Largest is now two columns like the unmirrored one; it was one stacked column) | owner review on a phone |
| The module's effect on the chips | With a module chosen the chips show its fit: "Cargo 50→70", the old value, an arrow and the new value (the new one teal when more, red when less; Power neither), so the change reads in numbers, never colour alone. The numbers come from the selector (`ModuleOffer.basic`, `basicStatsAfter`: `basicStats` of the same dry-run ShipStats the delta uses, the hull cut to the new maximum as the Install command does); a test checks every offer against the real Buy and Install. Beside the strip the detail's change lines list only what the chips do not show (`deltaRest`: armour, mining, scan, sustained damage, cooling), in the same words; on a single pane, where the strip is not beside the detail, the full list as before. The words of every line are unchanged | — |
| Why this design | Measured on the 844×390 phone: the detail column is 233 px wide and about 274 px tall, and with the module's words and Buy & fit it has no room left (the stats were 0% visible for the Kestrel, 25% for the Jackal). Before, Buy & fit had about 21 px to spare under it (Kestrel), so stats above the module details in that column (three to a row, about 50 px) would push it off screen (estimated, not built); a strip under the ship would cost the ship a scale step (about 30 px of a 274 px column). Across the list and the detail (449 px) the strip is 44 px tall, and moving the six stats' change lines into it gives most of that height back (Kestrel cargo rack: three lines; Jackal cutting laser: one). Result: all six on screen on every view measured, the name and Buy & fit still on screen, the list scrolls as it did | owner review on a phone |
| **Header small print folds for PIP's strip** | On any sheet, when PIP's card does not fit in the header strip and the header shows small print (`.fr-sub`, e.g. the colony's "Dock Nine · Claim 1 of 1 · licence 1/1", the hub's "Paused"), the small print folds away (`.fr-head.pip-strip`) and the strip is tried again; if the card fits it stays there, else the small print comes back and the free-space search runs as before. The title and the chips stay. It comes back as soon as the card leaves the strip (dismissed, "Why?" opened, chip opened, the panel closed, or flight). Measured with the small print showing every time, so a redrawn sheet never keeps it folded for nothing. Placement only in `src/ui/coach.ts`; the coach's audio hook is untouched | owner review on a phone |

## 2026-12-05 — guns dock on the hull: a standing art rule (M6-HARDPOINTS-04)

The owner, 2026-12-05: "I'm noticing that the guns, like at least the basic gun that we have right now, we're not fitting it well to parts that it should be. It's consisting of two parts, I'm guessing, right? It's the base and then the barrel. And the base should sit aligned to the nearest edge so that it feels like it's a part of it and not just sitting on top of the edge awkwardly. So if I look at the Kestrel has it sitting on that right edge, but it's sitting kind of awkwardly, but it really should just be sitting with the base near the tip without going over. The base should be aligned and touching to the right side of that little nub so that it feels like it's connected to it. And the gun should probably not be coming from the very center of the base, but maybe a little bit near the edge so that it feels like it's kind of pivoted at the edge." And: "The aesthetics behind this are quite simple. It's all about imagining these parts magnetically docking with parts of the ship. So um, we want it to look balanced, intentional, flush, and symmetrical. And so if it, obviously the first thing is it should be balanced and aligned. And when we have them on top or on edges that aren't perfectly aligned, then we want them to be symmetrical." Branch `m6-hardpoints-04`.

| Topic | Decision | Revisit when |
|---|---|---|
| **Standing rule: guns dock on the hull** | Every edge-mounted gun (fixed, port, starboard) on every hull, player and hostile: its base docks flush against a straight face of the hull outline, outside the hull (its hull-side outline on the face's outline pixels; no body pixel on the hull; never past the face's end); its barrel is hinged on the base's hull-side front corner; aligned to the face's tip, end or exact centre (or a long flank's marked height, at least 3 px clear of each end and the centre), never a pixel off; mirrored pairs are exact pixel mirrors; a lone gun on the axis sits exactly on it. Written in `art/style/design-languages.md` ("Guns dock on the hull") and `.claude/rules/art.md` | owner review of the 31 hull pictures |
| Base and barrel | Split kits: each gun has an authored barrel, a side base (starboard) and a fore base on shared footprints (side 3×3, fore 3×2 body px); the port base, edge-pivoted barrels and even-width parts are generated (`tools/art/lib/kit-parts.ts`). Chosen over per-hull variants so any gun fits any seat and a pair mirrors exactly | — |
| Aiming | The barrel turns about its hinge; the base stays fixed and turns only with the hull (as a turret's ring does). Muzzle, arcs and tracers start at the hinge (`at`); `muzzleOffset` takes the barrel's lateral offset for a twin barrel hinged at its edge | — |
| Kestrel | Its autocannon docks beside the starboard nub on the open side, level with the tip; hinge (8,-20) | owner looks |
| Turrets | Keep their ring and centred swivel. The same principle improves only their symmetry: a turret on an integer mirror axis draws an even-width ring and gun centred on it, and a pair's starboard turret mirrors its pivot (before, odd kits on mirrored points were a pixel off) | — |
| Computed, not hand-placed | `node tools/art/hardpoint-plan.ts --apply` seats every gun after planning and writes `seat` and the seated `at` into `content/hardpoint-plan.json`, `content/hulls.json` and the hull recipes' anchors; `--check` and `tests/unit/hardpoint-plan.test.ts` keep them in step. Content-only: no save field, no schema bump | — |
| Balanced first | On a forward face a centred base wins ties; beside a side face, the nub's tip. A held place within 3 px of a face's exact centre snaps to the centre | — |
| Where the outline will not allow it | 19 of 84 edge mounts take a recorded compromise (nested under a step 7, barrel at rest across the hull 7, a rounded edge touched instead of a flat face 5: Wasp's nose gun, the Manta's pair, the Forge Ark's bow pair); each is flagged in `docs/testing/evidence/m6-hardpoints-04/review/index.json` | owner review |
| Moved more than 2 px | 47 mounts' bases moved more than 2 px from their M6-HARDPOINTS-01 point to reach a face (largest: Hearth's bow pair 9.2, Tern and Leviathan 7.1, Titan 6.4, Bastion 6); the list is in STATUS | owner review |
| Mining cutter | Unchanged: the cutter head already caps its fork (pivot at its root, on the emitter) and is not an edge-mounted gun | — |
| Hostiles | A hostile's gun on a hull's weapon anchor docks the same way (its base and barrel); a hostile turret stays a gun without a ring, as before | — |
| Balance | `tools/balance/ttk.ts` before and after: duels unchanged; asserted boss windows hold (chapter tests pass). One Shade row (Comet Maw, ch5 AC+RAIL+ION) went from 12.7 min (already outside 5-8) to not beaten; three other Shade rows moved by 0.1-0.8 min | if the Shade's chapter-5 fits matter |

## 2026-12-05 — the battle sim in the Workshop (M6-SIM-01; save schema 30)

The owner, 2026-12-05: "I would love it if we can build within the workshop … a battle sim where your ship can fight in a simulated arena against different enemies, basic, harder, and then harder, just so that we can try the weapons and stuff." Built to `docs/design/ship-builder.md` §10. Reversible defaults taken where §10 left a choice; each is open to the owner (questions in STATUS).

| Topic | Decision | Revisit when |
|---|---|---|
| A round is a sandbox copy | The round runs the same `stepWorld` and commands on a copy of the state held by the application (`Game.openSim`); the real state is never written, the save is never touched, and nothing a round does is told, logged, coached or rewarded. Seeds come from the save's rng and a per-session round counter (`hashText`), never the clock. While a round runs the application refuses every command but the fight's (`SIM_COMMANDS`: target, fire, strafe, phase, scan pulse, deep scan, boarding and its cancel, surrender offer, lure) with `sim-open` "Leave the sim first" | — |
| The real world pauses during a round | Like a conversation: the real game does not tick while a round flies (the station sheet is closed), then resumes. Chosen over running both so nothing can happen to the docked ship unseen | owner |
| PIP's log of hostiles fought (schema 30) | `hostileLog`: the enemy kinds the player has traded fire with (a shot either way, a missile launched either way, a ram, or the player's own guns' hit), least recent first, at most 64, each kind once. Recorded in `stepWorld` after combat. A new save field, hence schema 30 with a migration and a fixture | — |
| Migration from v29 | The log starts with the scripted fights the save shows were met: an encounter (from mission start effects, stages, routes, rewards and conversation choices) whose outcome flag is set (destroyed, captured, surrendered, decoyed, pacified) or that is armed past phase 0. A stood-down encounter was never fought and is not logged. Random raiders were never recorded by kind, so a mid-campaign player sees Basic and Harder as "Not in the log yet" until their next fight | owner |
| Which kinds the sim fields | Ships and creatures that fight on their own; not a boss's limbs, Meridian constructs or pebble mites (`simFields`) | — |
| Threat | (hull + shield) × gun DPS, from content; no fit or chapter scaling | balance retune |
| Tiers | Basic: the lowest threat logged (ordinary hostiles). Harder: the highest, alone when it is at least 4× Basic's threat, else a pair (the two strongest kinds, or two of the only kind). Hardest: the most recently logged boss at its real stats (full hull, posted as a scripted encounter in the arena), else a wing of three of the strongest kind. Limits 3:00, Hardest 8:00 (§10) | owner plays it |
| Arena | Open Shale belt space (`sector.anchor.shale-belt`, its existing background), no rocks, no salvage finds, raids held off; the ship at full hull and shield, cold, with an empty hold; the opponent 260 px ahead (a boss 500 px), already targeted. No new art | — |
| Round end | Beaten (every foe destroyed, or the boss's encounter resolved), driven off (a foe fled), ship disabled (the round ends on the hit, before the tow: no fee, no trip home), the limit, or End on the SIM tag. The arena stays on screen 1.5 s, then the card opens in the Workshop | — |
| Trial fit | One module on one socket, picked with "Try in sim" on a Workshop offer. It must be sold at this station or already owned, and pass the same slot, size, one-per-ship and power rules as Install; its price is not checked. The sim never buys: the card offers the ordinary Buy & fit at the Workshop's quote | owner (trial of modules sold elsewhere) |
| The card | Time to kill or "Not beaten in 3:00", shield and hull damage taken, DPS, accuracy (or why there is none), damage per gun (missiles counted to their rack via `MissileLaunched.gun`; the player's volley per gun via `HostileHit.guns`), peak heat, heat lock-out seconds, power used, and the change since the last round against that opponent. Last results and the round counter are for this session only (not saved) | owner |
| PIP | The lesson (`lesson.sim`) is due docked at a yard once the log has a fight, points at SIM, and is learned when SIM is tapped. His trial line plays on Try in sim; "Sim over" at every round's end; the Hardest line at the first Hardest round of each session. All five lines are the §10 candidates, voiced, candidate | owner listens |
| Shared with the balance harness | `postDuel` and `postBoss` (`src/domain/sim.ts`) are what `tools/balance/ttk.ts` uses to set up its duels and boss fights; its output is unchanged by the move | — |

## 2026-12-06 — Magitech becomes the game's direction (ADR 0003)

Owner, after flying the concept ships in the Magitech sandbox: "Amazing. Let's begin retrofitting the entire game to fit this new direction. I still want all the same mechanics but fitted to this type of world direction."

- **Accepted direction:** the whole Reach in science-fantasy dress (magic and tech together, humstone crystals, blue-violet magic). `docs/adr/0003-magitech-direction.md`.
- **Same mechanics:** rules, numbers, ids, saves and balance unchanged; the retrofit is render, art, UI, words and sound. Sandbox abilities (grip, cast ward, gem readouts) are not part of it.
- **Plan:** `docs/design/magitech/RETROFIT_PLAN.md`, phases R1 effects, R2 ships, R3 HUD and menus, R4 words (bible addendum first), R5 world, R6 sound, R7 PixelLab portraits and scenes (paid, needs a budget).
- **Special ships:** the Chantry ships and taken-over relics are reserved for special characters or purchases (owner, same day); new content, outside the retrofit.
- Reversible defaults taken: the shield bar is proposed as the magic (ward) bar; quartz crystal proposed as humstone; both await the owner in the plan's questions.

## 2026-12-06 — the owner's answers on Magitech, the special ships and gun seating

Owner, answering sixteen questions each put with a suggested answer: "Yes. Do you like Humstone? I would say yes to all your suggestions." The lead said yes to humstone.

| # | Question | Decided |
|---|---|---|
| 1 | Shield bar | Becomes the violet **ward** bar: the magic bar that recharges. Same rule, no new mechanic (R3). |
| 2 | Quartz crystal | Renamed **humstone** in the game's words; id `quartz-crystal`, price and behaviour unchanged (R4). |
| 3 | Where magic comes from | The **Quor** first taught the Reach crystal tuning (R4, bible addendum). |
| 4 | Other hostiles' magic | Keep their own colours with no prism; only the Red Wake (red) and scavengers (green) glow. As built in R1. |
| 5 | Mining shape | The circle split by a line. As built in R1. |
| 6 | Wakes | Differ by maker (shipyard). As built in R1. |
| 7 | The Heron | Keeps the name; sold at the Vela yards in the middle of the campaign. New content: a ticket of its own, not part of the retrofit. |
| 8 | Orbiting gems as a charge readout | Later, after the HUD work (R3). |
| 9 | Chantry mix | 70% magic, 30% tech is right. |
| 10 | Chantry upgrades | Special ships visibly grow when upgraded. |
| 11 | Chantry names | Lantern, Taproot, Cloister, Vigil and Oldspire kept. |
| 12 | A side gun at rest | Points forward. |
| 13 | Side mount | The front base turned sideways is the side mount (widest edge on the hull, barrel centred on the outer edge). |
| 14 | Nose and pod guns | Same rule: widest edge flush on the hull, the gun centred on the mount. |
| 15 | Missile racks | Built into the hull (the ends of a part, mirrored), not snap-on. |
| 16 | Turret ring | 12 px, so it centres on an even-width hull's mirror line. |

With 12–16 the candidate rules in `docs/design/hardpoints/gun-placer/owner-rules.md` are confirmed; the re-seat of all 31 hulls follows, with before-and-after pictures before it goes into the game.

## 2026-12-07 — sigils, spells and auras proposed; depth in flat pixels becomes a style rule

Owner: "I'd love it if you could also add, like, say, runes or certain upgrades to your ship, like internally or something, that give you a new ability. I also like the new style of combat where you're actively moving and firing. … You also have a really awesome perspective on creating 2D but 3D perspectives and shapes. I want to use that way more. Make sure you put that into your style sheets. And I think auras are the next thing. And the shield auras, almost like a ripple. … Maybe even having classical spells like a chain lightning or a fireball. But obviously it's in space, so it has to be a little bit different."

- **Style rule:** `art/style/depth-and-shapes.md`, linked from `design-languages.md` and `.claude/rules/art.md`.
- **New scope proposed, not accepted yet:** sigil sockets, spells (Arc chain, Sunseed, Fold, Stillfield, Grip) and auras (Ripple ward, Swift, Lode, Ember, Mend) in `docs/design/magitech/runes-and-spells.md`, nine questions for the owner. This goes beyond ADR 0003's "same mechanics" on the owner's request; game rules, save and balance wait for the owner's answers. A sandbox try-out is built first.
- **Ripple ward look** goes into the game now as part of the retrofit (render only: how today's shield hits are drawn).

## 2026-12-07 — the owner's answers on words, sigils and the re-seat

Owner, verbatim excerpts: "I do like the new story rules. Let's keep it from being too convoluted, but make it feel cool and mystical. Yes to the rest of your questions and suggestions." … "It should be understood as what it is, but with a magical flair." … "magic is like … saying the word science. Like it's not used unless we're talking about the overall reference or system, but Magitech might be more, or other options. … give me some options and different stylings" … "we have to change the story in the beginning, which might be cooler too. Let's introduce the player to this increasingly interesting magic world. That also means we can add some magical races too, and their ships." … "target locking can still be like mechanical tech … I want a tech feel, like the sci-fi tech feel, but with magical influencing."

- **Canon:** the story rules (humstone, the Quor's teaching, red and green as bad tuning, the Combine built with tuned humstone) are approved. **Tone:** simple and readable, cool and mystical; not convoluted. The words draft's "never mystic" rule is softened accordingly.
- **Vocabulary:** familiar sci-fi words stay readable with a magical flair (power core, the core, colony power); whether the shield is called Shield or Ward, and the word for the field of magic, wait for the owner's pick among stylings the lead is drafting. "Magic" is used like "science", for the system as a whole. Target locking and similar stay mechanical.
- **Text:** change the relevant text (anything describing tech that is now magic-influenced), not everything.
- **Kept as suggested:** heat in the world stays; violet words that are not magic stay for now; the new names (Crystal damper, Ward booster and others) wait for the vocabulary pick.
- **New scope, proposals first:** a new opening that reveals the magic world gradually (plot kept); new magical races and their ships.
- **Logged, not now:** the shield shown on the ship itself (a visible emitter or crystal on each hull), and a power-down sound when the shield is gone.
- **Sigils (design paper questions):** yes to the suggestions: spells spend ward, two spell buttons, guns keep lock and ATTACK while spells aim with the nose, sigils belong to the ship, sockets 1/2/3/4 by size, the Quor sell the basics, enemies later. Which to build first is re-asked. Game work waits for the sandbox try-out.
- **Re-seat:** Needle and Reliquary keep mirrored side pairs; plates approved; Manta wingtips kept for now; Meridian One's nose guns move to the nose's side faces; the Lantern question is re-asked with a picture; the re-seat goes in once those land.

## 2026-12-07 — words styling D, sigils go into the game, stronger hull magic, measured magic

Owner: "I'd say a little stronger for number 1. Yes to number 2. Yes to number 3. Yes to number 4. … let's do the [Shields that sing]. Like shield words. Yeah, number 9 is cool. Do it. Yeah, same with number 10. Let's try it. Yes, number 11. Yes, number 12. Yes, 13 and 14. I would like it if we also start approaching the magical side in a very similar technical way. … if they're floating turrets or floating crystal, what are they called? Familiars or whatever. … almost like scientifically or sci-fi mechanically like charted or viewed or measured … It's like 10,000 years in the future and magic has become a very understood thing, and science and magic have combined, and so it's measurable, but it's still, there's limits that are unknowable and mystical."

| Question | Decided |
|---|---|
| Hull magic (R2) | Merged as the base; make it **a little stronger** (one signature piece per shipyard, R2b). |
| Crownbreaker | Keeps the Helix Leviathan look for now; a red variant is its own ticket. |
| Bastion front plate | Violet crystal plate kept. |
| Ten showcase hulls | Get the layer when each enters the game. |
| Words styling | **D, "Shields that sing"**: Shield, Heat, Power and Lock stay on screen, OVERHEATED becomes LOCKED, the ship's reactor is its humstone core, magic shows in what things are made of. |
| First new people | **The Chantry, then the Druse**, each its own ticket after the words change. |
| Name clash | The Chantry's Lantern is renamed **Taper** (the human Lantern hull keeps its name). |
| Lantern's extra spot | Centred turret kept. |
| First sigils in the game | Ripple ward, Arc chain, Sunseed, Fold. |
| Spell cost | Spells spend shield (ward). |
| **Measured magic (canon and style)** | Ten thousand years on, magic is charted and measured like science, with limits that stay unknowable. Style rule `art/style/depth-and-shapes.md` §7; familiars (floating crystals and turrets) proposed as a third kind of sigil in `docs/design/magitech/runes-and-spells.md` §3b. |

Still open (re-asked): whether shield gear keeps the approved Ward names under a Shield bar; word-only edits to player messages inside `src/domain`; the opening (gradual reveal, with a "gates that once sang" first slide).

## 2026-12-07 — R2b strength, alien magic, shield words, and poetry held in disdain

Owner: "1 magic piece is strong enough. Yes to number 2. I would say alien magic is very different. Very strange. Maybe slightly eldritch, or just totally out of left field. Completely irregular to what humans do. To number 4, yes. I think the opening scenes should. Number 5, I would say for the shield names and all shield things, I would say we need to come up with a word that's between the two. Not just a word, but something else that's more tech savvy. Tech adjacent. That bonds tech and magic. … Yeah, I like your suggestions for number 5. I don't like your wording for things like number 7. The ambiguous gates … no, anything that's poetic should be referred to with disdain. You know, the ancient manuscripts said that the weave that controlled the magics were blah, blah, blah. All of that poetic nonsense gave way to hard understanding of the arcane. Something like that. Yeah, number 8 probably better. Number 9, yeah. And we'll work on that later."

| Question | Decided |
|---|---|
| R2b strength | **One signature piece per ship is enough.** |
| Red Wake stones | Keep the sputter. |
| Alien landmark ships | **Alien magic is its own language**: very strange, slightly eldritch or out of left field, completely irregular to what humans do. Not the human pieces; a design proposal first. |
| Opening scenes | Show the signature pieces. |
| Shield gear and shield words | **A new word between Shield and Ward**, tech-adjacent, that bonds tech and magic. Options to be drafted for the owner to pick; today's Shield names stay until then. |
| Words in `src/domain` messages | Read as yes (the owner said "I like your suggestions" while on number 6; confirm with the owner). Words only. |
| **Tone: poetry held in disdain (canon)** | The world treats old poetic, mystical talk about magic with disdain: "the ancient manuscripts said the weave … all of that poetic nonsense gave way to hard understanding of the arcane." The "gates that once sang" slide is dropped; the opening is redrafted in this voice. |
| LOCKED on the flight HUD | Padlock only, as suggested. |
| Familiars | Yes, a third kind of sigil; later. |

## 2026-12-07 — Arcshell, the first slide, sigil sanctums, high-strangeness aliens that play

Owner: "I like Arc Shell. That's good. Let's replace it with Arc Shell for number 2. Yeah, I like number 3. But instead, then somebody really smart decided to measure it and gauge it and attached some screens to it. Yeah, the chantry for number 4, that would be good. Yeah, for number 5. I think sigils are bought in special sections. Maybe not even space stations, but maybe like bubbled meteoroids with technologically advanced integrated meteorites, but with like old wizard houses on it, or like a castle, and it's just space spinning. There's only one per sector or one per galaxy or whatever, something like that. No, maybe eventually number 7. Eight, no, something high strangeness. Whichever you think first for number 9. But yeah, let's go with your suggestion. Same with number 10. Same with 11. For number 12, some are slightly eldritch, but then some are completely out of left field. Just like completely different. I want you to do some research for that and come up with some cool ideas. Yes to 13. Number 14, yes, something different. Let's play it out. Make it cool."

The owner's numbers ran one behind the list from number 3 on (their 3 is the first-slide question); read in that order:

| Question | Decided |
|---|---|
| Shield word | **Arcshell** (bar `Arcshell 60/60`, Arcshell booster, Arc coil, Arcshell array, Arcwall, Helix arcshell frigate). Replaces Shield on screen and in the 11 clips that name the gear or the shield. |
| First slide | "Nine hundred pages", changed: after the manuscripts, *somebody really smart measured it, gauged it and attached screens to it*. |
| Poetic speech | The Chantry keep the old poetic words, in ceremony only. |
| `src/domain` word edits | Kept. |
| Where sigils are sold | **Special places, not stations**: bubbled meteoroids built through with advanced tech, with old wizard houses or a castle on them, spinning in space; rare (one per sector or per system). Design proposal first; the Drift Freeport shop stays until they exist. |
| PIP spell lesson | Not now; maybe eventually. |
| Alien magic source | **High strangeness**: not humstone for everyone; some peoples use something else entirely. |
| Build order | As suggested: Quor and Morrow first. |
| Alien-built ships humans fly | As suggested: keep the violet shield stone, swap the human-style pieces for the yard's own magic, toned down. |
| Alien colours | As suggested: each people's own colours, never our violet. |
| How strange | **Mixed**: some slightly eldritch, some completely out of left field. Research and new ideas wanted. |
| Canon lines | Yes (revised where high strangeness changes them; shown to the owner first). |
| Alien magic in play | **Yes, it does something in play**: "Let's play it out. Make it cool." Design paper first. |

Not answered (re-asked): the title-screen Kestrel's shard; re-recording the 8 lines that say "shields" in passing.

## 2026-12-07 — fewer questions; passing lines, slide 1, Chain bolt, alien v2 answers, voices

Owner: "Yes to number 1. Yes to number 2. I'd like to find some really high quality AI voice creators. Maybe use a trial of 11 Labs without having to sign up. Like the free stuff, if possible, so we can voice the intro, maybe. … Let's change arc chain. Yeah, no to number 4. Sorry, it's because you're asking me too many questions … I just realized that you've asked me like 50 questions, dude. … Yeah, I like your alien magic stuff. Yeah, I like your out of nowhere magic. … Yes to number 3. We have to try it out, but yes, it sounds cool. You try it out and see if it works and all that. … No to number 7. Looks only. Maybe they have an extra ability or something interesting, but nothing game breaking. … Whatever you think on 16. Yeah, if you say no, then no."

**Working rule (owner):** too many questions. From now on ask only what truly needs the owner (a few at most per report); for everything else go with the suggested answer, say plainly what was chosen, and let the owner overrule.

| Question | Decided |
|---|---|
| 8 passing "shields" lines | Re-record 7 with Arcshell/Arcwall; Tikk keeps "strip your shields" as slang. |
| Slide 01 | A fourth line is allowed so it can scoff properly. |
| Arc chain | Renamed on screen (lead's pick: **Chain bolt**; id unchanged). |
| Title-screen Kestrel | No shard. |
| Alien v2 sources and mix | Yes (the owner likes the out-of-nowhere magic). |
| Alien first slice | Quor chord field, then the Morrow, then the Pelagi. **Build it and try it.** |
| Morrow watching | Lock and scan only; to be tried in play. |
| Klykk favours, Varkuun rematch cap, Ool first step | Yes, as suggested. |
| Alien-built ships humans fly | Looks first; maybe a small extra ability, nothing game breaking. |
| Alien canon lines | Yes, into the addendum. |
| Voices | The owner wants **really high quality AI voices**, maybe a free ElevenLabs trial without sign-up, perhaps for the intro. Research first; no paid call or account without owner approval. |
| Sanctums (not answered; lead went with the suggestions) | The plan, all three looks, build the Ninth first with the four sigils moved there, interior drawn by script, a far glimpse from the Freeport. |

## 2026-12-07 — no intro voiceover for now

Owner, after hearing the free trial (Kokoro and three Chatterbox Turbo takes of the intro narration): "I don't love the voiceovers. They lack so much emotion. Let's not do it for now."

- The intro stays unvoiced (text slides as today). No ElevenLabs subscription; no paid voice work.
- The trial takes stay in the scratchpad only; nothing from Chatterbox entered the project. Research kept in `docs/design/audio/voice-options-2026-12.md` for a later look.
- Existing in-game voiced lines (Kokoro) are unchanged; the owner's note about missing emotion is logged for any future voice pass.

## 2026-12-07 — ship life: hand-crafted motion on every ship is a core strength

Owner: "one of the best things that you've done, which is adding moving animations around the ships and animating the ships whenever they move … adds a really unique, lived-in, hand-felt, handcrafted feel. Let's consider that for every ship. Different interactions create different movements. I like … the branches or tentacles that flew behind one of the ships of ours. … showcase what that looks like … almost like Studio Ghibli way, like minute nuanced details, but they stick out because they make it feel hand drawn or cared about by hand."

- Secondary motion on ships (parts that react to thrust, turns, braking, hits, mining, docking; trailing roots, ribbons, cables; small hand-made touches) is treated as a signature strength of the game.
- First step: a motion-language document and a live showcase page (`docs/design/ship-life/`), then a build plan to bring it to all 31 hulls. Intro voiceover is shelved (previous entry); next alien slice (the Morrow) waits behind this.

## 2026-12-07 — ship life: the ship itself moves, no add-ons

Owner, on the v1 showcase: "You started adding like little tassels to everything and like ribbons and stuff. No, that's not what I wanted." Lead's reading, going ahead unless the owner overrules: the ship's own parts move and react (engine pods push back on thrust and swing on turns, flaps open to brake, tools reach out to mine, gear tucks to dock, plates shudder on a hit, a part hangs crooked when damaged), in the way the Kestrel's arms already do, plus the trails that belong to what the ship is (the Taproot's roots, the Manta's tendrils, each maker's engine wake). No tags, rags, cables, antennae, dust or other bolted-on bits. v2 sample on four ships (Kestrel, Needle, Manta, Taproot) replaces v1 on the same page.

## 2026-12-07 — PixelLab batch M7-ART-01: magic intro backgrounds and more portraits (cap 800)

Owner: "let's create some more character portraits. Let's redo the backgrounds for the intro to reflect our new, more magical story." The lead proposed the batch and a cap of 800 subscription generations (balance 4,739.1 of 10,000 before); owner: "Yes". Sub-batch A: the five intro backgrounds redone for the magic story (cap 420). Sub-batch B: four new characters (Held-Chord, the Freeport broker, a Chantry priest, a Morrow) at about four expressions each, and one more expression for each character with only two (cap 380). Whole batch stops before the balance would fall below 3,939.1. New pictures are candidates under new asset ids; nothing in the game changes until the owner approves them. This moves part of R7 (paid portraits and scenes) earlier.

## 2026-12-08 — combat: manual aim on PC, Auto stays the default (M7-COMBAT-ACTIVE)

Owner: "I want the players to feel like active in it ... with PC, I think I'm trending to like the mouse becomes the targeting reticle ... It's all key bindings ... Right now, combat's just not exciting." Lead's choices, going ahead unless the owner overrules:

- **Aim is per-tick input, not saved state.** The reticle point and the held weapon groups ride on `FlightInput.aim` like the stick, set only through the application commands `SetAim` and `FireGroups` (`Game.aim`), which the domain validates (`aimProblem`, `groupsProblem`). No save schema bump, no command-log churn; the sim stays pure and deterministic. Accuracy, misses, evasion and guarded cores are the same rules as Auto (`playerVolley`).
- **Auto stays the default on every device.** Manual turns off mouse-drag steering and click-to-select on hostiles, which the tutorial and the QA scripts rely on, so making it the PC default is not safe yet. Manual is one toggle in Settings > Controls, shown only with a fine pointer (a mouse). Revisit after the owner has played it.
- **Bindings:** left click the left guns, right click the right guns, both for both; middle click or **X** all guns (Space is the brake, so not Space); **F** the missiles. Each action has two slots. The flight keys (WASD, arrows, Space, Shift, E, Enter, Q, R, Escape, Tab) cannot be bound. Saved in the settings store (`localStorage` `beltborn.settings.aim-mode`, `beltborn.settings.fire-bindings`), like Mirror controls.
- **Groups:** port mounts fire left, starboard right, fixed mounts are the centre, turrets by which side of the hull they sit (near the centre line: centre); missile racks are their own group. Centre guns fire with either side.
- **Under Manual**, a click on a rock, station or gate selects it rather than firing; the target card's FIRE becomes "AIM" with "Point at it and click to fire". Guns that cannot turn to the mouse hold fire and show it on the reticle (coral arm). Missile racks need a hostile under the reticle.
- Phones unchanged. A paper on what else combat needs: `docs/design/combat-active-2026-12.md` (owner questions there).

## 2026-12-08 — combat: the clean dodge and hit and kill juice (M7-COMBAT-FEEL)

The lead chose items 1 and 2 of `docs/design/combat-active-2026-12.md`, as the paper suggested, in one ticket; the owner may overrule. Lead's choices, going ahead unless the owner overrules:

- **The rule:** the lock is the last 0.4 s (12 ticks) of a raider's 0.7 s charge. At the first shot you must cross its line at 35 u/s or more and 30 u/s more that way than at the lock, with a STRAFE fired from the lock until 0.1 s before the volley, or the stick at 80% thrust or more. Then the whole volley misses. Tuned so a STRAFE hull has about 0.3 s to press and a hull without STRAFE must start a sideways push early in the glow; holding a sideways push from before the glow does not count.
- **Bosses are not dodged** (their own phases and rams are the fight), and **missiles are not dodged** (they home).
- **Its own saved field, no schema bump:** the lock note is a hostile's `lockTick`, optional on disk in schema 31 and 0 when absent (saves from before it load with no note), the same pattern as a rock's `loose`. A first cut kept it in `rammedTick` to avoid a field; the coordinator rejected that as a trap for boss-ram work, so it moved. A save mid-charge replays the same events (tested).
- **Juice is render and audio only:** hitstop skips drawing, never the sim. It follows Screen effects and Reduce motion.
- **No PIP bark yet:** every PIP bark must have a voice clip and the renderer is not on this machine. The target card line "Locked on you: cross its line" teaches the lock instead; the drafted bark waits for the owner.
- **Manual aim:** the HUD FIRE button reads AIM under Manual; the lock notches hide under the reticle; the reticle grew (gap 5, arms 8).

## 2026-12-08 — the combat tester off the title menu (M7-COMBAT-TESTER)

Owner: "Could you build a combat tester off the main menu that has options to select all the ships so I can test things?" Lead's and agent's choices, going ahead unless the owner overrules:

- **Behind one build flag, on by default:** `COMBAT_TESTER` (`src/app/build-flags.ts`, a Vite define). `BELTBORN_COMBAT_TESTER=0 npm run build` hides the title row. On for candidate builds so the owner can use it; a release build should turn it off unless the owner wants it shipped.
- **Its own throwaway state:** a new game (`createNewGame`) with the picked hull and fit, put in the battle sim's arena (`arenaGround`, shared with the sim). The player's state is never read or changed; `Game.savesHeld` is true while it is open and every save path goes through `saveUnlessHeld`, so nothing is written. The aim choice on the setup screen is for the session only and is not stored.
- **Cheats live on the round, never in a state or save:** Can't die (the hull stops at 1, passed to `stepWorld` as `WorldRules.keepHull`, false in the game), Endless Arcshell and No heat (applied after each tick). A save carrying such fields is refused on load (the codec's strict shape), tested.
- **"Standard guns":** hulls carry no stock guns in the content, so the default fit is an autocannon Mk I on each weapon mount, as many as the hull's power allows (the Gnat gets two of three).
- **What is offered:** all 31 hulls; every gun, utility module and sigil a slot accepts (the domain's own slot check); every hostile the battle sim can field (15), bosses alone. Not offered: the Glassmother's limbs (parts of a boss), the Meridian beacon and sentry (vault constructs) and the pebble mite (it latches onto rocks); mining modules (not combat).
- **Skipped:** allies (no standalone allied ship to spawn) and game speed (the sim has no deterministic slow factor; it steps at 30 Hz only).
- **In the fight:** PIP's barks, waypoints, the course line and the tutorial coach are quiet; the objective, minimap, pause and comms buttons are hidden; the bar has Respawn enemies, Reset fight, Back to setup and Exit to title, and Escape goes back to setup. A lost fight without Can't die stops before any tow and waits for a reset.

## 2026-12-08 — combat: each gun fires Auto or Manual (M7-COMBAT-FIREMODES)

Owner: "Yea we need a separation of automatic firing weapons and manually fired weapons". Lead's and agent's choices, going ahead unless the owner overrules:

- **Default mapping by mount kind (the owner may overrule):** turret Auto; fixed (the nose guns), port and starboard Manual; missile racks Manual on any mount (on F). The hull mount kinds are `fixed`, `port`, `starboard` and `turret` (`HullMountKind`); `broadside` and `omni` are hostile-only. `DEFAULT_FIRE_MODE` in `src/domain/fire-modes.ts`.
- **What the modes mean:** the Aim setting picks between "All automatic" (was Auto: every gun auto-fires with FIRE, the phone default, modes ignored) and "Per gun" (was Manual). Under Per gun, Manual guns are exactly the old manual aim; Auto guns fire with no button and without FIRE at the selected hostile, or at the hostile the M6-COMBAT-03 auto-target rule picks, when in range and arc, ignoring the reticle and groups. They hold on a disabled prize, a patrol not engaging, a guarded core, and when docked or in dialogue, so they never start a fight the player did not. Their heat counts as usual.
- **The mode belongs to the slot, not the module:** swapping a gun keeps the slot's choice; an explicit choice is kept even when it equals the default. A parked hangar ship keeps its own.
- **The command `SetGunFireMode` works docked and in flight:** it is a control choice like the Aim setting, with no power, stats, price or fit change, so there is nothing to protect by limiting it to the dock. The Workshop shows the switch; flight has no switch yet. It is not a tester fight command (set modes in the tester's setup).
- **Saves, no schema bump:** `fireModes` is optional in schema 31 and filled with `{}` on load (each gun on its default), like `lockTick`. Unknown slot keys are dropped on load (a module or hull change could leave them), a bad value is refused.
- **Reticle:** its arms and the group buttons count Manual guns only; Auto guns show as one small square at the lower right, teal while firing. The lock brackets pulse with the auto fire.
- **Words** (`FIRE_MODE_WORDS`, pass `narrative/passes/2026-12-08-fire-mode-words.md`): "All automatic" and "Per gun" name the scope of the choice; each gun is plain Auto or Manual.

## 2026-12-09 — ship life: parts move as the ship flies (M7-SHIP-LIFE)

Owner: "Like Kestrel, when it slows, it pushes back. If it speeds up, it pushes forward. Having each part of the ship kind of adjusting a little bit." Lead's and agent's choices, going ahead unless the owner overrules:

- **Direction follows the owner's own words:** speeding up, the loose parts push forward; slowing down, they push back. The first build had it the other way (inertia, from the brief), and the lead flipped it to the owner's wording. It is data, not code: each part's `surge` and `brake` moves in `art/recipes/ship-life/<hull>.json`, so reversing it is one sign per part (then `npm run art:compile -- --update-hashes`). Turns, idle, recoil, hits and damage are unchanged by it.
- **Parts are cut from the existing sprite, never redrawn:** the rest pose is the hull sprite pixel for pixel (tested), so a hull without a manifest, a ship at rest, off screen or under Reduce motion draws exactly as before.
- **One lit image per ship:** a moved pose is composed into a small cached texture with its own light data, rather than many part sprites, so tint, alpha, depth and lighting work unchanged.
- **The Taproot is a concept hull recipe** (`hull.chantry.taproot`, the Chantry concept), compiled for the showcase and not flown in the game.

## 2026-12-09 — ships turn from the stern, and the turn builds and eases (M7-FLIGHT-TURN)

Owner: "I also think turning is too much on a dime. Like the whole ship turns from the center axis, but really it should be turning from the back." Lead's and agent's choices, going ahead unless the owner overrules:

- **The pivot is measured, not hand-set:** 40% of the hull's length behind the middle of its art (`PIVOT_SHARE`; the brief said 35-45%), from the compiled sprites by `tools/art/hull-turning.ts` into `content/hull-turning.json`, checked against the art by `validate:content`. Kestrel 16 px behind its centre (length 48), Jackal 21 (53), Mule 25 (68), Titan 42 (107), Dominion 70 (178). No existing size field matched the art (`collisionRadius` is a hitbox).
- **Only the turn moves the centre:** each tick the centre shifts so the pivot stays put. Collisions, the camera, docking and the guns still use the centre.
- **Same top turn rate for every hull (4.2 rad/s, as before); the ramp is by length:** 0.04 s plus 0.0024 s per pixel, held to 0.12 to 0.5 s, so small ships ramp fast and big ships slower. Let go, the spin dies twice as fast as it builds. A longer small-ship ramp (0.19 s for the Kestrel) was tried and dropped: it broke the clean dodge from the glow for hulls without STRAFE.
- **Numbers (from rest and at cruise are the same; full stick):** time to 90° before → after: Gnat 0.40 → 0.47 s, Kestrel 0.40 → 0.50, Jackal 0.40 → 0.50, Mule 0.40 → 0.53, Titan 0.40 → 0.63, Dominion 0.40 → 0.77. To 180°: all 0.77 before; after 0.83, 0.87, 0.87, 0.90, 1.00 and 1.17 s.
- **No extra forward carry:** the model already keeps momentum through a turn (thrust only along the nose), so a hard turn at speed swings out. A Kestrel's 180 at cruise carries its stern 105 units on (the old centre 98) and 41 to the side.
- **Hostiles, allies, escorts and traffic keep their own motion:** none of them uses the flight step (they turn to face their velocity in `src/domain/combat.ts` and the renderer), so there was nothing to switch over, and combat.ts belongs to the parallel combat work. The player and the wilds-edge autopilot share the new step; the edge, docking and balance-agent runs still reach their targets.
- **Saves, no schema bump:** `spin` is optional on the ship in schema 31 and absent means 0. It is optional on `ShipState` too (hostile code builds ship-like states without it), so unlike `lockTick` nothing is filled in on load and old saves load exactly as written.

## 2026-12-09 — combat: hands-on firing, MISSILE and STRAFE buttons, multi-touch (M7-COMBAT-HANDSON)

Owner, 2026-12-09: "the game is too much auto fire. There's not enough fire for me. Like, auto fire should probably be as soon as I select and start firing with manual fire, but there should be a way for me to fire manually as well. There's also an interesting thing that happens on iPhone where if I'm moving, it doesn't let me really press on that other section to fire if I am also moving. So I have to lift up my finger from moving, and then press the separate fire button. ... I need it to be more active, more, if I have missiles, there's a missile button that allows me to launch at target. If I have the right, strafing or dodging or warping tech, that gives me a button to use it. And with cooldowns, or depending on limited stock or limited ammo, main guns should be able to be fired, so I'm the one firing them, so I feel more active."

Lead's and agent's choices, going ahead unless the owner overrules:

- **Hands-on is the default on every device.** The Aim setting reads "Hands-on" (was "Per gun") or "All automatic", and is shown on phones too. A stored pick is kept: a player who chose All automatic keeps it. Only the unset default changed (it was All automatic on phones, Per gun on nothing). PC: hold a gun button (left mouse for the port and nose guns, right for starboard and nose, middle or X for all, by default) to fire toward the reticle, inside each gun's arcs, as before. Phone: FIRE is held, not toggled; while it is down every Manual gun fires at the selected hostile, else at the hands-on pick (the nearest hostile fighting you within 700), aim-assisted inside its arcs.
- **Turrets (Auto guns) follow the pilot.** They engage only after the pilot fires on a hostile with a main gun or a missile, and keep on it until it dies, the target changes or is cleared, or 4 s pass with no shot from the pilot (`TURRET_FOLLOW_TICKS`, the lead's pick). A hostile shooting at you does not wake them. A held trigger on a hostile cues them even when no Manual gun can bear, so a turret-only hull (the Burro) still fires when the pilot means it to. The hold-fire rules (disabled prize, non-engaging patrol, guarded core, docked, dialogue) are unchanged. The cue is saved (`systems.pilotFire`).
- **MISSILE button** (phone, near FIRE; PC key F, now a press instead of a held group): launches one missile from every rack that is loaded, has missiles, reaches and bears, at the selected hostile (else the hands-on pick). The validated command `LaunchMissiles`; a refused press says why in a toast (reloading, racks empty, no target, out of range, no rack can bear, docked, in conversation, overheated, guns offline). It cues the turrets and provokes a patrol, as a gun does.
- **Missile numbers (the lead's, the owner may overrule):** 12 missiles a rack; a reload after each launch equal to the rack's own cadence (1.5 s on the Mk I, so a pilot pressing on every reload gets the old rate); in flight one missile is rebuilt every 2 s while the rack is short, firing or not; docking, a tow home and a tester respawn refill every rack at once, free. All automatic draws on the same magazine. The rebuild was added after the balance harness showed that a hard 12 a rack left a ch5 Shade unable to beat the comet maw in 14 minutes; with it every boss is beaten on every missile fit (worst: Shade vs comet maw, 6.9 to 10.9 minutes). Launch heat is one reload's worth of the rack's heat, as before.
- **STRAFE and the phase screen get ability buttons with a cooldown ring** (key hints Shift and V on PC; V is new and reserved from rebinding). Fold and the other spells keep the spell buttons they had. There is no BOOST button: the game has no boost action (afterburner and Fold already move the ship).
- **One combat control budget of 7** (was 6): spells first, then MISSILE, STRAFE, phase screen, SCAN; the kit gives way in reverse order when a fit has more.
- **The iPhone two-finger fix:** the flight HUD's buttons answered `click`, which a browser only makes from a lone tap; iOS makes none while another finger is down, and `touch-action: manipulation` let the second finger start a page gesture. Every action button now answers its own pointer events through a pure router (`src/platform/input/press-router.ts`, by pointer id), with pointer capture and `touch-action: none`. Press kinds: press (acts on touch down: MISSILE, STRAFE, phase, spells, SCAN), hold (FIRE under Hands-on on touch, BRAKE) and tap (acts on lift over the same button: MINE, DOCK and the rest).
- **Saves, no schema bump:** `systems.racks` and `systems.pilotFire` are optional in schema 31 and filled on load (every rack full and loaded, no cue), the `lockTick` and `fireModes` pattern. Racks for slots the ship has not are dropped; bad counts, reloads, rebuilds or a cue from the future are refused.
- **The voiced raider lesson** ("Your guns fire on their own in range.") is now wrong under Hands-on. It is voiced, so the text is not changed here: a replacement is drafted in `narrative/passes/2026-12-09-hands-on-words.md` for the owner. The lesson now completes on a hands-on shot or a missile as well as on FIRE.
- **The HUD shows who fires:** the FIRE button carries the reticle's auto square (grey waiting, teal while the turrets follow), and its badge counts the Manual guns firing; the lock brackets pulse with the turrets as before. The MISSILE button uses the existing attack icon (no new art).

## 2026-12-09 — saves: schema 32, and no more fields inside a schema without a bump (M7-SAVE-V32)

The domain rule (`.claude/rules/domain.md`) says a new state field bumps the save schema with a migration and a fixture. Four tickets (M7-COMBAT-FEEL, M7-COMBAT-FIREMODES, M7-FLIGHT-TURN, M7-COMBAT-HANDSON) added five fields inside schema 31 as optional fields instead, each filled in (or not) on every load. Lead's call, technical, no player-facing change:

- **One bump to 32 makes all five required:** a hostile's `lockTick`, the flown ship's `spin`, `fireModes` on the flown ship and on every parked ship, `systems.racks` and `systems.pilotFire`. Every v32 save writes them; a v32 save missing one is refused as malformed.
- **The v31 to v32 migration is the only filler:** lockTick 0, spin 0 (at rest), fireModes {} (every gun on its mount's default), every rack full and loaded (`RESTOCKED`), the turrets waiting (`NO_PILOT_FIRE`). A v31 save that has a field keeps it as written. The fill-on-load paths are gone from the reader. Dropping fire modes and racks for slots a ship no longer has stays on every load (`withKeptSlots`): that answers content changes, which happen without a schema change, like `withNewContent`.
- **Types:** `lockTick`, `fireModes` (flown and parked: a parked ship now always carries its map, `{}` when nothing is chosen, instead of omitting an empty one), `racks` and `pilotFire` are required in the state types. `spin` stays optional on the shared `ShipState`, which hostiles, allies and rock pushes also use (making it required there would touch combat.ts and many constructors for no gain); the flown ship is typed `FlownShipState`, where `spin` is required, so `GameState.ship` always has it.
- **The in-31 optional pattern is retired.** Future fields bump the schema per the rule, each with a migration, a fixture written by the build before the bump, and a migration test.

## 2026-12-09 — combat: four styles to try, A, B, F and E (M7-COMBAT-STYLES)

Owner, 2026-12-09: "give me some different variants of what active combat would look like ... and then let's try different variants in this one". The paper (`docs/design/combat-variants-2026-12.md`) asked three questions; **the lead took the suggested answers, and the owner may overrule any of them**:

1. A style changes how you fire, with small rewards allowed, but **no style kills more than 10% faster than A** in the balance harness.
2. **Phone defaults stay one-thumb friendly:** A stays the default; B (two thumbs) is an option.
3. **PC keeps the mouse reticle and the split left and right gun buttons in every style.**

Choices made while building (candidate; the owner may overrule):

- **Where the choice lives:** a device setting in Settings > Controls (like Aim, never in the save), and the combat tester's own pick, which replaces its Aim row (a tester fight always flies Hands-on, so a style always applies there). A change applies at once, mid-fight. Styles apply only under Hands-on; under All automatic the guns fire as before.
- **B, Aim stick:** a tap on FIRE fires a short burst at the target; a drag aims the guns where you point; back to the middle cancels. Input only on `SetAim`/`FireGroups`.
- **F, Let go to shoot:** the guns fire whenever the stick is let go; FIRE becomes a small HOLD switch so the player can still stop the guns (not a hidden FIRE). **A nudge under 0.35 of the stick is not steering** (`STEER_PUSH`, `src/domain/aim.ts`): without it, the small corrections a pilot keeps making stopped the guns, and F killed three times slower than A on the harness.
- **E, Charge and release:** hold to charge, let go in the band (0.9 to 1.3 s) for a full volley worth the time held at 110% of steady fire, earlier for 90%, a tap (0.2 s or less) for a light shot; past the band the guns lock out (the heat lockout). While held, the charging guns heat at 1.5 times their firing rate and **the ship keeps cooling** (pausing the cooling locked heavy fits out constantly). Each side refills for 0.2 s after a volley, so mashing taps never beats steady fire. On PC each gun button charges its own side and the centre.
- **The volley piece is shared:** `src/domain/volley.ts` holds the sides, the refill, a volley's worth and the charge; `stepVolley` lets a volley go on the next tick, judging each gun's hit with the same arc and accuracy rules as steady fire. C (Gun buttons) and D (Broadside) will reuse it.
- **Save schema 33, the v32 pattern:** `systems.volley` is required in a v33 save; the v32 to v33 migration is the only filler (`NO_VOLLEY`: nothing charging, every side ready, nothing let go). The v32 fixture (`save-v32-wasp-missiles-out-turning-under-lock.json`) is the migration's input; the v33 fixture (`tools/qa/fixture-volley.ts`) has the volley off its defaults.

**Balance (`node tools/balance/styles.ts`, mean of 24 seeds; speed is A's time over the style's, over 110% would break rule 1):**

| Fight | Loadout | A | B | F | E band | E tap | E early |
|---|---|---|---|---|---|---|---|
| Fastest against A, any fight | | 100% | 100% | 100% | 109% | 109% | 105% |
| red-wake.skirmisher duel | ch1 Kestrel AC | 11.0 s | 11.0 s | 11.0 s | 12.0 s (91%) | 14.0 s (78%) | 16.5 s (67%) |
| red-wake.missile-raider duel | ch3 Jackal AC+ION | 10.3 s | 10.3 s | 58.8 s (18%) | 11.1 s (93%) | 13.0 s (79%) | 15.7 s (66%) |
| red-wake.breaker boss | ch3 Jackal AC+ION | 250.7 s | 250.7 s | 601.7 s (42%) | 275.0 s (91%) | 313.6 s (80%) | 338.9 s (74%) |
| red-wake.breaker boss | ch3 Jackal AC+PL | 151.1 s | 151.1 s | 262.9 s (57%) | 172.5 s (88%) | 173.6 s (87%) | 187.3 s (81%) |

Every fight is won in every style. The full table (20 fights) is in the paper. F's weakness against kiting and missile ships and bosses is accepted for now as the style's trade (dodging means not shooting); E in the band locks out more often on hot fits.

## 2026-12-10 — combat: a main gun on top of every ship (M7-MAIN-GUNS)

Owner, 2026-12-09: "For the sake of player involvement, main guns should always be mounted on top so that they can shoot from every direction, and auto guns can go on the sides or other portions on top. But every ship should have like a middle section that is for main gun or main guns. Let's keep the different variants of combat and just change this so I can have a more consistent firing experience."

The lead's rules (candidate; the owner may overrule):

- **Placement:** a new mount kind `main`, a turret ring on the hull's spine (its mirror line, or the mass's column on an asymmetric hull) in the middle section (30% to 70% of its length), all round and tracking. It stays clear of the cockpit glass, the signature magic piece and every other gun, and would rather not cover the ward stone. An owner turret mark already on the spine there becomes the main mount in place (nothing moved). When nothing clean fits it steps down: the wider section (15% to 85%), over a flat inlay, overhanging the edge by up to 24 px, then anywhere in the wide section; `content/main-mounts.json` names the level per hull. Placed by a tool on the compiled art (`tools/art/main-mounts.ts`), never by hand; owner marks untouched.
- **How many:** one main on small and medium hulls (S, M), two on heavy and capital hulls (H, C), fore-middle and aft-middle.
- **Fire-mode defaults:** main Manual (your guns); turret, fixed, port and starboard Auto (they join in once you fire); missile racks Manual. **A ship with no gun on a main mount keeps the earlier defaults** (edge guns Manual), found on the harness: otherwise an unrefitted old save had no gun of its own, E could not charge and Auto guns never finish a knocked-out prize. Explicit choices in the save are kept.
- **PC bindings:** left click fires the main gun (the fore one on a two-main hull), right click the main gun (the aft one on a two-main hull), middle click or X every main gun, F missiles. Same groups as before (one main is the centre group; two are left and right), so saved rebinds still apply.
- **Styles:** every style fires the main guns as "your guns"; E's volley is the main guns'. To keep "no style more than 10% faster than A" on main-first fits, **a light shot heats its guns as the steady fire it is worth, and a full volley is worth the time held at 104% of steady fire (was 110%)**.
- **Hostiles unchanged:** enemy guns and arcs ignore main mounts (`hostileHardpoint`, `enemyArcs`); enemy tuning lives in `content/enemies.json`.
- **Loadouts and saves:** the new game's Kestrel starts with its autocannon on the main (its promoted turret spot, extra-2); the tester's Standard guns arm the mains first. Schema 34 with no new field: promoted spots leave `openedSpots` and their fees are refunded (the recorded fee, else the listed price); a player's guns are never moved.
- **Balance not tuned for main-first speed:** moving a gun onto the main makes short duels faster (median 2%, up to 58% on Jackal, Shade and Needle duels; the Breaker 10.2%). Any gun or hostile number that took that back would also slow the same gun on an edge mount and every existing fit, which are unchanged. Asked of the owner with the suggested answer "keep it". Numbers: `docs/testing/evidence/m7-main-guns/balance.md`.
- **Art edits for the rings (candidate):** the Mole's floating stone signature removed; the Needle, Pipit and Dominion signature seams shortened so no ring sits on a flat inlay.

## 2026-12-10 — ship life, the second eight; guns ride their part (M7-SHIP-LIFE-02)

Lead's brief: guns stay seated when the part under them moves, and the main mount sits on a part that barely moves. Agent's choices, going ahead unless the owner overrules:

- **A gun rides the part that owns its anchor pixel**, not the part whose box holds it (`lifeMountShift` in `src/render/ship-life.ts`, used by `ShipFx.mountShift` for the player and hostiles). It follows that pixel's whole move, lean, sweep and flare included. An edge mount flush against a face takes the nearest owned pixel within 3 px. Plumes, lamps and magic pieces still use the part boxes, to keep the change small.
- **Every main mount sits on the core** on all 12 living sprites, so main guns never move (tested). Side guns on moving parts move with them (the Jackal's starboard gun with its pod, the Osprey's weapon-1 with its wing tip, the Lantern's utility-1 and utility-2 with its dish and fin).
- **Kits count in the ward fit at their furthest move:** each kit is added at its seat and 1 to 3 px (the hull's largest part move) to each side. Ward fits on the Kestrel, Needle and Manta grow a little as a result.
- **Gap fill fix:** a moved part now fills its whole gap (up to 4 px), not all but the last pixel. This removes the Kestrel's two-lobed nozzle flare (now one bell 2 px wider) and touches every living hull's flare and stretch frames; rest poses are unchanged.
- **The Osprey opens its seams:** its modules are Tessel blocks, so they move with `gap: none` and show a 1 px seam when they shift, instead of stretching.

## 2026-12-10 — ship life v2: why a ship shifts (M7-SHIP-LIFE-V2)

Owner, 2026-12-10: "think about the feasible reasons why we would need movement … turning or accelerating, decelerating, changing shifts or like shifting to sides or propelling itself … Make it interesting." The vocabulary is `docs/design/ship-life/motion-vocabulary.md`. Agent's choices, going ahead unless the owner overrules:

- **Modes are poses the ship shifts into**, chosen by priority (warp, dock, mining, scan, combat, cruise, park) from what the scene already knows: the lane transit or a Fold, the dock, the mining beam, a scan pulse, firing or being attacked within 700 units, at least 75% of top speed in a straight line, and 6 s still. A wish holds 140 ms before the shift (warp and dock at once); the shift eases out and, on makers that bounce, goes a fraction of a pixel past and back. Render only; nothing in `src/domain` changed.
- **The v1 `dock` move became the dock mode** (same pose, now eased like the other modes). Old manifests load unchanged; every new channel is optional per part.
- **Reduce motion:** the mode poses, heat, cargo and Arcshell still show (they carry information) but arrive without a spring or settle and without pulses; reflexes show as one pixel for a twelfth of a second; the sway (thrust, brake, turn, slide, idle) holds still; puffs are kept (they say a thruster fired).
- **Hit angles fixed:** the scene measures a hit's direction as atan2 (0 = east); v1 read it as an angle from north, so every hit jolt was a quarter turn off. Hits, rock bumps and near misses now read the scene's convention.
- **Heat:** radiators start to open at 40% of the heat bar and are open by 75%; they shimmer at 85% or locked out.
- **Puffs** are runtime pixels in the engine's own ramp (the magic fire ramp on a magic ship), from vents placed in each manifest on a pixel of its part (checked at compile time). The eight M7-SHIP-LIFE-02 hulls have modes but no vents yet.
- **Guns, plumes and puffs share one seat lookup** after the merge with M7-SHIP-LIFE-02: the pixel `mountPixel` finds, memoised per point in `ShipFx`, moved exactly as its part moves.


## 2026-12-10 — ships move for a reason, never as a dragged picture (owner principle)

Owner, 2026-12-10: "I wanted them to feel like dynamic ships. Like dynamic, practical, logical things. Obviously within this specific world, but I don't want them to feel like JPEGs that just are dragged." And: "we want the unique ships to have unique animations just like you have on the Jackal ... that's our secret sauce."

- **The rule for every ship's motion:** each moving part has a job in the world (thrust, braking, turning, sliding, docking, mining, scanning, fighting, venting heat, carrying cargo), and the motion shows that job. No sway or bob for its own sake. `docs/design/ship-life/motion-vocabulary.md` is the list of reasons; a new move needs a reason there first.
- **Unique ships get unique motion.** A hull the player can tell apart by name gets at least one move only it makes (like the Jackal's), drawn by hand in its manifest, not only the shared modes.
- **A ship is not finished until it moves.** A new hull counts as done only with its ship-life manifest (modes, vents, its own move) and evidence in a capture, the same as its art.
- **More early and mid-tier ships** are wanted (more variety and choice before the late game). Recorded for later in NEXT and ROADMAP step 3; no ticket yet, and new hull art needs an owner-approved art batch.

## 2026-12-10 — early and mid-tier roster paper (M7-ROSTER-01)

Lead's brief: a short roster paper before any ship ticket (NEXT, "Later (owner 2026-12-10)"). Paper only; nothing in content, art or code changed. Agent's choices, proposals until the owner answers the paper's questions (`docs/design/roster-early-mid-2026-12.md` §4):

- **No new scope:** the seven proposals are families the masterplan already plans (v1.1 §6): Pebble (proposed name Ox, since "Pebble" is already the pebble mite), Murmur, Bell, Claw, Bloom, Vow and Rookery. Makers picked where the masterplan leaves them open: Ox to Union Works, Claw to the Varkuun yards.
- **Chapters:** Murmur and Bell move from the masterplan's chapter 2 to chapter 3, sold at Freeport, the first neutral market (the Morrow and Quor first appear in the Drift).
- **Hand drawing, no PixelLab:** five of the seven reuse their candidate recipes from M0-06b; the Ox and Claw would be drawn by hand like every hull so far.
- **Picture:** `tools/art/roster-sketches.ts` draws the line-up (`docs/design/roster-early-mid/`) from the existing recipes and two flat sketches; a design tool, never run by npm scripts, touching no game file.

## 2026-12-10 — ship life v2 finished on the second eight, four medium hulls (M7-SHIP-LIFE-03)

Lead's brief: finish v2 on Burro, Gnat, Pipit, Jackal, Lantern, Mule, Wasp and Osprey (vents, the rest of their mode ideas, one signature move each with its reason) and write the Mole, Sifter, Shade and Tern with the v2 vocabulary; nothing in `src/domain`, no save change. The owner's test applies to every move: "dynamic, practical, logical things", not "JPEGs that just are dragged". Agent's choices, going ahead unless the owner overrules:

- **Two new cues, read only:** a target lock (the selected target is a hostile, `hostileById(state, state.target)`) and boarding (`state.boarding !== null`), both from state the flight scene already had. They are held information, shown under Reduce motion, and count as busy (no idle breath or parking while locked or boarding). Two optional per-part moves `lock` and `board` in the manifest format; no other format change.
- **Drone launch is not wired:** drones are deployed at claim sites, so the ship has no launch moment. The Osprey's pods keep dropping on a missile launch.
- **One signature move per hull** (reasons in `docs/design/ship-life/README.md` §4c): Burro forklift at the dock; Gnat plate hackle on a lock; Pipit centre mouth breathing for warp; Jackal claw lunge and jaw clamp while boarding; Lantern dish leading into a turn; Mule dock wave; Wasp flats in two heat detents; Osprey scan ripple; Mole alternating cutters mining; Sifter crane haul mining; Shade one-sided cruise tuck; Tern guns converging on a lock.
- **The Lantern's dish now swings into a turn,** not out of it (one sign in its manifest): a gimballed survey dish looks where the ship is going.
- **The Mule's dock wave runs fore to aft,** not aft first as the §4b idea said: the racks' existing lag order is fore to aft, and it reads as the clamps closing from the pad side. One lag per rack to reverse it.
- **The Gnat's hackle stays square** (forward and out, no tilt): a tilted plate opened a 2 px hole at 1x.
- **The Wasp's blades and outer blades move 2 px** (1 px more) on a burn, a stop and a turn, and its flats open 2 px at full heat; its moves were hard to see at 1x.
- **Parts that slide toward the hull move clean with a stretching joint** (the Shade nacelle with its strut, the Sifter clamp with its neck), so they do not read as the hull widening; the Shade's welded pylon has no turn move (it is rigid).
- **The Sifter's sieve shake was dropped:** the hopper carries the main gun mount, which stays on the still core.
- **A 1x tear check** in `tools/qa/ship-life-sheet.ts` counts pieces that come away and holes opened per moment; it is a report, not a gate (the Osprey's seams open by design). Remaining 1 px notches are listed in the evidence README for the owner, not fixed here.
## 2026-12-10 — ship life on the ten heavy hulls, one signature move each (M7-SHIP-LIFE-04)

Under the owner's rule above (every moving part has a job; unique ships get unique motion; heavy ships feel heavy). The parts, modes and signature moves are in `docs/design/ship-life/README.md` §4d. Agent's choices, going ahead unless the owner overrules:

- **Order:** the two hulls hostiles fly first (the Chimera as Kade's Breaker in chapter 3, the Bastion as the Helix arcshell frigate in Kepler), then by price (Dredger, Atlas, Specter, Hammerhead, Hearth, Nomad, Reliquary, Titan).
- **One signature move per hull, tied to its job:** Chimera harpoons run out and cock in turn (combat); Bastion shield wall locks bow to stern (combat); Dredger cutters roll like pistons (mining); Atlas arms ratchet the stacks out to the cranes (docked); Specter plates slide in to run silent (every mode but combat); Hammerhead head hammers (mining); Hearth coolant vessels breathe with the furnace (mining); Nomad masts open like a caliper (scanning); Reliquary slabs part and the monolith opens its seam (scanning); Titan hoppers kick aft down the line (mining).
- **Heavy feel:** slow springs (1.2 to 2.4 Hz on most; the Helix Bastion and Specter stay stiff, 6 to 7 Hz, as their maker clicks, but step part by part; the Vela Nomad 4 Hz), lags up to the 400 ms cap, and big parts answering one after another down the ship (tiers, stacks, hoppers) rather than together.
- **No tears:** a part that moves out from the hull draws itself along its move (`stretch`); a part that tucks in uses a hard edge so the tuck shows, and a short stretching rider covers the joint where it meets the core (a boom, a brace, a clamp jaw, a pod rail, a chute lip). The cargo pods on the Nomad do not knock on a hit (a side jolt would open their seam with the spine). The sheet tool now counts such cracks per moment and per tour frame.
- **Accepted small gaps:** the Chimera's long boom can open one pixel for a few frames between poses (12 tour frames), the Hammerhead head one diagonal row of 3 px only in the vectoring moment; the Reliquary's count (up to 8 px) is the gap between its separate floating slabs widening, which is the move.
- **Render and art data only:** nothing in `src/domain`, no save schema change, no shared runtime change. Cues hostiles do not get (gun recoil, missile launch, heat, cargo, the Arcshell refill) are left unwired and listed in NEXT.

## 2026-12-10 — ship life polish: hostile cues, leaning attachments, hole fill (M7-SHIP-LIFE-POLISH)

Agent's choices, going ahead unless the owner overrules:

- **Hostile cues come from what a hostile has, nothing invented:** recoil from the scene's own hostile bolt tick, launch from `MissileLaunched`, the Arcshell refill while the shield rises below full (held 400 ms so it does not flicker between recharge steps), a shell break when it falls to zero. Heat and cargo stay 0: hostiles carry neither, and faking them would move parts for no reason (the owner's rule above). Pausing freezes the refill hold and keeps a launch for later.
- **Attachments turn in half heading steps** (64 a turn), the tilt being the part's lean over its reach; a 1 px lean on a short nacelle reads as a small tilt, not a snap of a whole heading step. The signature piece follows its seat pixel like a gun, not its part's box.
- **Holes are filled in the compose, not in each manifest:** one general rule covers every hull, keeps the rest pose exact and needs no art change. Only gaps that open beside a leaning or sweeping part (1 to 2 px) and pinholes inside the hull are filled; plain slides keep their gap so a slide still reads as a part moving (the Osprey's seams, the Reliquary's slabs, the showcase ships' plates).
- **The tear check's recoil and missile windows are 700 ms,** not 300: parts lag up to 400 ms and the Chimera's reel answers late.


## 2026-12-10 — effort is stated in batches and real agent time, not hand-drawing hours (lead)

Owner, 2026-12-10: "Why did you quote so many hours of work?" The hour figures in the ship life plan (130 h), NEXT (67 h, 27 h), the roster paper (155 h) and the ship scale note (190 h) were estimates for a person doing the work by hand, copied forward from the first plans without checking them against how the work actually runs here. Measured: ship life batch 03, 12 hulls, about 40 minutes of agent time; batch 04, 10 hulls, about 48 minutes. From now on effort is given as the number of batches or tickets and the measured agent time where there is one, plus the owner review it needs. The old figures stay in their papers as written, read with this note.
## 2026-12-10 — ship life on the six capital hulls, one signature move each (M7-SHIP-LIFE-05)

Under the owner's rule (every moving part has a job; unique ships get unique motion; capitals are enormous, staged and slow). Parts, modes and signature moves are in `docs/design/ship-life/README.md` §4e. Agent's choices, going ahead unless the owner overrules:

- **Order:** the Leviathan first (the Red Wake's Crownbreaker, the only hostile capital), then by price: Forge Ark, Mothership, Worldbreaker (325 000), Dominion (360 000), Meridian One (story). The brief listed the Dominion before the Worldbreaker; price puts it after.
- **One signature move per hull, tied to its job:** Leviathan closes up behind its ram (combat); Forge Ark drills and rakes ore into the forge (mining); Mothership launch doors cycle fore to aft (combat); Worldbreaker captures, carries and hands over its meteoroid (mining, every flight, docking); Dominion runs its battle hulls out (combat); Meridian One winds its Arcshell with its ring (the ward cue).
- **Worldbreaker as a meteoroid carrier** (owner direction through the lead, 2026-12-10, replacing the first cut, where the rock was fed into the crusher): mandibles open and clamp; the rock has mass (forward on a brake, back on a burn, out of a turn, 0.4 s late); the rock is eased forward to the station at the dock. A one-shot capture and a release in open space need cues the scene does not have; they are listed in NEXT and no domain state was added.
- **Capital feel:** slow, fully damped springs (1 to 4 Hz), sticky pixels, mode shifts of 0.9 to 1.6 s, and big parts answering one after another (flats inside out, doors fore to aft, arms port then starboard, the ring slab by slab).
- **No tears, by the cut:** parts that slide against the core are cut along seams or the open edge (the Leviathan flats as whole columns, the Mothership doors sliding only inward over their deck), and short stretching riders cover joints (the Leviathan neck, the Forge Ark hinges, struts and fins, the Worldbreaker hinges and struts, the Dominion braces). Hard-edge reflexes that would open a joint were left out (no hit knock on the Dominion hulls or the Mothership doors, no turn on the Worldbreaker mandibles).
- **No flare on the Leviathan and Mothership nozzle banks:** their six mouths share outlines, so a flare notches them; they kick back on a boost instead.
- **The shared "reaches every mode" test** waits each hull's own mode shift plus its latest part's lag (with the old margin), instead of a flat 1.3 s that only fitted lighter makers. It checks the same poses; it is not looser for any hull already in it.
- **Render and art data only:** nothing in `src/domain`, no save schema change, no runtime change.

## 2026-12-10 — owner: yes to boulders, the Worldbreaker in chapter 7, and the resize pilot

Owner, 2026-12-10, "Yes all 3", to:
1. **The Worldbreaker grabs any whole rock up to a boulder,** not only meteoroids: small ones are quick and light, boulders pay most and slow the ship most (`docs/design/worldbreaker-rock-capture-2026-12.md`).
2. **The Worldbreaker becomes a fourth choice for chapter 7's capital project,** beside the Forge Ark, Leviathan and Mothership, so rock capture is played in the story, not only after it. Recorded for when chapter 7 is built (it is not built without the owner).
3. **The resize starts with a pilot of three:** Mole (51 to 62), Specter (72 to 104) and Leviathan (145 to 210), redrawn bigger with more detail at the sizes in `docs/design/ship-scale/README.md` (capitals 210 to 280), and shown in the game before the other 23.

Lead: the Worldbreaker's first version (3 tickets) goes ahead after these answers, starting with the game rules (ticket 1); its art ticket waits for the Worldbreaker's bigger redraw.

## 2026-12-10 — ship scale pilot: how the three hulls were grown (M7-SHIP-SCALE-PILOT)

Under the owner's yes to a pilot of three (Mole 62, Specter 104, Leviathan 210). Agent's choices, going ahead unless the owner overrules:

- **Redraw, not stretch:** each recipe redrawn at the new length in the same palette, ramps and maker grammar; the old silhouette and parts kept so the ship reads as itself, the extra pixels spent on structure (crowns, bands, studs, hatches, domes, grills).
- **The owner's gun marks are scaled, not edited:** `tools/art/hardpoint-plan.ts` scales each pilot hull's marks by new/old length (`RESIZED_MARKS`) before planning; the marks file stays as the owner made it. Every slot keeps its id, count and mount kind, so saves load unchanged (no save schema change).
- **Collision radius grows with the length:** Mole 21 → 26, Specter 24 → 35, Leviathan 54 → 78; the Crownbreaker (its own radius) 50 → 72 in the same proportion.
- **Docks grow to fit:** a dock must reach past the widest hull plus the station hull, so Dock Nine 166 → 172 and the Foundry Exchange and the Ninth sanctum 164 → 168.
- **Size ceiling 288 px** for recipes (was 192), for capitals up to 280; the hangar's class size bands in tests follow the owner's scale (M 48–88, H 72–152, C 112–288).
- **Ship life:** the same moves; two scale up a pixel where one pixel was lost on the bigger hull (Specter plates 2 px; Leviathan ram 3, inner flats 2, outer flats 3).
- **Big-ship view (camera, render only):** `BIG_SHIP_VIEW` in `src/render/flight-camera.ts`, on: flying a hull of 180 px or more, or with one locked within 600 px, the canvas widens in whole steps so the ship fills about 62% of the rest height (zoom floor 0.75), eased, instant under Reduce motion. The speed effects stay off. One switch (`enabled`) turns it off.
## 2026-12-10 — rock capture, the game rules (M7-WORLDBREAKER-02)

Ticket 1 of the Worldbreaker's first version (`docs/design/worldbreaker-rock-capture-2026-12.md`; owner yes to rocks up to a boulder). Agent's choices, going ahead unless the owner overrules (all numbers drafts for a balance run):

- **Who grips:** a `grip` setting on a hull in content; only the Worldbreaker has one (largest: a boulder). A tug or sifter can later get a smaller `largest` with no code change.
- **Grab:** a whole (never cut) rock up to the jaws' size, its surface within 30 units of the hull's edge, inside 40° either side of the nose, the ship at 15 units a second or slower, jaws empty. The rock leaves its field exactly as a mined-out rock does (remaining 0, back in orbit if it drifted), so it regrows on the same 15-minute rule and is never copied. A dormant Falserock is refused (code `alive`), a fair stand-in until the Lurker ticket decides what waking in the jaws does.
- **Weight by the rock's size now:** meteoroid speed and thrust 90%, turn rate 85%; rock 75% / 65%; boulder 55% / 45%. The turn rate drops more than the speed, so turns are wider, not only slower. A rock steps down a size as it is crushed or chipped (boulder to rock below 62.5% of its caught units, to meteoroid below 37.5%), and weighs as that size.
- **Heat:** the clamps draw 8 a second while a rock is held and count as the systems in use (the slower cooling); crushing adds the cutters' mining heat.
- **Tools busy, one at a time:** StartMining is refused while holding; the cutters only crush the held rock, at the tools' normal mining rate (unit for unit what mining the same rock gives).
- **Hits from ahead** (a hostile's shot, missile or ram from inside the 40° cone) land on the rock whole and spare the ship: one unit lost per 2 points of damage, at least one a hit. Once half the units it was caught with are knocked off, it splits and is lost. Hits from elsewhere reach the ship as before.
- **Let go (first version):** lost, in open space only. Towed home disabled: lost too. No ship change with a rock held.
- **Sell whole:** at a station that trades the ore, exactly the Sell quote for its units (brokerage included, the price dropping as the stock fills), with the market's quote version like any market command. It emits `Sold` (so missions and expeditions count it as ore sold) and `RockDelivered`.
- **Sealed cores:** rocks and boulders, about one in 50 (one in 15 rich ones) by a hash of the sector seed and rock id; goods from the system (`content/systems.json` `core`: 6 to 10 humstone in Anchor and Cinder, 10 to 16 in the Drift and Kepler, 2 to 4 comet specimens in Pale, 3 to 6 relic fragments in Nacre). A core goes with the grab only if a deep scan found it first; it is then taken for good (flag `core.<sector>.<rock>`), comes out into the hold when the rock is sold whole (refused if the hold has no room), and is lost if the rock is crushed, cracks or is let go. An unscanned core stays in the rock for the next time the field regrows.
- **State:** `systems.cradle` (the ship's systems, beside heat and missiles, so a hit can chip it where the hit is applied), save schema 35, migration v34 to v35 with empty jaws, fixture `save-v34-worldbreaker-ore-crown-beside-whole-boulder.json`.
- **No words:** refusals carry placeholder ids (`cradle.<code>`); the new events are silent in the sound routing. Both listed in NEXT for the words and art tickets.

## 2026-12-10 — owner: resize the other 23; the largest ships get more detailing

Owner, 2026-12-10, after the pilot (Play v63): "Yes keep going. The largest ships also need a bit more detailing so they're not too blocky and plain." Lead's plan: three batches side by side, each with the pilot's method (redraw, never stretch; same mount ids; ship life re-cut): mediums (9), heavies (9, plus a detail pass on the Specter), capitals (5, plus a detail pass on the Leviathan; the Worldbreaker's rock drawn as its own piece with moving jaws, which is rock-capture ticket 2). Heavies and capitals get a detailing pass: break up large flat areas with structure that has a job (panel seams, hatches, vents, windows, lights, pipes, armour layering, worn edges), within the pixel-art style gate, never noise. Sealed cores stay scan-first (lead's suggestion, owner did not object).

## 2026-12-10 — ship scale, the medium batch (M7-SHIP-SCALE-MEDIUM)

Under the owner's "Yes keep going" (2026-12-10). The pilot's method on the nine other mediums; agent's choices, going ahead unless the owner overrules:

- **Lengths** from `docs/design/ship-scale/README.md`: Lantern 65, Jackal 65, Wasp 67, Shade 70, Tern 71, Sifter 72, Osprey 72, Manta 74, Mule 84. Redrawn, never stretched; each keeps its outline, parts and colour plan.
- **Collision radius grows with the length** (about 23%), and so do the hostiles and scenario ships that fly these hulls: Red Wake skirmisher 22, runner 18, missile raider 22; Helix patrol corvette 24; the Tallyman and the Long Count 32.
- **Mount kinds are kept by shaping the art, not by changing the planner:** the Lantern's first redraw turned its side guns into turrets; a narrower body between the guns, a flared wing root and a higher feed-horn collar bring back port/starboard guns and the extra promoted to the main mount. The planner and the owner's marks are unchanged.
- **The Mule's canvas is 72x88** (a pixel of room each side) so the Union standard frame stays on the 4-px grid.
- **Cracks:** where HEAD already had joint cracks (the Jackal's jaws and claw, the Manta's barbels and wing sweep, the Osprey's Tessel seams, which open by design) the re-cut keeps the same kinds rather than adding stretch joints; the Lantern and Shade now have none.
## 2026-12-10 — the five capitals redrawn bigger, the Leviathan detailed, the Worldbreaker's jaws rigged (M7-SHIP-SCALE-CAPITAL)

Under the owner's yes to the resize and "a bit more detailing" on the largest ships. Agent's choices, going ahead unless the owner overrules:

- **Length is the drawn length:** the opaque bounds with the 1 px outline, nose up: Mothership 153 → 227, Meridian One 162 → 246, Forge Ark 165 → 252, Worldbreaker 173 → 269, Dominion 178 → 280 (the sizes in `docs/design/ship-scale/README.md`). Redrawn, never stretched; each keeps its silhouette and parts, and the new pixels go on structure with a job (plate seams, hatches, grilles, lit bays and ports, pipes, radiators, turret domes, worn edges). The Leviathan (210) gets the same pass by recolouring only: its alpha is unchanged, so its mounts, life parts and collision stay as the pilot left them.
- **Saves:** every slot keeps its id, count and mount kind (the owner's marks scaled through `RESIZED_MARKS`; the Meridian One's two owner seats moved onto the same flat faces of the new spire). No save schema change.
- **Collision: the Dominion grows, the mining capitals cannot.** Dominion 72 → 113 with its length. The four capitals with cutters (Mothership, Meridian One, Forge Ark, Worldbreaker) would have grown to 77, 73, 86 and 90, but every sector's mining range is 70 measured from the ship's centre to the rock's surface, and collision keeps the centre a collision radius from the rock, so past 70 they could never start mining. They all take 58 (the Worldbreaker's old circle, 12 units inside the range; was 52, 48, 56, 58). A test now holds every hull with cutters at least 12 under the smallest mining range. Measuring mining range from the hull's edge would let them grow, but it is a domain rule change for every ship: not done.
- **Damage scales past 30 burns:** stage 1 scorch was capped at 30 burns, so a 280 px hull showed half the share a smaller capital did; past about 13,500 px of hull the count now grows with the area (`tools/art/lib/engine-profile.ts`). Only the five capitals of 15,000 px or more change (the Leviathan, Mothership, Forge Ark, Worldbreaker and Dominion; the Meridian One's ring is under it).
- **Exhaust anchors on the bells' last row** (the pilot's convention), so each nozzle still moves under thrust; the trimmed Mothership had lost all its nozzle poses.
- **Docks and lanes follow the widest hull** (the content rules: a dock reaches past the widest hull plus the station hull, a band lane is at least twice the widest hull plus 40): every station dock grows 27 to 35 (Dock Nine 172 → 207, the Foundry Exchange and the Ninth 168 → 203, the Freeport 200 → 230 and still the widest, Crossing Customs 140 → 175, Helix Gate 192 → 219, Crown Watch 160 → 195, Procession Watch 185 → 215, Farwatch Lab 196 → 227); Pale's five narrower band lanes 220–260 → 270. Wrecks drawn from these hulls grow with them (Sovereign Margin 70 → 110, Bountiful Remainder 54 → 82, Quiet Arithmetic 50 → 74). Stations are otherwise unchanged.
- **Big-ship view:** zoom floor 0.75 → 0.65 so the 280 px Dominion keeps a margin (fills 67% of the view's height, was 78% under the HUD); hulls up to 257 px still get the 62% fill.
- **The Worldbreaker's rock is out of the hull picture** (rock-capture ticket 2): the hull is drawn with empty jaws; the held rock is the rock's own sprite at its true size (meteoroid 9, rock 16, boulder 27 radius) drawn under the hull on the grip line. The ship-life part `rock` and the hinges are gone; the jaws are the claws plus two lock pins.
- **A rig channel in ship life:** `setLifeRig` places a part by an exact pixel offset (up to 40 px, past the 1–3 px move clamp) on top of its moves; render only, driven by `src/render/cradle-rig.ts` from `selectCradle` and the cradle events. Jaws open to the read model's width (half each side), close to the rock's radius less a pixel of bite, and the pins slide 2 px in to lock; on braking the rock settles 2 px forward (1 for a meteoroid), in a turn it lags a pixel, at a dock the jaws open 2 px past the rock, the pins pull back and the rock is pushed 6 px out; on a let-go or a hand-over it drifts ahead and is gone. Reduce motion snaps the jaws and skips the settle and lag.
- **Collision with a rock held stays the domain's:** the hull's circle is unchanged; with a boulder the rock's front is 127 px ahead of the pivot against a 58 px circle. Reported for a domain ticket, not changed here.
## 2026-12-10 — the heavy hulls grown and detailed (M7-SHIP-SCALE-HEAVY)

Under the owner's "keep going" and "more detailing" (above). These are the agent's choices. They stand unless the owner overrules them:

- **Same method as the pilot:** the nine heavies are redrawn at the planned lengths (Dredger 115, Bastion 118, Reliquary 121, Hearth 123, Chimera 126, Hammerhead 130, Nomad 133, Atlas 134, Titan 146), each keeping its silhouette and parts. Gun marks are scaled by `RESIZED_MARKS`. Every slot keeps its id, count and mount kind, so there is no save schema change.
- **What "detailing" means here:** each detail does a job on the ship: panel and lap seams, plate layers, hatches, vents and louvres, lit ports, pipes and conduits, worn edges, sensor bumps, docking points and the maker's motifs. Checker and dither fills are replaced by readable structure: fuel canisters, lumped ore, louvres, and 2:1 corrugation. No speckle or noise. The Specter gets the same pass at its pilot length (104).
- **Drawing choices so the plain rules keep each spot as it was:** the Hammerhead's head caps and wings sit slightly in from the edge, so their side-gun spots stay side guns and do not become turrets. Its owner rack seats move to the new end walls (seam rows 46..50). The Reliquary's fore crown and aft monolith are narrowed, so its two extras land as port and starboard guns. They were converted turrets before; their kinds are the same. The Chimera's trophy hide is two pixels wider, so the spine of this asymmetric hull stays where the owner's main-gun mark promotes. The Titan's centre cutter head sits a row lower, so the mining spot order is kept.
- **Signature pieces moved off the gun seats:** the Titan's ward shard sits higher on the drum, the Nomad's prism seam now runs aft of its main gun (25 px long, was 36 when first drawn), and the Chimera's crystal sits two rows higher on its boom, so it sways with the boom.
- **Collision grows with the length:** Dredger 47, Bastion 45, Reliquary 39, Hearth 45, Chimera 48, Hammerhead 53, Nomad 42, Atlas 47, Titan 58. Hostiles and contacts drawn from these hulls follow in the same proportion: the Breaker 30 → 42, the arcshell frigate 32 → 45, Captain Kade's contact 34 → 48. Docks are unchanged, because the widest hull is still the Leviathan (78).
## 2026-12-10 — rock capture's controls, words, sounds and tester field (M7-WORLDBREAKER-03)

Ticket 3 of the first version of rock capture (paper `docs/design/worldbreaker-rock-capture-2026-12.md`). These are the agent's choices. They stand unless the owner overrules them:

- **GRAB / LET GO is its own button** (`#btn-grip`), beside the context button, only on a hull with jaws and only with a rock selected or held. It shows a small word under its icon because no other ship has it. GRAB acts on the press; greyed GRAB (`aria-disabled`, not `disabled`) can still be pressed, and the toast says why. LET GO acts only after 0.8 s held (`LET_GO_HOLD_MS`, a presentation guard, not a game rule), with a red ring filling; lifted early it says to hold it. A press counts for the button it began on, so the GRAB that closes the jaws never runs on into a LET GO.
- **G on a keyboard, fixed and reserved** like V (`GRIP_KEY` in `RESERVED_CODES`). A stored fire binding on G, if any player made one, loses that slot on load and the action keeps its other slot, as `parseBindings` already does for any reserved code. Presses of G and of the button are latched for one frame, because a quick tap can go down and up between two frames.
- **CRUSH is the mining button while a rock is held:** on a rock target it replaces MINE (the cutters are on the rock in the jaws), with nothing selected it is the context button, and with anything else selected it takes a free extra slot so the cutters can always be stopped. While crushing it reads STOP.
- **Card line units:** shown when the card may show the yield (as the card's own rule), and also when the rock is in the jaws' reach. A capital's centre sits far behind its jaws, past the 70 mining range, so the card's own rule alone would hide the units of a rock the jaws can take now. The card line says "22 copper", not "22 copper ore", to fit a phone.
- **The Market row** sits at the top of the hold list: what is in the jaws, then SELL WHOLE with the price, carrying the market's quote version (a stale quote is refused by the command). The line repeats the price only to show a brokerage fee.
- **Toasts:** the first chip off a held rock is told and later chips are not (the sound plays every 250 ms at most). A crush stopped by hand or by docking is quiet (the button says it). In the real game they go through the news (`src/application/event-news.ts`); the tester shows them directly, since its events skip the news. The Market's own "Sold" toast is skipped when the same batch has `RockDelivered`.
- **Sounds:** seven synthesized prototype cues named `mining.*` (the audio test asks for a known prefix): jaws clamp, rock crush, jaws release, rock hand-over, rock sale (coins layered late on the hand-over), rock chip, rock crack. They play through the mixer's buses like every cue. A crush stopping and a rock ground away are silent.
- **PIP's lesson is drafted, not wired** (`CRADLE_LESSON`): every PIP card needs a rendered voice clip, no renderer was available here, the coach does not show in the tester, and the campaign does not hand out the Worldbreaker yet. Wire it with the hand-over.
- **The tester's rock field** (`rockField` on the setup, off by default): seven whole rocks of the arena sector moved ahead of the nose (three meteoroids, the first in reach at the start; three rocks either side of a clear lane; a boulder at its end, all on a phone's screen); cover rocks within 80 of them left out; empty mining slots get Mk I mining lasers while power lasts; the enemies may go to none only with it on. The round takes `GrabRock`, `ReleaseRock` and `CrushRock` beside the fight's commands (`TESTER_COMMANDS`); everything else stays refused, `SellRock` included. The hold keeps what is crushed into it so the ore shows; credits stay pinned. The arena has no station, so selling whole is tried in the real game (the evidence uses a built save).
- **A touch tap no longer clicks through into the screen it opens** (`src/ui/press.ts`): a touch on a HUD press button cancels the browser's click after it. Found on a phone: DOCK opened the station, and that click landed on Undock, right under the finger, so the ship undocked at once. This was older than this ticket, and only hidden when the station screen opens with a delay.
- **Not done:** chips and cracks drawn on the held rock (optional in the ticket), collision grown forward with a rock held, mooring, whole-rock contracts, chapter 7, the campaign hand-over.

## 2026-12-10 — the Worldbreaker's old design back, with a stasis field (M7-WORLDBREAKER-LOOK)

Owner, 2026-12-10: "The World Breaker actually had better grips with the other one, like the large mandibles that were really just like status fields holders. Like those were great. The design for that was great too. The new change looks too, I don't know, edgy maybe." These are the agent's choices. They stand unless the owner overrules them:

- **A faithful scale-up, not a third design:** `hull.union.worldbreaker` is the 89c8b7c design redrawn at drawn length 269 (176x276 canvas on the Union grid): the same arched mandibles over the shoulders and crusher, the bridge, the conveyor spine with its four hold pods, and the stern bar with its bells. The calm Union style and modest detail are kept; the first resize's (59982c0) crescent claws and heavy detailing are dropped.
- **The arms are open arcs that hold by field:** slim, segmented (four collars a side), with a carriage on the shoulder rail. They have three emitter nodes on each inner face: the tip lens, the grip-line lock pin and a lower node. No rock is baked into the hull; the held rock stays its own sprite.
- **The rig holds, it does not bite:** the arms spread to take a rock (`openJaw`: an eighth of the read model's jaw width, 3 to 7 px). Holding, they come in at most 12 px, stopping where the pin face still leaves at least 4 px of field outside the rock's rim (`holdJaw`). The pins run in 2 px, and the field builds in three steps. The grip point moved from 100 to 81 px ahead of the pivot, the middle of the ring. The domain's grip reach (30) and the hull's collision (58) are unchanged: a rock is taken at the ring's mouth and drawn in.
- **The stasis field is render only** (`src/render/stasis-field.ts`). It draws beams from the six emitters and an elliptical shell 2 px outside the rock, with the far half broken and dark and the near half whole when full (per `art/style/depth-and-shapes.md`). It uses four magitech violets and a pale cyan glint, in whole pixels. Under Reduce motion it is one still frame. At the hand-over it fades as the pins draw back.
- **Gun spots follow the pixels:** the marks scaled as before (`RESIZED_MARKS`). Main-1 now sits on the spine (0,10), not the crusher, which is where the plain rule puts it on these pixels. Every id, count and kind is unchanged.
- **Side fix:** the flight scene forgot its held-rock and drift-rock sprites after a sector restart, which left destroyed objects behind. They are now reset with the other sector objects.

## 2026-12-10 — stations as ports: Dock Nine and docking as a sequence (M7-STATION-PILOT)

Owner, 2026-12-10: "We do need to make stations much larger and nuanced and detailed like I had asked you to do a while ago. Complete with docking sequences, etc." Owner, 2026-12-04: "a prompt to dock → autopilot docks, or you dock by hand → the ship prepares and enters a specific entrance or docking connection. 3–5 seconds at most, skippable." System: `docs/design/stations/README.md`. These are the agent's choices. They stand unless the owner overrules them:

- **A sequence is never saved, so there is no schema bump.** `GameState.docking` exists only while a sequence runs. `encodeSave` settles it first (the ship at its end, docked or free) and leaves the field out; decoding adds `docking: null`. Saves stay at schema 35, and a save made mid-sequence loads as if the pilot had pressed SKIP.
- **SKIP ends exactly where waiting ends:** the same ship, dock state and events, as a test checks. Undocking can be skipped the same way.
- **The autopilot has the helm:** the stick is ignored and every command but an allowlist (`ALLOWED_WHILE_DOCKING`: SKIP, selecting, firing and fire modes, choices, comms, pinning, the tutorial and the pilot's name) is refused with a line that says to tap SKIP. The hull's top speed does not cap the autopilot's own path.
- **A hand dock needs the ship moving inward** through the mouth (slow, 3 to 45, nose within 30° of the berth's heading). Without the inward rule, a heavy just undocked from the Long Arm was caught again at once.
- **Berths are content, per class:** hangars take S and M, a bay (the arm) takes H, an external clamp (the pier) takes C. The loader refuses a port that leaves out a class. The nearest free berth for the class is taken. Stations without berths dock at their apron through the same sequence.
- **Dock Nine moved to (0, −300) without losing its field.** `fieldLayout` keeps the old station footprint as a fixed number, so the field generates exactly as before. Only the rocks under the new hull are lifted out after generation (4 of 437; every other id unchanged, tested). On load, an old save drops untouched lifted rocks and keeps worked ones, moved to the end of the list.
- **Crown Watch keeps the old sprite**, frozen: the old recipe `station.union.dock-nine` is untouched, and the port is a new id `station.union.dock-nine-port`.
- **The apron is beyond `hullReach`** (every hull circle), not the main circle, so a capital's apron is not inside the arm or the pier.
- **The Freeport's "widest dock ring" check** compares only stations without berths, since a port's reach is set by its hull.
- **The berth name goes on the target card's own line** ("Cleared for Bay Two") as well as the DOCK button's reason. The owner's earlier rule keeps hints out of the area under the buttons.
- **The moored dredger makes way:** a moored NPC at the player's berth is hidden while the player uses it. Lane ships of the bay the player is using fade in only well clear of its mouth.
- **The hangar roof is over every ship in the bay, the player's included**, so a ship flies in under it, and it is raised back over the hull whenever the scene raises the hull.
- **Depth without scaling:** far lane traffic is shown with whole tint steps, parallax toward the view's centre and a twin drawn under the stations past half depth. No sprite is scaled, so the pixels stay crisp.
- **A target bigger than much of the screen** lets the target card sit over its art (still clear of the HUD boxes), instead of being pushed onto the mission pill.
- **Recipe size:** stations may be up to 544 px; every other kind keeps the 288 limit.
- **The port's humstone is drawn by its generator** (cells in the hub), as the Ninth's is, so it carries no Magitech R5 layer. The R5 test exempts it and checks its violet separately.

## 2026-12-10 — station batch 1: Crown Watch and Crossing Customs as ports (M7-STATION-01)

Follows the station looks paper (`docs/design/stations/station-looks-2026-12.md` §4.5, §4.7) on the Dock Nine system (`docs/design/stations/README.md`). These are the agent's choices. They stand unless the owner overrules them:

- **A new berth kind, `lane`, with an `exit` point.** Crossing Customs is flown through: S, M and H stop at the inspection berth in the lane and leave forward through the exit (no turn), so the lane is one-way, west to east. Only a lane may have an exit; the loader checks it is past the berth, in reach and clear of the hull. No state field changes (a sequence is still never saved), so the save schema stays 35.
- **Capitals are scanned outside the lane** at the Inspection Boom (an external clamp south of the south wall), as the paper says; nothing that big goes in.
- **Crown Watch's berths:** Bay One and Bay Two (S, M, hangar), the Shelf Berth (H, at the cradle past the shelves) and the Far Clamp (C, under the tank farm's gantry). A Worldbreaker with a rock in its jaws now docks at the Far Clamp instead of the apron; the rock stays held and selling it whole still works (tests).
- **Neither station moved, and no rock was lifted.** Each keeps its old footprint as `fieldLayout`; the dock reaches (336 and 452) were chosen so that no rock lies within reach plus its radius. Services, markets and hangars are unchanged (Crossing Customs still sells no hulls).
- **Marks are read from the state, never written:** Crown Watch's shelves fill and its hoist works once `mission.ch4.supply-line` is done; its filing beacon keeps the filing rhythm until `mission.ch4.ore-crown-dispute` is done, then blinks plainly ("my beacon is just a beacon again"). Banda's window lights while the player docks or is docked there.
- **Shared code extended, not forked:** the port painter moved from `tools/art/dock-nine-port.ts` into `tools/art/lib/port-paint.ts` (Dock Nine's recipes regenerate byte-identical); later ports keep their geometry and kit in `src/render/ports/<station>.ts`; the new parts (shows, slits, scan bar, curtain, boom, hoses, lamp marks and patterns, cranes by mark, a kit's own work craft and moored hull) are optional fields on `StationKit`, so Dock Nine's kit is unchanged.
- **Crown Watch uses Union hardware as drawn:** Dock Nine's roller door, clamp head, trolley and crate, not copies.
- **Docking hails are drafts only.** Banda's and Varga's hails (`narrative/passes/2026-12-10-station-batch-1-words.md`) are not wired: spoken lines are voiced, voice renders were out of this ticket, and the owner signs text off first. The berth names and the painted words are in the game (candidate).
- **The lane's mouths are open:** no frame or gate crosses the lane in the art, so it never reads as a closed box; the ward curtain is the only thing across it, and only in code.

## 2026-12-10 — the Foundry Exchange as a port (M7-STATION-02)

The second port on the Dock Nine system, from the paper (`docs/design/stations/station-looks-2026-12.md` §4.2). These are the agent's choices. They stand unless the owner overrules them:

- **A rock berth (`takesRock` on a berth, content only, default false).** The Hopper is a C berth that only a ship holding a rock is given: `assignBerth` offers rock berths, and only them, to a ship whose cradle holds a rock; every other ship never gets one, and a hand capture skips them with empty arms. The class check in `berthProblems` ignores rock berths, so a port still needs an ordinary berth for every class (the Third Arm for C). No state field, so no save schema change.
- **The berth a docked ship leaves from is the one it sits at.** `berthFor` returns the berth under a docked ship before asking for the nearest. Without this, a Worldbreaker that sold its rock at the Hopper would undock from the Third Arm.
- **A berth may carry a hail** (`hail: {text, short}`, text at most 120 characters, short at most 34, the toast's limit). It shows once per visit to the sector when docking starts there (`event-news.ts`). The translator speaks it, since the crews are Klykk. Words are a draft pass, `narrative/passes/2026-12-10-foundry-port-words.md`.
- **Up to 16 berths a station** (was 12): the Foundry has 14 (nine pods, three cradles, the Third Arm, the Hopper).
- **The Hopper is render only.** Selling the rock is the existing `SellRock` command; on `RockDelivered` the scene hands the held-rock picture to the Hopper's claw, which draws it into the crusher (the tally ticks, the belt runs, the crucible pours). Nothing in the domain knows about the claw.
- **Lanes round a port that faces three ways:** a lane leg that would cross the hull goes round on a ring outside `hullReach` (`portPath` in `station-traffic.ts`). Every other sector's traffic plan is unchanged (compared before and after).
- **Work craft from the kit:** the Foundry's kit lists its three drone runs and the Klykk Atlas moored at Cradle One (`work`, `moored`, the fields station batch 1 added); Dock Nine's set is unchanged. (Built first as a `PORT_WORK` table in `station-traffic.ts`; folded into the kit when the batches were merged.)
- **The station kit grew optional parts** (claws, tugs, the furnace pour, the tally board, the conveyor, counted lamps, brass rams) in `src/render/station-life.ts`, each a pure cue function with a test; Dock Nine's kit does not use them and draws as before. Under Reduce motion they are all still.
- **Tugs push S, M and H ships, not capitals** (paper: "capitals get no tugs"). The Third Arm's claw takes a capital by the nose instead.
- **Moved without loss:** the Foundry stays at its place; `fieldLayout` keeps its old field, and one rock under the new hull (`asteroid.209`) is lifted. Tikk-of-Two's place, the missions and the chapter 2 to 6 scenes are unchanged (tested).
- **The painter is shared:** both batches wrote one, and the merge kept batch 1's functions in `tools/art/lib/port-paint.ts` with a `Painter` object over them for the Foundry's generator and a `species` field on the recipe it writes. Dock Nine, Crown Watch, Crossing Customs and the Foundry all regenerate byte for byte as before.
- **A hand dock needs the ship to come into a mouth's zone, not start in it.** A ship ends its undock inside the zone of the mouth it left; at the Foundry, turning round to fly east past the pods pulled it straight back into Pod 2-9 (the chapter 2 run to Tikk-of-Two found it). `handCapture` now takes where the ship was a tick ago and skips a berth whose zone it was already in. A pilot hovering in a mouth backs out and comes in again.
- **Chapter 2's test flight to Tikk goes round the pods** (one waypoint south-west of the station). The straight line from Pod 2-9 runs through the hull, where the test's straight-line helper sticks; every assertion is unchanged.

## 2026-12-10 — Helix Gate as a port (M7-STATION-04, station batch 4)

The fifth port on the Dock Nine system, from the paper (`docs/design/stations/station-looks-2026-12.md` §4.6). These are the agent's choices. They stand unless the owner overrules them:

- **The station recipe ceiling is 640, for stations only** (was 544; every other kind stays at 288). Helix Gate is 602x610, about the paper's 608; the Freeport (batch 3) is planned at 640. The other option, keeping the body under 544, would have cut the paper's capital slips short of a Dominion's length.
- **A skyline packer for the atlas when shelves do not fit** (`packAtlas`, `tools/art/lib/atlas.ts`). The 602x610 body would not fit the 2048 page by shelves. The page stays 2048 (the masterplan's start size); an atlas that fits by shelves keeps the layout it had, so only the main atlas moved (now 80% full). Deterministic, offline; tested in `tests/unit/art-pipeline.test.ts`.
- **Helix Gate stays at (300, 0) and lifts three rocks, not two.** The paper lists `asteroid.154` (under the hull) and `asteroid.066` (south apron) and notes `asteroid.160` 66 off. A dock reach that lifts only the first two would be at most about 370; this port needs 530, so a Dominion (radius 113) has room past the gantry ends (the stations test holds `dockRadius - hullReach >= 113`). Moving the station was searched and did not fit (at best about 466). So `asteroid.160` is lifted too; every other rock keeps its id and place. Rook stays at (-520, 380), more than 600 from the nearest hull circle.
- **Layout:** six slots on the south pier (S, M), nose to the pier, out backwards and round; four bays on the north pier (H), nosed up to the pier and clamped, out backwards; two slips at the north tip (C), crabbed in from the north and out the same way. Exactly symmetric east to west (tested pixel for pixel in the body's mask and berth for berth in content). The bays' mouths lie 240 out, so a heavy's line-up comes in clear of the gantry ends.
- **Moored ships are checked by their picture at the berth.** A capital's collision circle (113) is wider than its beam (96), so a Dominion lying alongside the gantry would "touch" by its circle while its drawn hull clears the rail by a few pixels. The Helix Gate test checks the line-up by half the ship's circle (as for every port) and the enter, lock and undock by the drawn hull's rectangle at its heading.
- **Welding arcs are a lamp option** (`weld` on a lamp, `src/render/station-life.ts`, additive). The paper's "welding sparks on the hull being built" (Slip A, where the Leviathan for sale lies) are dark while the player uses that berth and dark under Reduce motion (the paper: "no sparks"). Other kits are unchanged.
- **Bay and slip clamps reuse Crossing Customs' clamp head** (Helix hardware); only the slot door and the boarding collar are new part sprites.
- **The board's hails are drafts, not wired** (`narrative/passes/2026-12-10-station-batch-4-words.md`): no berth carries a `hail` yet. Berth names are the painted codes (Slot S1 to S6, Bay N1 to N4, Slip A and B).
- **No save change:** schema 35, no state field.

## 2026-12-10 — station batch 3: the Freeport and the Ninth as ports (M7-STATION-03)

The third batch on the Dock Nine system, from the paper (`docs/design/stations/station-looks-2026-12.md` §4.3, §4.4). These are the agent's choices. They stand unless the owner overrules them:

- **The Freeport's body stays within the 544 px recipe ceiling** (522x539); the Yoke at the bow and the bollards at the stern are separate sprites that are always shown, so the whole port reaches about 640 px as the paper wants. `tools/art/lib/sprite-recipe.ts` is unchanged by this batch (batch 4 raised the station ceiling to 640 in parallel; the Freeport keeps its split, which also keeps the Yoke and the bollards as their own layers).
- **Twelve spars, not fourteen.** Twelve spars, two holds and two capital berths make sixteen, the content limit. Spar 4's bracket carries the jib crane, so the numbers run 1 to 13 without 4, as painted.
- **Each ring section borrows a maker's look** (Helix, Vela, ochre, rust, steel, coral, Klykk and plain Freeport plate) and the free spars point every way. The scaffold gap is where the crane swings a new section in and a welder throws sparks.
- **The harbour office lights the spar it will give you** (`offered`, the berth `berthFor` gives, while the ship is inside the dock reach); spar lamps are dark otherwise unless a ship sits there. Render only; the domain is unchanged.
- **The sigil shop and the broker stay where the game expects them:** the Freeport's contacts are not moved, and only one rock under the new hull (`asteroid.139`) is lifted (dock reach 536: 540 would lift `asteroid.198` too). Spar 8 was set to bearing 18 so its mouth clears Vess.
- **The Ninth became a port, and moved to (-700, -2000)** (was nearer the centre) so its gate, beams and outer face have room. Station positions and contacts are content, a docked ship is re-placed from its berth on undock, and the rock layout ignores sanctums, so no saved world position changes; save schema stays 35.
- **The Ninth's tower is grown to 1.5 times, not to the paper's 150 px rock,** because the rotating tower would sweep through the inner landing. Its sweep (116) stays inside the bubble (176); the landing sits at (0, 162) under the gate at (0, 212).
- **The inner landing's berth lies inside the solid bubble.** Only the line-up is checked against the hull, so the ship passes the ward gate in the enter phase. The gate's ward is a hex aperture that opens just wider than the ship (its width plus 6, up to the gate) and closes behind it.
- **Mouths moved for rocks:** Outer Face West's mouth is south of its berth (avoids `asteroid.279`) and the Stern Bollards' mouth is west (avoids `asteroid.198`). Rock ids are unchanged.
- **The sanctum stays a sanctum:** sigils, PIP's lines, the Codex and the orbiting stones are the same code (`SanctumGeom` sizes them; the old sanctums draw as before). The collar lamps are left off at the Ninth, since the gate has its own.
- **One new hail, a draft, not wired:** the Freeport's harbour-office line is in `narrative/passes/2026-12-10-station-batch-3-words.md` for the owner. Held-Chord's shipped hail is the only line the Ninth speaks, word for word. Painted words (spar numbers, PORT/STBD, FREEPORT, APERTURE, NINTH) are candidate.

## 2026-12-11 — Banda's and Varga's docking hails go in as written (candidate)

Asked with the suggested answer "yes, once a visit as docking starts"; the owner replied "keep going, finish it", so the lead went with the suggested answer (owner can overrule). Wired as text on the Crown Watch and Crossing Customs berths, short forms added (`narrative/passes/2026-12-10-station-batch-1-words.md`), no voice until the words are signed off.
## 2026-12-10 — station batch 5: Procession Watch and Farwatch Lab as ports, a second atlas page (M7-STATION-05)

The last batch of the paper (`docs/design/stations/station-looks-2026-12.md` §4.8, §4.9) on the Dock Nine system. These are the agent's choices. They stand unless the owner overrules them:

- **A second atlas page, opted into per recipe.** The main atlas was full (2025 of 2048 rows). A recipe may now say `atlasPage` (0 to 3); both new ports' six sprites say 1. Page 0 is every other sprite, packed exactly as before, so `sprites.png`, its light data and every frame are unchanged (hash `atlas.sprites` did not move). Page n is `sprites-n.png` with `sprites-n.json`, `sprites-light-n.png` and its normal-map variant, and its own hashes (`atlas.sprites-n`, `atlas.light-n`). The registry lists the pages (`atlas.pages`) and each sprite on one (`atlasPage`). The other option, a bigger page (4096), would have moved every existing frame and doubled the GPU texture on phones. Grouping, packing and file names are in `tools/art/lib/atlas.ts` (`groupAtlasPages`, `packAtlasPages`, `atlasPageFile`); a page that overflows names itself and the fix.
- **The game joins the pages into one 'sprites' texture** (`src/render/atlas-pages.ts`): each page loads as its own Phaser atlas, then its image becomes another source of 'sprites' and its frames are added on that source. Every `add.image(x, y, 'sprites', id)` works unchanged; lighting maps each page to its own light image. The DOM icons (`src/ui/icons.ts`) and the front end's canvas (`src/render/cinematic.ts`) draw each sprite from its page. The browser capture checks that every registry sprite has a frame (`beltbornSprites`, e2e only).
- **Procession Watch is 406x539, not 480 square.** The paper's 480 is the long size; the singing mast north and the procession pier south make the port long and narrow, with four sacs at the corners. The lower sacs are smaller (40 against 48) and sit at (±162, 160): at 48 the autopilot's round-the-hull path clipped them (the ring path cuts corners between its points), so the procession pier is now the hull's reach (285). Dock reach 536.
- **Procession Watch's berths:** six short piers, three a side (S, M), numbered clockwise from the north-east as painted; First in Line and Second in Line down the procession pier (H), one behind the other, either side of it; the Long Line (C) north-east, nose down to the north-east sac on a tether from its crown. Content lists the west piers first so traffic lanes leave on the Kepler lane's side.
- **Farwatch Lab is 375x483** (the paper's 400). Its standoff is **south of the arm, broadside** (nose west), not west of the station: a capital on the west side lay across the traffic lanes, and broadside south keeps its engines pointed east, away from the hydrophones, as the paper wants. Cradles 1 and 2 are west of the arm and 3 and 4 east, so lanes leave from the gate's side. Dock reach 578.
- **Soft clamps.** Farwatch's cradles close green padded arms (`ram: 'soft'`, a new clamp metal, additive), not steel; the paper: "no clamps, no hazard paint".
- **Moored ships:** a Glubbi hearth lies at Second in Line (the procession's heavy), a Vela Nomad in the Padded Bay. Each is hidden while the player uses that berth, as at the other ports.
- **New optional kit parts, all still under Reduce motion:** breathing sacs (`breaths`), ribbon vanes and garden fronds (`ribbons`), the mast's feather fan that opens while the mast's cyan lamp sings and folds between songs (`fans`), Nimbri walking the hall's window ring (`walkers`), dishes with their own aims (the telescopes track the comet or the living light) and hydrophones that turn to the player's ship within 700 (`listen`). Every lamp and chase lamp sits on drawn structure (tested).
- **A per-berth docking view aim** (`dockCamera` on a kit, `dockCameraOffset`). The Ninth's Inner Landing aims 120 up, so the tower stays in view while you land (the batch 3 view framed the gate and lost the tower).
- **Both stations stay where they were** ((-600, 300) and (-500, -200)) and **no rock is lifted**: the paper found nothing within 1,100 of either, and the rock check confirms every id and place unchanged. Auntie Ool and Rill stay 379 and 404 from the Watch's hull, Quill 641 from the Lab's. Save schema 35, no state field.
- **Shared tests widened, not weakened:** `tests/integration/docking.test.ts` now accepts a hangar berth held by clamps at a port with no doors (open piers and cradles) and a clamp berth held by its tether (the Long Line, the Standoff). `tests/integration/chapter5.test.ts`'s test pilot now turns round a station whose hull lies across its straight course (the procession pier reaches into the straight line from the Drift lane to the Tail gate); a player flies round it.
- **Words:** berth names in content (candidate); Rill's sung hails and Quill's hails are drafts, not wired (`narrative/passes/2026-12-10-station-batch-5-words.md`).

## 2026-12-11 — Ships turn about their centre of mass, not the stern

Owner: "I think ship turning actually shouldn't be from the back, because then it's really wonky and wobbly. It really should be the center of mass, near the center of the ship. Let's leave it at that." This replaces 2026-12-09's stern pivot (40% of the length behind the middle). `tools/art/hull-turning.ts` now measures each hull body's centre of mass from its opaque pixels (each pixel weighs the same; composites do not move it) and writes it to `content/hull-turning.json` as `pivotAftPx` (0 when the centre of mass is at or ahead of the ship's centre). Every hull now turns within a seventh of its length of its centre (Kestrel 2 px of 48, Dominion 18 of 280; tested). The turn ramp (how fast the spin builds and eases) is unchanged. No save change: the pivot is content, not state.

## 2026-12-11 — Three boss tests after centre-of-mass turning: the pilots, not the fights

After the centre-of-mass pivot (entry above) three tests failed. Each was compared at 0ae1a74~1 (stern pivots) and 0ae1a74 (centre pivots) with the same pilot. No enemy, weapon, hull or test bound was changed.

- **Chapter 3 retry and the Comet Maw (5-8 minutes):** the telegraph-reading pilots (`fightBoss` in `tests/integration/encounter-helpers.ts`, `bossFight` in `tools/balance/ttk.ts`) broke straight away from a heavy charge and, once just out of reach, turned straight back in while the shot was still coming. With the stern pivot each 180° turn moved the ship 2x the pivot (52 px on a Jackal) for nothing, so the dance stayed put. With centre turning each turn costs time, the ship overshot, and the fight walked off its post: past the leash the boss broke off, the pilot chased it to the sector edge, and the fight restarted at its checkpoint (Maw: 3 withdrawals, 6.0 to 11.6 min; Breaker retry: 6 withdrawals, never won in 10 min). Both pilots now do what their comment always said: break out of reach and **hold there, nose back on it, until the shot is spent** (`aim`). Maw ch5 fit 5.9 min (stern pivot, same pilot: 5.9); Breaker retry wins in 4.5 min (stern pivot, same pilot: 3.9).
- **Crownbreaker sidestep:** the scripted dodge (stick south 90 ticks) starts with the Jackal running at the flagship at full speed 200 px out. With the stern pivot the first 90° of turn moved it 26 px back and 26 px aside for free. With centre turning no straight sidestep clears the ram from there (every heading tried: best 88 px of the 103 the ram reaches). The dodge now holds the brake for the first 20 ticks while the nose swings south, then sidesteps: clears by 121 px (stern pivot 149); it works with the brake held for anything from 10 to 35 ticks. In the full fight (`fightFlagship`, chapter 4 fit) ram hits are the same, 2 and 2 (6.0 and 6.1 min).
- **Found, not changed (for the owner):** in `tools/balance/ttk.ts` the Crownbreaker is now "not beaten" for the two-gun Jackal AC+PL (6.8 min with the stern pivot) and AC+PL+spot ION (7.1 min): its ram-dodging pilot, nose on the target when the charge starts, takes 73 ram hits instead of 14. The tests' flagship pilot is unaffected and no test covers that table row. Whether that is the pilot or a harder ram for players is open; no balance change made.

## 2026-12-11 — The Murmur, a flown Morrow scout (M7-ROSTER-02, candidate)

Owner, 2026-12-11 (final): build the Murmur, Bell and Vow first; the Murmur is sold at the Freeport hangar only (chapter 3), not at Dock Nine; it needs no rule of its own (small target through the accuracy rule, 3 utility slots, side thrusters); hand drawn, no PixelLab; names, stats and prices in the roster paper are drafts to start from. Choices taken in the build, each reversible, the owner can overrule:

- **Stats as the paper drafted them:** small, 10,500 Cr, hull 100, Arcshell 90, power 48, speed 170, hold 30, side thrusters (kick 110, 2.5 s, the Needle's), role `common`, collision radius 12 (recipe and content alike). Balance in STATUS 2026-12-11.
- **Build plan** in `content/shipyard.json` like the other light hulls: the hull's own price plus 2 circuits and 2 glass, behind the shipyard licence.
- **Gun marks for new hulls** live in `docs/design/hardpoints/new-hulls/<hull>.json`, read after the owner's 2026-12-05 file by `readMarks()` (the owner's file stays as sent). The Murmur's one mark is the paper's "one fixed at the nose"; the main gun comes from `tools/art/main-mounts.ts` as on every hull. Candidate: the owner can re-mark it on the Hardpoint Grid page.
- **No R2b signature piece on the Murmur.** The alien-magic paper (agreed): "alien-built hulls you fly keep the violet Arcshell stone and swap their human-style pieces for their yard's own magic". Morrow magic is a rule ("between looks"), not a painted piece, so the Murmur carries the R2 ward stone only. `tests/unit/magitech-r2b.test.ts` names it in a set `OWN_YARD_MAGIC` and checks it has no piece and keeps its magic layer, the same checks as the removed pieces. The Bell and Vow branches may add their hulls to that set or give them a piece.
- **A new optional ship-life move, `flinch`** (render only): a near miss plays it on the parts on the side the shot passed, held 180 ms, eased off over 320 ms; one pixel for a moment under Reduce motion. The scene already sent near misses; only the side is new. No other hull uses it yet.
- **The hangar test** that buys every shop hull now buys each one at a hangar that sells it (Dock Nine where it does, else the first that does, the ship set beside it as `chapter3-trade.test.ts` does), and checks every shop hull is sold somewhere. The hull counts in five tests go from 31 to 32, and the strafe test lists the Murmur among the hulls with side thrusters.
- **No save schema change** (still 35): a hull is content, and a save names hulls by id.

## 2026-12-11 — The Bell (M7-ROSTER-02-BELL): its own rule is data on the hull; how it was built

Owner (2026-12-11, final): build the Bell; sold at the Freeport (chapter 3) only; its own rule is "deep scans take half as long", at most one own rule per ship, data on the hull, tested, shown in the Workshop through the selectors; a new ship-life cue for a struck Quor bell; hand drawn, no PixelLab.

- **The own rule** is `ownRule` on a hull in `content/hulls.json`: `null` by default (every other hull), or `{ "kind": "quick-deep-scan", "scanPermille": 250..999 }` (a discriminated union in `src/content/load.ts`, so a later rule is a new `kind`). The Bell has 500. The pure scanner counts `deepScanTicks` (`src/domain/scanner.ts`: 60 ticks, or `ceil(60 × permille / 1000)`, never below 1); the DEEP SCAN button, its progress, the Workshop's advanced row and the hangar summary all read the same function (`ownRuleWords`, `scanSeconds` in `src/application/selectors.ts`). It is read from the hull flown now, so no save field: no save schema change. A resonant nodule keeps its own timing (it rings at its creature's chime), so the rule speeds rocks, wrecks, landmarks, consoles and creatures, not nodules.
- **The struck-bell cue:** the flight scene passes `BellStruck` within 1,500 of the ship to ship life as `bell`; a part's `bell` move answers it in exact 70 ms steps, six steps (Reduce motion: one pixel, once). Only the Bell's tines carry one, so no other ship changes.
- **Pulse `phase` and `duty`** (optional, ship-life manifests): a mode pulse can start a share of its period late and stay on a share of it, so the six ring crystals step round one at a time. Without them a pulse is the old sine beat, so every other manifest is unchanged (tested).
- **Hardpoints:** the owner's marks (2026-12-05) cover the 31 hulls of that day. Hulls added after are marked by the agent in `docs/design/hardpoints/new-hulls/<ship>.json` (the folder the Murmur started; the Bell first used a `lead-marks/` folder, merged into it on 2026-12-11), the same shape, candidate, so the owner's file stays exactly as sent; `readMarks()` refuses a hull marked twice. The Bell's: two mining tools side by side between the tines; its one gun is the main mount, placed by `tools/art/main-mounts.ts` on the heart (its ring covers the ward stone, as on the Pipit).
- **Deviation from the paper:** "the prism brightens a step on a burn" is drawn as the prism stretching a pixel aft (ship life moves pixels; it does not recolour them). The Bell's shipyard plan needs 6 humstone on top of the light bill (12% of it by reference value).
- **Balance (drafts kept, for the owner):** with the same fit (autocannon, two mk2 lasers, a shield booster) the Bell, Lantern and Mole mine at the same rate (two tools each); the Bell scans in 1 s (2 s), holds 45 (55, 90), has 16 power spare (6, 1) and the thinnest hull (85; 125, 190). Its duels against the six ordinary hostiles take the same time as the Lantern's (same gun) but cost a little more of its hull and shield (patrol corvette: 76% lost, Lantern 67%). At 11,500 it costs 3,500 more than the Lantern: see the question in the report.

- **Merged with the Murmur (2026-12-11, merge of the session branch into `m7-roster-bell`):**
  - **One folder for new hulls' marks:** `docs/design/hardpoints/new-hulls/` (the Murmur's, already on the session branch); the Bell's file moved there as `bell.json`, and `lead-marks/` is gone. One `readMarks()`: the owner's file (untouched), then that folder sorted by file name, refusing a hull marked twice.
  - **No R2b signature piece on the Bell either.** Same rule as the Murmur's: the Bell is Quor-built, and the Quor magic is whole humstone that rings, which the Bell already shows with its own crystals (the tines and the ring answering the rock, the scan and a struck bell). The prism seam it carried was a human-style piece (the Vela tradition), so it is removed; the Bell joins `OWN_YARD_MAGIC` in `tests/unit/magitech-r2b.test.ts` and keeps its R2 ward stone. Candidate; the owner can ask for a piece back.
  - **Ship life:** both moves kept: signals `bell` 23 and `flinch` 24 (25 channels). Every other manifest plays exactly as before. `lifeReach` now counts the `bell` move too (it had been left out; only the Bell's ward extents change).
  - **Hangar test:** one version (the Bell's: each hull bought where it is sold, flown in from the apron), with the Murmur and the Bell named as the Freeport-only hulls.

## 2026-12-11 — the Vow, first ship of the roster batch (M7-ROSTER-02-VOW)

Owner, 2026-12-11 (answers to the roster paper's questions): build Murmur, Bell and Vow first; sell the Vow at the Foundry Exchange only, not at Dock Nine; no new rule for the Vow; hand drawn, no PixelLab; names, stats and prices in the paper are drafts. The rest are the agent's choices. They stand unless the owner overrules them:

- **Lever steering.** The Vow turns by moving its thrust off the centre line: on a right turn both engine arms swing to the left (the port arm out, the starboard arm in), so both pods push from the left of the axis and the nose comes round to the right; the reverse for a left turn. One notch (1 px) at a time, the port arm leading by 130 ms, up to two notches. The pods only slide, so their plumes stay straight (a wrist joint); the arms lean about the shoulder. On a hard brake both arms ratchet forward and the retro jets fire from the cowls.
- **A new ship life cue, `aim`.** The trident leans toward the threat: the hostile selected as the target, else the nearest one attacking within the engaged range. It is measured from the nose (a full lean at 45° off the nose), eased at the ward pace and held, not passed, under Reduce motion. Render only (`src/render/ship-life.ts`, `flight-scene.ts`), optional in every manifest; no other hull uses it, so they move exactly as before (tested).
- **Drafted gun marks.** The Vow's marks are drafted from the paper and say so; they are not owner taps. Since the merge with the Murmur and the Bell they sit with theirs in `docs/design/hardpoints/new-hulls/vow.json` (one folder, one `readMarks`; the Vow's own folder and code path were dropped). The plan then seats the guns as for every hull: two turrets on the spine (the aft one is promoted to the main gun), one on each pod's outer face, the tool on the trident's palm.
- **Ward and main gun.** The ward stone moved up a pixel (to 32,36) and the main gun sits at (0,9) so the main ring does not cover it.
- **Content as drafted:** medium, role military, 31,000 Cr, hull 300, shield 210, power 115, speed 128, hold 110; slots 1 tool, 4 guns (main, turret, port, starboard), 4 utility. Sold at the Foundry Exchange only (first in its list). A shipyard plan like the other mediums': 4 alloy plates and 2 circuits on top of the price. Balance (TTK harness, same fits): within a few seconds of the Tern on every duel; see STATUS.
- **The hangar test names the Vow as Foundry-only.** Beside the Freeport-only Murmur and Bell, a `FOUNDRY_ONLY` set says the Vow is sold at the Foundry Exchange and nowhere else (checked), and the test still buys every shop hull where it is sold.
- **The contacts that fly the Vow keep their collision radius** (Brrk and Tikk 20, Zekk 22) though the drawing grew from 52x58 to 68x78. Changing them moves the seeded rocks of their sectors (`new-game.ts` clears space round contacts), which old saves and fixtures depend on; left for the owner.
- **The Vow keeps its Klykk piece (magitech R2b), it does not join `OWN_YARD_MAGIC`.** The Murmur and the Bell carry their own yard's magic in place of a human-style piece. The Klykk tradition in R2b is already its own: several shards in cradles beating one, two, three, the ledger counting in threes (alien magic v2, "Klykk: the ledger (Vow)": a Klykk hull carries humstone the way a ledger carries ink). The Atlas carries the same piece, and the Vow's was drawn with its cradle rows. The ledger's game rule (the favour) is not a painted piece, and the owner asked for no own rule for the Vow.

## 2026-12-11 — Owner rejects the v71 Murmur, Bell and Vow drawings; redraw after Paul Chadeisson (M7-ROSTER-03)

- **Owner:** "I don't like the designs that you have for the new ships. I feel like they're too minimal, too basic. There's not enough detailing, and they're not symmetrical in some ways. Like the black one, the bird one, it's like not symmetrical at all." Then: "I want them to seek styling after Paul Chadeisson."
- **Diagnosis:** the silhouettes were exact mirrors, but the detail was not. The Murmur's wing vents sat on different rows on each side, and the upper-left light changed which details showed. The Murmur and Bell were small and sparse beside the Jackal and Tern, and the Vow had large flat plates.
- **Rule for these ships, and a proposal for future hulls:** exact mirror symmetry of shape *and* detail. Light may change broad faces by at most one ramp step, and never moves, adds or removes a detail. A symmetry check (`tools/art/symmetry-check.ts`) enforces it on the redrawn hulls.
- **Style direction:** Paul Chadeisson's design principles as inspiration, never copying any artwork of his:
  - big, bold primary masses;
  - large calm planes against dense, purposeful detail clusters at seams, joints and engines;
  - tiny lights and windows as scale cues;
  - brutalist, functional greebles;
  - a restrained palette with one accent light;
  - strong value structure.
  
  Each maker keeps its identity and every ship-life move. Applies to the three redraws now; whether it becomes the house style for all hulls is the owner's call.
- **Sizes:** the Murmur and Bell may grow, staying under the Jackal's 62x68. The Vow stays about 68x78.

## 2026-12-12 — Interactive physicality: the first three (owner approved)

- **Owner:** "Yes! You totally understood the assignment." This approves proposals 1 to 3 of `docs/design/interactive-physicality-2026-12.md`: cracking rocks, haptics, and the stamp and lever.
- **Chosen without asking (the owner may overrule):**
  - Haptics are on by default where the phone supports them.
  - Cracks are drawn by code from each rock's own pixels, with no PixelLab.
  - Rocks that crack no longer darken in tint steps.
  - Undock plays the lever's clunk instead of `ui.back`.
  - The stamp words are SOLD/SIGNED; Union ports use SOLD/FILED and the Klykk Mutual uses SETTLED/OWED.
- **Haptics follow the sound:** a tap fires only when its sound actually plays. It is never more often than the sound and has its own rate limit. There is no native or Capacitor project and no new dependency. iPhone haptics wait for an owner-approved native app.

## 2026-12-12 — The Living World Bible 2.0 is the worldbuilding direction

- **Owner:** "The Living World Bible 2.0 represents our expanded worldbuilding direction. Integrate it into the existing game through additive changes. Preserve all existing characters, peoples, factions, locations, ships, missions, mechanics, artwork and player progression." Begin with Dock Nine, Cinder and the Broken Armada as three contrasting pilots, then expand through the campaign. Keep established canon, proposed additions and open questions apart. Do not silently finalize major mysteries or add unneeded gameplay systems.
- **Package kept verbatim** in `docs/design/living-world/package-2026-12/` (five documents and their README). The ledger is `docs/design/living-world/CANON_LEDGER.md`. The hidden history is `AUTHOR_ONLY.md`, which is never shipped before its reveal.
- **Superseded:** masterplan §1 "There is no chosen-one mythology". Creative Directions 0.3 gives the captain a latent, extraordinary magical affinity and a link to an ancient text. Wealth, skill and influence stay earned, and the affinity is never a master key. The masterplan line stays as history.
- **Meridian's age (open since 2026-12-01; chosen without asking, the owner may overrule):** Meridian's people are ancient and long gone. Its automated works kept running on the gate network until the last of it failed a few decades ago. Every existing "forty years" and "since the Combine left" line stays true.
- **Kept:** all thirteen factions in the game (the package develops seven); the owner-approved intro slides, the "poetry held in disdain" voice and "ten thousand years" of measured magic.
- **Delivery in a ship-view game:**
  - overheard talk is text in the docked station view;
  - traffic is captioned radio in flight;
  - sound beds are hull and machinery, with no airborne crowd in vacuum;
  - ambient channels are text-first, and dialogue nodes stay voiced.

## 2026-12-12 — The intro opens with a public-history montage; PixelLab batch M7-ART-02 (cap 350)

Owner: "Now let's create that intro cinematic to reflect what we want in our intro. That whole intro line and the changing of things." Lead's reading, going ahead unless the owner overrules:

- **Four beats before the owner-approved slides** (Creative Directions 0.3 §6): the homeworld (kingdoms, wizards), the workshops (magic into engines), first contact (older peoples on inherited gates), the neighbours (ten thousand years of argument and shared building). The six existing beats stay word for word. Words: `narrative/passes/2026-12-12-intro-montage-words.md` (draft for owner review). Unvoiced, as decided 2026-12-07.
- **"The changing of things"** is read as an in-place era change: the first three scenes share one hill and tower, and each era dissolves over the last without a cut to black.
- **Fair play:** the world is never named; one moon; no real geography or historical figures; no Meridian, ancestry, seeding or prophecy in the new beats.
- **PixelLab batch M7-ART-02, owner-approved ("Yes, cap 350"):** paint the four scenes, a pick and an alternate each, the three hill scenes from one composition. Balance 4,044.1 before; the batch stops before the balance would fall below 3,694.1. Candidates; code-drawn stand-ins stay as the fallback; nothing approved until the owner says so.

## 2026-12-12 — Intro paintings: the alternates, with cinemagraph motion

Owner, shown the M7-ART-02 sheet: "I love the right side more. I'd love it if they had moving components to them, not just fixed, but you know, parts that were moving almost like in static, like things were frozen but still moving somewhat."

- The four right-hand alternates go into the intro as candidates (picks kept, unused). Nothing approved.
- Each painting gets a few slow, subtle moving parts (glows, smoke, sparks, shimmer, twinkling lights, a small drift), drawn in code over the still painting and measured on its pixels. Reduce motion keeps them still. Lead's reading: this is for the four new paintings; the five older slides can get the same treatment later if the owner wants it.

## 2026-12-13 — Intro text as subtitles: one caption at a time in a fixed box
- Owner: "How can we improve this / Maybe limited size text boxes with less text?"
- Chosen: one caption on screen at a time in a box of one fixed size, rather than cutting words. The house rule (lay long text out instead of cutting it) still holds, and the box now shows less text at once. Lines over 16 words split at sentence ends or a colon; no beat text changed.
- Owner may overrule: if fewer words overall are wanted, the longest montage beats (first contact, the neighbours) are the ones to trim, through a narrative-writing pass.

## 2026-12-13 — M7-COMBAT-OOMPH audio: fire voices, impact layers and the hit mix
- Owner: "lets work on the combat oomph factor, i want it to feel more meaningful with each hit, and each weapon to have unique appropriate sound effects". Sound side only; all choices below are the sound agent's and the owner may overrule any of them after listening (`docs/testing/evidence/m7-combat-oomph-audio/listen.html`).
- Each gun family gets its own synthesised fire voice (`src/audio/weapon-voice.ts`); the old shared cannon low end moves inside the voices so a shot still has exactly one low end. Recorded shot samples still play on top. Synthesis, not new PixelLab sounds: no budget asked, and the same code renders the offline clips.
- Editions are one instrument per family with tone and level changes (pitch, brightness, weight, length; Heavy ×1.22, Efficient ×0.72), not new instruments, so a family stays recognisable. Precision is played at the standard level with its voice gain raised so its brighter, shorter voice keeps the player's shot 3 dB over a hostile's shot and hit; Efficient is exempt from that rule because it is meant to be quieter.
- Hit size is the hit's share of the hostile's full shield and hull, not raw damage, so the same rule works from drones to bosses and with damage that falls off over range: tick under 3%, heavy from the hit-juice crit share (12.5%), solid between. Railgun slugs and missiles are never ticks.
- Every hostile hit has a surface layer (shield, armour, or a new hull clank; a clean hull hit was silent before). A heavy hull hit adds a crunch; crossing 25% hull groans once per hostile. Creatures get no metal sounds.
- Hits on the player add one layer per frame by what struck (kinetic, energy, blast) at three sizes plus a heavy thud on a big hit, louder than before.
- Mix: shield resist gap 650 → 300 ms and deflect 450 → 250 ms (repeated hits were dropped); per-cue voice limits; at most two impact layers a frame; a seeded ±8% level variation (never `Math.random`). Mixer groups and ducking unchanged.

## 2026-12-13 — combat: every hit should feel like it mattered (M7-COMBAT-OOMPH, hits)

Owner: "lets work on the combat oomph factor, i want it to feel more meaningful with each hit, and each weapon to have unique appropriate sound effects". This entry is the visual half (branch `m7-combat-oomph-hits`); the sound half is another agent's ticket. Lead's and agent's choices, going ahead unless the owner overrules:

- **Render only, from events the game already sends** (`HostileHit`, `ShipHit`, `MissileHit`, `ShotLanded`, `MissileLaunched`): no rule, content or save change. Impacts are keyed to the hit event, not to the shot leaving the gun, so they stay right when shots become travelling projectiles (the parallel M7-COMBAT-PROJECTILES ticket).
- **A hit's size is its share of the target's full shield plus hull, with that pool capped at 400 points**, so a railgun slug still lands big on a boss with thousands of points. Tiers: tiny under 1.5%, small, medium from 4%, big from 8%, crit from 12.5% (the old M7-COMBAT-FEEL crit line, now measured against the capped pool). Everything scales off the tier.
- **Each gun's impact is its own shape**: autocannon sparks thrown back and a tumbling chip; pulse laser a cross flare burning down to a scorch mark; ion an arc that crawls over the hull; railgun streaks sprayed out of the far side; plasma a molten splash and a glow that cools white to orange to red; missile a blast ring and steel debris; armour a ricochet streak glancing off. Every impact starts with a small white-hot pop at the contact for about 80 ms, so a hit reads at phone size before its own shape plays. Shield hits keep the existing bubble patch (M6-SHIELD-01) and draw only the sparks, flare, ring and ion arc outside the bubble, never hull marks.
- **The struck hull flashes** a pale silhouette for one drawn frame (white, two frames, on a big hit), at most three a second per hostile, never under Reduce motion; **it staggers** 1 to 3 whole pixels along the shot (heavy guns a pixel more), easing back over 150 ms, drawn only.
- **Hurt hulls**: the existing smoke under 60% (M6-SHIP-FX-01) stays; sparks are added under 35% and small flickering fires under 15%, from each hull's compiled ember and leak points.
- **Damage numbers** (Settings > Damage numbers, a device setting, on by default, never in the save): a 3x5 pixel font with a dark outline; one number per target and kind that merges hits within 0.6 s into a running tally; hull pale steel, shield teal, deflected grey, a crit gold at twice the size; capped at 8 on screen.
- **Bars**: the target card gains a thin shield line over its hull bar; both drop at once and leave a pale chip that holds 0.38 s then drains (a burst keeps it up, so the whole burst reads). The in-world wing bars do the same.
- **Hits on you**: a band on the screen edge toward the shooter, two fifths of that edge long with a dimmer fringe (coral for hull, violet for the Arcshell), 3 to 5 px by share; shake 1 to 4 px by share. Screen effects off keeps the old flat 1.5 px shake; Reduce motion has no shake and shows the edge band steady and dim (colour, no flash). Your ship's own hit reflex is kept.
- **Hitstop scaled**: none for tiny and small hits, 1 frame medium, 2 big, 3 crit, 4 for a quarter or more; at least 2 for a railgun or a plasma lance's first burn after quiet; one hold per 350 ms and at most 6 held frames a second. A big hit also kicks the view one pixel along the shot on the frame that shows it. Both off under Reduce motion and with Screen effects off.
- **Budget**: one fixed pool of 260 particles (reused; a full pool drops new ones), 8 numbers, 2 edge bands.
- **"Damage numbers"** is the owner's own wording, used as the row label without a narrative pass.

## 2026-12-13 — M7-AI-FLIGHT: hostile ships fly like a player; side thrusters only with the equipment
- Owner: "Also ai ships shouldnt be able to strafe unless they have special equipment to do so, they should fly like a player would".
- **The rule.** A hostile that flies a hull (its sprite is a hull's) is moved by the player's own flight step (`stepShip`) with that hull's turn rate, turn ramp, thrust and brake, at the hostile's own top speed (`hullProfile`). Its pilot chooses only a heading, a throttle and the brake each tick. Thrust and brake act along the nose; it moves sideways only by drifting. Code: `src/domain/hostile-flight.ts`.
- **What it flies.**
  - Closing: nose on the target, leading a moving target by at most 1 s.
  - Swinging guns (turret, broadside, side): a circle at 70% of gun range with the nose leading, as before but with momentum.
  - A fixed forward gun: attack runs. Nose on to fire (within 12°), break off at about a third of gun range (never closer than both hulls plus 25), extend, come about. If you sit on its tail (it flies away but the gap opens slower than 45% of its top speed), it comes about and fights rather than extending forever.
  - A ram (the Breaker's second phase): lines up braking during the charge, then drives down its nose.
  - Fleeing: nose away. Disabled: held still where it was knocked out, as before, so a boarding prize does not drift off.
- **Side thrusters.** Only a hostile whose hull has `strafe`, or whose definition gives it its own `strafe` (new, validated: kick 20–300, cooldown 0.5–20 s, refused on creatures and constructs), can kick sideways. It uses the player's kick and cooldown, and only for a reason: your charged volley is about to go, your nose is on it while you fire, or it slips aside as it breaks off a run. Never continuously.
  - **Today that is only the Red Wake runner (Shade hull, kick 110, 2.5 s).** No enemy sets its own `strafe`.
- **Exempt (keep their own movement), with the reason:**
  - The comet-maw, the Glassmother and its limbs, and all fauna (shardling, spore-ray, armored crawler, lurker, pebble-mite, false moon): living things, not ships; they have no hull and no thrusters to obey.
  - Meridian beacons and sentries: constructs anchored to the vault, which hold or orbit their post by design.
  - Colony turrets (`src/domain/defence.ts`) and scripted structures: buildings and fixed targets, not hostiles that move.
- **Lead's choices (the owner may overrule):**
  - Pilot numbers in `PILOT` (`src/domain/hostile-flight.ts`): ring 70% of gun range, lead at most 1 s (2 s or more fills the chapter 4.3 pacifist run's lock), break at 35% of gun range plus 0.4 s of closing speed, nose cone 12°.
  - The orbit ring stays undamped. A damped pull held the Breaker tighter on the player, and the scripted Breaker fight then ran to its 12-minute cap with 5 retreats (5.8 min undamped).
  - Save schema 36 adds each hostile's velocity, spin, throttle and thruster state. Older saves load with every hostile at rest.
  - `tests/integration/dodge.test.ts`: the Kestrel case now waits from the lock 2 ticks before, not 1. The raider flies nose-on and no longer slides, so its line no longer swings across the Kestrel in the one tick the old test relied on.
  - `tests/integration/combat.test.ts` (towed when disabled): the skirmisher is placed nose-on 100 east, not 60 east facing wherever it spawned. A fixed gun inside its break distance breaks off instead of firing; the test is about the tow.
  - `tests/integration/worldbreaker-cradle.test.ts` (hits from ahead chip the held rock): every landed hit is checked against where the raider fired from (inside the jaws' cone: the rock; outside: the ship), and both must happen. Before, the test took the first hit and assumed it came from where the raider started; with attack runs the first hit can come after a pass.
  - `tests/integration/strafe.test.ts`: "strafing misses more" became "strafing lands fewer hits over a minute". The old miss-ratio test was knife-edge in the base build too (0.75 vs 0.70); the new one measures what the strafe is for.

## 2026-12-13 — Shots fly as projectiles: slower, visible, far, weaker at the edges (M7-COMBAT-PROJECTILES)

Owner: "projectiles should have longer more obvious framerates and not fly to fast, thy should all travel far and lose damage the farther it is near the edges". Lead's reading, built; the owner may overrule any of it:

- **Slower, visible shots, each gun its own speed** (`shotSpeed` in `content/modules.json`, refused on missile racks): autocannon 240 u/s, pulse laser 300, ion cannon 200, railgun 380, plasma lance 180 (one blob a beat, every 9 ticks, instead of a continuous beam). Every hostile gun 200 (`content/combat.json` `projectiles.hostileSpeed`). Missiles keep their own flight; the mining beam stays a beam.
- **A hit lands when it gets there.** The roll and the damage are made as the shot is fired (the same accuracy model; dodges and the phase screen work as before). The shot is kept in the simulation (`systems.shots`, `src/domain/shots.ts`), aimed at where the target will be (led by its real velocity, which M7-AI-FLIGHT keeps on every hostile; the charge-and-release volley uses it too), and lands on arrival: `ShotLanded` then `HostileHit` or `ShipHit` on that tick (their shapes unchanged; `ShotLanded.tick` and `ShotMissed.tick` stay the tick it was fired). `ShotMissed` comes as a miss goes by. A hit whose target is gone (killed, jumped, docked) flies on with no event. `MissileHit`, wing ships firing at freighters and structures (`hitAim`) and escort turrets stay instant.
- **Every shot flies far.** A miss, or a hit on a target that is gone, flies on to its gun's reach, then is gone. A gun's **reach is 1.4 times its range** (`reachPermille` 1400); the range in content stays the full-damage range.
- **Falloff:** full damage to the range, then a straight line down to 40% at the reach (`falloffFloorPermille` 400), held there. Your guns open fire out to their reach (auto fire, Auto and Manual modes, arcs, the turrets and the volley all use the reach); the damage is set by the distance the target is at when fired.
- **Hostiles open fire only inside their range (lead said "same for hostiles"; changed after the boss checks).** Their shots still fly on to their reach, and the damage is set by the distance the shot meets you at (led), so a shot sent as you break away lands weaker. Why: three bosses tell the player a number to get past ("RAM-CANNON CHARGING: get beyond 150 now", the Comet Maw's and the Glassmother's 170). With hostiles firing to 1.4x, those lines were false and the Breaker went from a 3.7-minute fight to not beaten for the chapter-3 Jackal (AC+ION) in `tools/balance/ttk.ts`; the Comet Maw went unbeaten for most fits. If the owner wants hostiles to open fire to their reach too, those telegraph numbers change with it (a narrative-writing pass) and the bosses need retuning.
- **Saves:** schema 37 (on top of M7-AI-FLIGHT's 36). `systems.shots` (at most 128 in the air; the oldest miss is dropped first) and `systems.nextShot`; v36 saves (and older, through the chain) load with nothing in the air. Jumping sectors and docking clear the air.
- **Render:** shots are drawn from the simulation every frame (interpolated), each gun its own look (slug, pulse, orb, streaked rail slug, lance blob, a small hostile diamond), 2 to 4 animation frames, a longer trail, your shots a little bigger than hostile ones; Reduce motion holds every shot on its first frame (no flicker or pulse; the shot still flies, as it is the game state). The old fire-time bolt animation is gone.
- **Bounds moved (tests say so where they are):** at the Crownbreaker's 168 the autocannon and pulse laser now break its shield wall in about 22 s (before: not in 30 s), the ion cannon still in about 6 s. Tests that counted a hostile's shots by `ShotLanded`/`ShotMissed` now count them as they leave (`systems.shots`), and the cradle test judges a hit by the point the shot left from. The boss test pilots now break across a boss's line instead of straight out when near the arena's edge (straight-out breaks walked the Breaker fight past its leash, where it stops fighting).

## 2026-12-23 — M7-COMBAT-FIXES: who comes back after breaking off; the strafing test pilot

Owner approved "combat cleanup" (2026-12-23). Lead's choices, built; the owner may overrule:

- **A hostile that broke off only because of where you were comes back once that clears.** Breaking off for being docked, for your ship in the station's safe zone, or for being led past a scripted post's leash, it returns to the fight when none of those holds and it is still near (before it reaches 460 from you and leaves). Before, only patrols could return, so a scripted boss without a patrol (the Breaker, the Crownbreaker, the Comet Maw and the other scripted enemies) brought back inside its leash stayed in flee and never fired again.
  - **All non-patrol hostiles, not only scripted ones.** An ordinary raider that broke off at the safe zone also comes back if you fly out again before it has gone. The wing (escorts, convoy raiders, interceptors) already worked this way (`stepWing`); the main hostile now matches it.
  - **Low hull keeps it running.** One that ran for low hull keeps running, as before.
  - **Patrols keep their own rule.** A patrol comes back only once you have fired on it; one that hailed you and moved on stays gone.
  - **Derived, not saved.** Low hull never mends, so "not low now" means it did not run for low hull. No new state; save schema stays 37.
- **The balance harness's strafing pilot flies as a player would** (`tools/balance/ttk.ts`, `brakingChase`). It holds anywhere inside its shortest gun's full-damage range. Outside that range it closes, but brakes in time to stop just inside it (15 units in). It kicks across the line whenever it is in range and a hostile charges or fires. Before, it floored the throttle whenever it was outside a ring 15 units inside its range and kicked only inside that ring.
  - Only the strafing pilot changed. The holding pilot is shared with the Workshop battle sim (`holdingInput` in `src/domain/sim.ts`) and every other table, so it stays as it was.
  - No enemy or weapon number changed.
## 2026-12-23 — Combat cleanup (M7-COMBAT-POLISH): falloff on the card, two shots apart, hostile gun voices, volley release

Owner approved "combat cleanup" (2026-12-23): the open items of M7-COMBAT-OOMPH audio and M7-COMBAT-PROJECTILES. Presentation only. Lead's choices, the owner may overrule any of them:

- **Branch name:** `m7-combat-polish-2`, because `m7-combat-polish` is the 2026-12-08 ticket's (merged).
- **Falloff line** (`src/application/falloff-views.ts`): the share of your guns' damage that lands at the target's distance, each gun weighted by its damage per second, a gun past its reach counting nothing, missile racks left out (no falloff). Rounded to 5% and held between 5% and 95% so it does not flicker or say 100% while damage is lost; no line at full damage. Distance: ship centre to target centre, the one the guns fire on. Words (narrative-writing chip pass): "Long range · N% damage" and "Out of range · close in" (after the existing "Out of range: close in" on the FIRE button). The info panel and the card's screen-reader label skip the out-of-range line when the button hint already says it. Bosses: info panel only (the boss bar replaces the card); the reticle shows nothing new.
- **Shots:** the plasma lance a molten teardrop (deep violet shell, orange heart, a throb on frames 2 and 3, molten drops left every 7 px that cool through the hit-feel molten ramp); the ion cannon a small four-point spark on a jagged lightning trail, recoloured from the Quor violets to magic-violet 4 and 5 so it shares its impact ramp (`RAMPS.ion`). Ion light radius 16 to 12. Palette only; Reduce motion holds frame 0.
- **Hostile gun voices** (`hostileFireCue`, `hostileFires` in `src/audio/routing.ts`): a voice by the shot's damage type (kinetic and explosive: autocannon; energy: pulse laser; ion: ion cannon), with editions by ship weight: Heavy-Duty for the Breaker, the Helix shield frigate and every boss gun crew; Precision for the Helix patrol corvette; Efficient for the scavenger skiff; the Meridian sentry an ion cannon. Own cue ids (`combat.hostile-*`) so the engine's per-cue gate never thins your guns' voices. Played as the shot leaves the gun (a fresh shot in `systems.shots`), level 0.28 (about 11 dB under yours; Heavy and Precision tone only, not louder; Efficient 0.72 as yours), down to half with distance from 150 to 450, at most 3 hostile voices at once, 2 a frame (nearest first), 250 ms per voice. Test: every gun and edition of yours stays 3 dB over a hostile voice with its hull hit and 6 dB over the voice alone. Creatures, the beacon, missiles and rams keep `combat.enemy-fire` as they land (no gun to voice).
- **Volley release** (`volleyLayers`, `volley-<family>` voices in `src/audio/weapon-voice.ts`): the lead gun (heaviest family first: railgun, plasma, missile, autocannon, ion, pulse) plays its recorded shot and its release voice, a second family its own at the second-impact level; an early volley at 0.85. The release voice is the fire voice at Heavy-Duty pitch and weight plus a 320 ms tail (sub drop and brown rumble after the shot's peak; a hull ring for the autocannon, railgun and rack), capped at the 800 ms voice limit; one at a time, 300 ms apart. A tap plays the gun's fire voice. `VolleyFired` no longer maps to a cue.
- **Near miss:** rendered offline by a port of `src/audio/synth.ts` in `tools/audio/polish-clips.ts` (RBJ biquads for the Web Audio filters), so it is an approximation of the browser's render.
- **Test expectation changed (not weakened):** the M7-COMBAT-OOMPH "one cue per rendered voice" count now excludes the `combat.hostile-*` cues, which replay existing voices and are checked in `tests/unit/combat-polish-audio.test.ts`.

## 2026-12-23 — M7-WORLD-SPEAK-03: speaking portraits for the rest of the voiced cast

Owner: "keep going, finish it" (2026-12-23). Talk frames for every remaining speaker with voice clips. Lead's choices, built; the owner may overrule:

- **Who:** the fourteen speakers in `content/portraits.json` with clips in `audio/voice/lines/`: Dory Kask, Vess Nine, Director Sable Rook, Inspector Ilse Varga, Oriel Banda, Pell Achterberg, Zekk-of-Nine, Auntie Ool, Rill, Nim, Tave, Tuesday, Ink-in-a-Cup, Prism-Under-Rain (86 frames, two per expression). **Skipped:** Held-Chord and the Freeport broker (heard as text only: the Keeper tab and the sigil pointer, no clips) and the Chantry priest and Mox (no lines yet). A frame for a face that never speaks would be art nobody sees; they get frames when they get voices.
- **Same method and limits as -01 and -02:** hand edits in `art/pixellab/talk-frames.json`, the base portrait's colours only, at most 80 changed pixels a frame, at most 16 changing transparency, each face's edits inside its mouth area (now tested for all 22 speakers). No PixelLab, no generator, no quota.
- **The list limit is raised from 64 to 192 (`MAX_TALK_FRAMES`).** It only caps the list's length (a runaway or pasted-twice list); the per-frame cap (80) and every other check are unchanged. 192 leaves room for the four still faces if they get voices, and a test still shows a list one past the cap is refused.
- **What speaks, by people.** Humans (Dory, Rook, Varga, Banda, Achterberg): the lower lip and jaw drop; on talk2 Banda's and Achterberg's drop more in the middle than at the corners, so the opening is round. Vess (Varkuun): the long jaw parts at the snout in a wedge that tapers to the hinge. Zekk (Klykk): the gold mandible tips drop and spread, like Brrk's and Tikk's mouthparts. Rill (Nimbri): the lower mandible of the beak drops along the diagonal mouth line, more at the front, like Sorrel. Auntie Ool, Nim and Tave have drawn mouths, so those open; for the Eidu pair the symbiont speaks, not the host. Prism-Under-Rain (Quor, who talk by resonance): the light in the crystal mouth swells and the slit opens.
- **Tuesday speaks with the face that is talking.** The colony's own words split it: "Part of us is learning to cook; part of us is learning to detect." On cooking lines the cook's mouth moves, on sleuthing lines the detective's, and on neutral lines, where Tuesday says "we", both move together.
- **Ink-in-a-Cup has no visible mouth** (an octopus's mouth is under the arm web). Pelagi "speak in colour" (`content/species.json`), so the tell is the web over the mouth flushing into a crease between the arm roots, the shadow between the roots reaching up toward it. It stays on the face and in each expression's own colours. Tried and dropped: a flush blob (a smudge on the white alarmed face) and rings (a target drawn on). Considered and not used: the suit's translator light, which is outside the face.
- **Faces drawn open** (Banda worried, Achterberg eager, Nim eager, Tuesday cooking) close a pixel on talk1 and open a pixel on talk2, as before. Rill singing opens wider on both frames instead: she is singing.
- **The edits are written in the recipe as plain pixel paints where the moving part is not a rectangle** (Rill's beak, Zekk's mandibles, Tuesday's and the Eidu mouths): they were worked out by shifting only that part's pixels, and the recipe records the pixels that result. Lips that drop as a block keep `move`.
- **Capture:** `node tools/qa/m7-world-speak-capture.ts --cast speak03` checks seven of the fourteen in the production build, one of each kind of tell; the other seven share their method and are checked as images (sheets, 8x, GIFs) and by the tests.

## 2026-12-23 — M7-WORLD-SPEAK-02: speaking portraits for the next five of the voiced cast

Owner approved (2026-12-23, living world phase C): talk frames for Captain Kade, Ivo Serrat, Sorrel Vane, Tikk-of-Two and Dr. Lian Quill. Lead's choices, built; the owner may overrule:

- **Same method as M7-WORLD-SPEAK-01.** Two frames per expression (talk1 half open, talk2 open), hand edits of the cleaned candidate portraits written down in `art/pixellab/talk-frames.json`; no PixelLab, no generator, no quota. Same wiring (`talk` in `content/portraits.json`), same rules: they move only while that speaker's line is delivered (the clip playing, or the short silent window), and Reduce motion keeps the still face with the marker.
- **Each mouth fits its people.** Kade and Quill: the lip line darkens, then the lower lip drops one pixel. Ivo: his mouth opens under the brown upper-lip band, not at the moustache, because an opening at the moustache merged with it and read as a thicker moustache. Sorrel is Nimbri, not human: her beak opens at the gape, the lower mandible pivoting at the hinge by the cheek (the front drops more than the back); the upper beak never moves. Tikk is Klykk: the right mandible hook swings out and the mouth plate's lower edge lifts, like Brrk; no human mouth.
- **Faces drawn with the mouth already open** (Quill fascinated and alarmed, Sorrel excited) close a pixel on talk1 and open a pixel on talk2, so the mouth moves both ways around the drawn pose instead of only gaping wider.
- **Tikk's left mandible stays still.** Moving it as well went past the 80-pixel edit limit and barely showed at 1x; the hook and the plate carry the motion.
- **The frame list's limit (64) holds:** 60 frames now. The next speakers will need it raised; that is a capacity limit, not a check on the art.


## 2026-12-23 — M7-WORLD-05: phase D batch 1, the rest of Anchor, Cinder and the Drift (candidate)

Owner approved "phase D" (2026-12-23), the rest of the Reach in batches. Lead's choices, built; the owner may overrule any of them:

- **Cards live in `docs/design/living-world/places/`**, one file per place (`shale-belt.md`, `ember-ring.md`, `slag-fields.md`, `freeport.md`, `glass-shoal.md`). `pilots/` stays the three pilots that proved the format.
- **Sorrel's drafted hail goes on all 16 Freeport berths, as text**, the way Banda's and Varga's did (2026-12-11): "Sorrel: “Harbour office. {berth} is free. Mind the Klykk pod; it is newer than the chart.”", the berth's own name filled in, toast "Sorrel: Mind the Klykk pod.". One change to the draft: "Stern Bollards are free" for the plural berth. No voice render.
- **The Ninth gets nothing.** The owner asked to keep its quiet; a sanctum's People tab is the Keeper page, not a port board; Held-Chord's hail stays its only voice (tested).
- **How much each place talks follows how many people are there.** The Freeport: a board (6 notices, 11 overheard), 5 radio entries, the busiest sound pool. The Shale Belt and the two Cinder sectors: radio only, default pace. The Glass Shoal: 5 radio entries at the Armada's pace (`radioPace` quietShare 3) and the quietest sound pool (level 0.35, gaps 25-80 s).
- **The Ember Ring and the Slag Fields get their own character without the Foundry's**: no shift or tally talk, no Foundry rhythm, no cue shared with the Foundry's pool (tested). The ring is heat and a star used as an oven; the fields are heaps renumbered over and over and still cooling. The pilot's two lines there are kept.
- **Three new landmarks, no salvage, in empty space** (the rock field is identical with and without each, tested): the Shale Belt's tally buoy, the Ember Ring's mirror crucible, the Slag Fields' heap marker. The Freeport and the Glass Shoal already have four and six; none added there. Existing sprites only.
- **The Glass Shoal's hum is pitched at 432 Hz**, the pitch painted on the Ninth's beam, so the Shoal and the sanctum sound like one place. Its level was lowered until its loudest render (-33.7 dB peak) sat under the Freeport's loudest (-31.9 dB).
- **State variants never name the player**: Dory rescued or claimed, the kiln and the Kettle emptied, the Cinder and Drift lanes open, papers or Vess's column, the handshake caught then the lane filed, the Jackal towed or taken, a prize Jackal at the Freeport.
- **A test's stand-in moved.** `tests/unit/ambience.test.ts` used the Shale Belt as the sector with no ambient life; it now builds that silent sector itself (the Shale Belt with its entries and pool removed). The assertions are the same.
## 2026-12-23 — M7-WORLD-06 (Kepler batch): Kepler's living world and clue M4

Owner approved "living world phase D, the rest of the Reach in batches, plus the chapter 4 to 6 clues" (2026-12-23). This batch: Narrow Crossing and Crossing Customs, Helix Gate, Ore Crown and Crown Watch, and clue M4. Lead's choices, built; the owner may overrule:

- **M4's place:** the old survey camp (`landmark.surveyors-camp`), salvaged while 4.1 is under way; PIP reads its work log. **Fallback:** the `register` stage of 4.1 (every route passes it once), from the copy in Banda's deed file, when the camp was not salvaged. Once a save, derived from the existing `salvaged.` flag and 4.1 being active; no new state, save schema stays 37.
- **M4's words:** three plans for the same Meridian ring (the Gate of Record): the Union's public works, Helix's licensed network, the defunct third filer's salvage; then Helix asks for the Ninth Hour handshake log's timestamps (the "factions take notice, sparingly" beat, once). Voiced with the local Kokoro pipeline as M1 to M3 (two clips, one per reading).
- **Helix Gate's drafted board hails wired as text** on all twelve berths, the draft's words with a "Berth board: " label; a printed board is never voiced.
- **Kade's costly agreement:** no scene changed. The existing scenes already have Kade keep his word on every route; the world notices it after `crown.secure` (a Crown Watch exchange, a Helix Security radio line).
- **No new landmarks** in Kepler (18 already charted); no new art, no PixelLab, no paid service.
- **Narrow Crossing's radio is paced quieter** (`radioPace` 2: two thirds of chances silent); Helix Gate and Ore Crown keep the default.
- **Test changed (not weakened):** `tests/unit/ambience.test.ts` asserted Crown Watch has no board; Crown Watch now has one, so the same "no board where a station has no ambience" check runs on Crown Watch with its entries taken out of the content.

## 2026-12-23 — M7-WORLD-07: Pale's living world, clue M5 and the first made ship

Owner approved living world phase D (2026-12-23); this batch is Pale plus the chapter 5 clue. Lead's choices, built; the owner may overrule any of them:

- **Rill's sung hails are wired as drafted** (`narrative/passes/2026-12-10-station-batch-5-words.md`): text on each of Procession Watch's nine berths, "Rill (sung): “…”" and her after line "That one's free. The catchy ones cost." in the same hail, no voice, as Banda's, Varga's and Sorrel's. The draft's two musical lines are joined by a comma (a hail is one line in the log).
- **The berth hail limit is 160 characters, up from 120** (`src/content/load.ts`), because the drafted songs with the after line run to 139 and 144. Same as the sanctum and patrol hails; the log holds 600 and the toast shows the short form (34 at most). Raised rather than cutting the owner-facing draft.
- **Clue M5 sits on chapter 5.1's core stage**, told by PIP once a save: at the First Haul's bins (the stage's optional `cache`) if the core stage is still open, otherwise (the fallback) when the core stage completes and the bins were never salvaged. Worked out from the saved state and the batch's events (`paleClue` in `src/application/event-news.ts`), so no flag or save field (schema stays 37), and a reader after a load decides the same way. The two acts each happen once and exclude each other. An older save already past the core stage never hears it (as M1 to M3).
- **M5 has two first lines and one body**, so it always opens on what just happened (the bins, or the tag). Both voiced with the local Kokoro pipeline (`pipnews.pale-clue-bins`, `pipnews.pale-clue-tag`).
- **M5 does not say "manuscript".** The spoiler test keeps that word to M3's line; PIP says "the old text from the Armada" and moves it "out of mythology. Into unexplained." No quotation, author or age. It refers back to M1 to M3 only (not M4, which is another ticket).
- **The first made ship's beat is on 5.3's keep route only** (`FIRST_SHIP_KEPT`): PIP keeps the Kestrel's maintenance history (World Bible PR-07), with the previous owner's note from Brrk's first contact as the oldest entry. Told after Ivo's call; voiced (`pipnews.first-ship-kept`). Selling the hull has Ivo's line only.
- **Quiet places stay quiet:** the Tail Field and the Deep Core have three radio lines each, no board or talk, and a radio pace of two in three silent (Tail) and three in four (Core, the Armada's). Their sound pools are lower and sparser than Comet Approach's.
- **One new landmark** (`landmark.procession-watch.third-verse`, a retired Choir tender painted by every passage), placed where no rock ever stood (tested); no salvage. The Tail and the Core already have enough wrecks.
- **Ambient lines stay text** (CANON_LEDGER C8).
- **Test expectation changed (not weakened):** `tests/integration/foundry-port.test.ts` checked that a 121-character berth hail is refused; it now checks 161 is refused (naming the limit) and 160 loads. `tests/integration/procession-watch-port.test.ts` asserted no berth had a hail yet; it now asserts every berth has Rill's song, by berth kind, with no em or en dash.

## 2026-12-23 — M7-WORLD-08: phase D Nacre (Farwatch, the Nursery, the Silent Vault) and clue M6 (candidate)

Owner approved (2026-12-23) living world phase D in batches and the chapter 4 to 6 clues; this batch is Nacre and chapter 6. Lead's choices, built; the owner may overrule any of them:

- **Quill's drafted Farwatch hails go on all six berths, as text**, the way Banda's, Varga's and Sorrel's did. Two drafts were over the hail's 120 characters: cut, not the limit raised (the bay drops ", on the ring"; the standoff drops ", past the buoy" and "Broadside, "). The cradle line is word for word.
- **How much each place talks follows how many people are there.** Farwatch: a board (7 notices, 9 overheard) and 5 radio entries at the normal pace. The Nursery: 6 radio entries, two chances in three silent. The Silent Vault: 3 radio entries, four chances in five silent (quieter than the Armada and the Shoal, because the sector's own words are "no sound on any band"). Its sound pool is the lowest and sparsest of all (level 0.35, gaps 50 to 150 s).
- **One landmark, at Farwatch only:** the first reef chart (no salvage, empty space, the rock field identical with and without it, tested), on the Union solar-array sprite because the Lab's buoy sprite is counted. The Nursery (5) and the Vault (23) already have enough.
- **Clue M6 rides three required stages and nothing optional**: PIP as the Glassmother's stage closes (the same words on the hunt and the calm route), PIP as the Heart is reached, Quill as her research clearance closes Silent Vault. Each stage completes once on every path, so each part is told once a save. Nothing rides 6.4 (optional, and after the last required beat).
- **The fallback is in Quill's words:** her part restates the Glassmother evidence from Farwatch's own buoys, so a save that never heard PIP's first part still has it, and Journal > Messages keeps all three.
- **What the clue leaves open:** why the Glassmother answered, what the note means, what the candidate world is or where. It names no Earth, ancestry, seeding, prophecy, magic or "human", and refers to no chapter 4 or 5 clue (other tickets). Held to chapter 1's spoiler rule in `tests/unit/spoiler-gates.test.ts`. CANON_LEDGER: M6 PROPOSED.
- **Voices:** PIP's two parts rendered with the local Kokoro pipeline, as M1 to M3 (`pipnews.nacre-glass`, `pipnews.nacre-heart`; Whisper 6.2% and 9.6%); Quill's part is text, like Tikk's in M2 (CANON_LEDGER C8). Ambient lines and hails stay text.
- **Tests changed to the new truth (not weakened):** `tests/integration/farwatch-lab-port.test.ts` asserted that no berth had a hail (Quill's line was a draft); it now asserts each berth's exact hail. `tests/unit/pip-voice.test.ts` counts two more news lines.

## 2026-12-23 — M8-CAMPAIGN-PAPER: chapters 7 and 8 and the endings, the build plan (agent's choices, owner may overrule)

Owner, 2026-12-23: "keep going, finish it". The plan is `docs/design/campaign-ch7-8-2026-12.md`; it is paper only. These choices were made where the sources were silent or in conflict. Each stands unless the owner overrules it (alternatives in the paper's §6.1):

**Content structure**
- **D1:** sector ids `sector.red-meridian.*` and `sector.terminus.*`, not the paused WIP's `sector.meridian.*`.
- **D2:** no `content/war.json`. Pledges are flags set in dialogue, and branching goes through dialogue `entries`. One encounter id (`encounter.siege-flagship`) is armed with the opposing flagship.
- **D3:** Helix and charter pledges face the Red Wake's Siege Ark; Union and Red Wake pledges face Helix's Aegis.
- **D4:** a pledge gives +15 standing with its side and costs nothing elsewhere.
- **D5:** the allied wing is new state (save schema 38, `alliedWing`) on the escort ship model, not a zero-escrow expedition escort.

**Story and spoilers**
- **D6:** the relay's control-revision log is clue M7 and the truce's evidence; every relay route reads it.
- **D7:** the affinity choice at the relay is flavour only.
- **D8:** the reveal is split. The seeding is authenticated by Archivist-7 in 8.1; the human ancestry is proved in 8.2 from four sources (founding records, settlement provenance, an independent comparison, Archivist-7's testimony).
- **D9:** the spoiler test gains reveal points inside chapters 7 and 8 (flags `relay.read`, `heart.provenance`); no pattern is weakened.
- **D10:** the Guardian reuses the Glassmother system: parts for the hunt, pacify with emitters for the calm.

**Ships and buildings**
- **D11:** the capital voucher covers any capital (class C, 60% of the parts, all the assembly). The derelict route leaves it unspent, as the restricted shipyard credit.
- **D12:** the Worldbreaker plan is given in 8.3 in every ending, as well as being a 7.2 choice (owner 2026-12-10).
- **D13:** Meridian One is built at the player's shipyard from its plan.
- **D14:** the command center adds 6 command points; the gate relay makes lane jumps free.

**Endings and finale**
- **D15:** the endings' sizes. Open: buying about 3.6% cheaper, more friendly encounters. License: contracts +15%, coalition checkpoints. Seal: half the creature and machine encounters, slower raids in Nacre and Terminus, research contracts. Nothing closes.
- **D16:** sealing shuts the Heart's control layer only; the chamber stays open.
- **D17:** the finale's numbers come from state that already exists; no lifetime counters are added.
- **D18:** Mara's retrospective is a flag-picked, voiced line list in a new `content/finale.json`.

**Cast, places and scope**
- **D19:** Archivist-7 uses `species.ship-ai`, so what it is stays open.
- **D20:** Terminus has one station, the Choir's Gatewatch camp.
- **D21:** roles for the existing cast:
  - Zekk chairs the vote; Ivo runs the Long Slip; Brrk sells shares; Vess knows the derelicts;
  - Varga files the truce; Dory lives on Lantern Row; Prism guides the calm; Quill does the comparison.
- **D22:** both new systems get sequencer music themes. Recorded themes wait for an owner budget.
- **D23:** the side quests and the endgame (masterplan §11, §12) are a later ticket, T7, with its own paper.

**Process**
- **Art and voice:** everything is recipe- or code-built through `npm run art:compile`, with provenance records, candidate. Archivist-7's portrait is drawn by code (talk-frame precedent). Voices are local Kokoro renders.
- **Optional owner-budget items:** at most 18 generations (the paper's §3.4). Each has a working fallback, and none is requested.
- **Tickets:**
  - wave A in parallel: T1 rules and schema, T2 Red Meridian, T3 Terminus, T4 words, T5 finale screen;
  - wave B: T6 wires the six missions;
  - later: T7.
  
  The shared JSON files take one appended block per system. T2 merges before T3.
- **Owner questions (suggested answers used meanwhile):**
  1. the collapse cause in chapter 7 and the ancestry proof in chapter 8, as written (yes);
  2. Archivist-7 code-drawn with a local voice and a card first (yes);
  3. the endings' sizes (yes, tune after a play).

## 2026-12-23 — M8-FINALE-UI (T5): the final scene (agent's choices, owner may overrule)

Owner, 2026-12-23: "keep going, finish it". Ticket T5 of `docs/design/campaign-ch7-8-2026-12.md` (§4.3). Choices where the plan was silent:

| # | Choice | Alternative |
|---|---|---|
| F1 | Three cards (rock, fleet, numbers); the first two move on after 8 s or on Next; the numbers wait. Hear Mara and Back to the Reach sit on the numbers, Back to the Reach with the default focus | one long scrolling page; a timed reel with no waiting card |
| F2 | Skip goes to the numbers (and out of Mara), not straight back to the game, so the player always sees Back to the Reach and the choice to hear Mara; Escape skips, then closes | Skip closes the scene at once |
| F3 | Reduce motion keeps the same steps and timings and only stops the drift, bob, slide and fade | no auto-advance under Reduce motion |
| F4 | `finaleStats` takes the game content as well as the state (`finaleStats(content, state)`): capitals need the hull classes and codex entries need the catalogue | read everything from the state alone (not possible) |
| F5 | Codex entries counted: creatures scanned, peoples met, rocks read, ships known; languages and factions are always listed, so they are not counted. Places charted: every `seen.*` flag. Colonies: claims with a building standing | count the codex tabs as shown; count only landmarks |
| F6 | The fleet row draws every ship at the same whole device-pixel scale, so sizes compare (a capital dwarfs a Kestrel); it scrolls sideways when long | each ship scaled to its own box (would need fractional scaling) |
| F7 | `content/finale.json` also holds PIP's line over the rock and the ending sentences (all null now), so every word of the scene comes from content; the UI keeps only its button and heading labels | words in code |
| F8 | Retrospective conditions are `requires` (all set) and `unless` (none set), drawn only from the slot's flags in the plan's table; the opening and closing take none and both must exist once any line does; voice ids must be exactly `finale.mara-<id>` | free flag conditions (a typo would hide a line) |
| F9 | The ending is read from the `ending.*` flags in `src/application/finale.ts` (`finaleEnding`) until T1's `endingOf` (`src/domain/endings.ts`) merges; T6 switches it | wait for T1 |
| F10 | The replay entry is a Journal tab, Story, shown only once 8.3 is complete, with one row and Watch again; the overlay is reached through a module hook set by `installFinale` (no new field on the menu settings) | a row in Missions' DONE list; a new menu action through `src/ui/panels.ts` |
| F11 | Mara's portrait is still in the retrospective (her talk frames are not cycled) | the speaking portrait from the dialogue panel |
| F12 | The capture swaps in a stand-in 8.3 and test words in the browser only (Vite dev server, routed modules); the test words are the plan's quoted lines (PIP's, Mara's opening and closing) and lines that say they are tests | wait for T6 to capture |

Placeholder labels (narrative-writing skill, UI chrome, no em dashes): Next, Skip, Hear Mara, Back to the Reach, The fleet, Story, Watch again; stat labels Credits, Ships, Claims, Buildings, Missions, Places charted, Codex entries. No dialogue, PIP or Mara words were written.

## 2026-12-23 — M8-ENGINE (T1): where the built shapes differ from the paper's §5.1, and the smaller choices (agent's choices, owner may overrule)

Owner, 2026-12-23: "keep going, finish it". T1 of `docs/design/campaign-ch7-8-2026-12.md`. Each item below is the smallest change that made a §5.1 shape work; §5.1 now says "as built" beside each.

- **Wing content gains four fields.** `range` and `damageType`: the wing's guns fire through the escort code, which needs both (as escort offers have). `system`: so the engine knows "leaves outside Red Meridian" (reason `'sector'`, checked on the first step outside it, which also covers a save loaded elsewhere). `mission` (nullable): so it knows "leaves on completing 7.3" (reason `'mission'`). No `description` (nothing shows one). At most 16 wings. Rejected: deriving the system from the first join (needs extra state), leaving it to mission effects alone (a jump away would strand a wing in another system).
- **A wing wiped out is gone with no `WingLeft`.** The paper's three reasons are effect, sector and mission; the last `WingShipLost` already says it. The contact can send it again (a `join`).
- **A `leave` acts only on the wing named, if it is flying;** a `join` while another wing flies sends the first off with `'effect'`, then the new one joins. A repeated `join` of the same wing changes nothing (no refill).
- **A wing this build no longer has** (an old save, content removed) is dropped silently on the next step, as hired escorts are; the save loader refuses an unknown wing outright, so this only covers content changing under a running game.
- **Formation:** the wing flies a wider arrowhead behind you (110 + 60 per rank back, 60 + 40 per rank across) so it never sits in a hired escort's places. Cover adds to any escort's, under the one 600 permille cap; the covering ship is the healthiest of all flying wing and escort ships.
- **Arc bands keep one heading.** §2.8's "heading rotates" is authored as two or three arc bands with different headings and offsets (no new band motion). `quietWith` silences everything: no warning, sweep, burn, slow or tutorial hint.
- **Machine and checkpoint encounters.** A machine entry is hostile and sends only constructs (the old rule "random encounters send ordinary ships" now allows constructs in this kind only); clearing it may pay 0, as creatures may. A checkpoint is not hostile: no lineups, no find, `done: null`; it only announces at the ship, in space after the onboarding and not docked, in a conversation or busy. An entry with `requires` does not count toward the "every system has something" check (it may never fire).
- **Encounter weights under an ending** are `max(1, floor(weight × permille / 1000))`; with no ending they are the listed weights exactly, so the draw is unchanged.
- **The gate relay's free lane jump** still emits `LaneJumped` with `fuel: 0` (it is still a lane transit for news, music and missions). The gate card says "free while a gate relay stands" (UI wording, candidate).
- **Buy markup** is applied once, in `tradeBuyQuote` (`src/domain/trade.ts`), the single buy path for selectors, the Buy command, trade docks and fleet orders, plus fleet's own `unitBuyPrice` calls. At 1,120 the price is the old `ceil(ref × scarcity × 112 / 88)` exactly (same fraction).
- **Sealed raids** stretch `raidIntervalTicks` by 1.5 in Nacre and Terminus after the hunted-faction shortening (floor), and only when the factor is not 1,000.
- **Files outside the paper's T1 list touched** (each the smallest wiring): `src/domain/{trade,reputation,tutorial,world}.ts`, `src/application/{chapter5-views,defeat-view,event-news,selectors}.ts`, `src/audio/routing.ts` (the exhaustive event switch: a lost wing ship sounds as an escort's, join and leave are silent; a checkpoint opens comms), and the save-schema tests that pinned 37 (now 38, with `alliedWing` stripped where a test seals an older schema; no assertion weakened).
## 2026-12-23 — M8-WORDS: the words for chapters 7 and 8 (T4), departures from the plan

Owner, 2026-12-23: "keep going, finish it". Words in `narrative/passes/2026-12-23-campaign-ch7-8-words.md`, candidate;
the Archivist-7 card in `narrative/style/character-voices.md` goes to the owner before any of its lines are wired.
Taken where the plan was silent or could not be built as written; the owner can overrule any.

- **Two new flags for T6** (plan §5.1 allows a ticket to add an id if it records it and tells the lead):
  - `war.pledged`, set by each of the four pledge choices beside `pledge.<side>`;
  - `siege.standoff-over`, set by the 7.3 `standoff` stage's own effects.
  
  Why: the loader allows 8 entries a dialogue, one flag each and no negation. Without them Zekk's dialogue needs 14
  entries and Ivo's 10. Neither changes an objective, reward or route.
- **Entries over the plan's estimate:** Zekk's and Ivo's dialogues use all 8; the decision dialogue has four layout and
  four choose nodes with identical text, because the license choice adds +10 with the pledged side and a requirement
  cannot be negated. Each node keeps its own clip id; T6 may render one take and copy it.
- **Mara's retrospective has 10 slots, not "5–7 lines":** the plan's combined slots (the war: `pledge.*` and
  `siege.by-*`; the Heart: `guardian.*` and `affinity.*`) cannot be one line each with one flag per line, so each is
  split. The owner can drop the two added slots to get back to the plan's 8.
- **Proposed ids:** `GUARDIAN_NEWS` (`pipnews.heart-guardian`), PIP's "same words on both routes" as the Guardian's
  stage closes (plan §2.5 named no constant); `finale.pip-first-asteroid` for PIP's finale line; relay phase ids
  `pulse` and `second-pulse`; objective ids where the plan named none.
- **Words fitted to the data:** the war chest's coils are "arc coils" (`resource.shield-coil` is named Arc coil on
  screen); module rewards are "in your locker" (`giveModule`); 7.2's parts grant lands "in your colony's storage where
  there was room and your hold where there was not" (`giveStorage`).
- **Spoiler reading:** the spoiler test reads contact dialogues, any dialogue no mission names, and `content/finale.json`
  as chapter 1, and ambience at its `minChapter`. So the council, the decision, the Archive's and Quill's contact
  dialogues and the finale name no term from the list, even after their reveal points; every ambience entry carries a
  `minChapter`; the history words are in the M8 transmission, HEART_CLUE, the ending transmissions and one epilogue
  line. "Manuscript" appears nowhere (the test keeps it to clue M3): "the old text from the Armada". "Hydra" nowhere.
  T6 registers HEART_CLUE and ARCHIVE_CLUE in the test at their reveal points.
- **Clue lines at 50 words or fewer** (30 s of voice), stricter than the built clues.
- **Ambience:** one radio pace and one sound pool per sector, so the Charter Ring shares the Siege Line's (quietShare 2)
  and Gatewatch shares the Broken Gate's (quietShare 3); no hall-murmur cue (pools play only in open flight); the plan's
  two picket lines merged into one caption to leave room for one line per standoff route; the Broken Gate's lines say
  "heading held", not "pointing home", before reveal point M8.
- **Not filled here, left to their tickets:** the Worldbreaker's and Meridian One's hull texts (T6), wing names (T2;
  suggestions in the pass), Archivist-7's voice cast entry (T6, after the card is kept), the Homecoming choice in Mara's
  homecoming dialogue (T7).
## 2026-12-23 — M8-WORLD-RED: Red Meridian's world and art, T2 of the chapter 7 and 8 plan (agent's choices, owner may overrule)

Owner, 2026-12-23: "keep going, finish it" (relayed by the lead). Branch `m8-world-red` from the session branch (a60475c). Plan: `docs/design/campaign-ch7-8-2026-12.md` §3.1, §3.2, §3.4, §3.5, §5.1; what changed from §5.1 is listed there under "What T2 changed".

| Topic | Choice | Why |
|---|---|---|
| `gate.siege.terminus-lane` | not built; both halves go in when T3 merges | the loader refuses a gate whose far gate is missing |
| Meridian One plan extras | relic core 7 (6,650 Cr of the 6,854 cap) | exotic matter and phase matrices are T3's; the listed mix also broke the 20% cap. Revisit after T3 |
| Siege Ark `forge-broadside` | a heavy broadside, no plates | the loader keeps plates for creatures |
| Siege Ark `scuttle-crews` | escorts 2 missile raiders | one escort entry a phase, and a breaker is a boss |
| Aegis `battle-hulls` | a heavy energy broadside, no escorts; telegraph and banner reworded to match | every Helix ship is a patrol, and the loader refuses a patrol as an escort |
| Line relay | a static construct (speed 1, omni, 1 dps, no capture), 2 phases each launching 2 skirmishers | §2.8; the loader needs a weapon, so the relay's is the floor |
| The relay vault's look | a new optional `look` on vaults (seal, open seal, console sprites; default the Meridian ones), drawn by `syncNacre` | the relay vault must look like a Union relay and its buoys, not a Meridian seal |
| Den "weapons salvage" | no new good: circuits, power cores and shield coils wanted far past their stock (target 240/120/100 against stock 10/4/4) | the plan names no salvage resource; adding one would widen T2 |
| Random encounters | `system.red-meridian` added to `encounter.random.salvage` (one line in an existing entry) | the loader needs every built system to have an entry; the salvage entry's PIP lines already exist, so no new words. T6 adds raiders and distress as planned |
| Clearings | `clearing.siege.charter-waters` (1,000), `clearing.siege.relay-ground` (1,700, the vault's radius), `clearing.den.harbour` (950) | rocks otherwise sit on the port approaches and the relay's ground |
| Ore Crown | the new gate at (5300, -1500) moves no rock in any existing sector | checked by test against the content before the change |
| Charter Ring geometry | four pier berths west, the Muster Bay on the ring at bearing 340, the Long Slip south between Ivo's rails; dock reach 600 | widest hull (113) past the hull reach (470) |
| Den geometry | four harbour berths at x ±38 and ±114 (moved in from ±43 and ±129 so a Mule turning out of Berth 1 clears the horn), the Lookout at bearing 225, the Jaws across the harbour mouth; dock reach 560 | the turn out of the outer berths touched the horn |
| Atlas | the new big sprites, the tungsten rocks and the claim rock go on page 1; asteroid entries gained `atlasPage` | page 0 is full |
| Painted art | no dock backdrops for the Charter Ring and the Den, no item art for the four new goods; `tests/unit/illustrations.test.ts` lists exactly these as unpainted | §3.4's optional owner-budget items; PixelLab not used |
| Goods icons | four hand-authored 16x16 goods icons | the item list's plain icon is the fallback, and every good needs one |
| Music | `music.red-meridian` is a sequencer theme (no samples); `tests/unit/audio-samples.test.ts` now expects it without samples | D22 |
| Helix patrols | `enemy.helix.patrol-corvette` is in the Siege Line's threat; `tests/integration/kepler.test.ts` allows exactly that | §3.2 |
| A dormant system for the band test | `tests/integration/chapter5-mechanics.test.ts` uses Terminus (Red Meridian now has sectors) | when T3 builds Terminus no dormant system is left; that test then needs a made-up system |
| Filler clusters | `cluster.siege.north-scree`, `cluster.siege.south-drift`; `cluster.den.south-tailings`, `cluster.den.scrap-drift`; `cluster.graveyard.keel-scrap`, `.far-cradles`, `.range-spoil`, `.copper-tail`, `.west-slag`, `.east-slag` (30 to 34 plain rocks each) | the world rule that no point of a beacon net lies more than 2,800 from an authored place (`tests/integration/world-scale.test.ts`); the paper's places left the corners empty (up to 4,020) |
| Boss speeds | Siege Ark speed 56 (was 50 in the draft) and its ram run 45 ticks (was 30); Aegis speed 54 and its shield-wall phase at full speed (was 80%) | every hostile flying a hull must reach and engage a Kestrel flying a wide circle (`tests/integration/hostile-flight.test.ts`); both were slower than the Kestrel's circle |
| A ram opening | the hostile-flight test counts rams for a boss whose first phase is a ram (the Siege Ark must land more than one), shots for everyone else | a ram phase fires no guns by design; the test asked every flown hostile to shoot in its first phase |
| The line relay's accuracy | 80%, as every boss | `tests/unit/accuracy.test.ts` |
| The Siege Ark's look | the stolen Forge Ark keeps its Union Works violet and glints; `tests/unit/magitech-r2.test.ts` names it beside the Crownbreaker's stolen Leviathan | the paper reuses `hull.union.forge-ark` |
| The suns | each sector's sun is now its massive sky body (radius 84 to 110, cropped where it leaves the screen) | every sector needs a sky body at least 160 px across (`tests/unit/sky-body.test.ts`); the paper names sun, derelicts and dust only, so the sun grew instead of adding a planet |
| Atlas page lookup | the art build now returns `pageOf` (a recipe's page, else its rock family's); `tests/unit/art-pipeline.test.ts` uses it and checks the tungsten rocks are on page 1 | the test read recipe pages only and so put the new rocks on a full page 0 |
| Tests amended for the new content (none weakened) | resource count 36; the open systems list and Red Wake's price effect; the smelter's second recipe; the new stations' markets in four old-save migration tests (`withoutNewListings`, `sim.test.ts`); the set-piece validation test edits its own pushed entries (`at(-1)`), not index 1; three sectors in the world-scale size table | each was an exact list or count that new content changes |

## 2026-12-23 — M8-WORLD-TERMINUS: the Terminus world (agent's choices, owner may overrule)

Ticket T3 of `docs/design/campaign-ch7-8-2026-12.md`. Branch `m8-world-terminus` from the session branch (a60475c). World, ports, the Guardian, the vault, the art and one portrait; no missions, contacts, dialogue, ambience lines or voice.

**Ids changed from the plan's §5.1 (the smallest change each; §5.1 and §3.4 updated)**
- **Archivist-7's portrait** is `portrait.ship-ai.archivist-7.{neutral,answering}`, not `portrait.archivist-7.*`: portrait ids must be `portrait.<species>.<name>` (the loader), and Archivist-7 is `species.ship-ai` (D19), as PIP is.
- **The masts' sprite** is `station.meridian.vault-pylon`, the existing pylon (the plan wrote `station.vault-pylon`, which does not exist).
- **`gate.broken.meridian-lane` is held back.** It leads to T2's `gate.siege.terminus-lane`, which this branch does not have, and the loader requires every gate to lead back. Its place (-5600, -1200) is kept clear by `clearing.broken-gate.meridian-lane` (radius 200), so adding the gate at the merge moves no rock (a test proves it). The entry to add to the Broken Gate's `gates`, after the merge with T2: `{ "id": "gate.broken.meridian-lane", "name": "Meridian Lane", "x": -5600, "y": -1200, "fuel": 1, "to": { "sector": "sector.red-meridian.siege-line", "gate": "gate.siege.terminus-lane" } }`.

**New ids the plan did not name**
- `species.heart-guardian` (the Guardian and its vanes are animals, not people);
- sprites `station.archive-cache`, `station.archive-index`, `station.choir-buoy`, `station.terminus.gatewatch.horn`; icons `icon.res.exotic-matter.16`, `icon.res.phase-matrix.16`;
- landmarks `landmark.broken-gate.beacon-1` to `-4` (Rill's buoy chain on the lane into Gatewatch, which the plan names but gives no ids);
- `cluster.broken-gate.scorch`; clearings `clearing.broken-gate.{gatewatch,ring,meridian-lane}`, `clearing.archive.stacks`, `clearing.heart.arena`;
- berths `berth.gatewatch.tie-1` to `-4` (S, M), `berth.gatewatch.east-tether` (H), `berth.gatewatch.north-mooring` (C); glyphs Keel, Lamp, Weir on the Heart's stabilisers (sequence south-west, north, south-east).

**Numbers the plan left open**
- **The Guardian** (tuned in the real simulation with the balance pilots; `tests/unit/heart-guardian-fight.test.ts`): hull 18,000, shield 1,000, arc lance 3/4/6 dps by phase (scaled up by agitation: each standing emitter adds 60%, the plan's 600), ram 30, vanes 1,400, emitters 6,200 hull and 340 shield (below the Helix shield frigate's 360, as the Meridian beacon is: no part outshields the frigate). On a Helix Specter the hunt takes 6.7 minutes and the calm 7.4 (target 5-8, plan 6-8). A Bastion fit was tried too: its pilot cannot side-step the unbound charge and retreats repeatedly, so the Bastion is not the measured fit; the balance pass in T6 should look at slow heavies.
- **The ward's escorts:** two sentries, as the plan says. While all four vanes and three emitters stand, the wing (8) has room for one; the second launches once a part falls. No loader rule was added.
- **Spoils and reward:** 30 exotic matter (5,400 Cr) or 3 phase matrices (5,100 Cr), within the loader's third.
- **The gate relay** costs 12,000 Cr besides its materials (the plan gives none); no `travelPerk` (T1 adds the field).
- **The exotic cutter** is restricted at Gatewatch behind `unlock.heart-chamber` (the plan: "after 8.1"), any standing 100 also opens it.
- **Gatewatch:** no contracts yet (T6 writes the templates), no hangar, no berth hails (T4/T6 words); dock reach 500 (the tether's mouth is 446 out).
- **The random encounters' salvage entry** now lists `system.terminus`: the loader requires every built system to have an entry that can happen there. This edits an existing entry (one line), the smallest change; T6's `encounter.random.terminus-machine` can replace it. T2 needs the same line for Red Meridian, so the merge touches the same list.

**Tests extended (none weakened)**
- `tests/unit/illustrations.test.ts`: Gatewatch's backdrop and the two items are listed by name as waiting for an owner budget (plan §3.4); any other missing art still fails.
- `tests/unit/portraits.test.ts`: a face may be drawn by a listed script (`SCRIPT_PORTRAITS`) as well as cleaned from PixelLab; Archivist-7 joins the ready-for-content and talking lists; the registry counts grow by its six images.
- `tests/integration/stations.test.ts`: ten stations (with Gatewatch).

**Found by the full check, and fixed (M8-WORLD-TERMINUS, same day)**
- **The emitter's numbers** changed from 5,000 hull and 1,500 shield to 6,200 and 340: no part may carry more shield than the Helix shield frigate (`kepler.test.ts`). Both fights stay in range (hunt 6.7, calm 7.4 minutes).
- **Relic fragments outside Nacre:** the plan puts relic rock at the Broken Gate and the Archive (§3.3); M6 had made Nacre the only source. The Nacre test now names Terminus's Meridian ruins as the second source (the masterplan's "rare ruins") and still checks every other system has none; no station outside Nacre stocks more than six (Gatewatch's relic fragments 10 to 6). Biomass and chitin stay Nacre's only.
- **Empty space:** every point of a sector's beacon net must lie within 2,800 of an authored place. Five named rock clusters fill the gaps, their rocks taken from each sector's open field (the totals are unchanged): `cluster.broken-gate.spoil-heap` ("Spoil heap", the rock the Choir cleared out of Gatewatch's approaches), `cluster.archive.{spilled-cells,fallen-shelving,loose-slabs}`, `cluster.heart.wall-{ne,se,sw,nw}` (the chamber's black walls in its corners).
- **A sky body in every sector:** each Terminus sky now has the masterplan's eclipsed white star (a `meridian-pale` sun behind a dark disc, radius 84 to 100).
- **Humstone violet is humstone's only:** exotic rock's pockets use `quor-violet`, not the humstone ramp. Gatewatch draws its own humstone (a route stone on the mast head); the Choir buoy's lamp and the gate relay's cell carry the R5 Magitech layer; the Terminus Meridian works (the ring, the Archive's pieces, the Heart's core and emitter) carry none, as the Meridian works always have.
- **Tests that list content** were extended with the new entries, each with a comment (none loosened): the open systems on the Reach map, the resource and module counts, the stations without a shipyard (Gatewatch has no hangar), the atlas pages (page 2), the background count, the sectors' sizes (Terminus is built at its authored size, not doubled from an older one), the stations added since old saves (their markets fill in on load), the Silent Vault's gates (the Terminus Lane), the Nacre-removed fixture (Terminus goes with it, since its only way in is through Nacre). Recorded region music for Terminus waits for an owner budget (plan §3.4), so the audio test names `system.terminus` as playing its sequencer theme meanwhile, as the illustrations test names the waiting pictures.

## 2026-12-23 — M8-WORLD merge: Red Meridian (T2) and Terminus (T3) together (agent's choices, owner may overrule)

The merge of `m8-world-terminus` into the session branch after `m8-world-red` (both from a60475c). Plan: `docs/design/campaign-ch7-8-2026-12.md` §3.1, §3.5, §5.1 ("What the T2 and T3 merge did").

| Topic | Choice | Why |
|---|---|---|
| Shared content lists | each list keeps Red Meridian's block first, then Terminus's (sectors, resources, recipes, buildings, enemies, vaults, audio, asteroid recipes); checked against a structural three-way merge of the JSON | both tickets appended one block to the same lists from the same base |
| The lane between the systems | `gate.siege.terminus-lane` (Siege Line, 6000, **-300**, fuel 1, requires `unlock.terminus`, "The last lane. Its coordinates are behind the Siege Line (chapter 7).") and `gate.broken.meridian-lane` (Broken Gate, -5600, -1200, fuel 1, no lock) | §3.1; the Siege Line's half is 100 north of the plan's -400 because a large rock (`asteroid.512`) lay on the plan's spot and T2 kept no clearing there: a gate there would have moved it and re-rolled every later rock in the sector. At -300 no rock moves in either sector (`tests/integration/terminus-world.test.ts`) |
| Salvage encounter | `encounter.random.salvage` lists `system.red-meridian` and `system.terminus` | each ticket added its own system to the same line |
| Meridian One's extras | exotic matter 12, phase matrix 1, relic core 3 (6,710 Cr of the 6,854 cap), replacing T2's relic core 7 | the mix T2 recorded for after T3; §3.5's 40/6/10 is over the loader's 20% cap |
| The dormant band test | `tests/integration/chapter5-mechanics.test.ts` adds a made-up unbuilt system (`system.test.unbuilt`) and checks every shipped system has sectors | no system is left without sectors |
| The gate relay's travel perk | still off (`travelPerk` false, loaded by T1's default); T3's test now checks false and that the JSON does not author it | T1 merged before T3; T6 authors the perk (§5.3) |
| Tests that list content | true merged counts: resources 32 + 4 + 2, stations 9 + 2 + 1, backgrounds 18 + 3 + 3, portraits 255 + 6 (talk frames 146 + 4); open systems end Red Meridian, Terminus; old-save market helpers skip the Charter Ring, the Den and Gatewatch; the unpainted and sequencer-theme lists name both systems' items | each was an exact list or count; none loosened |
| The course planner | with every lock open, Dock Nine to the Silent Vault is now fewer jumps through Red Meridian and the Broken Gate; `tests/integration/nacre.test.ts` checks the route through Pale with every lock but `unlock.terminus` open, and the route through the Terminus Lane once it opens; its no-rock-moved test drops the Siege Line's half of the lane with Terminus | the planner counts jumps first; the old test passed no flags, so it ignored locks |
| Generated files | `art/recipes/expected-hashes.json` from `npm run art:compile -- --update-hashes` (every sprite hash equals its branch's; only the atlas pages repacked), the review sheets from `npm run art:review` | not hand-picked |

## 2026-12-23 — M8-CAMPAIGN-CH7 (T6a): chapter 7 as built, where it differs from the paper's §5.1, and the smaller choices (agent's choices, owner may overrule)

Ticket T6a of `docs/design/campaign-ch7-8-2026-12.md` (§2.1-2.3, §2.7, §5.1): missions 7.1-7.3, their dialogues and transmissions word for word from `narrative/passes/2026-12-23-campaign-ch7-8-words.md`, the Red Meridian contacts, wings, ambience, clue M7 and the voices. 7.3's completion is exactly §5.1's (credits 30,000, `unlock.terminus`, `unlock.late-manufacturers`, `dialogue.pip.chapter-seven`), so T6b (chapter 8) can rely on it.

| Topic | Choice | Why |
|---|---|---|
| Sections and shares (7.2) | Ivo's `sections` and Brrk's `buy` give the chosen capital at the Charter Ring with `giveHull` price 0 and a new effect `spendVoucher` (`voucher.capital-promise`), not `contractHull` (§2.2, §5.1) | `contractHull` also charges the class C bill from the hold (the voucher pays only 60% of the parts), so the player would need the sections and most of a capital's bill; the words say the capital is landed or bought outright. The derelict route still leaves the voucher unspent |
| `spendVoucher` | new effect; the loader refuses one that spends a voucher no effect grants | the smallest way to hand the promise in when no yard job runs |
| A node pays once: the first choice with effects | `ResolveChoice` used to record a node as paid on any choice, so "Not yet" at Ivo's promise or Brrk's shares (or "goodbye" before a pledge) lost the paying choice for good. Now a choice without effects keeps the node open; the paying choice is recorded over it. Repeat visits and replays still change nothing | found by `chapter7.test.ts`: the chapter's pay-later choices (sections, shares, pledges, the convoy, evidence) could not work otherwise. Older content with the same shape (Brrk's leads, Ivo's registration) now also pays when the player asked a question first, which reads as the intent |
| `repeatable` choices | a choice may be marked `repeatable: true` and pays each time; the loader allows only flags, a wing or a convoy on one. The four muster choices are repeatable | §2.7: "a lost wing rejoins from the same contact" |
| One encounter id, two enemies | the standoff brief arms `encounter.siege-flagship` with `enemy.helix.aegis` (Union or Red Wake pledge) or `enemy.red-wake.siege-ark` (Helix or charter); the loader now lets the same id be armed with a different `enemy` elsewhere (every other field must match) and checks surrender rules for each enemy | §2.3's pledge-to-flagship mapping with one id, so the standoff objectives name one encounter |
| Balance (§2.7, §2.8) | Siege Ark hull 5,600 to 12,000. Wing damage per second: claim guard 10, lance 10, prize crews 11, free captains 8 (cover, hull and shield as T2 set). `chapter7.test.ts`'s pilot (the v37 Jackal, repaired, nearest hostile first, retreats below 30% and comes back repaired) wins each flagship with its wing in: Union/Aegis 6.9 min, Helix/Ark 5.4, Red Wake/Aegis 5.6, charter/Ark 5.8; alone it does not win either inside 14 minutes | the 5-8 minute window; the plan's "about 1.4× Crownbreaker" Ark fell in about 2.5 minutes with a wing |
| The relay's log | `landmark.siege-line.relay-log` moved from 2300, -1100 to 200, 2200 | the words place the drive "drifting by Lantern Row" |
| Markets | the Charter Ring (target 300, stock 60) and the Den (200, 30) list alloy plates | 7.1's chest sells 40 alloy plates at the pledged side's station; the Ring and the Den had none |
| Contract briefs | `contract.template.charter-war-supply` ("War supply") and `contract.template.den-salvage` ("Prize parts"), both `requires` `meridian.charter`; the two briefs are mine | the pass has no brief for them; candidate words for the next narrative pass |
| Command centre | `commandPoints` 6; its description now says "Adds 6 command points while it stands: room for one more capital" | §5.3; the text named no number |
| Ambience | 41 entries from the pass's tables; five held for T6b because their gates use chapter 8 flags the loader cannot see yet (`ambience.charter-ring.notice.licensed-lanes`, `notice.public-reading`, `charter-ring.sealed`, `charter-ring.radio.coalition-desk`, `den.summary`) | the loader refuses a flag no content sets |
| Sound pools | the Den's pool uses a new `ambient.prize-chain` in place of the pass's `ambient.chain-clank` (Freeport's), and the Graveyard's new `ambient.hulk-groan` and `ambient.plate-tick` in place of `ambient.hull-creak` and `ambient.hull-tick` (the Broken Armada's) | the phase D rule (`world-05-life`, `world-08-life` tests): no place shares a cue with another |
| Zekk's council (chapter 8 nodes) | the `council`, `council-done` and `after` nodes are in `dialogue.zekk.charter-ring`, but `transmission dialogue.reach.council` is left off `council/hear` and `council-done/again` | that dialogue is T6b's; T6b adds the effect |
| Clue M7 | `RELAY_CLUE` in `src/application/event-news.ts`, told when the relay stage closes (every route), toast and voice 40 s later (after PIP's log transmission), logged at once; voiced as `pipnews.relay-log` | the clue pattern as built (derived from state, once per save) |
| Spoiler gates | `tests/unit/spoiler-gates.test.ts` gains reveal points: a table of (name, flag, mission, stage, chapter); M7 is `relay.read` at 7.3's relay stage. Mission text and dialogue are dated by stage, so the relay's words count from M7 | one small table T6b can extend with M8 |
| 7.2 route flags | no `capital.by-*` flags (not in §5.1); the route taken is in `MissionRouteTaken` | §5.1's flag table |
| Commission (7.2) | the objective is "any ship a fleet order". A capital parked at the Charter Ring has no trade route (no margin between the Ring and the Den), so it needs the Ring's cutting laser (take it out, fit, park) for a mining order; the Leviathan has no mining slot, so a Leviathan owner at the Ring orders another ship. The test builds the Leviathan at Dock Nine (a haul from the home claim) | recorded, not changed; a playtest question for the owner |

**Tests updated with true values (none weakened):** `red-meridian-world.test.ts` (contacts inside the sectors; the command centre's 6 points; the rock test strips chapter 7's content), `allied-wing.test.ts` (the four shipped wings), `pip-voice.test.ts` (one more news line), `chapter6.test.ts` (6.3 now also queues Zekk's call and starts 7.1), `nacre.test.ts` (without Nacre, 7.1's need for the Silent Vault goes too), `world-08-life.test.ts` (Nacre's ambience block is followed only by Red Meridian's 41 entries), `m8-engine-rules.test.ts` (the shipped templates that need a flag are the two Red Meridian ones; the one shipped building with command points is the command centre, 6).

## 2026-12-23 — M8-CAMPAIGN T6b: chapter 8, the endings and the finale's words (agent's choices, owner may overrule)

Owner, 2026-12-23: "keep going, finish it". Ticket T6 of `docs/design/campaign-ch7-8-2026-12.md`, the chapter 8 half (T6a builds chapter 7 in parallel). Branch `m8-campaign-ch8`. Every word is the pass's (`narrative/passes/2026-12-23-campaign-ch7-8-words.md`) except the rows marked "new words". Where the build differs from the contract table (§5.1) or the plan was silent:

| # | Choice | Why / alternative |
|---|---|---|
| C1 | 8.1 requires `mission.ch6.silent-vault` and `unlock.terminus`, a stand-in for `mission.ch7.siege-line` (T6a's) | the loader refuses a `requires` naming an unknown mission; at the merge, swap to `mission.ch7.siege-line` (one line) and add the e2e from 7.3 | *Done at the M8-CAMPAIGN merge (below).*
| C2 | 8.3's council objective (`hear`, flag `reach.council-heard`) has no `at`: Zekk's contact (`contact.zekk-charter`) is T6a's; the tests send `dialogue.reach.council` by effect | a flag objective at an unknown contact fails the loader; at the merge, add `at: contact.zekk-charter` | *Done at the M8-CAMPAIGN merge (below).*
| C3 | Payouts on their own nodes: Auntie Ool's `renting` (takes 3 relic cores, 2 phase matrices and 12,000 Cr once); the decision's `entered-open`, `entered-license-<pledge>` (+10 standing with the pledged faction) and `entered-seal` | the engine pays a node once, on its first answer; a paying choice must carry the same `requires` as the payment |
| C4 | The Guardian's encounter (`encounter.heart-guardian`) is armed by the power stage's effects, not 8.2's start | the plan: "the Guardian sleeps until the third console"; armed at start it fought the player at the first console |
| C5 | A `supply` stage ("Stabilise the Heart", objective `bring`, carry 2 phase matrices; the pass's objective text) before `stabilize` (carry `matrices` + reach `core`) | `reach` latches: a pilot towed off the core after touching it had the stage finish later without matrices aboard |
| C6 | Phase matrices for 8.1 and 8.2: Gatewatch sells 2, the Archive's two caches give 1 each (with 2 relic cores each), the lab makes more | markets do not restock over time; this is enough for one route without a lab |
| C7 | Heart Chamber arcs: three bands (`band.terminus.heart-arcs`, `-b`, `-c`) a third of a turn apart, quiet with `ending.seal` | one arc band covers one heading; the plan's "arcs sweeping the chamber" needs three. Band description is new words |
| C8 | The gate relay's travel perk: `travelPerk: true` on `building.industry.gate-relay`; lane fuel is 0 while one stands | §5.3 |
| C9 | `HEART_CLUE` fires on the first close of `dialogue.archivist.heart-record` (sent by the stabilise stage), not at the stage itself | the clue should follow the words that carry it |
| C10 | `finaleEnding` is gone; `src/application/finale.ts` reads `endingOf` (`src/domain/endings.ts`) | F9 |
| C11 | Retrospective: ten slots (opening, crown, first-ship, glassmother, war, war-end, heart, affinity, ending, closing), first match per slot; 24 finale lines in `audio/voice/finale/lines.json` from `tools/voice/finale-lines.ts` | the pass's table |
| C12 | Archivist-7 voiced as a human-group preset (cast group 9 to 10), candidate while the owner reads the voice card | the card is with the owner |
| C13 | Ambience: 28 entries (Gatewatch notices, overheard and radio; the ring's and the Archive's radio; 12 epilogue lines across the Reach gated on `heart.provenance`, the ending lines on their `ending.*` flag; the one Earth line, `ambience.epilogue.open-reading`, at specialist tier); seven new sound cues (`ambient.held-tone`, `lantern-tick`, `mast-static`, `page-tick`, `stack-hum`, `core-drone`, `arc-crackle`); the Archive's pool at level 0.35 | pools may not share cues (M7-WORLD-08); the vault must stay the quietest place |
| C14 | Radio recency (`recentlyHeard` in `src/application/ambience.ts`) counts only lines whose gates are open | an epilogue line gated shut beside a sector's radio raised the repeat limit and broke the armada pacing |
| C15 | The spoiler test now has reveal points: Earth, ancestry, "second humanity", "original homeworld" and "Meridian were human" are forbidden before `heart.provenance` wherever it can be set (mission parts, dialogues by `appearsWith`, ambience gates) | the brief: keyed to `heart.provenance`, fails on a planted Earth line in 8.1 |
| C16 | New words (candidate): Gatewatch's berth hails, three contract briefs (`gatewatch-relic`, `gatewatch-research`, `farwatch-heart-survey`), the two random encounters' PIP lines, Meridian One's hull description, two `lockedText` edits in the shipyard, the band name and description | the pass has none for these surfaces |
| C17 | `contract.template.charter-war-supply` and `contract.template.den-salvage` (§5.1) are chapter 7's and left to T6a | scope |
| C18 | Tests that listed content now list chapter 8's too, each an exact list: bands (Pale's four and the three arcs), contract templates with `requires`, random encounters with `requires`, the one travel perk, Terminus contacts, Farwatch's four templates, Archivist-7 out of the portraits "ready" list; the no-rock-moved test drops chapter 8's missions and Terminus's ambience with Terminus; `hud-text`'s setup carries the goods of a second carry objective in the same stage | none loosened |
| C19 | Balance note, not changed: the Guardian fights over the core's heat (4 per second within 260); a pilot who does not keep out of it retreats often. The rock-free balance test does not model the heat | for the owner and the balance pass |
| C20 | The five chapter 7 lines T6a held for chapter 8's flags (`ambience.charter-ring.notice.licensed-lanes`, `.notice.public-reading`, `.sealed`, `.radio.coalition-desk`, `ambience.den.summary`) are wired here from the pass, on `ending.license`, `ending.open`, `ending.seal`, `ending.license` and `heart.provenance` | T6a's handoff |
| C21 | Not done here, for the merge: Zekk's `council/hear` and `council-done/again` (in T6a's `dialogue.zekk.charter-ring`) send `transmission dialogue.reach.council` (`again` marked `repeatable: true`, T6a's flag, or it sends once); the M8 reveal point goes into T6a's `REVEAL_POINTS` as `{ name: 'M8', flag: 'heart.provenance', mission: 'mission.ch8.heart-chamber', stage: 'stabilize', chapter: 8.5 }` with the Earth terms on it | the file and the table exist only on the lead branch; adding them here would collide | *Done at the M8-CAMPAIGN merge (below).*

## 2026-12-23 — M8-CAMPAIGN merge: chapter 7 (T6a) and chapter 8 (T6b) together (agent's choices, owner may overrule)

`git merge --no-ff m8-campaign-ch8` into the session branch, which already held T6a (cda7bdc). Both halves are kept in full; T6b's follow-ups C1, C2 and C21 are done here.

| Topic | Choice | Why |
|---|---|---|
| Conflicts in content and audio indexes | every list in `content/{missions,ambience,audio,contracts}.json`, `audio/voice/clean/index.json` and `audio/voice/pip/lines.json` was a pure append on both sides (checked item by item against the merge base: no shared item changed, no id on both sides); chapter 7's entries first, then chapter 8's | nothing to choose; the clip index stays sorted |
| C1 | 8.1 requires `mission.ch7.siege-line` and keeps `unlock.terminus` (7.3's reward; the lane's own lock) | the plan's §5.1; `unlock.terminus` keeps 8.1 behind the lane even for an edited save |
| C2 | 8.3's `hear` objective is `at: contact.zekk-charter` | the contact exists (T6a); the HUD and navigation point at Zekk |
| C21.1 | `council/hear` and `council-done/again` send `transmission dialogue.reach.council`; `again` is `repeatable`; `hear` is not (it pays once and the council is queued until heard) | T6a's loader allowed only flags, wings and convoys on a repeatable choice; it now also allows `transmission` (queues a conversation, never twice at once, pays nothing). Unit test in `tests/unit/dialogue-payout.test.ts` |
| C21.2 Spoiler gates | T6a's reveal-point table with M8 `{ heart.provenance, 8.2 stabilize, 8.5 }`; the five Earth and ancestry terms are chapter M8; `pipnews.heart-record` at 8.5. T6b's per-term `reveal` flags are folded into the table: a mission that starts after a point (requires its flag, or a mission holding or after it) reads at it, so 8.3 reads at 8.5 and 8.1 (after 7.3) at 8; a dialogue opened only by a contact that appears with the point's flag reads at it; route effects read with their stage's effects | one mechanism instead of two |
| Spoiler gates, reward text | a mission's `rewardText` now reads at its start, not with its rewards (T6a put it with the rewards) | the Journal shows it while the mission is active; stricter |
| Spoiler gates, ambience | an ambient entry whose gate holds `heart.provenance` reads at 8.5 whatever its `minChapter` (T6b's test had a `minChapter: 7` entry with the flag fail); the test now asserts it passes, and that `minChapter: 8` alone or the M7 flag alone still fails | the flag can only be set in 8.2, so such a line cannot show earlier; the table's rule |
| C21.3 | T6b's guessed chapter 7 ambience prefixes (`charter-ring`, `siege-line`, `den`, `forge-graveyard`) match the real ids; `world-08-life` now checks the true block: 41 Red Meridian entries, then 33 chapter 8 ones (Terminus, the epilogue, and the five held Charter Ring and Den lines, each present once) | the real content |
| Test setups | `chapter8.test.ts` starts with chapters 1-7 complete and the flags chapter 7's stages leave (charter vote, a Union pledge, the relay read by its log, the truce, the debrief); `endings.test.ts` with chapters 1-7 complete; `red-meridian-world` and `nacre` (which drop a system) drop chapter 8's need for it with it | 8.1 now needs 7.3 |
| Shared test drivers | `tests/integration/campaign-helpers.ts` holds chapter 7's drivers (from `chapter7.test.ts`) and chapter 8's scan, console, Guardian, cache and stabilise drivers (from `chapter8.test.ts`); both tests import them unchanged; `commission` now also reports the module purchase and the captain's fee as events | `whole-story.test.ts` reuses them |
| Whole-story route | the charter route through chapter 7 (no shot), then at the Charter Ring a Helix Bastion (72,000 Cr) fitted as chapter 8's calm fit from the Jackal's modules, the save's spare ion cannon, the Ring's shop and Gatewatch's; 8.1 by rent, 8.2 by the calm, 8.3 to the licence (and the open Reach from the same decision) | the save's Jackal (two guns) could not calm the Guardian in 16 minutes, tried with its own fit and with two ion cannons; the Guardian is balanced for a Specter-class fit (`heart-guardian-fight.test.ts`). For the balance pass: a player who reaches 8.2 in a medium hull meets a wall; the Ring sells the Bastion and Dock Nine the Specter |
| Phase matrices on the calm route | the calm's own reward (the Guardian's `pacify.reward`, 3 phase matrices, T3) covers the stabilise, so that run needs no Archive cache; the test takes the caches only when short (the hunt route) | as designed; recorded because `chapter8.test.ts`'s calm run takes the caches anyway |

## 2026-12-24 — M8-ENDGAME-PLAN: side quests and the endgame, the build plan (agent's choices, owner may overrule)

Owner, via the lead: "Yeah, let's go to the next portion that you think." The plan is `docs/design/endgame-side-quests-2026-12.md` (ticket T7 of the chapter 7 and 8 plan); it is paper only, and the save schema stays 38 until ticket E1a. These choices were made where the sources were silent or in conflict. Each stands unless the owner overrules it (alternatives in the paper's §14).

**Scope**
- **E1:** all sixteen masterplan side quests are planned (Part II §12.4 and v1.1 §7 require them; the chapter 7 and 8 plan's T7 block named only four). The four late ones, Broken Oath, Fleet of One, Ghost in the Gate and Homecoming, and the endgame are planned at full depth and built first; the twelve earlier ones at card depth, built in wave C. Owner question 1 confirms the order.
- **E13:** v1.1 §10's homecoming celebration, radio montage and ship exhibition (masterplan scope not built by the finale) are folded into Homecoming.
- v1.0 §2's mastery tracks (NEXT M4-03) are a different system from §12's mastery goals and stay out; so do v1.1's 60 extra scenarios and 12 event patterns, and a general reset of every unique site.

**Side quests**
- **E2:** every side quest starts by itself into a lead stage (new stage field `lead`), listed under Leads in the Journal (three shown by default) and never pinned automatically. Each giver has its own quest contact appearing with `side.<key>.lead`, so no existing dialogue (several are at the 8-entry cap) or voice clip changes. Homecoming extends `dialogue.mara.homecoming`.
- **E3:** no new speakers; every line is spoken by carded, voiced cast. Broken Oath adds a Dory contact at the Siege Line because her Lantern Row contact has left.
- **E14:** Ghost in the Gate's log tells the Broken Gate's last cycle (its keeper held it open for one late ship that never arrived) and answers no OPEN item; owner question 2.
- **E15:** Fleet of One's "heavy hull recovery discount" is a standing specialist (half tow fees, 25% fewer parts and less time for heavy restorations). The Iron Vigil (the range hulk) is towed in damaged (`giveHull.conditionPermille`) and restored at your yard.
- Only the four late quests change with the ending, and only in their lines.

**Endgame**
- **E4:** electives reuse the mission stage machinery with their own progress slot; tiers 1 to 5 are chosen before entry; §12's challenge runs (maximum threat, fixed loadout, escort-only, pacifist, low-cost) are conditions on electives, each adding pay; a broken condition drops only its bonus.
- **E5, E6:** eight electives a save (seven shared, one per ending in Terminus); endings shape elective rewards in `src/domain/endings.ts` (open goods ×1.25, license credits ×1.15, seal relic cores ×1.5).
- **E7, E8:** six legacy blueprints that can be built forever: five restored at Archivist-7 in order for rising relic costs, the sixth (the legacy core) from Ghost in the Gate. Module plans are built at your yard (new `QueueModule`).
- **E9, E10:** mastery counts from the update in any chapter (toasts start with the charter). Collector counts the hulls in content (34; half is 17). The six relic sites are Meridian ruins off the main path (deep scans); the six specimens are the non-boss Farwatch entries.
- **E11, E12:** mastery rewards are titles, decals, standing discounts (through new `content/specialists.json`) and code-drawn home monuments, never combat power. Liveries are runtime ramp swaps of compiled sprites.
- **E16:** one save bump, 38 to 39: the legacy record (turnover, throughput, hulls owned and their source), electives, pilot title and decal, ship liveries, trade-route profit; fixture from the whole-story route.
- No PixelLab: everything is code- or recipe-drawn; at most eight optional painted images are listed for the owner (question 3), each with a working fallback.

## 2026-12-24 — M8-SIDE-WORDS-1 (W2a): the words for side quests 1.4 to 3.5 (agent's choices, owner may overrule)

Owner, via the lead: "Yeah, let's go to the next portion that you think." Ticket W2a of
`docs/design/endgame-side-quests-2026-12.md`; words in `narrative/passes/2026-12-24-side-quests-1-words.md`, candidate,
nothing wired. Choices made where the plan was silent or could not work as written; C1 wires them unless the lead or the
owner overrules.

| Topic | Choice | Why |
|---|---|---|
| Debt of Steel's goods | **24 copper wire** (`resource.copper-wire`) in place of 12 circuits (`resource.circuit`) in the `source` and `deliver` objectives; C1 adds copper wire to Dock Nine's market for the `buy` route | a chapter 2 player can neither make circuits (assembler licence at 5.1) nor buy them (only Farwatch Lab, the Den and Gatewatch sell them); copper wire is refinery work from chapter 1, and 24 × 23 is about 12 × 47 at reference prices. If circuits are kept, seven lines change (listed in the pass) |
| A Quiet Crossing's delivery | sell the 4 bell crates at **Crown Watch** (`station.kepler.crown-watch`), not Crossing Customs; the smuggle run ends at the Ore Crown Gate | smuggling past Helix corvettes and then selling at the Helix customs post contradicts itself; Crown Watch is "the far side of Narrow Crossing" and a Union buyer fits a Helix restriction |
| New dialogue flags | `side.last-shift.logs-returned`, `side.last-shift.logs-sold` (route objectives); `side.better-beam.tested` (the `hot` stage's effects); `side.better-beam.cool`, `.hot` (flavour beside `.verdict`); `side.debt-of-steel.sourced` (the `source` stage's effects); `side.name-on-hull.read` (the choice that reports the names) | plan §9 allows per-quest `side.<key>.<word>` flags; dialogue entries read flags only, and none of these changes an objective, reward or route |
| Ivo's `dialogue.ivo.debt-of-steel-thanks` | sent when 2.5 completes | the plan named the id, not the moment; the Union's refinery credit is part of the rewards |
| Names that become canon | Agnes Tull (the miner, then the fleet foreman); the Other Sock (sister of the Odd Socks), painted Fresh Start and Not Stolen; livery `livery.registry` named "Odd Pair"; module names Cargo rack Mk II, Foundry beam, Quiet drive; specialist names "Agnes Tull, mining foreman" and "Freeport registry tow desk" | PROPOSED rows in `CANON_LEDGER.md` §7. W1 also lists specialist names; if both wrote these two, the lead keeps one pair |
| Hull for A Name on the Hull | suggested `hull.union.mule` | her sister ship, the Odd Socks, is drawn as a Mule; C1 chooses (plan §3.5) |
| Spoiler gate | every text held to chapter 1 (no term at all) | the spoiler test reads contact dialogues as chapter 1 until B1's extension; these quests never touch the mystery |
## 2026-12-24 — M8-SIDE-WORDS-2: words for side quests 4.4 to 6.6 (agent's choices, owner may overrule)

Ticket W2b of `docs/design/endgame-side-quests-2026-12.md`. Words: `narrative/passes/2026-12-24-side-quests-2-words.md`
(candidate). These choices were made where the plan was silent; every id the plan names in §9 is used exactly.

**New ids (proposed to the lead and C2)**
- `dialogue.auntie-ool.cold-storage-home`, a one-node transmission sent by Cold Storage's `in-time` route: the giver
  contact leaves with `side.cold-storage.done`, so without it the player who wins the race hears nothing while the late
  player gets a debrief.
- `side.nursery-song.followed`, set by the `follow` stage's effects, so Ink's report has a flag to open on;
  `side.nursery-song.reported` names the desk flag the plan left unnamed.
- `side.empty-convoy.chasing`, set by the chase choice, so Achterberg can repeat where the buyers are.
- Objective ids in the mission tables (`accept`, `salvage`, `ledgers-buy`, `pod-a`, `case-a` and so on) are proposals.
- Rook's `dialogue.rook.empty-convoy-records` is sent by the `inspect` stage's effects (the plan gave no moment).
- A proposed expedition event at 480 s (text only) warns two minutes before the tail turns; a proposed toast for the
  pacifist `StageReset` ("A kill in the Nursery: count restarts").

**Story choices**
- The Empty Convoy is a resale fraud on Achterberg's own survey code, which he had broadcast on his beacon (his card:
  secrets printed on a beacon are not secrets). Not the Red Wake (chapter 4 already cleared them of one convoy) and not
  a Helix clerk. The buyers are a registered reseller, Clean Receipt.
- The ledger route is written honestly around Helix's restricted list: the test purchase needs a permit or Helix's
  trust. During 4.3 most players hold neither (Rook's dialogue then sells no permit; 4.3's rewards grant it), so the
  chase route is the open one until then. If the lead prefers, 4.4 can require 4.3 instead (plan change, not made).
- One Rock, Two Flags: the third filing lapsed by the dark-for-a-day rule Banda names at Crown Watch; both flags are
  right by their own clock (the Union's runs nine seconds slow by Helix's account, "traditional" by its own). The
  defunct company is named only as "a company that no longer exists"; mystery thread M4 untouched.
- Cold Storage: the winter stock is mostly wool (Auntie's scarf from chapter 5); pods in the Rime Veil, by the Xenon
  Drifts and in the Plume; the tender is unnamed, not the Third Verse.
- The Long Tail: fragments named for the Choir's verses (The Cold Bit, Everyone Claps Here, Key Change), placed past
  Brief Optimism, by the lost Choir buoy and in the Glitter Wake.
- Song of the Nursery: the schools spawn on a reef where spore rays spawn, under their guard; the Nursery has no spore
  ray today, so C2 adds one with the school. Ink's words avoid "spawning reef", Quill's name for the reef near Farwatch.
- The Collector's Eye: the specimens are tuned stones that together play a scale; the hunters' cases lie by the
  toppled pylon; Farwatch Lab bought three from a salvor. The relic scanner's on-screen name: "Collector's eye".
- Prism's chapter 8 line ("a coward with excellent hearing") is not reused in a chapter 6 side quest.
- Ambience: none written, as plan §5.3 lists none for these six quests.
## 2026-12-24 — W1 M8-ENDGAME-WORDS: the late quests' and the endgame's words (agent's choices, owner may overrule)

Owner, via the lead: "Yeah, let's go to the next portion that you think." The words are in `narrative/passes/2026-12-24-endgame-late-words.md` (candidate, nothing wired). The plan's §12 suggested answers are in use: all sixteen side quests, these four first; Ghost in the Gate may tell the Broken Gate's last cycle; art stays code-drawn, so no line needs a new picture.

| Choice | Decision | Why |
|---|---|---|
| W1.1 Mara's toast | New `contact.mara-party` ("Mara Venn · Second Opinion", same place and sprite, appears with `side.homecoming.party`, never leaves) with new `dialogue.mara.homecoming-party` (entries: done, then each ending); `contact.mara-homecoming` gains `leavesWith: side.homecoming.party`; the toast objective is at `contact.mara-party` | an entry tests one flag; the toast needs the party and the ending. Fallback: a toast node in `mara.homecoming` with no ending line |
| W1.2 Dory's ending line | New transmission `dialogue.dory.broken-oath-home`, sent by 7.4's rewards, entries `ending.open` and `ending.license`; its start node serves the seal and "no decision yet" | the same one-flag rule; the plan gives the seal "no change" |
| W1.3 Endings in the ghost log and Ivo's call | The ghost log's ending line opens the log, not closes it; Ivo's `fleet-of-one-home` start node serves the seal and "no decision yet" | entries choose only the opening node |
| W1.4 Archive restores | New flags `legacy.restore-1` to `legacy.restore-5`, set by each restore choice; six entries ahead of the existing two (eight of eight), the sixth an "all restored" node | to offer the next plan in order and a closing state |
| W1.5 Kade at the party | Suggested: always, with an uninvited start node (and nodes for the ledger route, a Red Wake pledge, the capture) | a contact appears on one flag; the plan's "by-ledger or pledged" needs a new flag set by both |
| W1.6 Ghost in the Gate's canon | Three sources read as one account; the keeper's hand is three orders ("Hold open. Hold open. Hold past tolerance."); the log states that the keeper and the ship's origin are not in the record; PIP leaves the transponder on. PROPOSED CANON_LEDGER row | owner question 2 within §2.3's limits; answers no M8 OPEN item |
| W1.7 The ghost's vault | Console glyphs are the song's words (Ask, Ask again, Hold) on masts out of compass order | Rill's song becomes the solution; the deep scan reads which mast holds which word |
| W1.8 One extra ambience line | `ambience.forge-graveyard.radio.target-gone` after the tow; the existing range line gains `notFlags: side.fleet-of-one.lead` | the payoff for the hulk's `hideWith`; B1 may drop it |
| W1.9 UI words | Labels and refusals for Leads, the exhibition, the elective board, conditions, the Charter page, pilot pickers and module jobs are offered in the pass | U1's and U2's tests need worded refusals; saves a second words pass |
| W1.10 W2a's overlap | Words for `specialist.last-shift-foreman`, `specialist.registry-tow-desk` and `livery.registry` are suggestions; W2a's win | those belong to W2a's quests |
| W1.11 Coolant at the Charter Ring | Not decided here: the Ring's market has no coolant today; Kade's line and 7.4's objective sell it there. B1 adds coolant to the Ring's market or moves the objective and the two lines | reported, not worked around in the words |
## 2026-12-24 — M8-ENDGAME E1a: endgame state and save schema 39, as built (agent's choices, owner may overrule)

Ticket E1a of `docs/design/endgame-side-quests-2026-12.md` (§8.2, §8.3, §9 "Code contracts", §10). Branch `m8-endgame-state` from the session branch (aa28f60). Code, schema and three empty content files: no shipped content uses any of it yet, and a save with none of the new things plays exactly as before (the record is the only new state that moves). Where the build differs from the plan, or the plan was silent:

**Files outside the ticket's owned list (each a small, needed edit)**
- `src/domain/world.ts`: `landmarkShown` and the filter in `presentLandmarks` (the one place landmarks are taken as present), so salvage, rescue pick-up, targeting, deep scans and towing all follow visibility. `src/render/flight-scene.ts` hides the sprite and the map's signal mark; `src/domain/contracts.ts` does not offer a survey of a hidden landmark. Rescue hand-over (`src/domain/rescue.ts`) is untouched: an item already in the hold can still be handed in.
- `src/domain/stats.ts`: `powerBonus` summed into `powerBudget` (the budget lives there).
- `src/domain/world-step.ts`: one call, `stepMastery`, at the end of `stepWorld` (E1b's file; the plan says the record is updated "in commands and steps").
- `src/domain/new-game.ts`, `src/domain/pilot.ts`, `src/domain/encounters.ts` (`parkHull`): the new fields on a new game, the default pilot and a parked hull.
- `src/domain/endings.ts`: `electiveRewardPermille` (§8.2's row; E1b reads it).
- `src/domain/colony.ts` untouched: see restoration time below.
- `src/content/bundled.ts` and `tests/integration/helpers.ts` (`rawContent`): read the three new files.
- Tests and tools that build a parked ship, a fleet job or a pilot by hand gained `livery`, `profit`, `title` and `decal`; schema pins 38 → 39; the old-save equality tests leave the schema 39 fields out as they already left out each later field (`withoutEndgameRecord` in `tests/integration/helpers.ts` beside `withoutHostileFlight`). No assertion was loosened. `brokerage` takes `content` first (five callers).

**Choices**
- **Restoration time** (specialist `restoreTime`): a yard job's length is a content rule read without the state (`jobTicks` is called from the colony step and the save check), so a restoration-time specialist gives the job a **head start** (`restoreHeadStart`: its progress begins at the ticks it saves) instead of a shorter length. The quote shows the shorter time; nothing new is saved; a later unlock never takes a running job past done.
- **Specialist maths:** `specialistPermille` multiplies the unlocked effects of a kind in content order with rounding at each step, floor 500. Costs round up (`discounted`), yields round down (`boosted`); at 1000 the original number is returned unchanged. Class-bound effects read the hull's class: the wreck's (tow), the parked ship's (restoration), the hull's (hangar price, assembly of a hull plan); module plans' assembly reads only effects for every class. Fuel is `resource.fuel-cell` bought at a market (the gross before the fee); brokerage is reduced after standing.
- **Module jobs:** a yard job of kind `module` keeps the module id in the job's `hull` field and the module plan id in `plan` (so schema 39 adds no job field: "none to migrate"); no voucher; delivered with no berth needed, as `module-instance.<n>` like every other module. Module plans are `content/shipyard.json` `modules` (none yet; B2). A module plan's id may not equal a hull plan's. Refusals use the contract's names `plan-unknown` and `yard-missing`; any other reason is `yard-blocked` with the quote's sentence (as `QueueHull`). The colony sheet still labels a module job as a restoration until U2 gives it a row (no module plan ships, so no player can see one).
- **Mastery latching:** every part (derived ones too) latches its flag `mastery.<goal>.<part>` the first time it is met, so a goal never comes undone (a route standing down, a hull sold). Before `charter.endgame` nothing is said; the first step with the charter set latches what is due and says it once in `MasterySummary` (empty: nothing said), marked by a new flag **`mastery.summary`** (new id, not in §9). This also covers saves already past the charter (the v38 finale fixture): one summary on their first step, never a burst of part toasts. With no goals in content nothing latches and no flag is set.
- **Throughput:** one counter for the whole game, measured against the first `throughput` part's `units` (100 by default). Minutes close on online ticks only (`stepWorld` and commands); closed-game catch-up never calls the hook and does not move the clock, so a minute spans active play and offline batches never count. A minute with nothing (or after a long pause in play) breaks the streak.
- **Turnover** counts hold sales (`Sold`), fleet sales, trade-dock sales, whole rocks, contract pay and **drone sales** (`DroneSold`, goods sold by drones: "credits received for goods"); not ship sales, mission or elective rewards, purchases.
- **Hull record:** first acquisition only (bought, built, restored, contracted, captured from `ShipCaptured` and `EnemySurrendered`, recovered, granted when a hull was parked, given); a new game records its first hull as `start`; migration records the flown and parked hulls as `before-v39`; a hull held that no event named is recorded as `granted` (a safety net, so the record never misses one).
- **Collector `known`** is computed in the domain (`hullsKnown`): hulls owned now or ever, plus every hull for sale at a station whose market you remember. The Codex's `hullKnown` in `src/application/menu-views.ts` is the same rule without the record; U1 can switch it to the domain one.
- **Explorer `systems`** needs every sector that has a landmark (24 today, as the plan counts) to have a shown landmark deep-scanned; `relic-sites` and `catalogue` read `relicSites` and `specimens` (both empty until B2, and an empty list is never done).
- **Fleet `tier-five`** reads the elective record's `bestTier` and the elective's tags through a structural read of `content.electives` until E1b adds the typed map; `two-fronts` is the `electiveWon` kind with `params.elective`.
- **Pacifist stage:** its sectors are its `reach` objectives' sectors and the sectors of the contacts its `flag` objectives name (`stageSectors`); the loader refuses a pacifist stage that names none. Any `EnemyDestroyed` in the step while the pilot is in one of them resets the stage (counts and latches) and says `StageReset`; live objectives (a flag still set) latch again at once.
- **Lead stage at run time:** a mission on its lead stage is never chosen by the pin fallback when the pinned mission completes (`onLead`); the player can still pin it by hand.
- **Looks on load:** a livery, title or decal this build does not know is put back to the standard paint or none, never refused (as an unknown pilot face falls back). `livery.standard` is valid with no cosmetics content; listed, it may have no lock and no swaps. `SetLivery` needs to be docked, for the flown ship or one parked at that station; `SetTitle` and `SetDecal` work anywhere. Setting the same look again succeeds and says nothing. `SetPilot` keeps the title and decal.
- **Save checks (schema 39):** shapes for every new field (ids `livery.*`, `title.*`, `decal.*`, `elective.*`; an elective run's conditions once each and only chosen ones broken; a record whose wins are at most its runs, first clears at most the best tier); content checks: the throughput minute not in the future, record hulls this build knows, profit only on trade routes, an elective run not started in the future, module jobs naming a known plan and its module. The record is not required to hold every hull held (hand-built test saves would fail; the safety net fills it on the next step).
- **Deferred:** the migration test's "Homecoming's lead appears on load" needs `mission.ch8.homecoming`, which B1 adds; the test is B1's to add. The charter's selectors (`src/application/charter-views.ts`) are U1's.
- **Disk:** the session's disk was full for a while; deleting old scratch copies was refused by the permission check and was not worked around (the lead freed space).

## 2026-12-24 — M8-ENDGAME U2: the elective board and its neighbours, as built (agent's choices, owner may overrule)

Ticket U2 M8-ENDGAME-UI-BOARD of `docs/design/endgame-side-quests-2026-12.md` (§4.2, §4.3, §4.5, §3.7, §9, §10). Branch `m8-endgame-ui-board` from the session branch (6b3f686). UI and read-only selectors: no domain, content or save change.

**Binding to E1b (merged in with the session branch, fcbf6c1)**
- U2 was built before E1b was in its base, against a mirror of E1b's contract (checked then against E1b's tree on 37,632 choices). With E1b merged the mirror is **deleted**: `src/application/elective-views.ts` calls E1b's `boardElectives`, `conditionsOffered`, `electiveQuote` and `electiveRunView` on the typed `content.electives` / `content.electiveRules`, and Start and Abandon send E1b's `StartElective { elective, tier, option, conditions }` and `AbandonElective`. No rule is re-derived in U2; what is left is words and layout.
- **Words stay W1's:** `refusalText` maps a command refusal to W1's sentence by code, except `elective-condition` (three cases in E1b) and the `{reason}` ones, which show the command's own sentence; a locked elective's reason is worded from what it lacks (board, story, claims).
- **Proposed optional fields** for B2's content: **`board`** (the board's one line; W1 wrote one per elective; the summary when absent) and **`lockedText`** (W1's "Needs two claims" for Two Fronts; a reason is composed when absent). E1b's `ElectiveDef` has neither; the board reads them when present.
- **HUD objective:** E1b's `electiveRunView.next` (its `short`, else its text), else the stage's text: once the leading route's objective is done the box shows the stage's own line.
- **A run whose elective left content** shows no box (E1b's view is null; E1b ends such a run itself).
- `fit-locked` and `guns-locked` now read W1's words everywhere they show: `PanelHost.run` passes every panel command's refusal through `refusalText` (`CommandResultLike` gained an optional `code`), and the flight controls' refusal toasts in `src/app/main.ts` do the same. `refusalText` returns the command's own sentence for any code W1 has no words for, so no other refusal changes.

**Files outside U2's owned list (small, needed edits)**
- `src/ui/panels.ts`: the Charter tab in `STATION_TABS` (before People), `stationTabs(…, charter)`, the coach context, and leaving the tab when it stops being shown.
- `src/ui/colony-sheet.ts`: one line, the module plans in the yard (`moduleRows`).
- `src/app/main.ts`: `hud.setElective(electiveHud(…))` each frame, the Abandon callback, and the flight controls' refusal toasts through `refusalText`.
- `src/ui/icons.ts`: `drawSprite` takes an optional last pass over the drawn pixels (the livery repaint); nothing else changes for its callers.
- `src/ui/station.ts`: the Hangar's ship picture is `liveryPicture` (the plain picture for the standard paint).
- `src/application/event-news.ts`: the ModuleManufactured toast (W1's) and its category (trade).
- `src/application/chapter5-views.ts`: a module job's label "Building {module}" and no "waiting for a free berth" for it (a module needs none), fixed at the source rather than over it in the UI.
- New: `src/ui/electives.css`; `tests/unit/elective-fixtures.ts` (test content: five electives with W1's words as E1b's `ElectiveDef`, the §4.3 tiers, A1's three liveries with W1's names, two module plans); `tests/unit/elective-board-flow.test.ts`.

**Choices**
- The board is a Station tab ("Charter", W1's label), not a hub page: it is docked work like Jobs, and §4.2 puts the board at Dock Nine and the stations.
- The run's HUD box sits under the objective and moves with the HUD's boxes (`BOX_IDS`); a broken condition is said once per run as a toast (keyed by run, start tick and condition).
- Livery picker: chips with a two-colour swatch each (body and trim: the middle tone of the ramps the livery paints `steel` and `industrial-ochre` with), and the Hangar's ship picture painted in the livery worn, by A1's own `liverySwaps`, `liveryTable` and `repaint` over the drawn sprite (render-only, read from content's swaps, else A1's defaults while content's are empty). No live preview of a livery not yet worn: the swatch shows it. Each chip's lock is the dry run of `setLivery` (the command's own rule); parked elsewhere and not docked say so in the command's words. Hidden with fewer than two liveries.
- Price history reads `knownPrices` (the market's selector) for every remembered station, this one included, sorted by good name.
- Module plans read `moduleQuote` (the command's quote); hidden when content has none; collapsed behind "Show plans" as the hull plans are.
- The ModuleManufactured toast (W1: "{module} built. It's in your locker.") is added (Z1's leftover, taken with the lead's go-ahead).
- The "broken" toast shows its first sentence ("Low cost broken") like every toast (`toastShort`), the whole line in the toast's title and label: on the phone the whole line was cut ("the ru…").
- U2's Station > Charter page function is `electiveBoardPage` (U1's Journal > Charter has `charterPage`).

**Words written for U2 (candidate, plain UI; the rest is W1's verbatim)**
- Board: "Tier", "Option", "CONDITIONS", "Running now", "Maximum threat runs at tier 5.", the lock reason "pick it at its station board or at Dock Nine", "Another run is under way: {name}, tier {tier}.", "Your record: {runs} run(s), {wins} won · best tier {best}" (one run, two runs), "Your record: not run yet"; a lock reason "it needs {n} claims, and you hold {m}" / "its part of the story is still ahead"; an option "Needs your claim at {site}".
- Facts' sentences: "{a} to {b} min"; "Enemy hulls ×{h} · damage ×{d} · {n} extra escort(s) each fight · haul ×{x}"; "A {class} hull, {dps} sustained damage · yours: {class}, {dps}"; the Pay line "{credits} Cr + {good} {n}, …"; Place "{sector}, {system}" (several systems: one pair per sector, joined by " · ").
- HUD: "T{n}"; "Keep the run" (the confirm's close button, for screen readers).
- Price history: "Price history", "Back to the market", "PRICES YOU HAVE SEEN", "Tap a good to see what every station paid and asked when you were last there.", "No prices remembered yet. Every market you dock at is written down here.", "Helix's price log: the last prices you saw at each station. They have moved since.", "Last seen at {n} stations" / "at 1 station"; columns Station, Paid, Asked, Stock, Seen.
- Yard: "Module plans: {ready} ready of {n} · to your locker", "Show plans"/"Hide plans" (as the hull plans), "Building {module}".
- Narrative pass: plain UI words, no voice; checked for em dashes (none), the watchlist and fit in the real boxes at both sizes (captures). Jokes: none (UI). Owner review: not yet.

**Verification**
- `tests/unit/elective-views.test.ts` (15 tests: the board against the quote for 5 tiers × 16 condition sets × 2 electives, U2's quote equal to E1b's, the worked 53,130 Cr example, refusals in E1b's order and W1's words, SetLivery and QueueModule against their commands, a frozen state unchanged) and `tests/unit/elective-board-flow.test.ts` (4 tests: board → StartElective → run box → Low cost broken by a purchase → AbandonElective; a won run paying the board's Pay line and goods, first clear once; the fixed-loadout refusal; the module toast) pass. `npm run check` and `npm run build`: see STATUS.
- Browser: `tools/qa/m8-endgame-ui-board-capture.ts`, `docs/testing/evidence/m8-endgame-ui-board/` (phone 844x390 touch and PC 1280x720; all checks pass). Not `npm run qa:capture`.

## 2026-12-24 — M8-POLISH-01: the Guardian's balance, Ivo's war chest, voice takes, words and the handoff capture (agent's choices, owner may overrule)

Owner's goal for the Guardian (as given with the ticket): a reasonably fitted medium hull at the end of chapter 7 hunts and calms it in about 5 to 9 minutes, a heavy or capital ship faster, and it stays a real fight.

| Topic | Choice | Why |
|---|---|---|
| Guardian levers | hull 18,000 → 10,000, shield 1,000 → 800, arc lance 3/4/6 → 2/3/5 dps, agitation 600 → 300 per emitter, ward wall 400 / 15 s / 20% → 250 / 20 s / 30%, vanes 1,400 → 1,000, emitters 6,200 → 3,600 (`content/enemies.json`) | the Jackal never left phase 1 in 16 minutes by either route; the hunt's levers (hull, shield, dps, vanes, wall) and the calm's (emitters, agitation) each had to move to bring both routes to 5-9 minutes |
| Escorts | one ward sentry instead of two (deviation from T3's two) | two sentries re-launched on every return drove a medium hull off for good (the Jackal never cleared phase 1); one keeps the escort beat |
| Rejected | agitation kept at 600 with the lower dps; two sentries; hull 11,000 to 12,000 | at 600 the Jackal fails the hunt; two sentries as above; hull 11,000 to 12,000 behaved like a cliff in the trials (in one trial at 11,000 the Jackal's hunt ran 20 minutes with 9 retreats), not robust |
| Measured by ship (minutes, hunt / calm; before → after) | the save's Jackal with its spare ion cannon on the main mount: fails / fails → 7.6 (one retreat) / 6.3; its own fit with no ion: 7.4 / 6.1; Helix Tern: fails / 12.0 → 5.3 / 6.0; Wasp hunt: fails → 6.7; Specter: 6.5 / 7.3 → 3.3 / 4.9 (open space 6.7 / 7.4 → 3.3 / 4.9); Mothership: 5.8 / 5.8 → 3.3 / 4.2; Vela Needle: wins neither inside 9 (6 retreats in 20 minutes) | `tests/integration/guardian-balance.test.ts` (real chamber, the chapter 8 test's careful pilots) and `tests/unit/heart-guardian-fight.test.ts` |
| Careless pilot | not tuned for: a pilot who stays in the core's heat (4 per second within 260, unchanged) still loses the Jackal's hunt; lowering the heat to 2 did not save it, so it stays at 4 | the heat is the chamber's lesson (T6b C19); the HUD and the arcs' banner warn of it. Owner may want it gentler |
| Whole story test | flies the save's Jackal (spare ion on `extra-2`) to the calm; the Helix Bastion purchase is gone | proves the goal on the real save rather than a bought capital |
| Ivo's war chest | change the words, not the stock: page 2 adds "Buy the plates here at the Ring. Crown Watch can't spare forty of its own. That is why the chest goes there." | Crown Watch stocks 20 plates, the Charter Ring 60; raising Crown Watch's stock would let a captain buy and sell 40 at one counter. Crown Watch's ambience after 4.2 has plate on the shelves, so "can't spare" is true where "never has plate" is not. Clip 15.3 s, Whisper 14.6% (numbers matched) |
| Noted, not changed | the Den stocks 30 alloy plates, under the Red Wake chest's 40 (the Ring's 60 covers it) | outside this ticket's finding; for the owner |
| Voice takes | the 18 worst chapter 7 and 8 clips re-rendered with local Kokoro on new seeds (`cast.json` `reseed`, recorded per clip), words unchanged; best of seeds 3 to 7 by Whisper, numbers matched; `zekk-charter-ring.filed` kept its old take | no spelling, sentence split or speed change was needed. Median 31.0% → 14.6% (mean 14.3%); raw mean 72.6% → 19.4%; the three loops gone. Table in `audio/provenance/voice.m5-voice-03.md` |
| Mara's takes | `mara-crown-ceasefire` and `mara-ship-kept` sound alike on every seed 3 to 7 and unlike T6b's seed-less take | not explained; kept the best (29% and 15%) |
| Words | the pass `narrative/passes/2026-12-24-polish-01-words.md`: three Gatewatch tie-up hails, two contract briefs, the checkpoint's PIP line (re-rendered, 8.8 s, Whisper 4.2%), the Heart arcs' description, "command center" spelling, the chapter 8 shipyard and Meridian One texts | all candidate; no canon or ledger row moved |
| Handoff capture | `tools/qa/m8-campaign-ch8-capture.ts` checks the 7.3 → 8.1 handoff in the rules and shoots it from saved states one step apart (debrief page, the HUD after it, PIP's note, Ool's call); `QA_OUT` sets the output folder | a live run through 7.3's standoff in the browser is minutes of scripted flight; the rules check proves the same transition. Evidence `docs/testing/evidence/m8-polish-01/` |
## 2026-12-24 — M8-ENDGAME A1: liveries, decals, monuments, icons and party lights as built (agent's choices, owner may overrule)

Ticket A1 of `docs/design/endgame-side-quests-2026-12.md` (§4.4, §4.5, §6.1, §10), branch `m8-endgame-art`. Art and render only; no `src/domain` change, the save schema stays 38. Everything is code- or recipe-built by `npm run art:compile`; no PixelLab or other generator. All of it is candidate.

**Where the art lives**
- Monuments are `station`-kind recipes in a new recipe folder `art/recipes/monuments/` (lit like stations, at most 48 px, ids `monument.<name>`, checked by the build). Decals are drawn by a script, `tools/art/decals.ts`, like the bespoke creatures, with a provenance file per decal. Decals, monuments and the four icons all go on atlas page 1, so page 0 (`sprites.png`, its light data and frames) does not move.
- Each decal comes in three cuts, 9, 7 and 5 px (`decal.<goal>`, `.small`, `.tiny`). Slim and small hulls have no flat 9 px patch of plating clear of their kits, so the seat file stores the cut that fits. The planner's rules: the box and a 1 px ring round it are hull; no utility or mining anchor or slot point within 2 px; no lamp (emission anchor), gem (magic ramps) or glowing pixel (a glow ramp's top tone) under it; every module variant paints those pixels the same; inside the ship-life core where any box of that cut can be (else anywhere, with the decal moving with its part). Outline-coloured panel lines inside the box are allowed. Result: 28 hulls at 9 px, Burro, Lantern and Reliquary at 7, Needle, Pipit and Gnat at 5.

**Liveries**
- A livery is a ramp-to-ramp swap applied by the renderer to the flown ship's look (atlas frame, pose frame, composed ship-life pose or damage look), never a compiled sheet per livery (plan E12). Its light data moves with it (each pixel's slot code goes to the same tone of the new ramp), so the sector's star lights it in whole steps along its new ramp.
- Kept by every livery: space-navy (outlines and dark panels), the glow ramps (glass, lamps, engines), coolant-teal, hazard-red and the magic ramps. A swap maps only between ramps of the same length. All 15 body ramps the 34 hulls use are named in each livery, so every livery changes every hull; commonly paired ramps go to different targets so two-tone hulls stay two-tone.
- Founder: grey and pale bodies to vela-alloy, coloured trim to industrial-ochre (Dock Nine's pale hulls and gold). Ragline: bodies to ragline-rust, trim to dark helix-gunmetal. Registry: bodies to eidu-ribbon sea-green, trim to vela-alloy.
- The standard livery with no decal is the look itself (no copy, no cost), so nothing changes for a player before E1a and B2 land. Dressed looks are cached (at most 96, least recently shown dropped) and removed on scene shutdown.

**The seam to E1a and B2**
- The renderer reads `state.livery`, `state.pilot.decal`, `state.flags` and `state.legacy.hulls` structurally (missing fields read as the standard livery, no decal and the flown and hangar hulls), and `content.cosmetics` when it exists (array or Map); until then its own tables (`LIVERIES`, `DECALS`, `MONUMENTS`) stand in. B2 copies those tables into `content/cosmetics.json`. Recorded in the plan's §9 "A1 as built".
- `art/style/palette.json` and `art/recipes/decals/seats.json` are imported into `src/render` as JSON (like `src/content/bundled.ts` imports content), so the game and the art tools read the same palette and seats.
- A QA preview, `?e2e=1&livery=<id>&decal=<id>`, shows a livery and a decal without a save, so the capture can show them before schema 39. It is ignored without `e2e=1` and never written to the state.

**Monuments**
- Slots 0 and 2 to 5 stand on a shallow arc below the home rock (44 px apart, clear of the rock and its sockets). The plan's Collector shows "your rarest owned hull at 1x", and the rarest is often a capital ship hundreds of pixels long, so slot 1 is a pad east of the rock, sized to the hull it carries, with the hull at 1x resting on the plinth's `stand` anchor. Rarest: largest class (C, H, M, S), then highest price, then id.

**Party lights**
- While `side.homecoming.party` is set and `side.homecoming.done` is not, every Dock Nine lamp, every other lamp of its guide chases and a garland of 25 along the bays' lip burn in six palette colours (hazard red, ochre, teal, violet, green, brass) with phase-offset chase patterns; Reduce motion holds them lit. The port's own lamps are unchanged.

**Review**
- `npm run art:review` also writes `art/review/endgame-candidates.png`: the four liveries on three hulls of each class and on the Kestrel's ship-life parts, at 1x, 2x and 4x; every decal cut; every hull with a decal on its seat; the monuments and the Collector carrying a hull; the icons beside the icons they were drawn from.

## 2026-12-24 — M8-ENDGAME E1b: the elective runtime, as built (agent's choices, owner may overrule)

Ticket E1b of `docs/design/endgame-side-quests-2026-12.md` (§4.3, §8.1, §9, §10). Branch `m8-endgame-electives` from the session branch (6b3f686). Code and an empty-but-valid `content/electives.json` only: no shipped elective exists until B2, so nothing a player sees changes. The command and selector contract for U2 and the content schema for B2 are in the plan's §9 "as built (E1b)" note.

**Files outside the ticket's owned list (each a small, needed edit)**
- `src/domain/content-types.ts`: the typed `Content.electives` map and `Content.electiveRules`, with `ElectiveDef`, `ElectiveOptionDef`, `ElectivePiecesDef`, `ElectiveTierDef`, `ElectiveRulesDef`, `ElectiveTag`.
- `src/domain/mastery.ts`: `tierWin` reads the typed map (E1a's structural read removed). `tests/unit/mastery.test.ts`: its hand-built electives map is cast to the typed map (type only; the test is unchanged).
- `src/domain/combat.ts`: the tier's scaling at the damage sites (`strikeHostile`'s five callers and the turret volley take `electiveTaken`; the lead's and the wing's guns `electiveWeapon`; rams `electiveBlow`); `launchEscorts` adds the tier's extra escorts; `gunsLive` is false under escort-only. Scaling could not live in the spawn alone: the save check refuses an enemy whose hull is above its def's, so a tougher hull is taken as a smaller share of each hit (damage × 1000 / hull permille, at least 1), which is the same number of hits.
- `src/domain/commands.ts` outside the two elective cases: `fit-locked` refuses `BuyModule`, `Install`, `Uninstall`, `OpenExtraSpot` and `SwitchShip` under fixed loadout; `guns-locked` refuses `SetFiring` (to start firing), `LaunchMissiles`, `StartCharge` and `ReleaseCharge` under escort-only; `applyCommand` calls `stepElective` after missions with the credits the command itself spent.
- `src/content/bundled.ts`, `tests/integration/helpers.ts` (`rawContent`): read `content/electives.json`.
- `src/domain/missions.ts`: the stage evaluator split into `countStage`, `pacifistReset`, `judgeStage`, `completeStage` and `nextObjectiveOf` (taking a stage, a progress and an owner id), so missions and electives share it; `advanceMission` and `stepMissions` are rewritten on them with the same behaviour and event order (every existing mission test passes unchanged).
- `src/domain/encounters.ts`: `withdrawEncounter` (take an armed encounter off the board with no outcome).
- `src/application/event-news.ts`: the "Done: ..." objective news looked a mission up with `!`, which would have thrown on an elective's objective; it now looks in missions, then electives.

**Choices**
- **Tiers in content:** the five tier rows, the first-clear permille, the condition bonuses and the low-cost allowance (`lowCostPerTier`, 1,000) live in `content/electives.json`, shipped with the plan's draft numbers; with the file absent the same drafts apply (`ELECTIVE_RULE_DEFAULTS`). The loader also refuses a tier paying an unknown good and tier credits that fall as the tier rises.
- **Schema additions to §9's row:** `escort` (the enemy the tier's extra escorts fly; else the phase's own escorts, else the encounter's enemy when it is no boss), `startEffects` (what arms its pieces at the start), and an option's effects apply as their stage begins (stage 0's at the start, after the start effects).
- **An elective acts only on itself (loader):** every elective requires `charter.endgame`; effects only from a short list (flag, encounter, standDown, convoy, defence, evasion, vault, wing, raid, transmission: nothing pays or grants, the pay is the tier table); flag effects only inside `<elective id>.*`; a `wing` effect only its own wing; every piece an effect or objective names must be listed in `pieces`; a piece any mission, dialogue or expedition uses is refused, as is a landmark that is a mastery relic site. So a reset can never clear a story flag (tested on the real story flags of the finale fixture).
- **Start and reset:** docked at one of its boards or at Dock Nine (the Charter tab lists every elective there, plan §4.1). The run's leftovers stand down quietly, then its own flags clear: `<id>.*`, its encounters' outcome flags (won, destroyed, captured, surrendered, stood-down, decoyed, pacified) and boss-part flags (limb, beacon, nodule), its convoys', defences' and runs' outcome flags and its convoys' best arrivals, its vaults' opened flags, its landmarks' salvaged, rescued and scanned flags. The record counts the run at the start.
- **Which hostiles are the run's:** a lead whose `encounter` is listed; a wing ship in `convoy:`, `defence:`, `run:` or `vault:` groups of listed pieces; an escort of the run's engaged encounter; and, for `raid` effects, an ordinary raider (no encounter, no group) in one of the elective's sectors while the run is on (a raid has no tag of its own, and a save field to give it one would need schema 40). A story encounter in the same sector is never scaled (tested).
- **Extra enemies:** each armed encounter's tier escorts launch with it (and are topped up at boss phases as phase escorts are); each convoy ambush and defence wave adds the tier's number, cycling the wave's own list; each run interceptor comes with that many more beside it. `WaveLaunched.raiders` counts them.
- **Haul factor:** sell, buy, mine, produce and carry units, a trade's profit and a delivery's count, × haul permille, rounded up; the run HUD reads the same scaled stage (`electiveRunView`).
- **Conditions:** conditions are stored in list order. Escort-only's wing joins once per run the first step the pilot is undocked in one of its sectors (the plan's "joins at the start" would join at a dock outside its system, where the wing leaves at once); lost, it does not come back that run; the guns (shots, turrets, missiles, broadside charges) stay silent everywhere while the run is on; sigil spells and the player's own fleet escorts are not guns and still act. Pacifist breaks on `EnemyDestroyed`, `ShipCaptured` or `EnemySurrendered` while the pilot is in its sectors, or when one of its encounters resolves destroyed, captured or surrendered. Low-cost counts the credits each player command took (repairs, purchases, supplies, fees); ticks count nothing; it breaks when the total passes 1,000 × tier. A broken condition says `ElectiveConditionBroken` once and drops its bonus; max-threat (tier 5 only) has no bonus.
- **Pay:** the tier's credits × pay permille, × (1000 + kept bonuses), × first clear (1,500, once per tier per elective), × the ending's credit share, each step rounded down; goods × the ending's goods share, relic cores (`resource.relic-core`) × the relic share, rounded half up. Goods go to the first claim's storage, then the hold; what finds no room is paid at its reference price and included in `ElectiveCompleted.credits`. The quote and the completion call the same `electivePay`, so the preview is the pay (tested).
- **End:** the last stage done pays and counts the win; `AbandonElective` (new refusal `elective-none` when no run) works anywhere and pays nothing; a tow (`ShipDisabled`) ends it as `defeated`. Every end stands its pieces down and sends its wing home. A run of an elective this build no longer has ends quietly as abandoned on the next step.
- **Events:** objectives, routes and stages of a run say the mission events (`ObjectiveCompleted`, `MissionRouteTaken`, `MissionStageCompleted`, `StageReset`) with the elective's id in `mission`; their consumers look the mission up with `?.`, and a completed stage autosaves as a mission's does.
- **Order in a step:** missions, the wing's leave check, then `stepElective`, then the tutorial and `stepMastery` (so a win counts toward mastery in the same step).
- **Not built here:** the board and run HUD (U2), the Charter selectors in `src/application/charter-views.ts` (U1/U2 wrap the domain functions), the electives themselves (B2), balance against the harness's recommended fits (B2 and the balance pass).

## 2026-12-24 — M8-ENDGAME U1: the endgame's Journal, Fleet, Pilot and Codex screens, as built (agent's choices, owner may overrule)

Ticket U1 M8-ENDGAME-UI-JOURNAL of `docs/design/endgame-side-quests-2026-12.md` (§2, §4.4, §4.5, §9, §10). Branch `m8-endgame-ui-journal` from the session branch (6b3f686). Read-only views plus the two look commands E1a made (`SetTitle`, `SetDecal`); no domain rule, content file or save schema change. Label words come from `narrative/passes/2026-12-24-endgame-late-words.md` and W2a/W2b where they exist.

**Files outside the ticket's owned list (each a small hook)**
- `src/ui/finale.ts`: `StoryEntry` and an optional `more` list for `finaleStoryPage`, so Journal > Story lists The homecoming after the finale without a second Story page.
- `src/application/menu-views.ts`: `hullKnown` now reads the domain's `hullsKnown` (E1a left this switch to U1), so a hull you sold stays in Codex > Ships. The finale's codex count can rise by those hulls for saves that sold one.
- `src/application/event-news.ts`: `MasteryPartDone`, `MasteryGoalDone` and `MasterySummary` become toasts (category missions) through `masteryNews`.
- `src/app/main.ts`: installs the exhibition after the finale, feeds it the step's events and pauses the game while it is open.
- `src/ui/pilot.css`, new `src/ui/charter.css` and `src/ui/exhibition.css`: styles only. `tests/unit/charter-test-content.ts`: test content (the plan's five goals, eight specialists, cosmetics, six stand-in side jobs and a stand-in Homecoming), used by the tests and the capture tool, never by the game.

**Choices**
- **Leads** are missions whose current stage is a lead stage (`onLead`). They sit in their own block under the active list, three shown (earliest chapter, then content order) with "Show all leads (n)"; the choice is held in menu memory, not the save. A lead is never pinned by itself; pinning one by hand works as for any mission. The block is absent while content has no lead stage, so today's Journal is unchanged.
- **Charter** shows only once `charter.endgame` is set. Numbers are the domain's own (`partStatus`); a part's meter sits under its line on a phone. Rewards come from content (`unlocksOf`: titles, decals, specialists, monuments that name the goal's flag). Legacy plans list the module plans, the Reliquary hull plan and the exotic condenser recipe; none is in content yet, so the section says so.
- **The exhibition** opens on a `MissionCompleted` for `mission.ch8.homecoming` only (`exhibitionOpensOn`), once per completion; Journal > Story's Watch again opens it from any save that completed it. It reuses the finale's ship row (one scale), names each ship's livery in text (A1 draws it) and sends no command.
- **Pickers** (title, decal) show only when content lists that kind; locked choices are disabled and say why; picking sends `SetTitle`/`SetDecal` through `host.run`. The Pilot card shows the title under the name.
- **Codex > Ships**: owned hulls are grouped into one row with ×N; the facts add the first source (from `state.legacy.hulls`) and the liveries worn. The plan's "bought at Helix Gate" needs a station the record does not keep, so the source kind is shown.
- **Mastery toasts**: part ("Mastery · {goal}: {part}"), goal ("{goal} mastery complete") and the one-off summary ("Mastery so far: {n} parts done"). PIP's voiced mastery lines are B2's.

**Not done (left for later tickets, scope unchanged)**
- §4.4 mentions the title on the save summary and in the finale's numbers: not done here (save-slot and finale files are not U1's); a follow-up for Z1.
- Liveries, decals and monuments are text until A1; no art drawn.

**Labels written here (candidate, narrative-writing checklist: plain UI voice, digits, no em dashes, no exclamation marks)**
- Hull sources: "your first ship", "bought at a hangar", "built at your yard", "restored at your yard", "built for you by an allied yard", "captured", "recovered from a wreck", "granted", "a gift", "yours before this logbook began"; facts "First yours: …", "Wearing: … ×2, …"; livery `livery.standard` named "Yard colours" when content has no name.
- Specialist effects: "Fleet mining yield", "Tow fees", "Restoration parts", "Restoration time", "Yard assembly", "Hull prices", "Repairs", "Fuel cells", "Brokerage fees", with "(small/medium/heavy/capital hulls)"; "N still to earn"; "Working for you"; "They work for you everywhere, all the time. Nothing to switch on."; "No specialists yet. Mastery goals and some side jobs bring them."
- Charter: "No mastery goals in this build yet.", "No legacy plans in this build yet.", "No elective runs yet."; "Mastery · Legacy plans · Elective records"; "N of 3 done" / "Done"; "Restored" / "Not restored yet"; "Build this at a claim with a shipyard.", "Runs in any {machine}."; "Best tier N · W won of R" / "Not won yet · …"; reward prefixes "Title:", "Decal:", "Specialist:", "Monument at your first claim:"; the supply part with another count than three, "{n} systems hauling at once".
- Leads: "No leads right now. Somebody will call." (empty, shown only when content has leads). Toast shorts "Mastery · {goal}", "{goal} mastery", "Mastery: {n} parts". Story: The homecoming's detail uses the board's caption.

**Verification**
- `tests/unit/charter-views.test.ts` 17/17; typecheck, lint, `validate:content` clean.
- `node tools/qa/m8-endgame-ui-journal-capture.ts` (its own Vite dev server, headless Chromium, 844x390 touch at 3x and 1280x720): all 52 checks pass, no page errors; 28 pictures looked at. The phone's exhibition first cut long livery names ("Founder's col…"); it now wraps.
- `npm run check`: validate:repo, typecheck, lint, validate:content and art:compile pass. The whole test run (`npx vitest run`, machine load average about 22 to 26 on 4 cores from other sessions) gave 178 of 210 files passing and 59 tests failing, all on `TestTimeoutError` (none an assertion). Each of the 32 failed files was then run alone and passes in full (583 tests). `npm run build` passes (the usual large-chunk warning).

## 2026-12-24 — M8-ENDGAME C1 (M8-SIDE-EARLY-1): the six early side quests, as built (agent's choices, owner may overrule)

Ticket C1 of `docs/design/endgame-side-quests-2026-12.md` (§3.1 to §3.6, wave C). Branch `m8-side-early-1` from the
session branch (593addf). Words verbatim from `narrative/passes/2026-12-24-side-quests-1-words.md` (W2a; copied into
the dialogue files by a one-off parser, so no line was retyped), with its plan changes: 24 copper wire for Debt of Steel,
A Quiet Crossing delivered at Crown Watch, the seven new dialogue flags, Ivo's thanks when 2.5 completes, `hull.union.mule`.

**Placement** (every new contact and the lifepod where no generated rock lies within the placer's own reach of it, so
no rock moved; `tests/integration/side-quests-early-1.test.ts` checks each sector)
- Givers beside their speaker's usual desk: Mara's last-shift desk (309, 290) and Brrk's fortunes desk (-369, 190) at
  Dock Nine; Tikk's beam bench (300, 359) and Mutual debts desk (519, 140) at the Foundry Exchange; Sorrel's registry
  (-479, 200) and Vess's consignments (540, 90) at the Freeport; Varga's declarations desk (-500, 460) by Crossing Customs.
- Agnes Tull's lifepod at (2400, 1720) in the Shale Belt (`showWith` the lead). The words' directions were checked:
  the Shale Gate is on Dock Nine's east side; Impound Row is north-west of the Freeport; the Odd Socks lie in the
  north of the Armada; Crown Watch is through the Ore Crown Gate, north-east of Crossing Customs; the north vent is
  `hazard.ember.vent-2`, the great vent `hazard.ember.vent-4`.
- Tiny Fortune's survey nodes at (-3000, -700), (-1500, -1300), (100, -500), radius 200, leading east to the cluster
  at (1400, 600) in the Shale Belt, the spot with the most ferrite ore in the belt (19 ferrite rocks within 450).
- A Better Beam: the cool test is a 100-radius ring at (1300, -1700), whose nearest point is 200 from the north vent's
  centre (heat radius 160), in the Ember Ring; the hot test a 240 ring at the great vent's centre (heat 320).

**Rules and records**
- Stage effects: `side.better-beam.tested` on the `hot` stage, `side.debt-of-steel.sourced` on the `source` stage;
  completion sets `side.<key>.done` in each mission's rewards; route flags `side.<key>.by-<route>`.
- Objective ids in A Better Beam are `cool-vent`, `cool-mine`, `hot-vent`, `hot-mine` (the loader wants ids unique in
  a mission; the words' table keyed them by stage). The beam heads are fiction (the words: they "only count"), so any
  mining laser does the test.
- Debt of Steel's make route is `produce resource.copper-wire 24` at any claim (the refinery's 3 ore to 3 wire recipe,
  "one copper ore a spool"); its reward's refinery is a build grant at the first claim (`grantBuilding`, built free
  from the claim's menu), Ivo's thanks a transmission in the rewards.
- Copper wire is now listed at Dock Nine (target 80, stock 80) and the Foundry Exchange (target 80, stock 60), and bell
  crates at Crown Watch (target 4, stock 1: the Kepler market test wants every listing there buyable, so the survey
  crew keeps one spare). No round trip pays: 24 wire bought at Dock Nine cost 760 Cr and sell at the exchange for 567.
  Bell crates are worth a credit or two at Crown Watch, so buying the spare, or the four back after the delivery, does
  nothing (the delivery stage opens only once the crossing is done, with Vess's four aboard). Old saves gain the
  listings on load.
- A Name on the Hull's buy route: the `giveHull` (the Mule at the Freeport, price 0, condition 350) rides on Sorrel's
  two `buy` choices beside their `pay 9000` (dialogue-only effects), and the route's objective is the flag at her desk.
- A Quiet Crossing: the run is armed by the offer stage's effects and stood down by the legal route's (`evasion stop`).
  The run starts in a ring at (-3400, 2600), east of the Drift Lane mouth and about 480 off the straight line from the
  gate to Crossing Customs (and to Varga's desk), so a captain going to Varga does not set it off; waypoints Short Weight's shadow (-1700, 2150),
  Mid corridor (2900, -80), Crown approach (4500, -1760) and the Ore Crown Gate (4900, -2580). The words suggested
  "Drift Lane mouth" and "Pylon gap": the mouth is where the start ring sits (a start has no name in the run format),
  and no pylon lies on the route (the toll pylon is far to the north-west, the east pylon far to the south-east), so that name is not
  used; "Mid corridor" and "Crown approach" are the manifest run's shipped names.
- Its interceptors are four `enemy.helix.crossing-corvette` (at 10, 30, 50 and 65 s): the loader lets a set piece send
  only ordinary raiders, not patrols, so this is a copy of the Helix patrol corvette without its patrol papers, with
  the same name and description (no new words). A kill lowers Helix standing as any Helix kill does.
- After a smuggle, Varga's desk opens at her idle line (a new entry `side.quiet-crossing.by-quiet → idle`), so she
  offers no duty on crates already through; the contact still leaves with `side.quiet-crossing.done` (one `leavesWith`).
- Modules (plan §5.2; rewards only, no shop sells them): Cargo rack Mk II, utility, power 0, 1,100 Cr, +32 hold, speed
  -5% (the rack: +20, -5%); Foundry beam, mining, power 16, 1,500 Cr, rate 2,800, heat 4 a second (the Mk II: 3,000,
  7); Quiet drive, utility, power 6, 1,600 Cr, speed +6%, cooling 4.
- Specialists (W2a's names): Agnes Tull, mining foreman (`fleetMining` 1150, on `side.last-shift.done`); Freeport
  registry tow desk (`towFee` 500, on `side.name-on-hull.done`). Livery `livery.registry` "Odd Pair" on
  `side.name-on-hull.done`, swaps industrial ochre to coolant teal and hazard red to Quor violet: a placeholder for
  A1, who owns the colour mapping. Appended as one block in each shared file.
- Two new protected goods, `resource.miner-pod` (the rescue item) and `resource.bell-crate`, with hand-typed 16 px
  icons (`art/recipes/icons/res-miner-pod-16.json`, `res-bell-crate-16.json`; candidate) and no painted item, like the
  Lantern Row lifepod.

**Tests outside the new file (each kept to its purpose; none loosened)**
- Chapters 2 to 6 ended by asserting the active missions are exactly the next chapter's: side leads are active from
  chapter 1 now, so they leave out the side jobs still standing as Leads, offered and not taken (`activeMain` in
  `tests/integration/helpers.ts`, by the domain's `onLead`; chapter 6's own side mission 6.4 still counts).
- E1a's three "nothing shipped uses it yet" guards now state what shipped content must be: every lead opens a side job
  whose start effects set its `side.<key>.lead`; a landmark is hidden only until such a lead flag and never hidden
  after; every specialist and livery unlock is a flag a mission sets (`missionFlags` in `tests/unit/endgame-helpers.ts`).
  No shipped stage is pacifist yet, as before.
- Counts and lists that each content ticket updates: resources (+2, `first-loop`), the flown hostiles
  (`hostile-flight`), Dock Nine's ambience (+1, `cinder-life`, `world-05-life`), the Freeport's notices (+1), the
  ambience order (`world-08-life`, the two notices after chapter 8's block).
- The v29 save test (`sim.test.ts`) checks the three new listings join at their listed stock, as it does for the other
  added markets.
- `tests/unit/illustrations.test.ts`: the two quest goods named as showing their plain icon.
- `tests/integration/helpers.ts` `withoutNewListings`: the three listings left out of old-save comparisons at their
  own stations only; `tests/unit/save-migration-v39.test.ts` also compares remembered prices that way (the v38 save is
  docked at Dock Nine, so the new wire listing joins what the player remembers there, by design of `withNewContent`).

**Voices**
- 89 clips, one per page, each speaker in their cast voice with local Kokoro (no paid or online service, no new
  speaker); longest 22.78 s. Whisper base.en heard all 89: six first takes over about 30% or looping were re-seeded
  (`reseed` in `audio/voice/cast.json`: Brrk's `again`, Sorrel's `reading` and `filed`, Tikk's `bring`, `verdict` and
  `owe`), seeds 3 to 7 tried and the clearest kept. Final raw mean 12.5%, median 12.5% (numbers matched 10.8% / 9.7%),
  none over 30%. Provenance and every clip's figures: `audio/provenance/voice.m5-voice-03.md`.

**Not done here**
- The livery's colours are A1's to finish; the icons are hand-typed candidates A1 may replace.
- Nobody has played the quests through in the browser or listened to the clips; the capture is staged by commands.
## 2026-12-24 — M8-ENDGAME C2: side quests 4.4 to 6.6 wired, as built (agent's choices, owner may overrule)

Ticket C2 of `docs/design/endgame-side-quests-2026-12.md` (§3.7 to §3.12). Branch `m8-side-early-2` from the session
branch (593addf). Words verbatim from `narrative/passes/2026-12-24-side-quests-2-words.md` (W2b), its ids adopted.

| Topic | Choice | Why |
|---|---|---|
| 4.4 unlock | kept `mission.ch4.supply-line` as planned; the ledger route stays permit-gated and the words say so | the honest handling the words already carry; no cleaner in-scope fix (moving 4.4 after 4.3 is a plan change) |
| 4.4 ledger objective | a required purchase: `buy resource.alloy-plates 10` at `station.kepler.helix-gate`, then the stamp at Pell | the objective text names Helix Gate, the plan calls it "a test purchase that names the seller", and only a Gate lot carries the Gate stamp; a carry objective would have counted Crown Watch's unrestricted plates and undone the permit line |
| 4.4 cost of that | plates already aboard must be topped up with a Gate purchase; showing Crown Watch plates first sets `traced` (and lets Pell's report page play) before the purchase; the route then completes the moment ten are bought at the Gate | harmless (no reward early, the HUD keeps asking for the purchase); tested |
| 4.4 the buyers | `encounter.empty-convoy-buyers` is one existing `enemy.scavenger.gnat` at (-3250, -2300), radius 450, behind the Toll Scree from Customs | fast enough for a chase, no new enemy, art or list change |
| 4.4 repeat safety | the chase node pays once and `armEncounter` ignores an armed or resolved encounter; the ledger route stands the encounter down | asking Pell again (`chase-wait` → `again` → `go`) arms nothing; tested |
| 5.4 clock | `expedition.pale.cold-storage` (Winter Stock): Tail Field only, launched at Procession Watch, manifest 3 free hold; events at 1 s (`side.cold-storage.out`, text "Bring in the winter stock", the stage's own words), 480 s (`side.cold-storage.warned`), 600 s (`side.cold-storage.late`) | the loader requires at least one effect per event, so the 480 s warning the words propose as text-only sets a harmless flag |
| 5.4 pods | `showWith side.cold-storage.out` (not `.lead`), `hideWith side.cold-storage.late` | stricter than the ticket's `side.<key>.lead`: the pods cannot be fetched before the clock runs, which would empty the race |
| 5.4 haul | the expedition's haul is the three pods: a rescue handed over at a haul station now counts as delivered (`noteExpeditionEvents`, one unit at its reference value) and the loader accepts a rescue item as a haul good where it is handed over; the HUD line and the Expedition tab say "brought in" for a haul of rescues | the third pod handed over stops the clock by itself; without it the HUD would have counted sales that can never happen |
| 5.4 late | never fails: late = the turn flag, then Auntie's late page (`debrief`); 3,000 Cr; a pod still aboard is handed over at the next dock and pays nothing more | as the plan; tested |
| 5.4 edge | three pods aboard before the turn but docked after it still pay in time | the in-time route only needs the three rescues |
| 6.5 spore ray | its own nest `nest.nacre.nursery-ray` at the grazing floor's centre (one ray) | the loader caps a nest at six creatures and the grazing floor already has six; a separate nest keeps the crawlers and the school's slots as they were |
| 6.5 reef | `reach` at (-910, 1650), radius 300, the Reef Wall's north face | "where the rays spawn"; open water there |
| 6.5 pacifist | `forbid: kills`; the stage's sector is the Nursery (from the reach); a reset says "A kill in the Nursery: count restarts" (the words' toast) as a missions toast in `event-news.ts`, worded from the stage's sector | E1a left StageReset unworded; the per-visit scan rule means a reset player reads the school again on a fresh visit |
| 6.6 | `resource.relic-specimen` (900 Cr reference) sold at Farwatch Lab (target 12, stock 3: about 1,530 Cr a stone, the premium); three cases (`station.archive-cache`) by the toppled pylon, one each | the plan's two ways |
| 6.6 reward | `module.utility.relic-scanner` "Collector's eye": utility, unique, power 8, `scanRange` 1200; the passive scanner now charts **ruins** out to the fitted scan range when it is over 600 (`world-step.ts`) | the description promises ruins "far beyond a survey scanner's reach"; `scanRange` alone only reads rocks |
| Givers | six new contacts, each near the same speaker's own contact (or by Customs for Pell), apart by more than both talk radii; appear with `side.<key>.lead`, leave with `side.<key>.done` | plan §9; two of one character are briefly on the map in four sectors, as the plan's table makes them |
| Leads on old saves | tested on v37 (chapter 6 closed: all six) and v38; the v17 and v18 fixtures, named for chapters 4 and 5, hold no completed campaign mission (their names predate the campaign), so they show none | no chapter 4 or 5 save exists to test per chapter |
| Rock checks | every new contact and landmark clears every generated rock by the generator's own margin; per-sector tests compare the six sectors' rocks with and without C2's places | `tests/integration/side-quests-early-2.test.ts` |
| Shared lists | one block appended at the end of `missions.json`, `resources.json`, `modules.json`, `expeditions.json` (expeditions list), `fauna.json` (nests), `audio/voice/clean/index.json`; sector objects edited: Narrow Crossing, Ore Crown, Comet Approach, Tail Field, Nursery, Silent Vault, and Farwatch's market (one line) | plan §10 |
| Not added | no specialists, cosmetics, ambience or enemies | none named for these quests |
| New UI words (not in W2b) | the HUD expedition line "Winter Stock: 0/3 brought in" and the Expedition tab's "Brought in x/y" and "Handed over from your hold when you dock at Procession Watch." for a haul of rescues | the existing "units or Cr" wording would have promised sales; owner may reword |
| Voices | 82 clips with local Kokoro in the cast voices (no new speaker); Whisper base.en; the ten clips over about 30% re-rendered on seeds 3 to 7 and the best take kept (nine moved; `reseed` in `audio/voice/cast.json`); three stay near or over 30% on every take (Prism's three-word `whole`, Prism's `waiting`, Auntie's `offer`), the recogniser on names and Auntie's pitch wander | as M8-POLISH-01; the words were not changed to suit the recogniser |
| Pinned tests updated, not weakened | `tests/unit/stage-rules.test.ts`'s two "nothing shipped uses it" pins now state what ships (a lead only opens a side job at stage 0; a pacifist stage is never a lead or primary; landmark visibility only on `side.*` flags); `withoutNewListings` in `tests/integration/helpers.ts` adds Farwatch's relic specimens (an old save fills the new listing on load); resource and module counts, the awaiting-art list and the nest list gain C2's entries | each pin still fails on anything outside what C2 ships |
| Merging into the session branch | a trial merge with the session branch at 86617de (E1b, A1, U1, U2), not kept: text conflicts only in `src/content/bundled.ts` (add `...SIDE_QUESTS_EARLY_2` after `...CHAPTER_EIGHT` in U1's line), `src/application/event-news.ts` (keep `StageReset: 'missions'` and U1's mastery line) and the four docs; then two of U1's pins in `tests/unit/charter-views.test.ts` need C2's leads: shipped content now offers leads (`offered` true, none started on the decoded save) and the test content lists 13 leads, codes 1.4, 1.5, 3.4, 4.4, 4.5, 5.4, 5.5, 6.5, 6.6, 7.4, 7.5, 8.4, 8.5. With those, the merged check passed but for four load timeouts that pass alone (magitech-r2, hangar, chapter 4's trade dock, ship-life) | the merge is the lead's; E1b's electives emit `StageReset` with an elective id, which the toast ignores (it only words missions) |
| Capture | `tools/qa/m8-side-early-2-capture.ts`, ten shots a view from the v37 save driven by commands; the Nursery shot is taken from 240 (inside the ray's guard) so the small ray is in frame, and shows it roused | a shot from the 650 the reads need cannot frame it |

## 2026-12-24 — M8-ENDGAME B1: the four late side jobs, as built (agent's choices, owner may overrule)

Ticket B1 M8-SIDE-LATE of `docs/design/endgame-side-quests-2026-12.md` (§2, §6, §8.2, §9). Branch `m8-side-late` from
the session branch (1b21a23), then the session branch merged in after C1 and C2 (dd680ad). Words verbatim from
`narrative/passes/2026-12-24-endgame-late-words.md` (W1), its plan changes adopted (`contact.mara-party`,
`dialogue.mara.homecoming-party`, `dialogue.dory.broken-oath-home`, Kade always at the party by `uninvited`, the
`target-gone` radio line, coolant at the Charter Ring); `legacy.restore-1` to `-5` left to B2.

| Topic | Choice | Why |
|---|---|---|
| 7.4 capture route | a new encounter objective outcome `taken` (captured or surrendered, `encounterTaken` in `src/domain/encounters.ts`); the loader refuses it on an encounter whose ship leaves no hull | the plan's "outcome adjust": a wreck must not settle the capture route, and the ledger stays open after one |
| 7.4 standing | the capture route gives +10 Red Wake standing | boarding costs -10 and terms -4 (`CAPTURE_REPUTATION`, `SURRENDER_REPUTATION`): Kade disowned the crew, so taking their Shade costs nothing (terms net +6) |
| 7.4 defeat and prize | both go to the Den (`homeStation` of the Red Wake Den) | the engine's rule for every fight in a sector; the plan said the Charter Ring |
| 7.4 escort | `enemy.red-wake.oath-escort` "Fair Share": the runner's numbers and Shade hull, hull 300, shield 140, never flees, takes terms (3,000 Cr), bounty 0; armed by the find stage at (3600, -1000) | one enemy, no new art; the track route is a `reach` there (radius 500) |
| 7.4 Kade | `close` needs no coolant (the words as written); the ledger route still needs 60 coolant sold at the Charter Ring, its new market row (target 200, stock 20) | W1 settles the coolant at the Ring |
| 7.5 parts | the patch stage takes the 12 armour tiles and 4 power cores (stage effect), Vess's `give` choice only sets `patched` | a carry objective is live: a choice that took the cargo inside its own stage would undo the stage |
| 7.5 tow | two convoys (`convoy.red-meridian.vigil-tow` with two ambushes, `-quiet` with none), the Iron Vigil hull 9000; path re-routed around the rocks to (-6000, -2880) | the first path stalled the tow on a rock at its third waypoint |
| 7.5 choices | `escort` and `kade` repeatable, `writ` not (it pays 8,000 Cr; the loader allows only flags, convoy and transmission on a repeatable choice); a lost tow forms again by the engine's `reformConvoy` | asking again never pays twice |
| 7.5 range hulk | `hideWith side.fleet-of-one.under-tow` (set by every tow choice) | hides it when the tow leaves, so there is never a second Titan beside the moving one |
| 7.5 handover | the Iron Vigil (Titan at 40%) is given by Vess's `towed` node: "Thanks, Vess." needs a free berth and gives the hull at the Ring; a new exit "Not yet, Vess." and a new restore-stage objective `handover` ("Talk to Vess Nine beside the range: she signs the Iron Vigil over to you", short "Talk to Vess") | `giveHull` is dialogue-only and must need a berth; new words, owner may reword |
| 7.5 reward | `specialist.vigil-yard-crew` (heavy hulls: tow fee 50%, restore parts and time 75%) | B2 had not defined it: a B1 block in `content/specialists.json` |
| 8.4 no-fight route | a vault field `wake: 'enter' \| 'surge'` (default `enter`); `vault.terminus.ring-echo` wakes its two sentries only after a surge | the plan's way without a fight; the loader refuses a surge wake with no sentries |
| 8.4 pieces | scans of `landmark.broken-gate.first-camp`, `landmark.archive.reading-room`, `landmark.heart.first-console`; Archivist-7's `enter` or `beside`; the log's opening line by ending | as the plan; the log is heard by transmission |
| 8.5 showcase | four routes at the first claim: works (100 alloy produced), fleet (5 ships, 2 on orders), trade (25,000 Cr profit), home (6 drones); the party starts on docking at Dock Nine (`side.homecoming.party`), the toast ends it (`side.homecoming.done`); guests optional | A1's lights key off those two flags; U1's exhibition opens on the MissionCompleted |
| 8.5 guests | seven guest contacts and the party Mara (`contact.mara-party`, never leaves); the old `contact.mara-homecoming` leaves with the party | W1's plan change; Brrk stands twice at the party because `contact.brrk-of-seven` has no `leavesWith` (known quirk, harmless) |
| 8.5 rewards | 10,000 Cr, `livery.founder`, `title.founder`, `monument.founder-trophy` | B1 block in `content/cosmetics.json`, the trophy at A1's slot 5. The five mastery monuments are not shipped: `content/mastery.json` has no goals yet, so nothing could unlock them (`tests/unit/cosmetics.test.ts` refuses an unreachable unlock); a filled list replaces A1's stand-in table, so they wait for B2 with the goals. `endgame-art.test.ts` checks A1's six-slot layout with the list emptied and the trophy where A1 put it |
| 7.4 reward look | `livery.ragline` with A1's swaps | B1 block, as above |
| Kade's giver | `contact.kade-oath` flies a Jackal | two Chimeras side by side at the Den read as one |
| Endings | the endings change only opening lines (Dory's and Ivo's home transmissions, the ghost log, Mara's toast); no late mission reads an ending flag | tested |
| Spoiler gate | a contact that appears with a flag set only by missions' start effects reads at that mission's point (`leadChapters` in `tests/unit/spoiler-gates.test.ts`): Ghost in the Gate's givers read at chapter 8; a planted Earth line in Rill's offer failed the gate, the real words pass; the plant removed | the ticket's extension |
| Shared lists | one block appended at the end of `missions.json` (after C2's `mission.ch6.collectors-eye`), `enemies.json`, `scenarios.json`, `vaults.json`, `specialists.json`, `cosmetics.json` (liveries, titles, monuments), `ambience.json`, `audio/voice/clean/index.json`; sector objects edited: Siege Line, Red Wake Den, Forge Graveyard (contact; the range hulk's `hideWith`), Broken Gate, Archive, Dock Nine (contacts; Mara's `leavesWith`), the Charter Ring's market (one row) | plan §10; every sector that gained a contact has a "no rock moved" check |
| Ambience | 17 entries: the ghost watch's radio (3), the Charter Ring notice, the Vigil's radio and `target-gone`, nine party radio lines and two Dock Nine notices; the old range radio waits until the lead (`notFlags`) | W1's lines |
| Merging C1 and C2 | text conflicts in six JSON files and `src/content/bundled.ts`; the JSON resolved structurally (B1's objects appended after C1/C2's, no duplicate ids, no glued objects), the three single-field edits re-applied | the lead's notes |
| Pinned tests updated, not weakened | counts that now include B1's content (Dock Nine ambience, the Broken Gate radio, Terminus contacts, hostile flight lists, the ambience block order); `charter-views` now completes the real Homecoming (the stand-in gives way); the Dock Nine ordinary-life share counts the port's everyday lines (side jobs' lines are gated by design, at most 12); `nacre` and `red-meridian-world` drop party radio lines that remember missions they remove. Two pins already failing after the C1/C2 merge fixed: the Hangar picker on shipped content (C1's livery made it non-empty) and the illustrations order (C1's goods before C2's) | the facts changed, not the checks |
| Voices | see the voice provenance section "The four late side jobs"; words unchanged | as M8-POLISH-01 |
| Capture | `tools/qa/m8-side-late-capture.ts`, twelve shots a view from the v38 save driven by commands | `docs/testing/evidence/m8-side-late/` |

## 2026-12-24 — M8-ENDGAME B2: the endgame content, as built (agent's choices, owner may overrule)

Ticket B2 M8-ENDGAME-CONTENT of `docs/design/endgame-side-quests-2026-12.md` (§4.2 to §4.5, §5, §7, §9, §11). Branch `m8-endgame-content` from the session branch, with the session branch merged in twice (dd680ad after C1 and C2; cd255ab). Content, words in place (W1's, verbatim), 15 voice clips, a balance tool and tests; code only where content needed it (`ElectiveDef.board`/`lockedText`, the bulk contracts' unit cap, PIP's six news lines). All art is code-drawn (A1's); no PixelLab.

**What ships**
| Piece | Content |
|---|---|
| Electives (`content/electives.json`) | ten: The Maw Returns, The Procession Haul, Two Fronts, Range Trial, The Armada Run, Nursery Watch, Slag Blockade (shared), Survey Rescue (open), The Licensed Lane (licence), Quiet Survey (seal); each with W1's `board` line and, where locked, `lockedText` |
| Their own pieces | convoys `sample-sled`, `crucible-run`, `licensed-lane`; defences `first-claim`, `crown-claim`, `forge-shelf`; runs `armada-run`, `quiet-survey` (`content/scenarios.json`); `vault.elective.quiet-survey`; wing `wing.charter.range-crew`; the Broken Gate's survey pods a, b, c (no rock moved: `tests/integration/endgame.test.ts`) |
| Mastery (`content/mastery.json`) | the five goals with §4.4's numbers, six relic sites, six specimens |
| Specialists | eight (C1's two, `vigil-yard-crew` for Fleet of One, one per mastery goal) |
| Cosmetics | liveries standard, founder, ragline and C1's registry, each with A1's swaps (checked by `liveryProblems`); six titles; five decals; six monuments in A1's slots |
| Legacy | modules `legacy-core`, `resonance-cutter`, `meridian-plating`, `lattice-booster` and their four yard plans; `recipe.exotic-condenser`; the Reliquary hull plan; the Archive's restore nodes (restore-1 to restore-5, restored, restored-last, restored-all) setting `legacy.restore-1` to `-5` |
| Contracts | `contract.template.bulk-ore` and `bulk-refined` (volume high, 200 to 400 units; the loader caps a high-volume template's units at the biggest hold, others at 200) on four boards |
| Words and voice | PIP's six news lines (`pipnews.charter-open`, `pipnews.mastery-<goal>`), the Charter Ring's elective notice; 15 clips, local Kokoro, provenance in `audio/provenance/voice.m5-voice-03.md` |

**Balance (`tools/balance/electives.ts`)**: a pilot flies every elective, every route and option, at tier 1 on chapter 8's Specter fit and at tier 5 on a capital fit, from the v38 finale; travel between boards and sectors is estimated (gate distance over top speed × 1.2), a retreat to repair costs 2 minutes. Changes made from what it found:
- **Tier table:** tier 4 hull/damage 2000/1500 → 1750/1350, tier 5 2500/1800 → 2000/1500 (at 2500/1800 the Leviathan lost Range Trial's Siege Ark on every try and took 31 minutes over the Aegis).
- **Windows (`minutes`):** the low end is now the pilot's fastest clear of any route at tier 1 or 5 (it flies perfectly, so players take longer); the high end stays the plan's §7 draft. Most tier 1 clears are 2 to 10 minutes, under §7's 8 to 12; see Open below.
- **Pieces:** the three escort convoys fly at 40, not 60; the Procession Haul sells 600 ice at tier 1, not 200 (1.7 minutes before); the sample sled's hull is 1,400, not 900, and its three ambushes spring at waypoints 3, 4 and 5, not 1, 3 and 4, so a pacifist escort (whose raiders never leave: a gnat never flees) can be won.
- **Reference fits:** the haul flies miners (Vela Nomad; Tessel Mothership at tier 5); the two runs and the rescue fly tier 5 on the Specter with the restored lattice booster, Meridian plating and a thruster tune (`RUN_FIT`), because no capital can outrun an interceptor or thread the scorched field to the pods.

**Deviations from the plan**
- The Procession Haul has one objective and no routes; the Reliquary's extra is exotic matter 8 and relic core 1 (the 20% cap); the resonance cutter is size S; the Licensed Lane runs inside the Broken Gate; the survey pods are salvaged, not towed; Survey Rescue pays 800 permille.
- Unlock flags B1 sets (`side.homecoming.done`, `side.fleet-of-one.done`, `blueprint.plan.module.legacy-core` from Ghost in the Gate) were named before B1 landed; with B1 merged in, `tests/integration/endgame.test.ts` requires every unlock to be set by content (the unit tests' `reachableUnlocks` still accepts a B1 done flag only while its mission is absent).
- `tests/unit/m8-engine-rules.test.ts`'s test colony moved from `site.test` to the first claim's site: with goals shipped, the mastery step reads every colony's system.

**Merges**
- The session branch merged in three times: dd680ad (C1, C2), cd255ab, c4b71c7 (B1). B1's blocks are kept as B1 defined them, and B2's copies were identical: `specialist.vigil-yard-crew`, `livery.ragline` and `livery.founder` (A1's swaps), `title.founder`, `monument.founder-trophy` (unlock `side.homecoming.done`). B2 adds back the five mastery monuments B1 had taken out, now unlocked by the goal flags. C1's `livery.registry` ("Odd Pair") and its two specialists are kept, not duplicated. JSON conflicts (ambience, scenarios, vaults, voice index) were merged by id and checked so that both sides' entries are all there.
- B1 follow-up (owner's answer, via the lead: yes): Brrk-of-Seven's own Dock Nine contact now has `leavesWith: side.homecoming.party`, and a copy, `contact.brrk-of-seven-home` (same place and dialogue), appears with `side.homecoming.done`. A contact has only one `leavesWith`, and the party flag is never cleared. Before, Brrk stood twice at the party; now he stands once and is back at his desk afterwards. Tested in `tests/integration/endgame.test.ts`.
- `tests/unit/endgame-art.test.ts`: the shipped monuments (B1's trophy and B2's five) are placed exactly where A1's table places them.

**Open (for the balance pass)**
- Electives clear faster than §7's targets and pay above its tier 5 rate (2,000 to 2,500 Cr a minute): the pilot's tier 5 clears pay 54,000 to 93,150 in 1 to 22 minutes. Survey Rescue (about a minute) and Slag Blockade's break (about 2) are the shortest. Not cut here, because the pilot's minutes are a perfect pilot's; a human playtest should set the pieces' length or the tier credits.
- The Procession Haul can be bought at Procession Watch and sold back (the only volatile-ice market with stock): the pilot mines instead.

## 2026-12-24 — M8-ENDGAME Z1: the endgame integrated, as built (agent's choices, owner may overrule)

Ticket Z1 M8-ENDGAME-INTEGRATION of `docs/design/endgame-side-quests-2026-12.md` (§9, §10 Z1, §11). Branch `m8-endgame-integration` from the session branch at 3ace77b. Code, one content move (the party's guests), tests, a balance scenario and a capture; no new words, no voice, no art.

| Piece | As built |
|---|---|
| The whole story | `tests/integration/whole-story.test.ts` plays on past Homecoming on the licence route: the founder's title and livery worn (the save summary and the finale's numbers name the title); The Licensed Lane at tier 1 from its own board at Gatewatch, then Slag Blockade at tier 2 (break) from Dock Nine's, both flown by `tools/balance/electives.ts`'s pilot in the save's own Jackal, each paying exactly the board's quote; their 3 relic cores and 6 exotic matter in the first claim's storage; fragments bought at Gatewatch and Farwatch Lab, the lattice at the Lab; the first restore at the Archive (10,000 Cr, 20 fragments, 2 cores: the resonance cutter's plan, `legacy.restore-1`); the cutter queued and built at the first claim's yard from that claim's storage; the Charter's mastery goals, legacy and records read. No softlock; the save round-trips at the end. |
| Units bought during a run (owner's answer taken) | `haulCounts` in `src/domain/electives.ts`: for a run's `sell` objective, units of its goods (or a substitute) bought while the run is on, by hold (`Bought`), fleet (`FleetBought`) or trade dock (`DockTraded` buy), anywhere, are owed; a later sale pays that balance off first and only the rest counts. The balance is kept in the stage's counts under `<objective>.bought` (no schema change: elective counts are a free record); a pacifist reset keeps it. Goods aboard or stored before the run count as before. Tests in `tests/integration/endgame.test.ts` on the shipped Procession Haul (bought and sold back, mixed sales, fleet and dock buys, sales elsewhere, a save mid-run). |
| Elective pay (owner's answer taken) | kept as tuned (B2's table). The pieces get lengthened after a human playtest, not before: the balance numbers below are a perfect pilot's. |
| The title | `pilotTitleName` (`src/application/save-summary.ts`); `SaveSummary.pilot.title` (null without one); the title screen's Continue reads "Kit Marrow · Founder"; the finale's numbers start with a Title row when one is worn. |
| The exhibition board | each ship painted in the livery it wears with A1's repaint, through the Hangar's pass (`liveryPass`, `src/ui/electives.ts`) as a new `after` hook on `drawSpriteScaled` (`src/ui/icons.ts`); `ExhibitionShip.liveryId`. |
| The party reads as a party | the eight party contacts moved into a horseshoe below Dock Nine's bays with an open middle at (0, 70): Brrk and Tikk (±120, 0) by the bays, Dory (−125, 95) and Sorrel (120, 95), Ivo and Quill (±70, 160), Mara (0, 180) at the foot, Kade (−195, 150) at the edge, uninvited; each faces the middle. Clear of the bay mouths for a medium hull, of the Long Arm's way out for a heavy one, and of every rock (no rock moved; Kade first sat on one). A render-only gathering view (`gatheringViewTarget`, `src/render/flight-camera.ts`, and the kit's `gathering` box in `src/render/station-life.ts`): while the party is on and the ship is within 180 of it, the view centres on the party and widens (to 0.65 at most, as the docking view) so the lights on the bays' lip and every guest share one view; the box reaches above the lip so on a phone the lights sit below the top HUD cards. No new art. |
| Balance (`npm run balance` now ends with `tools/balance/endgame.ts`) | every elective the licence opens, tiers 1 and 2, from its own board with the v38 save's own Bastion (no reference fit): `docs/balance/endgame.md`. Tier 1: six of eight won by some route, best routes 2.9 to 10.6 minutes (one in §7's 8 to 12), 2,115 Cr a minute together (first clears in). Not won: The Procession Haul (a combat hull cannot cut ice, and bought ice no longer counts), Two Fronts (needs a second claim). Lost routes: The Maw Returns by fighting, Range Trial's Siege Ark (both time out with many retreats in the Bastion); The Armada Run at tier 2 times out. |
| Capture | `tools/qa/m8-endgame-integration-capture.ts`: its own free port (refuses a busy one), the server confirmed by a one-off token it serves back; 16 shots a view and four close-ups; `docs/testing/evidence/m8-endgame-integration/`. |

**Findings, not changed (outside Z1)**
- The Ship page draws the flown hull in yard colours whatever its livery (the Hangar, the exhibition and flight paint it).
- `livery.ragline` ("Ragline black") reads rust red on the Bastion, not black (A1's swaps).
- Brrk's Tiny Fortune giver (`contact.brrk-fortune`, (−369, 190)) stands just outside the party while that lead is open, so Brrk shows twice near the party on saves that never took Tiny Fortune.
- Mara's party contact stays after the toast (no `leavesWith`), at the party's foot.

## 2026-12-24 — M8-ENDGAME-POLISH-01: Z1's visible leftovers, as built (agent's choices, owner may overrule)

Ticket M8-ENDGAME-POLISH-01 (NEXT). Branch `m8-endgame-polish-01` from the session branch at bee7429. Content, code,
tests and a capture; three short new UI strings (CANDIDATE), no dialogue change, no voice, no new art (the livery is a
runtime ramp swap of the palette's own ramps).

| Item | As built |
|---|---|
| 1. Procession Haul fit | New optional elective field `fitNote` (1 to 90 characters, loader-checked; `src/content/load.ts`, `ElectiveDef`), shown first in the board's Recommended fit (`electivePreview`). The Procession Haul's: "Needs a mining hull that can cut ice". Words only, no rule change (the Bastion still gets the class and damage line). |
| 2. Ragline black | `content/cosmetics.json` and `LIVERY_SWAPS` (`src/render/livery.ts`), value for value: body ramps (steel, slate, silicate, coral, morrow dusk, tessel graphite) to helix gunmetal; helix gunmetal to morrow dusk (so a gunmetal hull like the Bastion goes darker still); trim and highlights (vela alloy, ochre, rust, brass, violet, belt rock, green, and meridian pale, as white is in both pale ramps) to tessel graphite. New test: every hull's repainted body at least 15% darker than its yard paint (the already-black Murmur excepted) and under 100 of 255 on average. It reads near-black with an indigo cast (morrow dusk is the palette's only darker five-tone ramp). |
| 3. Ship page livery | `flownLivery` (`src/ui/electives.ts`): the flown ship's worn livery and the Hangar's repaint pass; `shipCallout` (`src/ui/hub.ts`) takes it and marks the canvas `data-livery-picture`. The Ship page and the Workshop (same callout) both use it. Render only. |
| 4. Party framing | The gathering box (`DOCK_NINE_KIT.gathering`) was 473 world units tall, taller than the widest view (414 at the zoom floor), so the guests at the bottom were cut on a phone: now x −280..175, y lip−70..535 (389 tall), every guest's drawn sprite inside it (tested with the sprites' sizes). `gatheringViewTarget` now limits how far the view leads the ship so the ship stays 40 units inside the view (`GATHERING_VIEW.shipMargin`); tested on a grid at 633 x 270 and 480 x 270. |
| 5. Fortunes desk | `contact.brrk-fortune` moved from (−369, 190) to (−620, 300): clear west of the party box, the bays, the Long Arm and the breakwater, and of every rock (the seeded field is unchanged; tested). It still opens with the lead and leaves when done. Chosen over joining the circle: the circle's slots are the guests' and the party's Brrk is already there. |
| 6. Mara after the toast | `contact.mara-party` now `leavesWith: side.homecoming.done`; new `contact.mara-home` (Brrk's home-contact pattern) at `contact.mara-homecoming`'s spot (−40, 260), on `side.homecoming.done`, with `dialogue.mara.homecoming-party` (its existing `after` node: "Party's over."). No content states a reason for her to stay. Tested: one of the three Maras at a time, rock field unchanged. |
| 7. Continue on a finale save | `selectSaveSummary`: once `charter.endgame` is set, the line is the elective run in hand ("The Licensed Lane, tier 2") or "Charter work", the chapter the last one played; before it, unchanged (pinned job, else the first). The v38 save had 6.4 (a side job) pinned. Words CANDIDATE (`SUMMARY_WORDS`). |
| 8. Run still frame | The spawns were not overlapping (the escort enters at the Broken Gate's west, the convoy forms 4,500 units east); the overlap came from the balance pilot (`tools/balance/electives.ts`) holding a point 90 ahead of the lead with a 50 stop, so the convoy drove through it. The pilot now holds station ahead of the lead clear of every freighter (off its port beam on the last leg) and steers round the column; `TrialResult.allyGap` records the closest edge-to-edge gap on station, asserted above 0 for every escort elective at tier 1 (`tests/integration/endgame.test.ts`). The slow capital fit at tier 5 still brushes a freighter when it turns in (no hull-to-hull contact in the simulation: drawing only). Found on the way: with its escort beside it, the Licensed Lane's convoy wedged on a loose rock in a pocket at its fourth waypoint (the old pilot's hull had knocked that rock away): waypoint 4 moved 100 north, (5000, −800) to (5000, −700); every convoy in content now reaches its end escorted from beside it (`tests/integration/endgame-polish.test.ts`). `docs/balance/endgame.md` regenerated (Licensed Lane 6.4 and 7.4 min, Nursery Watch and Slag Blockade's slip kill counts). |
| 9. Chapter 5 "the wager lost" | The tick made cheaper with the same answers: mastery's content-only lookups cached per content (`statics` in `src/domain/mastery.ts`), index loops in `stepMeteoroids`, and an axis test before the square root in `resolveCollisions` (both tested against the old code, NaN and infinities included). The test went from 26 s to about 13 s alone; it also gets the 60 s budget the other long simulations have. Assertions unchanged. |

**Findings, not changed**
- `contact.mara-last-shift` (309, 290) is out on the v38 save (Last Shift's lead is open there), so a second Mara stands south-east of the party and of her home spot: the same kind of thing as item 5, outside this ticket's list.
- The title's Continue on a post-Homecoming save shows "Charter work" while the HUD's objective still shows 6.4's "Scan the moon" (pinned): the pin is the player's.

## 2026-12-24 — M6-UI-STATION, first half: the Workshop and Hangar, as built (owner's two answers; the rest agent's choices, owner may overrule)

**Owner, on the mock-up (`docs/design/station-menus/mockup.html`): "Yes to both, build the Workshop and Hangar first".**
So: (1) the mock-up's look and way of working is approved for the real game, Workshop and Hangar first, then Market,
Jobs and People; (2) people can be talked to while docked, from the People screen (built with that screen, not yet).

Presentation only: the same commands, quotes and refusals as before, no save change (schema 39), no new art.

| Topic | As built |
|---|---|
| Where the menu sits | on a PC (1200×700 and up) a centred monitor with the station's own dock lit round it: lamps flicker, a welder sparks, a hauler drone climbs past (none of it under Reduce motion; a plain dock wall at stations with no painted scene: Gatewatch, the Den, the Charter Ring and others). On phones and tablets the monitor fills the screen, with the tabs down the side (the other side when controls are mirrored). All five station screens get the frame; only the Workshop and Hangar have their new insides |
| The Workshop | the ship is the screen, drawn as flight seats it, guns and cutters included (it was the bare hull, which is why a new gun "looked the same"). Tap a spot on the ship or in the row under it; one tray slides in with the parts for that spot. A chosen part shows on the ship before it is bought, and the six numbers show what it does. One button buys and fits |
| Feedback | the part flies to its spot, a new heavy clunk (`ui.fit`, synthesised) with a strong buzz, a light sweep, and a stamp: FITTED for guns and cutters, INSTALLED for parts inside. Undo last fit stays |
| Refusals | the button itself says why ("420 Cr short", "Needs 6 more power"). Pressed anyway it shakes, buzzes, turns the credits red and puts the reason in a red message over the ship |
| The Hangar | a showroom: one ship big, what it is for in two or three words, "Can't mine" in red where true, guns, cutters and cargo in three tiles, bars with a gold mark for the ship you fly. Yours and For sale are two lists of cards |
| A new ship | PIP takes the row of cards at once: his lesson line word for word (so his voice clip fits), Fly it now or Later. PIP's other cards wait while he talks there |
| Standing rule kept (M6-UI-MOBILE-03) | the six numbers, the part's name and Buy & fit stay on screen without scrolling; every target 44 px or more |
| Big ships with many spots | when more than nine markers crowd the hull, padlocked ones show only in the row under it |
| Sigils at the Freeport | the broker's "they went to the Ninth" line shows when a sigil socket is opened there, not on the bay all the time |
| Words | candidate: `narrative/passes/2026-12-24-station-menus.md` |
| Lists keep their place | the redraw after each command remembers scroll by name (`data-scroll`), so hiring a captain leaves the Hangar at the jobs and the parts tray does not jump |
| Five background ticks raised | the play-through's audio check called five ambience cues silent (`ambient.beacon-click`, `dark-tick`, `dice-rattle`, `lantern-tick`, `page-tick`); their gains went up until it could measure them. Still quiet, not judged by ear |
| The browser play-through brought up to date (`tools/qa/capture.ts`) | it had not run since docking sequences, one-at-a-time intro captions, Hands-on aim and the rebuilt stations. Prepared saves now finish docking; routes go round the stations' solid arms; its one-thumbed pilot flies with the player's own "All automatic" aim setting, because it presses FIRE once and the default asks for a held button. No check was removed or loosened; one was added (the Hangar stays at the jobs after a hire). `QA_PART` and `QA_ONLY` run parts side by side or repeat a scenario, and one scenario's failure no longer hides the rest |
| PIP's "press MANAGE" lesson | tapping MANAGE counts as learning it again. The flight buttons have acted on the finger lifting since Hands-on fire, and MANAGE opens its sheet over itself, so the click the lesson listened for never came and PIP kept asking until something was built |
| Old saves inside a rebuilt station (found by the play-through) | stations got solid arms on 2026-12-10 (M7-STATION-PILOT). A save made in flight before that, where a wall now stands, closed the ship in with no way out. On load such a ship is now put at rest in the nearest open space (`clearOfStation` in `src/domain/docking.ts`, applied by the save codec's repair step). Nothing else in the save changes; schema stays 39 |

## 2026-12-25 — M6-UI-STATION, second half: Market, Jobs and People, as built (agent's choices, owner may overrule)

**Owner: "keep building, do Market, Jobs and People".** The look and way of working were approved with the mock-up
(`docs/design/station-menus/mockup.html`); talking to people while docked was approved there too, and is the one rule
that changed. No save change (schema 39), no new art, same prices and quotes.

| Topic | As built |
|---|---|
| **Talking while docked (rule change)** | from your berth you can talk to anyone within 1,000 units of the station (`DOCK_TALK_RANGE`, `atTheDock` in `src/domain/world.ts`, used by the `Talk` command). That is all 47 people who keep a desk, a berth or a barge at a station (the farthest is 968 away). The six a story sends you out to find in a sector with a station are over 2,400 away and still need flying to; their card says "Undock & fly over" and sets you on your way. In flight nothing changed: you come alongside |
| A fight or a run agreed at the desk | waits until you undock (the Achterberg convoy, Inspector Varga's crossing, Banda's siege: `tests/integration/docked-talk.test.ts`) |
| After a talk | you are back on the page you opened it from |
| The Market | your hold on one shelf, the station's goods on the other, as crates with a picture, a price and a count. Tap one and it goes on the counter: a slider with −, + and All or Fill, and one button with the exact sum. It starts at everything you hold when selling, and at five when buying |
| Refusals | as in the Workshop: the button says why (Hold full, Sold out, Not enough credits), and pressed it shakes and says the rest in red |
| Best run | a button that puts that good on the counter; the counter shows what a full hold would earn, only when it pays |
| The Jobs board | a cork board of paper slips: sort of work, where, the job in a few words, the pay. Slips keep their places when you take one, and a new one hangs where the old one was. A taken slip keeps the port's stamp and shows how far along it is. A finished job cannot be handed back by mistake |
| The People page | faces first, whoever a job wants at the head with the job's own words; NEW on those you never spoke to. Notices and gossip sit under them. The Ninth's keeper has the same look |
| Pictures | goods and faces only at whole sizes. Seven goods have no picture yet and show their small icon: relic specimen, exotic matter, bell crate, tungsten ore, capital sections, phase matrix, armour tiles |
| PIP's first-talk lesson | unchanged (it teaches flying up to someone); talking to Brrk from the People page completes it too |
| Words | candidate: `narrative/passes/2026-12-25-dock-pages.md` |
| The scripted chapter 3 run | the pirate it had to disable was destroyed because the scripted pilot hung Mara's ion cannon beside its autocannon, which wrecked the prize. Mara says to fit it in place of something; the script now does. The game is unchanged |
