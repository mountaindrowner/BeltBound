# Repository map

Actual layout as of M2 (part one). Keep this file in sync with the tree; `npm run validate:repo` checks the required paths.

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
  workflows/ci.yml                [T] jobs "m0-verification" and "browser-e2e"
  pull_request_template.md        [T]
  ISSUE_TEMPLATE/bug.yml, feature.yml   [T]
.claude/
  rules/domain.md, art.md, security.md, narrative.md  [T] path-scoped rules
  skills/narrative-writing/SKILL.md  [T] writing workflow for all player-facing words (condensed from the narrative bible)
narrative/
  doctrine/MASTER_GAME_NARRATIVE_AND_DIALOGUE_BIBLE_V4.md  [T] the owner's narrative and dialogue bible (authority for writing)
  style/house-voice.md, character-voices.md, species-cards.md  [T] drafts for owner review: tone, punctuation, budgets, voice cards
  style/cards-*.md                [T] voice and species cards written per group during the M6-TEXT-01 pass, pending owner review
  proposals/*.md                  [T] writing passes proposed to the owner, not yet applied to content/
  passes/*.md                     [T] writing passes applied to content/, one per group, with before/after and the checklist
docs/
  BELTBORN_MASTERPLAN.md          [T] full specification (design authority)
  adr/0001-stack-and-pixel-pipeline.md  [T]
  architecture/REPOSITORY_MAP.md, SYSTEM_MAP.md   [T]
  production/STATUS.md, NEXT.md, DECISIONS.md, ART_REVIEW.md   [T]
  testing/evidence/m1/*.png       [R] screenshots from the touch play-through (`npm run test:e2e`)
  testing/evidence/performance.md [R] frame-time baseline from `npm run qa:capture` (headless, not a device)
  testing/evidence/audio-levels.md [R] offline-rendered peak levels per cue
content/
  resources.json, modules.json, hulls.json, sectors.json, buildings.json, recipes.json, drones.json, enemies.json, contracts.json, factions.json, fleet.json, languages.json, audio.json, systems.json, new-game.json, tutorial.json, missions.json, supplies.json, portraits.json, scenarios.json, combat.json   [T] game data (missions.json: the campaign, chapters 1–4; scenarios.json: convoys, defended zones, evasion runs; combat.json: damage types, resistance caps, heat, subsystems, shields)
  dialogues/                      [T] authored conversation graphs
src/
  app/main.ts                     [T] bootstrap, autosave policy, lifecycle pause
  ../tools/balance/               [T] seeded agents, sweep runner, chart (npm run balance), ttk.ts (time-to-kill duels and boss fights: node tools/balance/ttk.ts)
  audio/                          [T] manifest validation, routing (events and state to sound, pure), music sequencer, synthesiser
  domain/                         [T] commands, world-step, world, combat, damage (types, resistances), systems (heat, subsystems, missiles, point defence, phase screen), defence (turrets, shield arrays), hostiles, patrols, encounters, scenarios, trade, trade-dock, missions, boarding, contracts, reputation, scanner, fleet, hazards, language, colony, colony-flow, drones, offline, market, stats, tutorial, new-game, state, flight, sector, clock, random (pure)
  application/                    [T] game (controller), selectors (UI views), navigation (maps, courses), save-codec, save-service
  content/                        [T] load (schemas + cross-validation), bundled (JSON imports), editions (Efficient / Heavy-Duty / Precision module editions generated at load)
  platform/input/                 [T] touch-controls (pure router), dom-input (DOM binding)
  platform/save/                  [T] save-store (port + memory store), indexeddb-store
  platform/audio/                 [T] web-audio-engine (context, unlock, lifecycle, mixer, limiter, music scheduler, offline render check)
  render/                         [T] flight-scene (Phaser), pixel-math, asset-registry types
  ui/                             [T] hud, panels (station/dialogue/menu/colony/map), map-draw (charts), dom helper, hud.css
art/
  style/palette.json              [T] provisional palette ramps
  style/design-languages.md       [T] why each tradition's ships look the way they do; per-maker rules
  recipes/hulls, kits, fx, stations, buildings, drones/   [T] indexed pixel templates
  recipes/loadouts/               [T] hull + kit composites, one file per maker
  recipes/asteroids.json          [T] seeded rock recipes
  recipes/backgrounds/            [T] background composition manifests
  recipes/expected-hashes.json    [T] pixel hashes of every compiled output (drift gate)
  provenance/m0-local-generation.json   [T]
  review/m0-candidates.png, fleet-candidates.png   [R] sheets written by `npm run art:review`
tools/
  art/compile.ts, review.ts, validate.ts, preview.ts, lib/   [T] deterministic art compiler
  content/validate.ts                            [T] game-data validation and sprite cross-check
  qa/validate-repo.ts, capture.ts                [T] repo contract check; touch play-through
tests/unit/                       [T] flight, clock, RNG, input router, pixel maths, art pipeline
tests/integration/                [T] first loop, market, fitting, dialogue, colony, drones, offline, combat, hangar, world (sectors, travel, exploration, navigation), migrations, randomised command streams, saves
tests/fixtures/                   [T] saves written by earlier schema versions (migration proofs)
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
| `art/sources/` | [A] | first non-recipe art (e.g. approved PixelLab portraits) |
| `capacitor.config.ts`, `ios/`, `android/` | [T,P:M0-08] | native spike, after owner approves app ID |
| `docs/release/`, `audio-src/` | [T]/[A] | release and audio phases |

## Added in the M5 presentation batch
- `art/pixellab/` [T] PixelLab batch: `manifest.json`, `raw/<asset>/<n>.png|json` (unmodified results and request sidecars), `clean/<asset>.png` (compiled into `public/assets/portraits|scenes`); `art/provenance/<asset>.md` per asset
- `content/portraits.json` [T] speaker → portrait and expressions
- `src/app/front-end.ts`, `src/render/{cinematic,intro-scenes,intro-script,wordmark,cover-fit,sky-body}.ts`, `src/ui/{title,coach,portraits}.ts`, `src/ui/{front-end,coach}.css`, `src/application/{coach,save-summary}.ts` [T]
- `docs/design/` [T] design notes for owner decisions (planet interactions; future mini-games and cargo hold)
- `docs/adr/0002-living-sky-bodies.md` [T]
- `docs/testing/evidence/m5-art/` [R] screenshots of portraits, coach card, replay and intro beats

## Added in agent batch 4 (Kepler, chapter 4, combat depth)
- `content/scenarios.json`, `content/combat.json` [T]; `src/domain/{damage,systems,defence,hostiles,patrols,scenarios,trade-dock,colony-flow}.ts`, `src/content/editions.ts` [T]
- `art/recipes/kits/module-*.json` [T] nine module kits; `art/recipes/buildings/{fusion-reactor,trade-dock,turret,shield-array}.json`, `art/recipes/stations/{helix-gate,helix-checkpoint}.json` [T]
- `art/pixellab/` batch M5-ART-02 and `art/provenance/pixellab-m5-art-02.md` [T]
- `tools/balance/ttk.ts` [T]
- `tests/integration/{kepler,colonies,chapter4-mechanics,chapter4,combat-depth}.test.ts`; fixtures `save-v14-*`, `save-v15-*`, `save-v16-jackal-three-guns-crownbreaker-escorts.json` [T]
- `docs/testing/evidence/{m4-kepler,m4-09c,m4-09d,m4-13,m5-art-02}/` [R]
- `audio/pixellab/` [T] PixelLab audio batch M5-AUDIO-01: `manifest-m5-audio-01.json`, `clean-recipes.json`, `raw/<asset>/<n>.(mp3|wav|json)` (unmodified takes and request sidecars), `clean/<asset>.mp3` and `clean/index.json` (measurements and hashes); `audio/provenance/<asset>.md` per file; `audio/review/*.png` [R] spectrograms and seam images
- `tools/audio/clean.ts` (offline cleaning with ffmpeg; never calls PixelLab), `tools/audio/build.ts` (checked copy into `public/assets/audio/` during `art:compile`) [T]
- `src/audio/{samples,sample-voice}.ts`, `src/platform/audio/sample-bank.ts` [T] sample selection (pure) and decoding/loading
- `src/ui/hud-layout.ts`, `src/render/edge-markers.ts`, `src/application/panel-events.ts` [T] HUD placement, edge markers, what a batch of events means for panels and touch
- `public/assets/audio/` [G] compiled samples

## Added in agent batch 5 (Pale and chapter 5)
- `content/expeditions.json` (hazard bands, expeditions, escorts), `content/shipyard.json` (class bills, hull plans, restoration) [T]
- `src/domain/{bands,expeditions,shipyard}.ts` [T]
- `tools/art/lib/comet-sky.ts` [T] shards and opal tile generators; `art/recipes/backgrounds/pale-*.json`, `art/recipes/stations/procession-watch.json` [T]
- `art/pixellab/clean/creature.*.png` [T] bespoke creatures placed into the atlas by `addBespokeCreatures` (`tools/art/lib/build.ts`), keeping a same-id placeholder's anchors
- `art/pixellab/` batch M5-ART-03 (manifest, raw with sidecars, clean) and `art/provenance/pixellab-m5-art-03.md` [T]
- `tests/integration/{pale,chapter5-mechanics,industry,chapter5}.test.ts`, `tests/unit/goods-name.test.ts`; fixture `save-v17-*` [T]
- `docs/testing/evidence/{m4-pale,m4-ch5-mechanics,m4-ch5,m5-art-03}/` [R]

## Added in agent batch 6 (Nacre and chapter 6)
- `content/species.json` [T] people, creatures and living growths (the sentient flag the loader enforces); `src/domain/species.ts` [T] readings for the target card and scans
- `content/fauna.json` (the Farwatch catalogue and nests), `content/vaults.json` (ancient vaults navigated by ship) [T]; `src/content/wilds.ts` [T] their loading and placement checks
- `src/domain/{fauna,parts,vaults,rescue}.ts` [T] wild creatures, a boss's limbs/nodules/beacons, vault consoles and sentries, probe rescue; `src/application/chapter6-views.ts` [T] their target-card lines
- `tools/art/nacre-structures.ts`, `tools/art/lib/nacre-sky.ts`, `tools/art/creature-nacre.ts` [T]; `art/recipes/backgrounds/nacre-*.json`, `art/recipes/stations/{farwatch-*,vault-*}.json`, `art/recipes/creatures/` [T]
- `art/pixellab/manifest-m5-art-04.json`, raw with sidecars, clean, and `art/provenance/pixellab-m5-art-04.md` [T]
- `tests/integration/{nacre,chapter6-mechanics,chapter6}.test.ts`; fixture `save-v18-*` [T]
- `art/recipes/stations/farwatch-probe.json` [T]
- `docs/testing/evidence/{m4-nacre,m4-ch6-mechanics,m4-ch6,m5-art-04}/` [R]

## Added for the HUD redesign
- `art/recipes/icons/` [T] pipeline HUD icons (recipe kind `icon`, ids `icon.hud.<name>.<16|24>`)
- `art/pixellab/clean/icons/`, `art/pixellab/manifest-m5-art-05.json`, `art/provenance/pixellab-m5-art-05.md` [T] PixelLab icon candidates (not compiled)
- `docs/testing/evidence/m5-art-05/` [R]
- `docs/design/menu-system.md` [T] the menu system plan (M5-UI-02)
- `src/ui/map-labels.ts` [T] sector chart label placement (no overlaps; pure)
- `src/application/hud-views.ts` [T] flight HUD views (objective chip, boss bar, target chip, info panel); `src/ui/icons.ts`, `src/ui/target-info.ts`, `src/ui/flight-hud.css` [T] the redesigned flight HUD (M5-HUD-01)
- `docs/testing/evidence/{m5-hud-01,m4-21}/` [R]
- `src/application/menu-views.ts` [T] menu views (cargo, codex, ship, fleet, claims); `src/ui/{sheet,hub,station,colony-sheet,settings}.ts`, `src/ui/menus.css` [T] the menu system (M5-UI-02); `src/ui/panels.ts` is now the router
- `tests/integration/menu-views.test.ts` [T]; `docs/testing/evidence/m5-ui-02/` [R]
- `src/domain/message-log.ts` [T] the saved message history (pure, bounded); `src/application/{event-news,message-views}.ts` [T] message wording and categories, history views; `tests/integration/message-log.test.ts`; fixture `save-v19-*` [T]; `docs/testing/evidence/m5-hud-02/` [R]
- `tools/voice/` [T] voice render tool (engine adapters for Kokoro-82M ONNX and eSpeak NG, the seeded translator chain; authoring only, never run by npm scripts or CI); `audio/voice/{recipes.json,clean/}` [T] voice recipes and the rendered candidate clips; `audio/provenance/voice.m5-voice-01.md` [T]; `docs/testing/evidence/m5-voice-01/` [R]
- `docs/design/owner-feedback-2026-11-30.md` [T] the owner's PC playtest ideas sorted into tickets and waves (M6)
- `docs/design/owner-feedback-2026-12-04.md` [T] ideas from the owner watching their brother play, checked against the code; phases not yet assigned
- `docs/design/ship-builder.md` [T] ship builder design paper v2 (D-SHIPBUILDER-02): buildable frames and signature ships, couplers and connector rules, pips, mass and frame load, archetype builds, Build mode in the Workshop, the battle sim, phased plan; owner questions open, nothing built
- `docs/design/ship-builder-research.md` [T] research behind it: Starfield, Armored Core VI and eleven other games, with cited sources and a comparison table
- `docs/design/owner-feedback-2026-12-05.md` [T] the owner's ship-building brief and the build-in-the-Workshop and battle-sim request, word for word, sorted into ideas
- `docs/design/playtest-2026-12-04-transcript.md` [T] that session's raw speech-to-text transcript
- `docs/design/visual-direction-2026-12-04.md` [T] the stunning-pixel-art and hopeful-light discussion (not approved; open owner questions)
- `docs/production/HISTORY_AUDIT_2026-12-04.md` [T] every owner request in the project log, where it is stored, and the masterplan base features never built
- `docs/testing/playtest-guide-2026-11-30.html` [T] the step-by-step playtest route written 2026-11-30
- `docs/testing/review-pages/` [T] snapshots of the review pages' databases (owner verdicts and picks)
- `content/monitors.json` [T] monitor themes and the hull/station rules (M6-UI-CRT-01); `docs/testing/evidence/m6-ui-crt-01/` [R]
- `audio/pixellab/manifest-m5-audio-02.json`, `audio/provenance/music.*.cyberfolk.*.md` [T] the neon cyber-folk music pilot; `docs/testing/evidence/m5-audio-02/` [R]
- `src/render/sprite-light.ts` [T], `src/render/sprite-light-pipeline.ts`, `tools/art/lib/sprite-light.ts` [T] sprite lighting: the sector's star and local lights as palette-ramp steps, the shader, the compiler's light data and ramp table (`sprites-light.png`, `sprites-ramps.png`); `docs/testing/evidence/m6-art-light-01/` [R] (M6-ART-LIGHT-01)
- `src/render/{flight-camera,motion-dust,depth-blur}.ts` [T] camera lead and zoom, motion dust, background depth blur; `src/application/defeat-view.ts`, `src/ui/defeat-card.ts` [T] the defeat explanation (M6-FEEL-01); `docs/testing/evidence/m6-feel-01/` [R]
- `src/domain/{edge,rocks,rock-looks}.ts` [T] the wilds band and autopilot, meteoroid bumps, the rock-look rule; `tools/art/rock-sheet.ts` [T]; `docs/design/world-edges-and-rocks.md` [T]; `tests/integration/edge-and-rocks.test.ts`, fixture `save-v20-*` [T]; `docs/testing/evidence/m6-world-01/` [R]
- `art/recipes/engines.json`, `tools/art/lib/engine-profile.ts`, `src/render/{ship-fx,ship-fx-layer,ship-fx-review}.ts` [T] per-ship engine and damage looks (M6-SHIP-FX-01); `src/domain/arcs.ts`, `src/render/{weapon-fx,weapon-draw}.ts` [T] firing arcs and side-coded shots (M6-COMBAT-01); `docs/testing/evidence/{m6-ship-fx-01,m6-combat-01}/` [R]
- `src/application/combat-clarity.ts` [T] the combat-start alert rule (once per engagement), the guns' firing state and the outage rows; `src/render/{gun-pose,lock-reticle}.ts` [T] guns aiming within their arcs and parking at the limit, the lock-on reticle (M6-COMBAT-03); `tests/unit/combat-clarity.test.ts` [T]; `tools/qa/combat-clarity-capture.ts` [T] prepared-save captures at phone and PC sizes; `narrative/passes/2026-12-04-combat-clarity.md` [T]; `docs/testing/evidence/m6-combat-03/` [R]
- `src/application/combat-barks.ts` [T] PIP's combat barks (M6-COMBAT-03c): the lines, which moment speaks and when (gap, once per engagement, quiet rules); `src/ui/{pip-bark.ts,pip-bark.css}` [T] the bark on screen, placed clear of the fight's HUD; `tests/unit/combat-barks.test.ts` [T]; `narrative/passes/2026-12-04-pip-combat-barks.md` [T]; `docs/testing/evidence/m6-combat-03c/` [R] (captured with `tools/qa/combat-clarity-capture.ts`, `QA_TICKET=m6-combat-03c`)
- The FIRE button (M6-COMBAT-03b): `fireLook` in `src/application/combat-clarity.ts` [T] (glow, lit, blocked or plain), drawn by `data-look` in `src/ui/flight-hud.css` with the hazard-red tokens `--red-0..4` in `src/ui/hud.css`; `tests/unit/fire-button.test.ts` [T]; `narrative/passes/2026-12-04-fire-button.md` [T]; the `fire-*` scenarios in `tools/qa/combat-clarity-capture.ts` (`QA_TICKET`, `QA_VIEWS`, `QA_AUDIO`); `docs/testing/evidence/m6-combat-03b/` [R]
- `src/render/shield-look.ts` [T] shield looks (M6-SHIELD-01, pure): bubble shape fitted to a sprite, segments, charge to look, impact stepping, per-maker lattices, flash limit; `src/render/shield-fx.ts` [T] the pooled, capped shield drawer (rest, impacts and ripples, low segments, collapse shards, knitting, plating glances) drawing into any pixel sink, used by `src/render/flight-scene.ts` `drawShields`; `tests/unit/shield-look.test.ts` [T]; `tools/qa/shield-board.ts` [T] offline review sheets from the compiled atlas; `tools/qa/combat-clarity-capture.ts` `shield-*` scenarios (strips, `QA_DPR`); `docs/testing/evidence/m6-shield-01/` [R]
- Misses, accuracy and the strafe boost (M6-COMBAT-04): `src/domain/accuracy.ts` [T] the hit chance (gun accuracy less the target's evasion, floor and ceiling), the evened stateless rolls, the pass side and the damage scaling that keeps DPS; `strafeBlocker` in `src/domain/systems.ts`, `sideKick`/`driftSide`/`strafeSideFor` in `src/domain/flight.ts` and the `Strafe` command; `strafeButton` in `src/application/selectors.ts`; misses drawn passing by (`missLine`, `missLift`, `missKey` in `src/render/weapon-fx.ts`, `drawBoltShadow` in `src/render/weapon-draw.ts`); `tests/unit/accuracy.test.ts` [T], `tests/integration/strafe.test.ts` [T], `tests/fixtures/save-v25-shale-needle-under-raider-fire.json` [T] (the v25 → v26 migration); `narrative/passes/2026-12-05-strafe-and-accuracy.md` [T]; the `miss-*` and `strafe-*` scenarios in `tools/qa/combat-clarity-capture.ts` (`QA_TICKET=m6-combat-04`); `docs/testing/evidence/m6-combat-04/` [R]
- `art/recipes/ship-anim.json`, `tools/art/lib/{anim-schema,ship-anim}.ts`, `src/render/ship-anim.ts` [T] ship part animation by maker family and bespoke hull parts, compiled into the `poses` atlas (M6-SHIP-ANIM-01); `tests/unit/ship-anim.test.ts` [T]; `docs/testing/evidence/m6-ship-anim-01/` [R]
- `content/pilot.json`, `src/content/pilot.ts`, `src/domain/pilot.ts`, `src/render/pilot-script.ts`, `src/ui/{pilot.ts,pilot.css}` [T] the player's pilot and PIP's boot sequence (M6-PILOT-01): faces, defaults, Random names and PIP's lines; the name rule; the step order; the picker, name field and Pilot card; `tests/{unit,integration}/pilot.test.ts`, fixture `save-v22-*` [T]; `narrative/passes/2026-11-30-pip-boot.md` [T]; `docs/testing/evidence/m6-pilot-01/` [R]
- `content/random-encounters.json`, `src/content/random-encounters.ts`, `src/domain/random-encounters.ts` [T] random encounters by area and strength (M6-WORLD-02); `src/render/station-traffic.ts` [T] render-only station traffic; `docs/design/random-encounters.md` [T]; `narrative/passes/2026-12-01-random-encounters.md` [T]; `tests/integration/{random-encounters,stations}.test.ts` [T]; `docs/testing/evidence/m6-world-02/` [R]
- `docs/design/world-scale.md` [T] the doubling rule per kind; `tests/integration/world-scale.test.ts`, fixture `save-v21-*` [T]; `docs/testing/evidence/m6-world-scale/` [R]
- `audio/provenance/music.*.gritfolk.*.md` [T] the gritty-folk music redo; `docs/testing/evidence/m5-audio-03/` [R]
- `tools/voice/options.ts`, `audio/voice/options.json` [T] the owner's voice options (PIP, translator, accents per people; M5-VOICE-06), rendered by `render.ts --options` into `audio/voice/auditions/options/` [T] with `index.json` (not cast, not shipped); `docs/testing/evidence/m5-voice-06/` [R]
- `audio/voice/cast.json` `generic[people].accent` and speakers' `peopleAccent` [T] the owner's round-3 accent picks cast people-wide (humans: a seeded third of generic NPCs), with PIP pip-b and the translator translator-c in `profiles.json` and the `intercom`/`system` presets (M5-VOICE-07); `render.ts --list-stale` lists what `--stale` would re-render; `docs/testing/evidence/m5-voice-07/` [R] owner picks, changed clips, ASR, distinctness, report round-2 verdicts, report, ASR, accent exploration, distinctness
- `tools/voice/timbre.ts` [T] optional timbre stages for profiles (vocoder, fry, wet, body, sub, shine) and new stims (servo, blip, glug, splash, plate, growl) for the owner's voice re-casts (M5-VOICE-05); `docs/testing/evidence/m5-voice-05/` [R] owner verdicts, before/after report, ASR and distinctness
- `tools/voice/{motion,stims,dsp}.ts`, `audio/voice/profiles.json`, `audio/provenance/voice.m5-voice-02.md` [T] voice motion, stims and species profiles (M5-VOICE-02); `docs/testing/evidence/m5-voice-02/` [R]
- `audio/voice/cast.json`, `tools/voice/{cast,speech,lines,distinct}.ts` [T] the casting sheet (every speaker's voice, generic A/B templates, seeded NPC variation, review statuses), page-to-speech rules, the line generator and the acoustic distinctness report (M5-VOICE-03); `audio/voice/lines/*.json` [T] generated per-conversation recipes (one clip per page); `audio/voice/auditions/` [T] the owner's audition clips and `index.json` (not shipped); `audio/provenance/voice.m5-voice-03.md` [T]; `tests/unit/voice-cast.test.ts` [T]; `docs/testing/evidence/m5-voice-03/` [R]
- PIP voiced outside conversations (M6-VOICE-PIP-01): `src/application/pip-voice.ts` [T] every line PIP says outside a conversation with its clip id (`pipLines`: tutorial and lesson cards and their "Why?", combat barks with one clip per reading, his news lines, his boot sequence), finding a line's clip by its words (`pipVoiceBook`, `pipClipFor`) and the playback rules (`stepPipVoice`: one voice, never over a conversation or a telegraph, card gone or "Less" stops it, Voices setting); `News.pip` in `src/application/event-news.ts`; `Coach.spoken` in `src/ui/coach.ts`; `voiceOn`/`hush` in `src/platform/audio/web-audio-engine.ts`; `pipSay` in `src/app/front-end.ts`; the frame wiring in `src/app/main.ts` [T]; `tools/voice/pip-lines.ts` [T] writes `audio/voice/pip/lines.json` [T] (the recipes; `readPipLines` and `pipLineSchema` in `tools/voice/recipes.ts`, rendered by `render.ts` with the dialogue lines); `pipVoices` in `tools/audio/build.ts` ships the clips; `tests/unit/pip-voice.test.ts` [T]; `tools/qa/pip-voice-check.ts` [T] focused headless check (Dock Nine Market step card, "Why?", the next card); `docs/testing/evidence/m6-voice-pip-01/` [R] listening list with ten picks, clip list, ASR, changed clips, headless check
- Per-speaker pronunciations (M6-VOICE-PIP-02): a `cast.json` speaker's optional `pronounce` [T], over the sheet-wide table, for that speaker's own words only (`speakerPronounce` in `tools/voice/cast.ts`, used by `tools/voice/{lines,pip-lines}.ts`); `TUTORIAL_REPLAY_DONE` in `src/application/event-news.ts` [T] (PIP's, voiced as `pipnews.tutorial-replay-done`); `docs/testing/evidence/m6-voice-pip-02/` [R] the "hull" pronunciation trials (`asr.json`), changed files, and a five-clip ear test (`listening/`, not shipped)
- `docs/production/ROADMAP.md` [T] stocktake and phases A–H (above NEXT)
- `src/application/text-layout.ts` [T] text layout markup (M6-TEXT-02): `\n` lines, blank-line pages, `[[TERM]]` references; `layoutText`, `plainText`, `lintNarrativeText` (pure); `src/ui/rich-text.ts` [T] renders it (dialogue pages, coach card, history, comms replay, lessons); `tests/unit/text-layout.test.ts` [T]; `docs/testing/evidence/m6-text-02/` [R]
- `narrative/passes/2026-12-01-missions.md` [T] mission, journal, contract and expedition text pass (M6-TEXT-04a); `tests/unit/mission-text.test.ts` [T] no em dashes, markup or line breaks on those surfaces, summaries of 50 words or fewer
- `narrative/passes/2026-12-04-cadence.md` [T] the cadence and pauses pass over all dialogue (M6-TEXT-05: contrasts, mirrored cadence, rule 4a pauses); `docs/testing/evidence/m6-text-05/` [R] changed clips, before/after ASR and pause measurements; `docs/testing/evidence/m6-text-05b/` [R] `…` as a pause (M6-TEXT-05b): changed clips, before/after ASR, pause gaps and the pitch probe for the ending before a cut
- `art/pixellab/` batch M6-ART-PILOT (`manifest-m6-art-pilot.json`, `raw/portrait.pilot.*`, `clean/portrait.pilot.*`) and `art/provenance/pixellab-m6-art-pilot.md` [T]; `content/portraits.json` `pilots` [T] the player pilot portraits (not speakers); `docs/testing/evidence/m6-art-pilot/` [R]
- `tests/integration/rock-saves.test.ts`, fixture `save-v23-dock-nine-mined-fields-and-loose-meteoroid.json` [T] save schema 24: rock fields written as changes from the generated layout (M6-FIX-01); `docs/testing/evidence/m6-fix-01/` [R]
- `content/illustrations.json`, `src/content/illustrations.ts` [T] bespoke illustrations by owner (M6-ART-WORLD): dock backdrops, item art, species plates, glyph fonts; `src/ui/{illustrations,dock-backdrop,art-pictures}.ts` [T] their lookups and DOM; registry `items`, `plates`, `fonts` and `public/assets/{items,plates,fonts}/` [G] from `art/pixellab/clean/{item,plate,font}.*`; `art/pixellab/manifest-m6-art-world.json`, raw, clean and `art/provenance/pixellab-m6-art-world.md` [T]; `tests/unit/illustrations.test.ts` [T]; `docs/testing/evidence/m6-art-world/` [R] (ledger of charges, clean report, contact sheet, screenshots)
- `art/pixellab/manifest-m6-art-exp.json`, `art/provenance/pixellab-m6-art-exp.md` [T] PixelLab experiments batch M6-ART-EXP; `art/pixellab/anim/<creature>.<clip>.png` [T] cleaned creature clips as frame strips, compiled into the sprite atlas as `<creature>.<clip>-<n>` (registry `clips`) by `addCreatureClips` (`tools/art/lib/build.ts`) and played by `src/render/creature-clip.ts` [T]; `art/pixellab/normal/<sprite>.png` [T] normal maps compiled into `sprites-light-normal.png` (`spriteLightFromNormal` in `tools/art/lib/sprite-light.ts`), used only with `?normals=1`; `art/pixellab/raw/{creature.shardling.anim,normal.*}/`, `audio/pixellab/raw/<id>/` [T]; `tests/unit/art-exp.test.ts` [T]; `docs/testing/evidence/m6-art-exp/` [R]
- `src/domain/falserocks.ts` [T] the Falserocks (M6-FAUNA-MIMIC): placement by a hash of the sector seed, the chapter gate, wake triggers, mites latching, settling and kills; `content/fauna.json` `falserocks` [T] (loaded in `src/content/wilds.ts`); `src/application/falserock-views.ts` [T] their HUD alert, card lines and toasts; `src/render/falserock-draw.ts` [T] the tells, gravel, riders and the unfurl frame (render only); `art/pixellab/manifest-m6-fauna-mimic.json`, `art/pixellab/dormant/` (our procedural dormant canvases sent as references), raw, clean, anim and `art/provenance/pixellab-m6-fauna-mimic.md` [T]; `content/dialogues/{pip-glintback,pip-pebble-mites,pip-false-moon,quill-false-moon-call,quill-false-moon-report}.json` [T]; `narrative/passes/2026-12-02-falserocks.md` [T]; `tests/integration/falserocks.test.ts`, `tests/unit/falserock-draw.test.ts`, fixture `save-v24-ore-crown-whole-before-falserocks.json` [T]; `docs/testing/evidence/m6-fauna-mimic/` [R]
- `docs/design/{combat-timing-minigame,mining-minigames,visual-cargo-hold}.md` [T] phase D paper designs for owner review (combat timing, mining mini-games, visual cargo hold)
- `docs/design/combat-misses-and-dodging.md` [T] M6-COMBAT-04 paper design: hit chance per shot, misses drawn passing by, the DODGE sidestep, measured boss windows (built with the owner's 2026-12-05 answers, which differ: per-gun accuracy, STRAFE on some hulls; see DECISIONS)
- `content/hulls.json` weapon slots' `at` hardpoints and `content/expeditions.json` escort `mount`s [T]; `src/domain/arcs.ts` `hardpointOffset`, `slotHardpoint`, `hostileHardpoint`, `mountFacing` and `src/domain/combat.ts` `playerLaunchPoint`, `hostileLaunchPoint` [T] missiles from their rack's hardpoint; `src/domain/expeditions.ts` `escortQuarry`, `escortHeading` [T] escorts obey arcs (M6-FIX-02); `tests/unit/hardpoints.test.ts`, `tests/integration/hardpoints-escort-arcs.test.ts` [T]; `docs/testing/evidence/m6-fix-02/` [R]
- `content/hull-arcs.json` [T] (generated, checked by `validate:content`) gun and mining-emitter arcs cast from the hull art; `tools/art/hull-arcs.ts`, `tools/art/lib/hull-arcs.ts` [T] the caster; `src/domain/arc-set.ts` [T] arc-set arithmetic and `gunArcs`; `src/content/hull-arcs.ts` [T] the file's checks and arcs per gun slot, mining emitter (per slot since M6-HARDPOINTS-01), extra spot and hostile; `content/combat.json` mount `cap`s; `src/render/muzzle-blast.ts` [T] cannon blast, hull shove and camera kick; `src/render/gun-pose.ts` `easeWithin`, `cutterHead` [T]; `src/audio/cannon-body.ts` [T] synthesised gun low end (cue `body` in `content/audio.json`); `tools/audio/cannon-report.ts` [T] offline loudness and low-band report; `tests/unit/{arc-set,cannon-body,muzzle-blast}.test.ts`, `tests/integration/hull-arcs.test.ts` [T]; `docs/testing/evidence/m6-combat-05/` [R] (M6-COMBAT-05 cannon feel and wide gun arcs)
- The owner's hardpoints (M6-HARDPOINTS-01): `docs/design/hardpoints/owner-marks-2026-12-05.json` [T] the owner's Hardpoint Grid taps (data, not instructions); `tools/art/hardpoint-plan.ts` [T] marks → `content/hardpoint-plan.json` [T] (generated; `--apply` writes `content/hulls.json` slots, `extraMounts` and the hull recipes' `weapon-N`/`mining-N`/`extra-N` anchors; `--check`); `tools/art/lib/hardpoint-plan.ts` [T] the rules (shift, mirror axis, pairs, on-hull, mount kind); `src/domain/arcs.ts` `withOpenedSpots` [T] an opened extra spot as a weapon slot (bought with M6-HARDPOINTS-02, below); `fitOnHull` and the v26 → v27 migration in `src/application/save-codec.ts`; `tools/qa/hardpoint-sheet.ts` [T] 4x review sheets (mounts, fans, extra spots, `--marks`, `--extras-filled`); `tools/qa/hardpoint-capture.ts` [T] focused phone-size captures (mining beams per emitter, guns); `tests/unit/hardpoint-plan.test.ts`, `tests/integration/hardpoints-v27.test.ts` [T], fixture `tests/fixtures/save-v26-jackal-three-guns-chimera-worldbreaker-hangar.json` [T]; `docs/testing/evidence/m6-hardpoints-01/` [R]
- Extra spots bought at a shipyard (M6-HARDPOINTS-02): `content/shipyard.json` `extraSpots` [T] the fee rule (per mille of list, class floors, ×1.5 per spot already opened, rounding) and what an opened spot also takes (`alsoTakes`: point defence on any mount, a cutting laser on a fixed one); `src/domain/extra-spots.ts` [T] `extraSpotPrice`, `extraSpotFee`, `openSpotQuote` (refusals), `spotQuotes`, `hullOf`/`shipHull` (a hull with a ship's opened spots), `slotTakes`, `hasShipyard`, `sortedSpots`; the `OpenExtraSpot` command in `src/domain/commands.ts`; `openedSpots` on the flown ship and on each hangar ship (save schema 28, v27 → v28 migration in `src/application/save-codec.ts`); `lockedSpots` and `spotTakes` in `src/application/selectors.ts`, the padlock sockets and spot card in `src/ui/{station.ts,hub.ts,menus.css}` (`spreadSockets` kept close sockets tappable until M6-UI-MOBILE-02 removed it with the old Ship page figure; `shipCallout` now spaces them); `lesson.extra-spots` in `content/tutorial.json`; `tests/unit/extra-spot-price.test.ts`, `tests/integration/extra-spots.test.ts` [T], fixture `tests/fixtures/save-v27-jackal-docked-at-dock-nine-kestrel-needle-hangar.json` [T]; `openSpot` in `tools/balance/ttk.ts` and the hunter's spot in `tools/balance/agents.ts` [T]; `tools/qa/extra-spots-capture.ts` [T] focused phone and PC captures (Workshop padlock, fee, confirm, opened, fitted; refusal; lesson; flight); `narrative/passes/2026-12-05-extra-spots.md` [T]; `docs/testing/evidence/m6-hardpoints-02/` [R]
- Half the spot fees back on resale (M6-HARDPOINTS-03): `content/shipyard.json` `extraSpots.resalePermille` [T]; `spotRefund` and `listSpotFees` in `src/domain/extra-spots.ts` and `saleOffer` in `src/domain/commands.ts` [T] (the SellShip price, the Hangar's sale line `spotRefundLine` in `src/application/selectors.ts`, the balance harness's net worth); save schema 29 `spotFees`, fixture `tests/fixtures/save-v28-jackal-one-spot-kestrel-two-spots-dock-nine.json` [T]; `tests/integration/spot-resale.test.ts` [T]; `tests/unit/hull-description-counts.test.ts` [T] every gun, turret, cutter and utility count a hull description states, checked against its slots; `tools/qa/spot-resale-capture.ts` [T] focused headless sale check; `narrative/passes/2026-12-05-hardpoint-counts.md` [T]; `docs/testing/evidence/m6-hardpoints-03/` [R]
- Guns dock on the hull (M6-HARDPOINTS-04; standing rule in `art/style/design-languages.md`): `tools/art/lib/hardpoint-seat.ts` [T] the seating rules (footprints, faces, tip/end/centre/held/axis/touch alignment, mirrored pairs, hands; `seatHull`, `findSeat`, `faceRun`), run by `tools/art/hardpoint-plan.ts` after planning, so `content/hardpoint-plan.json` and `content/hulls.json` carry each gun's `seat` and its seated hinge `at` [T]; `tools/art/lib/kit-parts.ts` [T] generates each gun kit's mirrored port base, edge-pivoted barrels and even-width (`.wide`) parts from the authored `art/recipes/kits/module-<gun>-{barrel,base-starboard,base-fore}.json` [T] (wired into `tools/art/lib/build.ts`); `seatedKit` in `src/render/weapon-mounts.ts` [T] (the parts to draw per seat; used by `src/render/flight-scene.ts` for your kits and hostiles'); `muzzleOffset`'s `lateral` in `src/render/weapon-fx.ts`; `seat` on `HullSlotDef`/`ExtraMountDef` (`src/domain/content-types.ts`, validated in `src/content/load.ts`, carried by `withOpenedSpots`); `tools/qa/hardpoint-sheet.ts` `--scale`, `--clean`, `--axis`, `--aim`, `--content`; `tools/qa/hardpoint-review.ts` [T] per-hull 6x before/after review pictures and `index.json`; `tools/qa/hardpoint-capture.ts m6-hardpoints-04`; `tests/unit/hardpoint-seat.test.ts` [T]; `docs/testing/evidence/m6-hardpoints-04/` [R]
- `docs/testing/evidence/m6-ui-pc/` [R] menus and HUD at PC sizes (M6-UI-PC): before/after screenshots, layout lint, phone pixel diffs, report; PC breakpoints in `src/ui/hud.css` and `src/ui/sheet.ts` (`PC_LARGE`, `PC_XL`, `picBox`)
- Room on phones (M6-UI-MOBILE-01): `placeOnSheet`, `sheetBlocks`, `freeGrid` and PIP's chip in `src/ui/coach.ts` [T] (the card docked in a sheet's free space or folded to a chip; flight spots clear of the ship and the line to the target); `shipCallout` in `src/ui/hub.ts` and `drawSpriteScaled` in `src/ui/icons.ts` [T] (the Workshop ship at a whole device-pixel scale with sockets and leader lines); the Workshop columns and name wrapping in `src/ui/menus.css` [T]; `tools/qa/mobile-layout-capture.ts` [T] focused phone (DPR 3) and PC captures with card, name and Workshop measurements; `docs/testing/evidence/m6-ui-mobile-01/{owner,before,after}/` [R]
- Header strip and stats beside the ship (M6-UI-MOBILE-02): `placeOnStrip` and `toSheet` in `src/ui/coach.ts` [T] (the card in the header strip first; the highlight cut to its sheet), `.coach-card.docked.strip` in `src/ui/coach.css` [T]; the Workshop stats' column in `src/ui/station.ts` `workshopPage` [T]; the hub Ship page on `shipCallout` (`src/ui/hub.ts` `shipPage`, `.split-fig` in `src/ui/menus.css`) [T]; `tools/qa/mobile-layout-capture.ts` options `QA_TICKET`, `QA_DIST`, `QA_SCENES`, `QA_PHONE_DPR` and the scenes `workshop-kestrel-largest` and `hub-ship` [T]; `docs/testing/evidence/m6-ui-mobile-02/{before,after}/` [R]
- Key stats always on screen; the header's small print folds for PIP (M6-UI-MOBILE-03): the Workshop stats strip `statsStrip` and the grid areas in `src/ui/station.ts` `workshopPage` and `.ws-strip`, `.stats6.strip` in `src/ui/menus.css` [T]; each offer's six stats with the module fitted and the delta's remaining parts (`basicStatsAfter`, `ModuleOffer.basic`, `ModuleOffer.deltaRest` in `src/application/selectors.ts`) [T], tested in `tests/integration/workshop-strip.test.ts` [T]; the small print folded while PIP's card sits in a header strip (`fitStrip`, `unfoldHeads` in `src/ui/coach.ts`, `.fr-head.pip-strip` in `src/ui/menus.css`) [T]; `tools/qa/mobile-layout-capture.ts` LAYOUT check (six stats, the detail's name and button wholly on screen) and header small-print check [T]; `docs/testing/evidence/m6-ui-mobile-03/{before,after}/` [R]
- The battle sim in the Workshop (M6-SIM-01; `docs/design/ship-builder.md` §10): `src/domain/hostile-log.ts` [T] PIP's log of hostiles fought (save schema 30 `hostileLog`; `noteFought` from `stepWorld`), the three tiers from it, the unlock rule and refusals; `src/domain/sim.ts` [T] a round on a sandbox copy of the state (arena, round step and tally, the fight's commands only, the result card's numbers, the trial-fit check, `postDuel`/`postBoss` shared with `tools/balance/ttk.ts`); `src/application/game.ts` hosts a round as a second state (`openSim`, `stopSim`, `flight` view, real commands refused with `sim-open`); `src/application/sim-view.ts` [T] the sim's words (tiers, trial line, the card, PIP's lines `SIM_PIP`); the SIM button, tier list and card in `src/ui/station.ts`, the HUD's SIM tag (`#sim-tag`, `src/ui/hud.ts`); `tests/unit/hostile-log.test.ts`, `tests/integration/sim.test.ts`, fixture `save-v29-jackal-dock-nine-breaker-beaten-comet-maw-phase-two.json` [T]; `tools/qa/sim-capture.ts` [T] focused Playwright capture; `narrative/passes/2026-12-05-battle-sim.md` [T]; `docs/testing/evidence/m6-sim-01/` [R]
