# M7-SHIP-LIFE-05 evidence: ship life on the six capital hulls

All art is candidate. The parts, modes and signature moves are written up in `docs/design/ship-life/README.md` §4e
(written to carry over to the bigger redraw the owner wants later); the manifests are
`art/recipes/ship-life/<hull>.json`.

## What is here

- `<hull>-strip-1x.png` and `<hull>-strip-4x.png`: every move of the vocabulary on four labelled rows (continuous
  responses, modes, reflexes, thruster puffs), at game size and at 4x.
- `<hull>-moves.txt`: each moment's pixel moves per part, and the checks: the rest frame is the atlas sprite exactly,
  palette colours and hard alpha only, Reduce motion reaches the same mode poses without passing them, reflexes stay
  within a pixel, puffs still fire, the crack count and the 1x tear check (pieces that come away, holes).
- `<hull>-tour.gif`: rest, cruise, combat, mining, scan, dock, warp and rest again, at 3x, with puffs.
- `contact-sheet-1x.png`: every moment of all six at game size, one row per hull.
- `ingame-crownbreaker.png`, `ingame-crownbreaker-1x.png`, `ingame-crownbreaker-3x.png`: the production build in
  headless Chromium (1280x720), the combat tester against the Red Wake's Crownbreaker (it flies the Leviathan, the only
  hostile capital), attacking the player (its combat mode: ram out, flats folded back). A full still, a strip of 12
  crops 80 ms apart and the first crop at 3x. `ingame-log.txt` has the foe's distance, hull and shield per crop and the
  console errors (none).

Regenerate with `npm run art:compile`, then
`node tools/qa/ship-life-sheet.ts docs/testing/evidence/m7-ship-life-05 <frames-dir> leviathan,forge-ark,mothership,worldbreaker,dominion,meridian-one`,
`python3 -I tools/qa/ship-life-gif.py <frames-dir> docs/testing/evidence/m7-ship-life-05`, and, after `npm run build`,
`node tools/qa/m7-ship-life-05-capture.ts` (preview port 4197, `QA_PORT` to change it).

## Each hull's signature move and why

| Hull | When | The move | Why |
|---|---|---|---|
| Leviathan (the Crownbreaker) | combat | The ram runs 2 px out of the spine on its neck; the inner armour flats fold 1 px back 0.2 s later and the outer flats 2 px back 0.4 s later: the gun platform closes into a dart behind the ram. | The Crownbreaker rams what will not move; a ram ship leads with the ram and tucks its gun decks behind it, so the charge is readable before it comes. |
| Forge Ark | mining | The drill mast drives 2 px into the rock; the two tool arms swing 1 px in over the forge mouth and rake 1 px back into it on a 1.6 s stroke, port then starboard, half a stroke apart. | A foundry's job is to take rock in; two arms in turn keep the mouth fed. |
| Mothership | combat | The outer launch doors slide 1 px back along the decks and home again, bay by bay fore to aft 0.2 s apart, on a 1.8 s cycle, starboard 0.15 s behind port, over and over. | A carrier's strength is its deck crews putting out wave after wave. No fighters are simulated; the motion is the crews. |
| Worldbreaker | mining, every flight, docking | Mandibles stand 1 px open then bite and clamp 1 px in on a 2.4 s cycle (mining); the carried meteoroid settles 1 px forward on a brake, 1 px back on a burn and 1 px out of a turn, 0.4 s late; docked, the mandibles open 1 px and the rock is eased 1 px forward to the station; through a jump the mandibles clamp. | Owner direction: it captures valuable meteoroids and delivers them. You see the rock gripped, feel its weight, and see it handed over. |
| Dominion | combat | The twin battle hulls run out from the citadel on their telescoping braces, a pixel at a time, to 2 px off, port first and starboard 0.2 s later. | A dreadnought's broadsides need clear water; the paying-out braces show machinery, not drift. |
| Meridian One | the Arcshell refilling (ward cue) | The ring of ten slabs turns clockwise slab by slab, 2 px each, from the upper starboard slab round, while the four inner arcs turn 1 px the other way; it turns back as the shell fills. | Meridian hulls are pieces held by a field and the Arcshell is that field; refilling it, you see it wound like a spring. |

## Cracks, holes and what they are

- Leviathan, Forge Ark, Dominion, Meridian One: crack count 0 in every moment and every tour frame; no holes.
- Mothership: crack count 0. One hole flagged by the tear check on the aft door at the outer edge (sprite x 2, y 112,
  and its mirror) while a door is slid back: a 1 px notch in the zigzag outer edge, open to space, not a tear inside
  the hull. Left as it is.
- Worldbreaker: up to 39 px in the docked moment, 14 px on a burn (rock settled back), 7 px with the mandibles open.
  Every one is the rock moving in its cradle or a mandible opening away from the rock: the seam under the cradle crown,
  over the chute and beside a mandible is the move itself (the rock and the mandibles are separate bodies), not a tear.
  The mandibles meet the crown through stretching hinge plates, which never open.

Fixes made on the way (first cuts): the Leviathan's flats were cut as boxes that cut across the stepped hull edge and
opened slits when they folded back (now whole columns whose top is the open edge); its nozzle flare notched the six
shared mouths (dropped, boost kick kept); the Mothership's whole decks ran out and their late doors opened a seam
(now only the doors slide, and only inward); the Worldbreaker's mandibles trailed on a turn and pulled off the crown
(no turn move now); the Dominion hull left its shoulder pixel behind (cut in); the Meridian One's spire notched its
jagged base when it reached out (it stretches now).

## Not verified

- Nobody has played these hulls; not on a device. The in-game still is one fight in headless Chromium.
- The Worldbreaker's capture and release in open space have no cue yet (no capture-and-deliver feature); today mining
  and docking carry those moves. The Crownbreaker's fins open on heat, which hostiles do not get on this branch.
