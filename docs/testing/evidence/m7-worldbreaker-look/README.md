# M7-WORLDBREAKER-LOOK evidence: the old Worldbreaker design back, at the new size, with a stasis field

Owner, 2026-12-10: "The World Breaker actually had better grips with the other one, like the large mandibles that were
really just like status fields holders. Like those were great. The design for that was great too. The new change looks
too, I don't know, edgy maybe."

Branch `m7-worldbreaker-look`. `hull.union.worldbreaker` is redrawn as a faithful scale-up of the 89c8b7c design (drawn
173 px) to drawn length 269, nose up, on a 176x276 canvas (Union grid). It is a redraw, not a stretch: the same
silhouette, the calm Union style and a modest amount of detail. The arms are two open, slim, segmented arcs with
emitter nodes on their inner faces, and no rock is baked in. While a rock is held, a render-only stasis field runs from
the emitters to the rock. All of it is candidate art.

Made offline from the compiled atlas, after `npm run art:compile`:

```
node tools/qa/m7-worldbreaker-look-sheet.ts docs/testing/evidence/m7-worldbreaker-look <frames-dir>
node tools/qa/ship-life-sheet.ts docs/testing/evidence/m7-worldbreaker-look/life <frames-dir> worldbreaker
python3 -I tools/qa/ship-life-gif.py <frames-dir> docs/testing/evidence/m7-worldbreaker-look
```

| File | What it shows |
| --- | --- |
| `worldbreaker-old-resize-now-1x.png`, `-4x.png` | Left to right: the old design (89c8b7c, 173 px), the first resize (59982c0, 269 px, the one the owner found too edgy) and the hull now (269 px), each cropped to its drawn pixels |
| `worldbreaker-jaws-1x.png`, `-3x.png` | The cradle through the real rig (`stepCradleRig`, `cradleRigMoves`, the ship-life rig channel, the held rock as its own sprite under the hull, the field over it): EMPTY; OPEN for a meteoroid, rock and boulder (each arm 3, 5 or 7 px out); HOLD S, M and L (arms 12, 12 and 10 px in, pins 2 px in, full field); BRAKE (rock settles 2 px forward); TURN (rock lags 1 px); HAND (dock hand-over: arms 2 px out, pins back, field fading, rock pushed out); AWAY (rock drifting off) |
| `stasis-field-1x.png`, `-3x.png`, `stasis-field-tour.gif` | The field round a held boulder over 8 steps of 120 ms, then STILL (Reduce motion: one fixed frame) |
| `life/worldbreaker-strip-1x.png`, `-4x.png`, `life/worldbreaker-moves.txt` | Every ship-life moment on the new pixels, with the checks |
| `worldbreaker-tour.gif` | The ship-life tour (rest, cruise, combat, mining, scan, dock, warp) |
| `sheet-log.txt` | The rig's numbers for each jaws moment |

## What the checks say

- `life/worldbreaker-moves.txt`: the rest pose is identical to the atlas sprite. Cracks: 0 in every moment and 0 in the
  tour. No holes, and no part comes away. The open ring between the arms is the cradle and is open at rest.
- Gun spots: every slot id, count and kind is the same as at HEAD (4 mining, weapon-1/2 port and starboard, main-1/2,
  2 extra turrets). Positions moved with the new pixels. Only the Worldbreaker's entries changed in
  `content/hardpoint-plan.json`, `hull-arcs.json`, `hulls.json` and `main-mounts.json`; `hull-turning.json` is unchanged.
- Collision stays 58 and grip reach stays 30 (content unchanged). The held rock now sits at 81 px ahead of the pivot
  (was 100): the middle of the ring, between the lock pins.
- `tests/unit/cradle-rig.test.ts` (13 tests) checks the rig numbers against the hull's real pixels. At rest, the pin face
  is 48 px from the rock's centre, and the ring is open across the grip row and at the top. When holding, the arms never
  touch the rock (at least 4 px of field between pin and rim). At their closest, the arm tips still do not meet. The
  field draws nothing inside the rock, uses only its five tones, runs in time and holds one frame under Reduce motion.

## Not shown here

- A held rock in the running game: nothing can grab a rock yet (rock capture ticket 3). `npm run qa:capture` was not run
  (per brief). Not seen on a device.
