# M6-HARDPOINTS-01: the owner's hardpoints on every hull

Status: **built, candidate.** Merged into `claude/optimistic-newton-c2ems9` (merge 46abaed of branch commit 9c49113). All art and placements are candidate until the owner approves them. The lead wrote this report from the build agent's hand-off.

## Input
- **Marks:** `docs/design/hardpoints/owner-marks-2026-12-05.json`, read from the Hardpoint Grid page's database. All 31 hulls were marked done: 109 built-in guns, 68 extra spots and 45 mining lasers.
- **The owner's rules:**
  - Lay hardpoints out symmetrically unless the ship isn't symmetrical.
  - Guns on top, in the centre or on solid parts shoot in any direction; edge guns are side guns.
  - "We should be able to upgrade it. With fists." The lead reads this as "fees": extra spots will be buyable (M6-HARDPOINTS-02).

## What changed
- **Planner:** `tools/art/hardpoint-plan.ts` (rules in `tools/art/lib/hardpoint-plan.ts`) reads the marks.
  - **Note shifts:** each hull's note shift is applied. "2 to 3" and "3 or 4" are read as 3 px.
  - **Symmetry:** the mirror axis comes from the alpha mask. Pairs within about 1.25 squares of mirroring are made exactly symmetric, and lone marks near the axis go on it.
  - **Asymmetric hulls:** five fail the 92% mirror test (Jackal, Sifter, Gnat, Chimera, Shade) and keep the owner's layout as placed.
  - **Solid hull:** points move only as far as needed to sit on solid hull.
  - **Mounts:**
    - A point on top (an 8×8 area at least 90% solid) is a **turret**.
    - A point on the outline in the front 40% and within 0.3 of the half-width is **fixed**.
    - Other outline points are **port** or **starboard**.
  - **Output:** the plan is tracked in `content/hardpoint-plan.json`, each move with a remark. `--apply` writes `content/hulls.json` and the recipe anchors `weapon-N`, `mining-N` and `extra-N`. `--check` and a unit test catch drift.
- **Turret arcs 300° → 360°** (`content/combat.json`), following the owner's "shoot in any direction". This replaces M6-COMBAT-05's blind stern.
- **Mining:** each mining slot has its own emitter, arcs and drawn head and beam, replacing the single per-hull cutter. The mining rate rule is unchanged.
- **Extra spots (planned, not purchasable):**
  - 68 spots, each `{id, mount, at, size}`. Size is the class's largest from `combat.json` `sizes`.
  - The loader validates them and casts their arcs.
  - `withOpenedSpots(hull, ids)` (`src/domain/arcs.ts`) turns opened spots into ordinary weapon slots.
  - Installing on `extra-N` is refused until M6-HARDPOINTS-02 adds the per-ship record and the yard fee.
- **Save schema 26 → 27:**
  - A module fitted to a slot its hull lost moves to storage, on the flown ship and on every hangar ship.
  - Fixture: `tests/fixtures/save-v26-jackal-three-guns-chimera-worldbreaker-hangar.json`. Migrating it moves 9 modules.
  - A v27 save with a fit on a missing slot is refused.
  - `assertInvariants` now catches the same thing.
- **Comet Maw hull 8,800 → 13,000** (`content/enemies.json`), to restore the old difficulty.
  - **Cause:** both Jackal guns now sit to starboard, so the railgun bears 94% of the time instead of 55% (501 hits instead of 642, 162 shots a minute instead of 134).
  - The 360° turret alone accounts for about 0.47 min.
  - **Result:** the intended fit (AC+RAIL with the ION in a bought spot) went 5.93 → 3.74 min and is back to 6.1. The 5–8 window is unchanged.
- **Tests:**
  - New: `tests/unit/hardpoint-plan.test.ts` (10) and `tests/integration/hardpoints-v27.test.ts` (7).
  - Boss-window tests fly the intended pilot: a Jackal with one bought spot holding its old third gun.
  - Other chapter tests keep the first two guns and store the third.
  - Only tests that genuinely need three guns fly the Shade.
  - No bound was loosened.
