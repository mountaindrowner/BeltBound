# M7-ROSTER-03-MURMUR: the Murmur redrawn (candidate)

Owner, 2026-12-11: "I don't like the designs that you have for the new ships. I feel like they're too minimal, too basic. There's not enough detailing, and they're not symmetrical in some ways. Like the black one, the bird one, it's like not symmetrical at all." Then: "I want them to seek styling after Paul Chadeisson."

The Murmur (`hull.morrow.murmur`) is redrawn by hand as a recipe (`art/recipes/hulls/murmur.json`; no PixelLab, no external API, no new palette colours). Candidate until the owner approves it.

## Best pictures

- `before-after-5x.png` (and `-1x`): the rejected Murmur (rendered from its recipe at 06e1acf), the new Murmur, the Jackal and the Tern, one scale, game backdrop.
- `horn-flick-strip-5x.png`: rest, scan with the horns turned in, a near miss to port, a near miss to starboard, parked. `horns-1x.png` / `horns-4x.png`: the full timeline (scan pulse, cruise, near miss each side, parking).
- `symmetry-5x.png`: the hull, its mirror image, and in red the pixels that differ (only the ward stone).
- `guns-6x.png` (`guns-clean-6x.png` without the fans): the fixed nose gun docked on the snout and the main turret on the keel deck, with their arcs.
- `ingame/`: the production build in headless Chromium (1280x720): scan, cruise, near miss, parked crops (1x and 3x) and the Freeport hangar row; `ingame-log.txt` has each crop's life pose.
- Drafts: `draft-1-compare-5x.png` (first redraw: too blocky, the wings a flat sea of seams), `draft-1-light-top-vs-side-8x.png` (left: lit from above; right: the left side a ramp step lighter), `draft-1b-slim-wing-5x.png` (crescent back, but the wing too busy, no calm plane), `draft-2-compare-5x.png` (calm lit plates, quieter keel), `draft-3-compare-5x.png` (violet in the gill slats; this is the final drawing).

## What changed

- **Size** 46x31 to 58x42 (pivot 29,22), still a small ship, well under the Jackal's 62x68. Collision radius, stats, price, the Freeport sale and the id are unchanged.
- **Silhouette**: a deeper crescent: the wingtips stand forward as two heavy listening horns that curve in toward the axis, the leading edge sweeps back into a cove beside the snout, the trailing edge is convex and stepped.
- **Detail added**: a bright leading strip along the crescent; calm lit armour plates; a seam, then stepped trailing shingles cut every four columns (the feathers) over a dark lip; a wingtip armour block with an inset channel and a hatch; a baffled vent and a riveted panel seam on each wing; a row of tiny ports; three baffled gills (intakes) at each wing root with lit lids and violet slats; horns with a lit outer bevel, two segment bands, a cupped inner face and three dim violet listening slits; a hinge row with two pins; a sensor dish (navy rim, deep bowl, a feed) between two steel eye-lights on a blunt snout; a ribbed gunmetal keel with inset channels and a calm deck for the main gun; a rear lip with a row of dim violet vents; two ribbed gunmetal engine housings under the lip with dim violet nozzles; the ward stone between them.
- **Value range**: from space-navy 0 in the slots and morrow-dusk 0 in the cuts up to dusk 4 edges, steel 3 glints on the horn tips and wingtips and steel 4 eyes.
- **Guns**: the same layout, a fixed nose gun and the main gun on the spine. The nose mark (`docs/design/hardpoints/new-hulls/murmur.json`) moved with the drawing to the new snout (0,-14), or the planner would have read it as a deck turret; the planner then seats the nose gun at 0,-18 on the long fore plate and main-mounts puts the main gun at 0,-1 on the keel deck.

## Symmetry

`node tools/art/symmetry-check.ts hull.morrow.murmur` (one shared tool with the Bell's ticket; the Bell's version was kept at the merge) checks the compiled pixels (shaded rows, outline and the Magitech layer): the opaque mask must be an exact mirror and each mirrored pair the same colour, or two tones of one ramp at most one step apart. Result: **PASS: 729 opaque mirrored pairs, 725 exact, 4 within one tone of one ramp, 0 failing**. With `--max-step 0` only the ward stone's 4 pixels differ: the compiler's Magitech layer lights every ward stone from the upper-left (its glint, its clasp). The clasp is now dark navy (`space-navy`, whose light and dark clasp tones are one step apart) so even the stone stays within a tone of its mirror. The rejected drawing fails the same check (24 failing pairs). Unit test: the Murmur cases in `tests/unit/symmetry-check.test.ts`.

