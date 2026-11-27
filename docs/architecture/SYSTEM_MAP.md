# System map (M0)

Dependency direction (masterplan §05.1). Arrows mean "may import / call".

```text
src/app/main.ts ──► src/ui/hud.ts ............... DOM overlay, displays values it is given
      │        ──► src/platform/input ........... DomInput ─► TouchControls / KeyboardControls (pure)
      │        ──► src/render/flight-scene.ts ... Phaser scene (read-only view of the simulation)
      ▼
src/domain ........ clock, random, flight, sector, simulation
                    (pure: no Phaser, DOM, storage, Date, Math.random — enforced by ESLint)

tools/art ─► art/recipes + art/style ──(npm run art:compile)──► public/assets/{sprites.png, sprites.json, registry.json, bg/*.png}
src/render ◄── public/assets/registry.json (typed by src/render/asset-registry.ts)
```

## Frame flow

1. `FlightScene.update(delta)` feeds real elapsed time to `FixedStepAccumulator`.
2. For each whole 30 Hz step it reads one `FlightInput` from the input adapter and calls `Simulation.step(input)`.
3. `Simulation.step` runs `stepShip` (steering, thrust, braking, speed clamp) then `resolveCollisions` (asteroid circles, sector bounds) and publishes a new immutable state.
4. The scene draws an interpolated snapshot (previous → current), rounding positions and snapping heading to 32 steps only at the render boundary.
5. The HUD receives speed and stick state once per frame and touches the DOM only when a value changes.

## Rules that hold today

- Only `Simulation.step` changes game state. The renderer and HUD have no write path into the domain.
- Pause, tab hide and window blur clear held input and stop stepping; the accumulator drops partial time so nothing fast-forwards on return.
- The runtime reads only the compiled registry and atlas; it never reads recipes or source art.
- Sprite rectangles are presentation only; collision radii live in the domain.

## Not built yet

Application command layer, content registry, saves, economy, audio and native lifecycle adapters arrive with M1+ and must keep the same direction: input/UI → application command → domain → events → presentation.
