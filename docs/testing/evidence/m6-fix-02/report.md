# M6-FIX-02 browser evidence: missiles from hardpoints, escorts obey arcs

Built game (`npm run build`, `vite preview` of `dist/`), headless Chromium through Playwright, 844×390 landscape phone viewport at 2x, `?e2e=1` (read-only state probe). Not `qa:capture` (that run needs owner approval). Two prepared saves written into both IndexedDB slots, made with the game's own commands and state builders (as the integration tests build them): a Jackal in the Shale Belt with missile racks on `weapon-1` (turret, hardpoint 2,-12) and `weapon-3` (starboard, hardpoint 16,-9) and an autocannon on `weapon-2`, firing on a selected hostile, with a Great Haul escort contract flying in formation. The page recorded, every frame, each missile the first time it existed and the escorts' headings (`browser-run.json`).

## 1. Missiles and Union pickets (`missiles-and-pickets-*.png`)

A Red Wake missile raider (the Sifter hull, turret gun at 14,-4) 200 east, 40 south; three Union pickets (fixed mount, 160°/s).

- Every missile was seen on its launch tick (age 0). The player's four missiles sat **exactly** (distance 0.00) on their racks' hardpoints turned with the hull: 18.36 units from the ship's centre for `weapon-3`, 12.17 for `weapon-1`. The raider's missile sat exactly on the Sifter's gun hardpoint, 14.56 from its centre. Before M6-FIX-02 all of them started at the launcher's centre.
- Frames 2-3: the pickets have turned from the formation heading (north) toward the raider; frame 3 shows a player missile leaving the Jackal's starboard side toward it.
- Escort headings (radians): 0.093 after one tick (160°/s ÷ 30 = 5.3°), 1.02 by tick 11; the raider's hull and shield then fell steadily as the pickets tracked its circling (`escortsEvery10` in `browser-run.json`; the player's own guns fire too, so the bar alone does not separate the two).

## 2. Klykk turret escorts with a skirmisher astern (`klykk-turrets-astern-*.png`)

A skirmisher 260 behind the ship, inside the two Klykk escorts' 60° blind arc astern (turret mount, 80°/s).

- The escorts turned outward to face it (frame 2: the Vows rotated away from north, one each way), then came back toward the formation heading as it circled into their arc.
- Player missiles again left exactly from the `weapon-3` and `weapon-1` hardpoints (distance 0.00).

No page errors or console errors in either run. PIP's standing "Tap SCAN" coach card is on screen (the prepared saves skip the tutorial, not that hint); it covers the raider in some frames.

## Not verified here

- The hand-off from the kit's barrel tip to the hardpoint (a few pixels over 9 ticks) is too small to judge in a screenshot; the unit and integration tests cover it, not an eye.
- That escorts hold fire outside their arcs is shown by the tests (`tests/integration/hardpoints-escort-arcs.test.ts`), not in these frames (player fire is mixed in).
- No phone, no real GPU; nobody but the author has looked at the frames. Escort shots are still not drawn (they never were), so escort fire shows only in the target's bar.
