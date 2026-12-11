# Ship life: the motion vocabulary (version 2)

Owner, 2026-12-10: "think about the feasible reasons why we would need movement and like different like animations.
You know, why a ship would need to shift, and let's do that. Including like turning or accelerating, decelerating,
changing shifts or like shifting to sides or propelling itself, stuff like that. Like just different things. Make it
interesting. That's one of the best things about what we're doing."

Earlier: "almost like Studio Ghibli ... minute nuanced details". The ship's own parts move. Nothing is added to a
hull: no tassels, ribbons or bolted-on bits (DECISIONS 2026-12-07).

This page lists every move a ship can make, why a real part would make it, what in the game sets it off, what the part
does and for how long. It is the brief for every hull's manifest (`art/recipes/ship-life/<hull>.json`). All of it is
candidate art until the owner approves it (`docs/production/ART_REVIEW.md`).

## How to read it

- **Why** is the feasible reason: physics (mass, thrust, inertia), machinery (a vent opening, a clamp closing) or
  magic (in BELTBORN magic is measured engineering, `art/style/depth-and-shapes.md` §7: it has machinery of its own).
- **Trigger** is what the game already knows. Nothing new is simulated: the ship reads only what the flight scene
  already has (throttle, speed, turn rate, strafe, heat, cargo, Arcshell, hull, mining, scan, docking, spells,
  missiles, dodges, rock bumps, combat).
- **Size and time.** Moves are whole pixels, 1 to 3 on a ship about 40 pixels long. Small ships twitch: quick, stiff,
  one crisp overshoot. Big ships move slowly and heavily: late, soft, a long settle. The same move looks different on
  each maker's hull because its timing (its "feel") is different.
- **Reduce motion.** Modes still change pose (that tells you what the ship is doing) but ease in without the bounce;
  reflexes shrink to one pixel for a moment; the sway of thrust, turns and the idle breath is off; the thruster puffs
  stay, because they tell you something.

There are four kinds of move.

## 1. Continuous responses

These follow a value every frame. A part leans further the more of it there is, and comes back when it goes.

