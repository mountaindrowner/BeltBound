# Stations as ports: the system

Ticket M7-STATION-PILOT (2026-12-10). This is the system every big station follows. Dock Nine is the first, and its numbers are given as the example. There are no per-station design files: each station's look is in `docs/design/stations/station-looks-2026-12.md`, and its own facts live in `content/sectors.json` (its berths and hull circles), its art generator and its kit (Dock Nine's in `src/render/station-life.ts`; later ports in `src/render/ports/<station>.ts`, which hold the geometry their generator draws from).

Ports so far: Dock Nine (M7-STATION-PILOT); Crown Watch and Crossing Customs (M7-STATION-01, batch 1); the Foundry Exchange (M7-STATION-02); the Freeport and the Ninth (M7-STATION-03); Helix Gate (M7-STATION-04); Procession Watch and Farwatch Lab (M7-STATION-05, the last batch of the paper).

Owner, 2026-12-10: "We do need to make stations much larger and nuanced and detailed like I had asked you to do a while ago. Complete with docking sequences, etc." Owner, 2026-12-04: "Docking sequence: approach (stations are still to be made bigger) → a prompt to dock → autopilot docks, or you dock by hand → the ship prepares and enters a specific entrance or docking connection. 3–5 seconds at most, skippable."

All of the art is candidate until the owner approves it in `docs/production/ART_REVIEW.md`.

## 1. Size and shape

