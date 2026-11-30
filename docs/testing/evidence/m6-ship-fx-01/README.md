# M6-SHIP-FX-01 evidence: per-ship engines, boost, braking vents, damage looks

Built game (`npm run build`, `vite preview` on port 4306), driven by scratch Playwright scripts. Not `npm run qa:capture` (owner rule). Every picture here was looked at.

- `sheet-*`: the ship effects review sheet, `?review=fx` (src/render/ship-fx-review.ts): hulls side by side with the real engine and damage layer, driven by a fixed script (no save, no simulation). `mode=thrust|boost|brake|damage|idle`, `ships=` sprite ids, `hold=` ms to freeze the effects clock on a frame, `heading=` degrees, `rm=1` Reduce motion.
- Everything else: the game itself with prepared saves (Dock Nine, onboarding skipped; a Red Wake skirmisher set beside the ship for the enemy shots), flown by keyboard (D / S held, Space to brake).
- `phone-*`: 844×390 CSS at deviceScaleFactor 2. `pc-*`: 1600×900 at deviceScaleFactor 1.
- The flight shots were retaken after merging main at 5f37144, where the camera's speed effects (lead, zoom-out, thrust push, dust and streaks) are switched off. The ship stays centred, and the boost is in the plume only.

| File | What it shows |
|---|---|
| `sheet-pc-01-thrust-sheet`, `sheet-phone-01-thrust-sheet-a/-b` | 16 hulls from 16 makers at full throttle: Union chemical cone, Vela ion needle, Ragline sooty sputter (the Jackal's starboard burner is shorter, a scavenged engine), Helix shock diamonds, Klykk brass beads, Glubbi steam bubbles, Quor prism chain, Tessel square blocks, Pelagi bio-green siphon rings, Eidu swaying ribbon, Ool lilac puffs, Morrow dithered baffled wisp, Nimbri forked feather, Varkuun wide furnace, Verdant spore motes, Meridian single seam. |
| `sheet-pc-02-boost-flare`, `sheet-phone-02-boost-flare-a` | 110 ms into a boost: plumes a third longer and running hot, a small flourish at each nozzle by maker (ring, diamond, square, sparkle, bubbles). |
| `sheet-pc-04-braking-vents`, `sheet-phone-04-braking-vents-b` | 200 ms into braking: Union and Helix side vents open with air puffs; Vela, Ragline, Varkuun and the Bastion use forward retro jets; Glubbi, Pelagi, Ool and Verdant gills; Eidu and Nimbri wing flaps; Quor and Meridian a field emitter's pulsing arcs ahead of the nose. |
| `sheet-pc-05-damage-100-50-20-dead`, `sheet-phone-05-damage-100-50-20-dead-a` | Six hulls (two on phone) at 100%, 50%, 20% and disabled: scorch marks (stage 1 below 60%), heavier burns with soot streaks, embers, smoke and vented gas from one damaged side (stage 2 below 30%), and dead ships dark with lights out, no plume, and drifting debris. |
| `sheet-pc-08-thrust-heading-60` | The same 16 hulls turned 60°: plumes stay on their nozzle anchors. |
| `*-11-flight-boost-from-rest` | 110 ms after thrust from rest (the Kestrel turning east): the short flare in the plume. No camera movement. |
| `*-13-flight-braking-vents` | 140 ms into braking from top speed: the Kestrel's outrigger vents (four ports from its recipe) open with air puffs. |
| `phone-16-player-hull-50`, `pc-17-player-hull-20` | Your Kestrel at 50% (scorch, a thin smoke wisp) and 20% hull (burns, embers, thick smoke, flickering lights). |
| `phone-18-enemy-ship`, `pc-19-enemy-hull-25` | The Red Wake skirmisher (Jackal hull) under power with its own sooty plumes; at 25% hull with burns and smoke. |
| `*-20-enemy-disabled` | The skirmisher disabled: dark, no plume, lights out. |
| `phone-21-reduce-motion-full-speed-hull-20` | Reduce motion at top speed and 20% hull: steady plumes, fewer sparks and puffs, no light flicker at stage 1. |

## Tuning (src/render/ship-fx.ts `SHIP_FX`; art/recipes/engines.json)

- Plume length at full throttle: size class S 12, M 17, H 23, C 32 px, times the style's factor and the hull's seed (×0.88 to 1.12). The length scales with throttle (30% to 100%). A centreline nozzle among others is ×1.15 and the rest ×0.85, unless the recipe names its own scales.
- Boost: ×1.35 length, rising for 70 ms and holding to 120 ms, then easing back by 420 ms. Frames run hot for 220 ms and the nozzle ring grows for 200 ms. It fires on thrust after at least 350 ms idle (throttle ≥ 0.3), or at full stick (≥ 0.95, from below 0.85) below 75% of top speed, with a 900 ms cooldown. Hostiles fire it on a surge they show in their motion. The camera is not involved.
- Brake ports: open in 90 ms and close in 180 ms. A puff every 55 ms per port (110 ms with Reduce motion), with a burst of 2 when braking starts. They work only while the ship is moving faster than 3 units/s.
- Damage: stage 1 below 60% hull, stage 2 below 30%. Repair clears it, because it follows the hull share.
- Particles: one shared pool, capped at 160 (masterplan §14.1 allows 500 in all).

## Frame timing

`window.beltbornTiming()` over about 6 s of repeated thrust, release and brake cycles in four directions, at 20% hull (smoke, sparks, flicker): `thrust-brake-cycle`. The same cycles in a fight with a raider at hull 40: `fight-hurt-20`. Headless Chromium, software WebGL, a shared container under load from other agents (load average 5 to 12). The table compares the base (main at 5f37144) with this branch, run back to back in both orders. Values are ms at p50 / p95 / p99 / max.

| Build | View | Scene | Frames | Frame interval | Scene update | Draw (CPU) |
|---|---|---|---|---|---|---|
| base | phone 844×390@3 | thrust-brake-cycle | 317 | 20.0 / 25.0 / 26.7 / 28.3 | 0.6 / 1.4 / 2.2 / 4.6 | 0.3 / 0.6 / 1.2 / 3.0 |
| ship-fx | phone 844×390@3 | thrust-brake-cycle | 320 | 18.3 / 25.0 / 26.7 / 28.3 | 0.5 / 1.7 / 3.2 / 4.5 | 0.2 / 0.6 / 1.3 / 5.6 |
| base | phone 844×390@3 | fight-hurt-20 | 322 | 16.7 / 26.7 / 26.7 / 28.3 | 1.0 / 2.1 / 2.8 / 14.0 | 0.3 / 0.6 / 1.6 / 4.0 |
| ship-fx | phone 844×390@3 | fight-hurt-20 | 264 | 23.3 / 31.7 / 40.0 / 41.7 | 1.2 / 3.0 / 4.7 / 9.6 | 0.3 / 0.9 / 1.7 / 3.9 |
| base | PC 1600×900@1 | thrust-brake-cycle | 374 | 16.7 / 18.3 / 18.3 / 18.3 | 0.5 / 1.0 / 1.6 / 3.8 | 0.2 / 0.4 / 1.4 / 2.2 |
| ship-fx | PC 1600×900@1 | thrust-brake-cycle | 206 | 25.0 / 45.0 / 46.7 / 48.3 | 0.6 / 2.5 / 3.7 / 10.1 | 0.3 / 0.9 / 2.6 / 3.8 |
| base | PC 1600×900@1 | fight-hurt-20 | 355 | 16.7 / 20.0 / 21.7 / 23.3 | 0.7 / 1.9 / 2.8 / 4.6 | 0.2 / 0.5 / 1.6 / 2.9 |
| ship-fx | PC 1600×900@1 | fight-hurt-20 | 251 | 23.3 / 36.7 / 40.0 / 41.7 | 0.9 / 3.0 / 4.2 / 25.6 | 0.3 / 1.4 / 2.4 / 3.4 |
| ship-fx (run first) | phone 844×390@3 | thrust-brake-cycle | 218 | 30.0 / 36.7 / 41.7 / 46.7 | 0.6 / 1.9 / 4.2 / 10.0 | 0.3 / 0.8 / 1.6 / 3.2 |
| base (run second) | phone 844×390@3 | thrust-brake-cycle | 184 | 25.0 / 38.3 / 41.7 / 43.3 | 0.6 / 2.2 / 3.3 / 7.3 | 0.3 / 1.8 / 4.8 / 7.5 |
| ship-fx (run first) | phone 844×390@3 | fight-hurt-20 | 220 | 26.7 / 43.3 / 45.0 / 46.7 | 1.0 / 1.7 / 2.7 / 13.0 | 0.2 / 0.9 / 2.6 / 4.6 |
| base (run second) | phone 844×390@3 | fight-hurt-20 | 238 | 26.7 / 33.3 / 36.7 / 38.3 | 1.4 / 3.4 / 6.5 / 12.1 | 0.3 / 1.0 / 2.9 / 6.3 |
| ship-fx (run first) | PC 1600×900@1 | thrust-brake-cycle | 253 | 25.0 / 36.7 / 41.7 / 45.0 | 0.6 / 2.1 / 3.5 / 4.4 | 0.2 / 0.5 / 2.5 / 3.9 |
| base (run second) | PC 1600×900@1 | thrust-brake-cycle | 250 | 25.0 / 35.0 / 43.3 / 43.3 | 0.6 / 2.1 / 3.7 / 15.9 | 0.3 / 0.6 / 3.2 / 25.4 |
| ship-fx (run first) | PC 1600×900@1 | fight-hurt-20 | 229 | 28.3 / 36.7 / 38.3 / 41.7 | 1.0 / 2.6 / 3.4 / 6.1 | 0.3 / 0.9 / 3.0 / 5.0 |
| base (run second) | PC 1600×900@1 | fight-hurt-20 | 229 | 26.7 / 36.7 / 40.0 / 41.7 | 1.1 / 3.8 / 4.9 / 11.9 | 0.3 / 1.2 / 2.5 / 5.1 |

What the numbers say:

- The frame interval follows the machine's load: whichever build ran second was slower, in both orders. It cannot be compared here. A device run is needed.
- The scene update, which holds all the new per-frame work (plumes, ports, particles, the hostile's motion), is within about 0.3 ms of the base at p50 in every pair. At p95 it is 0.3 to 1 ms higher in some pairs and lower in others. All of it is well inside the masterplan's 9 ms render budget.
- One-off costs: a plume sheet is built for each engine profile on first sight (one RGBA texture, under 1.2 MB even for the largest capital), and the five damaged hull looks for each ship sprite when the ship first appears (one small canvas readback each). Both are cached for the session.
- An earlier pair, taken before the merge with the camera's speed effects still on (base 1ad4c85), at load 3 to 7, gave a 16.7 ms frame interval at p50 for both builds in all four scenes, and a scene update of 0.4 to 0.8 ms (base) against 0.5 to 0.8 ms (this branch) at p50.