| Move | Why a part would move | Trigger in our game | What the part does | How long |
|---|---|---|---|---|
| **Surge** (built) | Inertia and the engine's push: loose mountings shift against the thrust | Throttle up, or the ship speeding up | Pods, nacelles, crystals push a pixel or two forward (the owner's wording); nozzle mouths open a pixel | As long as the thrust; settles in a quarter to half a second |
| **Brake** (built) | Retro thrust and the mounts taking the load the other way | Brake held, or the ship slowing hard | The same parts push back; vent caps and fins open | As long as the brake |
| **Turn lean** (built) | A hard turn throws the outer mass out; hinged parts lag | Turn rate (the ship's spin) | Pods and wings swing to the outside of the turn and bank a pixel; tails bend late | As long as the turn |
| **Thrust vectoring** (new) | Engines gimbal their nozzles to help the nose round | Turning while the engines burn | Nozzle bells (and the engines they sit on) tip a pixel toward the turn | As long as the turn under thrust |
| **Strafe roll** (new) | The side thrusters fire and the hull rolls slightly away from the push | STRAFE (the side-thruster kick), and any sideways slide | The leading side tucks in, the trailing side lifts out a pixel: the ship "leans into" the slide; side vents puff | The kick: about half a second; a slide: as long as it lasts |
| **Heat** (new) | Radiators must open to shed heat | The heat bar | Radiator fins, vent caps or gills start to open at 40% heat and are fully open by 75%; near the lockout (85% or locked) they shimmer, flicking a pixel open and shut | Follows the heat bar; the shimmer stops when it cools |
| **Cargo fill** (new) | A full hold is heavy: pods and their struts sag under the load | Cargo held against the hold's size | Cargo pods sit a pixel lower; each load that lands settles them with a small bounce | Follows the hold; the bounce is about a third of a second |
| **Low hull** (partly built) | A broken mount hangs crooked | Hull under 30% | One part (never its mirror) hangs a pixel and jerks now and then | Until repaired |
| **Arcshell recharge** (new) | The shell's emitters have to open to draw the field back in | The Arcshell refilling after a hit | Emitter vanes, crystals or plates lift and open a pixel; they close when the shell is full | While it refills |
| **Aim** (built, M7-ROSTER-02-VOW) | A pointing arm tracks what the ship is fighting | The hostile locked as the target, else the nearest one attacking near you; its bearing from the nose (a full lean at 45°) | The part leans toward the threat (the Vow's trident and its tines); straight ahead, it does not lean | While a threat is there; eased, held under Reduce motion |

## 2. Mode shifts ("changing shifts")

A mode is a held pose that tells you what the ship is doing. It is entered with a short eased move, a little past the
mark, and a settle back; parts arrive one after another, never all together. Only one mode at a time; when two
apply, the one higher in this list wins.

| Mode | Why the ship would change shape | Trigger in our game | What the parts do | How long |
|---|---|---|---|---|
| **Warp or Fold** | Anything sticking out of the field must be pulled in before space folds | The Fold spell (tucked through the jump, unfolding after), a lane jump (tucked for the transit, unfolding on arrival) | Everything tucks tight: wings furl, pods pull in, forks retract; after the jump they unfold with a settle | Tuck at once for Fold, about 0.3 s held, unfold 0.3 to 0.9 s |
| **Docking** (built as a channel, now a mode) | Clamps and gear must meet the station; loose parts fold out of the way | Slow inside a station's dock radius | Gear and clamps lower, pods and wings fold in, tools retract | Held until you leave |
| **Mining** | The beam needs the ship braced against its own recoil and the rock held | The mining beam on | Clamps or arms reach and close on the rock; the ship braces (pods set wide); tools chatter a pixel | While the beam is on |
| **Scanning** | Antennas and dishes need to be out and turning to hear the return | A scan pulse running (about 2 s), or a deep scan | Antennas or spikes extend; dishes and tails turn slowly back and forth | While the pulse runs |
| **Combat** | Weapons hot: covers off, wings out of the line of fire, arms spread for a wider stance | The pilot fired in the last few seconds, or a hostile is attacking nearby | Wings and arms spread a pixel, gun shrouds and plates open | Held a few seconds after the last shot |
| **Cruise** | At speed a streamlined shape matters: parts tuck behind the nose | Above three quarters of top speed, steady, no fight | Pods and wings tuck in and back a pixel | While cruising |
| **Parked or idle** | Nothing to do: the ship relaxes on its mounts | About six seconds with nothing happening | Parts settle a pixel lower and breathe slowly | Until anything happens |

With no mode the ship flies in its plain pose (the sprite as drawn).

## 3. One-shot reflexes

Impulses: a kick, then a spring back. They never hold.

| Reflex | Why | Trigger | What the parts do | How long |
|---|---|---|---|---|
| **Gun recoil** (built) | The round pushes its mount back | Your cannon fires | The part a gun sits on kicks back a pixel; the hull shoves a pixel | About 0.2 s |
| **Missile launch kick** (new) | The rack throws the missile off; the rack's arm takes the push | A missile leaves your rack | The rack's part kicks back a pixel, a plate rattles | About 0.25 s |
| **Hit jolt** (built) | Struck mass moves away from the blow | A hull hit, from its side | Parts jolt away from the shot, out of step | About 0.4 s |
| **Near miss flinch** (new) | Crews and servos twitch away from a round that just missed | A shot at you passes to one side | A half-strength jolt away from that side | About 0.2 s |
| **Rock shudder** (new) | A scrape against a rock rings through the frame | You bump an asteroid | Two or three alternating jolts, each smaller, from the rock's side | About 0.3 s |
| **Spell cast** (new) | The sigil's piece has to be lifted clear and pulsed to throw the spell | A spell is cast | The magic piece (prongs, crystals) rises a pixel, pulses twice and settles | About 0.9 s |
| **Dodge snap** (new) | The side thrusters fired at full in the last instant | A volley you dodged | A sharp one-pixel snap toward the side you slipped | About 0.15 s |
| **Boost and strafe kick** (built and new) | The engines or the side thrusters fire hard at once | Boost from rest; a STRAFE kick | Pods or nacelles kick back (boost) or the ship snaps sideways (strafe) | About 0.3 s |
| **Arcshell break** (new) | The field collapses all at once and its emitters slam shut | Your Arcshell runs out | A shudder, and the open vanes slam shut past closed and bounce | About 0.4 s |
| **Bell answer** (M7-ROSTER-02-BELL, built) | A tuning fork rings when its note sounds across the room; the Quor read resonance as speech | A Quor bell struck within 1,500 of you (the domain's `BellStruck`) | Parts with a `bell` move (the Bell's tines) shiver on and off in exact 70 ms steps, six steps; Reduce motion: one pixel for a moment | About 0.4 s |

## 4. Propulsion visuals

Small pixel puffs from vents on the ship's own parts. They ride the part they sit on.

| Puff | Why | Trigger | What you see | How long |
|---|---|---|---|---|
| **Side thruster (RCS) puffs** | Small thrusters fire to push sideways or start a turn | STRAFE and dodges (the vents facing away from the slide); the start of a turn (a nose vent on one side, a tail vent on the other); a slide | 1 to 3 pixels from the vent, stepping out and fading through the ship's engine or magic colours | 2 to 4 frames (about a tenth to a fifth of a second) |
| **Retro puffs** | Forward-facing vents fire to help the brake | The start of a brake, and every fifth of a second while braking hard at speed | The same, from the forward vents | 2 to 4 frames each |
| **Venting puffs** (new) | Radiators blow off steam when the lockout ends | Heat lockout over | One small puff from every vent | 2 frames |
| **Ready click** (new) | The side thrusters test-fire when they have recharged | STRAFE ready again | One pixel from each side vent | 2 frames |

Puffs are hard pixels in palette tones (the hull's engine ramp, or its magic fire's ramp: a light core, a mid step,
a dark tail). No blur, no soft smoke.

## 5. The four ships

- **Kestrel** (Union Works, sturdy work fork): heavy, swings a pixel too far and clunks back. Mining: the two forks
  reach forward and close like clamps, the pods brace out. Cargo: the pods sag as the hold fills. Combat: the pods
  spread, the shoulder plates lift. Cruise: the pods tuck in. Heat: the pod vent caps lift. Arcshell: the shoulder
  plates open. Vents on the outside of each pod and on top of each cap. Nozzle mouths open a pixel (the old split
  "two lobes" flare is gone).
- **Needle** (Vela Dynamics, fast courier): stiff and crisp, one-frame overshoot. Cruise: the nacelles tuck in and
  back, very streamlined. Scan: the spike telescopes out. Strafe: the crispest RCS, vents on each fin tip and nacelle
  foot. Combat: the nacelles spread. Heat: the fin tips open.
- **Manta** (Pelagi, organic): soft, boneless, long lags. Warp: the wings furl back. Combat: the wings spread wide.
  Scanning: the tail curls and sways like a feeler, the barbels reach. Arcshell: the wing edges lift. Cargo: the
  tail hangs a pixel lower. Heat: the siphons drop open.
- **Taproot** (Chantry, magic-heavy): slow and creaking, no bounce. Spell cast: the prongs open wide. Arcshell
  recharge: the crystals rise off the bark. Mining: the laser slides forward, the prongs grip. Warp: the prongs fold
  in. Park: the prongs droop and nod slowly.

## 5b. The second eight (first pass)

The eight hulls built by M7-SHIP-LIFE-02 got their first modes from the ideas in `README.md` section 4b. They have
no vents yet, so they do not puff; that and a closer pass on each is the next step.

- **Burro:** the cargo tiers sag a pixel as the hold fills, fore tier first. Mining: the fork prongs splay open and
  chatter. Docking and warp: the thrusters fold in under the bar.
- **Gnat:** combat: the cannon boom jitters a pixel and the scrap plate lifts like a hackle. Scanning: the boom swings
  slowly side to side.
- **Pipit:** cruise: the nacelles settle a pixel in. Warp: the centre thruster mouth breathes as the jump spools.
- **Jackal:** mining: the claw reaches two pixels out and its jaws snap. Heat: the stolen pod judders out. Scanning:
  the mast swings side to side.
- **Lantern:** scanning: the dish sweeps side to side and the fins fan open. Mining: the sampling arm reaches forward.
- **Mule:** the racks sag tier by tier down the spine as the hold fills. Mining: the cutter telescopes out and
  chatters.
- **Wasp:** combat: the mandibles open and the outer blades lock out. Heat: the flats click open. Warp: the spike
  retracts and the blades fold in.
- **Osprey:** a missile launch drops the drone pods like bay doors. Scanning: the side modules slide out. Warp: the
  whole grid closes up a pixel toward the spine.

## 6. What it costs

Every move is data in the hull's manifest; the runtime (`src/render/ship-life.ts`) is shared. Modes change rarely:
their per-part poses are fixed numbers, blended per 60 Hz step; a pose is composed into a texture only when a pixel
changes, and cached (`ShipFx`). Puffs are a small fixed pool drawn as single pixels. Ships off screen hold their rest
pose.
