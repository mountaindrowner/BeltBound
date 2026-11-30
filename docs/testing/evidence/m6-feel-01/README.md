# M6-FEEL-01 evidence: flight feel, hit feedback, defeat explained

Built game (`npm run build`, `vite preview` on port 4303), driven by a scratch Playwright script with prepared saves (Dock Nine, onboarding skipped; a Red Wake skirmisher set to attack for the hit and defeat shots). Keyboard flight (D / W / S held, Space to brake). Not `npm run qa:capture` (owner rule). Every picture here was looked at.

`phone-*`: 844×390 CSS, deviceScaleFactor 2 (the canvas is 640×270 logical at 2×, letterboxed: the existing `fitView` rule at DPR 2, unchanged). `pc-*`: 1600×900, deviceScaleFactor 1 (533×270 logical at 3×).

| File | What it shows |
|---|---|
| `*-01-idle` | At rest: ship centred, the speed gauge (chevron icon, empty bar) as the fourth vitals row. |
| `*-02-coasting` | Coasting slowly (about 24% of top speed): almost no lead, no widening, plain dust specks. |
| `*-03-thrust-push` | 150 ms after thrust starts (about 55%): the push (view lags 4 px, exhaust at its largest frame) and the lead starting. |
| `*-04-full-speed-lead-zoom-streaks` | Top speed east: the ship back left of centre (lead 107 px on phone, 90 on PC), the view widened (canvas 725×306 / 604×306 logical, zoom 0.886), dust drawn as streaks, the gauge full and bright. |
| `*-05-braking` | 220 ms of braking: the view easing back toward the ship and narrowing (zoom 0.95), brake button lit. |
| `*-06-full-speed-diagonal` | Top speed south-east: the lead follows the motion (ellipse: 54, 39). |
| `*-07-full-speed-north-near-dock` | Top speed north past the dock: the lead upward (45 px, the short axis), vertical streaks. |
| `*-08-reduce-motion-full-speed` | Reduce motion at top speed: ship centred, no widening, no streaks (a few still specks). |
| `*-09-shield-hit-pulse` | A shot on the shield: a solid flash then segmented ring round the hull, brightest toward the shooter; the shield bar rings. |
| `*-10-hull-hit-sparks` | A shot on the hull (shield down): the red flash, a hot pop on the side facing the shooter, sparks; the hull bar rings red. |
| `*-11-hull-breached-card` | Beaten and towed: "HULL BREACHED · Beaten by Red Wake skirmisher · Towed to Dock Nine · Tow fee 240 Cr · Lost 3 ferrite ore · Hull patched to 30%: repair in the Workshop", over the station sheet, game paused until Continue. The same line is in the message log (category combat). |
| `pc-12/13` | The same idle view before (base d5b5b8b) and after the depth of field. |
| `pc-14` | A 2× crop of the starfield, before (left) and after (right): stars keep most of their light with a soft halo; dithered nebula edges are smoothed. The two sharp single pixels on the right are play-layer dust. The planet (a living sky body) stays sharp. |

## Frame timing

`window.beltbornTiming()` over 6 s per scene, headless Chromium with software WebGL on a shared container. **The machine was heavily loaded by other agents** (load average 5 to 12 during every run), so the frame interval swings by a whole vsync between runs of the *same* build; compare runs taken back to back. ms, p50 / p95 / p99 / max.

Base build (d5b5b8b) and this branch, back to back (load 9 to 12):

