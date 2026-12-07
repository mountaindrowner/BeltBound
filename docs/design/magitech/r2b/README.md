# Magitech retrofit R2b: the signature piece

Status: **candidate**, waiting for the owner. All art here is candidate until the owner approves it in `docs/production/ART_REVIEW.md`.

The owner asked on 2026-12-07 for the hull magic to be "a little stronger". R2b gives each of the 31 content hulls ONE signature magic piece, chosen by its shipyard's tradition, that reads at game size. The ship should still read as about 75% sci-fi tech. The R2 hull layer (`../r2/`) stays exactly as it was.

## How it is made

The piece is **drawn at render time, never baked into the sprite**. Floating and moving parts sit over and under the hull as two extra images per ship, so:

- the hull sprites keep their pixels (`art/recipes/expected-hashes.json` is unchanged);
- `content/hull-arcs.json`, `content/hardpoint-plan.json` and `content/hulls.json` are byte-identical.

Checked with `node tools/art/hull-arcs.ts --check` and `node tools/art/hardpoint-plan.ts --check`, and by `tests/unit/magitech-r2.test.ts` and `tests/unit/magitech-r2b.test.ts`.

**Data.** Each hull recipe's `magitech` block has a `signature` (`art/recipes/hulls/<hull>.json`). It is one of four kinds:

| Kind | What it is | Data |
|---|---|---|
| `stone` | one or more floating crystals | each stone's top-left cell, size, bob beats, phase and lift; `cut` shard or round; `mount` cradle, wire or none; `cracked`, `chipped`, `sputter` |
| `seam` | a line set into the hull | start, length, direction, `mirror`; `style` hex (Helix) or prism (Vela) |
| `spots` | chromatophore cells | up to 48 cells |
| `ring` | a tilted ring round a part | centre, radii, tilt, beads; `style` tessel or meridian |

**Validation.** `tools/art/lib/magitech.ts` checks the data when the art compiles (`signatureErrors`):

- seam and spot cells lie inside the hull;
- a cradle stands on the hull and a wire hangs from it;
- in no frame of the loop, in any look, does the near half cover the ward stone or the cockpit glass.

The gun seats are content data, so `tests/unit/magitech-r2b.test.ts` checks them:

- a floating piece clears every gun kit whole, at every gun spot;
- a flat seam or spot may run under a barrel (the kit is drawn over it) but never under a gun's seat.

**Compiled.** `signatureMagic` turns the data into the registry's `magic` entry (pivot-relative, on each hull and its composites).

**Drawn.**

- `src/render/ship-magic.ts` builds each hull's 48 loop frames plus one still frame (4.8 s loop) once per hull and look. It is pure.
- `src/render/ship-magic-layer.ts` puts the frames in one texture per layer and moves two pooled images per ship. Nothing is allocated per frame.
- Images share the hull's pivot, so they turn with the hull's heading exactly. They also ride a moving part's pose shift and the knock-back.
- Under Reduce motion the still frame holds: no bob, no sputter, a fixed three-quarter turn.

**Style** (`art/style/depth-and-shapes.md`):

- A stone is a hexagonal bipyramid turning about its long axis. Its facets are lit from the upper-left and its silhouette is fixed, so it never wobbles.
- A stone bobs one or two pixels over a gap above its cradle. Each ship is seeded, so ships of one hull bob out of step, and Klykk joint stones use different beats and phases.
- A ring's far half is darker, broken, and drawn under the hull. Its near half is light with a dark underside, and drawn over the hull.
- Whole pixels, palette tones only.

**Draw order on your ship.** Hull, then deck kits (utility modules), then a stone's or ring's near half, then the guns. A stone floats above a deck plate but never over a gun. A seam or spots are set into the hull, so they stay under the deck kits.

**Who shows what.**

| Who | Look |
|---|---|
| You, allies, escorts | ours: violet, the prism glint now and then |
| Civilians | violet, no glint |
| The Red Wake | red, cracked stones that sputter (go dark and throw a spark), no glint |
| Scavengers | green, chipped stones, no glint |
| Any other hostile | the hull's own ramp, no glint |

## Per tradition

