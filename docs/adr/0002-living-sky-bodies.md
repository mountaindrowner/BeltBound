# ADR 0002 — Living sky bodies: one pure model, compiled frame 0, runtime frames in a pixel budget

- Status: proposed (ticket M5-SKY-01); art is candidate until the owner approves it in ART_REVIEW
- Date: 2026-11-28

## Context

Owner feedback: the distant bodies should be much more massive and show "some kind of shifting or color dynamics". Masterplan §10.1 lists planet disks with terminator shading, rings, moons and "subtle animated aurora"; §07 forbids blur, gradients and resampling and requires palette ramps and hard alpha; §14.1 sets a 9 ms render budget at 60 fps; §10.1 asks for reduced motion.

Big bodies (a giant 200–600 px across on a 640 × 270 view) cannot be animated with precomputed sprite strips at reasonable memory: a slow band drift needs hundreds of distinct frames per body (one pixel of motion per frame at the disc centre), about 0.3 MB each.

## Decision

- **One pure model** (`src/render/sky-body.ts`, no Phaser/DOM/clock) renders a giant, moon or sun at time t into packed RGBA. Geometry per pixel (sphere normal, latitude row, longitude) is built once; motion is either a surface map sampled at a moving longitude (bands drifting with per-band speeds, storms riding their band, ring particles at Kepler speeds, sun granulation) or palette cycling (limb pulse, aurora curtains, molten-crack glow, corona streamers by a moving dither threshold, a terminator that sways a few degrees over 5 minutes). Every pixel is a ramp colour or transparent; shading is 4×4 ordered dither.
- **`npm run art:compile` renders frame t = 0** from the same model into the tracked, hashed PNG (`tools/art/lib/background.ts` `generateSkyBody`). The registry carries the resolved spec (colours from the palette) so the runtime model reproduces exactly that frame; a test checks the PNG equals the runtime model's frame 0, and that frames at other times are palette-only and hard-alpha.
- **Runtime:** the flight scene shows the PNG first, then shares a fixed budget of **5,000 pixel units per frame** between the sector's bodies (`SkyScheduler`, one body at a time; new surface-map cells count 4 units). A finished frame is uploaded straight from the typed array into a raw RGBA texture (`textures.addUint8Array` + the texture wrapper's `update`; no 2D canvas, no readback). A sector's sky (60–80 k pixels) refreshes about 4 times a second per body.
- **Time** is presentation time from the game's fixed ticks (`advanceSkyClock`): it starts at 0 (the compiled frame) when a sector is entered, stops while paused, and **stops completely under Reduce motion** (the sky stays on its compiled frame or wherever it was), resuming without a jump.
- Bodies are positioned by their centre (`origin` in the registry, because crops move it) and may sit mostly off screen; crops keep only the visible part plus the parallax travel. Moons get a slow drift (`drift`), also frozen by Reduce motion.

## Consequences

- Living art is deterministic and reviewable (`npm run art:review` sheets, hashes), but frames after t = 0 are generated on the device. They are only checked by tests (palette, alpha, determinism, calm change rates), not hashed.
- Cost measured in Node (desktop V8): 20–50 ns per pixel, about 0.1–0.25 ms per frame at the budget; in headless Chromium with software GL the scene-update time rose from about 0.15 to 0.4 ms mean (p95 0.3 → 0.7–1.2 ms). Not measured on a phone; a midrange phone may be 3–5× slower (about 1 ms per frame), still inside the 9 ms render budget. If a device needs it, the budget constant halves the cost and the refresh rate.
- `src/render/sky-body.ts` is imported by the art compiler (tools → src/render), like `asset-registry.ts` already is.
- Reversal: drop the `sky` field from the registry and the scene falls back to the static PNGs.
