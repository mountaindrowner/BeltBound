# Magitech retrofit R2: the hull layer

Status: **candidate**, waiting for the owner. All art here is candidate until the owner approves it in `docs/production/ART_REVIEW.md`.

R2 of the Magitech retrofit (`../RETROFIT_PLAN.md`, ADR 0003) puts a small Magitech layer on all 31 hulls in `content/hulls.json`. The hulls stay sci-fi tech with a magical influence, about 80% tech and 20% magic. Every hull gets the same kit, carried in its maker's own way:

- humstone crystal glass in the canopy;
- crystal bands or seams;
- gems seated in metal clasps;
- exactly one visible **ward stone**: a hexagon-cut crystal in a clasp, where the hull's ward is cast from (DECISIONS 2026-12-07).

The Chantry's 70/30 ships (`../chantry/`) are not part of this.

## How it is made

The layer is data in each hull recipe: a `magitech` block in `art/recipes/hulls/<hull>.json`. The compiler draws it (`tools/art/lib/magitech.ts`, called from `rasterizeRecipe` in `tools/art/lib/sprite-recipe.ts`, and carried along with the moving parts in the pose frames by `tools/art/lib/ship-anim.ts`). No pixel was hand-painted into a grid.

A block names:

- `magic`: `violet` (ours), `red` (the Red Wake) or `green` (scavengers);
- `glint`: whether the prism accent may appear (ours only, never on enemy magic);
- `clasp`: the maker's clasp metal (a palette ramp);
- `note`: one sentence on the maker's approach;
- `features`: the parts of the layer, one of four kinds:
  - `glass`: recolours one ramp (teal by default) inside a rectangle onto the magic ramp, tone for tone;
  - `gem`: a cut stone, with a cut (`diamond`, `hex`, `square` or `shard`), a clasp (`prongs`, `ring` or `none`) and `cracked` or `chipped`;
  - `ward`: the one hexagon stone in its full clasp ring;
  - `band`: a strip, seam or chunky band.

**The rule that keeps the silhouette.** The layer only recolours pixels the hull already has. A crystal pixel that would land outside the hull, or on the outline, is a compile error. A clasp pixel there simply stops; the hull's own edge holds the stone. So the alpha mask of every hull and of every pose frame is the same with and without the layer.

The arc tool and the gun-seat tool read alpha only, so their data cannot move. Checked after the change:

- `node tools/art/hull-arcs.ts --check`: "content/hull-arcs.json matches the art".
- `node tools/art/hardpoint-plan.ts --check`: "the hardpoint plan, content/hulls.json and the hull recipes agree".

`content/hull-arcs.json`, `content/hardpoint-plan.json` and `content/hulls.json` are byte-identical to before. `tests/unit/magitech-r2.test.ts` checks all of the following:

- the arc and plan files above;
- the alpha masks of the hulls and pose frames;
- palette-only colours;
- the faction rules;
- the validator refusing a layer painted outside the hull.

**Shading** follows `art/style/depth-and-shapes.md`:

- Facets facing up-left are light and those facing down-right are dark, with a one-pixel light ridge.
- The top vertex catches a white glint, or the prism tone where `glint` allows it.
- Stones 4 px or wider get a dark lower-right rim.
- Clasps are lit the same way.
- Mirrored features are drawn reflected, but their shading is not, so the light stays upper-left on both sides.

**Colours** come only from `art/style/palette.json`:

- the magic ramps: `magic-violet`, `magic-prism`, `magic-red` and `magic-green`;
- the maker's clasp metal.

Teal glass keeps its tone order on the violet ramp, so a dark canopy stays dark.

**What else changes in the build:** the sprite hashes (`art/recipes/expected-hashes.json`, 156 entries: the hulls, the Kestrel composites, their pose frames and the atlases). The runtime registry's colour-derived damage data also changes for the same sprites:

- debris colours;
- scorch maps;
- damage lights;
- embers.

Pivots, anchors, engine profiles, pose layout and the atlas layout are unchanged. This was checked by comparing `public/assets/registry.json`, `poses.json` and `sprites.json` against a compile of `b6a5ec6`. No content, domain, number or save changed.

## The sheets

