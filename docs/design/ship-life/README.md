# Ship life: the ship itself moves

Status: design proposal and showcase, version 2, candidate art. Built into the game for the Kestrel, Needle, Manta and
Taproot by M7-SHIP-LIFE (2026-12-09), and for the Burro, Gnat, Pipit, Jackal, Lantern, Mule, Wasp and Osprey by
M7-SHIP-LIFE-02 (2026-12-10, section 4b): the manifests are `art/recipes/ship-life/`, the runtime
`src/render/ship-life.ts` (see docs/production/STATUS.md). M7-SHIP-LIFE-V2 (2026-12-10) added the motion vocabulary,
`motion-vocabulary.md`: modes, more channels, reflexes and thruster puffs. The page here stays the hand-timed reference.

Owner, 2026-12-07: "one of the best things that you've done, which is adding moving animations around the ships and
animating the ships whenever they move … Let's consider that for every ship. Different interactions create different
movements. I like the branches or tentacles that flew behind one of the ships … minute nuanced details … feel hand
drawn or cared about by hand."

Owner, on version 1: "You started adding like little tassels to everything and like ribbons and stuff. No, that's not
what I wanted."

**The reading for version 2** (DECISIONS 2026-12-07, the owner can overrule): the ship's own parts move and react, the
way the Kestrel's thruster arms already do in its recipe `anim` block. The only things that trail are what the ship is:
the Manta's tendrils and tail, the Taproot's roots, and each maker's engine plume. Nothing is added to a hull.

Removed from version 1: the Kestrel's remove-before-flight tag, its loose cable, the crew walking past its windows and
the dust it shook off; the Burro's crates, nets and tow chain; the Needle's nose whip and wingtip vapour; the Jackal's
rag, antenna and hose; the Tern's heat shimmer; the Taproot's prayer cloth, falling leaves, floating shard, floating
lump and sigil ring; smoke and sparks when damaged; ore chips when mining. The Burro, Tern, Jackal and Meridian One are
off the page so the owner can say yes or no to four ships quickly.

The live showcase is `index.html` in this folder. Previews are in `previews/` (one GIF per ship plus
`contact-sheet.png`), and browser screenshots are in `shots/`.

## 1. Principles

1. **The hull is the animation.** Every moving thing is a piece of the hull's own drawing: a pod, a nozzle bell, a vent
   cap, a fork, a plate, a nacelle, a fin tip, a wing, a barbel, a prong, a crystal. It is cut out of the compiled
   sprite as its own layer and moved. Nothing is drawn that the hull does not already have, except the plume and the
   trails that belong to the ship.
2. **Hand-timed, not tweened.** Each part's move is shaped the way an animator would draw it: anticipation (a pixel
   the wrong way first), overshoot, settle, and a few frames of lag between parts so two parts never move together.
   Parts move on ones, twos or fours depending on the maker. One-shot moves (a kick, a shudder) are keyed by hand in
   whole pixels.
3. **Hard pixels only.** Every offset is a whole pixel. Gaps a move opens are filled by repeating the neighbouring row
   or column, as an artist would redraw it. No rotation by resampling, no blur, no alpha ramps.
4. **Palette only, upper-left light.** A part that banks slides its own shading one pixel; a vent that opens shows a
   palette dark. Every drawn pixel is a palette colour (the capture script checks every frame).
