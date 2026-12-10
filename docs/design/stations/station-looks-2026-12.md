# Stations: bigger, and each one its own people (M7-STATION-PAPER)

Status: **paper for the owner. Nothing is built.** No game code, content, art recipe or save changes. Sizes, shapes,
names and lines are proposals; every sketch is a composition sketch, not art. Written 2026-12-10 on branch
`m7-station-paper`. The docking system itself (approach, prompt, autopilot or by hand, berths, the 3 to 5 second entry)
and the Dock Nine pilot belong to the docking ticket and its paper, `docs/design/stations/README.md`, written in
parallel; this paper covers how all nine stations look, how big they are, where each class of ship docks and what
moves on them.

The owner, 2026-12-10:

> "We do need to make stations much larger and nuanced and detailed like I had asked you to do a while ago. Complete
> with docking sequences, etc."

Earlier (`docs/design/owner-feedback-2026-12-04.md`): docking goes approach, prompt, autopilot or by hand, then the ship
enters a specific entrance or docking connection, 3 to 5 seconds, skippable; station backdrops should have people,
drones, lights, "a little flair". Standing rule (DECISIONS 2026-12-10): things move for a practical, logical reason, "not
JPEGs that just are dragged". The owner likes the "industrial stylings" and quirky alien cultures, and the game is
70/30 tech and magic (ADR 0003).

![All nine stations at true relative size with the four ship classes](sketches/all-stations-1x.png)

*All nine at true relative size (1 px = 1 m) beside the Dominion (capital, 280), Titan (heavy, 146), Mule (medium, 84)
and Kestrel (small). Flat composition sketches, not art. Squares: small and medium berths (teal), heavy berths (ochre);
red diamonds: capital clamps; hollow diamonds: special berths; chevrons: the approach. One sheet per station, with
labels and today's sprite beside it: `sketches/<station>.png` (1x) and `sketches/<station>-2x.png`.*

## In short

- **Sizes** (longest side, 1 px = 1 m): Freeport 640, Helix Gate 608, Foundry Exchange 576, Dock Nine 520 (the pilot),
  Procession Watch 480, Crown Watch 416, Farwatch Lab 400, Crossing Customs 384, the Ninth 352 (its bubble). The
  smallest is 1.26 times the biggest capital and seven Kestrels long; the biggest is 2.3 capitals. Hubs are biggest,
  watches and labs middling, the checkpoint and the sanctum smallest. Drawn at 1x, the way ships are, not doubled.
- **Looks, one line each:**
  - **Dock Nine** (Union): the wheel, grown; a hangar mouth to the south, heavy arms east and west, a capital clamp outside.
  - **Foundry Exchange** (Klykk): three ribbed arms round the great crucible, each arm one party to the contract: pods
    in threes, heavy cradles, and the Hopper, a three-fingered claw that takes whole rocks.
  - **Freeport** (Compact): the old ore carrier as a spine through a ring of other people's hulls, fourteen free spars
    sticking out anywhere, a crane always adding a section.
  - **The Ninth** (sanctum): the same rock, tower and bubble, grown, with a hexagonal ward gate that opens to your hull's
    measured width.
  - **Crossing Customs** (Helix): a long inspection lane you fly through, scanner slits down both walls, a violet ward
    curtain at the far end.
  - **Helix Gate** (Helix): a stepped black pyramid on a north-south spine, six identical slots, four heavy bays, a
    capital slip, mirror arrays turning east and west.
  - **Crown Watch** (Union): its own look at last: a claims office bolted to a stake rock of Crown nickel, the filing
    beacon K-114 on a mast taller than the office, and shelves you can see filling.
  - **Procession Watch** (Choir): a lantern hall hung from four Ool sacs, a singing mast with Nimbri feather vanes, and
    the procession pier where ships fall in one behind the other.
  - **Farwatch Lab** (Farwatch): a garden dome in a white ring, specimen tanks, hydrophones that turn toward loud
    ships, soft cradles with no clamps.
- **Batches after the Dock Nine pilot:** 1. Crown Watch and Crossing Customs; 2. Foundry Exchange; 3. Freeport and the
  Ninth; 4. Helix Gate; 5. Procession Watch and Farwatch Lab. Estimated 1 to 2 hours of agent time per batch (about 8 to
  9 hours for all five), to be corrected by the pilot's measured time. The owner's look at each batch is the long part.
- **Layout:** Dock Nine, Freeport and Helix Gate have rocks under their new hulls; Dock Nine's start point, its first
  tutorial rock, Brrk, Mara and the three calibration buoys sit inside or against the new hull; the Ninth's bubble would
  touch mission 3.2's tow line. All are fixable by moving a few points. No sector is too small for its station.
- **Two questions for the owner** at the end: whether the hubs may be bigger than one phone screen, and whether the nine
  docked backdrops get repainted (a paid batch) or stay and get their moving life in code.

## 1. What is true today

| Station | Recipe | Drawn in game | Collision radius | Owner faction |
|---|---|---|---|---|
| Dock Nine | 96 x 96 | 2x, 192 | 92 | Belt Union |
| Foundry Exchange | 96 x 96 | 2x, 192 | 88 | Klykk Mutual |
| Freeport | 104 x 104 | 2x, 208 | 84 | Freeport Compact |
| The Ninth | 72 x 116 body | 1x, in a 176 bubble drawn in code | 88 | Sanctum keepers |
| Crossing Customs | 64 x 64 | 2x, 128 | 60 | Helix Consortium |
| Helix Gate | 112 x 112 | 2x, 224 | 104 | Helix Consortium |
| Crown Watch | Dock Nine's sprite | 2x, 192 | 80 | Belt Union |
| Procession Watch | 104 x 104 | 2x, 208 | 100 | Choir of Routes |
| Farwatch Lab | 112 x 112 | 2x, 224 | 112 | Farwatch |

Read from `art/recipes/stations/*.json` and `content/sectors.json`. Two things follow:

- **On screen, stations are 128 to 224 long**: bigger than every heavy (104 to 146) and smaller than every capital
  (210 to 280). The ship-scale paper's "Dock Nine 96" is the recipe; the game doubles it.
