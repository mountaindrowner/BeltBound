# M7-SHIP-LIFE-04 evidence: ship life on the ten heavy hulls

All art is candidate. The parts, modes and signature moves are written up in `docs/design/ship-life/README.md` §4c;
the manifests are `art/recipes/ship-life/<hull>.json`.

## What is here

- `<hull>-strip-1x.png` and `<hull>-strip-4x.png`: every move of the vocabulary on four labelled rows (continuous
  responses, modes, reflexes, thruster puffs), at game size and at 4x.
- `<hull>-moves.txt`: each moment's pixel moves per part, and the checks: the rest frame is the atlas sprite exactly,
  palette colours and hard alpha only, Reduce motion reaches the same mode poses without passing them, reflexes stay
  within a pixel, puffs still fire, and the crack count (hull pixels that open with hull on both sides).
- `<hull>-tour.gif`: rest, cruise, combat, mining, scan, dock, warp and rest again, at 3x, with puffs.
- `contact-sheet-1x.png`: every moment of all ten at game size, one row per hull.
- `ingame-breaker.png`, `ingame-breaker-1x.png`, `ingame-breaker-3x.png` and the same for `ingame-shield-frigate`:
  the production build in headless Chromium (1280x720), the combat tester against the Breaker (it flies the Chimera)
  and the Helix arcshell frigate (it flies the Bastion), each attacking the player (their combat mode). A full still, a
  strip of 12 crops 80 ms apart and the first crop at 3x. `ingame-log.txt` has the foe's distance, hull and shield per
  crop and the console errors (none).

Regenerate with `npm run art:compile`, then
`node tools/qa/ship-life-sheet.ts docs/testing/evidence/m7-ship-life-04 <frames-dir> chimera,bastion,dredger,atlas,specter,hammerhead,hearth,nomad,reliquary,titan`,
`python3 -I tools/qa/ship-life-gif.py <frames-dir> docs/testing/evidence/m7-ship-life-04`, and, after `npm run build`,
`node tools/qa/m7-ship-life-04-capture.ts`.

## Each hull's signature move and why

| Hull | When | The move | Why |
|---|---|---|---|
| Chimera (the Breaker) | combat | The two harpoons run out on their booms and cock in turn: the short starboard one first, the long port one 400 ms later, the reel paying out cable in step; the ram runs out for the charge. | A monster hunter fights with its harpoons; a scrapyard ship built by different hands never moves as one. |
| Bastion (arcshell frigate) | combat | The shield wall locks: the three armour tiers a side step out bow to stern a fifth of a second apart (1, 2, 2 px) and the projector horns rise. | Helix battle stations by the clock; the player sees it close up before the shield takes a shot. |
| Dredger | mining | The three cutters pound like pistons, each a pixel in and a pixel more on a 0.4 s beat, rolling port, centre, starboard; the hoppers brace out. | Cutters on one rig share the load in turn so the rig never stalls. |
| Atlas | docked | The arms ratchet the stacks out to the station's cranes a notch at a time: fore two notches forward, then port, then starboard two notches out. | Atlas exists to hand containers over; a Klykk ratchet makes the handover visible. |
| Specter | cruise, park, scan, dock, warp | Running silent: the outer plates of both lower layers slide a pixel in over the step faces, stern layer first, hiding the recessed guns; in a fight they slide out. | A stealth ship keeps a small outline until it chooses to fight. |
| Hammerhead | mining | The whole head draws back a pixel and drives two pixels into the rock and back on a 0.7 s stroke, the braces telescoping under it. | A pile driver breaks stone a cutter skates on; it is in the name. |
| Hearth | mining | The coolant vessels swell a pixel each way and relax on the furnace's 1.6 s beat, a quarter beat apart; the scoops reach into the stream. | Glubbi ships swell and relax; the coolant works hardest while the furnace refines. |
| Nomad | scanning | The survey masts telescope out and lean apart like caliper jaws, then step a second pixel out and back in turn. | A surveyor ranges with two sensors a known distance apart. |
| Reliquary | scanning | The floating slabs part and breathe a second pixel apart, the inner slabs lean open, the shard drifts out, the aft monolith opens along its light seam. | Meridian hulls are pieces held by a field; listening, the field loosens. |
| Titan | mining | The drum runs two pixels out to the face and the hoppers kick a pixel aft in turn, fore, middle, stern, a fifth of a second apart, like a bucket line. | The Titan is a factory; you see the ore move through it. |

## Checks (from the moves logs)

- Rest pose identical to the atlas sprite on all ten; palette only, hard alpha.
- Reduce motion: no mode swings past its mark; reflexes at most 1 px; puffs kept.
- Cracks: none on the Bastion, Dredger, Atlas, Specter, Hearth, Nomad and Titan. Chimera: none in the labelled
  moments, 1 px in 12 tour frames (the long boom between poses). Hammerhead: 3 px in the vectoring moment only (a
  diagonal head move). Reliquary: up to 8 px in scan, which is the gap between its separate floating slabs widening
  (the move itself), not a tear in one piece.

## Not shown

- In the in-game bursts the player's guns did not fire (X was held but the foes' hull and shield did not drop), so
  hit reflexes are not in the in-game shots; they are in the strips. Each foe is seen at combat range in its combat
  pose, drawn rotated as it flies.
- Hostiles get only speed, turn, hit, damage, cruise and combat cues in game, so the Chimera reel's missile jerk, the
  Bastion arc's Arcshell refill and its middle tier's heat move only on a player's ship (listed in NEXT).
- Browser emulation is not a phone; no human has looked at these yet.