5. **Readable at game size.** Moves are one to three pixels on a 40-pixel hull: big enough to see at 1x on a phone (the
   page's left view), never so big the silhouette breaks.
6. **Rest pose under Reduce motion.** Every part returns to its rest place and holds; trails hang still; lights hold.
   The capture script checks that nothing moves.
7. **Costs nothing per frame.** Parts are cut once when a ship is built; each frame moves a few hundred pixels with no
   allocation. Ships far from the camera can freeze in their rest pose.

## 2. Interactions

| Interaction | What the ship's parts do |
|---|---|
| Idle | a slow breath: pods or prongs bob out of phase, wings ripple, lights pulse |
| Thrust | engine pods or nacelles push back (after a pixel of anticipation) and overshoot; nozzle bells flare; the hull squashes a pixel, then stretches; the plume grows |
| Turn | engines gimbal toward the turn, the far one late; the part on the inside of the turn tucks in and its shading slides a pixel (bank); trailing parts lag and swing out |
| Brake | vent caps, fin tips or gills open; pods lean forward; crystals fan forward; the plume dies |
| Fire | the hull kicks back a pixel; the gun-side part recoils; loose plates settle a frame later |
| Hit | the whole hull jolts away from the hit; loose plates shudder; parts bounce out of step and settle in steps |
| Mine | the tool reaches forward (a telescope: its shaft repeats) and chatters |
| Dock | forks and tools retract, pods and nacelles tuck in, wings fold, trails curl up |
| Damaged | one part hangs crooked and wobbles now and then; the stage-2 scorch shows |

Not shown on the page yet: Arcshell hit, heat lock, spell cast, wreck, cargo filling, scanning by ships with a dish.

## 3. Per-maker character

The same interaction looks different on each maker's hull because the motion is timed differently:

- **Union Works (Kestrel):** clunky and heavy. Low spring stiffness with overshoot, on twos, a few frames of lag
  between the two sides. Parts arrive late, swing a pixel too far and clunk back.
- **Vela Dynamics (Needle):** precise and snappy. No springs: each part clicks to its new pixel, overshoots by exactly
  one pixel for a single frame and is still. Almost no lag.
- **Pelagi Tide Works (Manta):** soft and boneless. Very low stiffness and long lags; the wings ripple from the body
  out to the tips; thrust is a squid jet (spread, pull in, stretch, pump).
- **The Chantry (Taproot):** slow and creaking. Parts stick until they are well past the next pixel, then give one
  pixel at a time, on fours; the right side answers long after the left. The roots drag.
- To come, from the same tools: **Helix Forge** rigid and stepped on a clock (gimballed bells, alternating prongs, fins
  that click open); **Klykk** ratcheting a notch at a time; **Glubbi** swelling and relaxing; **Tessel** panels
  shifting in a rippling sequence; **Meridian Legacy** separate floating slabs breathing a pixel apart; **Red Wake**
  plates that rattle and never quite settle; **Scavengers** bolted-on parts that move a beat late.
- **Quor Resonance (Bell, M7-ROSTER-02-BELL, built):** exact steps on a beat, no springs: a stiff, fully damped spring
  on twos with a sticky pixel. Mode pulses may carry a `phase` and a `duty` (a share of the period on), so a ring of
  parts steps round one at a time; a `bell` move answers a Quor bell struck nearby (`BellStruck`), on and off in
  70 ms steps, six steps.

## 4. The four ships

Each hull is cut into its own parts by `extract.py` (rects from the recipe's own `anim` parts where they exist, from
the recipe's rows otherwise). Every pixel belongs to exactly one layer.

**Kestrel (Union Works).** Parts: two outrigger pods, their nozzle bells, their vent caps, the two strut pairs, the two
tool forks (under the core), the two ochre shoulder plates, and the core.
- Thrust: pods lift a pixel, then shove back two and overshoot to three; nozzle bells flare; tail squashes, then stretches.
- Turn: pods tilt toward the turn (a rigid tilt about their middle), the far pod late; the inside pod tucks in and banks.
- Brake: vent caps lift open on the pods; pods lean forward. Fire: hull kick, starboard fork recoil, plates settle.
- Hit: hull jolt, pods bounce out of step, plates rattle. Mine: forks telescope two pixels out and chatter.
- Dock: forks slide back under the core, pods tuck in and forward. Idle: pods bob out of phase; lamp blinks.
- Damaged: the port pod hangs crooked and wobbles.

**Needle (Vela Dynamics).** Parts: the sensor spike, two fin tips, two nacelle nozzles, two nacelles, two pylons (they
bend between nacelle and fuselage), and the core.
- Thrust: nacelles click back a pixel; trim light runs nose to tail. Turn: each nacelle gimbals (nozzle toward the
  turn, fin tip away); outer nacelle out, inner in and banked.
- Brake: nacelles swing out, fin tips click open a frame later. Fire: nacelles kick back in turn. Hit: a quick double
  shudder, then still. Scan: the spike telescopes three pixels out of the prow.
- Dock: nacelles fold in and forward. Idle: nacelles tick a pixel out of phase. Damaged: the port nacelle sags crooked.

**Manta (Pelagi).** Parts: two wings (each pixel column moves with a ripple from body to tip), two barbels, two
siphons, the tail (each row bends), and the core. Its four tendrils are its own and stay.
- Thrust: jet strokes (wings spread, pull in, body stretches, siphons pump), wingtips sweep back.
- Turn: outer wingtip drags back, inner wing folds and banks, tail and tendrils swing out late.
- Brake: wingtips cup forward two pixels, gill slits open on the wing edges. Fire: the firing-side wing flinches.
- Hit: a shudder runs out along the wings; spots flash red. Mine: barbels reach forward and work the rock.
- Dock: wings fold in, tail curls, tendrils draw up, spots turn teal. Damaged: port wingtip hangs and lags; one tendril limp.

**Taproot (Chantry concept).** Parts: two root prongs, three geode crystals, the bolted iron plate, the cutting laser,
the bolted engine, and the trunk. Its four roots are its own and stay; its violet flame and bead wake are its engine.
- Thrust: engine lifts, then shoves back; nozzle glows open; crystals stream back; roots stretch.
- Turn: prongs creak toward the outside, the right one long after the left; roots swing wide and drag.
- Brake: crystals fan forward like gills, prongs lean forward. Fire: the laser recoils into its bracket.
- Hit: trunk jolt, plate rattles in its rivets, prongs shiver. Mine: laser slides forward and chatters, prongs grip.
- Dock: prongs fold in, crystals lie flat, roots curl up. Idle: prongs nod, the carved sigils pulse.
- Damaged: the left prong hangs crooked and wobbles; one root goes limp; the sigil glow stutters.

## 4b. The second eight (M7-SHIP-LIFE-02, built, candidate)

Cut from each compiled sprite into its own parts (manifests in `art/recipes/ship-life/`); every gun and tool mount rides
the part whose pixels it is seated on, and every main gun sits on the core. Evidence:
`docs/testing/evidence/m7-ship-life-02/`. One line per hull on its character, then mode moves its parts would suit, for
the motion v2 pass (built in M7-SHIP-LIFE-V2 and M7-SHIP-LIFE-03, with changes: see §4c):

- **Burro** (Union Works, S): a slow hauler with heavy, settling cargo. Its twelve cages ride in three tiers a side that
  answer fore to aft a beat apart, push forward on a burn, slide back under the bumper bar on a stop (the aft tier a
  pixel too far, then settling) and shift a pixel now and then at idle; the fork prongs reach and the thrusters tuck.
  Mode ideas: cargo tiers sag a pixel when the hold is full; the fork prongs splay open and chatter when mining; the
  thrusters fold in under the bar when docking.
- **Gnat** (Ragline scavengers, S): twitchy and light. The welded cannon boom flicks and kicks on every shot, the
  bolted scrap plate rattles a beat late and hangs off its bolts when damaged, the one thruster tucks; everything snaps,
  overshoots and jitters back. Mode ideas: in combat the boom jitters a pixel between shots; the plate lifts a pixel
  like a hackle on a target lock; when scanning the boom swings slowly side to side.
- **Pipit** (Vela Dynamics, S): the starter courier, quick and tidy. Its two nacelles click a pixel forward and back,
  gimbal in turns and tick out of step at idle, the swept fairings stretch with them and the three thruster mouths open
  a pixel on a boost. Mode ideas: in cruise the nacelles settle a pixel in and hold; when docking they fold in and the
  fairings flatten; the centre thruster mouth breathes in warp spool-up.
- **Jackal** (Ragline, Red Wake, M): asymmetric and scrappy. The port boarding claw is the long outrigger: it swings
  about its shoulder late in turns, its jaws open on a stop and work open and shut at idle; the stolen starboard pod
  answers first, the little port engine a beat late and sputtering, the mast whips and the patched tail plate rattles;
  the two sides never agree. Mode ideas: the claw reaches out and its jaws snap when boarding or mining; the pod judders
  a pixel when its heat vents; the mast swings to point while scanning.
- **Lantern** (Vela Dynamics, M): graceful. No overshoot, long lags: the dish billows forward on a burn and cups on a
  stop, the swept fins lead and trail by their tips and breathe together like a slow wingbeat, the sampling arm answers
  last and sways. Mode ideas: when scanning the dish sweeps side to side and the fins fan open; the arm reaches forward
  two pixels when sampling or mining; the dish stows onto its neck and the fins fold in when docking.
- **Mule** (Union Works, M): the heaviest hauler yet. Five tiers of racks a side answer one after another down the
  spine, so a burn or a stop runs through the cargo like a wave and the end tiers swing too far before settling; the
  cutter reaches, the aerial twitches, the thruster pairs tuck. Mode ideas: each rack sags a pixel as the hold fills,
  tier by tier; the cutter telescopes and chatters when mining; on docking the racks settle in sequence, aft first.
- **Wasp** (Helix Forge, M): rigid, stepped on a clock. Fully damped, on threes, each part clicks with no overshoot,
  nose to tail: the spike extends and recoils with its gun, the mandibles close on a burn and splay on a stop and tick
  in turn at idle, the fore blades and stepped flats click out as air brakes, the outer blades step out of turns and the
  thruster mouths gimbal. Mode ideas: in combat the mandibles open and the outer blades lock a pixel out; the flats
  click open in steps as heat vents; the spike retracts fully and the blades fold for warp.
- **Osprey** (Tessel Assembly, M): modules on a grid. Every move ripples from the centre column out to the wingtips
  and stern, module by module; slowing, the wing bays and tips slide out a pixel and open their seams like air brakes,
  and at idle the modules breathe apart a pixel in a slow outward wave; the drone pods drop like bay doors. Mode ideas:
  the drone pods open and drop a pixel when launching drones; the side modules slide apart to show the trace light when
  scanning; the whole grid closes up a pixel toward the spine for warp.

Controls: ship picker, Left, Thrust, Right, Brake, Fire, Hit, Mine (Scan on the Needle), and toggles for Dock,
Damaged, Reduce motion and Auto demo. Left is the game's 1x size on this screen, right is enlarged. The page reads
sprite pixels from a canvas, so open it through a local web server (for example `python3 -m http.server` in this
folder), not as a `file://` URL.

## 4c. v2 finished on the second eight, and four medium hulls (M7-SHIP-LIFE-03, built, candidate)

The owner's test for every move (2026-12-10): ships are "dynamic, practical, logical things", never "JPEGs that just
are dragged". Every part that moves has a job, and each hull has **one signature move no other ship makes**, written
here with its reason. Evidence: `docs/testing/evidence/m7-ship-life-03/` (labelled strips at 1x and 4x, a tour GIF per
hull, a 1x contact sheet, the moves logs and in-game bursts). Every one of the twelve now has side jets (side RCS:
slides, turns, ready) and a retro port (braking) on the pixels of its own parts, never on the core.

Two cues were added, both facts the flight scene already had (`src/render/flight-scene.ts`, read only): **target
lock** (the selected target is a hostile: the lock the reticle draws) and **boarding** (a boarding link is running).
Both are held information, so they show under Reduce motion too, and a ship with either counts as busy (no idle
breath, no parking). **Drone launch** is not wired: drones in this game are deployed at claim sites, not launched from
the ship, so the ship has no launch moment to answer; the Osprey's pods still drop on a missile launch.

The second eight, finished:

- **Burro.** Vents: side and retro jets on the fore cargo cage, a side jet on the thruster. Cargo tiers sit a pixel
  lower when parked; the thrusters fold in under the bar to dock and for warp; the prongs draw back for warp.
  *Signature, the forklift:* docking, the fork prongs lift a pixel and work slowly up and down as the cargo is
  forked off and on. A Union hauler loads its own cages at the pad, and only the Burro has forks.
- **Gnat.** Vents: side and retro jets on the scrap plate and the boom, a jet each side of the one thruster.
  *Signature, the hackle:* a hostile locked as the target, the scrap plate swings a pixel forward and out on its
  bolts, flared over the pod's flank. It is the skiff's only armour, raised before the run; it stays square so nothing
  gapes (a tilted plate left a 2 px hole at 1x).
- **Pipit.** Vents: two side jets down each nacelle and a retro port in its nose. In cruise the nacelles settle a
  pixel in and hold; in a fight they spread a pixel; docking they fold in and the fairings flatten.
  *Signature, the breathing mouth:* spooling up for warp, only the centre thruster mouth opens and closes a pixel in a
  slow breath, the courier's one big motor priming. The other mouths stay shut.
- **Jackal.** Vents: side jets down the stolen starboard pod and a retro jet on it; a side and retro jet on the little
  port engine; a side jet at the claw. The claw still reaches and its jaws chatter mining; the pod judders with heat.
  *Signature, the clamp:* while a boarding link runs, the claw lunges two pixels forward and its jaws close a pixel
  each onto the hull it holds. Only the Jackal carries a boarding claw; it is the ship's whole reason to exist.
- **Lantern.** Vents: tiny jets either side of the dish, side and retro jets on the fins.
  *Signature, the gimballed dish:* the dish leads into a turn (it swung out of turns before). A survey dish on a
  gimbal swings to look where the ship is going, so the Lantern looks round a corner before it takes it. The arm still
  reaches mining and the dish sweeps and the fins fan scanning.
- **Mule.** Vents: a retro jet on the first rack, a side jet on the second, a side jet on each thruster pair. The
  thrusters tuck up to dock and for warp; the cutter draws back for warp.
  *Signature, the dock wave:* docking, the ten racks settle a pixel down onto their clamps one tier after another,
  fore to aft, so the wave runs down the spine as each tier locks. Only the Mule has racks in five tiers. (The §4b idea
  said aft first; fore to aft is what the existing lag order gives and reads as the clamps closing from the pad side.)
- **Wasp.** Moves made 1 px bigger where they were hard to see at 1x: the blades and outer blades step 2 px on a burn,
  a stop and a turn, the outer blades lock 2 px out in a fight; a side jet on each blade and outer blade, a retro jet on
  each mandible.
  *Signature, the detents:* as heat climbs, the stepped flats click open in two Helix detents, a pixel at a time, to
  2 px at full heat: radiators that open by the clock, not by feel. Only the Wasp has stepped flats.
- **Osprey.** Vents: a side jet on each wing bay and tip, a retro jet on the upper module.
  *Signature, the scan ripple:* scanning, the side modules, then the wing bays, then the tips slide a pixel outward
  in turn, opening the grid's seams so the trace light shows through. A Tessel grid is built to come apart this way.
  Drone launch is not wired (see above).

The four medium hulls (manifests `art/recipes/ship-life/{mole,sifter,shade,tern}.json`, v2 from the start):

- **Mole** (Union Works, M): a rock-eating digger, heavy and late. Parts: the two cutter heads (hung from the gantry
  ends, mirrored), the two side cages of ore, the two thruster blocks. The cutters push forward on a burn and back on a stop
  and swing out of turns; the cages sag with cargo and settle when parked; the thruster pods brace a pixel out to mine (the ship
  holds still against the cutters); the cutters draw back to dock, for warp and parked. Vents: a side jet on each cutter and thruster, a retro jet on each thruster.
  *Signature, the alternating cutters:* mining, the two cutter heads bite two pixels forward in turn, left then right,
  like a pair of jaws chewing through rock. Only the Mole has twin cutters; it eats rock face first.
  *Redrawn at 62 px (M7-SHIP-SCALE-PILOT, 2026-12-10):* the same parts, moves and signature, re-cut on the new pixels.
- **Sifter** (Ragline, M): a crane barge, scrappy. Parts: the cutting torch at the nose, the crane clamp on its neck
  (starboard), the big port engine and the small starboard one. The torch extends and chatters mining; the clamp swings
  late and wide, braces in a fight and stows to dock and for warp; the port engine judders with heat and hangs crooked
  when damaged. Vents on the torch, the clamp and both engines.
  *Signature, the haul:* mining, the crane clamp reaches out and up, then hauls back in a slow 1.6 s cycle, lifting
  cut ore to the hopper. Only the Sifter has a crane; the torch cuts and the crane carries. (A sieve shake on the
  hopper was dropped: the hopper carries the main gun mount, which must stay on the still core.)
- **Shade** (Ragline, Red Wake, M): a stolen Vela dart rebuilt. Parts: the gunmetal nose, the one original Vela
  nacelle (port) with its strut, the welded gun pylon (starboard) and the oversized salvaged engine. Loose Red Wake
  spring everywhere except the Vela nacelle; the pylon is welded rigid (recoil and combat brace only); the engine is
  heaviest and last. Vents on the nacelle, the pylon and both engine flanks.
  *Signature, the one-sided tuck:* at cruise, only the original nacelle folds in on its Vela cruise hinge; the welded
  pylon cannot fold, so the runner tucks one side only. It shows exactly what was stolen and what was bodged.
- **Tern** (Helix Forge, M): a gun platform, stiff and on threes. Parts: the two gun heads (on the sponsons), the
  two sponsons, the two flank blocks, the two thrusters. Sponsons step forward and back on a burn and a stop; flanks
  step out of turns, out on a ward and a pixel out in a fight. Vents on the sponsons and flanks.
  *Signature, the convergence:* a hostile locked as the target, the two gun heads step a pixel in toward each other,
  converging their fire on one point. Only the Tern's guns ride their own heads.

1x check (`tools/qa/ship-life-sheet.ts` now counts, per moment, pieces that come away from the hull and holes opened
inside it): the four new hulls have no piece that comes away; the Shade nacelle's fin and tail and the Sifter port
engine's flange were added to their parts after the check found them left behind. A few single-pixel notches remain
where a part leans or slides (listed in the evidence README); the Osprey's seams opening on a stop and in its parked
breath are the Tessel design.
## 4d. The ten heavy hulls (M7-SHIP-LIFE-04, built, candidate)

Written in the v2 vocabulary from the start (manifests in `art/recipes/ship-life/`): parts cut from each hull recipe,
the maker's feel, modes, vents on the parts' own pixels, and one signature move that only that hull makes. Every main
mount sits on the core; every gun and tool rides the part it is seated on. Heavy means heavy: slow springs, long lags,
and big parts that answer one after another down the ship. Built in the order hostiles fly them (the Breaker, the
Helix arcshell frigate), then by price. Evidence: `docs/testing/evidence/m7-ship-life-04/`.

- **Chimera** (Ragline, Red Wake: Kade's Breaker in chapter 3). Parts: two harpoon launchers on their booms (port long,
  starboard short), the ram spike, the cable reel, the hauled rock on its chains, the trophy hide, the offset
  auxiliary engine. Feel: a soft, barely damped spring on twos; the short boom answers first, the long one and its reel
  last, so the two sides never agree. Modes: the booms fold in for warp, docking and cruise; mining, the harpoons reach
  and the reel pays out; scanning, the heads sweep like sights; parked, the rock settles. **Signature (combat): the
  harpoons run out on their booms and cock in turn, the short starboard one first and the long port one 400 ms later,
  the reel paying cable out in step with the port harpoon, and the ram runs out for the charge.** Why: a monster
  hunter's weapons are its harpoons; a scrapyard boss whose two sides were built by different hands should never move
  as one.
  *Redrawn at 126 px (M7-SHIP-SCALE-HEAVY, 2026-12-10):* the same parts, moves and signature, re-cut on the new pixels.
- **Bastion** (Helix Forge defence frigate, the arcshell frigate in Kepler). Parts: the shield projector arc, the outer
  edge of each of the three stepped armour tiers a side (the batteries ride them), four engine bells. Feel: stiff, fully
  damped, on threes, a sticky pixel; no overshoot. Modes: the arc's horns sweep back for warp, docking and cruise;
  the second tier opens a pixel as heat climbs. **Signature (combat): the shield wall locks. The tiers step out bow to
  stern a fifth of a second apart (one pixel, then two, then two) and the projector horns rise to throw the shield.**
  Why: a Helix shield ship goes to battle stations by the clock, plate by plate; the player reads "it is closing up"
  before the shield takes the first shot.
  *Redrawn at 118 px (M7-SHIP-SCALE-HEAVY, 2026-12-10):* the same parts, moves and signature, re-cut on the new pixels.
- **Dredger** (Union Works deep miner). Parts: three cutters on the forward rig, two outrigger ore hoppers, two banks of
  three thrusters. Feel: a slow, soft spring on twos with a sticky pixel; the hoppers swing a pixel too far and clunk
  back. Modes: mining, the hoppers brace a pixel out; parked, they settle on their struts; cargo sags them.
  **Signature (mining): the cutters work like a bank of pistons, each driving a pixel into the rock and pounding a
  pixel more on a 0.4 s beat, rolling port, centre, starboard.** Why: three cutters on one rig share the load in turn,
  the way a real face cutter does, so the rig never stalls.
  *Redrawn at 115 px (M7-SHIP-SCALE-HEAVY, 2026-12-10):* the same parts, moves and signature, re-cut on the new pixels.
- **Atlas** (Klykk heavy hauler). Parts: the fore container stack on its telescoping neck, two aft stacks with their
  engines on steel arms and clamp jaws. Feel: a firm, well-damped spring on fours with a very sticky pixel, so every
  move is a notch; the three arms answer a fifth of a second apart. Modes: the stacks draw in behind the core for
  cruise, combat and warp (two notches); mining, the fore stack ratchets the tools onto the rock a notch at a time;
  parked, the aft stacks settle a notch. **Signature (docked): the arms ratchet the stacks out to the station's cranes
  one after another, fore two notches forward, then port, then starboard, two notches out; leaving, they ratchet
  back.** Why: Atlas exists to hand containers over; a Klykk ratchet arm makes the handover something you can see.
  *Redrawn at 134 px (M7-SHIP-SCALE-HEAVY, 2026-12-10):* the same parts, moves and signature, re-cut on the new pixels.
- **Specter** (Helix Forge stealth frigate). Parts: the outer flanks of the two lower plate layers (the recessed guns
  and side nacelles on them), the centre drive. Feel: stiff, fully damped, on threes; the stern layer first and the
  middle layer a sixth of a second after. **Signature (running silent): cruising, parked, scanning, docking and through
  a jump the outer plates slide a pixel in over the step faces, hiding the guns and drawing in the outline; in a fight
  they slide back out and the guns are bare.** Why: a stealth ship's job is a small signature until it chooses to
  fight; the change of outline is the tell.
  *Redrawn at 104 px (M7-SHIP-SCALE-PILOT, 2026-12-10):* the plates slide 2 px instead of 1 (one pixel was lost on a
  hull 44% longer); same parts, lag and timing.
  *Detailed (M7-SHIP-SCALE-HEAVY, 2026-12-10):* the new detail lies inside the existing parts; the manifest is unchanged.
- **Hammerhead** (Union heavy driller). Parts: the hammer head (four cutters, the crusher, the side gun drums), the
  braces that carry it, two radiator wings, the six-bell stern drive. Feel: a slow, well-damped spring on twos. Modes:
  the head draws back a pixel onto its braces for cruise, warp and parking; the radiator wings open a pixel as heat
  climbs. **Signature (mining): it hammers. Drawn back a pixel, the whole head drives two pixels into the rock and back
  on a steady 0.7 s stroke, the braces telescoping under it.** Why: the name and the shape; a pile driver breaks stone
  that a cutter skates on.
  *Redrawn at 130 px (M7-SHIP-SCALE-HEAVY, 2026-12-10):* the same parts, moves and signature, re-cut on the new pixels.
- **Hearth** (Glubbi furnace hauler). Parts: two intake scoops on their pipe necks, two coolant vessels beside the
  furnace, two swept radiator fins, the stern bells. Feel: a soft, slow, lightly damped spring that eases out and
  settles a little past. Modes: mining, the scoops reach a pixel into the stream; hot, the vessels hold swollen and the
  fins open; a full hold bulges the vessels. **Signature (mining): it breathes with its furnace. The coolant vessels
  swell a pixel each way and relax on the furnace's slow 1.6 s beat, port and starboard a quarter beat apart.** Why:
  Glubbi ships swell and relax; a furnace hauler's coolant is what works hardest while it refines.
  *Redrawn at 123 px (M7-SHIP-SCALE-HEAVY, 2026-12-10):* the same parts, moves and signature, re-cut on the new pixels.
- **Nomad** (Vela deep-range surveyor). Parts: two survey masts, two small cutters on their yokes, two long cargo pods
  on rail clamps, four stern bells. Feel: Vela precision at a heavy size, one crisp pixel past, the pods late. Modes:
  mining, the cutters push onto the rock; the pods slide a pixel aft on their rails under thrust and with a full hold,
  and settle there parked. **Signature (scanning): it measures. The masts telescope a pixel out and lean apart like
  the jaws of a caliper, then step a second pixel out and back in turn, port then starboard, taking the baseline.**
  Why: a surveyor ranges with two sensors a known distance apart; the moving baseline is how it measures.
  *Redrawn at 133 px (M7-SHIP-SCALE-HEAVY, 2026-12-10):* the same parts, moves and signature, re-cut on the new pixels.
- **Reliquary** (Meridian Legacy relic ship). Parts: two free-floating outer slabs (side guns on them), two inner slabs
  standing on the ring, a loose shard, the aft monolith with its light seam. Feel: slow, soft, well damped; the free
  pieces drift late and never snap. Modes: the outer slabs draw in close for a jump or a dock; they and the shard drift
  a pixel out of turns and slides. **Signature (scanning): it listens with its whole body. The floating slabs part a
  pixel and breathe a second pixel apart and back, the inner slabs lean open, the shard drifts out and the aft monolith
  opens along its light seam.** Why: Meridian hulls are separate pieces held by a field; listening, the field loosens.
  *Redrawn at 121 px (M7-SHIP-SCALE-HEAVY, 2026-12-10):* the same parts, moves and signature, re-cut on the new pixels.
- **Titan** (Union strip miner, the biggest in the yards). Parts: the rotary cutter drum on its yokes (its cutters,
  side guns and four mining tools), six ore hoppers in three tiers either side of the conveyor spine, eight stern
  bells. Feel: the slowest spring in the yards; the drum answers late. **Signature (mining): it is a production line.
  The drum runs two pixels out on its yokes to the face, and the ore marches aft down the line: the fore hoppers kick
  a pixel aft, then the middle, then the stern pair, a fifth of a second apart, over and over, like buckets on a bucket
  line.** Why: the Titan is a factory; you should see the ore move through it.
  *Redrawn at 146 px (M7-SHIP-SCALE-HEAVY, 2026-12-10):* the same parts, moves and signature, re-cut on the new pixels.

Cues these hulls would use that the scene does not give yet (left unwired, listed in NEXT): hostiles get only speed,
turn, hit, damage stage, cruise and combat (attacking), so on the Breaker and the arcshell frigate the reel's missile
jerk, gun recoil, the Arcshell refill (the Bastion arc), heat (the Bastion's middle tier) and cargo do nothing in game
yet; on the player's hulls they all work. There is no target-lock cue for a hull to answer when it is targeted.

## 4e. The six capital hulls (M7-SHIP-LIFE-05, built, candidate)

Written in the v2 vocabulary (manifests in `art/recipes/ship-life/`), the §4d pattern at capital size: enormous mass,
many crews at work, staged and slow, big structures doing real jobs. Every main mount sits on the core; every gun and
tool rides the part its anchor sits on. Built in the order hostiles fly them (only the Red Wake's Crownbreaker flies a
capital, a Leviathan), then by price: Leviathan 220 000, Forge Ark 245 000, Mothership 280 000, Worldbreaker 325 000,
Dominion 360 000, Meridian One (story). Evidence: `docs/testing/evidence/m7-ship-life-05/`.

The owner wants the capitals redrawn bigger later. Each entry below therefore names its parts by what they are on the
hull (not by pixel boxes) and gives every move as a direction, a size in pixels and an order, so the same life can be
cut again from a redrawn recipe: re-cut the named parts, keep the moves, lags and cycles, and scale a move only if a
part grows past about twice its size.

- **Leviathan** (Helix Forge battlecruiser; the Crownbreaker). Parts: the ram prow and the neck it runs out on (the
  neck stretches); the second and third stepped armour flat a side (the batteries ride them), cut as whole columns so
  their tops are the open stepped edge; the stern stabiliser fins hung off the third flat (they stretch); the bank of
  six nozzles. Core: the armoured spine, the first deck either side (its turrets), the ward stone, the stern block.
  Feel: Helix at capital size, a firm, fully damped spring on threes with a sticky pixel, 0.9 s mode shifts, no
  overshoot. Moves: the ram edges 1 forward on a burn and knocks on a hit; docking and through a jump it draws 1 back
  into the spine; the flats set 1 back on a hard brake and the outer flat 1 back at cruise; through a jump the outer
  flat slides 1 in over the inner; the fins trail 1 out of a turn and open 1 as heat climbs (they are the radiators);
  the nozzles kick back 1 on a boost (no flare: the six mouths share outlines, so a flare would notch them).
  **Signature (combat): it closes up behind the ram. The ram runs 2 out of the spine, then the inner flats fold 1 back
  (0.2 s later) and the outer flats 2 back (0.4 s later), so the broad gun platform becomes a dart.** Why: the
  Crownbreaker "rams what will not move"; a ram ship leads with the ram and tucks its gun decks behind it, and the
  player reads the charge before it comes.
  *Redrawn at 210 px (M7-SHIP-SCALE-PILOT, 2026-12-10):* the signature runs a pixel further: the ram 3 out, the inner
  flats 2 back and the outer flats 3 back, same order and lags; every other move unchanged.
- **Forge Ark** (Union Yards mobile foundry). Parts: the two raking tool arms with their hinge rows (the hinges
  stretch), the drill mast between them (it stretches), the twin side towers with their three tie struts and their
  radiator fins (struts and fins ride the tower and stretch), the stern bank of nozzles. Core: the forge body, the
  smelter, the fab bay, the reactor ward. Feel: hydraulic and slow, a soft, well-damped spring on threes with a
  sticky pixel, 1.25 s mode shifts; the port arm leads and the starboard answers half a stroke later. Moves: the arms
  fold 1 in at cruise and for a jump, swing 1 wide docking (so the cradle can take the forge between them), edge 1
  forward on a burn and 1 back on a brake, trail 1 out of a turn, knock on a hit; the towers set 1 down under a full
  hold, trail 1 out of a turn and draw 1 in for a jump or a dock; the fins open 1 as heat climbs; the nozzles flare on
  a burn and kick back on a boost. **Signature (mining): it eats rock. The drill mast drives 2 out into the rock first,
  then the two arms swing 1 in over the forge mouth and rake 1 back into it on a 1.6 s stroke, port then starboard, half
  a stroke apart.** Why: a foundry's whole job is to take rock in; two arms raking in turn keep the mouth fed without
  stopping.
- **Mothership** (Tessel Assembly carrier). Parts: the outer launch-door strip of each hangar deck in three bays fore,
  middle and aft; the twin eye modules beside the bridge stack (they stretch); the row of six nozzles. Core: the
  hangar decks with their chevron launch rails, the tie struts, the spine of module stacks, the bridge stack, the
  reactor module. Feel: Tessel at carrier size, a firm, fully damped spring on twos, 1 s mode shifts; every module lands
  on its grid square. Moves: the eye modules lift 1 out and 1 wide to scan, 1 in for a jump; every door slides back on
  a missile launch; the nozzles kick back on a boost. **Signature (combat): the launch cycle. The doors slide 1 back
  along their decks and home again bay by bay, fore to aft 0.2 s apart, on a 1.8 s cycle, starboard 0.15 s behind
  port, over and over.** Why: a carrier's strength is its deck crews putting out wave after wave; you should see the
  decks working. No fighters are simulated; the motion is the crews. The doors only slide inward over their own deck,
  never outward, so the deck never shows a slit (an earlier cut that ran the whole deck out tore at its panels).
- **Worldbreaker** (Union Yards meteoroid carrier, "the one with the meteor in the mandibles"). Owner direction
  (2026-12-10): it captures valuable meteoroids and delivers them. Parts: the meteoroid in the cradle (its ore seams
  and crystal), drawn beneath the hull; the two mandibles with their hinge plates (the hinges stretch); the two cargo
  blocks a side with their tie struts (they stretch); the stern nozzles. Core: the cradle crown between the mandibles,
  the crusher and its chute, the conveyor spine, the reactor. Feel: hydraulic, slow and enormous, a soft, fully
  damped spring on threes with a sticky pixel, 1.5 s mode shifts; the mandibles move first and the rock answers 0.4 s
  later, like a heavy load shifting in its cradle. Moves: the cargo blocks set 1 down under a full hold, fore then aft
  0.25 s apart, trail 1 out of a turn and draw 1 in for a jump; the nozzles flare and kick back. **Signature: capture,
  carry, hand over. Working a rock field (mining) the mandibles stand 1 open, then bite shut and clamp 1 in on a 2.4 s
  cycle. Carried, the rock has mass: it settles 1 forward against the cradle crown on a hard brake, 1 back onto the
  chute on a burn, 1 out of a turn, all a beat late. Docked, the mandibles open 1 and the rock is eased 1 forward,
  handed over to the station's cradle. Through a jump the mandibles clamp 1.** Why: the ship exists to take a valuable
  rock and bring it home; the player should see it gripped, feel its weight, and see it handed over. Any seam that
  opens round the rock (under the crown, over the chute, beside a mandible) is the rock shifting in its cradle: the move
  itself, not a tear (the sheet's crack count lists up to 39 such pixels at the hand-over).
- **Dominion** (Helix Forge dreadnought). Parts: the twin outboard battle hulls (turret wells, hex stone, stern
  nozzles) and the two telescoping braces that tie each to the citadel (they stretch); the citadel's nozzle pair. Core:
  the great prow, the citadel, its launch wells. Feel: Helix at its heaviest, firm and fully damped on threes with a
  sticky pixel, 1 s mode shifts, each hull clicking a whole pixel at a time. Moves: the hulls draw 1 in at cruise,
  docking and for a jump, and trail 1 out of a turn, late (no hit knock: the hulls meet the prow at a joint that a
  knock would open). **Signature (combat): the battle line opens. The twin hulls run out from the citadel on their
  braces, a pixel at a time, to 2 off, port first and starboard 0.2 s later.** Why: a dreadnought's broadsides need
  clear water; running the hulls out clears their batteries past the citadel's, and the paying-out braces show it is
  done by machinery, not drift.
- **Meridian One** (Meridian Legacy flagship, the final chapter). Already a field of separate floating pieces. Parts:
  the outer ring of ten slabs, the four inner arcs round the heart, the bow spire with its crystal (it stretches on its
  stalk). Core, holding the field still: the heart, its four small crystals, the six outer anchor pylons, the stern
  stack. Feel: the slowest, softest spring in the game (1 Hz), drawn on twos with a little stick, 1.6 s mode shifts;
  the ring turns one slab after another 0.04 s apart. Moves: through a jump and docking the ring closes 1 in on the
  heart and (for a jump) the arcs stand 1 out; at battle stations the ring stands 1 out to spread the field; the side
  slabs trail 1 out of a turn; every piece knocks on a hit; scanning, the spire reaches 2 out; on a burn it leads 1.
  **Signature (the Arcshell refilling): it winds the shell back. The outer ring turns clockwise slab by slab, 2 pixels
  each, from the upper starboard slab round, while the four inner arcs turn 1 the other way; as the shell fills it
  turns back.** Why: Meridian hulls are pieces held by a field, and the Arcshell is that field; refilling it, you see
  it wound like a spring. The gaps between pieces are part of the hull, so opening and closing them is the move.

Cues these hulls would use that the scene does not give yet (left unwired, listed in NEXT): the Crownbreaker is the
only hostile capital. Its ram and flats answer the combat mode and speed, which hostiles already get; its fins' heat
opening needs the hostile heat cue, which work on main is adding (not merged into this branch; check the Crownbreaker
in game after the merge). The Worldbreaker has no capture or release
cue (no capture-and-deliver feature yet; a gameplay paper is being written): a one-shot capture in open space (open 1,
bite, clamp 1) and a release away from a dock (open 1, rock pushed 1 clear) would be played by the same mandibles and
rock; today mining and docking carry them. The Mothership's doors answer the player's missile launch; no carrier
launches fighters.

## 4f. The Murmur, a new flown hull (M7-ROSTER-02, built, candidate)

The Morrow scout from the roster paper (`docs/design/roster-early-mid-2026-12.md` §2), drawn for the game and given
life at once. Manifest: `art/recipes/ship-life/murmur.json`. Evidence: `docs/testing/evidence/m7-roster-02/`.

- **Murmur** (Morrow quiet-hulls scout, S). Feel: a stiff, fully damped spring drawn on twos with a sticky pixel: no
  bounce, no settle past the mark, no idle breath; nothing moves that does not have to. Parts: the two listening horns,
  the dark hinge row at each horn's root (rides its horn and stretches, so a raised horn never leaves a hole), and the
  lids over the three baffled intakes on each wing. The crescent, crease, snout and nose gun, eyes, hidden engines and
  the main gun's deck are the core. **Signature: the listening horns.** On a scan pulse the horns rise a pixel and
  spread a pixel, then turn slowly toward each other and back (1.4 s) while the pulse runs; at cruise they fold flat
  along the hull (a pixel down, tips a pixel out); a near miss flicks the horn on that side flat (two down, tip two
  out) for half a second; parked or docked the intake lids close fore to aft (0, 120, 240 ms) and the horns lie down
  two pixels. Thrust gives the horns a one-pixel surge; braking and turning move nothing; the side ports at the horn
  roots puff a single pixel on a STRAFE. Why: Morrow ships listen and hide; the ears are the only thing that moves.

The near-miss flick is a new optional move in the manifest format (`flinch`): the scene already sends a near miss
(`ShotMissed` on the player, with the shooter's bearing); the runtime keeps the side it passed (port or starboard, in
the ship's frame) and plays the move only on parts whose hinge is on that side, held 180 ms then eased off over 320 ms.
Under Reduce motion it is a one-pixel reflex for a moment, as every reflex is.

## 5. Audit: what each hull has today

Rows marked "life" are cut into moving parts (manifests in `art/recipes/ship-life/`; the Kestrel, Needle, Manta and
Taproot in §4, the rest in §4b, §4c, §4d and §4e); the rest still have only what follows. Today every hull gets its family's generic nozzle travel, lamp blink and 1 px recoil from
`art/recipes/ship-anim.json`, the plume, brake ports and scorch from `ship-fx.ts`, and an R2b signature piece from
`ship-magic.ts`. Only four hulls have bespoke pose parts, and those are whole pre-baked pose frames.

| Hull | Maker | Size | Bespoke pose parts | Signature |
|---|---|---|---|---|
| Kestrel | Union | S | arm (thrust, brake, dock, hit, loose), fork (dock, hit) | stone |
| Needle | Vela | S | nacelle (thrust, brake, dock, hit, loose) | seam |
| Pipit | Vela | S | life: nacelles, fairings, mouths (v2, M7-SHIP-LIFE-03) | seam |
| Burro | Union | S | life: prongs, cargo tiers, thrusters (v2, M7-SHIP-LIFE-03) | stone |
| Gnat | Ragline | S | life: boom, plate, thruster (v2, M7-SHIP-LIFE-03) | stone |
| Jackal | Ragline | M | life: claw, jaws, arm, mast, pod, port engine, patch (v2, M7-SHIP-LIFE-03) | stone |
| Mole | Union | M | life: cutters, cages, thrusters (v2, M7-SHIP-LIFE-03) | stone |
| Lantern | Vela | M | life: dish, fins, arm, nozzles (v2, M7-SHIP-LIFE-03) | seam |
| Mule | Union | M | life: ten racks, cutter, aerial, thrusters (v2, M7-SHIP-LIFE-03) | stone |
| Sifter | Ragline | M | life: torch, crane clamp and neck, two engines (v2, M7-SHIP-LIFE-03) | stone |
| Osprey | Tessel | M | life: fourteen grid modules (v2, M7-SHIP-LIFE-03) | ring |
| Shade | Ragline | M | life: nose, nacelle and strut, pylon, engine (v2, M7-SHIP-LIFE-03) | stone |
| Wasp | Helix | M | life: spike, mandibles, blades, flats, outer blades, nozzles (v2, M7-SHIP-LIFE-03) | seam |
| Tern | Helix | M | life: gun heads, sponsons, flanks, thrusters (v2, M7-SHIP-LIFE-03) | seam |
| Manta | Pelagi | M | wingtip (stretch, thrust, brake, hit, idle), tail (thrust, dock, hit, loose, idle) | spots |
| Dredger | Union | H | life (§4d): cutters, hoppers, thruster banks | stone |
| Atlas | Klykk | H | life (§4d): fore stack and neck, aft stacks, arms and jaws | stone |
| Hammerhead | Union | H | life (§4d): hammer head, braces, radiator wings, bells | stone |
| Hearth | Glubbi | H | life (§4d): scoops and necks, coolant vessels, fins, bells | stone |
| Titan | Union | H | life (§4d): drum, six hoppers, bells | stone |
| Specter | Helix | H | life (§4d): lower plate flanks, drive | seam |
| Bastion | Helix | H | life (§4d): projector arc, six armour tier edges, four bells | seam |
| Nomad | Vela | H | life (§4d): masts, cutters, pods and rails, bells | seam |
| Chimera | Ragline | H | life (§4d): harpoons and booms, ram, reel, rock, trophy, aux engine | stone |
| Reliquary | Meridian | H | life (§4d): floating slabs, inner slabs, shard, aft monolith | ring |
| Leviathan | Helix | C | life (§4e): ram and neck, four armour flats, fins, bells | seam |
| Forge Ark | Union | C | life (§4e): tool arms and hinges, drill mast, towers, struts, fins, bells | stone |
| Mothership | Tessel | C | life (§4e): six launch doors, eye modules, nozzles | ring |
| Dominion | Helix | C | life (§4e): twin battle hulls, telescoping braces, citadel bells | seam |
| Worldbreaker | Union | C | life (§4e): meteoroid, mandibles and hinges, four cargo blocks, struts, bells | stone |
| Meridian One | Meridian | C | life (§4e): ring of ten slabs, four inner arcs, spire | ring |
| Murmur | Morrow | S | life (§4f): listening horns and their roots, six intake lids (M7-ROSTER-02) | none: the R2 ward stone only (Morrow magic is a rule, "between looks") |
| Bell | Quor | S | life (M7-ROSTER-02-BELL): tines, six ring crystals, prism (the tuning fork; answers a struck Quor bell) | none: the R2 ward stone only (Quor magic is the hull's own ringing crystals) |

Eight more recipes are species concepts with no game hull yet: bloom, cuttle, jellyjar, palisade, rookery,
sporelight, thread and vow. The Murmur and the Bell were the other two; both are flown hulls since M7-ROSTER-02
(§4f and the Quor maker line in §3, rows above). The Chantry ship in the showcase is the Taproot concept art from
`docs/design/magitech/chantry`, snapped to the palette.

## 6. Build plan for all 31 hulls

**Data.** Grow each hull recipe's `anim` block from rects that bake pose frames into a list of cut parts with their
motion, still attached to the recipe's own rects and anchors:

```json
"anim": {
  "feel": "union",
  "parts": [
    { "id": "pod", "rect": [0, 17, 8, 25], "mirror": true, "hinge": "mid",
      "thrust": { "dy": 2, "anticipate": -1 }, "turn": { "tilt": 1, "lag": 4 }, "brake": { "dy": -1 },
      "dock": { "dx": "in" }, "damaged": { "tilt": -1, "dy": 1, "wobble": true } },
    { "id": "noz", "rect": [0, 38, 8, 4], "mirror": true, "follows": "pod", "thrust": { "flare": 1 } },
    { "id": "cap", "rect": [0, 17, 8, 3], "mirror": true, "follows": "pod", "brake": { "dy": -1, "open": "space-navy:1" } }
  ]
}
```

`feel` names one of a few maker timings (spring, hold, stick, lag, snap). `npm run art:compile` validates the block
(rects in bounds, every part non-empty, offsets within the budget) and writes the cut parts as a compact pixel list
per hull into the registry, so the sprite atlas and hashes do not change.

**Runtime.** A pure module `src/render/ship-life.ts` steps each part's channels at a fixed 60 Hz from the ship's
render state (thrust, turn rate, brake, fire, hit, mine, dock, damaged) and returns whole-pixel offsets. A render layer
draws the hull from its parts (or the plain sprite when nothing moved). It reads state only and never writes to the
domain. Reduce motion returns the rest pose. The showcase's `ship-life.js` is the reference implementation (channels,
part layout, gap fill, bank, plume lean). Trails stay where they belong: the existing plume in `ship-fx.ts`, and the
Pelagi and Chantry trails as their own small chain module.

**Budget per ship.** At most 16 parts (small and medium hulls 8 to 12), offsets up to 3 pixels, 4 trails of 13 points.
Ships outside the view or at long range hold the rest pose. Target cost about 0.05 ms per ship on a mid phone.

**Tests.**
- Determinism: the same inputs give the same pixels.
- Reduce motion: every part at rest, nothing moves.
- Coverage: every sprite pixel belongs to exactly one part; drawing all parts at rest reproduces the sprite exactly.
- Budget: every recipe stays inside it.
- Palette: every drawn pixel is a palette colour.
- A review sheet tool (like `previews.py`) for the owner to look at each ship at 1x and 2x.

**Cost.** Engineering time only; no money, no PixelLab. Slightly less than the version 1 estimate (140 h): no chains,
ribbons or particles to tune per hull, but each hull's parts need cutting by hand.

| Work | Estimate |
|---|---|
| Framework: schema, compiler checks, runtime, layer, tests, review tool | about 3 days (24 h) |
| 5 small hulls at about 2 h | 10 h |
| 10 medium hulls at about 2.5 h | 25 h |
| 10 heavy hulls at about 3 h | 30 h |
| 6 capital hulls at about 4.5 h | 27 h |
| Owner review rounds and fixes | about 2 days (16 h) |
| **Total** | **about 130 h** |

Progress (M7-SHIP-LIFE-03, 2026-12-10): 16 hulls live on v2 (the four showcase ships, the second eight finished,
and the four medium hulls Mole, Sifter, Shade and Tern), each with vents and one signature move (§4c). The ten heavy
hulls are a separate ticket; the six capitals remain.

Suggested order: the starter ships first (Kestrel, Burro, Needle, Pipit), then one hull per maker to set its
character, then the rest maker by maker. The 10 species concepts and enemy ships can reuse the same parts when they
become hulls.

Progress (2026-12-10): the four showcase hulls, the second eight (§4b), and the ten heavy hulls (§4d, M7-SHIP-LIFE-04,
written in the v2 vocabulary with a signature move each) are built, all candidate. For the heavies,
`tools/qa/ship-life-sheet.ts` now counts cracks (hull pixels that open with hull on both sides), and short stretching
riders at joints (a boom, a brace, a clamp jaw, a chute lip) keep a moving part attached. Still to come: the remaining mediums (Mole, Sifter, Shade, Tern, in hand separately) and the
six capitals.

Progress (M7-SHIP-LIFE-05, 2026-12-10): the six capitals are built (§4e), all candidate, so every flown hull and the
Taproot concept move: 32 of 32 sprites (31 flown hulls plus the Taproot concept). M7-ROSTER-02 (2026-12-11)
adds the first roster ships, the Murmur and the Bell: 34 of 34. The capitals' parts and moves are
written so they carry over to the bigger redraw the owner wants later.

## 7. Player-facing words

None. This is a design note; the showcase labels are for the owner only.

## 8. Regenerating the showcase

From the repository root, after `npm run art:compile`:

1. `python3 -I docs/design/ship-life/extract.py` cuts each hull into part layers in `sprites/` (with a stage-2 damaged
   copy where scorch touches the part) and writes `ships-data.js`.
2. `node docs/design/ship-life/previews.mjs <out>` loads the page in Playwright, flies every ship through the same
   tour (idle, thrust, both turns, brake, fire, hit, mine, dock, damaged), checks every frame is palette-only, checks
   Reduce motion holds the rest pose, checks the phone and desktop layouts, and writes screenshots and `report.json`.
3. `python3 -I docs/design/ship-life/previews.py <out> docs/design/ship-life/previews` writes the GIFs (3x) and the
   contact sheet (each moment at 1x and 2x).
