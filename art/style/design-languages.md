# Ship design languages

Why each culture's ships look the way they do, and the rules that keep them recognisable at 1x. A ship should be attributable to its builders from the silhouette alone, before colour. Extends masterplan §08.3 (ten manufacturers) to every engineering tradition in the Reach. Status: **provisional**, pending owner review.

## Rules shared by every hull

- Authored facing north at true logical resolution; light from the upper-left; hard alpha; palette ramps only.
- **Depth in flat pixels** (owner, 2026-12-07: "I want to use that way more"): anything that should read as a solid turning in space (conjured shapes, auras, ward ripples, spells, floating crystals, rings, orbiting parts) follows `art/style/depth-and-shapes.md`: modelled in 3D, projected with slight perspective, far edges darker and behind, near edges lighter and on top, rings passing behind the hull on the far side.
- The front must be unambiguous. Engines are visible at the rear and each has an `exhaust` anchor on its nozzle.
- Three reads, in order: **silhouette** (who built it), **mass distribution** (what it does), **accent** (one saturated signal colour, used sparingly).
- Detail is structural, never noise: every cluster is a plate, seam, vent, window, joint, tank or light.
- No language may borrow another's signature shape. If two hulls could swap makers unnoticed, one is wrong.
- Species are not monocultures: these are *engineering traditions*. Anyone can fly anything.
- **A gun's art shows what it can reach** (owner, 2026-12-04; M6-COMBAT-03). Every weapon kit is drawn so it can turn on its mount: a turret swivels on its ring through its whole arc, a side or broadside mount through its flank, and a fixed forward gun gimbals a few degrees inside its narrow cone (`content/combat.json` `mounts`). Poses are whole steps (a swivel in the hull's 32 headings, a gimbal in 64 finer steps), nearest-neighbour, never smoothed, and never past the arc's edge. A target outside the arc parks the gun at its limit, drawn in a darker palette shade with a short ochre tick at the arc edge it stopped at: the player sees the gun cannot bear, not only a line of text. So a kit's pivot sits on the turning centre and its barrel reads clearly at every step of its arc; each shot kicks the gun back a pixel (two for a heavy gun). Code: `src/render/gun-pose.ts`.
- **Arcs come from the hull, not the mount kind** (owner, 2026-12-05; M6-COMBAT-05: "It should swivel at least in every area as far as it doesn't cross over the main ship. Or the mining laser."). A gun swings wherever its line of fire clears its own hull, inside its mount's cap (`content/combat.json` `cap`: a fixed gun at most 180° forward, a side gun its flank and round past nose and stern, a turret its 300° with the stern blind, as before), and never less than its mount's base arcs. The arcs are cast from the compiled sprites by `node tools/art/hull-arcs.ts` into `content/hull-arcs.json` (ray casting from each hardpoint, a bullet's width, past the deck plate it stands on and a thin lip; a turret, or a gun set too deep to see past its rim, stands raised and is blocked only by its own engines' plumes) and `npm run validate:content` fails if the file no longer matches the art. So **changing a hull's silhouette or a hardpoint changes what its guns reach**: re-run the tool and look at the result. A drawn gun turns the long way round rather than sweep its barrel across the hull, and the mining emitter's head swivels by the same rule (it parks at its limit when the rock is where its beam would cross the ship). Code: `tools/art/lib/hull-arcs.ts`, `src/domain/arc-set.ts`.
- **Guns dock on the hull** (owner, 2026-12-05; M6-HARDPOINTS-04: "the base should sit aligned to the nearest edge so that it feels like it's a part of it and not just sitting on top of the edge awkwardly … the gun should probably not be coming from the very center of the base, but maybe a little bit near the edge so that it feels like it's kind of pivoted at the edge"; and "It's all about imagining these parts magnetically docking with parts of the ship … balanced, intentional, flush, and symmetrical"). A standing rule for every edge-mounted gun (fixed, port, starboard) on every hull, player and hostile:
  - **Flush, never straddling.** Each gun kit is a base and a barrel. The base docks on a straight face of the hull outline, outside the hull: its hull-side outline lies on the face's own outline pixels (one shared dark line), its body covers no hull pixel and it never hangs past the face's end. Beside a nub or prong it docks on the open side, level with the tip (the Kestrel: beside the starboard nub, touching its right side, at its tip).
  - **Pivoted at the edge.** The barrel is hinged on the base's hull-side front corner, not its centre; aiming turns the barrel about that hinge while the base stays fixed (it turns only with the hull). The hinge is the slot's hardpoint (`at`): arcs, the muzzle and tracers all start there.
  - **Balanced and aligned first.** Along its face the base sits exactly at the face's tip, its rear end or its centre (on a forward face, centred first), or on a long flank at the owner's marked height at least 3 px from each end and from the centre; never a pixel or two off an end or the centre.
  - **Then symmetrical.** Mirrored pairs are exact pixel mirrors (same seat, mirrored hinge and art); a lone gun on the axis sits exactly on it (even-width parts on an integer axis). On an asymmetric hull each gun aligns to its own feature and local pairs (two turrets or two fixed guns at one height) mirror each other.
  - **Turrets keep their ring** and centred swivel on the deck.
  - **Where the outline will not allow it** (a rounded or 45° edge, a step in the way), the planner records a compromise and the review index flags it; nothing is left unseated.
  - The seating is computed, never hand-placed: `node tools/art/hardpoint-plan.ts --apply` (rules in `tools/art/lib/hardpoint-seat.ts`) writes each slot's `at` and `seat`; kit parts are authored in `art/recipes/kits/module-<gun>-{barrel,base-starboard,base-fore}.json` and the mirrored, edge-pivoted and even-width variants are generated (`tools/art/lib/kit-parts.ts`). `tests/unit/hardpoint-seat.test.ts` holds the rule on every hull. A new gun kit needs a barrel and both bases on the shared footprints (side base 3×3, fore base 3×2 body pixels).
