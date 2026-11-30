# System map (M1)

Dependency direction (masterplan §05.1). Arrows mean "may import / call".

```text
touch / keyboard ─► src/platform/input ─┐
DOM buttons ─► src/ui (hud, panels) ────┤
                                        ▼
                         src/application/game.ts   dispatch(command) · step(input) · subscribe(events)
                                        │
                 ┌──────────────────────┼─────────────────────────┐
                 ▼                      ▼                         ▼
      src/domain/commands.ts   src/domain/world-step.ts   src/application/selectors.ts
      (validate, then one       (one fixed 30 Hz tick:     (read-only views for UI:
       atomic new state)         flight, collisions,        HUD, target, trade quotes,
                                 mining accumulator)        workshop dry runs, dialogue)
                 └──────────┬───────────┘
                            ▼
              src/domain: state, market, stats, tutorial, flight, sector, random
              (pure: no Phaser, DOM, storage, Date, Math.random — enforced by ESLint)

content/*.json ─► src/content/load.ts (zod + cross checks) ─► Content (read-only definitions)
game events ─► src/app/main.ts autosave policy ─► src/application/save-service.ts ─► SaveStore (IndexedDB)
src/render/flight-scene.ts: reads game.state each frame, draws; subscribes to events for effects only
tools/art ─► art/recipes ──(npm run art:compile)──► public/assets ─► src/render
```

## Rules that hold today

