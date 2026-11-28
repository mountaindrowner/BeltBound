# Frame timing (QA run)

Measured by `npm run qa:capture` in **headless Chromium with software WebGL on a shared cloud container**, at an 844×390 CSS-pixel viewport at 3× (2532×1170 device pixels). This is a regression baseline, not a phone measurement: the masterplan §14.1 budgets need real devices (an older iPhone, a midrange Android, a small phone, a tablet).

Masterplan budgets at 60 fps: simulation ≤ 4 ms, rendering ≤ 9 ms, other/UI ≤ 3 ms per frame; judge p95/p99, not averages; memory ≤ 350 MB; cold load ≤ 8 s.

- *Simulation*: the fixed 30 Hz game steps run in that frame (about half the frames at 60 fps run none).
- *Scene update*: our per-frame render-side work before Phaser draws (sprites, overlays, effects, HUD hand-off).
- *Draw*: Phaser's render pass, CPU side (building and submitting the WebGL batches; the GPU work itself is not timed).
- *Frame interval*: time between frames, which includes everything; headless Chromium paces frames at 60 Hz, so it shows dropped frames, not headroom.
- The browser rounds `performance.now()` to 0.1 ms, so values of 0.0–0.1 mean "under a tenth of a millisecond".
- Each scene: a fresh page loaded from a save placed in the field, 1.5 s to settle, then about 16 s of flying a slow figure through it. Cold load is page start to the first playable frame with the save already on the device.

| Scene | Frames | Frame interval ms p50 / p95 / p99 / max | Simulation ms p95 / p99 / max | Scene update ms p95 / p99 / max | Draw ms p95 / p99 / max | JS heap | Cold load |
|---|---|---|---|---|---|---|---|
| Shale Belt, centre of The Shale (40 rocks in 700 units, the densest field) | 502 | 16.7 / 16.7 / 16.7 / 16.7 | 0.2 / 0.3 / 0.8 | 1.1 / 1.5 / 2.0 | 0.4 / 0.4 / 0.7 | 26 MB | 0.6 s |
| Ember Ring, the Ember Seam between two heat vents | 502 | 16.7 / 16.7 / 16.7 / 16.7 | 0.2 / 0.4 / 3.0 | 1.3 / 1.8 / 3.2 | 0.6 / 0.9 / 1.0 | 30 MB | 0.7 s |
