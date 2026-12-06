# Magitech (concept, not in the game)

The owner, 2026-12-06:
> Okay, call this project Magitech. Let's reimagine the same ships with the same tech, but the spin of magic, making certain things happen like flight and weaponry. Other tech still exists, but magic and tech exist together. Let's conceptualize the first three vehicles, ships. And enemy ships. And mining. I want it to be a blend of the two, and the art and the mechanisms.

Status: **concept sketch, waiting on the owner.** Nothing in `src/`, `content/`, saves or the game atlas changed. BELTBORN's canon has no magic, so whether Magitech is a separate game, a new direction or a region inside BELTBORN is open question 1 on the page.

- `magitech.html`: the concept page, published privately for the owner at https://claude.ai/artifact/TtntBphyjN2NJ8yb5KJtzY.
- `magitech.py`: draws the sketches by adding a magic layer to today's candidate sprites. Run `python3 -I magitech.py <repo root> <out dir>`. It writes `*-pair.png` (before and after at 6x), `weapons-8x.png` and `mining-6x.png`.
- **Ships:** Kestrel, Pipit and Burro, the three cheapest starter-tier hulls. Kestrel is the starting ship.
- **Enemies:** the scavenger Gnat, the Red Wake skirmisher (Jackal) and the Red Wake missile raider (Sifter), the first hostiles the player meets.
- **Design rules** follow the bible's laws of magic (§ on fictional systems): the costs and limits are shown, and magic is tied to existing systems (mining, heat, power) rather than added on its own.
- **Not verified:** the owner has not seen it. The sketches are script edits, not reviewed pixel art, and they are not style-gated.

## Owner direction: how magic looks (2026-12-06)
> I think magic is... recognized by the bluish purple hues, the slight bit of particulate particles that it leaves behind, the magic circles used, not like pentagrams or whatever, but just like maybe circles, geometric shapes. The prismatic look to it. The presence of crystals, like using crystals. Gems.

Lead's proposed rules (not yet confirmed):
- **Blue-violet belongs to magic only.** Tech keeps today's teal glass, orange heat and white exhaust. Any tech that already uses blue-violet (to be checked: ion cannon, phase screen, shields) would move off it.
- **Particles:** magic leaves a few 1-pixel motes that drift and fade. Tech leaves smoke and orange sparks.
- **Circles:** rings with tick marks and simple polygons (triangle, square, hexagon) inside. No occult symbols. They appear when magic acts and turn slowly.
- **Prismatic:** an accent, not a fill. One or two pixels of pink, cyan or pale yellow on crystal edges and on a circle at the moment it fires.
- **Crystals and gems:** faceted, with a white glint pixel and a dark facet, held in metal clasps so the tech visibly holds the magic.
- **Changes to the first sketch:** the gold rune rings become blue-violet geometric circles.

## Owner decisions (2026-12-06)
> Red and green, maybe, for the enemies. Yeah. Shapes mean jobs, that's cool.

- **Enemy magic:** red for the Red Wake (skirmisher, missile raider) and green for the scavengers (Gnat). The lead's mapping, not yet confirmed. Enemy circles are broken and never get the prismatic glint.
- **Shapes mean jobs:** square for flight, triangle for weapons, hexagon for wards. Mining is a circle split by a line (the seam), a lead proposal and question 4 on the page.
- **Sketches redrawn** in this look (v2, `sheet-v2.png`), and the page republished.