- **One write path.** UI, input and rendering change the game only through `Game.dispatch` and `Game.step`. Selectors and the scene are read-only.
- **Atomic commands.** A command validates target, ownership, range, cost, capacity, power and versions before producing a new state; on failure the old state object is returned unchanged.
- **Exactly once.** Every command has an id and replays are no-ops. Market commands carry the quote version, fitting commands the fit version; stale ones are refused. A dialogue node's effects apply once, ever.
- **Integers for anything owned.** Credits, cargo, yields and stock are safe integers; ore moves in whole units through an integer accumulator. Only ship kinematics are floating point.
- **Previews equal reality.** Trade totals and fitting deltas shown in the UI come from the same functions the commands use.
- **Pauses.** A conversation freezes the world in the domain. The menu and a hidden tab stop stepping in the scene; held input is cleared on blur, pause, panel changes and pointer cancel.
- **Durability.** Saves are written to the slot that does not hold the newest valid save, read back and verified; load picks the newest slot that passes checksum, schema and rule checks.
- **Colony.** `stepColony` runs every tick wherever the ship is. Inputs leave storage only when a batch starts; reserved inputs still count against capacity, so a cancel can always return them; outputs enter storage only when there is room; power is granted in build order. Orders, building and transfers need the ship within reach of the rock.
- **Drones.** `stepDrones` runs after the colony each tick: a small state machine per drone (home → outbound → working → inbound). Every unit comes from a real source (a rock, colony storage) and goes to a real sink (storage, the station market, at the same unit-by-unit price as the player). A drone holding cargo when its job changes brings it home.
- **Offline production.** `applyOffline` credits real time since `wallClockMs` (stamped on every save), capped at 30 minutes, to colony machines only; drones, the ship and markets do not move. The result depends only on the saved state and the current time, so reloading the same save twice cannot pay twice.
- **Combat.** `stepCombat` runs after the ship moves: spawns one pirate when due (never during onboarding or inside a station's safe zone), moves it through approach → attack (circling, charge/fire/reposition rhythm) → flee, applies integer milli-point damage both ways (shields first, recharge after 5 s), pays bounties, and tows a disabled ship to the station. Player weapons auto-aim at the selected hostile when in range. Once a pirate's shield is down, hits also fill its disable meter (weapon `disablePermille`); a full meter takes its engines and guns down for 20 s (it holds still, holds fire, does not recharge or flee).
- **Boarding.** `stepBoarding` (src/domain/boarding.ts) runs after combat: an attached link counts 150 ticks and breaks on range (60 + the target's radius), returning shields, docking or a jump. At the end, `contest` decides deterministically (certain, needs a charge, impossible); a capture parks the prize at the system's first station, damaged and empty, and costs reputation with its faction. The HUD's BOARD button and the command share `boardingBlocker` and `contest`. `SellShip` sells parked ships to the station broker.
- **Fleet.** The ship being flown lives in the top-level `hullId`, `fit`, `fitVersion` and `combat` fields; other owned ships wait in `hangar` with their own fit and hull. Switching swaps them atomically while docked, bumps `fitVersion` so stale fitting commands fail, and refuses if the cargo would not fit. A module instance can be fitted to at most one ship across the whole fleet. Stats, flight profile, collision radius and sprite all derive from the active hull.
- **Sectors.** A system has several sectors joined by two-way gates. The current sector's rocks are `asteroids`; other visited sectors are parked in `sectorRocks` with the tick the player left. `enterSector` (src/domain/world.ts) parks, loads, generates on first visit (from the sector's seed), or refreshes after 15 active minutes away, and clears anything tied to the old sector (target, mining, firing, the pirate). Drones read and write their colony's sector through `rocksIn`/`withRocks`, wherever the player is. The passive scanner charts landmarks within 600 units (`seen.<id>` flags); salvage is once only (`salvaged.<id>`).
- **Contracts.** `src/domain/contracts.ts`: boards are made on docking (or towing), seeded per station and offer number, refilled after two offers leave and refreshed after 10 active minutes away. `stepContracts` counts raiders destroyed or captured in a bounty's sector each tick; deliveries and surveys are checked at hand-in by `completionBlocker`, which the Jobs tab and the command share.
- **Factions.** `src/domain/reputation.ts`: every standing change goes through `changeReputation` (events for the change and band crossings). Station prices (`priceAt`), board size, contract refusal, restitution and raid timing all read the band, and the Workshop, Hangar and Jobs views call the same functions as the commands.
- **Scanning.** `src/domain/scanner.ts`: `pulseSignals` (read-only, used by the command and the pings), `deepScanBlocker` (command and HUD), `stepScanner` (per tick, after contracts). Signals and scans are flags (`signal.<id>`, `scanned.<id>`, `seen.<id>`); rocks known this visit live in `scanner.knownRocks` and clear on a jump.
- **Fleet.** `src/domain/fleet.ts`: `planJob` (shared by `AssignJob` and the Hangar) gives trip timings, units, expected sale and wear; `stepFleet` runs after the scanner each tick, moving each working ship through out → work → back → unload and selling at its home station through the same market quotes as the player. Not run by `applyOffline`.
- **Hazards and lanes.** `src/domain/hazards.ts` runs before combat each tick (so a burned-out hull uses the normal tow). Gates carry `fuel`; `Jump` spends fuel cells on lanes between systems. `decodeSave` fills markets for content added since the save was written.
- **Languages.** `src/domain/language.ts`: `learnPhrase` is the only way knowledge grows (dialogue effects, phrasebooks, chatter on a pulse, landmark logs on salvage or deep scan, job milestones all call it); `translate` picks the authored text for the current rank; `clauseBonusPermille` is shared by `CompleteContract` and the Jobs board.
- **Sound.** Decisions are pure (`src/audio/routing.ts`: event cues, loops, weapon cadence, debounced mood; `src/audio/music.ts`: the sequencer). `src/app/audio-director.ts` applies them each event and frame to `src/platform/audio/web-audio-engine.ts`, the only code that touches Web Audio. The domain knows nothing about sound.
- **Maps and courses.** `src/application/navigation.ts` builds sector, system and Reach views from state and content, routes courses through gates (breadth-first) and gives the next waypoint. A course is a player intent held by the app, not game state.
- **Missions.** `src/domain/missions.ts`: `stepMissions` runs after every command (in `applyCommand`) and every tick (in `stepWorld`); it counts the step's events into the current stage, latches objectives, applies stage effects and, once per mission id, rewards; auto missions start when their prerequisites complete. `applyEffects` is the one effect whitelist for dialogue choices, stage effects and rewards; `choiceBlocker` gates choices for both the command and the dialogue panel. The HUD strip, journal, comms button and markers read `objectiveStatus`/`nextObjective` through `selectors.ts` and `navigation.ts`. Content locks (`requires` on claim sites and gates, `appearsWith`/leaving flags on contacts) are data checked by the commands and the selectors alike. Stages may hold alternative routes (shared objectives plus any one route). Command points follow the campaign chapter (`campaignChapter`).
- **Trade.** `src/domain/trade.ts`: every price (Sell, SellAll, Buy, the Trade tab, trade objectives) goes through `tradeSellQuote`/`tradeBuyQuote`, which include station brokerage (flag reductions, standing surcharges); `marketMemory` records what the player saw at each station on dock, undock and tow.
- **Encounters.** `src/domain/encounters.ts`: scripted enemies armed by the `encounter` effect wait at a post; they take the single enemy slot when the ship enters their radius, withdraw past the leash, and keep their phase. Boss phases come from the enemy definition (thresholds, weapons, telegraphs, regroup).
- **Front end.** `src/app/front-end.ts` runs boot, title, menu and the story intro on its own canvas (`src/render/cinematic.ts`, `intro-scenes.ts`, `intro-script.ts`) while the Phaser loop sleeps; bespoke scenes come from the registry's `scenes`, with procedural fallbacks.
- **Coaching.** `src/application/coach.ts` turns the tutorial pointer and `lessonsDue` into one coach card and a highlight target; `src/ui/coach.ts` draws it without catching touches. Lessons and replay are domain state (`tutorial.lessons`, `tutorial.replay`).
- **Portraits.** `content/portraits.json` maps speakers to PixelLab portrait ids; `src/ui/portraits.ts` resolves a speaker and expression to the registry's `portraits`.
- **Sky.** `src/render/sky-body.ts` is a pure model of giants, moons and suns; the flight scene renders its frames within a pixel budget (ADR 0002).
- **Colony advice.** `src/domain/colony-flow.ts` forecasts a minute of colony flow from machine status and exact drone trip timings; `selectColony` ranks the bottleneck and recommends a fix using `buildBlocker`/`droneBuyBlocker`, the same functions the Build and BuyDrone commands use.
- **Save versions.** Schema 1 → 2 adds the colony, 2 → 3 adds drones and `wallClockMs`, 3 → 4 adds combat and encounters (and fits the starter autocannon older Kestrels lacked), 4 → 5 adds the fleet, 5 → 6 adds parked sectors, 6 → 7 adds the disable meter and the boarding link, 7 → 8 adds contracts, 8 → 9 adds the scanner, 9 → 10 adds fleet jobs, 10 → 11 adds languages, 11 → 12 adds missions, comms and supplies, 12 → 13 adds remembered prices, scripted encounters and boss phases, 13 → 14 adds tutorial lessons and the coaching replay, 14 → 15 turns the colony into a list of colonies under a claim licence, 15 → 16 adds the encounter wing, set-piece scenarios and fleet trade orders, 16 → 17 adds ship systems (heat, subsystems, adaptive plating, the phase screen, missiles) and enemy subsystems, 17 → 18 adds expeditions (launch state, haul books, escorts) and industry (yard queues, vouchers) and a `yard` field on buildings, 18 → 19 adds wild fauna, vaults, organism scans and burning spores (and `spores: null` on missiles in flight), 19 → 20 adds the saved message log (the newest 200 messages by category). The decoder validates a save against its own version's schema and then applies one migration step at a time. Each old version is validated against its own shape, migrated step by step, then checked against current rules; `tests/fixtures/` holds a real save from each old version.
- **Effects are visual only.** Beam, sparks, ore fragments and markers never grant anything.

## Not built yet

Audio and native lifecycle adapters, fleet orders, faction consequences, other systems. They must use the same shape: command → domain → events → presentation, with new state covered by the save schema and a migration.
