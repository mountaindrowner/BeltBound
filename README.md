# BELTBORN — The Weird Frontier (working title)

A premium, offline-first, pixel-art space mining / industry / adventure RPG for iOS and Android. This repository is the durable source of truth for the project; the full design and production specification is [`docs/BELTBORN_MASTERPLAN.md`](docs/BELTBORN_MASTERPLAN.md).

**Current milestone: M0 — foundation and art/engine spike.** See [`docs/production/STATUS.md`](docs/production/STATUS.md) for verified results and [`docs/production/NEXT.md`](docs/production/NEXT.md) for the next tasks.

## What works today

- A playable flight scene: fly any of 16 candidate hulls around a deterministic asteroid sector over a parallax background.
- Sixteen ship design languages, one per engineering tradition (all twelve species plus the ancient builders), each with its own hull and thruster plume: [`art/style/design-languages.md`](art/style/design-languages.md), line-up in [`art/review/fleet-candidates.png`](art/review/fleet-candidates.png).
- Fixed-step (30 Hz) deterministic simulation with a seeded RNG, pure and unit-tested.
- Touch controls (floating thumbstick + brake zone, mirrored layout, pause), plus keyboard for desktop development.
- A deterministic, offline art compiler: hand-authored pixel recipes and anchored snap-on kits compiled into a runtime atlas, with palette/alpha/anchor validation, reproducible pixel hashes and review contact sheets.
- Integer-scaled 480–640 × 270 logical canvas with nearest-neighbour rendering.

## What does not exist yet

Mining, cargo, docking, trading, fitting, dialogue, saves, colonies, combat, audio, and native iOS/Android packaging are all **planned, not implemented** (M1 onward). All art is **candidate** art awaiting owner review. Nothing has been tested on a real phone.

## First-time setup

Requires Node **22.23.5** (see `.nvmrc`; any Node ≥ 22.18 < 23 runs the TypeScript tools directly). No Python, API keys or network assets are needed.

```sh
npm ci            # restore exact dependencies from the lockfile
npm run dev       # compile art, start the dev server (http://127.0.0.1:5173)
npm run check     # repo validation, typecheck, lint, art validation + compile, unit tests
npm run build     # compile art and build the production web app into dist/
npm run preview   # serve dist/ at http://127.0.0.1:4173
```

Other scripts:

| Script | Purpose |
|---|---|
| `npm run art:compile` | Rebuild `public/assets/` from `art/recipes`. Fails if pixels drift from `art/recipes/expected-hashes.json`. |
| `npm run art:compile -- --update-hashes` | Promote reviewed art changes by updating the tracked hashes. |
| `npm run art:review` | Write contact sheets (`art/review/m0-candidates.png`, `art/review/fleet-candidates.png`, larger sheets in `artifacts/art-review/`). |
| `node tools/art/preview.ts <recipe.json>` | Fast authoring loop: render one recipe at 1x/2x/6x into `artifacts/art-review/preview/`. |
| `npm run validate:content` | Validate art recipes, loadouts, palette use, hash drift and provenance. |
| `npm run validate:repo` | Check required paths, forbidden files, pinned dependencies and CI action pins. |
| `npm run qa:capture` | After `npm run build`: drive the production build in headless Chromium with real touch/keyboard events and save screenshots to `docs/testing/evidence/m0/`. Needs a Playwright Chromium (`npx playwright install chromium` on a fresh machine). |

## Controls

| Action | Touch (landscape) | Keyboard (dev) |
|---|---|---|
| Steer and thrust | Drag anywhere on the left half (floating stick) | WASD / arrow keys |
| Brake | Hold the right half | Space |
| Swap sides | **Mirror** button | — |
| Fly the next candidate hull (art review) | **Next hull** button | — |
| Pause / resume | **Pause** button | — |

Leaving the tab or backgrounding the app pauses the game; you resume deliberately.

## Repository layout

```text
src/domain/      pure simulation (clock, RNG, flight, sector) — no Phaser/DOM
src/platform/    input adapters (pure pointer router + DOM binding)
src/render/      Phaser scene, pixel-fit maths, compiled asset registry types
src/ui/          DOM HUD overlay
src/app/         bootstrap and lifecycle
art/             palette, pixel recipes, provenance, review sheet (tracked source)
public/assets/   generated runtime atlas and backgrounds (ignored; rebuilt by art:compile)
tools/art/       deterministic art compiler, validator and review sheets
tools/qa/        repo validator and browser capture
tests/unit/      Vitest unit tests
docs/            masterplan, ADRs, architecture maps, production status, evidence
```

Full annotated map: [`docs/architecture/REPOSITORY_MAP.md`](docs/architecture/REPOSITORY_MAP.md). System boundaries: [`docs/architecture/SYSTEM_MAP.md`](docs/architecture/SYSTEM_MAP.md).

## Asset provenance

All M0 art is generated locally and deterministically from tracked recipes in `art/recipes`; no external generator, asset pack or reference image was used. Records: [`art/provenance/m0-local-generation.json`](art/provenance/m0-local-generation.json). Third-party software: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md). No project licence has been chosen yet; that is an owner decision.

## Mobile limitations

The web build is verified only in desktop/headless Chromium with touch emulation. That is not device verification: touch comfort, performance, safe areas, suspend/resume and audio must be tested on real iOS and Android hardware after the Capacitor spike (M0-08, blocked on owner decisions — see `docs/production/NEXT.md`).

## Troubleshooting

- **Blank scene / "could not load asset registry"** — run `npm run art:compile` (the `dev` and `build` scripts do this for you).
- **`art:compile output differs from tracked expected hashes`** — you changed art. Review with `npm run art:review`, then run `npm run art:compile -- --update-hashes` and commit the hash file.
- **`qa:capture` cannot launch a browser** — run `npx playwright install chromium`.
- **"BELTBORN needs WebGL"** — the browser or device has WebGL disabled.
