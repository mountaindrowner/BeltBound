# Mining mini-games: precision extraction first (design, for owner review)

Status: **paper design, not built** (2026-12-03, roadmap phase D). It turns the owner's idea in `future-specialty-minigames-and-cargo.md` into something buildable and picks the first one to prototype. Every number is a starting value. Example UI words are **placeholders** for the narrative pass.

## Player fantasy

Most rock is just rock: point the beam and fill the hold. Now and then the scanner finds a geode, a rock with a crystal heart. A careless cut cracks the crystal into gravel. A patient cutter reads the slice, works around the brittle seams and lifts the crystals out whole. It is lockpicking with a laser, quiet and unhurried, and the pay-off is something you can hold up and admire.

## The family, and which comes first

| Mini-game | Opens on | Core rule | Phase |
|---|---|---|---|
| **Crystal extraction** | quartz geodes (Drift, the Glass Shoal first) | free crystals without heating them twice | **prototype: tiers 1–2** |
| Pocket extraction | volatile ice with gas pockets (Pale) | the same grid; a pocket heated twice blows and takes its neighbours | tier 3, after the prototype |
| Pressure veins | deep-core nickel and tungsten | pressure moves one cell per cut; a heat budget | tier 4, later |
| Gas skimming | a gas giant's bands (`planet-interactions.md`) | hold to dip, release to rise | its own design, with planet interactions |

All the rock types share **one grid engine** with different cell kinds, so the prototype builds the framework the others reuse. Gas skimming is a different game and waits for planets.

## Crystal extraction: the loop

1. **Find**: a deep scan of a geode adds a line to the target panel (placeholder "Crystal heart"). In flight, a geode has a small glint on its lode (render only). Geodes are untouched rich quartz rocks picked by a hash of the sector seed and rock id, like the Falserocks: about one per quartz field, never in Dock Nine's field, from chapter 2 on.
2. **Choose**: with the right tool fitted and in mining range, the target card offers **EXTRACT** beside **MINE**. MINE always works and gives ordinary quartz exactly as today.
3. **Play**: EXTRACT pauses the world (as dialogue does) and opens a full-screen slice of the rock: a 6 × 6 grid (cells about 48 px at 844 × 390).
   - Cells are rock, hard rock (costs 2 cuts), crystal, and at tier 2 **brittle** crystal.
   - Tap a cell on the open edge to select it. The panel previews what happens: which neighbours warm, and a warning if a crystal would crack. Tap again to cut.
   - Cutting opens the cell and warms its four neighbours by one. A crystal at warmth 2 cracks; a brittle crystal cracks at 1.
   - A crystal is **free** once an open cell touches it and links to the surface.
   - You have a **cut budget** (for example 14), shown as pips. There is no clock.
4. **Finish**: tap FINISH at any time (or run out of cuts). Free, whole crystals become **intact crystals**. Everything else in the rock (cracked crystals and the rest of the yield) stays as quartz to MINE normally afterwards, so nothing is lost but time.
5. **Leave**: ABORT returns to flight with nothing changed except the cuts already made.

**Phone**: taps only, one at a time, on large cells; select then confirm, so a slipped thumb costs nothing. **PC**: mouse clicks; arrow keys and Enter to move and cut.

**Tiers**:
- Tier 1: rock, hard rock and three crystals. Generous budget.
- Tier 2: adds brittle crystals and fracture lines (a fracture carries warmth two cells along it).

The tier comes from the geode (region and depth). Mastery (use-based unlocks) is an owner question.

## How it plugs in (domain pure, UI by command)

- **Layout**: a pure function `geodeLayout(sectorSeed, rockId, tier)`. The session stores only the cuts made, so a replay rebuilds it exactly. A seeded solver in the tests proves every generated layout can free at least two crystals within the budget.
- **State**: `state.extraction = { asteroid, tier, cuts: [...] } | null`. One session at a time; the world step skips while it is open (like `dialogue`).
- **Commands**:
  - `StartExtraction { asteroid }`: refused unless in mining range, the tool is fitted, the rock is an untouched geode, there are no hostiles engaged, the ship is not docked and there is room for at least one unit.
  - `ExtractCut { cell }`: refused if the cell is not on the open edge or the budget is spent.
  - `FinishExtraction` and `AbortExtraction`.
