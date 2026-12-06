# The Chantry: Magitech, second option (concept, not in the game)

The owner, 2026-12-06:
> Let's create more like your original magical version, and let's maximize the types of qualities of those. Let's do a 70-30, 70 magic, 30 technological. Don't feel like you have to abide by traditional symmetrical, or not, well, symmetry is fine, but traditional, what is it called, aerodynamics. Envision what a cyber priest would create with sigils and mana crystals and ancient wood integrated.

Status: **concept, waiting on the owner.** Published privately at https://claude.ai/artifact/2bthFXAEjz2N9gD3y8toBb. Nothing in `src/`, `content/`, saves or the atlas changed. All names are working names (the Chantry; Lantern, Taproot, Cloister, Vigil) and not reviewed player-facing text.

- `chantry.py`: draws the four ships from shapes (`python3 -I chantry.py <out dir>`). Each floating piece is its own layer (`<ship>-<layer>.png`, carved glow in `-glow.png`), so it can move. Writes `chantry.json`/`chantry-data.js` (layers, drift, and live effects) and `<ship>-still.png`/`-still-6x.png`.
- `chantry.js`: draws the ships live on the page: drifting parts, sigil rings with a far half behind the ship, swinging brass censers with purple fire and a bead wake, cloth ribbons, trailing roots, orbiting shards, the gun's conjured pyramid. One still frame under reduced motion.
- `chantry.html`: the page. `page-top.png` and `four-live.png` are screenshots.

Design language (lead proposal):
- **Wood, never steel:** red heartwood for working parts, silver old wood for lasting parts, bark on the miner; grain, knots and seams drawn.
- **Crystals carry it:** lift, steering and power; parts float beside the hull instead of being bolted on.
- **Sigils and circuits:** violet sigils carved into the wood; cyan circuit lines in the same grooves where tech meets magic; turning rings carry the job shapes.
- **Brass is the 30%:** censers on chains (thrust), clasps, bands, one gun. The wake is small rings and dots, like prayer beads.
- **Ships:** Lantern (pilgrim skiff, first ship), Taproot (miner, a living stump whose geode grows as an upgrade), Cloister (hauler, a flying chapel floor carried by four crystal pillars), Vigil (warship, lopsided, with a floating crystal blade and orbiting shards as point defence).

**Not verified:** the owner has not seen it. Script-drawn candidate art, not style-gated.