| Tradition | Piece | Hulls |
|---|---|---|
| Union Works | one chunky floating shard on a clasp-metal cradle with a glowing emitter; big hulls lift 2 px | Kestrel (between the tool forks), Burro (on the nose), Mole (on the deck between canopy and ward), Mule, Dredger, Hammerhead, Titan, Forge Ark, Worldbreaker (over the grappled rock) |
| Klykk | stones hovering at the joints, out of step | Atlas (neck joint and both arm joints) |
| Helix | a pulsing seam of precise hex segments down the spine (every third cell a dark joint; the rest breathe twice a loop) | Wasp, Tern, Specter, Bastion, Leviathan, Dominion |
| Vela | a thin prism line: a bright head with a trail runs along it (the prism colour on ours) | Pipit, Needle, Nomad (spine), Lantern (wing edge) |
| Tessel | a tilted ring of little bead cubes turning round a part, its far half behind the hull | Osprey (round the nose block), Mothership (round the waist) |
| Meridian Legacy | a tilted ring with lens beads, broken every seventh cell, turning round the core | Reliquary, Meridian One |
| Ragline (Red Wake) | a cracked stone that sputters | Jackal (right pod), Sifter, Shade (right pod), Chimera |
| Ragline (scavengers) | a chipped green stone hung on a wire | Gnat |
| Glubbi | a round stone (a dome with a turning pressure seam) on a cradle | Hearth |
| Pelagi | chromatophore spots that speak in a wave from the nose (pink at the crest on ours) | Manta |

## The sheets

- `magitech-r2b-small.png`, `-medium.png`, `-heavy.png`, `-capital.png`: each hull BEFORE (R2) and AFTER (with its piece, still pose), every gun spot fitted, at 6x, 5x, 4x and 4x. Under them, a strip on the game's space colour at 1x then 2x (before, after). The look is the hull's own.
- `magitech-r2b-motion-<class>.png`: four frames of the loop (0, 1.2, 2.4 and 3.6 s) per hull, so the bob, turn, pulse and ring show.
- `magitech-r2b-1x.png`: all 31 hulls at 1x, before above and after below.

Made by `node tools/qa/magitech-r2b-sheet.ts docs/design/magitech/r2b`, offline and deterministic. In-flight evidence from the production build is in `docs/testing/evidence/magitech-r2b/` (`owner-sheet.png`, made by `tools/qa/magitech-r2b-capture.ts`).

## Where it shows

| Place | Look |
|---|---|
| Flight: your ship, allies, escorts, lane traffic, hostiles | by flier, as above |
| Ship page and Workshop picture | ours |
| Shipyard (your ships and hulls for sale) | ours |
| Target panel, codex and other pictures | the hull's own look |
| Ship FX review page | the hull's own look |
| Story intro, transit beat: the Kestrel painted into the bespoke image | ours (its shard between the tool forks, 1x, cradle on the hull left of the dome) |
| Title and intro scenes drawn live (the fallback when a bespoke image is missing) | your Kestrel ours; Meridian One, Reliquary, Burro and Mule civilian; the Jackal Red Wake |

In the opening scenes (owner, 2026-12-07: "the opening scenes should" show the pieces) the piece is drawn on the canvas by `src/render/intro-magic.ts` from the same built frames and clock, turned with the hull's quarter turn, darkened with the hull when the Meridian yard's lights go out, and held on the still frame under Reduce motion. A painted ship takes its piece from `PAINTED_PIECES` in `src/render/intro-scenes.ts` (image pixels; only pieces with no far half). Evidence: `docs/testing/evidence/magitech-r2b-intro/` (`tools/qa/magitech-r2b-intro-capture.ts`).

Not covered:

- ships painted into the other bespoke images: the title key art's Kestrel is painted smaller than the sprite, so the 1x shard would be out of scale; the rim, Meridian yard and void paintings show no named hull at a size a piece fits;
- station-berthed ships;
- the ten alien hulls with no R2 layer (Quor Bell, Glubbi Bloom, Pelagi Cuttle, Ool Jellyjar, Morrow Murmur, Varkuun Palisade, Nimbri Rookery, Verdant Sporelight, Eidu Thread, Klykk Vow). They are landmarks and wrecks, not flown ships.

## Weak spots

- At 1x the change is small on most hulls (as asked: "a little"). It reads best on the Union stones, the Helix seams and the Meridian One ring. It reads least on the Manta spots, the Red Wake stones on a turning hull, and the Reliquary ring, which sits over a hull already made of rings.
- The Mole, Atlas, Hearth and Shade stones sit over a utility anchor. A fitted utility kit is drawn under the stone, so the stone floats over it.
- The Burro stone sits on the nose in front of its mining tool; the mining beam passes through it.
- The Lantern's prism line runs along the wing edges, where its two side utility kits (when fitted) cover part of it.
- A capital-size zoom of Meridian One in flight shows the core and its ring, not the whole hull.

## Questions for the owner

1. Is one piece per hull the right strength, or should it be stronger still? Suggested answer: keep it at one piece, and grow it later only on the hulls that read least (Manta, Reliquary).
2. Should the Red Wake keep sputtering stones, or should the stones only be cracked? Suggested answer: keep the sputter; it says "stolen and failing" at a glance.
3. Should the ten alien landmark hulls (Quor Bell and the others) get a piece too? Suggested answer: not now; give them one when they become flyable or get an R2 layer.
4. Should the intro cinematics show the pieces? Suggested answer: yes, in a later pass that adds a still piece to the intro ship. (Owner, 2026-12-07: yes. Done: see "Where it shows".)
