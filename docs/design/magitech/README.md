# Magitech (concept, not in the game)

The owner, 2026-12-06:
> Okay, call this project Magitech. Let's reimagine the same ships with the same tech, but the spin of magic, making certain things happen like flight and weaponry. Other tech still exists, but magic and tech exist together. Let's conceptualize the first three vehicles, ships. And enemy ships. And mining. I want it to be a blend of the two, and the art and the mechanisms.

Status: **alternative option, on hold (owner, 2026-12-06).** Nothing in `src/`, `content/`, saves or the game atlas changed. BELTBORN's canon has no magic; the owner sees Magitech as a possible direction (fantasy sci-fi) and wants to wait.

- `magitech.html`: the concept page, published privately for the owner at https://claude.ai/artifact/TtntBphyjN2NJ8yb5KJtzY.
- `motion.js`: the page's live pixel effects (purple fire with a geometric wake, orbiting gems, the 3D conjured job shapes, the Heron's lift, ward and flak). Pixel lines on small canvases scaled without smoothing; one still frame under reduced motion. `motion-still.png` and `heron-band.png` are screenshots.
- `heron.py`: draws the new ship from shapes (mirrored, auto-outlined, lit from the top left). Run `python3 -I heron.py <out dir>`; writes `heron.png` and `heron-8x.png`.
- `magitech.py`: draws the sketches by adding a magic layer to today's candidate sprites. Run `python3 -I magitech.py <repo root> <out dir>`. It writes `*-pair.png` (before and after at 6x), `weapons-8x.png`, `mining-6x.png` and `kestrel-body.png` (the Magitech Kestrel without engine effects, for the motion demo).
- **Ships:** Kestrel, Pipit and Burro, the three cheapest starter-tier hulls. Kestrel is the starting ship.
- **Enemies:** the scavenger Gnat, the Red Wake skirmisher (Jackal) and the Red Wake missile raider (Sifter), the first hostiles the player meets.
- **Design rules** follow the bible's laws of magic (§ on fictional systems): the costs and limits are shown, and magic is tied to existing systems (mining, heat, power) rather than added on its own.
- **Not verified:** the owner has seen v2 only. The sketches are script edits, not reviewed pixel art, and they are not style-gated.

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

## Owner decisions and direction (2026-12-06, after v2)
> No, Magitech is the perspective and direction, possibly, instead of keeping it purely sci-fi, fantasy sci-fi. But let's just wait for now. Create these as alternative options for these weapons or vehicles or whatever. Humstone is cool... Yeah, I think Magic should get its own bar. It has to recharge or something like that. Yeah, I like your suggestion for number 4.

- **Magitech is an alternative option**, kept beside today's art and design. Nothing in the game changes.
- **Humstone** stays as the source of magic; the explanation comes later.
- **Magic gets its own bar** that refills over time; mined humstone tops it up (lead's detail).
- **Red for the Red Wake, green for the scavengers:** confirmed (question 4 of v2).
- **Art:** the owner asked why proper art is needed. Answer: it isn't. Script-made and hand-authored sprites like these can go through the normal recipe pipeline (`npm run art:compile`, style gate) if Magitech is picked. PixelLab only if a different quality is wanted.

Owner feedback acted on in v3:
- "Not a big fan of the purplish blast ... behind the ship": the engine circles are gone. Engines burn purple like today's fire and shed a wake of spinning triangles and diamonds.
- "In front of the weapon before it blasts, it conjures like a shape that rotates in a somewhat 3D space": weapons conjure their job shape in 3D. Lead's mapping: cube for flight, three-sided pyramid for weapons, hexagon prism for wards, ring with a bar for mining.
- "More of a magical passive": floating gems beside the hulls, gems that orbit and show charge by their speed (lead proposal), and a "Magic at rest" section on stations and shipyards.
- "A new ship ... the hull is made with science, but it's lifted with magic. Protected with magic. The weapons are a combination of flak and magic": the **Heron** (working name). Steel hull with armour plates, four lift crystals on outrigger arms and no main engine, a hexagon ward crystal on its back, two flak cannons with crystal shells that burst into shards.

Open questions on the v3 page: the mining shape, the Heron's name, where the Heron fits, and orbiting gems as a charge readout.

## Owner feedback on v3 (2026-12-06)
> Yeah, that's cool. And it pulses and maybe a little bit smaller, but then shots come out of it. It rotates and pulses at the tip, like right on the tip of the shot. I also like the purple fire geometric wake. That's cool. Could be different depending on the ship or whatever. Informing the design language.

Done in v4:
- **Conjured shape:** smaller, sits right on the barrel tip, turns in 3D and pulses; a burst of shots comes out through it, each flashing it bright; it shrinks away after the burst. The Heron's flak works the same way.
- **Wakes by maker** (lead proposal, question 4 on the page; `wakes-band.png`): fire colour says whose magic it is, wake shapes say who built the ship. Union Works: triangles and diamonds. Vela Dynamics: fast thin chevrons with a prismatic flicker. Red Wake: red fire, triangles with one side missing. Scavengers: green fire, uneven squares that sputter. Bigger ships shed bigger, slower shapes.

## Owner answers (2026-12-06, after R1)
> Yes. Do you like Humstone? I would say yes to all your suggestions.

- The shield bar becomes the violet ward bar; quartz crystal is called humstone; the Quor taught crystal tuning.
- Other hostiles keep their own colours; the split circle stays for mining; wakes differ by shipyard.
- The **Heron** keeps its name and is sold at the Vela yards mid-campaign (new content, its own ticket).
- Orbiting gems as a charge readout: later, after the HUD work.