- **A cannon blasts** (owner, 2026-12-05; M6-COMBAT-05: "The ship doesn't seem to be blasting"). A cannon round (autocannon, ion, railgun) draws a few frames at its muzzle: a hard-edged flash cone (ochre 4 with a steel-4 core, one frame only), an expanding ring and smoke puff (ochre 3, then steel 3 to 1, thinning), sparks thrown forward and a casing kicked to the side; the round itself is a slug with a square hot head. The hull shoves a pixel back from the barrel on the shot's tick, the gun recoils, and a heavy gun kicks the view one pixel for one frame. No full-screen flash; nothing moves under Reduce motion; the view kick is off with Screen effects off. Code: `src/render/muzzle-blast.ts`.

## The Reach Standard Frame (mass-produced human ships)

Most ships in the Reach are not bespoke. Union Works and Vela Dynamics sell most of their civilian hulls built from one standardized parts catalogue, and you should be able to tell at 1x that a Pipit, a Burro and a Mule come from the same factories, the way trucks from one maker share cabs, wheels and badges. Every common and industrial Union/Vela hull uses these parts unchanged unless its role demands otherwise:

| Part | Standard form | Notes |
|---|---|---|
| Cockpit pod | a 2×2 `coolant-teal` glass cluster in a 1-px `steel` collar, set into a darker `steel` tone-0 recess | the same pod on a courier and on a 100-px excavator: on big hulls it reads tiny, which sells the scale |
| Thruster bell | the Kestrel's thruster (`art/recipes/kits/union-thruster-s.json`): 6 px wide, ochre band, dark bell | large hulls use two or more of them side by side, never a bigger bespoke bell |
| Cargo cage | 6×6 steel frame holding 2×2 ochre crates (see `kit.union.cargo-rack`) | freighters show their capacity as a count of cages |
| Hazard band | alternating `industrial-ochre` 3 / `space-navy` 1, 1 px tall, across the hull's widest structural member | Union only; Vela uses a single thin `coolant-teal` line instead |
| Registration lamp | one `hazard-red` tone-3 pixel at the port wingtip or outrigger | every standard hull, so traffic is lit the same way |
| Grid | hull lengths and widths are multiples of 4 px; structural blocks snap to a 4-px grid | big ships read as assembled from standard sections |

**Classes** (masterplan §07.2): small 24–48 px long, medium 48–72, heavy 72–112. Role reads from mass distribution: couriers are long and thin with engines dominant; haulers are mostly cages; miners carry their tools forward of the cockpit; escorts put weapons forward and armour on the flanks.

**Raider rule.** Red Wake raiders and scavenger gangs fly standard frames they stole and cut up. Keep at least one standard part recognisable (a standard cockpit pod, a standard thruster) so the theft is legible, then break the symmetry with welded-on salvage, a mismatched engine and `ragline-rust` patching. The Red Wake mark is three `hazard-red` chevrons pointing aft; scavengers have no mark, only patches.