- **Doubled pixels.** Every station but the Ninth is drawn at 2x, so its pixels are twice the size of a ship's. Ships
  were grown by redrawing, never stretching (masterplan §07; `docs/design/ship-scale/README.md`). The new stations
  follow the same rule: drawn at 1x, at their full size, with the detail that size allows.

The phone view is 480 to 640 game pixels wide and 270 tall (`src/render/pixel-math.ts`); the big-ship view can widen
it to zoom 0.65, about 415 tall (`BIG_SHIP_VIEW`, `src/render/flight-camera.ts`). Every proposed station is taller
than the normal view; see question 1.

## 2. Sizes

| Station | Proposed | Today on screen | Growth | Capitals (280) | Kestrels | Why this size |
|---|---|---|---|---|---|---|
| **Freeport** | 640 | 208 | x3.1 | 2.3 | 13 | The Reach's one neutral harbour: every faction's ships meet here, the market is the biggest, and it grows by accretion. The biggest station. |
| **Helix Gate** | 608 | 224 | x2.7 | 2.2 | 13 | The Consortium's hub and the only capital yard in the campaign (Leviathan, Dominion). Big because Helix wants you to feel it; just smaller than the Freeport because the Freeport never stops adding. |
| **Foundry Exchange** | 576 | 192 | x3.0 | 2.1 | 12 | Cinder's exchange, where copper and iron are bought by the shipload, and the station that takes whole rocks from the Worldbreaker (269). Its intake has to dwarf a capital with a boulder in its jaws. |
| **Dock Nine** | 520 | 192 | x2.7 | 1.9 | 11 | The pilot, as briefed. The first station the player sees; a working Union market, smaller than the big trade hubs. |
| **Procession Watch** | 480 | 208 | x2.3 | 1.7 | 10 | A watch, not a market hub, but the Pale's only port during the great haul (chapter 5), with many ships at once. Long because of the singing mast and sacs; its mass is modest. |
| **Crown Watch** | 416 | 192 | x2.2 | 1.5 | 9 | An outpost: one claims office, shelves, a beacon. Smaller than Dock Nine so the Union's two stations read as hub and outpost. |
| **Farwatch Lab** | 400 | 224 | x1.8 | 1.4 | 8 | A research station with a small crew. It grows least; most of it is the dome and the ring. |
| **Crossing Customs** | 384 | 128 | x3.0 | 1.4 | 8 | A checkpoint: two walls and an office. Its length comes from the lane, long enough that a heavy fits inside with room to stop. |
| **The Ninth** | 352 (bubble) | 176 | x2.0 | 1.3 | 7 | A house on a rock. The smallest, and still a quarter bigger than any capital, so a capital waiting at its gate looks like a visitor, not a parent. |

The steps between them are even (about 5 to 10% a step), the smallest is 1.26 times the biggest capital and the biggest
is 1.8 times the smallest. By area the Freeport is 3.3 times the Ninth. Sizes are multiples of 8 so the Union and Helix
grids (4 px) fit.

## 3. Rules every station shares

- **1x pixels, north up, light from the upper left, palette ramps only, hard alpha.** Built from a generator script
  and a tracked recipe, the way the Ninth is (`tools/art/sanctum-ninth.ts`), so a 600-pixel station stays editable.