Each hull is shown twice: before (today's game, commit `b6a5ec6`) on the left and after on the right. Every gun spot is fitted, exactly as on the re-seat sheets (`../../hardpoints/reseat/`). The pictures are nearest-neighbour at a whole-number scale on a dark slate. Under each pair, a strip on the game's space colour shows before and after at **1x** (game size), then at 2x.

| Sheet | Hulls | Scale |
|---|---|---|
| `magitech-r2-small.png` | Burro, Gnat, Kestrel, Needle, Pipit | 6x |
| `magitech-r2-medium.png` | Jackal, Lantern, Manta, Mole, Mule, Osprey, Shade, Sifter, Tern, Wasp | 5x |
| `magitech-r2-heavy.png` | Atlas, Bastion, Chimera, Dredger, Hammerhead, Hearth, Nomad, Reliquary, Specter, Titan | 4x |
| `magitech-r2-capital.png` | Dominion, Forge Ark, Leviathan, Meridian One, Mothership, Worldbreaker | 4x |
| `magitech-r2-1x.png` | all 31, before above and after below, at 1x on space | 1x |

The sheets were made with `node tools/qa/magitech-r2-sheet.ts render <dir>`, run once on `b6a5ec6` and once after the change, then `node tools/qa/magitech-r2-sheet.ts sheets <before> <after> docs/design/magitech/r2`.

In-flight evidence of four ships (Kestrel, a Red Wake Jackal, a scavenger Gnat and a Helix Tern) is in `docs/testing/evidence/magitech-r2/`, made with `node tools/qa/magitech-r2-capture.ts` after `npm run build`.

## Per maker

**Union Works** (Kestrel, Burro, Mole, Mule, Dredger, Hammerhead, Titan, Forge Ark, Worldbreaker)
- Chunky steel clasps and one big ward stone, set somewhere it stays in view with every gun fitted.
- A humstone canopy.
- A crystal in each tool head.
- On the haulers, stones clasped in the cargo racks.

**Vela Dynamics** (Pipit, Needle, Lantern, Nomad)
- Thin prism strips along the line of the hull.
- A slim ward stone in a vela-alloy clasp.
- A humstone canopy (dark on the Needle).

**Helix Forge** (Wasp, Tern, Specter, Bastion, Leviathan, Dominion)
- The white light slit burns humstone violet.
- A hex ward stone on the spine or the prow.
- Precise hex-cut stones in grids on the weapon flats.
- No prism glint anywhere, for an owner-less corporate cold.
- The Bastion's frontal arc and the Dominion's sensor blisters become humstone.

**Ragline / the Red Wake** (Jackal, Shade, Sifter, Chimera)
- Red-tinted glass.
- A cracked red ward stone.
- Mismatched stones: one cracked, one plain and stolen, in different clasps or none.
- No violet, no prism.

**Scavengers** (Gnat)
- Green-tinted glass.
- A chipped green ward stone lashed into the pod, and a second chipped stone.
- No violet, no prism.

**Tessel Assembly** (Osprey, Mothership)
- The ward stone is a module of its own: the Osprey's prow, the Mothership's core.
- Square-cut stones sit in the module sockets.
- The cyan trace lights stay.

**Klykk Foundries** (Atlas)
- The ward stone is the tripod's core, ringed in brass, in place of the amber core lamp.
- Three stones sit on the three joints (Klykk count in threes).
- The amber lamps stay.

**Glubbi Fluidworks** (Hearth)
- The tanks stay clear teal, so you can see the crew.
- A humstone floats in each dark side tank.
- The ward stone sits in a steel collar on the neck.

**Pelagi tide-works** (Manta)
- The chromatophore spots glow humstone violet.
- The ward stone sits in a collar in the mantle.

**Meridian Legacy** (Reliquary, Meridian One)
- Ancient tuned crystal: the floating core (and Meridian One's four satellite stones) becomes humstone in the pale ramp's tone order.
- The ward stone is set in the prow or tail monolith.
- The blue seams stay.

There is no Quor hull among the 31, so the Quor's crystalline look is not used here.

## Per hull: what was added

Coordinates are pixels of the hull's own raster. A feature marked "mirrored" is drawn on both sides.

| Hull | Magic | Canopy and glass | Ward stone | Gems and bands |
|---|---|---|---|---|
| Kestrel | violet, glint | canopy (15,10 10x8) | 4 px on the rear deck (17,35) | shard crystals in both tool-fork tips (mirrored) |
| Burro | violet, glint | canopy | 4 px in the keel (17,24) | two stones in each crate rack (mirrored) |
| Pipit | violet, glint | canopy | 2 px amidships (12,15) | prism strips down the spine (mirrored, 6 px) |
| Needle | violet, glint | dark canopy | 2 px between the trim lines (14,21) | prism strip in each sensor spike (mirrored) |
| Gnat | green, chipped | green canopy | 3 px chipped (8,11) | one chipped green stone (5,16) |
| Mole | violet, glint | canopy | 4 px in the core (21,27) | shard crystals in both tool-fork tips |
| Mule | violet, glint | canopy | 4 px in the keel (25,29) | a stone in each outer crate rack |
| Lantern | violet, glint | canopy | 4 px in the tail (17,40) | prism strip along the crescent (mirrored) |
| Jackal | red, cracked | red canopy (from its hazard-red glass) | 3 px cracked in the drive column (29,30) | cracked stone on the claw (no clasp), a plain stolen stone on the pod |
| Sifter | red, cracked | red canopy | 3 px cracked in the drive housing (27,20) | big cracked stone on the rack, a small stone on the mast |
| Shade | red, cracked | red canopy | 3 px cracked above the stern band (18,40) | a small stolen stone on the gun mast |
| Manta | violet, glint | chromatophore spots turn violet | 4 px in the mantle (27,30) | none |
| Osprey | violet, glint | none | 4 px, its own module at the prow (25,1) | square stones in the side channels (two pairs, mirrored) |
| Tern | violet, no glint | light slit | 4 px hex on the spine (19,16) | a hex stone on each outer wing (mirrored) |
| Wasp | violet, no glint | light slit | 4 px hex in the nose (19,12) | two hex stones down each outer wing (mirrored) |
| Dredger | violet, glint | canopy | 6 px in place of the rear hatch (28,64) | a crystal in each tool head (three), two stones glinting in each ore bin (mirrored) |
| Hammerhead | violet, glint | canopy | 6 px in the hammer's centre hatch (32,11) | a crystal in each of the four tool heads (mirrored) |
| Atlas | violet, glint | none | 4 px, the tripod core (35,44), in brass | three stones on the three joints |
| Hearth | violet, glint | tanks stay teal | 4 px in a collar on the neck (33,19) | a 5 px humstone floating in each dark side tank (mirrored) |
| Titan | violet, glint | canopy | 6 px on the spine between the turret pairs (36,59) | a crystal in each of the five cutter heads |
| Specter | violet, no glint | light slit | 4 px hex on the spine (23,24) | paired hex stones on the rear weapon flats (mirrored) |
| Bastion | violet, no glint | the frontal arc turns humstone | 6 px hex on the spine (28,26) | grids of hex stones on the weapon flats (2 and 3 per side, mirrored) |
| Nomad | violet, glint | canopy | 4 px in the prow (27,3) | prism strip along the rear of the wing ring (mirrored, 12 px) |
| Chimera | red, cracked | red canopy | 4 px cracked in the stern (30,75) | a cracked stone in the stolen pod, a stone in the hauled rock (no clasp) |
| Reliquary | violet, glint | the floating core is tuned humstone | 4 px in the tail monolith (35,73) | none |
| Leviathan | violet, no glint | light slit | 8 px hex in the prow (43,18) | two hex stones in each wing hatch (mirrored) |
| Forge Ark | violet, glint | canopy; the forge mouth glows violet | 8 px in the stern furnace deck (51,126) | none |
| Mothership | violet, glint | none | 5 px in the core module (53,52) | two square stones in module sockets |
| Dominion | violet, no glint | light slit; the sensor blisters turn violet | 8 px hex in the prow (55,22) | two hex stones each side of the stern spine (mirrored) |
| Worldbreaker | violet, glint | canopy | 8 px in the stern deck (55,161) | gripping crystals in the claw tips (mirrored), two humstone veins in the held rock |
| Meridian One | violet, glint | the core and its four satellite stones are tuned humstone | 6 px in the prow monolith (57,22) | none |

## What I looked at

Every hull was checked before and after at 3x to 10x, and every sheet above was checked at its own scale and at 1x. Things fixed on the way:

- **Kestrel:** the ward stone first sat under the cockpit, where the fitted turret hid it. It moved to the rear deck.
- **Jackal:** the canopy is hazard-red, not teal. Its glass now recolours that ramp.
- **Shade:** a stone sat off the mast. It moved onto it.
- **Burro:** the ward ring met the holes beside the spine. Clasps now stop at the hull's edge, while the crystal itself must stay inside.

At 1x every ward stone still reads as one bright point. The maker accents (Union amber, Helix amber strips, Tessel cyan, Meridian blue, Klykk amber lamps, Glubbi teal tanks) are all still there.

## Questions for the owner

1. **The Crownbreaker's Leviathan.** The Red Wake's boss flies a Helix Leviathan "with its colours burned off", and the game uses one sprite for it and for the Leviathan the player can buy from Helix. I gave the sprite the Helix look: violet hex stones, no prism glint. The faction rule would give the Red Wake red cracked stones, but that would also put them on the Helix Leviathan the player buys. Suggested answer: keep the Helix look on the shared sprite. If you want the Crownbreaker in red, add a Red Wake variant sprite later; that needs a content change, so it is its own ticket.
2. **The Bastion's frontal arc.** It was teal and is now a violet humstone ward plate. Teal is not a Helix colour, so I treated the arc as crystal. Suggested answer: keep it violet.
3. **The ten showcase hulls not in the game** (Bell, Bloom, Cuttle, Jellyjar, Murmur, Palisade, Rookery, Sporelight, Thread, Vow) have no layer yet. That includes the Quor's Bell, the most crystalline maker. Suggested answer: give them the layer when each one enters the game.
