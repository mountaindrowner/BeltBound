# M7-ROSTER-02 evidence: the Murmur, a flown Morrow scout

All art is candidate until the owner approves it. Paper: `docs/design/roster-early-mid-2026-12.md` §2; ship life:
`docs/design/ship-life/README.md` §4f.

## Files

- `murmur-review-1x.png`, `murmur-review-4x.png`: the bare Murmur beside the Gnat, Kestrel, Pipit and Needle (the
  small ships), the Lantern and the Jackal, on the game's dark sky, at 1x and 4x.
- `murmur-horns-1x.png`, `murmur-horns-4x.png`: the signature move as a labelled timeline: rest; a scan at 0.3 to
  2.0 s and after it; into cruise and at cruise; a near miss to port and to starboard at 0.1, 0.45 and 1 s; parking
  and parked.
- `murmur-strip-1x.png`, `murmur-strip-4x.png`, `murmur-tour.gif`, `murmur-moves.txt`: every move, labelled
  (continuous, modes, reflexes, puffs), the tour, and each moment's part offsets with the rest-pose, Reduce motion and
  crack checks (rest pose equals the atlas sprite; 0 cracks; reflexes at most 1 px under Reduce motion).
- `ingame-*.png`, `ingame-log.txt`: the production build in headless Chromium (1280x720), crops of the ship with the
  life probe for each: `scan` (the SCAN button pressed: horns dx -1/+1, dy -1, leaning in to -2/+2 and back while the
  pulse runs, then back to rest), `cruise` (mode cruise, horns dy +2 and tips out), `near-miss` (a Red Wake skirmisher
  attacking: each miss from starboard flicks the starboard horn dy +2 lean -2, each from port the port horn; the log
  gives the raider's offset for every crop), `parked` (mode park, lids closed, horns down), and `hangar` (docked at the
  Freeport, the Hangar tab on the Murmur's row: name, maker, price and description fit the real box). No console errors.
- `murmur-ttk.md`: the Murmur, Lantern and Jackal on the same four fits in the real TTK duel against the six ordinary
  hostiles (the Murmur also strafing).
- `balance-report-10-seeds.md`: `node tools/balance/run.ts 10 90` with the Murmur in content (the header names the
  base commit 95184f8 because the change was not yet committed). No agent buys the Murmur (they trade at Dock Nine).

Regenerate (after `npm run art:compile`):

```
node tools/qa/m7-roster-02-sheet.ts
node tools/qa/ship-life-sheet.ts docs/testing/evidence/m7-roster-02 <frames-dir> murmur
python3 -I tools/qa/ship-life-gif.py <frames-dir> docs/testing/evidence/m7-roster-02
npm run build && node tools/qa/m7-roster-02-capture.ts
node tools/qa/m7-roster-02-ttk.ts > docs/testing/evidence/m7-roster-02/murmur-ttk.md
```

The in-game near miss depends on rolled shots, so which crops show a flick changes from run to run.
