# Future work: specialty mini-games and a visual cargo hold

Status: **owner idea, recorded for later** (2026-11-28). Nothing here is scheduled or built. It is written so a future ticket can start from it; every number is a placeholder for a design pass.

## 1. Specialty mini-games

### The owner's idea

Optional mini-games that open for particular tasks, each needing the right module or interface on the ship, each with tiers of complexity (simple → complex → expert → master), quirky and specific to the task, and rewarding enough that the investment in the module and the skill pays off. Comparable to lockpicking or crafting mini-games in other games. Examples: mining around explosive pockets or brittle crystal without destroying the ore; hacking a derelict's systems; linguistics.

### Guardrails from the masterplan (these keep it good on a phone)

- **Optional and never required.** "No minigame on every asteroid" (v1.0 §5); "a weak-point marker awards a 20% rate bonus if approached, never required"; "No mandatory timed vocabulary test" (§12.2); primary missions must not hinge on one skill (§10). Every mini-game has a plain path that skips it (the normal MINE / SALVAGE / auto-translate) at a fair, lower yield.
- **Module-gated, so it is a specialty.** The masterplan already lists tool families (beam, drill, cutter, tractor, gas scoop, resonance tool, §13.3) and four new mechanisms (tractor grappler, harmonic signal decoder, biological sampling rig, signature scrambler, v1.1 §6). Each mini-game hangs off one of these; better editions (Standard / Efficient / Heavy-Duty / Precision) change its difficulty and payoff.
- **Four verbs, one thumb.** Move, select, act, snap (§02). Mini-games use taps, holds and short drags on large targets; no precision multi-touch, no hidden timers for accessibility (a "relaxed" setting removes or slows timers), Reduce motion respected, colour never the only signal.
- **Deterministic and honest.** Outcomes come from the domain (seeded per deposit/derelict), are previewed before you commit, and are fair: the same inputs give the same result. The domain stays pure; the mini-game UI only sends commands (e.g. `MinigameMove`, `MinigameCommit`), so saves, replays and tests work as everywhere else.
- **Paid off, not paywalled.** A specialty should roughly double the value of the matching task at mastery (rare byproducts, intact salvage, better terms), never be the only source of something the campaign needs.

### Candidate mini-games (one per specialty, four tiers each)

| Specialty (module) | Opens when | Mini-game | Tiers (simple → master) | Reward for doing it well |
|---|---|---|---|---|
| **Precision extraction** (deep cutter / resonance tool) | a deposit with a visible clue: crystal geode, vein, volatile pocket | a top-down cross-section of the rock: route the cutter around fracture lines and explosive gas pockets to free the ore body | 1: one vein, no hazards → 2: brittle zones that crack if heated twice → 3: pockets that chain if one goes → 4: moving pressure and a heat budget | intact crystals (×2 value), rare byproducts, no ore lost; a blown pocket costs hull and ore, never the ship |
| **Derelict intrusion** (harmonic signal decoder) | a sealed or locked wreck, a Meridian door | route power through a node grid / match a signal waveform before the lockout | 1: three nodes → 2: decoy nodes → 3: a timer you can pause by re-routing → 4: Meridian logic with rules you learn | cargo holds opened, logs (story, language), credentials, a ship's registry for recovery |
| **Salvage cutting** (tractor grappler) | a wreck with modules still attached | cut a module free along seams without severing its power core | 1: straight seams → 2: hot seams → 3: two modules entangled → 4: a reactor you must vent first | intact modules to keep or sell instead of scrap |
| **Linguistics** (codex, no module; a translator module helps) | a hail or log in a language you half know | arrange glyph tokens to complete a phrase from context clues (never timed) | 1: one gap → 2: grammar particles → 3: idioms and humour → 4: Meridian codes (a research track) | better terms, hidden routes, jokes that land, a phrase learned (the existing lexicon) |
| **Gas skimming** (gas scoop) | a gas giant's upper atmosphere (see `planet-interactions.md`) | ride a pressure band: hold to dip, release to rise, keep the scoop in the rich layer without overheating | 1: one band → 2: turbulence → 3: storms → 4: a moving storm wall | volatiles, coolant, fuel |
| **Biological sampling** (sampling rig) | a creature or organic deposit (chapter 6) | take a sample without waking it: steady pressure, read its rhythm | 1 → 4 by creature temperament | research samples, a pacify route, Farwatch standing |
| **Boarding breach** (boarding pod) | an existing BOARD | choose a breach point and pace the team (a short hold-and-release) instead of a pure roll | 1 → 4 by crew and hull class | higher capture chance, less damage to the prize |
| **Signature scrambling** (signature scrambler) | a patrol, checkpoint or the 3.3 bypass route | slip a scan cone: time short burns between sweeps | 1 → 4 by patrol density | stealth routes, avoided fines, smuggling options |