- **Tools:** `tools/balance/ttk.ts` shows each old three-gun Jackal fit three ways (Jackal now, Jackal with a bought spot, Shade). New `tools/qa/hardpoint-sheet.ts` and `tools/qa/hardpoint-capture.ts`.

## Per hull (guns | mounts | mining | extra spots)
| Hull | Guns | Mounts now | Mining | Extra |
|---|---|---|---|---|
| Kestrel | 1→1 | fixed | 1→1 | 2 |
| Needle | 2→2 | port, stbd | 0 | 4 |
| Jackal | 3→2 | 2 stbd | 0→2 | 2 |
| Pipit | 1→2 | port, stbd | 0→1 | 2 |
| Burro | 1→2 | 2 turret | 1→2 | 0 |
| Mole | 1→2 | 2 fixed | 2→2 | 2 |
| Lantern | 1→2 | port, stbd | 1→2 | 1 |
| Mule | 2→2 | 2 fixed | 1→1 (kept, unmarked) | 4 |
| Sifter | 1→1 | stbd | 1→2 | 2 |
| Dredger | 1→4 | 2 port, 2 stbd | 3→2 | 4 |
| Atlas | 2→2 | port, stbd | 1→2 | 2 |
| Osprey | 2→2 | port, stbd | 1→1 | 2 |
| Hammerhead | 2→2 | port, stbd | 4→4 | 4 |
| Hearth | 2→6 | 4 turret, port, stbd | 2→2 | 2 |
| Titan | 3→6 | 4 turret, port, stbd | 5→4 | 0 |
| Shade | 2→3 | 2 fixed, stbd | 0 | 2 |
| Wasp | 3→5 | fixed, port, stbd, 2 turret | 0 | 4 |
| Tern | 4→4 | 2 port, 2 stbd | 0 | 2 |
| Specter | 4→4 | 4 turret | 0 | 1 |
| Manta | 3→2 | port, stbd | 1→2 | 2 |
| Bastion | 5→5 | turret, 2 port, 2 stbd | 0 | 2 |
| Nomad | 4→4 | 2 turret, port, stbd | 2→2 | 0 |
| Chimera | 6→2 | 2 turret | 1→2 | 2 |
| Reliquary | 3→3 | turret, port, stbd | 2→1 | 2 |
| Leviathan | 8→8 | 6 turret, port, stbd | 0 | 4 |
| Forge Ark | 4→4 | 2 port, 2 stbd | 3→3 | 4 |
| Mothership | 5→4 | 4 turret | 0→2 | 4 |
| Dominion | 10→10 | 10 turret | 0 | 4 |
| Worldbreaker | 4→2 | port, stbd | 6→4 | 2 |
| Meridian One | 7→8 | 2 turret, 3 port, 3 stbd | 3→2 | 0 |
| Gnat | 1→3 | 2 stbd, port | 0 | 0 |

**Hostiles:** hostiles fly their own weapon lists, so hull gun counts don't change their firepower. Only their arcs and muzzle points move. Duel rows for the non-Jackal pilots are identical before and after.

## Fight times (`ttk-before.md`, `ttk-after.md`; after includes the Maw retune)
| Fight and fit | Before | After |
|---|---|---|
| Breaker, ch3 Jackal AC | 11.0 | 7.2 |
| Breaker, AC+PL+PL | 2.3 | 2.9 without a spot; 2.1 with spot PL |
| Crownbreaker, AC+PL+ION (ttk pilot) | 6.3 | 5.5 without a spot; 5.6 with spot ION |
| Crownbreaker, test pilot AC+PL | — | 8.46 without a spot (over its 3–8 window); 6.60 with spot ION |
| Maw, intended ch5 fit AC+RAIL + spot ION | 5.93 | 6.1 |
| Glassmother, ch6 AC+RAIL+ION | 6.5 | 3.9 without a spot; 5.4 with spot ION; 8.8 Shade |
| Glassmother pacify routes | 3.0–3.9 | 3.0–4.1 |