- **Rewards**: intact crystals go into cargo up to free space. The rock's `remaining` drops by the crystals' share, which also marks the geode as used: a geode is only ever an untouched rock (as a Lurker is), so no new per-rock flag is needed. Overflow stays in the rock.
- **Other systems**: drones and fleet jobs mine a geode as plain quartz (and spend it); a Falserock is never a geode; because extraction is refused while hostiles are engaged, its pause cannot be used to escape a fight. Ship heat is not used inside the slice.
- **Tool gate**: a new utility module, the *precision cutter head* (placeholder name, about 1,100 Cr, one utility slot). Better editions add cut budget, never new outcomes. The owner may prefer gating on the Mk II laser instead (question below).

## Optional, auto-resolve and accessibility

- **Never required**: no mission, contract or recipe needs intact crystals. MINE on a geode is always offered.
- **Auto-extract** button in the panel: the domain's solver plays a safe plan that frees about half the crystals (a fair, lower yield), for players who want the reward without the puzzle.
- **No timers** at tiers 1–3. Tier 4's pressure moves per cut, not per second.
- **One hand**: every control is a single tap; the FINISH, AUTO and ABORT column follows the mirror-controls setting.
- **Colourblind**: each cell kind has its own pixel shape and pattern (facets for crystal, cross-hatch for brittle, crack lines for cracked); warmth shows as 0–2 pips, not a colour ramp. A long press shows the cell's name.
- **Reduce motion**: no shake or shatter burst; a crack is a still frame change.
- **Text size**: the panel follows the Text size setting; the grid shrinks to fit before the text does.

## Rewards and balance guardrails

- **New resource**: intact quartz crystal, reference about 2× quartz (80 Cr). It is sold through the normal market formula (scarcity, spread, finite stock), so dumping drives the price down as for any ore.
- **Ceiling**: a geode holds three to six crystals, so perfect play is worth about +120 to +240 Cr over plain mining. That is small against today's early income (FINDINGS: 21–25k Cr/h), on purpose. The masterplan's specialty target ("roughly double the task's value at mastery") applies per geode, not per hour.
- **Rarity is fixed**: geodes regrow only with the sector refresh (15 minutes away). A balance-harness agent "geode hunter" must not beat the plain miner's credits per hour by more than 15%; a test fails if it does.
- **No easy profit**: no buy and sell loop. No station offers intact crystals for sale, and no recipe turns quartz into them.
- **Mild risk only at tier 3+**: a blown pocket cracks nearby crystals and costs a little hull (owner question). Tiers 1–2 have no risk beyond lost crystals.

## Save impact

Schema bump **25 → 26** (shared with any other phase-D change landing in the same release): `state.extraction` defaulting to null, migrated. Saving mid-extraction keeps the session; loading reopens the panel. The new resource needs no migration.

## Art and audio (owner-approved PixelLab budget needed)

- **Slice tiles** (16 or 24 px): rock, hard rock, crystal, brittle, cracked, open, fracture, warmth pips, panel frame. These may be drawn procedurally from the existing rock palettes (`tools/art/rock-sheet.ts`) for **0 generations**; PixelLab versions would be about **15–20 generations** with rerolls.
- **Item art**: one intact crystal illustration (1–3 generations), the module's kit through `npm run art:compile` (recipe, no PixelLab), and a geode glint overlay (render only).
- **Sounds**: cut, warm, crack, free, finish: 5 cues × 2 takes ≈ **10–12 generations**.
- **Total ask**: about **15 generations** with procedural tiles, or **35** all-PixelLab.

## Scope

About **4–5 tickets**:
1. Grid engine and geode placement: state, commands, solver, schema 26, tests (determinism, solvability, refusals, rewards once, drones spend geodes).
2. Extraction panel UI: preview, accessibility, keyboard, browser evidence.
3. Content: resource, module and editions, prices, validation that every geode has the MINE fallback, the balance agent.
4. A one-card coach lesson (words via the narrative-writing skill), deep-scan line, codex entry.
5. Art and sound candidates, if the budget is approved.

Tier 3 (pockets) is one more ticket afterwards.

## Owner questions

1. Is crystal extraction the right first one, and does a turn-based, no-clock puzzle feel right, or do you want some time pressure?
2. Gate it with a new precision cutter head module, or with the existing Mk II laser?
3. May tier 3+ carry mild risk (a little hull damage, lost crystals), or must it be risk-free?
4. How are higher tiers earned: by region, by use (mastery), or by module edition?
5. Should intact crystals be only a sale item, or also an input for something (optics, a ship part)?
6. Tiles: procedural from the rock palettes (free), or a PixelLab batch (about 35 generations)?