### Systems a first ticket needs

- A **mini-game framework**: a domain session (`state.minigame`, one at a time, pauses the world like dialogue), seeded layouts per target, commands for moves and commit/abort, a pure scorer, and rewards through the existing effect whitelist. Save schema bump.
- **Module hooks**: a module `minigame` field (kind and difficulty modifiers by edition); content validation that every gated mini-game has a plain fallback.
- **Mastery**: per-specialty experience unlocking higher tiers (ties into the masterplan's deferred mastery nodes, M4-03).
- **UI**: a full-screen pixel panel sized for 844×390, big targets, a "relaxed" toggle, Reduce motion, a one-line tutorial card per tier (the M5 tutorial system's lessons).
- **Tests**: determinism per seed, every tier solvable, fallbacks always available, rewards once.

**Suggested first prototype:** precision extraction tiers 1–2 on crystal deposits (quartz in the Glass Shoal already exists), because mining is the core loop and the reward (intact crystals) is easy to read.

## 2. A visual cargo hold

### The owner's idea

Show the hold as a place, not a number: the ship's cargo capacity depends on its hull and modules, the hold has bins/containers, and each kind of item sits in the kind of container it would really use (ore in bulk hoppers, liquids in tanks, crystals in padded racks, salvage on pallets, modules in crates, passengers or refugees in berths), so you can see what fits and what does not.

### Fit with the masterplan

Units already occupy different space (§5: raw/processed 1 unit, modules 3–8, packed drones 4, fuel cells 1); passengers and refugees appear in the species/mission text (e.g. a Klykk small-passenger mission; masterplan §7 escort/evacuation). The masterplan's ship screen already "shows actual hull artwork and grouped sockets" (§02 snap-on rules), so a hold view belongs on the same screen.

### Design sketch

- **Containers by cargo class**: bulk (ores, ice), liquid/gas tanks (coolant, volatiles), padded racks (crystals, relic cores), pallets (salvage, plates), crates (modules, drones), cold/life berths (passengers, refugees, specimens). Each hull has a hold layout (a small grid of bays); cargo racks and specialty pods add bays of a given class (a tank pod, a passenger module).
- **Capacity becomes per class** (with a general bay that takes anything at worse packing). This is a real rules change: it gives cargo modules identity (a tanker vs a bulk hauler) but must stay simple at first: early hulls keep one general bay, so the five-minute loop is unchanged.
- **The view**: a pixel cross-section of the hold over the hull sprite (from the art compiler's ship recipes), bays drawn as containers that visibly fill (ore heaps rising, tanks with a level, crates stacking, berth lights for passengers), with counts and the plain number always shown (accessibility). Opens from the HUD cargo line and the Trade/Workshop sheets; selling or jettisoning by tapping a bay.
- **Passengers and refugees** need their own rules (life support, time limits that are explicit and non-catastrophic, morale/comfort as flavour), so they come with the missions that use them, not with the first hold view.

### Suggested first steps

1. Visual only: draw the existing single hold as containers by resource kind (no rules change), in the Trade tab and a HUD tap target. Cheap, readable, and tests the look.
2. Then cargo classes with one tank pod and one crate rack, behind a design decision on balance (the bots in `tools/balance` must learn to pack).
3. Passengers with the first mission that needs them.

## Owner decisions needed before building

- Which specialty first (recommended: precision extraction) and whether mini-games may carry mild risk (hull damage, lost ore) or must be risk-free.
- Whether cargo classes change capacity rules (gameplay) or the hold view stays visual for now.
- How mastery is earned (use-based, mission-based, or bought training).