**Maw, Jackal without a spot (after the retune):**

| Fit | Minutes |
|---|---|
| AC+RAIL | 5.7 |
| AC+AC | 11.9 |
| PL+PL | 13.9 |
| ch4 AC+PL | 9.7 |
| ch4 RAIL+PL | 6.3 |

**Maw rows that moved:**

| Fit | Before | After |
|---|---|---|
| ch4 RAIL+PL + spot MSL | 3.1 | 4.2 |
| ch5 AC+AC + spot MSL | 4.3 | 5.0 |
| ch5 PL+PL + spot PL | 7.2 | 9.1 |
| ch4 AC+PL + spot ION, unarmoured | 8.9 | not beaten (34 overheats) |

## Mining and economy (`mining-economy.md`; 8 seeds × 90 min)
- **Rates, Mk II-filled:**
  - **Down:** Dredger 9000 → 6000, Titan 15000 → 12000, Worldbreaker 18000 → 12000, Reliquary 6000 → 3000, Meridian One 9000 → 6000 (milli-units per tick).
  - **Doubled:** Burro, Sifter, Lantern, Atlas, Manta and Chimera, 3000 → 6000.
  - **New mining:** Jackal and Mothership (0 → 6000), Pipit (0 → 3000).
- **Agents:**
  - **Miner:** mining income −3%, worth +0.2%.
  - **Contractor:** mining income −11%, worth −5%. Its heavy hull, the Dredger, drops to 2 cutters.
  - **Colonist and hunter:** unchanged.
  - **Purchases:** both miner and contractor reach their medium and heavy hulls 1.5–3.8 min sooner and buy the same ships in the same order.

## Evidence
- `contact-sheet-after.png`: all 31 hulls at 4× with the owner's taps.
- `before/contact-sheet-before.png`.
- `before-after-pairs.png`: Jackal, Chimera, Hearth, Dredger, Kestrel, Mothership, Bastion, Mule.
- `extras-filled.png`: six hulls with their extra spots filled with different weapon kits (presentation only).
- `capture/`: phone 844×390 at DPR 2 against the production build.
  - Hammerhead and Titan with four beams from four emitters.
  - The Jackal's two starboard guns.
  - The Bastion's turret firing astern.
  - No console errors.

## Lead's verification on the merged branch
- `npm run art:compile`: exit 0.
- `npm run check`: exit 0 (93 files, 1,232 tests).
- `npm run build`: exit 0.
- The lead looked at the contact sheet and the extras sheet.

## Proposed text corrections (not applied; owner approval needed)
| Item | Before | Proposed |
|---|---|---|
| Jackal | "Tough, three weapon mounts, room for cargo, no mining gear." | "Tough, two gun mounts to starboard, two cutting lasers at the port bow, room for cargo." |
| Wasp | "three gun mounts" | "five gun mounts" |
| Dredger | "three cutters on a forward rig" | "two cutters on a forward rig" |
| Titan | "Five excavation tools" | "Four excavation tools" |
| Lantern | "a light mining tool" | "two light mining tools" |
| Leviathan | "eight turrets" | "eight gun mounts" |
| Mara's voiced line (`content/dialogues/mara-prize.json`) | "three gun mounts" | "two gun mounts" (needs a re-render) |

## Open for the owner
- The Mule keeps an unmarked mining slot at (−10,−30), close to weapon-1.
- The 360° turret makes some fights shorter (Breaker with a lone AC: 11.0 → 7.2).
- Adjacent centre squares were read as two guns, spread to 8 px apart.
- Which Crownbreaker reference counts: the bare Jackal or the one-spot Jackal?
- The unarmoured ch4 AC+PL+ION fit no longer beats the Maw.

## Unverified
- Not played by a person in motion; headless stills only. `qa:capture` not run.
- The economy run never reaches the Titan or the Worldbreaker.
- Latent: the simulation would still fire a gun on a missing slot if fit validation were bypassed. Only the harness can do that, and `assertInvariants` now catches it.
