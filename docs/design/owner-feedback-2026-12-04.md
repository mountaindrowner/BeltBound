# Owner feedback, 2026-12-04: watching their brother play

The owner watched their brother play the 0.27.0 build and spoke ideas aloud. The raw transcript is `playtest-2026-12-04-transcript.md`; the part where the brother showed his own game is excluded. This page lists every BELTBORN idea in it, each checked against the code as it stands (commit 53c84ec). **Phases are not assigned yet:** the owner will place them with the lead.

What the brother did, as far as the transcript shows: bought ships early (his goal: "get a big ship as soon as possible"), swapped a laser in the Workshop, mined silicate, fabricated a drone to fetch ferrite, built on a claimed rock, sent a trade drone to sell, fought pirates, filled his storage depot, and waited for rocks to come back.

Kinds: **New** = not built or planned; **Partly** = some of it exists; **Planned** = already in NEXT or a design paper; **Decision** = changes a rule or number the masterplan sets, so the owner decides first; **Praise** = keep it.

## A. Progression and economy

| # | What was said | Today | Kind |
|---|---|---|---|
| A1 | "Maybe you shouldn't be able to buy 4 new ships right in the 1st area." | Dock Nine's hangar sells all 31 hulls; only the price (and a few restricted hulls) stands in the way. The balance report (`docs/balance/FINDINGS.md`) already found progression about ten times faster than the masterplan's pacing. | Decision (joins the balance retune) |
| A2 | The brother's goal was a big ship as fast as possible. Owner: starting "with a little junker and then growing" is the heart of the game. | The junker-to-fleet arc exists; A1 lets players skip it. Gating bigger hulls by chapter, standing or a shipyard licence would protect it. | Decision |
| A3 | "Stuff should eventually run down … a bit of a waiting time till more spawns … so that you don't just rush the game." Also: mining felt like it could go on forever. | Rocks run out when mined. A whole sector refills only after you have been away from it for 15 minutes; staying put never brings rocks back, and nothing tells you when they return. | Partly (needs a visible regrowth rule) |
| A4 | "Your storage depot is already full?" | Colony storage filled early in his run. | New (check depot size and what tells you it is full) |
| A5 | "Can you go refine stuff?" / "find this stuff? I have no idea." | Refining exists (the claimed rock's refinery and recipe jobs, M2-03), but neither player could find it. | Partly (discoverability) |
| A6 | Engines, automated systems, factory-style automation: "that was the original portion of the game". | Drones, refinery jobs, trade drones, fleet jobs exist. | Praise (a core pillar to lean on) |

## B. Station menus (Dock Nine)

| # | What was said | Today | Kind |
|---|---|---|---|
| B1 | "Wish the menu wasn't so spread out … more centrally located, like on a screen." | The docked screens use the full width; M6-UI-PC widened them further on PC. | New |
| B2 | "I do like the dock in the background." | The dock backdrop (M6-ART-WORLD). | Praise |
| B3 | In the Workshop "you can't really see the ship" on the left. | The ship picture on the Workshop's left was too small to read in this build. | New |
| B4 | Hangar, Market, Workshop, Jobs, People should each have "its own formatting … that prioritizes what's important for the player." | The screens share one list-and-detail pattern (M6-UI-PC tuned it for PC sizes). | New |
| B5 | "The installation fitting portion is a little confusing." He bought a part and wasn't sure whether it was installed. | Buying and fitting are separate steps in the Workshop. | New |
| B6 | "There should be an obvious sound effect" when you install. | Fitting plays the `ui.snap` cue (`src/audio/routing.ts`), but neither player noticed it; nothing visible happens on the ship. | Partly |
| B7 | After swapping the laser: "it's still the same looking gun." | Each module has its own snap-on kit sprite, but at phone size the swap does not read as a different gun. | Partly |
| B8 | A failed action ("you don't have any cash anymore") wasn't obvious. | Refusals give a reason line; it was missed. | Partly (make refusals louder) |
| B9 | "Should be a bit of a docking sequence, but we've already talked about that." | Ship animation moves nozzles on docking (M6-SHIP-ANIM-01); no docking sequence exists, and none is in the records. | New (the owner remembers discussing it) |

## C. Ships and modularity

| # | What was said | Today | Kind |
|---|---|---|---|
| C1 | "Modularity is gonna be a big part of it. Customization." Ships should be easy to customise. | 31 hulls with slots and snap-on kits; recipes in `art/recipes/`. | Partly |
| C2 | "A large catalog of ship parts." | The module list exists; how many parts per slot type is not yet a target. | Partly |
| C3 | Two guns side by side, or a centre turret on top that fires any direction. | Mount types with arcs exist (M6-COMBAT-01); turrets swivel. Which hulls offer a centre turret varies. | Partly |
| C4 | "Retrofitting our current ships with modularity in mind." | Hulls were drawn before the kit system matured (carried follow-ups M0-06c/d). | New (an art pass over all hulls) |

## D. Dialogue, PIP and pop-out panels

| # | What was said | Today | Kind |
|---|---|---|---|
| D1 | When someone talks (e.g. PIP), "a little console monitor" pops out, left or centre, "and you hear the voice, not just words … audibly announced." | Every dialogue line is voiced (M5-VOICE-03). PIP's lesson cards (`src/ui/coach.ts`), toasts and HUD messages are text only. | Partly |
| D2 | Portraits move a little while speaking: "a few frames … of talking, based on what they're doing." | Portraits are still; expressions exist for some characters. | New (needs art; PixelLab batch or authored frames) |
| D3 | The dialogue box should fill "60, 70% of the screen … still appropriate for mobile." | The dialogue sheet is at most 640 px wide with a 96×112 portrait (192×224 on large screens). | New |
| D4 | Clicking a character: the Talk button animates out of a corner frame (bottom right). Pre-built panels slide in and out, so the screen is never covered in panels. | Buttons appear in place; no slide-in frames. | New |
| D5 | Those pop-out panels take the ship's own menu style and colours. | The five monitor themes are chosen by ship (M6-UI-CRT-01); the HUD does not use them. | Partly |

## E. Combat

| # | What was said | Today | Kind |
|---|---|---|---|
| E1 | "I love the animation when the ship breaks." | Break-up and explosion effects. | Praise |
| E2 | The enemy's firing sounds louder than the player's. | Not measured per side. | New (check the mix) |
| E3 | The player's own fire is "very minimal … I'm not sure if I'm doing it." Player shots should be bigger, louder, more obvious and flashier than the enemy's. | Shots are side-coded (teal cross ours, coral star theirs) but similar in size and weight. | New |
| E4 | "The arc thing is a little tricky." Guns should auto-follow the enemy, with visible auto-targeting showing you're targeting and firing. | Guns auto-aim at the selected hostile while it is inside their arc; turrets swivel, fixed mounts don't; out of arc shows NO ARC. You still pick a target and press Attack. | Partly |
| E5 | When an enemy is behind you and the gun can't fire, the gun's movement should show it: "a simple pivot". Make that a design and functionality rule. | No such rule. | New (a rule for every mount: the art shows what the gun can reach) |
| E6 | "Enemies don't miss … there should be a way to miss or to dodge." | There is no miss: every gun in range and arc hits; tracking only reduces damage on small ships. | Decision (a combat model change) |
| E7 | Shields and armour plating. | Both exist (shields, armour, resistances). | Praise / no action |

## F. Mining, claims and the home rock

| # | What was said | Today | Kind |
|---|---|---|---|
| F1 | Claiming rocks "has to be way simpler and way more intuitive … simplistic, while having fun depth." Not a wall of text; icons or pictures; very simple wording. | The claim flow is mostly text. | New |
| F2 | The home rock and its menus must be "much more refined in terms of menus and ease of understanding". | Colony sheet exists (`src/ui/colony-sheet.ts`). | New |
| F3 | A mined-out asteroid should dissolve or break up. | Rocks fade by tint stages (carried follow-up: erosion art). | Planned |
| F4 | Buildings on the rock should look attached, with effects and animations so it feels populated. | Carried follow-up: building art reads poorly against the rock. | Planned |
| F5 | "You made a drone to get ferrite? That's sick." | Mining drones. | Praise |
| F6 | The trade drone selling: "It's sick." Give drones a design language; the selling run "should probably take a little longer". | Trade drones exist; no drone design language document. | Partly (art plus a timing change) |

## G. World

| # | What was said | Today | Kind |
|---|---|---|---|
| G1 | Ships flying into the station from far away "look like they're on the same surface". | Station traffic (M6-WORLD-02) flies in the play plane at full size. | New (depth cues: scale, parallax layer, shade) |

## Decisions for the owner

1. **A1/A2:** gate bigger hulls (by chapter, standing or a shipyard licence) and fold this into the balance retune?
2. **A3:** rocks regrow in place after a visible wait, rather than only when you leave a sector?
3. **E6:** add misses and dodging (a hit chance by speed, size and tracking), or keep "always hits" and give defence through shields and evasion modules?
4. **B9:** what the docking sequence should be (the earlier discussion isn't in the records).
5. **D2:** talking portraits need art: a PixelLab batch or authored frames, and a budget.
