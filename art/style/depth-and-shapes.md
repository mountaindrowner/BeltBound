# Depth in flat pixels: 2D drawn as 3D (Magitech style sheet)

Owner, 2026-12-07: "You also have a really awesome perspective on creating 2D but 3D perspectives and shapes. I want to use that way more. Make sure you put that into your style sheets."

This sheet is the standing rule for any effect, part or sprite that should read as a solid object turning in space: conjured shapes, auras, ward ripples, spells, floating crystals, rings and orbiting parts. It sits beside `design-languages.md` (hull traditions) and the palette (`palette.json`). Reference code: `src/render/magic-shapes.ts` (`projectTetra`, `drawConjure`, `plotLine`), the concept pages in `docs/design/magitech/` (`motion.js`, `chantry/chantry.js`, `sandbox/sandbox.js`).

## 1. The core trick: real 3D, drawn as pixels

- **Model it in 3D, draw it in 2D.** Keep the shape as 3D points (a tetrahedron, cube, hexagonal prism, ring, crystal). Each frame, turn it about two axes, project it with a **slight perspective** (camera about 4 shape-units away: `f = 4 / (4 + z)`), round to whole pixels, and join the corners with whole-pixel lines (Bresenham). No anti-aliasing, no sub-pixel drawing, no blur.
- **Two axes at unrelated speeds.** Turn about x and y at rates that never line up (for example 0.0021 and 0.0034 rad/ms), so the shape keeps showing new faces instead of looping visibly.
- **Depth is told by tone, not size alone.**
  - Far edges (depth past a small threshold, `FAR_Z` 0.2) are drawn first, in the ramp's mid tone, and may be broken (every other pixel) to read as behind.
  - Near edges are drawn over them in the light tone.
  - The nearest corner can carry one prism glint pixel (ours only; see §5).
  - A single bright pixel at the centre reads as the shape's heart of light.
- **Breathing.** Solid shapes may breathe by up to half a pixel of size on a slow sine (about 150 ms period for small conjures; slower for big ones). They never wobble in position.
- **Light from the upper-left**, as for every sprite: the face or edge that points up-left is the lightest.

## 2. Things that wrap around a ship

- **Rings and orbits are split by depth.** Draw the far half of a ring or orbit *behind* the hull and the near half *in front*, so it visibly goes round the ship. A ring seen tilted is an ellipse; its tilt can rock slowly (a few degrees) for life.
- **Orbiting parts** (gems, shards, motes) move on a tilted ellipse. While on the far side they are a tone darker and one pixel smaller, and they pass behind the hull.
- **Floating parts bob** on their own slow periods and phases, never in step, by one pixel or two. A one-pixel gap between a floating part and the hull sells that it floats.
- **Auras are shells, not glows.** An aura is drawn as one or more thin shells (an ellipse, a hexagon lattice, a band of facets) round the hull, with the far side faint and broken and the near side solid. Never a soft gradient halo.

## 3. Surfaces that read as solid

- **Facets.** A crystal is a few flat facets, each one solid tone: light (facing up-left), mid, dark (facing down-right), with a one-pixel light edge on the ridge between the light and mid facets.
- **Round bodies.** A cylinder or tower gets vertical bands: light near the left third, mid in the middle, dark at the right edge, and a one-pixel rim highlight. Ellipse caps on top show which way it faces.
- **Stacked layers.** A thing seen from above that has height (a tower, a stack of plates) shows the next layer down one pixel lower and a tone darker on its lower-right side.

## 4. Things that move through space

- **Ripples travel.** A hit on a ward sends a ring outward across the shell from the point of impact. The front of the ripple is the light tone, one pixel wide; the trail behind it fades by tone steps (light, mid, dark) and is gone in a few hundred milliseconds. Where the ripple crosses the far side of the shell it is broken and darker, like any far edge.
- **Wakes and trails** are shapes, not smoke: small turning facets that drift back, shrink by whole pixels and step down the ramp as they age.
- **Projectiles with volume** (a spell orb, a seed of fire) are drawn as a small turning solid with a bright core and a shell, and they shed facets, not soft particles. The bigger and slower the shot, the more of its 3D turning shows.

## 5. Colour and meaning

- Colours only from the palette ramps: `magic-violet` (ours), `magic-prism` (the glint: cyan, pink, white), `magic-red` (Red Wake), `magic-green` (scavengers). Hard alpha in sprites; effects may use whole-tone alpha steps.
- **Ours is whole and glints; theirs is broken.** Enemy shapes leave one edge out and never glint. Civilian traffic is whole with no glint.
- **Shapes mean jobs** (owner, 2026-12-06): cube for flight, tetrahedron (triangle) for weapons, hexagonal prism (hexagon) for wards, circle split by a line for mining. A new ability picks the shape of its job.

## 6. Size, speed and comfort

- A turning solid needs **at least 3 px** of half-width to read; below that draw a single bright pixel instead.
- Keep effects on a ship to a few at a time; the hull must still read first.
- **Reduce motion:** shapes hold a fixed three-quarter pose (no turning, no breathing), orbits stop, ripples become a single short flash ring, wakes shed fewer facets.
- **Performance:** keep 3D points in preallocated arrays, pool effects, and allocate nothing per frame.

## 7. Measured magic (owner, 2026-12-07)

> "I would like it if we also start approaching the magical side in a very similar technical way … if they're floating turrets or floating crystal … familiars … almost like scientifically or sci-fi mechanically like charted or viewed or measured … It's like 10,000 years in the future and magic has become a very understood thing, and science and magic have combined, and so it's measurable, but it's still, there's limits that are unknowable and mystical."

Magic in BELTBORN is engineering that people have charted for ten thousand years. Draw it that way:
- **Instruments on the magic.** Where the player inspects or scans a magical thing (a familiar, a ward, a sigil, a humstone seam), show it as an instrument would: a thin scale ring with tick marks round it, a leader line to a small readout (a number and a unit), an orbit path drawn as a dotted ellipse with its period, a bracket with a measured size. HUD and scan colours for these marks are the UI's own (teal or white), so the readout is clearly *tech looking at magic*; the magic itself stays violet.
- **Charted, not mysterious, in everyday use.** A familiar's orbit is a clean ellipse with a fixed period; a ward has a measured strength; a sigil has a tuning value. Shapes repeat exactly, like machinery.
- **The unknowable edge.** At the limits the instruments fail in a readable way: a readout that runs off its scale, ticks that stop at a ring's far side, a number shown as `???` or flickering between values, a measured shape with one part the scan cannot resolve (drawn as broken, darker pixels). Use this sparingly, for the deep things (the Meridian Heart, old vaults, the Quor's oldest stones), never on the player's everyday gear.
- **Familiars** (floating crystals and turrets that attend a ship) follow §2: they orbit on a tilted ellipse, pass behind the hull on the far side, and bob on their own period. When selected or scanned they get the instrument marks above.

## 8. Checklist

1. Is it modelled in 3D and projected with a slight perspective?
2. Are far edges darker and drawn first, near edges lighter and on top?
3. Does anything that wraps the hull pass behind it on the far side?
4. Only palette tones, whole pixels, light from the upper-left?
5. Does its shape match its job, and its colour whose magic it is?
6. Does it hold still under Reduce motion, and allocate nothing per frame?
7. Where the player inspects it, is it measured like an instrument would (scale, leader line, readout), with mystery only at the true limits?