| Build | View | Scene | Frames | Frame interval | Scene update | Draw (CPU) |
|---|---|---|---|---|---|---|
| base | phone 844×390@3 | idle near dock | 228 | 25.0 / 35.0 / 38.3 / 41.7 | 0.4 / 0.7 / 0.9 / 5.7 | 0.2 / 0.3 / 1.0 / 4.3 |
| M6-FEEL-01 | phone 844×390@3 | idle near dock | 316 | 18.3 / 23.3 / 26.7 / 28.3 | 0.4 / 0.8 / 1.7 / 6.1 | 0.2 / 0.4 / 3.9 / 8.8 |
| base | phone 844×390@3 | top speed, open space | 223 | 26.7 / 40.0 / 45.0 / 46.7 | 0.4 / 1.1 / 1.4 / 6.8 | 0.2 / 0.3 / 1.1 / 7.4 |
| M6-FEEL-01 | phone 844×390@3 | top speed, open space | 197 | 28.3 / 46.7 / 53.3 / 55.0 | 0.5 / 1.7 / 8.0 / 11.2 | 0.3 / 0.6 / 2.4 / 11.1 |
| base | phone 844×390@3 | top speed near dock | 163 | 25.0 / 46.7 / 56.7 / 63.3 | 0.5 / 0.9 / 1.4 / 1.8 | 0.2 / 0.4 / 1.3 / 2.2 |
| M6-FEEL-01 | phone 844×390@3 | top speed near dock | 187 | 30.0 / 51.7 / 53.3 / 56.7 | 0.4 / 2.5 / 8.6 / 10.9 | 0.2 / 0.5 / 1.5 / 2.4 |
| base | PC 1600×900@1 | idle near dock | 194 | 25.0 / 46.7 / 55.0 / 55.0 | 0.4 / 0.7 / 2.7 / 5.0 | 0.2 / 0.3 / 0.7 / 1.3 |
| M6-FEEL-01 | PC 1600×900@1 | idle near dock | 277 | 20.0 / 28.3 / 31.7 / 31.7 | 0.3 / 0.7 / 1.5 / 6.0 | 0.2 / 0.3 / 2.0 / 4.0 |
| base | PC 1600×900@1 | top speed, open space | 232 | 23.3 / 36.7 / 41.7 / 43.3 | 0.4 / 1.0 / 2.6 / 8.8 | 0.2 / 0.4 / 0.8 / 2.7 |
| M6-FEEL-01 | PC 1600×900@1 | top speed, open space | 203 | 28.3 / 35.0 / 36.7 / 38.3 | 0.4 / 1.9 / 6.6 / 12.5 | 0.2 / 0.6 / 1.8 / 5.5 |
| base | PC 1600×900@1 | top speed near dock | 281 | 21.7 / 26.7 / 28.3 / 28.3 | 0.4 / 0.8 / 1.2 / 2.4 | 0.2 / 0.4 / 2.1 / 4.6 |
| M6-FEEL-01 | PC 1600×900@1 | top speed near dock | 216 | 26.7 / 35.0 / 38.3 / 38.3 | 0.4 / 1.8 / 4.8 / 6.6 | 0.2 / 0.5 / 1.2 / 2.1 |

An earlier pair at lower load (4 to 8) gave base 16.7 ms p50 everywhere and this branch 16.7 to 21.7 p50 (idle 18.3 / 16.7; top speed 21.7 / 28.3 on phone / PC).

What the numbers say, with the noise in mind:
- **Scene update** at top speed rises by about 1 ms at p95 (0.9–1.1 → 1.7–2.5) and to 5–9 ms at p99: the dust (about 150 specks, two lines each) and the camera. Idle is unchanged. Within the masterplan's 9 ms rendering budget at p95; p99 needs a real phone.
- **The first GPU attempt at depth of field was dropped.** Phaser's blur FX on a Layer holding the far layers measured, back to back with a build without it (load 5 to 8): phone idle interval 30.0 / 40.0 vs 16.7 / 16.7, top speed 40.0 / 56.7 vs 16.7 / 16.7. The blur is now done once on the CPU when a sector is first shown (`src/render/depth-blur.ts`) and costs nothing per frame. That one-off costs 53–140 ms per sector on this loaded container (`beltbornCamera().softenMs`), during the arrival fade; it is cached for the session.
- The frame interval is not a usable comparison on this machine today (the base build itself ranged from 16.7 to 25 ms p50 between runs). A device run is needed.
