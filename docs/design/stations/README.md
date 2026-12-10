# Stations as ports: the system

Ticket M7-STATION-PILOT (2026-12-10). This is the system every big station follows. Dock Nine is the first, and its numbers are given as the example. There are no per-station design files. A station's own facts live in `content/sectors.json` (its berths and hull circles), its art recipe and its kit in `src/render/station-life.ts`.

Owner, 2026-12-10: "We do need to make stations much larger and nuanced and detailed like I had asked you to do a while ago. Complete with docking sequences, etc." Owner, 2026-12-04: "Docking sequence: approach (stations are still to be made bigger) → a prompt to dock → autopilot docks, or you dock by hand → the ship prepares and enters a specific entrance or docking connection. 3–5 seconds at most, skippable."

All of the art is candidate until the owner approves it in `docs/production/ART_REVIEW.md`.

## 1. Size and shape

- **A port is drawn at its true size, scale 1.** Dock Nine's sprite is 526x484 px, more than five times the old 96 px sprite at scale 2. A Kestrel (40x48) fits a hangar bay, a Titan (148 long) lies along the Long Arm, and a Dominion (288 long) lies along the Breakwater Pier.
- **Its hull is several circles** (`hull` in content: the main ring, then the hangar block, arm, pier, tank farm and yard). Collision, picking, rocks, the apron, map radius and lanes all use `hullReach` (the farthest edge of any circle) or every circle (`stationCircles`), both in `src/domain/docking.ts`. Every circle must lie on the sprite (a test checks this to ±2 px).
- **Union industrial look:** a habitat ring and hub, a hangar block with two roller-door bays, an arm with clamps for heavies, an external pier for capitals, a tank farm, a container yard with a crane, a mast and a radar. The humstone is drawn into the hub by the generator. The art is made by `tools/art/dock-nine-port.ts` from the berth geometry `DOCK_NINE`, with no randomness, and goes through the same recipe pipeline and style gate as every sprite (`art:compile`).
- **Recipe size limit:** stations may be up to 544 px on a side, while every other kind stays at 288 or less (`validateRecipe`).

## 2. Berths per class (content data, validated)

Each port lists `berths` in content: an id, a name the player sees, a kind, the hull classes it takes, the berth point and heading (station-local), a mouth point and a capture radius.

| Kind | Classes | Dock Nine | How a ship meets it |
| --- | --- | --- | --- |
| `hangar` | S, M | Bay One, Bay Two | flies through the roller door, under the roof, to a floor berth |
| `bay` | H | The Long Arm | comes up under the arm and is clamped from above |
| `clamp` | C | Breakwater Pier | lies alongside the pier's outer face, clamped from the side |

The Foundry Exchange (M7-STATION-02) uses the same three kinds: nine hex pods (`hangar`, S and M, Pod 2-1 to 2-9), three cradles (`bay`, H) and the Third Arm (`clamp`, C), plus the Hopper.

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
- **Undock:** release, back out through the mouth, then turn round clear of the hull: about 2 s for a hangar, 3 s at most (a test holds it there). It can be skipped the same way.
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

Optional kit parts (the Foundry Exchange's, M7-STATION-02; `src/render/foundry-port.ts` holds its kit):

- **Claws:** three fingers on a boom. They open as a ship comes and close on the hull in the lock (every pod and the Third Arm). The Hopper's claw grips the held rock instead.
- **Tugs:** small craft that meet an S, M or H ship in the line-up and push at its stern and flanks into the berth, then go back to their pads. Capitals get none.
- **The Hopper hand-over:** when the rock is sold there (`RockDelivered`), the scene gives the held-rock picture to the claw. Once the ship has backed out, the claw draws the rock into the crusher, it breaks up, the tally board ticks, chunks run down the conveyor and the crucible pours.
- **Furnace pour:** the crucible brightens and throws sparks every 14 s and after each rock.
- **Tally board:** marks in threes, one per pour.
- **Counted lamps:** a lamp may blink in counts (threes at the Foundry) and is steady while its berth is in use. Rams may be brass or steel.

## 5. Camera and depth

- **Camera:** while a sequence runs, the view pulls toward the berth (half way between ship and berth) and widens. A capital at the pier is framed whole (`dockViewTarget`, `DOCK_VIEW` in `src/render/flight-camera.ts`). The view only changes size in whole steps, so pixels stay crisp.
- **Depth cues for traffic far from the station:** ships far out on a lane are darker in whole tint steps, drift less against the view (parallax toward the view's centre), and past half depth they are drawn under the stations. They are never scaled, so their pixels stay crisp.

## 6. Sounds and words

- **Sounds** are four synthesized prototype cues: `dock.cleared` (two notes when the autopilot takes the helm), `dock.door` (the door motor on enter), `dock.clamp` (the clamps before the existing dock thunk) and `dock.release` (the clamps letting go). A skip and the start of a hand dock are quiet.
- **Words:** the refusals ("Docking under way. Tap SKIP to finish it.", "Leaving the berth. Tap SKIP to finish it.", "No berth here takes your hull.", "Nothing to skip."), the prompt lines, and the SKIP reasons ("Docking at Bay Two", "Leaving Bay Two"). The berth names are content. The writing pass is in `narrative/passes/2026-12-10-station-pilot-words.md`. None of these lines are voiced.

## 7. What a new port needs

1. Art: a generator or recipe at scale 1, with its moving-part layers.
2. Content: `hull` circles that lie on the sprite, `berths` covering S, M, H and C, `dockRadius` at least `hullReach` plus the widest ship, and `fieldLayout` if it moves and must keep its old rock field.
3. A kit in `STATION_KITS` for its doors, clamps, chases, cranes, radars and lamps, and the optional parts above if the paper asks for them. Work craft go in `PORT_WORK` (`src/render/station-traffic.ts`). A lane leg that would cross the hull goes round it on a ring.
4. Run the tests in `tests/integration/{docking,stations}.test.ts` and write the port's own (as `tests/integration/foundry-port.test.ts`). They check the kit against the berths, the circles against the sprite, and lanes, rocks and the apron against the hull.

## 8. Moving Dock Nine without losing anything

Dock Nine moved to (0, −300) to give its hull room. `fieldLayout` keeps the old station footprint as a fixed number, so the field generates exactly as before. The rocks under the new hull are then lifted out after generation: 4 of 437, and every other rock id is unchanged (there is a test for this). In an old save, an untouched lifted rock is dropped on load. A worked one is kept and moved to the end of the list. Crown Watch keeps the old Dock Nine sprite (`station.union.dock-nine`) unchanged.
