# M7-ROSTER-03-BELL evidence: the Bell, redrawn

The owner rejected the 36x46 Bell on 2026-12-11 ("too minimal, too basic. There's not enough detailing, and they're
not symmetrical in some ways") and asked for the new ships to be styled after Paul Chadeisson. This is the full redraw.
Hand drawn as a recipe (no PixelLab, no external API, no reference image). All art is **candidate** until the owner
approves it in `docs/production/ART_REVIEW.md`.

**Best picture:** `bell-compare-5x.png`: old Bell | new Bell | Jackal | Tern at 5x, the same four at 1x underneath.

## What it is now

- **Size 48x48** (was 36x46). The Bell is size class S, and the catalogue test (`tests/integration/hangar.test.ts`,
  "size class matches the sprite length") caps an S hull's sprite at 48 px long. The brief suggested 44x56 to 48x62;
  the first pass was 48x60 and failed that test, so the ship was recomposed at 48x48 rather than changing its class or
  the test. It is as wide as it is long; still well under the Jackal's 62x68.
- **Mass:** a heavy dark-steel octagon, the tuned resonance frame, with a deep dark well in its middle. The faceted
  heart crystal hangs in the well on steel spokes, held top, bottom and sides by clamps.
- **Quor identity, as the one accent:** two crystal tines like a tuning fork (each clamped twice, the root clamp heavy
  and riveted, standing in a riveted steel socket; the tips bend in so the fork closes to one point for a warp); six
  separate ring crystals round the frame, each in a steel cradle (two up-swept, two flank, two down-swept); the heart;
  the glowing rear prism in a steel collar.
- **Engineered detail:** twin mining turrets (rings with lenses) between the tines on a barbette yoke; a crew pod below
  them with lit windows; a darker steel spine nose to prism with a violet light strip; a cut seam inside the frame's rim;
  vent grilles and cut lines on the flanks where the side crystals' cradles clamp on; a lit window strip on the aft
  band; two small engine housings either side of the prism (ribbed, a clamp ring, violet glow at the nozzle); a
  crossbeam from each housing to the keel; the ward stone in its clasp on the port flank with a hand-drawn twin to
  starboard.
- **Value range:** space-navy 0 in the well and seams up to steel 4 rivets and highlights and quor-violet 4 facet
  highlights. Palette ramps only (space-navy, steel, quor-violet; the Magitech ward's magic-violet and prism glint),
  hard alpha, no blur. Passes the style gates in `npm run validate:content`.

## How Paul Chadeisson's principles show up

Not verified against interviews or articles in this session (no web lookup was made); the coordinator's list of widely
noted principles was used. Principles only: no artwork of his was looked at, traced or copied.

1. **Big, bold primary masses:** the octagon frame is one heavy slab that carries the silhouette; the tines and prism
   hang off it.
2. **Calm against busy:** the top band and flank plates are left plain; detail is packed where structure meets: the fork
   root (clamps, sockets, turrets, pod), the well round the heart (clamps, spokes), the crystal cradles, the stern.
3. **Scale cues:** the pod's lit windows, the aft window strip, rivets, vent slats and a 1 px seam inside the rim make
   the ship read big.
4. **Brutalist, functional:** a chamfered slab with a cut-in rim seam, stepped bands (lit top band, mid flanks, darker
   aft band), riveted clamps that visibly hold every crystal, a barbette for the turrets, crossbeams to the keel.
5. **Restrained palette:** dark steel and navy, with Quor violet as the one accent colour (only the Magitech ward stone
   and its twin add the shared blue magic tone, as every hull's ward does).
6. **Value structure:** lit chamfered rim and top band, darker flanks, darkest aft band and well; deep darks next to
   steel 4 rim and rivet highlights.
7. **Exact symmetry:** see below.

## Symmetry

`node tools/art/symmetry-check.ts hull.quor.bell` (new, with `tests/unit/symmetry-check.test.ts`) compiles the recipe as
`art:compile` does (rows, outline, Magitech layer) and checks every pixel against its mirror:
`hull.quor.bell 48x48: PASS — 741 opaque mirrored pairs, 741 exact, 0 within 1 tone of one ramp, 0 failing`.
The old Bell fails the same check (48 failing pairs).

- **Lit from straight above, not the upper left (an exception to the house rule).** The one-step upper-left variant
  (broad faces on the starboard half a ramp step darker) also passes the check, but at 1x it reads as a darker
  starboard side, which is the kind of lopsidedness the owner complained about (`lighting-test-4x.png`: left above, right
  upper-left; 1x pair at the right). The owner can overrule this.
- **The ward stone.** The Magitech layer paints exactly one ward stone, lit from the upper left with a prism glint on its
  top-left vertex, so it can never be its own mirror. It sits on the port flank, and a twin stone (the exact mirror of
  its pixels, typed into the rows) sits on the starboard flank. Its clasp would have two pixels a ramp step too far from
  their mirrors, so those two cells are cut out of the hull as dark rivet sockets (the clasp stops at an opening, as
  the Magitech rules allow). The Bell keeps `glint: true`.
- **Outline:** the recipe now uses the plain navy outline instead of the ramp outline, whose colour pick prefers the
  right-hand neighbour and so is not mirror-safe.

## Passes

- `pass1-compare-5x.png`: the first redraw, 48x60, octagon frame and straight tines. Rejected: the size-class test, and
  the fork root read as a stack of bands.
- `pass2-compare-5x.png`: recomposed at 48x48, tines with bent-in tips and two clamps, the ward moved off the top band
  (two blue stones beside the pod read as eyes), lighter steel frame.
- `bell-compare-5x.png` (final): the frame plates a step darker so the violet sits on dark steel and the value range
  matches the Tern; rims and rivets kept bright.

## Kept

- Id `hull.quor.bell`; stats, slots, content and the Freeport sale unchanged (`content/hulls.json` changes only the
  mining slots' `at`, now on the new turrets). `collisionRadius` stays 14 (recipe and content) so combat is unchanged;
  the lead may want it raised for the wider drawing.
- `content/hull-turning.json` (written by `node tools/art/hull-turning.ts`) now gives the Bell `lengthPx` 48 (was 45),
  the new sprite's length. The turn ramp follows length (`turnRampSeconds` in `src/domain/flight.ts`): 0.148 s to
  0.155 s to reach full turn rate, about 5% slower to start a turn. Top turn rate, speed and all content stats are
  unchanged. Not balance-tested beyond that.
- Gun and tool layout: two mining tools between the tines (-2,-15 and 2,-15), the main gun on top on the heart (0,-1,
  placed by `tools/art/main-mounts.ts`). Arcs (`content/hull-arcs.json`): main gun 344 degrees (was 344), each cutter
  350 (was 349), all three raised. The engine housings carry no exhaust anchor: trying them as small nozzles cut the
  main gun's arc to 304 degrees, so only the prism burns.
- Ship-life move set, re-cut in `art/recipes/ship-life/bell.json` (same moves and timings, new rects, hinges, vents):
  tines spread and shiver on the beam, the ring steps round, everything closes before a warp, one shiver for a struck
  Quor bell. `tests/unit/ship-life-bell.test.ts` passes unchanged.
- The 1 s deep-scan own rule: `tests/unit/bell-own-rule.test.ts` passes; in the game the scan reads 29 ticks at one crop and is
  done by the next (tick 35), about 1 s at 30 Hz (`ingame-log.txt`).

## Files here

- `bell-1x.png`, `bell-5x.png`: the hull alone.
- `bell-compare-5x.png`, `pass1-compare-5x.png`, `pass2-compare-5x.png`, `lighting-test-4x.png`: see above.
- `bell-fork-strip-1x.png`, `bell-fork-strip-4x.png` (`node tools/qa/bell-fork-strip.ts <this dir>`): the tuning fork
  over time: the beam on (tines shiver, the ring steps round), a warp wished (the tips meet on the axis, the ring draws
  tight), a struck Quor bell (one shiver).
- `bell-strip-1x.png`, `bell-strip-4x.png`, `bell-moves.txt`, `bell-tour.gif`
  (`node tools/qa/ship-life-sheet.ts <this dir> <frames> bell`, `python3 -I tools/qa/ship-life-gif.py <frames> <this dir>`):
  every move, labelled. Rest pose equals the atlas sprite; palette only, hard alpha. Cracks: moments 74, tour at most
  30 px (were 39 and 10): a crystal stepping out of its cradle opens a gap by design, and in the warp pose the two
  diagonal crystals each side, drawing in, stretch toward their old place (the runtime's gap fill), so they look
  smeared for the jump. Read the strip.
- `ingame-*.png`, `ingame-log.txt` (`npm run build`, then `QA_PORT=4237 node tools/qa/m7-roster-bell-capture.ts <this dir>`):
  the production build in headless Chromium at 1280x720: mining (two beams from the turrets between the tines, the
  life probe in `mining` mode and the pose changing crop to crop), scanning (the deep scan is done about 1 s in), a lane jump,
  and a struck bell at Glass Shoal (the "Bell struck" toast; the trace shows the tines' shiver). No console errors.
  Browser emulation, not a device.

## Known, not fixed here

- **Glass Shoal wrecks** (`landmark.tuning-fork`, the Overtone) use this sprite through the wreck renderer: they now
  read as a grey hulk with violet shards, less as a violet ring than before (`ingame-bell.png`, bottom). They still
  read as a wreck of the same ship the player can fly. The flying Quor miner contact (Prism-Under-Rain) uses it as is.
- **Warp arrival pose** is still not shown in play for any ship (found in M7-ROSTER-02-BELL, unchanged).
- The Quor design language says "no visible engine machinery" and "never plating, clutter"; the owner's 2026-12-11
  direction (more detail, engineered parts, engine housings) overrides it for this ship. `art/style/design-languages.md`
  was not edited here.
