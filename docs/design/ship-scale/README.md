# Ship scale: how big every ship is, next to each other (2026-12-10, lead)

Owner, 2026-12-10: "I'd also like to see the proportions of each ship ... compared to each other ... whether some of them are too small ... what's our smallest ship compared to our large ship, and in that lane, and how they should be increasing. What's a human in scale."

The pictures are drawn from the game's own sprite atlas (`public/assets/sprites.png`) at true game pixels, cropped to the drawn ship, scaled by whole numbers only. The camera never zooms (`src/render/flight-camera.ts`), so a ship's length in pixels is its size on screen; the phone view is 480 to 640 x 270 game pixels (`src/render/pixel-math.ts`).

- `lineup-by-class.png`: every flown hull by class, cheapest first, all at 2x.
- `lineup-smallest-to-largest.png`: ships, stations, a large rock and two home-rock buildings, smallest to largest, at 2x.
- `on-screen-3x.png`: Dock Nine, Kestrel, Mule, Titan and Dominion on the real 480 x 270 screen.
- `person-8x.png`: a person at 1 pixel = 1 metre, beside the Kestrel and the Gnat.

They are a one-off review render (a scratch script, not a project tool); regenerate from the atlas if the hulls change.

## What the numbers say (drawn length in game pixels)

| Class | Range | Ships, cheapest first |
|---|---|---|
| Small | 26 to 48 | Gnat 26, Kestrel 48, Pipit 34, Burro 40, Needle 45 |
| Medium | 51 to 68 | Mole 51, Sifter 59, Lantern 53, Jackal 53, Mule 68, Wasp 55, Shade 57, Tern 58, Osprey 59, Manta 60 |
| Heavy | 72 to 107 | Dredger 81, Atlas 97, Specter 72, Hammerhead 94, Hearth 88, Bastion 84, Nomad 96, Chimera 90, Reliquary 86, Titan 107 |
| Capital | 145 to 178 | Leviathan 145, Forge Ark 165, Mothership 153, Worldbreaker 173, Dominion 178, Meridian One 162 |
| World | | Refinery 12, shipyard 16, large rock 52, Dock Nine 96, Freeport 102, Helix gate 110 |

- **Smallest to largest:** the Gnat is 26 long and the Dominion 178, about 7 times as long and some 40 times the area.
- **The starter is the biggest small ship.** The Kestrel (48) is longer than most mediums' widths and only 3 to 5 pixels shorter than the Mole, Lantern and Jackal. Upgrading from the Kestrel to a medium barely grows the ship on screen.
- **Mediums are bunched.** Eight of ten mediums sit between 51 and 60. Only the Mule (68) reads as a step up.
- **The tiers overlap at the edges.** The Specter (heavy, 72) is about the size of the Mule (medium, 68); the Dredger (81) is the next step.
- **Stations are smaller than big ships.** Dock Nine (96) is shorter than the Titan (107) and about half a capital. Every capital and the biggest heavies would dwarf the station they dock at.
- **Home-rock buildings are tiny.** A shipyard is 16 x 22 and a refinery 12 x 18: smaller than the Gnat, though the shipyard is meant to build ships.
- **A person.** The game has never fixed a scale. At 1 pixel = 1 metre (proposed), a person is 2 pixels tall, the Gnat is a 26 m skiff, the Kestrel 48 m and the Dominion 178 m. At half a metre per pixel the capitals would be under 90 m, too small for warships.
- **On the phone,** the Kestrel fills about a sixth of the screen's height and the Dominion two thirds.

## Proposal (owner decides)