**Industrial rule.** Industrial hulls are heavy and blunt: tools and intakes forward, processing or cargo amidships, a bank of standard thrusters aft. Alien industrial makers (Klykk, Glubbi, Tessel) keep their own language below, scaled up, and do not use the human standard parts.

## The traditions

Each entry: the idea behind the ships → silhouette grammar → materials (palette ramps) → signature details → engines and plume → never.

### Union Works — human frontier industry
*Built to be repaired with a wrench by someone tired.* Square core, robust outriggers, forward tool forks; negative space between core and outriggers. `industrial-ochre` panels over exposed `steel`; hazard stripes; teal cockpit glass. Bolted cages, visible struts. Squat bell nozzles, warm `exhaust` plume. Never: curves, hidden mechanisms, symmetry-breaking flourishes.

### Vela Dynamics — human speed and sensors
*Everything that is not thrust or seeing has been removed.* Swept teardrop or dart, long slim nacelles held on thin pylons, needle prow. `vela-alloy` near-white skin with `coolant-teal` trim and a single thin accent line; compact dark canopy. Panel seams follow the airflow; folded sensor fins. Long narrow nozzles, pale blue-white plume. Never: boxes, exposed bolts, hazard stripes.

### Helix Forge — human corporate power
*A product, and a threat.* Hard wedge with an armoured dorsal spine and layered weapon flats stepping back from the nose. `helix-gunmetal` with thin `klykk-brass`/amber status strips and white light slits. Chamfered plates, recessed hardpoints, no visible cockpit glass (a slit). Paired rectangular vectored nozzles, tight amber plume. Never: warmth, visible repairs, round forms.

### Ragline — salvagers and the Red Wake
*Every part had a previous owner.* Deliberately **asymmetric**: one side carries a crane, claw or oversized engine; the other a patched plate or a mismatched pod. `ragline-rust` and scavenged `steel`, with one stolen panel in another maker's colour. Weld seams, mismatched plate sizes — curated, not random. Engines of different sizes, sooty orange plume. Never: mirror symmetry, clean paint.

### Klykk Foundries — Klykk
*A ship is a contract made of joints.* Klykk have three articulated arms and count obligations; their ships are **three-fold**: tripod layouts, three arms or three pods around a hexagonal core, every member visibly jointed so it can be unbolted and repaid. `klykk-brass` joints and ribs over dark `steel`; amber lamps like eyes. Ribbed segmented limbs, hex plating, articulated manipulators forward. Three small engines in a triangle, amber plume. Never: a single unbroken hull surface, even pairs where a triple would do.

### Glubbi Fluidworks — Glubbi
*The crew is liquid, so the ship is plumbing.* Glubbi live in mobile tanks and share memory; their ships are clusters of **rounded pressure vessels** joined by pipes, with wide heat-exchanger fins. `coolant-teal` glass (dome-shaded, specular dot) held in `steel` collars. You can see into the tanks. Pipes loop outside the hull; pump rings. Broad low nozzles venting pale teal steam. Never: sharp points, opaque crew sections.

### Quor Resonance — Quor
*Geometry is grammar.* Quor are crystalline and read resonance as speech; their ships are **faceted crystals in a tuned lattice**: spires, a floating ring or tuning fork, thin struts holding crystals apart so they can ring. `quor-violet` facets (hand-placed light/dark planes, bright edge facets) on a sparse `steel`/`space-navy` frame. No visible engine machinery: a rear prism glows; violet plume. Never: rounded blobs, plating, clutter.

### Tessel Assembly — Tessel
*Repair or replacement? Build it so the question never needs asking.* Tessel are modular synthetic people; their ships are **interlocking cubes on a strict grid**, every module the same size or exact multiples, with visible gaps between modules. `tessel-graphite` blocks with `tessel-trace` light lines running along module edges. Perfect orthogonality; robot-bay doors; sensor blocks. Square nozzle arrays, cyan-white plume. Never: diagonals longer than a chamfer, curves, decoration.

### Varkuun yards — Varkuun
*Armour is a résumé.* Varkuun are mineral-plated and earn prestige by demonstrable achievement; their ships are **blunt overlapping slabs**, heaviest at the front, like scales or a shield wall, scarred and proudly unrepaired. `varkuun-slate` plates with `hazard-red` trophy marks and six small eye-like sensor lights in two rows. Thick chamfered slabs overlapping front-to-back; tally marks. Wide low engines buried under the rear slab, red-orange plume. Never: thin struts, fragile fins, glass.