**Lighting exception**: the drawing is lit from straight above, not from the upper-left. One ramp step lighter on the left wing's broad faces read lopsided at 1x and 8x (`draft-1-light-top-vs-side-8x.png`, right), so per the brief the light comes from above: north-facing edges bright, rear lips and recesses dark, identical on both sides.

## Horn moves (`art/recipes/ship-life/murmur.json`, re-cut for the new grid)

The owner was told the old 2 px flick might be too subtle on a phone. The horn is now a much bigger part (11x12 px against about 6x8 before), and:
- near miss: the horn on that side drops two pixels and its tip swings **three** pixels out (was two);
- scan: the horns rise **two** pixels (was one) and spread one, then turn **three** pixels in toward each other and back (was two);
- cruise, combat, jump, docked and parked unchanged (fold flat; lie down two pixels; the gill lids close fore to aft).
`tests/unit/ship-life.test.ts` now expects the two-pixel rise, the three-pixel turn-in and the three-pixel flick of the tip; nothing was loosened.

## Paul Chadeisson's principles, and where they show

Partly checked against public sources (his ArtStation feature and interviews describe monumental, large-scale hard-surface sci-fi work); the principles below are the ones the lead gave. Nothing of his was copied or traced.
1. **Big, bold masses**: three read first: the crescent wing, the two heavy horn blades, the keel; detail comes after.
2. **Calm against busy**: the lit wing plates are left almost empty; detail clusters where parts meet: the gills at the wing root, the horn cups and hinges, the dish and eyes at the snout, the engines under the lip.
3. **Scale cues**: the tiny ports, rivets, gill slats, rear-lip vents and keel ribs make a 58 px ship read as a large engineered hull.
4. **Brutalist, functional**: deep cut lines (dusk 0), inset channels along the keel, stepped trailing shingles, repeated modules in rhythm (shingles every four columns, keel ribs every three rows, three gills a side); every greeble is a vent, intake, hinge, port or housing.
5. **Restrained palette, one accent**: morrow-dusk with gunmetal structure and navy for the dish; violet is the one accent, used only in the horn slits, the gill slats, the rear vents, the nozzles and the ward stone.
6. **Value structure**: light tops (the leading strip, lit plates, horn bevels), dark undersides and recesses (the lip, the shingles, the cups, the slots), deep darks next to sharp highlight edges.
7. **Exact symmetry**: shape and detail are exact mirrors (above).

## Morrow identity kept

A dark, quiet crescent; two forward listening horns; two small steel eye-lights; no lights beyond dim violet; the upper surface calm; baffled intakes; hidden engines with a dim violet glow. Departures from `art/style/design-languages.md`, by the owner's 2026-12-11 direction: more light pixels than "the fewest possible" (lit edges and a few steel glints) and the gunmetal keel and housings read as machinery, though no antennae.

## Regenerated

In order: `npm run art:compile`, `node tools/art/hardpoint-plan.ts --apply`, `node tools/art/main-mounts.ts --apply`, `npm run art:compile -- --update-hashes`, `node tools/art/hull-arcs.ts`, `node tools/art/hull-turning.ts`, both `--check` runs (agree), `npm run art:review` (`art/review/portrait-candidates.png` restored: it changed without reason). `content/hull-turning.json` now gives the Murmur a 42 px length (was 30), from the art; `content/hull-arcs.json` follows the new outline.

## Checks

- After merging the Bell (`claude/optimistic-newton-c2ems9`, d12b1cd): `npm run check` passed in full (158 files, 2043 tests) and `npm run build` passed.
- `npm run check` (pre-merge): validate:repo, typecheck, lint, validate:content and art:compile passed; the test step had 2 timeouts (5 s) in `tests/unit/ship-life.test.ts` while two other agents loaded the machine. `npx vitest run --no-file-parallelism`: 158 files, 2042 tests passed.
- `npm run build`: passed.
- `node tools/art/symmetry-check.ts hull.morrow.murmur`: PASS, 0 failing.
- `tools/qa/m7-roster-03-murmur-sheet.ts` writes the pictures here; `QA_PORT=4237 node tools/qa/m7-roster-02-capture.ts docs/testing/evidence/m7-roster-03/murmur/ingame` the in-game crops (after `npm run build`): no console errors; the hangar row, description and price 10,500 shown at the Freeport.
- In flight the game's star light (M6-ART-LIGHT-01) moves rim pixels a ramp step toward the sector's star; that is the runtime light, not the drawing.

## Not verified

- On a real phone (browser emulation only): whether the darker hull and the three-pixel flick read in daylight.
- The owner has not seen it; all of it is candidate.
- The in-game crops show the hull unfitted (no guns), as the M7-ROSTER-02 capture did; the guns are shown in `guns-6x.png` from the game's own seat data.