1. **Fix the scale at 1 pixel = 1 metre** for ships, stations and buildings, so sizes can be reasoned about.
2. **Make each class a clear step up from the last** by growing the bunched mediums and the small heavies, not by shrinking the starters (they must stay readable on a phone):
   - Small: 26 to 48 (as now).
   - Medium: 60 to 76. Grow Mole, Lantern, Jackal, Wasp, Shade, Tern, Sifter and Osprey by 4 to 12 pixels each.
   - Heavy: 88 to 124. Grow Specter, Dredger, Bastion and Reliquary.
   - Capital: 150 to 200 (as now; much more would fill the phone's 270-pixel height).
3. **Grow by redrawing, not by stretching.** A bigger ship gets more detail at the same pixel size (masterplan §07); doubling pixels would break the art style. Each grown hull also needs its hardpoints, main mount, collision size and ship-life parts redone.
4. **Stations and home buildings:** separate question. Either draw stations bigger than any ship that docks there (around 200 or more, as multi-part sprites), or accept that stations and buildings are shown smaller than life.

Cost: see "How long it really takes" below. Stations are a separate job. Nothing is resized yet.

## Growth factors (owner asked, 2026-12-10)

Lengths, so the screen area grows by the square (1.5 times longer is about 2.25 times the area).

- **Class to class, typical ship (median):** Small 40, Medium 57.5, Heavy 89, Capital 163.5. Small to Medium x1.44, Medium to Heavy x1.55, Heavy to Capital x1.84. Uneven: it speeds up at the top.
- **At the class borders:** biggest Small to smallest Medium (Kestrel 48 to Mole 51) x1.06; biggest Medium to smallest Heavy (Mule 68 to Specter 72) x1.06; biggest Heavy to smallest Capital (Titan 107 to Leviathan 145) x1.36. Only the capitals are a clear step.
- **Ship to ship,** all 31 by length: x1.07 a step on average.
- **Inside a class,** smallest to biggest: Small x1.85, Medium x1.33, Heavy x1.49, Capital x1.23.

**A cheaper rule than the proposal above:** a steady x1.65 per class for the typical ship (about 37, 61, 101, 166; the capitals already fit), and the smallest ship of a class at least 15% longer than the biggest of the class below. Today that is broken only by six ships, each by a few pixels: Mole 51, Lantern 53, Jackal 53 and Wasp 55 (to 56 or more), Specter 72 and Dredger 81 (to 83 or more).

## The bigger step (owner, 2026-12-10: "Let's increase that factor a bit. I think ships aren't really bigger")

Lead's pick: **about x1.75 per class** for the typical ship (it was x1.44 to x1.84, uneven), and a clear jump at every class border (x1.24 to x1.29, was x1.06). Small ships stay as they are; each other class keeps its order and spreads over a new range:

| Class | Now | New | Typical |
|---|---|---|---|
| Small | 26 to 48 | 26 to 48 | 40 |
| Medium | 51 to 68 | 62 to 84 | 70 (x1.76) |
| Heavy | 72 to 107 | 104 to 146 | 124 (x1.77) |
| Capital | 145 to 178 | 210 to 280 | 249 (x2.0; owner 2026-12-10: "Our capitals should be a bit bigger", was 185 to 240) |

Per ship (now to new): Mole 51→62, Lantern 53→65, Jackal 53→65, Wasp 55→67, Shade 57→70, Tern 58→71, Sifter 59→72, Osprey 59→72, Manta 60→74, Mule 68→84; Specter 72→104, Dredger 81→115, Bastion 84→118, Reliquary 86→121, Hearth 88→123, Chimera 90→126, Hammerhead 94→130, Nomad 96→133, Atlas 97→134, Titan 107→146; Leviathan 145→210, Mothership 153→227, Meridian One 162→246, Forge Ark 165→252, Worldbreaker 173→269, Dominion 178→280 (after the owner's bigger capitals).

Mock-ups (ships stretched only to show size, not the real art): `target-lineup-by-class.png`, `target-on-screen-3x.png`.

What it brings with it:
- **All 26 medium, heavy and capital hulls are redrawn bigger** with more detail (never stretched), and their gun spots, main mounts, collision sizes and ship-life parts redone. The motion designs (each ship's moves and reasons) carry over.
- **Capitals are as tall as the 270-pixel screen or taller** (the Dominion's nose leaves the screen in `target-on-screen-3x.png`). Flying or fighting one needs the view to widen for big ships (the camera can already widen in whole steps, `src/render/flight-camera.ts`; it is switched off today).
- **Stations would be smaller than a heavy** (Dock Nine 96 against a 104 to 146 heavy) unless they grow too; that stays a separate question.
- Suggested order: a pilot of three (one medium, one heavy, one capital) redrawn and seen in the game before the rest.

## How long it really takes (lead, corrected 2026-12-10)

The hour figures first written here (and in earlier papers: 130 h for ship life, 67 h, 155 h for new ships) were estimates of a person drawing by hand, carried over from the first plans. They are not how long the work takes here. Measured on this project: ship life batch 03 (12 hulls) took the agent about 40 minutes and batch 04 (10 hulls) about 48 minutes, checks and evidence included. Redrawing a hull bigger is harder than animating it (new art, then new gun spots and moving parts), so expect a pilot of 3 hulls in about an hour and the other 23 in a few batches of under an hour each, run side by side. What takes real time is the owner's look at each batch and any redo it asks for.

## The pilot (M7-SHIP-SCALE-PILOT, 2026-12-10, candidate)

Mole 62, Specter 104 and Leviathan 210 are redrawn at their new lengths (same pixel size, more structure; nothing stretched), with their gun spots, main mounts, arcs, turning, collision sizes and ship-life parts redone, and a big-ship view that widens the camera a few whole steps when the player flies a capital or locks one nearby (`BIG_SHIP_VIEW` in `src/render/flight-camera.ts`). Evidence and what it changed: `docs/testing/evidence/m7-ship-scale-pilot/README.md`. The other 23 wait for the owner's look at these three.

## The medium batch (M7-SHIP-SCALE-MEDIUM, 2026-12-10, candidate)

Lantern 65, Jackal 65, Wasp 67, Shade 70, Tern 71, Sifter 72, Osprey 72, Manta 74 and Mule 84 are redrawn the pilot's way, with all that follows the hull redone. Evidence: `docs/testing/evidence/m7-ship-scale-medium/README.md`.
## The heavy hulls (M7-SHIP-SCALE-HEAVY, 2026-12-10, candidate)

The other nine heavy hulls are redrawn at their new lengths: Dredger 115, Bastion 118, Reliquary 121, Hearth 123, Chimera 126, Hammerhead 130, Nomad 133, Atlas 134 and Titan 146. Each also gets a detailing pass (the owner: "not too blocky and plain"), and the Specter gets the same pass at 104. Each hull keeps the same slot ids, counts and kinds. Ship life is re-cut, and collision grows with the length. Evidence and what changed: `docs/testing/evidence/m7-ship-scale-heavy/README.md`.
