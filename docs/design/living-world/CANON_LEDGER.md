# Canon ledger (living world)

Started 2026-12-12 (M7-WORLD-01, phase A). Sources: the owner's package (`package-2026-12/`), the masterplan, DECISIONS and the game's own text (inventory of 2026-12-12). Four statuses:

- **ESTABLISHED**: in the game's text, the masterplan, or an owner decision in DECISIONS.
- **APPROVED DIRECTION**: the owner approved the idea (the package's "approved direction"); the details are still open.
- **PROPOSED**: our candidate. Removable; it becomes canon only when the owner keeps it.
- **OPEN**: do not settle in text or code without the owner.

Knowledge tiers for anything player-facing: **public** (anyone in the Reach knows), **specialist**, **contested**, **rumour**, **author-only** (see `AUTHOR_ONLY.md`), **deliberately unknown**.

## 1. Conflicts between the package and the game

| # | Package says | Game says | Resolution | Status |
| --- | --- | --- | --- | --- |
| C1 | Meridian is ancient (thousands of years); the Reach is "newly accessible" | Masterplan: the Combine ran the Reach "decades ago". In game: "since the Combine left", a Combine science ship "met the Procession forty years ago", Helix Gate's ring "dark for forty years". But the Silent Vault is "a thousand years" shut and "older than the gates"; the Slag Fields hold "centuries" of waste. Flagged open since 2026-12-01 (`narrative/passes/2026-12-01-codex.md` item 2). | **Suggested, going ahead unless the owner overrules:** Meridian's people are ancient and long gone, but its automated works (mines, yards, tenders, beacons, maintenance minds like Archivist-7) kept running on the gate network for ages. The last of the network failed a few decades ago; the Reach went dark, and the rim reopened recently. Every existing line stays true: "forty years" dates the machines' last running, not the Combine's people. No line removed. | PROPOSED (owner to confirm) |
| C2 | The captain has a latent, extraordinary magical affinity (0.3 supersedes 0.2) | Masterplan §1: "There is no chosen-one mythology." | 0.3 supersedes, as the owner stated. Recorded in DECISIONS 2026-12-12. Business success, skill and influence stay earned; the affinity is never a master key. The masterplan line is kept as history with a pointer here. | APPROVED DIRECTION |
| C3 | Seven factions | Thirteen in `content/factions.json` (adds Tessel Assembly, Verdant Accord, Quiet Registry, Scavenger crews, Sanctum keepers, Meridian machines) | Keep all thirteen. The package's seven are the ones it develops; the other six keep their files and get texture later. | ESTABLISHED |
| C4 | Opening montage of the second homeworld's history | Owner-approved intro (DECISIONS 2026-12-07): "Nine hundred pages … measured it, gauged it, attached screens. Magic is engineering now." | The existing slides stay. A montage is phase C, additive, and must keep the owner's "poetry held in disdain" voice. The world's disdain for old manuscripts is exactly why the ancient text was filed as mythology (see M3). Built 2026-12-12 (M7-INTRO-MONTAGE): four beats before slide 01 (homeworld, workshops, contact, neighbours) with in-place dissolves; the six approved slides unchanged word for word. Paintings in 2026-12-12 (M7-INTRO-MONTAGE-2): the owner's chosen M7-ART-02 alternates, with slow moving parts (cinemagraphs); candidate, not approved; the script-drawn scenes stay as the fallback. | BUILT (paintings in, candidate) |
| C5 | "Do not put a numerical date in the opening" | Owner canon (DECISIONS 2026-12-07): "Ten thousand years on, magic is charted and measured like science." | Kept. It dates the charting of magic, not Meridian. No other dates are added. | ESTABLISHED |
| C6 | Speaking portraits "use existing mouth-open and mouth-closed states" | No mouth frames exist; text shows at once (no typewriter) | New frames are needed: Mara, Brrk and PIP first (World Bible 7.3 phase C), hand edits of the existing portraits, candidate art. Built (M7-WORLD-SPEAK): two talk frames per expression for Mara, Brrk and PIP while a voice plays; others keep the still portrait. | PROPOSED (built, candidate) |
| C7 | Walla as a crowd bed | Ship-view game; no walkable interiors; all ambience loops mute when docked | No airborne crowd in vacuum. Overheard talk is text in the docked station view (the dock's own speakers), traffic is captioned radio in flight, and sound beds are hull and machinery. | PROPOSED |
| C8 | Every new line voiced? | Rule: every dialogue line is voiced; printed boards and docking hails may be text (DECISIONS 2026-12-11, Banda and Varga hails) | Ambient channels (overheard, notices, radio captions, hails) are text first. New dialogue nodes for existing speakers need a voice render in the same change, or wait. | ESTABLISHED (rule) |

## 2. Foundations

| Fact | Status | Tier | Where it shows |
| --- | --- | --- | --- |
| Magic is real, ancient, older than Meridian; Meridian did not invent it | APPROVED DIRECTION | public (that it is old); its origin deliberately unknown | Intro slide 1 already implies it |
| Magic is measured and engineered reliably; it is never exhausted by understanding | ESTABLISHED (DECISIONS 2026-12-07) | public | Arcshell, humstone tuning, sigils |
| The Hydra principle: total control makes magic exceed its bounds | APPROVED DIRECTION; mechanism OPEN | author-only until Ch7 | Never stated as a rule to the player |
| Routine engineering never randomly fails because of it | APPROVED DIRECTION | n/a | No failure mechanic is added |
| Humans relate to magic differently from other peoples | APPROVED DIRECTION | public, contested in meaning | Small cultural details only |
| Old poetic talk about magic is held in disdain | ESTABLISHED (DECISIONS 2026-12-07) | public | Intro slide 1; Chantry keeps ceremony words |
| The name of the force (Mana or another) | OPEN | | No rename of humstone, sigils or Arcshell |

## 3. The mystery thread

| Clue | Chapter | Status | Delivery |
| --- | --- | --- | --- |
| M1: a humstone reading comes before the tool activates; PIP calls it calibration | 1 (Hollow-17) | PROPOSED (approved direction) | One-time PIP line plus a log record; mining and rewards unchanged. Candidate in the game since M7-WORLD-02: PIP 3.2 s after the first claim registers, voiced, kept in Journal > Messages (`pilots/dock-nine.md`) |
| M2: Cinder's own instruments saw it too, correlated with the captain | 2 (Cinder) | PROPOSED | A Klykk line or instrument record; no new mechanic. Built (M7-WORLD-03): Tikk-of-Two's line after his Ember Run farewell, then PIP, both in the message log (`pilots/cinder.md`) |
| M3: a Meridian artifact (the Ninth Hour) reacts to the captain; PIP finds a partial textual match in a digitised old manuscript filed as mythology | 3 (Broken Armada) | PROPOSED | Direct delivery plus a journal record. The manuscript's words are OPEN: no quotation from it is written. Candidate in the game since M7-WORLD-04: PIP when the handshake stage completes (every Kade route, once), voiced, kept in Journal > Messages (`pilots/broken-armada.md`) |
| M4: recovered records show three plans for the same Meridian ring (Union public works, Helix licensed network, a defunct company's salvage), none carried out; Helix asks for the Ninth Hour's handshake timestamps (factions take notice, once) | 4 (Ore Crown) | PROPOSED | PIP, voiced, in Journal > Messages. Candidate in the game since M7-WORLD-06: at the old survey camp if salvaged during 4.1, else from Banda's deed file at registration (fallback); once a save (`places/ore-crown.md`) |
| M5: the Procession's core rings a second before each jet, for a reason (pressure), where M1 to M3 had none; the Choir's route reading (the core sings before it breathes) and the instruments (strain) describe the same second differently, and neither is wrong; PIP moves the Armada's old text out of mythology into unexplained | 5 (Deep Core) | PROPOSED | One PIP news line plus a log record, once a save, from state alone (no flag, no save field). Built (M7-WORLD-07): at the First Haul's bins (chapter 5.1's optional core-stage objective) while the core stage is open, else (the fallback) when the core stage completes; voiced; Journal > Messages (`places/deep-core.md`). No quotation; the word "manuscript" stays M3's. Refers back to M1 to M3 only |
| M6: Quill revises her theory (the ringing was pain, nothing else); the Glassmother pauses and rings one note at the captain's core pitch, on the fight and calm routes alike (what she recognises stays OPEN); the Silent Vault holds a register of settlement projects with one candidate world, unnamed and without coordinates | 6 (Nacre) | PROPOSED | No new mechanic, flag or reward. Candidate in the game since M7-WORLD-08: PIP as the Glassmother's stage closes (either route) and as the Heart is reached, both voiced; Quill as her research clearance closes Silent Vault, text; once a save, all three in Journal > Messages. The fallback: Quill's part restates the Glassmother evidence from Farwatch's buoys. Nothing rides optional 6.4 (`places/farwatch.md`) |
| M7+ | 7 to 8 | per Creative Directions 0.3 §8 and §9 | Phase C, owner first |

Rules: each clue answers, narrows or sharpens a question; optional ambience never carries a required clue; no clue names Earth, ancestry or seeding before its gate (`AUTHOR_ONLY.md`).

## 4. People, factions, cast

All twelve peoples (`content/species.json`), all thirteen factions and every named character are kept. The package's cultural notes (World Bible Pass 4) are PROPOSED texture; anything that would fix biology for the Pelagi, Eidu, Tessel, Morrow, Glubbi or Varkuun waits for their own sheets. Unnamed ambient roles (dock workers, smelter crews, traffic control) are new and text-only; they never become named cast without the owner.

## 5. Places

| Place | Game id | Package card | Pilot |
| --- | --- | --- | --- |
| Dock Nine | `sector.anchor.dock-nine` | Bible 5.2 "the frontier's familiar face" | yes |
| Hollow-17 | `sector.anchor.hollow-17` | "a small piece of the universe" | with Dock Nine (M1) |
| Cinder | `system.cinder` (Foundry Exchange, Ember Ring, Slag Fields) | "the rhythm of productive work" | yes |
| Broken Armada | `sector.drift.broken-armada` | "the archaeology of a starship civilization" | yes |
| Shale Belt, Ember Ring, Slag Fields, Freeport, Glass Shoal (the Ninth left as it is) | `sector.anchor.shale-belt`, `sector.cinder.ember-ring`, `sector.cinder.slag-fields`, `sector.drift.freeport`, `sector.drift.glass-shoal` | Bible 5.2 | phase D batch 1 (M7-WORLD-05, `places/`) |
| Narrow Crossing and Crossing Customs | `sector.kepler.narrow-crossing` | Customs, CU-01..04 | card `places/narrow-crossing.md` (M7-WORLD-06) |
| Helix Gate | `sector.kepler.helix-gate` | Bible 5.2 Helix Gate | card `places/helix-gate.md` (M7-WORLD-06) |
| Ore Crown and Crown Watch | `sector.kepler.ore-crown` | Crown Watch, CW-01..06 | card `places/ore-crown.md` (M7-WORLD-06) |
| Comet Approach and Procession Watch | `sector.pale.comet-approach`, `station.pale.procession-watch` | Bible 5.2 | phase D card (M7-WORLD-07, `places/comet-approach.md`) |
| Tail Field | `sector.pale.tail-field` | Bible 5.2 | phase D card (M7-WORLD-07, `places/tail-field.md`) |
| Deep Core | `sector.pale.deep-core` | Bible 5.2 | phase D card (M7-WORLD-07, `places/deep-core.md`, with M5) |
| Farwatch, the Nursery, the Silent Vault | `sector.nacre.farwatch` (Farwatch Lab), `sector.nacre.nursery`, `sector.nacre.silent-vault` | Bible 5.2 | phase D, Nacre (M7-WORLD-08, `places/`) |
| The rest | Red Meridian and Terminus (not built) | Bible 5.2 | with chapters 7 and 8 |

## 6. Gameplay-only record

Ship as the RPG character (Creative Directions 0.3 §10): a design philosophy, kept apart from the story. No sentient ship, no class renames. Not part of this work.
