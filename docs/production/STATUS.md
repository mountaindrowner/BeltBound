# Status

**Phase:** M0 — foundation and art/engine spike.
**State:** engineering work done and verified in a browser. **The M0 gate is not passed**: real-device evidence, the native spike, the portrait, two more gold hulls and owner art approval are outstanding (see "Not verified / blocked").

## 2026-11-27 — tickets M0-01 … M0-07

Goal: establish the repository contract and a reproducible, playable pixel-art flight scene on a fixed-step deterministic simulation.

### What exists and works

| Ticket | Result |
|---|---|
| M0-01 repo audit | Repository held only a one-line `README.md` (commit `a827913`); nothing was deleted. Masterplan imported at `docs/BELTBORN_MASTERPLAN.md`. Version matrix in ADR 0001. |
| M0-02 toolchain | Node 22.23.5, phaser 3.90.0, typescript 5.9.3, vite 8.4.0, vitest 5.1.2, eslint 10.15.0 — all pinned exactly, lockfile committed. |
| M0-03 clock + RNG | 30 Hz fixed-step accumulator, sfc32 seeded RNG with save/restore, deterministic flight + collision simulation. |
| M0-04 pixel renderer | Logical 480–640 × 270 canvas at an integer device-pixel scale, nearest-neighbour, parallax background, 32-step heading snap, interpolated rendering. |
| M0-05 palette + first ship | Provisional palette; original Kestrel hull recipe (40×43) with validated anchors; contact sheet. |
| M0-06 module compiler | Four Union Works kits, two compiled loadouts (standard, bore), atlas packer, registry, reproducible pixel hashes with a drift gate. |
| M0-07 input adapter | Floating thumbstick + brake zone, independent multitouch, pointercancel/blur/visibility clearing, mirrored layout, HUD buttons isolated from steering, keyboard for desktop. |

### Verified (actual commands and results)

Environment: Linux x86-64 container, Node v22.23.5, npm 10.9.9, headless Chromium from Playwright 1.63.0.

Clean-checkout proof — fresh `git clone` of commit `003be1f` into an empty directory, no secrets, no network assets:

| Command | Result |
|---|---|
| `npm ci` | ok, 0 vulnerabilities reported |
| `npm run check` | `validate:repo` ok (40 required paths, 84 files); typecheck ok; lint ok; `validate:content` ok (8 sprite recipes, 2 loadouts, 18 hashed outputs); `art:compile` wrote 5 images + 2 manifests, hashes match; **46/46 unit tests pass in 6 files** |
| `npm run build` | ok; `dist/` contains the app plus `assets/{sprites.png, sprites.json, registry.json, bg/}` |

Browser run of the production build (`npm run qa:capture`, working tree at the same commit):

- 844×390 viewport, DPR 3, touch: canvas is 633×270 logical at exactly 4 device pixels per logical pixel.
- Touch drag on the left accelerates the ship; a second finger on the right brakes it to 0 while the first is held; `touchcancel` mid-thrust hides the stick and the ship coasts to 0; tapping **Pause** shows the pause panel and does not move the ship.
- 1280×720 desktop: keyboard thrust reaches max speed (HUD `SPD 110`), Space brakes to 0, a window `blur` while thrusting clears the held key.
- No page errors or console errors in either run.
- Screenshots (looked at, not just generated): `docs/testing/evidence/m0/phone-844x390-idle.png`, `phone-844x390-thrust.png`, `phone-844x390-paused.png`, `desktop-1280x720-flight.png`. Art sheet: `art/review/m0-candidates.png`.

### Not verified / blocked

| Item | Why | Needs |
|---|---|---|
| Real iOS/Android behaviour (touch comfort, frame pacing, safe areas, suspend/resume) | No devices; headless Chromium touch emulation is not device evidence | Owner devices or testers |
| M0-08 native spike (Capacitor) | Needs an approved app identifier, a macOS/Xcode host and Android tooling | Owner decisions and hosts |
| GitHub Actions run | Workflow is written and its action SHAs were verified with `git ls-remote`, but it has **never run**: it triggers on pull requests, pushes to `main` and manual dispatch, and no PR was opened | Owner asks for a PR, or runs it manually |
| Branch rules, labels, CODEOWNERS, licence, LFS policy | Remote settings and legal choices are owner decisions; nothing was changed | Owner |
| Alien portrait (M0 art gate) | Bespoke portraits need PixelLab or another approved source; no paid/external generation was called | Owner approval of a pilot batch |
| Three gold hulls | One of three exists (Kestrel) | Ticket M0-06b |
| Art quality | All art is candidate; automated gates pass but no human has scored it | Owner review in `ART_REVIEW.md` |
| Frame-rate / memory budgets | Not measured anywhere | Device profiling |
| Fun / handling feel | Handling numbers are provisional and judged only from automated runs and screenshots | Human play |

### Risks

- Runtime rotation roughens the ship at non-cardinal headings; compare a cached heading atlas before approving hull art.
- Flight state uses floats: deterministic for the same build and engine, not guaranteed bit-identical across JS engines.
- The 256 px star tiles may repeat visibly on the widest view.
- The production JS bundle is 1.21 MB (324 kB gzip), almost all Phaser; acceptable for a packaged app, not yet trimmed.

### Handoff

- Branch: `claude/optimistic-newton-c2ems9`. Verified commit: `003be1f` (this status file is added in the following commit).
- Working tree: clean after commit. No pull request, tag or remote setting was created.
- Next tasks and owner decisions: `docs/production/NEXT.md`. Defaults taken: `docs/production/DECISIONS.md`.

## 2026-11-27 — ticket M0-06b: ship design languages

Goal: a distinct, defensible design language for every species' engineering tradition, with one candidate hull each.

Changes: `art/style/design-languages.md` (16 traditions); palette v2 (15 new provisional ramps); rasteriser dome shading and tinted selective outlines; 15 new hull recipes and 15 three-frame plume sets; loadouts split per maker; `tools/art/preview.ts`; fleet line-up sheet; registry carries maker/species/plume per hull; in-game **Next hull** art-review control; collision radius follows the flown hull.

Verified (working tree, same environment as above):

| Command | Result |
|---|---|
| `npm run check` | `validate:repo` ok (42 required paths); typecheck ok; lint ok; `validate:content` ok (68 sprite recipes, 2 loadouts, 78 hashed outputs); **50/50 unit tests pass** (new: one hull per maker, all 13 species tags present, nozzle-backed exhausts, complete plume sets, size limits) |
| `npm run build` | ok |
| `npm run qa:capture` | ok; in addition to the earlier flow, it flew all 17 flyable sprites (16 hulls, Kestrel in two loadouts) with touch input and captured each to `artifacts/qa/hulls/` (ignored) with no page errors |

Looked at: the fleet sheet at 1x/3x and in-game captures of the Rookery and Jellyjar. Not every hull was inspected in motion.

Not verified: clean-clone run for this commit was not repeated; no real device; no human art scoring. Hulls were authored in parallel batches and each author's own weaknesses list is recorded in `ART_REVIEW.md` rather than fixed.
