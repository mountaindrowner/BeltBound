# Bell balance (M7-ROSTER-02-BELL), `node tools/balance/bell.ts`

Same fit on each ship: autocannon, two mk2 mining lasers, a shield booster. Duels: the TTK harness's holding pilot (`tools/balance/ttk.ts`), time to kill and share of hull and Arcshell lost.

| Ship | Price | Power used/budget | Mining /s | Hold | Fill hold at full rate (s) | Deep scan (s) | Hull | Shield | Speed |
|---|---|---|---|---|---|---|---|---|---|
| Bell | 11500 | 54/70 | 6 | 45 | 8 | 1 | 85 | 170 | 140 |
| Lantern | 8000 | 54/60 | 6 | 55 | 9 | 2 | 125 | 145 | 142 |
| Mole | 6800 | 54/55 | 6 | 90 | 15 | 2 | 190 | 120 | 101 |
| Jackal | 14000 | 54/72 | 6 | 60 | 10 | 2 | 250 | 150 | 139 |

| Fit (AC + 2 mk2 + shield booster) | scavenger.gnat | red-wake.skirmisher | red-wake.runner | red-wake.missile-raider | helix.patrol-corvette | helix.shield-frigate |
|---|---|---|---|---|---|---|
| Bell | 4.0s -6% | 11.0s -20% | 12.0s -26% | 13.5s -23% | 26.5s -76% | lost 38 -100% |
| Lantern | 3.5s -4% | 10.5s -19% | 12.0s -25% | 13.5s -21% | 25.5s -67% | lost 42 -100% |
| Mole | 4.0s -5% | 11.0s -15% | 12.0s -22% | 13.5s -19% | 45.0s -37% | lost 50 -100% |
| Jackal | 3.5s -2% | 10.5s -13% | 12.0s -17% | 13.5s -14% | 25.5s -45% | 53.0s -76% |

Also run: `node tools/balance/ttk.ts --main-first` (its loadouts are the Kestrel, Needle, Jackal and Shade; unchanged by the Bell) and `node tools/balance/run.ts 20 90` (its agents climb the Union ladder at Dock Nine and never visit the Freeport, so no run flew the Bell; miner 20,282 Cr/h, contractor 28,519, colonist 34,483, hunter 2,086 in the first hour, medians of 20 seeds; the tracked 400-run sweep in docs/balance/ was left as it was).
