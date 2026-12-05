# Mining rates and the economy harness, before and after M6-HARDPOINTS-01

The owner's marked emitters are now the mining slots: one emitter per slot, and a beam for each fitted module.

- **Rate:** every mining slot is filled with the Cutting laser Mk II (`evaluateFit`, milli-units per tick).
- **Agents:** `play()` from `tools/balance/agents.ts`, the harness that `npm run balance` runs. Each figure is the median of seeds 1-8, at 90 game minutes per seed.
- **Builds compared:** "before" is the base build dc08e61; "after" is branch `m6-hardpoints-01`.
- **Left out:** hulls that have no mining slot in either build.
- **Script:** a one-off in the session scratchpad, not tracked. To reproduce, call `play(content, agent, seed, 90)` for seeds 1-8.

| Hull | Price | Mining slots before | after | Mk II rate before (milli/tick) | after | change |
|---|---:|---:|---:|---:|---:|---|
| hull.meridian.meridian-one | 0 | 3 | 2 | 9000 | 6000 | -1 |
| hull.union.kestrel | 2000 | 1 | 1 | 3000 | 3000 |  |
| hull.vela.pipit | 3200 | 0 | 1 | 0 | 3000 | +1 |
| hull.union.burro | 4200 | 1 | 2 | 3000 | 6000 | +1 |
| hull.union.mole | 6800 | 2 | 2 | 6000 | 6000 |  |
| hull.ragline.sifter | 7200 | 1 | 2 | 3000 | 6000 | +1 |
| hull.vela.lantern | 8000 | 1 | 2 | 3000 | 6000 | +1 |
| hull.ragline.jackal | 14000 | 0 | 2 | 0 | 6000 | +2 |
| hull.union.mule | 18000 | 1 | 1 | 3000 | 3000 | (kept, unmarked) |
| hull.union.dredger | 22000 | 3 | 2 | 9000 | 6000 | -1 |
| hull.klykk.atlas | 38000 | 1 | 2 | 3000 | 6000 | +1 |
| hull.tessel.osprey | 42000 | 1 | 1 | 3000 | 3000 |  |
| hull.union.hammerhead | 56000 | 4 | 4 | 12000 | 12000 |  |
| hull.glubbi.hearth | 65000 | 2 | 2 | 6000 | 6000 |  |
| hull.pelagi.manta | 68000 | 1 | 2 | 3000 | 6000 | +1 |
| hull.vela.nomad | 78000 | 2 | 2 | 6000 | 6000 |  |
| hull.ragline.chimera | 100000 | 1 | 2 | 3000 | 6000 | +1 |
| hull.meridian.reliquary | 110000 | 2 | 1 | 6000 | 3000 | -1 |
| hull.union.titan | 125000 | 5 | 4 | 15000 | 12000 | -1 |
| hull.union.forge-ark | 245000 | 3 | 3 | 9000 | 9000 |  |
| hull.tessel.mothership | 280000 | 0 | 2 | 0 | 6000 | +2 |
| hull.union.worldbreaker | 325000 | 6 | 4 | 18000 | 12000 | -2 |

| Agent (median of 8 seeds, 90 min) | worth before | after | mining income before | after | medium hull (min) before | after | heavy hull (min) before | after |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| miner | 63398 | 63534 | 90688 | 87593 | 15.2 | 13.7 | 38.4 | 34.6 |
| contractor | 58609 | 55519 | 89631 | 79679 | 15.5 | 13.6 | 41.6 | 39.1 |
| colonist | 54474 | 54474 | 43165 | 43165 | never | never | never | never |
| hunter | 888 | 888 | 606 | 606 | never | never | never | never |

Purchases with seed 1:

| Agent | Before | After |
|---|---|---|
| miner | cargo rack @0, Mk II @1, Burro @6, Mole @17, Dredger @43 | cargo rack @0, Mk II @1, Burro @8, Mole @16, Dredger @44 |
| contractor | cargo rack @0, Mk II @1, Burro @4, Mole @15, Dredger @50 | cargo rack @0, Mk II @1, Burro @6, Mole @14, Dredger @46 |
| colonist | cargo rack @0 | cargo rack @0 |
| hunter | Pulse laser Mk I @0 | Pulse laser Mk I @0 |

## Reading

**What changed for the agents.** They buy the same ships in the same order. Their heavy hull is the Dredger, which drops from 3 cutters to 2. Over 90 minutes, mining income falls 3% for the miner and 11% for the contractor.

**Hull milestones.** The medium and heavy milestones come 1.5-4 minutes earlier than before. The harness's milestone rule decides when each one counts; this table does not show which ship reached it.

**Worth after 90 minutes.** The miner is up 0.2%, the contractor down 5%. The colonist and the hunter are unchanged: neither one flies a changed hull.

**Limits.** This is a short run of a scripted harness, not a balance pass. No agent reaches the Titan (5 cutters to 4) or the Worldbreaker (6 to 4) within 90 minutes.