- **One people, one language.** Each station is drawn in its faction's ship language (`art/style/design-languages.md`):
  the same silhouette grammar, materials and signature details scaled up, so a ship docked there looks like it came from
  the yard next door. The Freeport is the one licensed exception (it is made of other people's hulls; see below).
- **Magic at 70/30.** Every station keeps its one clear humstone feature from R5 (the magitech notes in each recipe)
  and gains magic only where it does a job: a ward across a gate, a seam that powers a curtain, stones in joints. Magic
  is measured (`art/style/depth-and-shapes.md` §7): wherever it is shown working there is an instrument reading it.
- **Berths by class**, as in the pilot: small and medium ships go inside (a mouth, a pod, a lane, a cradle); heavies
  dock at a bay or an arm, alongside; capitals never go inside any station and take an external clamp or tether. Every
  station has at least one berth of each class, so a player who owns a capital can always dock it.
- **Every moving part has a job** (DECISIONS 2026-12-10): a door opens because a ship is coming, a crane swings because
  a section is being added, a vane turns because it is listening. Moving parts are render only (`src/render`), read the
  sector, the time and existing flags, and change no game state.
- **Reduce motion:** every station holds a still pose with its lights on; nothing turns, swings, breathes or sweeps.
  Docking under Reduce motion is a cut to the berth with a short hold, no camera move.
- **Docking keeps the shared rule:** 3 to 5 seconds, skippable, ending at a named berth. What follows is only flavour
  inside that window. A hail plays on the first docking of a visit; after that the station shows, it does not tell.
- **Signs are short.** At 1 px = 1 m a painted letter is 3 to 5 px tall, so a sign the player can read in flight is a
  number or a word. Longer signs live in the docked backdrop.

## 4. The nine stations

### 4.1 Dock Nine (Belt Union, Anchor): the pilot, 520

- **Who and why:** the Union's last working market in Anchor. Repairs, a starter hangar, Brrk's shop, Mara's mooring.
  Where the game starts (1.1 to 1.3) and where early tows end. It says what the Union is: frontier industry "built to
  be repaired with a wrench by someone tired", there to keep independents working.
- **Silhouette and parts:** being drawn by the docking ticket. As briefed: the wheel (habitat ring on spokes) grown to
  about 520, the humstone core in its clamp ring at the hub, small and medium ships into a hangar mouth, heavies at a
  bay or arm, capitals at an external clamp. The sketch here only shows that brief at size. Union Works language:
  square sections on the 4-px grid, ochre over steel, hazard bands on the widest members, standard thruster bells as
  station-keeping jets, a red registration lamp. Ramps: `industrial-ochre`, `steel`, `coolant-teal` glass, `space-navy`,
  `hazard-red`, `magic-violet` for the core.
- **Offered to the pilot, take or leave:** berth names Bay 1 to 4 (hangar), East Arm and West Arm (heavy), Heavy Lift
  (capital clamp); the stencil `DOCK 9` over the mouth; PIP reads the berth (Appendix A).
- **Watch out:** Crown Watch uses Dock Nine's sprite (`station.union.dock-nine`). When the pilot redraws it, Crown
  Watch becomes a 520 wheel too unless it keeps a frozen copy of today's sprite until batch 1.

### 4.2 Foundry Exchange (Klykk Mutual, Cinder): 576

- **Who and why:** the Klykk Mutual's exchange, where Cinder's copper and iron are bought by the shipload; Tikk-of-Two's
  crucible office and the great crucible; Zekk-of-Nine's arbitration. Chapter 2 (2.2, the Ember Run) and back in later
  chapters for contracts and claims. It says what the Klykk are: a contract made of joints. Every member is counted,
  jointed and can be unbolted and repaid; nothing is one smooth piece; everything comes in threes.
- **Silhouette:** three-fold. A hexagonal core under a glass dome with the crucible glowing in it, three long ribbed
  arms at north, east-south-east and west-south-west, brass joints with humstones set in them (the way Klykk ships carry
  stones), and brass braces in a triangle between the arms. The south, between two arms, is the open apron. Unmistakable
  at a glance: a three-pointed star with a fire in the middle.
- **Each arm is a separate party:** north arm, the heavy cradles and the capital clamp; east arm, the rock intake and
  crusher; west arm, the pods. Klykk would build it that way (three parties, three arms), and it tells the player where
  to go by shape.
- **Ramps:** `klykk-brass` ribs and joints, dark `steel` arms, `coolant-teal` dome glass, `exhaust` for the crucible,
  `ragline-rust` for the crusher's heat-scarred block, `industrial-ochre` amber lamps, `magic-violet` stones.
- **Berths:**
  - Small and medium: **nine hex pods in threes** on the west arm (three pairs along it, three at the tip). Each pod
    has a three-fingered manipulator and an amber lamp like an eye.
  - Heavy: **three cradles** along the north arm.
  - Capital: **the Third Arm**, a three-fingered clamp at the north tip that reaches out and takes the ship by the nose.
  - Special: **the Hopper**, a three-fingered claw at the east arm's tip sized for a boulder, where the Worldbreaker hands
    over a whole rock (`docs/design/worldbreaker-rock-capture-2026-12.md` §4.6: "a station cannot fit a capital, so the
    rock crosses the gap on its own"). The rock drifts into the claw, the fingers close, it turns into the crusher, and
    ore chunks run down the arm's conveyor to the crucible.
- **Moving parts:**

| Part | What it does | Why | Reduce motion |
|---|---|---|---|
| Klykk tugs | three small three-armed tugs meet ships on the apron and push them into a pod | the pods are tight, and a push is a favour: the station opens an account with you | parked at their pods |
| Crucible glow | brightens and throws sparks on each pour, then dims | a pour every so often; the brightest light shows the exchange is working | steady glow |
| Hopper and conveyor | fingers close on a delivered rock, chunks run down the arm | the ore visibly goes to the crucible | claw shown closed or open, no chunks |
| Pod manipulators | the three fingers open as a ship comes and close on it | they are the berth's clamp | shown closed |
| Lamps in threes | amber lamps blink in counts of three | Klykk count; a pod's count tells you if it is free | steady |
| Tally board on the core | a glyph number ticks up after each pour | Klykk show every account | a still number |

- **Docking feel:** two or three tugs come out to the apron, take hold with their arms and push you into the pod while
  the translator reports the favour. Capitals get no tugs: the Third Arm swings out and takes the nose.
- **Words:** pods numbered by arm and pod (`2-1`, `2-2`, `2-3`), cradles 1 to 3, the Third Arm, the Hopper; Clicktrade
  glyph signs with Basic numbers beside them (the glyph font exists from M6-ART-WORLD).

### 4.3 Freeport (Freeport Compact, the Drift): 640

- **Who and why:** the Compact's neutral harbour, "a ring of borrowed hulls round an ore carrier that never left.
  Anyone may dock, nobody asks where the cargo came from." Sorrel Vane's harbour office, Vess Nine's salvage board, the
  mast that caught the Meridian handshake. Chapter 3 (3.1 passage and registration, 3.3 the credentials) and the trade
  crossroads after. It says the Compact's one true rule: the lane stays open to anyone.
- **Silhouette:** the old ore carrier as a long spine running north to south, longer than anything else in the game;
  round it a ring welded together from other people's hull sections (Union ochre, Vela white, Ragline rust, Klykk brass,
  Helix gunmetal, a Pelagi coral piece, plain steel), uneven in radius, one stretch still scaffolding; a Glubbi tank and a
  Klykk pod bolted on; fourteen mooring spars sticking out at irregular angles and lengths, each with a lamp at its tip;
  a salvage crane holding a cut hull section over the scaffold gap. The carrier's open ore hold is the market, lit with
  strings of lamps. Unmistakable: the only station that is not symmetric in any way, and the only one in every colour.
- **The licensed exception:** no ship language may borrow another's signature shape. The Freeport does, on purpose,
  because its sections really are other people's hulls. Each borrowed section keeps its maker's language so the theft
  is legible (the Ragline rule, `design-languages.md`).
- **Ramps:** `industrial-ochre` and `steel` for the carrier; the ring in `vela-alloy`, `ragline-rust`, `klykk-brass`,
  `helix-gunmetal`, `pelagi-coral`, `steel`; `coolant-teal` for the Glubbi tank and the dome; `magic-violet` for the bank
  of three humstone cells on the spine (kept from R5).
- **Berths:**
  - Small and medium: **fourteen free spars**, first come first served. You tie up to whichever is free, so the berth
    is different most visits. A line goes from the spar to your hull; you do not go inside.
  - Heavy: **two hold doors** on the carrier's flanks (Port Hold and Starboard Hold).
  - Capital: **the Yoke**, the carrier's old towing yoke at the bow, and the stern bollards.
- **Moving parts:**

| Part | What it does | Why | Reduce motion |
|---|---|---|---|
| Salvage crane | swings a cut hull section into the scaffold gap, sparks at the seam | the ring is always being extended | parked, holding the section |
| Free-spar lamp | the free spar nearest you lights as you approach | it is the harbour's only berth assignment | lit, no blink |
| Mooring lines | a line snaps across to a ship that ties up and ripples when it pulls tight | that is how you dock here | a straight line |
| Mast dish | turns to face whichever gate a ship last came through | it reads handshakes and news from the lanes | still |
| Glubbi tank | bubbles rise in the teal glass | a Glubbi broker lives in it | still |
| Market lamps | strings of lamps, some flickering, "lamps that never go out" (Sorrel) | the market runs all hours | steady |
| Traffic | ships leave and arrive at the spars, cutting across the apron | the free berths are busy | ships at rest |

- **Docking feel:** chaotic and friendly. No assigned slot: the nearest free spar lights, someone else's ship may pull
  out across your path, and you come to rest beside a spar on a line, not inside anything.
- **Words:** spars painted in mismatched stencils, each in the style of the section it hangs from; Spar 4 is a painted
  number on an empty bracket (Sorrel: "there is no rule four, but people feel better with four"). Sorrel's hail
  (Appendix A).

### 4.4 The Ninth (sigil sanctum, Glass Shoal): 352 bubble

- **Who and why:** the first sigil sanctum (M7-SANCTUM-01): a reference rock with an old poet's tower on it, taken over
  by tuners, kept by Held-Chord, a Quor. Sells the four basic sigils. Chapter 3 (charted in 3.2). It says what magic
  is now: measured engineering, with the old poetry kept only as a name.
- **Silhouette:** the owner-approved concept, grown: the rock about 150 across with humstone veins and Quor spires; the
  stone tower standing out side-on, about 90 tall, slate cone, orb dormer, door; the tuners' scaffold with screens and a
  mast lamp; the steel gimbal ring (about 320 across) that does not turn; the bubble at 352. New: the **ward gate**,
  a steel hexagon through the bottom of the bubble (the hexagon is the ward shape, ADR 0003) with a violet ward across it.
- **Ramps:** as the recipe: `silicate-rock`, `belt-rock` stone, `steel`, `coolant-teal` screens, `quor-violet` spires,
  `magic-violet` veins and bubble, one `magic-prism` glint, `hazard-red` mast lamp.
- **Berths:**
  - Small and medium: **through the ward gate** to the collar's inner landing, which does not turn with the rock.
  - Heavy and capital: **the outer clamp face** of the gate, outside the bubble. A capital waiting there is smaller
    than the bubble it is visiting.
- **Moving parts:**

| Part | What it does | Why | Reduce motion |
|---|---|---|---|
| Ward gate aperture | a hexagonal hole opens in the ward to your hull's measured width plus a margin, then closes behind you | the bubble keeps the dust out; it opens only as wide as needed | shown open while docking, closed otherwise |
| Aperture readout | the width in metres beside the gate | magic is measured | static number |
| Rock and tower | turn once a minute, as built | the reference pitch is read at a fixed spin | upright still (as built) |
| Gimbal ring | stays put | it holds the spin to its period | as built |
| Bubble ripple | a ripple where the ship passes the ward | as built (`ward-ripple.ts`) | one flash ring |

- **Docking feel:** quiet and exact. Held-Chord greets you by how your hull rings (the shipped hail, kept), the gate
  opens to a measured width, one clean tuning tone as you cross the ward (the R6 humstone scale).
- **Words:** the tower's carved name, SPIRE OF THE NINTH RESONANCE, with every word but NINTH chiselled off, seen in the
  docked backdrop (the codex: the tuners kept "one word of the name"). Readouts: `APERTURE 46 M`, `PERIOD 61 S`,
  `PITCH 432 HZ` (the sanctum paper's numbers).

### 4.5 Crossing Customs (Helix Consortium, Narrow Crossing): 384

- **Who and why:** Kepler's front door. "Helix Security owns the corridor. Toll pylons, a customs post and corvettes
  that read every transponder before they say hello." Inspector Ilse Varga. Chapter 4 (entering Kepler; the convoy file
  that closes in 4.3). It says what Helix is: a product and a threat. Control of standards made into a building.
- **Silhouette:** a long **inspection lane**: two parallel gunmetal walls, 384 long, running east to west along the
  corridor (the corridor's gates are east and west), 120 apart inside, with white scanner slits down both inner faces
  and red beacons at the four tips. The stepped customs block sits on the north wall: Varga's office window lit amber,
  a humstone bar in gunmetal clamps under it, sensor fins. A violet **ward curtain** across the east end. Unmistakable:
  the only station you fly through.
- **Ramps:** `helix-gunmetal`, `klykk-brass` amber status strips, `vela-alloy` white slits, `hazard-red` beacons,
  `industrial-ochre` the office window, `magic-violet` the bar and curtain.
- **Berths:**
  - Small, medium and heavy: **the inspection berth** in the middle of the lane, one ship at a time. Two holding marks
    outside the west mouth are the queue.
  - Capital: **the inspection boom**, an external clamp along the south wall's outside, with a long scanning arm that
    runs the length of the hull.
- **Moving parts:**

| Part | What it does | Why | Reduce motion |
|---|---|---|---|
| Scanner slits | light in sequence along the walls as a ship passes | they read the hull section by section | a still line of lit slits |
| Scan bar | a white bar sweeps your hull nose to tail at the berth, with a measured length bracket | customs logs your length and transponder | the bracket and readout, no sweep |
| Ward curtain | drops (fades) when your scan clears, rises after you | nobody leaves the lane unlogged | shown down when docked |
| Inspection boom | runs along a capital's hull | a capital cannot enter the lane | parked |
| Office window | the coffee machine's red fault lamp blinks | "I have a stamp and a coffee machine, and only one of them works" | lit, no blink |
| Corvettes | existing patrol traffic, holding off the lane ends | they read transponders | at rest |

- **Docking feel:** the inspection scan. You drift into the lane, stop on the marks, the bar sweeps you with your
  length and transponder read out, Varga reads her checklist, the curtain drops. Same 3 to 5 seconds; nothing about
  the rules changes.
- **Words:** `CUSTOMS`, `HOLD FOR SCAN` on the walls, `LANE` at the mouths; Varga's checklist hail (Appendix A).

### 4.6 Helix Gate (Helix Consortium, Kepler): 608

- **Who and why:** the Consortium's hub, "a stepped black-and-amber exchange beside the dead Meridian ring it is named
  after, mirror arrays turning in the beige light of the ring giant. Everything here is for sale, at the listed price."
  Director Sable Rook. Chapter 4 (the dispute, the permit, the restricted list) and chapter 5 (the comet patent). Sells
  the Leviathan and Dominion: the campaign's capital yard. It says Helix: power, standards, a threat polished to a
  shine.
- **Silhouette:** a stepped pyramid seen from above, four chamfered octagonal tiers getting lighter toward the top,
  the humstone seam ring round the core; an armoured spine north to south ending in two long piers lit white at the
  ends; turret hardpoints on the diagonals; trusses east and west carrying big mirror arrays. Exactly symmetric, no
  curves, no visible repairs (Helix Forge language). Unmistakable: the black cross with two white panels.
- **Ramps:** `helix-gunmetal` tiers (tone 1 outside to 4 at the top), `klykk-brass` amber strips, `vela-alloy` mirrors
  and pier lights, `magic-violet` seam ring and spine slits, `hazard-red` clamp heads.
- **Berths:**
  - Small and medium: **six identical slots** on the south pier, three a side, numbered S1 to S6.
  - Heavy: **four bays** on the north pier, N1 to N4.
  - Capital: **two slips** at the north pier's tip (Slip A and Slip B), clamp gantries reaching out a side each; one
    usually has a Leviathan on it for sale.
- **Moving parts:**

| Part | What it does | Why | Reduce motion |
|---|---|---|---|
| Mirror arrays | turn slowly to keep facing the ring giant's light | they feed the fabs with light | still |
| Slot doors | the assigned slot's door slides open exactly as you arrive, shuts behind you | queue discipline; one ship per slot | shown open when docked |
| Status strips | amber lights run along the pier toward your slot | your place in the queue | lit, no run |
| Diagonal turrets | track ships the Consortium has flagged; otherwise sit level | security | still |
| Seam ring | a steady measured pulse | it is the station's draw, read by a gauge | steady |
| Capital slip | welding sparks on the hull being built | Helix builds capitals here | no sparks |

- **Docking feel:** an airport gate. A slot number on approach, a straight line of guide lights, the door opens on the
  frame you arrive. Precise and cold.
- **Words:** `HELIX GATE` on the spine; slot and bay codes; `SLIP A` and `SLIP B`; the berth board's line (Appendix A).

### 4.7 Crown Watch (Belt Union, Ore Crown): 416, its own look at last

- **Who and why:** the Union claims office in the Ore Crown dispute, Oriel Banda's post. "We buy nickel off
  independent miners at a fair price ... and we keep the filing beacon lit. If it goes dark for a full day, Helix files
  a lapse." Chapter 4 (4.1 the dispute, 4.2 the supply line onto "shelves that have been empty for three years", 4.3
  the hearing). Today it reuses Dock Nine's sprite. It says the Union's other side: stubborn, patient, papers in order.
- **Silhouette:** Union Works language, but not a wheel: an angular outpost. A blockhouse claims office with a hazard
  band, bolted with struts to a **stake rock**, a boulder of Crown nickel the station is anchored to (under the Union
  charter a claim belongs to whoever works it; this is the one piece of the Crown the Union has worked). A lattice mast
  taller than the office carrying the **filing beacon**, painted `K-114`. An outrigger of cargo cages to the east (the
  shelves), a small tank farm to the west, a short hangar to the south. Unmistakable: a red lamp on a tall mast over a
  box on a rock.
- **Ramps:** `industrial-ochre`, `steel`, `belt-rock` nickel (the Ore Crown's brown), `hazard-red` beacon,
  `coolant-teal` fuel tanks.
- **Berths:**
  - Small and medium: **two hangar bays** (Bay 1 and 2), for miners selling nickel.
  - Heavy: **the shelf berth**, a cradle at the end of the cage outrigger (the 4.2 supply haulers).
  - Capital: **the far clamp**, a gantry past the tank farm on the west side.
- **Moving parts:**

| Part | What it does | Why | Reduce motion |
|---|---|---|---|
| Filing beacon | blinks a slow, fixed filing rhythm | if it goes dark a full day, Helix files a lapse | lit, no blink |
| Beacon after the dispute | switches to a plain slow blink once the dispute is settled (reads the chapter 4 state the game already keeps) | "my beacon is just a beacon again" | lit |
| Shelves | the cages are dark and empty before 4.2 is done, lit and full of crates after (reads mission 4.2's state) | the supply line visibly arrives | as the mission state says, still |
| Fuel hoses | swing to a ship at the tank farm | they sell fuel | still |
| Helix watcher | an existing Helix patrol holding off at a distance | Helix watches the claim | at rest |

- **Docking feel:** slower and papered: the office window lights, Banda logs you, a stamp sounds as the clamps close.
- **Words:** `CROWN WATCH` and `UNION CLAIMS` on the office, `K-114` on the beacon, Bay 1 and 2; Banda's hail
  (Appendix A).

### 4.8 Procession Watch (Choir of Routes, Pale): 480

- **Who and why:** the Choir's comet watch, at the edge of the Procession's coma: "The Choir of Routes keeps its comet
  watch here, and sings the lanes home." Rill (beacon keeper), Auntie Ool (route-reader for the Watch), the manifest
  for the great haul. Chapter 5 (5.1 and 5.2) and the road to Nacre. It says what the Choir does: keeps navigation
  archives and beacon songs; a song is a heading.
- **Silhouette:** a round lantern hall with a ring of teal windows and a big humstone heart, hung from four pale
  buoyancy sacs on harness struts (the Ool way), with ribbon vanes trailing from the lower sacs; a docking ring with six
  short piers, each cut with the Choir's flight sigil; a tall **singing mast** north with horn-like resonators and a fan
  of Nimbri feather vanes under a cyan lamp; a frosted comet-watch telescope on a boom to the south-east; and the long
  **procession pier** to the south. Unmistakable: four balloons and a feathered mast.
- **Ramps:** `ool-mist` sacs and ribbons, `meridian-pale` hall and telescope, `steel` harness and piers,
  `coolant-teal` windows, `nimbri-plume` vanes, `tessel-trace` cyan lamp, `vela-alloy` resonators, `magic-violet` heart.
- **Berths:**
  - Small and medium: **six blessed piers** round the ring (Pier 1 to 6).
  - Heavy: **the procession pier**, berths in a row, one behind the other.
  - Capital: **the long line**, a tether clamp hung from the north-east sac, so a capital rides at anchor beside the
    hall the way an Ool ship hangs from its sac.
  - Special: the procession itself. Ships waiting to dock fall in behind each other on the pier's line, and the Watch
    sings each one in.
- **Moving parts:**

| Part | What it does | Why | Reduce motion |
|---|---|---|---|
| Sacs | breathe slowly, a little out of step | they trim buoyancy to hold the hall level in the comet's outflow | still |
| Ribbon vanes | ripple and lean with the tail | they read the tail's direction for the route charts | still, hanging |
| Mast lamp | pulses in note patterns | beacons sing headings | steady |
| Feather vanes | fan open when the mast sings | they shape the song's direction | open, still |
| Pier sigil | lights as a ship passes it | the Choir blesses each pier it uses | lit |
| Telescope | turns slowly to follow the comet | it is a comet watch | still |
| Windows | small Nimbri silhouettes cross the teal windows | people work here | empty lit windows |

- **Docking feel:** a hymn that is really a heading. Rill sings your pier and your place in line over the pier beacon;
  each pier's sigil lights as you pass; you come in behind the ship ahead.
- **Words:** `PROCESSION WATCH`, the flight sigil (a square stood on its point) on each pier, pier numbers; Rill's
  sung hail (Appendix A).

### 4.9 Farwatch Lab (Farwatch, Nacre): 400

- **Who and why:** Farwatch's research station at the edge of Nacre's gas shell, among observation buoys. Dr Lian
  Quill. Chapter 6 (6.1 the distress call, the Glassmother, the way to the Silent Vault). It says Farwatch: study before
  you act; Farwatch does not kill what it studies.
- **Silhouette:** a glass greenhouse dome over a living garden at the hub; a white habitat ring with warm windows on
  four spokes; five specimen tanks on struts round the rim (the north one holds the humstone sample under study); an
  observation telescope on a boom to the north-east; two hydrophone vane arrays to the west; a short docking arm to
  the south with **soft cradles**. Unmistakable: a green dome in a white ring with glowing jars round it.
- **Ramps:** `vela-alloy` ring and arm, `coolant-teal` glass, `organic-green` garden and padding, `eidu-ribbon` tanks and
  hydrophones, `industrial-ochre` windows, `magic-violet` sample tank.
- **Berths:**
  - Small and medium: **four soft cradles** on the docking arm, padded and with no clamps.
  - Heavy: **the padded bay** on the south-east of the ring.
  - Capital: **the standoff**, a tether to a buoy a quiet distance off the arm, so a capital's engines stay away from
    the hydrophones and the reef.
- **Moving parts:**

| Part | What it does | Why | Reduce motion |
|---|---|---|---|
| Hydrophone vanes | turn toward the loudest ship near the lab | they listen; you see that you are noisy | still |
| Garden | fronds sway in the dome | the air circulation fans | still |
| Specimen tanks | glow and bubble | living samples | steady glow |
| Telescope | tracks the ribbon of living light | it watches the gas shell | still |
| Soft cradles | close round a ship without a clamp | clamps are loud | shown closed |
| Buoys | blink | they are the observation buoys | steady |

- **Docking feel:** quiet. Quill asks for engines to idle, the hydrophones swing toward you, the cradle closes with a
  soft thump instead of a clamp's clang.
- **Words:** `FARWATCH`, `QUIET APPROACH` on the arm, Cradle 1 to 4; Quill's hail (Appendix A).

## 5. Layout impact (read from `content/sectors.json`, `content/missions.json` and the rock generator)

Read on this branch with a scratch script: the station's proposed half-size as its new hull radius (a rough circle;
the real collision is the docking ticket's), the generated rocks from `generateSectorRocks`, and every fixed point
within 1,300 of the station.

| Station | New radius | What is in the way | What would move | Fits? |
|---|---|---|---|---|
| Dock Nine (0, -80) | 260 | the new-game start (0, 55) is inside the hull; the first tutorial rock, a fixed medium ferrite at (170, 20), is inside; generated `asteroid.311` (large) overlaps by 27; Brrk (-230, 110) and Mara (170, 210) are 18 and 50 off the hull and inside the dock reach; the three calibration buoys of 1.1 at (210, 150), (-30, 300), (-330, 260) touch the hull | the start to the south apron; the tutorial rock out past the hull on the same bearing; Brrk further south-west (the mission text says "south-west of the station"), Mara out; the buoys scaled out from the station; `asteroid.311` dropped | yes (the pilot's job) |
| Foundry Exchange (0, -120) | 288 | generated `asteroid.209` (large) 42 off the hull, due south on the apron | that rock dropped; Tikk (380, 220) is 200 clear | yes |
| Freeport (0, -80) | 320 | generated `asteroid.139` (large) inside the hull, south-south-east; Sorrel (-340, 120) and Vess (360, 90) about 50 off the hull, inside the dock reach | the rock dropped; Sorrel and Vess out to about 450 (or moored at spars, which suits the station) | yes |
| The Ninth (-700, -2200) | 176 | the bubble's edge would be 4 px from the straight line between the Shoal's gate and the Dazzle, the tow route of mission 3.2 (the sanctum paper put the Ninth 180 from it); `asteroid.604` 62 off | move the Ninth 200 south to (-700, -2000): no rock within 120 of the bubble, 374 from the tow line; `tests/integration/sanctum.test.ts` pins its place and is updated with it | yes, after the move |
| Crossing Customs (0, 240) | 192 | nothing within 1,300 but Varga (-340, 460, 195 clear) and the convoy's first waypoint (520, 160, 330 clear) | nothing; turn the lane east to west along the corridor, so the convoy leaves from its east mouth | yes |
| Helix Gate (300, 0) | 304 | generated `asteroid.154` (medium) inside the hull, north-east; `asteroid.066` (small) on the south apron; `asteroid.160` 66 off | the two rocks dropped; Rook (-520, 380) 600 clear | yes |
| Crown Watch (-2600, 2000) | 208 | rocks 130 and more off; Banda and Ivo 285 and 295 clear; 2,000 from the south edge | nothing | yes |
| Procession Watch (-600, 300) | 240 | nothing within 1,100; Auntie Ool and Rill 400 clear | nothing | yes |
| Farwatch Lab (-500, -200) | 200 | nothing within 1,100; Quill 600 clear | nothing (the capital standoff buoy, about 240 south of the centre, is clear water) | yes |

No sector is too small: the nearest sector edge to any station is 1,800 (the Ninth, north) and the edge band is 400
deep. Gates are all 2,000 or more away, so the traffic lanes to the gates keep working.

**One trap for whoever builds it.** The rock generator keeps a station's old 1x footprint (`collisionRadius / scale` in
`src/domain/new-game.ts`) so that every field stays where it was: rocks are named by the order they are placed, and
saves, missions and tests name them. A station drawn at 1x with a radius of 260 would make the generator skip more
rocks and rename every rock after the first skip. The safe way: keep the generator's old footprint as a fixed number
per station, and drop the few rocks that fall under a new hull after generation (the ids of the others do not change).
Saves that already hold those rocks need the same drop when they load. The docking ticket owns this; it is listed here
so nothing is missed.

## 6. Build order and batches

Each batch is one agent run: a generator script and recipe per station at 1x, its berths and moving parts, the layout
moves above, tests updated, `art:compile`, `check`, `build`, a capture in the game, and a before and after sheet for
the owner. The Dock Nine pilot (the docking ticket) comes first and sets the pattern.

| Batch | Stations | Why together, why here | Estimate |
|---|---|---|---|
| 1 | **Crown Watch**, **Crossing Customs** | Crown Watch first: it shares Dock Nine's sprite today and the Union language the pilot has just set; Customs is the smallest and brings the one new berth type (the lane). Both chapter 4, both small. | 1.5 to 2 h |
| 2 | **Foundry Exchange** | Big, three-fold, and two new moving behaviours (tugs, the Hopper with the Worldbreaker hand-over). Chapter 2, the next port the player meets. | 1.5 to 2 h |
| 3 | **Freeport**, **the Ninth** | Both in the Drift (chapter 3). The Freeport's free spars and accretion; the Ninth is mostly built, so it is the gate, the growth and the move off the tow line. | 1.5 to 2 h |
| 4 | **Helix Gate** | Big but regular: symmetric, so much of it is mirrored; the capital slips. | 1 to 1.5 h |
| 5 | **Procession Watch**, **Farwatch Lab** | The late, softer stations (chapters 5 and 6), sacs and ribbons, a dome and tanks. | 1.5 to 2 h |

**How long it really takes** (in the style of `docs/design/ship-scale/README.md`). These are agent-time estimates, not
human drawing hours. Measured on this project: a ship-life batch of 12 hulls took about 40 minutes and 10 hulls about 48;
redrawing a hull bigger runs about three hulls an hour. A station is a generated recipe several times a heavy hull's
area plus berths and render work, so about three heavy hulls' worth: roughly 45 minutes to an hour and a half each.
That makes the five batches about 8 to 9 hours of agent time, two at a time side by side where they do not touch the
same files (all nine stations live in `content/sectors.json`, so those edits are merged one batch at a time). These
are estimates until the Dock Nine pilot gives a measured time; replace them with it. The real time is the owner's look
at each batch and any redo it asks for. This paper took about 25 minutes of wall-clock agent time, sketches and checks included.

## 7. Questions for the owner

1. **Should the biggest stations be bigger than one phone screen?** At 520 to 640 pixels long, Dock Nine, the Foundry,
   Helix Gate and the Freeport are wider than the phone's view and about twice its height, even with the view widened
   as far as it goes for capitals. You would fly along them and see part at a time, and the docking sequence would frame
   your berth rather than the whole station. The smaller stations (Customs, the Ninth, Farwatch, Crown Watch) would
   nearly fit when the view widens. *Suggested answer: yes. Hubs feel like places when they outgrow the screen; the
   docking camera widens as far as it already can for capitals and frames the berth.*
2. **Should the nine docked backdrops be repainted to match the new stations?** The paintings behind the docked screens
   (PixelLab, M6-ART-WORLD) were made for today's stations. Repainting them is a paid PixelLab batch. *Suggested
   answer: not now. Keep the nine paintings and give them the moving life you asked for (people, drones, lights) in
   code; after the new outsides are approved, repaint only the ones that contradict their station, as one small batch
   with a cap you set.*

Everything else went with the lead's pick and can be overruled: the sizes in §2; 1x pixels for every station; the berth
plans; Crown Watch's own look (a claims office on a stake rock); the Freeport as the one station allowed to borrow other
languages; moving the Ninth 200 south; the batch order.

## Appendix A: the words (narrative-writing skill, drafts)

All drafts, nothing applied to content. No em dashes. Lines go to the owner before any content change (A40).

**Scene architecture.** Purpose: during a 3 to 5 second docking, tell the player which berth they are going to (layer
A, mostly carried by the picture and the berth name), and let the station's people be themselves for one line (layer
C). Budget: a hail, 4 to 25 words. Plays on the first docking of a visit; a skipped sequence shows the line as a toast.

**Speakers and cards** (loaded: `narrative/style/house-voice.md`, `character-voices.md`, `cards-factions.md`,
`cards-reach.md`, `cards-klykk.md`, `species-cards.md`). Each line uses a speaker who already has a card and already
talks to the player at that station. Stations without such a speaker get no voice: Dock Nine uses PIP (the ship's own
voice), Helix Gate uses a printed berth board. No new card was needed.

| Station | Speaker (card) | Line | Words |
|---|---|---|---|
| Dock Nine (offered to the pilot) | PIP | "Bay four. Clamp inspection signed 'fine, probably'. I am docking us anyway." | 12 |
| Foundry Exchange, tugs | the translator | "[TRANSLATOR: TUG CREW HAS PUSHED YOU. A DEBT IS OPEN. THEY SEEM PLEASED.]" | 13 |
| Foundry Exchange, the Hopper | the translator | "[TRANSLATOR: INTAKE CREW WILL WEIGH YOUR ROCK THREE TIMES. ONCE PER ARM.]" | 12 |
| Freeport | Sorrel Vane | "Harbour office. Spar eleven is free. Mind the Klykk pod; it is newer than the chart." | 16 |
| The Ninth | Held-Chord | "Your hull rings low, a little flat at the stern. Come in. Mind the step." (shipped, kept word for word) | 15 |
| Crossing Customs | Inspector Varga | "Crossing Customs. Hold still in the lane. Length: logged. Transponder: read. Coffee: pending." | 13 |
| Helix Gate | berth board (plain UI) | "Slot 6. Docking is free. Everything past the door has a price." | 11 |
| Crown Watch | Oriel Banda | "Crown Watch, Union claims office. Bay two. Your arrival is logged, dated and, I am pleased to say, stapled." | 18 |
| Procession Watch | Rill (sung) | "(Sung, on the pier beacon.) / South pier, slow, and keep to the line, / the ship in front, then you, and you're fine." | 22 |
| Procession Watch, after | Rill | "That one's free. The catchy ones cost." | 7 |
| Farwatch Lab | Dr Lian Quill | "Farwatch Lab. Cradle two. Engines to idle, please. The hydrophones are listening, and so is the reef." | 17 |

Signs and berth names are in each station's section (§4): numbers and one or two words, the station's own register
(Union stencils, Klykk counts, Compact mismatched paint, Helix codes, Choir sigils).

**Jokes listed:** PIP's "fine, probably" (his card: trusts the previous owner's scribbles); the open debt that pleases
the tugs (Klykk: a debt is closeness); weighing three times, once per arm; the Klykk pod newer than the chart (the
Freeport keeps growing); "Mind the step" on a spinning rock (shipped); "Coffee: pending" (Varga's broken machine, and
her shipped "Pending is not the same as forgotten"); "Everything past the door has a price" (Helix sells everything at
the listed price); "stapled" (Banda's small joys); "The catchy ones cost" (Rill sells jingles, "get famous first"); the
reef listening (Quill's "it has been studying us"); Spar 4 on an empty bracket; NINTH left on the tower.

**Diagnosis.** First drafts and what changed:
- Helix board, first draft: "Your berth is complimentary. The air is itemised." Cut: it claims a fee the game does not
  charge (a false UI claim), and it is corporate register in a board's mouth that belongs to Rook (T18). Rebuilt on a
  true fact: docking costs nothing.
- Rill, first draft rhymed "come in on the hum" with nothing the player can act on (T16). Rebuilt so the sung lines
  carry the heading and the queue, her card's "beacons sing headings".
- Quill, first draft: "the hydrophones hear everything, including what you said about the last cradle" (T26, she
  cannot know it). Cut.
- Translator: "THEY SEEM PLEASED" keeps a soft-flag word (seem, T12) on purpose: its card is certain about subtitles and
  uncertain about everything else.
- Watched and clear: T04 (no "not X, but Y"), T06 (no mirrored pairs), T20 (callbacks are to the speaker's own shipped
  lines, not echoes of the player), T23 (seven different humour modes: readings, form letters, harbour clerk, pitch,
  checklist, staples, showbusiness, understatement), T33 (each berth name has a job: the Third Arm is the arm a human
  lacks when Klykk swear on three; the Hopper is Tikk's own word).

**Release check:** no em dashes; no `{tokens}` or `[[REFERENCES]]` needed (no buttons named); every line within the
hail budget; facts checked against content (Varga's coffee machine and "pending", Banda's office line and staples,
Sorrel's rule four, the reef near the Lab in `quill-farwatch-lab.json`, Held-Chord's shipped hail, docking has no fee in
`src/domain`).

**Pass checklist:** cards loaded, done; scene packet and context verified, done; purpose and layer A, done; jokes
listed, done; diagnosis with codes, done; surgical revision, done (Held-Chord's shipped line kept word for word);
automated release check, done by hand (no em dashes in this file's lines); ids and links untouched, not applicable
(nothing applied); per-scene rubric, skipped (one-line hails, no scene to score); fit in the real box, not possible yet
(no docking hail box exists); owner review, pending; voicing, on hold (voices wait for the owner's sign-off).

## Appendix B: how the pictures were made

`node tools/art/station-sketches.ts` (a design tool, not run by any npm script) writes `docs/design/stations/sketches/`:
one sheet per station at 1x and 2x and the all-stations sheet at 1x. Stations are drawn from plain shapes (discs, rings,
boxes, lines, polygons) in palette colours with a one-pixel `space-navy` outline: composition only, no shading pass,
not candidate art and not for the atlas. Today's station sprites and the four hulls are their candidate recipes,
rasterised unchanged; today's stations are shown doubled, as the game draws them. The Ninth's "today" is its body at 1x
inside the 176 bubble the game draws in code.

## Not verified

- No station was built or seen in the game; sizes and berths are on paper only.
- Collision is treated as one circle of half the longest side; the docking ticket may use several circles or a shape,
  which changes which rocks are in the way.
- Ship widths for the lane and the hangar mouths are judged from the sketches, not measured hull by hull.
- Agent-time estimates are not measured; the Dock Nine pilot's time replaces them.
- The hails have not been seen in any box or heard voiced.
