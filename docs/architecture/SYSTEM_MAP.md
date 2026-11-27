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
- **Save versions.** Schema 2 adds the colony. Schema 1 saves are validated against the old shape, migrated, then checked against current rules; `tests/fixtures/` holds a real v1 save.
- **Effects are visual only.** Beam, sparks, ore fragments and markers never grant anything.

## Not built yet

Drones, combat, fleets, multiple sectors, audio and native lifecycle adapters (M2+). They must use the same shape: command → domain → events → presentation, with new state covered by the save schema and a migration.
