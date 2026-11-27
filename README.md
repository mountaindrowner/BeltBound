# BELTBORN — The Weird Frontier (working title)

A premium, offline-first, pixel-art space mining / industry / adventure RPG for iOS and Android. This repository is the durable source of truth for the project; the full design and production specification is [`docs/BELTBORN_MASTERPLAN.md`](docs/BELTBORN_MASTERPLAN.md).

**Current milestone: M3 started — the Anchor system is explorable (three sectors, gates, maps, salvage). M2 engineering is done; human playtests outstanding for every milestone.** See [`docs/production/STATUS.md`](docs/production/STATUS.md) for verified results and [`docs/production/NEXT.md`](docs/production/NEXT.md) for the next tasks.

## What works today

- **The first loop, start to finish:** fly the Kestrel from Dock Nine, tap an asteroid, mine it with the cutting laser, haul the ore back, dock, sell at live prices, buy a module and snap it onto a slot, undock, answer Brrk-of-Seven's distress call and make a choice.
- **A solar system to explore:** Anchor has three large sectors (Dock Nine, Shale Belt, Hollow-17) joined by jump gates, with rich clusters and wrecks to find and salvage. A minimap and a full map (sector, system and the eight-system Reach) let you set courses across sectors.
- **A first home:** claim the big rock with your transponder, build solar arrays, a refinery and depots on its sockets, refine ore into plates, glass and coolant, launch mining and cargo drones so the rock feeds and sells itself, and come back to up to 30 minutes of production made while the game was closed. The colony screen tells you the one thing holding it back.
- **Pirates:** after you claim your rock, pirates hunt you: Red Wake skirmishers, scavenger swarm skiffs and blockade runners in turn. Fight with auto-aimed weapons, or run for Dock Nine's safe zone. Losing means a tow, a fee and a repair bill, never a game over.
- **A fleet:** all 30 hulls of the masterplan roster in Dock Nine's Hangar (common, industrial, raider and military; small to capital), from a 3,200 Cr courier to a 360,000 Cr dreadnought; two campaign-reward ships are shown locked. Switch ships while docked; each keeps its own fit and damage. Catalogue sheet: [`art/review/ship-catalogue.png`](art/review/ship-catalogue.png).
- **Real systems behind every number:** an integer credit and cargo ledger, three minable ores with their own rock art, a station market whose prices move with stock, five modules that change cargo, mining rate, speed and scanning, a reactor power budget, and a tutorial that follows actual state (and can be skipped).
- **Saves:** two rotating verified slots in the browser, with a tested migration from the previous save format; autosave on every transaction, every 30 seconds of play and when the app is backgrounded. Damaged saves are detected and skipped.
- **Touch controls:** floating thumbstick, tap-to-select, one context action button (MINE / STOP / DOCK / TALK) that explains why it is unavailable, held BRAKE, mirrored layout, menu pause.
- **Art pipeline:** deterministic offline compiler; 16 candidate hulls in 16 species design languages ([`art/style/design-languages.md`](art/style/design-languages.md), [`art/review/fleet-candidates.png`](art/review/fleet-candidates.png)), Dock Nine, ore-specific asteroids.

## What does not exist yet

Boarding and capture, the other seven systems, contracts, factions beyond one reputation number, languages, audio, portraits (the dialogue shows a marked placeholder frame), and native iOS/Android packaging are **planned, not implemented** (M2 onward). All art is **candidate** art awaiting owner review. Nothing has been tested on a real phone or by a human player.

## First-time setup

Requires Node **22.23.5** (see `.nvmrc`; any Node ≥ 22.18 < 23 runs the TypeScript tools directly). No Python, API keys or network assets are needed.

```sh
npm ci            # restore exact dependencies from the lockfile
npm run dev       # compile art, start the dev server (http://127.0.0.1:5173)
npm run check     # repo validation, typecheck, lint, content + art validation, art compile, unit + integration tests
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
| `npm run test:e2e` | After `npm run build`: play the whole first loop in headless Chromium with real touch events, reload to verify the save, and write screenshots to `docs/testing/evidence/m1/`. Needs a Playwright Chromium (`npx playwright install chromium` on a fresh machine). |

Add `?review=1` to the URL for art-review mode (a **Next hull** button cycles every candidate hull sprite; saving is off).

## Controls

| Action | Touch (landscape) | Keyboard (dev) |
|---|---|---|
| Steer and thrust | Drag on the left half (floating stick) | WASD / arrow keys |
| Select something | Tap it (asteroid, station, ship); tap empty space to clear | — |
| Context action (MINE, STOP, DOCK, TALK, CLAIM, MANAGE, ATTACK, CEASE FIRE, JUMP, SALVAGE) | Large button, bottom right | E or Enter |
| Brake | Hold **BRAKE** | Space |
| Map (sector, system, the Reach; set a course) | **Map**, or tap the minimap | — |
| Menu (pause, mirror controls, skip tutorial, new game) | **Menu** | Esc |

Edge markers point to things off screen: a square for the station, a ring for a jump gate, a diamond for someone signalling, a triangle for your target, a chevron for your course. Leaving the tab or backgrounding the app saves and pauses.

## Repository layout

```text
content/         game data (resources, modules, hulls, sectors, buildings, recipes, drones, enemies, systems, dialogues, tutorial, new game)
src/domain/      pure rules: commands, world step, world (sectors and travel), combat, colony, drones, offline, market, stats, tutorial — no Phaser/DOM
src/application/ Game controller, UI selectors, navigation (maps and courses), save codec and service
src/content/     content schemas, loader and cross-validation
src/platform/    input router + DOM binding, save stores (IndexedDB, memory)
src/render/      Phaser scene, pixel-fit maths, compiled asset registry types
src/ui/          DOM HUD and panels (station, dialogue, menu)
src/app/         bootstrap, autosave policy, lifecycle
art/             palette, design languages, pixel recipes, provenance, review sheets
public/assets/   generated runtime atlas and backgrounds (ignored; rebuilt by art:compile)
tools/           art compiler, content validator, repo validator, browser play-through
tests/           unit and integration tests (Vitest)
docs/            masterplan, ADRs, architecture maps, production status, evidence
```

Full annotated map: [`docs/architecture/REPOSITORY_MAP.md`](docs/architecture/REPOSITORY_MAP.md). System boundaries: [`docs/architecture/SYSTEM_MAP.md`](docs/architecture/SYSTEM_MAP.md).

## Asset provenance

All art is generated locally and deterministically from tracked recipes in `art/recipes`; no external generator, asset pack or reference image was used. Records: [`art/provenance/m0-local-generation.json`](art/provenance/m0-local-generation.json). Third-party software: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md). No project licence has been chosen yet; that is an owner decision.

## Mobile limitations

The web build is verified only in desktop/headless Chromium with touch emulation. That is not device verification: touch comfort, performance, safe areas, suspend/resume and audio must be tested on real iOS and Android hardware after the Capacitor spike (M0-08, blocked on owner decisions — see `docs/production/NEXT.md`).

## Troubleshooting

- **Blank scene / "could not load asset registry"** — run `npm run art:compile` (the `dev` and `build` scripts do this for you).
- **`art:compile output differs from tracked expected hashes`** — you changed art. Review with `npm run art:review`, then run `npm run art:compile -- --update-hashes` and commit the hash file.
- **`test:e2e` cannot launch a browser** — run `npx playwright install chromium`.
- **"BELTBORN needs WebGL"** — the browser or device has WebGL disabled.
