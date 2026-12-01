# M6-SHIP-ANIM-01 evidence: ship part animation from the recipes

Built game (`npm run build`), served from `dist`, driven by scratch Playwright scripts. Not `npm run qa:capture` (owner rule). "Before" is the same branch point (fed86d1) built before this change. Every picture here was looked at. No browser errors in any run.

- `before-*` / `after-*` strips: the ship effects review sheet, `?review=fx` (src/render/ship-fx-review.ts), one ship, 844×390 CSS at deviceScaleFactor 2, cropped round the ship; one frame per `hold=` time (ms on the effects clock). New review modes: `mode=accel` (full thrust for 600 ms, then let go), `dock`, `undock`, `hit` (a hull hit from the east at 100 ms), `loose` (20% hull); `pose=1` names the pose frame under each ship.
- `*-ingame-*`: the real flight scene (`?e2e=1`, Dock Nine start), flown by keyboard (W, S, Space). `*-strip-*` crops round the ship at 2x.
- `sheet-phone-*`: 844×390 at deviceScaleFactor 2; `sheet-pc-*`: 1600×900 at deviceScaleFactor 1; one or two hulls per maker, labels name the pose shown.

| File | What it shows |
|---|---|
| `before-01-kestrel-accelerate`, `before-ingame-phone-strip-rest-thrust-released` | Before: the Kestrel is one still image; only the plume changes under thrust. |
| `after-01-kestrel-accelerate-then-release` | 0, 80, 200, 400 ms under full thrust, then 50, 200, 400, 700 ms after letting go: the thruster arms are pushed back one pixel, then two (the plumes and engine kits ride with them), then ease back to rest. |
| `after-ingame-phone-strip-rest-thrust-released` | The same in the game: rest, thrust (arms back two pixels), 160 ms after release (one pixel, on the way back). |
| `after-02-kestrel-dock-fold`, `after-03-kestrel-undock-open` | Docking: the tool forks (and the cutter and gun on them) retract into the core and the arms tuck forward, over about 400 ms; undocking opens them again. |
| `after-ingame-phone-strip-open-vs-docking-fold` | In the game: open at the start inside Dock Nine's radius (a ship that starts or undocks there does not fold), then folded after flying out and coming back in slowly. |
| `before-04-kestrel-hit`, `after-04-kestrel-hull-hit` | A hull hit from the east: before, nothing on the hull moves; after, the hull is knocked one pixel west for 90 ms and the arms and forks jolt back for 180 ms, then settle. |
| `after-05-kestrel-loose-arm-20pct` | At 20% hull the port arm rattles off its struts now and then (fifth frame), under the existing scorch and smoke. |
| `after-06-kestrel-reduce-motion-hit-and-accel` | Reduce motion: no knock-back and no jolt on a hit (no loose rattle and no idle cycle either; thrust, brake and dock poses snap instead of easing; the lamp burns steady). |
| `after-07-manta-idle-breathing`, `after-08-lantern-dish-sweep` | Idle life: the Manta's wingtips breathe and its tail sways; the Lantern's dish sweeps side to side. |
| `after-09-needle-thrust-brake-dock` | The Needle's nacelles trail back under thrust. |
| `sheet-*-thrust`, `-brake`, `-dock`, `-idle`, `-loose` | Contact sheets across the 16 maker families: generic nozzle motion by family, the running lamp, and the bespoke ships. |
| `sheet-pc-all-hulls-thrust`, `-dock` | Every hull and Kestrel loadout below capital size, under thrust and docking (overlapping cells; for coverage, not looks). |
| `before-sheet-pc-thrust` | The 16-family sheet before. |

Not shown: the Docked hold (the ship stays in view, folded, for 360 ms behind the station panel) and a hostile's knock-back in a real fight; both run through the same code as the review sheet and are covered by unit tests.
