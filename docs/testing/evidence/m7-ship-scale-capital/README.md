# M7-SHIP-SCALE-CAPITAL evidence: the capitals redrawn bigger, the Leviathan detailed, the Worldbreaker's jaws

Owner, 2026-12-10: "Yes keep going. The largest ships also need a bit more detailing so they're not too blocky and plain."
All art here is **candidate**; nothing is approved. Lengths are drawn lengths: the opaque bounds with the 1 px outline,
nose up.

| Hull | Drawn before | Drawn now | Collision |
|---|---|---|---|
| Mothership (`hull.tessel.mothership`) | 109x153 | 161x227 | 52 → 58 (mining range) |
| Meridian One (`hull.meridian.meridian-one`) | 120x162 | 180x246 | 48 → 58 (mining range) |
| Forge Ark (`hull.union.forge-ark`) | 112x165 | 170x252 | 56 → 58 (mining range) |
| Worldbreaker (`hull.union.worldbreaker`) | 114x173 | 174x269 | 58 (mining range) |
| Dominion (`hull.helix.dominion`) | 116x178 | 186x280 | 72 → 113 |
| Leviathan (`hull.helix.leviathan`) | 128x210 (pilot) | 128x210, detailed by recolour | 78 (unchanged) |

"(mining range)": the four capitals with cutters keep a 58 circle, not one grown with the length, because mining starts
only within 70 of the ship's centre and collision keeps the centre a collision radius from the rock (DECISIONS
2026-12-10, M7-SHIP-SCALE-CAPITAL).

## Files

- `<hull>-old-vs-new-1x.png`, `<hull>-old-vs-new-4x.png`: the hull at `89c8b7c` (left) and now (right), for the five
  capitals; for the Leviathan the pilot's drawing against the detailed one.
- `lineup-1x.png`, `lineup-2x.png`: all 31 hulls at true scale.
- `worldbreaker-jaws-1x.png`, `worldbreaker-jaws-3x.png`: the Worldbreaker's jaws composed through the ship-life rig
  exactly as the flight scene does it (`src/render/cradle-rig.ts`, `setLifeRig`), the rock drawn under the hull from its
  own sprite at true size: EMPTY; OPEN for a meteoroid, a rock and a boulder (the read model's jaw width, half each side);
  HOLD each (the jaws a pixel into the rock, the pins 2 px in); BRAKE (the rock 2 px forward); TURN (a pixel of lag);
  HAND (at the dock the jaws open 2 px past the rock, the pins back, the rock pushed 6 px out); AWAY (drifting off).
- `sheet-log.txt`: the sizes and the jaw numbers for each moment (from `node tools/qa/m7-ship-scale-capital-sheet.ts`).
- `life/`: ship life on the six (`node tools/qa/ship-life-sheet.ts` and `tools/qa/ship-life-gif.py`): a strip of every
  move at 1x and 4x, `<hull>-moves.txt`, a `<hull>-tour.gif` (rest, cruise, combat, mining, scan, dock, warp) and
  `contact-sheet-1x.png`.
- `ingame/`: the production build in headless Chromium, 1280x720, combat tester
  (`node tools/qa/m7-ship-scale-capital-capture.ts`).

## Ship life results

Every hull: rest pose identical to the atlas sprite; no holes; no part comes away. Cracks 0 on the Leviathan, Mothership,
Meridian One, Forge Ark and Dominion, in the moments and in every tour frame. The Worldbreaker reports 36 px in its mining
pulse and dock moments: that is its grip line opening when the two mandibles part a pixel each, the move itself (the
pilot-era Worldbreaker reported 39 for the same move).

## In game

Production build, headless Chromium, 1280x720, combat tester with "Can't die" on (`ingame/ingame-log.txt`; no console
errors). Browser emulation, not a device.

- `ingame/ingame-crownbreaker*.png`: the starter Kestrel against the Red Wake's Crownbreaker, which flies the detailed
  Leviathan; the big-ship view widens the canvas from 659x278 to 801x338 with it locked.
- `ingame/ingame-dominion*.png`: the player in the Dominion (280 px), canvas 687x290 at the start, 981x414 under the
  big-ship view (the hull fills about 68% of the height, the 0.65 floor); its battle hulls are out for the fight.
- `ingame/ingame-worldbreaker*.png`: the player in the Worldbreaker in a fight, jaws shut and empty (nothing can grab a
  rock in the game until rock-capture ticket 3, so a held rock is shown only in `worldbreaker-jaws-*.png`).
