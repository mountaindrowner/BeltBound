# ADR 0001 — Stack, toolchain pins and pixel pipeline for M0

- Status: accepted for M0 (reversible until bulk content production)
- Date: 2026-11-27
- Tickets: M0-01 … M0-07

## Context

The repository contained only a one-line README. The masterplan (§03) selects Phaser 3.90 + TypeScript + Vite and leaves several choices open: schema validator, art-compiler language, heading rotation strategy and exact versions.

## Decisions

| Area | Decision | Why | Alternatives considered |
|---|---|---|---|
| Node | 22.23.5 (`.nvmrc`), engines `>=22.18 <23` | Version present and verified in the build environment; runs `.ts` tools natively via type stripping | Node 24: not verified here |
| Renderer | phaser 3.90.0, WebGL, `pixelArt` + `roundPixels`, Scale mode NONE | Masterplan baseline; pinned exact | Phaser 4.1 — only after a device benchmark and a new ADR |
| Language | typescript 5.9.3, strict, `erasableSyntaxOnly` | typescript-eslint 8.74 supports `<6.1`; npm `latest` (7.0.2) is outside that range | TS 7: revisit when lint tooling supports it |
| Build / test | vite 8.4.0, vitest 5.1.2, eslint 10.15.0 | Current stable at bootstrap, verified together by `npm run check` | — |
| Validation | zod 4.6.7 (tools only so far) | One validator for recipes now and content/saves later; no script evaluation | JSON Schema + ajv: more files for the same checks |
| Art compiler | Node + pngjs 7.0.0, TypeScript, no Python | One toolchain, pure JS, no native binaries, offline | Python/Pillow: second environment to pin; sharp: native binary, resampling features we must not use |
| Art source of truth | Tracked recipes (`art/recipes`) are the source; `public/assets` is generated and ignored | Recipes are deterministic, so the PNGs are reproducible outputs (§04.5.2) | Tracking generated PNGs: drift risk |
| Reproducibility | SHA-256 over raw RGBA + dimensions, tracked in `art/recipes/expected-hashes.json`; `art:compile` fails on drift | Independent of PNG encoder/zlib version; art changes need an explicit promotion step | Hashing PNG bytes: brittle across Node/zlib versions |
| Sprite authoring | Hand-authored indexed character grids, mirrored, with an automatic upper-left bevel pass and outline | Every pixel is art-directed and diffable; shading stays consistent | Random procedural hulls: forbidden by §08.2 |
| Canvas | Logical 480–640 × 270, largest integer *device-pixel* scale, CSS-sized canvas | Exact pixel grid on high-DPR phones without wasting the screen | Phaser FIT mode: fractional scale, uneven pixels |
| Ship rotation | Runtime nearest-neighbour rotation snapped to 32 headings | Smallest working option for the spike | Cached pre-rotated 32-heading atlas (cleaner pixels) — to benchmark, see NEXT |
| UI | DOM/CSS overlay for HUD, Phaser for the world | Masterplan §03.2; accessible hit targets independent of the pixel raster | Phaser-drawn HUD |
| Browser evidence | playwright 1.63.0 as a dev dependency driving `vite preview` | Needed for M0 screenshot evidence; becomes the E2E runner in M1 | Manual screenshots: not reproducible |
| CI | One aggregate job `m0-verification`; actions pinned to SHAs verified with `git ls-remote` (checkout v7.0.1, setup-node v7.1.0) | §04.5.4 starter shape | Split jobs now: premature |

## Consequences

- No Python is needed anywhere; `npm ci` + Node is the whole toolchain.
- Runtime rotation produces rougher pixels at non-cardinal headings than authored or cached rotations would. This is visible in the M0 screenshots and is a known open item.
- Simulation uses floating-point positions; determinism is guaranteed for the same build on the same JS engine, not yet bit-for-bit across engines (transcendental functions). Inventory and economy state (M1) must be integers.
- zod and pngjs are tool-only today and are not in the game bundle.

## Rollback

Each choice is isolated: the art compiler behind `tools/art`, rendering behind `src/render`, the domain untouched by either. Reverting this ADR's commit returns the repository to the initial README.