### Ool drift-craft — Ool
*Nothing should hurry.* Ool are floating gas-sac beings; their ships **hang from buoyancy sacs**: one or more large pale gas envelopes (dome-shaded) with the small gondola slung beneath or behind, trailing ribbons and a breathing-harness frame. `ool-mist` sacs, thin `steel` harness, soft `coolant-teal` lamps. Long trailing ribbon-vanes at the rear instead of fins. Engines are small and apologetic; pale lavender plume. Never: armour, aggressive angles, compact dense masses.

### Nimbri wing-yards — Nimbri
*A ship is a song you fly inside.* Nimbri are small avian gliders, couriers and archivists; their ships have **fanned feather-fins** — overlapping tapered vanes spreading from a slim body like a spread wing or tail fan — and a crest. `nimbri-plume` feathers graded dark-root to light-tip over a light `vela-alloy` body. Each vane is distinct; antenna quills. A single engine in the tail fan, warm gold plume. Never: boxes, heavy plating, blunt noses.

### Morrow quiet-hulls — Morrow
*Be the gap between the stars.* Morrow are nocturnal burrowers who prize privacy; their ships are **low crescents and folded shapes** with almost no highlights: the silhouette is seen as an absence. `morrow-dusk` with the fewest possible light pixels; two small reflective eye-lights (`steel` high tone) and nothing else. Smooth unbroken upper surface, baffled intakes. Hidden engines; dim violet plume. Never: bright accents, antennae, exposed machinery.

### Pelagi tide-works — Pelagi
*A hull should be able to change its mind.* Pelagi are cephalopod people who speak in colour; their ships have a **soft mantle over ribs**: a rounded mantle body, exposed rib arches along the flanks, and trailing arm-fins. `pelagi-coral` mantle (dome-shaded) with pattern spots that would shift colour; `steel` exosuit ribs. Chromatophore spots in rows; a siphon. Propulsion is a rear siphon jet, coral-pink plume. Never: straight lines longer than a rib, bolted plates.

### Verdant Engineering — Thrum and the Verdant Accord
*Grown, then asked nicely.* Thrum are fungal colonies; their ships are **branching living structures**: a trunk that forks into fins and fronds, shell plates like bracket fungus, glowing filaments in the seams. `organic-green` body, `thrum-glow` filaments and spore lights. Asymmetry within symmetry: branches differ slightly in length. Spore-vent engines, green-gold plume. Never: straight machined edges, rivets, glass.

### Eidu pair-craft — Eidu
*Two who may disagree, travelling together.* Eidu are ribbon-bodied symbionts around small hosts; their ships are **twin hulls bound by ribbons**: two slender bodies of unequal size, joined by flowing bands that cross between them. `eidu-ribbon` bands over `vela-alloy` or `steel` bodies; the two hulls carry different accent tones. The ribbons are the structure. One engine per hull, of different sizes; green-white plume. Never: a single dominant hull, rigid trusses.

### Meridian Legacy — the ancient builders
*Not built for anyone alive.* **Interlocked rings and fractured monoliths**: pale slabs that do not quite touch, held around a core by nothing visible, with luminous seams. `meridian-pale` stone-alloy, `meridian-seam` light in every gap. Impossible geometry kept legible: gaps of exactly one or two pixels, concentric arcs. No engine; a seam at the rear brightens; blue-white plume. Never: bolts, windows, anything that explains how it works.

## Coverage of the twelve species

| Species | Tradition above | First hull (candidate) |
|---|---|---|
| Humans | Union Works, Vela Dynamics, Helix Forge, Ragline | Kestrel, Needle, Wasp, Jackal |
| Klykk | Klykk Foundries | Vow |
| Glubbi | Glubbi Fluidworks | Bloom |
| Varkuun | Varkuun yards | Palisade |
| Ool | Ool drift-craft | Jellyjar |
| Nimbri | Nimbri wing-yards | Rookery |
| Thrum | Verdant Engineering | Sporelight |
| Quor | Quor Resonance | Bell |
| Tessel | Tessel Assembly | Osprey |
| Morrow | Morrow quiet-hulls | Murmur |
| Pelagi | Pelagi tide-works | Cuttle |
| Eidu | Eidu pair-craft | Thread |
| (ancient) | Meridian Legacy | Reliquary |

The masterplan lists ten manufacturers; Varkuun, Ool, Nimbri, Morrow, Pelagi and Eidu traditions are additions made at the owner's direction (2026-11-27) and are recorded in `docs/production/DECISIONS.md`.
