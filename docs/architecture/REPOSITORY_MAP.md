# Repository map

Actual layout as of M0. Keep this file in sync with the tree; `npm run validate:repo` checks the required paths.

Marks (masterplan §04.5.1): `[T]` tracked source/config · `[A]` tracked authored binary · `[G]` generated, not tracked · `[L]` local-only · `[R]` review evidence · `[P:Mx]` planned for milestone x (does not exist yet).

```text
README.md                         [T] setup, controls, what works vs planned
CLAUDE.md                         [T] compact always-loaded project rules
CONTRIBUTING.md / SECURITY.md     [T]
CHANGELOG.md                      [T]
THIRD_PARTY_NOTICES.md            [T] dependency licences; art/audio provenance summary
.gitignore / .gitattributes / .editorconfig   [T]
.nvmrc                            [T] exact Node version
package.json / package-lock.json  [T] exact pinned dependencies and scripts
index.html                        [T] Vite entry and HUD markup
tsconfig.json / vite.config.ts / vitest.config.ts / eslint.config.js   [T]
.github/
  workflows/ci.yml                [T] aggregate job "m0-verification"
  pull_request_template.md        [T]
  ISSUE_TEMPLATE/bug.yml, feature.yml   [T]
.claude/
  rules/domain.md, art.md, security.md  [T] path-scoped rules
docs/
  BELTBORN_MASTERPLAN.md          [T] full specification (design authority)
  adr/0001-stack-and-pixel-pipeline.md  [T]
  architecture/REPOSITORY_MAP.md, SYSTEM_MAP.md   [T]
  production/STATUS.md, NEXT.md, DECISIONS.md, ART_REVIEW.md   [T]
  testing/evidence/m0/*.png       [R] browser capture screenshots from `npm run qa:capture`
src/
  app/main.ts                     [T] bootstrap, view fit, lifecycle pause
  domain/                         [T] clock, random, flight, sector, simulation (pure)
  platform/input/                 [T] touch-controls (pure router), dom-input (DOM binding)
  render/                         [T] flight-scene (Phaser), pixel-math, asset-registry types
  ui/                             [T] hud.ts, hud.css (DOM overlay)
art/
  style/palette.json              [T] provisional palette ramps
  style/design-languages.md       [T] why each tradition's ships look the way they do; per-maker rules
  recipes/hulls, kits, fx/        [T] hand-authored indexed pixel templates
  recipes/loadouts/               [T] hull + kit composites, one file per maker
  recipes/asteroids.json          [T] seeded rock recipes
  recipes/backgrounds/            [T] background composition manifests
  recipes/expected-hashes.json    [T] pixel hashes of every compiled output (drift gate)
  provenance/m0-local-generation.json   [T]
  review/m0-candidates.png, fleet-candidates.png   [R] sheets written by `npm run art:review`
tools/
  art/compile.ts, review.ts, validate.ts, preview.ts, lib/   [T] deterministic art compiler
  qa/validate-repo.ts, capture.ts                [T]
tests/unit/                       [T] Vitest: domain, input router, pixel maths, art pipeline
public/assets/                    [G] sprites.png, sprites.json, registry.json, bg/*.png
dist/                             [G] production web build
artifacts/                        [G] larger review sheets and reports
node_modules/                     [G,L]
```

## Not created yet (create when the feature exists, not before)

| Path | Mark | Arrives with |
|---|---|---|
| `LICENSE` | [T] | owner licence decision |
| `.github/CODEOWNERS` | [T] | owner confirms real accounts |
| `.env.example` | [T] | first environment variable (none exist) |
| `.claude/settings.json`, `.claude/skills/`, `.claude/agents/` | [T] | owner review of shared Claude configuration |
| `playwright.config.*`, `tests/e2e/` | [T,P:M1] | browser-e2e job |
| `tests/integration/`, `tests/fixtures/` | [T,P:M1] | saves and cross-system tests |
| `src/application/`, `src/content/`, `src/audio/` | [T,P:M1+] | commands, content registry, audio |
| `content/` | [T,P:M1] | first game data (resources, modules, dialogue) |
| `art/sources/` | [A] | first non-recipe art (e.g. approved PixelLab portraits) |
| `capacitor.config.ts`, `ios/`, `android/` | [T,P:M0-08] | native spike, after owner approves app ID |
| `docs/release/`, `audio-src/` | [T]/[A] | release and audio phases |