- **A port is drawn at its true size, scale 1.** Dock Nine's sprite is 526x484 px, more than five times the old 96 px sprite at scale 2. A Kestrel (40x48) fits a hangar bay, a Titan (148 long) lies along the Long Arm, and a Dominion (288 long) lies along the Breakwater Pier.
- **Its hull is several circles** (`hull` in content: the main ring, then the hangar block, arm, pier, tank farm and yard). Collision, picking, rocks, the apron, map radius and lanes all use `hullReach` (the farthest edge of any circle) or every circle (`stationCircles`), both in `src/domain/docking.ts`. Every circle must lie on the sprite (a test checks this to ±2 px).
- **Union industrial look:** a habitat ring and hub, a hangar block with two roller-door bays, an arm with clamps for heavies, an external pier for capitals, a tank farm, a container yard with a crane, a mast and a radar. The humstone is drawn into the hub by the generator. The art is made by `tools/art/dock-nine-port.ts` from the berth geometry `DOCK_NINE`, with no randomness, and goes through the same recipe pipeline and style gate as every sprite (`art:compile`).
- **Recipe size limit:** stations may be up to 640 px on a side (544 until M7-STATION-04: Helix Gate is 602x610 and the Freeport is planned at 640), while every other kind stays at 288 or less (`validateRecipe`).
- **Atlas:** a sprite that will not fit the atlas page by shelves is packed by a skyline packer on the same 2048 page instead (`packAtlas` in `tools/art/lib/atlas.ts`); an atlas that fits by shelves keeps its layout.
- **Atlas pages (M7-STATION-05):** the first page is full, so a new large sprite goes on a later page: set `atlasPage` in its recipe (the painter's `emit` takes it). Page 0 never moves. Each page is its own image, frame table and light data (`sprites-n.png`, `sprites-n.json`, `sprites-light-n.png`), listed in the registry's `atlas.pages`; the game joins every page into the one 'sprites' texture (`src/render/atlas-pages.ts`), so a kit names its sprites as before.

## 2. Berths per class (content data, validated)

Each port lists `berths` in content: an id, a name the player sees, a kind, the hull classes it takes, the berth point and heading (station-local), a mouth point and a capture radius.

| Kind | Classes | Dock Nine | How a ship meets it |
| --- | --- | --- | --- |
| `hangar` | S, M | Bay One, Bay Two | flies through the roller door, under the roof, to a floor berth |
| `bay` | H | The Long Arm | comes up under the arm and is clamped from above |
| `clamp` | C | Breakwater Pier | lies alongside the pier's outer face, clamped from the side |
| `lane` | any (Crossing Customs: S, M, H) | Crossing Customs' Inspection Lane | flies in at the mouth, stops at the berth, and leaves forward through the lane's `exit` (no turn) |

A `lane` berth has an `exit` point (station-local); no other kind may. The loader refuses a lane without one, an exit on another kind, an exit inside the dock reach's edge or on the berth, an exit that is not past the berth (seen from the mouth), and one not clear of every hull circle for the widest ship of its classes.

The Foundry Exchange (M7-STATION-02) uses the same three kinds: nine hex pods (`hangar`, S and M, Pod 2-1 to 2-9), three cradles (`bay`, H) and the Third Arm (`clamp`, C), plus the Hopper.

The Freeport (M7-STATION-03) has twelve mooring spars (`hangar`, S and M, Spar 1 to Spar 13, no Spar 4: that bracket holds the crane), the Port and Starboard Holds (`bay`, H) and two capital berths (`clamp`, C): the Yoke at the bow and the Stern Bollards. That is sixteen, the limit; the paper's fourteen spars did not fit. The Ninth has three: the Inner Landing through the ward gate (`hangar`, S and M), Outer Face West (`bay`, H) and Outer Face East (`clamp`, C).

- **A rock berth** (`takesRock: true`, default false): only a ship holding a rock in its cradle is given it, and that ship is given nothing else. Every other ship never gets it. The class check ignores rock berths, so the port still needs an ordinary C berth (the Third Arm).
- **A berth hail** (`hail: {text, short}`, at most 120 and 34 characters): shown once per visit to the sector when docking starts there (`src/application/event-news.ts`). The short form is what the toast shows.
- A station may list up to 16 berths.
- A docked ship leaves from the berth it sits at.
- A hand dock needs the ship to come into a mouth's capture zone from outside it (a ship whose undock has just ended there is not caught again).

`src/content/load.ts` (with `berthProblems`) refuses a berth whose id repeats, that lists a class twice or none, whose berth or mouth lies outside the dock reach, whose mouth sits on the berth, or whose mouth is not clear of every hull circle for the widest ship of its classes. It also refuses any port that leaves out a class, so every hull can dock. Stations without berths (every other station today) keep the old way: the autopilot brings the ship to the apron.

## 3. The docking sequence (domain)

- **State:** `GameState.docking` (a `DockSequence`) while one runs, or null otherwise. It is never saved: saving settles the ship at the sequence's end first, so the save format and schema (35) do not change.
- **Prompt:** in reach, the DOCK button's reason and the target card's line name the berth: "Cleared for Bay Two", or "No berth here takes your hull". Out of reach, it says "Fly closer".
- **Autopilot (`Dock`):** `assignBerth` takes the nearest free berth for the hull's class. Then there is a line-up of 1.5 to 2.8 s round the hull to the mouth, an enter of 1.0 to 1.7 s into the berth and a lock of 0.5 s. That is 3 to 5 s in all, set by the distance, and stepped in `stepWorld` at 30 Hz. The pilot's stick is ignored while it runs, and only an allowlist of commands goes through (`ALLOWED_WHILE_DOCKING`: SKIP, selecting, firing and fire modes, choices, comms, pinning a mission, the tutorial and the pilot's name); anything else is refused with "Docking under way. Tap SKIP to finish it."
- **By hand:** fly slowly (3 to 45 per second) through a berth's capture zone, nose within 30° of the berth's heading and moving inward. The autopilot then takes the enter and lock, which take about 2 s.
- **SKIP (`SkipDocking`):** the ship is at the end at once. The result is the same state as letting the sequence run.
- **Undock:** release, back out through the mouth, then turn round clear of the hull: about 2 s for a hangar, 3 s at most (a test holds it there). From a lane it goes forward through the exit instead, nose unchanged and no turn. It can be skipped the same way.
- **What else keeps working:** turrets can fire during a sequence. A tow (the ship disabled) clears the sequence. A held rock stays in the Worldbreaker's jaws through a dock. Drones and the fleet are stepped by `stepWorld` as before; no test covers them during a sequence yet.
- **Events:** `DockingStarted`, `DockingPhase` (enter, lock, out, turn), `DockingSkipped`, `BerthCleared`, plus the existing `Docked` and `Undocked`.

## 4. Moving parts (render only)

Every part has a reason to move, and every one shows still under Reduce motion (`src/render/station-life.ts` for the cues, `src/render/station-rig.ts` for the drawing):

- **Roller doors** roll up when a ship nears that bay's mouth: the player in a sequence, or traffic within 90 px. They roll down once the bay is clear.
- **Chase lights** run along the booms, the arm and the pier toward the berth that is cleared, from the line-up until the lock.
- **Clamps** reach out to the hull's edge in the lock and draw back on release. Each ship moored at an arm or a pier is held this way.
- **Crane:** the yard crane carries a container across the yard every 22 s.
- **Radar** turns once every 6 s.
- **Beacons:** red lamps blink at the mast, the arm cab and the pier ends, and amber lamps blink at the hangar lip.
- **Work craft:** two drones fly between the tank farm and the yard, and a tug runs between the Long Arm and the pier. One dredger is moored at the Long Arm. It is hidden while the player uses that berth.
- **Lane traffic** leaves from inside a hangar and goes back into one, under the roof. A lane ship of the bay the player is using holds back: it fades in only well clear of that bay's mouth.
- **The roof** is drawn over ships in the hangar, the player included, so a ship flies in under it.

More kinds of part (M7-STATION-01; each optional on a kit, each tested in `tests/unit/station-parts.test.ts`):

- **Shows:** a fixed layer shown while a state mark holds, or only while the player is here. A mark is a mission id (done) or a flag (set), read from the state by `markHolds`; render never writes it. Crown Watch's shelves fill once mission 4.2 is done, and Banda's window lights while you dock.
- **Lamp marks and patterns:** a lamp may blink a pattern, or show only while a mark holds or does not. Crown Watch's beacon keeps the filing rhythm until the dispute is settled (mission 4.1), then blinks plainly.
- **Cranes by mark:** a crane may work only while a mark holds (Crown Watch's shelf hoist, after 4.2); otherwise it is parked.
- **Slits:** lamps along a wall that light where the player's hull is beside them (Crossing Customs' lane walls).
- **Scan bar:** a bar across a berth that sweeps the hull nose to tail through the enter and lock, with a length bracket and the length read out in 3x5 digits (drawn over the ships).
- **Curtain:** a ward across a lane's far end, shut (up) until the lock, parted (down) while the ship is moored and leaving, shut again once it is clear.
- **Boom:** a carriage on a rail that runs along a moored hull and back (a capital at Crossing Customs is scanned from outside).
- **Hoses:** fuel hoses that swing from a tank to a moored hull's side and stow when it leaves (Crown Watch's tank farm to the far clamp).
- **Own work craft and moored hull:** a kit may list its work runs (station-local paths) and the hull moored at a berth (or none) instead of Dock Nine's.
- **Lane ports in traffic:** a lane port's outbound ships fly the lane from the queue off the mouth, through the berth and out of the exit; inbound ships fly to the queue and fade there. An outbound ship holds back while the player uses the lane.

Optional kit parts (the Foundry Exchange's, M7-STATION-02; `src/render/ports/foundry-exchange.ts` holds its kit and its work craft):

- **Claws:** three fingers on a boom. They open as a ship comes and close on the hull in the lock (every pod and the Third Arm). The Hopper's claw grips the held rock instead.
- **Tugs:** small craft that meet an S, M or H ship in the line-up and push at its stern and flanks into the berth, then go back to their pads. Capitals get none.
- **The Hopper hand-over:** when the rock is sold there (`RockDelivered`), the scene gives the held-rock picture to the claw. Once the ship has backed out, the claw draws the rock into the crusher, it breaks up, the tally board ticks, chunks run down the conveyor and the crucible pours.
- **Furnace pour:** the crucible brightens and throws sparks every 14 s and after each rock.
- **Tally board:** marks in threes, one per pour.
- **Counted lamps:** a lamp may blink in counts (threes at the Foundry) and is steady while its berth is in use. Rams may be brass or steel.

Helix Gate (M7-STATION-04; `src/render/ports/helix-gate.ts`) uses the parts above and adds one:

- **Berths:** six slots (`hangar`, S and M, Slot S1 to S6) on the south pier, three a side, nose to the pier; four bays (`bay`, H, Bay N1 to N4) on the north pier; two slips (`clamp`, C, Slip A and Slip B) off the gantry rails at the north tip, crabbed in from the north. Exactly symmetric east to west.
- **Slot doors** slide north into a pocket in the pier face as you arrive and shut behind you; a boarding collar reaches out of the door to your nose. Bays take a heavy by the nose with two clamps; each slip's gantry has three clamps that reach north to a capital's flank.
- **Status strips:** one column of lamps per berth up the pier from the pyramid to your slot or bay, and one along the gantry rail to your slip, so no two berths share a lamp.
- **Welding arcs** (`weld` on a lamp): sparks on the Leviathan being built in Slip A, each on its own pattern. They are dark while the player's ship uses that berth (the moored Leviathan is hidden then too) and dark under Reduce motion (no sparks). Tested in `tests/unit/helix-gate-life.test.ts`.
- **Work craft:** a Union hauler from the east array up to the slip yard, a Union miner along the west gantry, a Helix Wasp patrolling across the south pier's tip; the Leviathan for sale lies moored in Slip A.

Optional kit parts (the Freeport's and the Ninth's, M7-STATION-03; `src/render/ports/freeport.ts` and `src/render/ports/ninth.ts`):

- **Mooring lines:** a rope from a spar's tip to the ship's berth, slack with a bow while the ship comes and drawn taut in the lock.
- **Jib crane:** a boom that swings between two angles and carries a load (the Freeport's crane swings a ring section to the scaffold, where a welder throws sparks at the seam).
- **Dishes:** a small sprite turned toward a point the scene gives it (the Freeport's dish tracks the sector's gates), in steps of a sixteenth of a turn.
- **Bubbles:** a box drawn with slow rising bubble pairs (the Freeport's tank).
- **Ward aperture:** a hexagonal ward across a berth that opens a hole just wider than the incoming ship (its width plus a margin, up to the gate's size) late in the line-up, ripples as the ship passes, and closes behind it. A readout may show the width. Traffic coming in opens it fully. The Ninth's gate is one.
- **Lamps only in use or on offer:** a lamp may be dark until its berth is in use (`onlyInUse`); it also lights when the scene offers that berth to the player (`offered`, the berth `berthFor` would give, while the ship is inside the dock reach). The Freeport's spar tips work this way: the harbour office lights the spar it will give you.
- **A sanctum as a port:** a sanctum station whose sprite is in `SANCTUM_PORTS` (`src/render/ports/ninth.ts`) draws its body, bubble, ring and orbiters at the port's size (`SanctumGeom` in `src/render/sanctum-fx.ts`; the default is the old sanctum) and places its fixture (gate frame, beams) at `fixtureAt`. Its kit runs like any port's. The sanctum's behaviour (sigils, the PIP lines, the Codex) is unchanged. The inner landing's mouth lies outside the solid bubble and its berth inside it: only the line-up is checked against the hull, so the ship passes through the gate in the enter phase.

Optional kit parts (Procession Watch's and Farwatch Lab's, M7-STATION-05; `src/render/ports/procession-watch.ts` and `src/render/ports/farwatch-lab.ts`):

- **Breaths:** a sac's rim swells a pixel out and back, each sac out of step (the Watch's Ool sacs trimming the hall).
- **Ribbons:** a ribbon vane or frond that hangs from a root along a heading and ripples toward its tip (the Watch's lower sacs, the Lab's garden).
- **Fans:** a fan of vanes at a mast's head that opens while the mast sings and folds between songs; the cyan lamp's pattern is the song, so it lights only while the fan is open.
- **Walkers:** figures crossing a ring of windows, half each way (Nimbri in the Watch's hall).
- **Dishes with their own aims, and listening dishes:** a dish may track its own points (the telescopes follow the comet, the living light) and a `listen` radius turns it to the player's ship when it is that close (the Lab's hydrophones).
- **Soft clamps:** `ram: 'soft'` draws a clamp's ram as a green padded arm (the Lab's cradles; the paper: no clamps, no hazard paint).
- **A tether berth:** a `clamp` berth held only by a line (the Watch's Long Line, the Lab's Standoff); the docking test accepts a line in place of clamps.

All are still under Reduce motion. Their tests are in `tests/unit/station-parts-05.test.ts`.

## 5. Camera and depth

- **Camera:** while a sequence runs, the view pulls toward the berth (half way between ship and berth) and widens. A capital at the pier is framed whole (`dockViewTarget`, `DOCK_VIEW` in `src/render/flight-camera.ts`). The view only changes size in whole steps, so pixels stay crisp.
- **A berth's own view aim (M7-STATION-05):** a kit may give a berth a `dockCamera` offset (station-local units added to the berth point the view pulls toward; `dockCameraOffset`). The Ninth's Inner Landing aims 120 up, so the tower stays in view while you land.
- **Depth cues for traffic far from the station:** ships far out on a lane are darker in whole tint steps, drift less against the view (parallax toward the view's centre), and past half depth they are drawn under the stations. They are never scaled, so their pixels stay crisp.

## 6. Sounds and words

- **Sounds** are four synthesized prototype cues: `dock.cleared` (two notes when the autopilot takes the helm), `dock.door` (the door motor on enter), `dock.clamp` (the clamps before the existing dock thunk) and `dock.release` (the clamps letting go). A skip and the start of a hand dock are quiet.
- **Words:** the refusals ("Docking under way. Tap SKIP to finish it.", "Leaving the berth. Tap SKIP to finish it.", "No berth here takes your hull.", "Nothing to skip."), the prompt lines, and the SKIP reasons ("Docking at Bay Two", "Leaving Bay Two"). The berth names are content. The writing pass is in `narrative/passes/2026-12-10-station-pilot-words.md`. None of these lines are voiced.

## 7. What a new port needs

1. Art: a generator or recipe at scale 1, with its moving-part layers.
2. Content: `hull` circles that lie on the sprite, `berths` covering S, M, H and C, `dockRadius` at least `hullReach` plus the widest ship, and `fieldLayout` if it moves and must keep its old rock field.
3. A kit in `STATION_KITS` for its doors, clamps, chases, cranes, radars and lamps, and any of the M7-STATION-01 parts. Put the geometry and kit in `src/render/ports/<station>.ts` and draw the art with the shared painter `tools/art/lib/port-paint.ts` (plates, tubes, trusses, hazard bands, 3x5 stencils, lighting and the recipe writer); a part may reuse another port's layer when it is the same hardware (Crown Watch uses Dock Nine's door and clamp heads). A lane leg that would cross the hull goes round it on a ring.
4. Run the tests in `tests/integration/{docking,stations}.test.ts`. They check every kit against its station's berths, the circles against the sprite, and lanes, rocks and the apron against the hull. Add the port to the per-port docking tests (every class from all round, undock, rocks kept), or give it its own test file as the Foundry has (`tests/integration/foundry-port.test.ts`).

## 8. Moving Dock Nine without losing anything

Dock Nine moved to (0, −300) to give its hull room. `fieldLayout` keeps the old station footprint as a fixed number, so the field generates exactly as before. The rocks under the new hull are then lifted out after generation: 4 of 437, and every other rock id is unchanged (there is a test for this). In an old save, an untouched lifted rock is dropped on load. A worked one is kept and moved to the end of the list. Crown Watch kept the old Dock Nine sprite until M7-STATION-01; `station.union.dock-nine` is still drawn in the intro scenes.

Crown Watch and Crossing Customs (M7-STATION-01) did not move: each keeps its old footprint as `fieldLayout` (Crown Watch r 40, Crossing Customs r 30, the old collision radius over the old scale 2), and no rock lies within their new dock reach, so none is lifted (tested).

Helix Gate (M7-STATION-04) did not move either: it stays at (300, 0) with `fieldLayout` r 52 (the old 104 over scale 2). Its dock reach is 530 (the widest ship, a Dominion of radius 113, needs that much past the gantry ends), so three rocks are lifted: `asteroid.154` under the hull, `asteroid.066` on the south apron and `asteroid.160`, the one the paper lists as 66 off. Every other rock keeps its id and place, and Sable Rook stays at (-520, 380), more than 600 from the nearest hull circle (tested in `tests/integration/helix-gate-port.test.ts`).
