# M6-ART-LIGHT-01 evidence: lit sprites, layered planets, deeper stations

Built game (`npm run build`, `vite preview`), driven by a scratch Playwright script with prepared saves (onboarding skipped, the ship placed in each sector). Not `npm run qa:capture` (owner rule). "Before" is the base commit fed86d1 built the same way. `*-phone`: 844×390 CSS at deviceScaleFactor 2; `*-pc`: 1600×900 at 1. No browser errors in any run. Every picture here was looked at.

## What changed

- **Sprite lighting.** Each sector has a star (`light: { azimuth, strength }` in its background recipe). Ships, stations, rocks, drones and creatures take it as whole steps along their own palette ramp: the edge toward the star one tone up, the far edge one tone down (two for rocks and stations at their rims). The light data is made by the art compiler beside the atlas (`sprites-light.png`: per-pixel tilt and ramp slot; `sprites-ramps.png`: the ramp table), so every lit pixel is still a palette colour and the ship drawings are unchanged: ships get a one-pixel rim, outlines, glows, plumes and icons are never lit, and a rock's ore marks keep their tone (brightness is how a rich lode reads).
- **Local lights.** Engines (by throttle, flickering unless Reduce motion), muzzle flashes, beams and their hit points, explosions, and station lamps (emission anchors plus glowing pixels, at most 4 per station) light nearby sprites; the 8 strongest in view each frame.
- **Planets.** Every giant has a cloud deck that drifts at its own rate over the bands (1.6× the surface spin) and casts a shadow a pixel or two away from the star; fine streaks inside the bands; limb darkening on giants and moons; a thicker atmosphere with an outer haze on the lit side. Clouds never reach a ramp's top tone. Animated frames are now softened like the rest of the far sky (one pass of the depth blur, worked a band of rows at a time inside the sky budget), and the still PNG shown before the first frame is softened too. Reduce motion freezes the sky clock: no drifting clouds, no flicker.
- **Terminators match the star.** The compiler rejects a planet, moon or comet lit more than 50° away from its sector's star; Ore Crown's ledger (30° → −45°) and moon (−135° → −60°) were the only ones off and now face the sun at the top of the view.

## Pictures

| File | What it shows |
|---|---|
| `{anchor,cinder,pale,nacre,ember,busy}-{before,after}-phone.png` | Dock Nine (Anchor), Foundry Exchange (Cinder), Comet Approach (Pale), Farwatch (Nacre), the Ember Ring (light from the lower right) and the Tail Field (Pale, 1,020 rocks, the busiest sector) |
| `{anchor,nacre}-{before,after}-pc.png` | The same at 1600×900 |
| `zoom-anchor-station-ship.png` | 3× crop: Dock Nine's lit upper-left rim and shaded lower-right, the Kestrel's rim |
| `zoom-ember-ship-rocks.png` | 3×: light from the lower right (against the drawings' upper-left light): rock faces and the ship's right edges lift |
| `zoom-nacre-station.png`, `zoom-pale-rocks.png` | 2× / 3× station and rock fields |
| `anchor-after-phone-thrust.png`, `zoom-engine-light.png` | Turning under thrust: the rim follows the star as the hull rotates; the engines light the hull's rear |
| `pose-thrust-lit-phone.png`, `pose-thrust-ember-lit-phone.png`, `pose-dock-lit-phone.png` | After merging M6-SHIP-ANIM-01: the Kestrel in its thrust pose (Dock Nine, star upper left; the Ember Ring, star lower right) and in its dock-ready pose at rest inside Dock Nine's dock radius, lighting on |
| `zoom-pose-{thrust,thrust-ember,dock}-off-vs-lit.png` | 4× crops of the same frames with lighting switched off (left, `beltbornLighting('off')`) and on (right): the posed frame takes the rim like the rest frame |
| `planets-giants-a.png`, `planets-giants-b.png`, `planets-moons.png` | Planet close-up sheets: every changed giant and moon, frame t = 0 as compiled, before and after (hard pixels; the game softens them) |

## Frame timing

`window.beltbornTiming()` while flying a slow figure. **The container was heavily loaded by other agents (load average 5 to 12)**, so the frame interval swings by whole vsyncs between runs of the same build; the in-page A/B below is the fair comparison.

**In-page A/B, Tail Field (1,020 rocks)**: one page, the new QA hook `beltbornLighting('full' | 'off')` switched back and forth 8 times (off puts every sprite back on Phaser's own pipeline), about 2 s of flight each. ms, mean / p50 / p95 / p99:

| View | Lighting | Frames | Frame interval | Scene update | Draw (CPU) |
|---|---|---|---|---|---|
| phone 844×390@2 | full | 443 | 35.2 / 35.0 / 50.0 / 60.0 | 1.52 / 1.30 / 3.10 / 4.80 | 1.34 / 1.10 / 2.90 / 6.30 |
| phone 844×390@2 | off | 459 | 35.8 / 33.4 / 51.7 / 70.0 | 1.75 / 1.30 / 3.30 / 8.00 | 0.96 / 0.80 / 1.70 / 5.30 |
| PC 1600×900@1 | full | 569 | 29.7 / 30.0 / 38.3 / 41.7 | 1.50 / 1.10 / 3.70 / 6.20 | 1.32 / 0.90 / 4.40 / 6.40 |
| PC 1600×900@1 | off | 568 | 29.9 / 30.0 / 38.3 / 41.7 | 1.40 / 1.10 / 3.40 / 5.60 | 0.91 / 0.70 / 1.90 / 4.40 |

The frame interval does not move (the software-GL fragment work shows up there and is inside the noise). Phaser's draw submission costs about 0.4 ms more on average (p95 +1.2 to 2.5 ms): the extra texture units and the pipeline switches between lit sprites and the overlay graphics. Total rendering stays far inside the masterplan's 9 ms. No player-facing quality setting was added; the QA hook and `FlightScene.setLightQuality` (`full`, `star`, `off`) are there if a phone run says otherwise.

**Sky bodies** (the living planets), Node, 1,500 scheduler steps after warm-up, ms per frame avg / p95: Dock Nine 0.067 / 0.110 → 0.163 / 0.254; Tail Field 0.205 / 0.420 → 0.274 / 0.527; Foundry 0.085 / 0.108 → 0.202 / 0.266; the Shale 0.075 / 0.108 → 0.192 / 0.273. The budget went from 5,000 to 6,000 pixel units per frame; softening and clouds make a planet refresh about 1.6× less often (Dock Nine's two bodies: 230 → 142 finished frames in 30 s; the Tail Field's comet: 33 → 19, about every 1.6 s).

Back-to-back separate-page runs of the base build and this branch (same loaded container) are in `timing-runs.md`.

## Not verified

- No phone or real GPU: software WebGL only. The shader needs `OES_standard_derivatives` (near universal on WebGL 1); without it the game draws as before.
- Weapon-fire and explosion lights were not caught in a screenshot (no fight was staged); they use the same light path as the engines, which was.
- Pose frames (M6-SHIP-ANIM-01) live in a second atlas; it has its own light data (`poses-light.png`, laid out like `poses.png`) and the shader picks the light texture and texel size by the atlas being drawn. A test checks every pose frame's data and that a posed Kestrel's light matches its rest frame wherever the pose left the surrounding pixels unchanged. Which pose frame was on screen in the dock shot was inferred from the rules (inside the dock radius, at rest), not read back.
- The damaged-hull looks (a different texture from the atlas) are drawn unlit.
- All art stays candidate until the owner reviews it.
