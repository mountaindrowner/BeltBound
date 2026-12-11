# M7-ROSTER-02-BELL evidence: the Bell

The Quor precision miner, redrawn by hand, cut into moving parts, and flown in the production build. All art is
candidate. Regenerate (after `npm run art:compile`):

- `node tools/qa/ship-life-sheet.ts docs/testing/evidence/m7-roster-bell <frames-dir> bell` then
  `python3 -I tools/qa/ship-life-gif.py <frames-dir> docs/testing/evidence/m7-roster-bell`:
  `bell-strip-1x.png`, `bell-strip-4x.png` (every move of the vocabulary, labelled), `bell-moves.txt` (each moment's
  pixel moves and the checks), `bell-tour.gif` (rest, cruise, combat, mining, scan, dock, warp).
- `node tools/qa/bell-fork-strip.ts`: `bell-fork-strip-1x.png`, `bell-fork-strip-4x.png`, the signature move over
  time: the beam on (a frame every 100 ms: tines shiver, the ring steps round), a warp wished (every 40 ms: the tines
  close to a point, the ring draws tight) and a Quor bell struck nearby (every 35 ms: one shiver in answer).
- `npm run build` then `node tools/qa/m7-roster-bell-capture.ts`: `ingame-*.png` in the running game at 1280x720
  (mining, scanning, a lane jump, a struck bell at Glass Shoal; bursts 50 ms apart at screen size, the first crop at
  3x, full stills) and `ingame-log.txt` (the life probe per crop, the deep scan's ticks, bells struck, console errors).

Checks in `bell-moves.txt`: the rest pose is the atlas sprite exactly; every frame palette-only with hard alpha;
Reduce motion reaches each pose without passing it, reflexes within 1 px. Cracks are listed: a ring crystal stepping
out opens a 1 px gap to its steel spoke, which is the point of separate crystals (read the strip).

## What the in-game capture shows (`ingame-log.txt`)

- **Mining:** two beams from between the tines; the life probe is in `mining` mode and the pose changes crop to crop
  (the tines' lean and one ring crystal at a time). No console errors.
- **Scanning:** the deep scan in the save starts at 0 ticks and lands at tick 30 (1 s at 30 Hz): the Bell's own rule in
  the running game; the life probe is in `scan` mode until it lands.
- **A struck bell:** STRIKE on the Tuning Fork at Glass Shoal (the "Bell struck" toast); the per-frame trace shows the
  tines (pose channels 43 and 48) go out, back, out, back, out, back about 70 ms apart, then rest. The Tuning Fork
  wreck beside it is drawn with the new sprite and still reads as a Quor bell-ship.
- **Warp (found, not fixed):** after JUMP through the Cinder Lane the ship arrives in Cinder at rest; the trace never
  shows the `warp` pose. The arrival is meant to start tucked and unfold (`startLifeMode('warp')`, M7-SHIP-LIFE-V2),
  but no ship shows it in play: the likely cause is that on the scene's first frame after a sector change the camera
  has not reached the ship yet, so ship life treats the ship as off screen and resets it to rest
  (`ShipFx.stepLife` in `src/render/ship-fx-layer.ts`). It affects every living hull, predates this ticket, and is left
  for its own fix. The warp move itself is shown offline in `bell-fork-strip-*.png` and `bell-strip-*.png`.
