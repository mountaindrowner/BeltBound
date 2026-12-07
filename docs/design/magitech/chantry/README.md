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

## Owner feedback (2026-12-06)
> I like the tree thing, but I would like for it to be more metal too. Like it's like a tree that's been co-opted, and then maybe like an old wizard's tower that's been converted into a ship.

Done (`relics-sheet.png`: Taproot before, Taproot after, Oldspire):
- **Taproot, taken over:** riveted iron bands round the trunk, a plate bolted over a wound in the bark, a pilot's cab sunk into the crown, iron collars on the prongs, a ship's engine bolted into the roots with roots growing back over it, a brass pipe from the geode to the engine. About 60% magic, 40% iron. The first version is kept as `taproot-v1-still*.png`.
- **Oldspire (new, working name):** a round stone wizard's tower lying along its flight, slate cone as the prow, the old orb in the dormer, sigil bands and glowing arrow slits. The refit: iron ribs, a bolted bridge, a gun on scaffolding, a steam pipe, and two engines under the torn-off hill still clamped to its base, roots and all. Loose bricks float beside it. About 50/50.
- **Lead proposal:** taken-over relics as the Chantry's bigger, later ships (question 5 on the page).

## Owner decision (2026-12-06)
> Those are special, maybe reserved for special characters or purchases

The Chantry ships and the taken-over relics are special: tied to special characters or sold as special purchases, not ordinary shipyard stock.

## Owner answers (2026-12-06)
- The 70% magic, 30% tech mix is right.
- These special ships visibly grow when upgraded.
- Names kept: Lantern, Taproot, Cloister, Vigil, Oldspire.

## Owner answers (2026-12-07)
- The Chantry is the first new magical people to enter the game (its own ticket, after the words change); the Druse second.
- The Chantry's first ship **Lantern is renamed Taper** (a thin church candle), because the game already has a human Lantern hull. The concept files keep the old file names until the Chantry enters the game.
