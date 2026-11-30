# M6-COMBAT-01b evidence: manual turning, turrets on top, stronger stage 1 damage

Built game (`npm run build`, `vite preview` on port 4309), driven by a scratch Playwright script with prepared saves (onboarding skipped, open space in Dock Nine, encounters off, a Red Wake skirmisher placed by the save). Not `npm run qa:capture` (owner rule). Taken on the branch before merging main at c00d6a7 (M6-WORLD-SCALE). Every picture here was looked at.

- `phone-*`: 844×390 CSS at deviceScaleFactor 2. `pc-*`: 1600×900 at deviceScaleFactor 1.
- `*-zoom`: a crop of the phone screenshot round the ship, enlarged 3× nearest neighbour (no smoothing), to read pixels.
- No stick input in any of these: the pilot's stick is released throughout.

| File | What it shows |
|---|---|
| `*-01-turret-swivel-1/2/3` | A Jackal (turret autocannon, pulse lasers on both flanks), firing on a circling skirmisher, about 1.3 s apart. The hull holds heading 0° in all three (read from the state); the turret ring and its gun draw over the hull, and the pale barrel swings from the target ahead (phone 23°) to the upper left (−28°, then −46°). |
| `*-02-damage-stage1-hull-50` | Your Jackal and a skirmisher both at 50% hull: navy burn centres and darker rings on the damaged side, steady grey smoke wisps from its leaks. Stage 2 below is stronger still. |
| `*-02-damage-stage2-hull-20` | Both at 20%: heavier burns and soot streaks, thick smoke, vented gas and embers. |
| `phone-02-damage-stage1-reduce-motion-player-zoom` | Stage 1 with Reduce motion: the marks and (halved) smoke, no light flicker. |
| `*-03-stick-released-out-of-arc-1/2` | A Kestrel (fixed nose autocannon), firing on a skirmisher off its starboard side: the heading stays at 0° (no auto-turn), the gun holds and the big button reads NO ARC. |
| `sheet-phone-04-damage-100-50-20-dead` | The ship effects review sheet (`?review=fx&mode=damage&ships=hull.ragline.jackal,ship.kestrel.base&hold=1200`): 100%, 50%, 20% and dead side by side. Compare with `../m6-ship-fx-01/sheet-phone-05-damage-100-50-20-dead-a.png` for the stage 1 before. |

Stage 1 scorch now marks 2.5× the pixels it did (Jackal 50 → 130, Needle 30 → 63, Kestrel 49 → 125), with burnt-through navy centres; stage 2 re-darkens every stage 1 mark and burns on top.
