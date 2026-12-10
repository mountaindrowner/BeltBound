# M7-SHIP-LIFE-03 evidence: v2 finished on the second eight, four medium hulls

All art is candidate until the owner approves it. Design and reasons in full: `docs/design/ship-life/README.md` §4c.

## Files

- `<hull>-strip-1x.png`, `<hull>-strip-4x.png`: every move of the hull, labelled, in four rows (continuous, modes,
  reflexes, puffs) at the game's own size and at 4x. New moments in the continuous row: `target lock` and `boarding`
  (shown only on hulls with a part that answers them).
- `<hull>-tour.gif`: rest, cruise, combat (now with a target lock, then a boarding link), strafe, dodge and turn,
  mining, scan, dock, warp and Fold, rest.
- `<hull>-moves.txt`: each moment's part offsets, the rest-pose, palette and alpha checks, the Reduce motion checks
  and, new here, the 1x tear check (pieces that come away from the hull, holes opened inside it).
- `contact-sheet-1x.png`: all twelve hulls, every moment, at 1x.
- `ingame-*.png`, `ingame-log.txt`: the production build in headless Chromium (1280x720), bursts of 10 crops 60 ms
  apart: `lock-gnat` (plate pose held, dx -1 dy -1), `lock-tern` (gun heads dx +1 and -1), `board-jackal` (claw dy -2,
  jaws +1 and -1, the boarding link running), `cruise-shade` (mode `cruise`, only the nacelle at dx +1). No console
  errors.

Regenerate: `node tools/qa/ship-life-sheet.ts docs/testing/evidence/m7-ship-life-03 <frames-dir>
burro,gnat,pipit,jackal,lantern,mule,wasp,osprey,mole,sifter,shade,tern`, then `python3 -I tools/qa/ship-life-gif.py
<frames-dir> docs/testing/evidence/m7-ship-life-03`; in game: `npm run build`, then
`node tools/qa/m7-ship-life-03-capture.ts`.

## Each hull's signature move, and why

| Hull | Signature move | Why only this ship |
|---|---|---|
| Burro | Docking, the fork prongs lift a pixel and work slowly up and down | It forks its own cargo off and on at the pad; only it has forks |
| Gnat | On a target lock the scrap plate swings a pixel forward and out | Its only armour, raised before the run (the hackle) |
| Pipit | Spooling for warp, only the centre thruster mouth breathes | The courier's one big motor priming; the side mouths stay shut |
| Jackal | While boarding, the claw lunges 2 px and the jaws clamp | Only the Jackal carries a boarding claw |
| Lantern | The dish leads into a turn (it used to swing out) | A gimballed survey dish looks where the ship is going |
| Mule | Docking, the ten racks settle onto their clamps tier by tier, fore to aft | Only the Mule has racks in five tiers |
| Wasp | With heat, the stepped flats click open in two detents to 2 px | Helix radiators open by the clock; only it has stepped flats |
| Osprey | Scanning, side modules, wing bays and tips slide out in turn | The Tessel grid opens its seams to show the trace light |
| Mole | Mining, the twin cutters bite 2 px forward in turn | It chews rock face first; only it has twin cutters |
| Sifter | Mining, the crane clamp reaches out and hauls back every 1.6 s | The torch cuts, the crane carries ore to the hopper |
| Shade | At cruise only the original Vela nacelle folds in | The welded pylon cannot fold: one stolen side, one bodged |
| Tern | On a target lock the two gun heads step in toward each other | Converging fire on one point; only its guns ride their own heads |

Other moves added on the eight: vents on every hull (side jets and a retro port on parts, so slides, turns and
braking puff from the right places); Burro cargo settles when parked and thrusters tuck to dock and for warp; Pipit
nacelles settle in at cruise, spread in a fight, fold in with the fairings flat to dock; Mule thrusters tuck to dock
and for warp and the cutter draws back for warp; Wasp blades and outer blades move 2 px (1 px more, they were hard to
see at 1x), the outer blades lock 2 px out in a fight.

## Cues

- Target lock (`locked`): the selected target is a hostile; boarding (`boarding`): a boarding link is running. Both
  read from state the scene already has (`state.target`, `state.boarding`), read only; held under Reduce motion;
  either counts as busy (no idle breath or parking while locked or boarding).
- Drone launch: not wired. Drones are deployed at claim sites, not launched from the ship, so there is no ship-side
  moment to answer. The Osprey's pods still drop on a missile launch.

## 1x tear check (in the moves logs)

- The four medium hulls: nothing comes away in any moment. The check first found the Shade nacelle's fin and tail
  pixels and the Sifter port engine's flange left on the core; they now belong to their parts.
- Single-pixel notches where a part leans or slides (a pixel left transparent with at least three opaque neighbours):
  Shade 5 moments, Sifter 2, and on moves made before this ticket Burro 1, Gnat 3, Jackal 6, Lantern 1, Mule 1, Wasp 7,
  Osprey 17. Viewed at 1x and 8x: dark single pixels between parts, mostly in the damaged lean and the Jackal's 2 px
  arm leans. Not fixed here; listed for the owner's review.
- The Osprey comes away by one module when braking and in its parked breath: the Tessel seams opening, by design
  (M7-SHIP-LIFE-02).

## Not verified

- No phone, no human play; whether the moves read at 1x on a phone is the owner's call. Puffs are 1–4 px.
- In the running game only the four bursts above; every other move is verified offline (sheets, GIFs) and by unit
  test. The in-game hulls fly with no fit (no guns drawn), so the guns riding the Tern's heads were checked by the
  unit test, not on screen.
- Hostile ships do not get the lock or boarding cues (only the player's ship).
- `npm run qa:capture` not run (lead's instruction).
