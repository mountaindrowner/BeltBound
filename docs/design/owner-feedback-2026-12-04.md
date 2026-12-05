# Owner feedback, 2026-12-04: watching their brother play

The owner watched their brother play the 0.27.0 build and spoke ideas aloud. The transcript was pasted in two parts and is kept word for word in `playtest-2026-12-04-transcript.md`. Talk that is not about BELTBORN is marked there and excluded: the brother's own game, a different game he played, a desk, college and a phone call.

This page lists every BELTBORN idea, each checked against the code at commit 53c84ec. The **#** marks the part: "1" for the first paste, "2" for the second. **Phases are not assigned yet:** the owner places them with the lead.

**What the brother did,** as far as the transcript shows:
- bought ships early (his goal: "get a big ship as soon as possible"), including a Pipit;
- swapped a laser in the Workshop;
- mined silicate;
- fabricated a drone to fetch ferrite, built on a claimed rock and sent a trade drone to sell;
- filled his refinery (100/100) and storage depot;
- was attacked while in a menu, lost his guns to a subsystem hit and was towed home;
- watched his drones strip the ferrite nearby;
- jumped through a gate.

**Kinds:**
- **New:** not built or planned.
- **Partly:** some of it exists.
- **Planned:** already in NEXT or a design paper.
- **Decision:** changes a rule or number the masterplan sets, so the owner decides first.
- **Praise:** keep it.
- **Research:** look into it before designing.

## A. Progression, economy and pacing

| # | What was said | Today | Kind |
|---|---|---|---|
| 1 | "Maybe you shouldn't be able to buy 4 new ships right in the 1st area." | Dock Nine's hangar sells all 31 hulls; only the price (and a few restricted hulls) stands in the way. The balance report (`docs/balance/FINDINGS.md`) already found progression about ten times faster than the masterplan's pacing. | Decision (joins the balance retune) |
| 1 | The brother wanted a big ship as fast as possible. Owner: starting "with a little junker and then growing" is the heart of the game. | The junker-to-fleet arc exists, but buying early lets players skip it. | Decision |
| 1, 2 | Resources "should eventually run down … a bit of a waiting time till more spawns … so that you don't just rush". Seeing the drones strip the ferrite: "more comes in … the game should continue to refresh it over time." | Rocks run out when mined. A whole sector refills only after you have been away from it for 15 minutes. Staying put never brings rocks back, and nothing shows when they return. | Partly (needs a visible regrowth rule) |
| 2 | "Should death cost you? I think so, a little bit." "Maybe they stole from your hold?" | It already does: a tow home costs a fee (10% of credits, at most 300 Cr) and 10% of raw cargo, and leaves the hull at 30%. | No change (show the loss more clearly, see F) |
| 1 | "Can you go refine stuff?" / "find this stuff? I have no idea." | Refining exists (the claimed rock's refinery and recipe jobs, M2-03), but neither player could find it. | Partly (make it findable) |
| 2 | The fun is "finding the ratio of build in and out." | Production and drone rates exist; no view shows what comes in against what goes out. | New (see B) |

## B. The home rock (claims, base building)

| # | What was said | Today | Kind |
|---|---|---|---|
| 2 | The brother liked the home rock "because he could do it in the background." | Offline and background production (M2-09). | Praise (a core pillar) |
| 1 | Engines, automated systems, factory-style automation: "that was the original portion of the game." | Drones, refinery jobs, trade drones, fleet jobs. | Praise |
| 1 | Claiming rocks "has to be way simpler and way more intuitive … simplistic, while having fun depth." Not a wall of text; icons and pictures; very simple wording. | The claim flow is mostly text. | New |
| 1 | The home rock and its menus must be "much more refined … ease of understanding." | Colony sheet (`src/ui/colony-sheet.ts`). | New |
| 2 | **See the rock as a machine:** a higher-definition view of the rock's surface with pieces added as you build; what comes in and goes out; storage and that it's full; power, batteries, what connects to what, what's powered and how much each draws. "Seeing it makes it feel better." | No visual view; the colony sheet is lists and numbers. | New (large) |
| 2 | "Your refinery is totally full, 100 out of 100" should be more obvious. | Shown as a number in the sheet. | New |
| 1 | "Your storage depot is already full?" | Storage filled early in his run. | New (check depot size and what tells you) |
| 2 | Building slots "7 out of 8" at the top left: "not obvious … has to be more prominently obvious." | Shown as a small count. | New |
| 2 | "Options to be able to upgrade what you already have. More base-building mechanics. Factorio, almost." | No building upgrades exist. | New (design first) |
| 2 | "There basically has to be a whole simplified tutorial for asteroid building." | Industry tutorials are planned (M6-TUTORIAL-01). | Planned |
| 1 | Buildings should look attached to the rock, with effects and animations so it feels populated. | Carried follow-up: building art reads poorly against the rock. | Planned |
| 1 | "You made a drone to get ferrite? That's sick." | Mining drones. | Praise |
| 1 | The trade drone: "It's sick." Give drones a design language; the selling run "should probably take a little longer." | Trade drones exist; no drone design language. | Partly (art plus a timing change) |

## C. Station menus and the Workshop

| # | What was said | Today | Kind |
|---|---|---|---|
| 1 | "Wish the menu wasn't so spread out … more centrally located, like on a screen." | The docked screens use the full width; M6-UI-PC widened them on PC. | New |
| 1 | "I do like the dock in the background." | Dock backdrops (M6-ART-WORLD). | Praise |
| 2 | The station backdrop is "just a still": add people walking, drones in and out, lights. "Just add a little flair." | The backdrop drifts slowly; nothing in it moves. | New |
| 1 | Hangar, Market, Workshop, Jobs, People should each have "its own formatting … that prioritizes what's important for the player." | The screens share one list-and-detail pattern (M6-UI-PC tuned it for PC sizes). | New |
| 1, 2 | Workshop: "you can't really see the ship." Show ships "a little more high-def, and then what it's going to look like in space, so you can just feel cool"; "the workshop needs a whole" rework. | The ship picture on the Workshop's left was too small to read in this build. | New |
| 2 | Ship interiors: "the different segments … different zones in the ship", like FTL. "We want to keep that in mind." | High-definition cutaways with rooms are recorded as Later (M6-SHIP-HD). | Planned (later) |
| 1 | "The installation fitting portion is a little confusing." He bought a part and wasn't sure it was installed. | Buying and fitting are separate steps in the Workshop. | New |
| 1 | "There should be an obvious sound effect" when you install. | Fitting plays the `ui.snap` cue (`src/audio/routing.ts`), but neither player noticed it; nothing visible happens on the ship. | Partly |
| 1 | After swapping the laser: "it's still the same looking gun." | Each module has its own snap-on kit sprite, but at phone size the swap does not read as a different gun. | Partly |
| 1 | A failed action ("you don't have any cash anymore") wasn't obvious. | Refusals give a reason line; it was missed. | Partly (make refusals louder) |
| 2 | The Pipit "is not a mining ship. But does it have a gun?" | The Hangar shows stats; a ship's role isn't stated at a glance. | New (role and loadout at a glance) |
| 2 | After buying the Pipit, PIP should say "your second ship waits in the Hangar; fly it." | A toast says "Pipit bought. It waits in the Hangar." PIP says nothing, and there is no prompt to switch. | Partly |

## D. Ships, modularity and weapons

| # | What was said | Today | Kind |
|---|---|---|---|
| 1 | "Modularity is gonna be a big part of it. Customization." | 31 hulls with slots and snap-on kits; recipes in `art/recipes/`. | Partly |
| 1, 2 | "A large catalog of ship parts." Different kinds of weapons and missiles; "look up what other games do"; a full kit of weapons and builds, an Armored Core-style building game for ships. "Let's take time to work all that out later." | Autocannon, pulse laser, missile, ion, rail and plasma guns plus the mining tools, with damage types and resistances (M4-13). | Research, later (owner: "work all that out later") |
| 1, 2 | Two guns side by side, a centre turret on top that fires in any direction, "the ability to side-mount stuff." | Mount types exist (`fixed`, `port`, `starboard`, `turret`, `broadside`, `omni`), each with arcs; which hulls offer which varies. | Partly (more hulls with side and top mounts) |
| 1 | "Retrofitting our current ships with modularity in mind." | Hulls were drawn before the kit system matured (carried follow-ups M0-06c/d). | New (an art pass over all hulls) |
| 2 | Ship part animation, "if some of the exterior sides moved a little bit." | Built, candidate: M6-SHIP-ANIM-01 (nozzles under thrust, brake and dock, idle movement). | Planned (owner review) |

## E. Dialogue, PIP, text and panels

| # | What was said | Today | Kind |
|---|---|---|---|
| 1 | When someone talks (e.g. PIP), "a little console monitor" pops out, left or centre, "and you hear the voice, not just words … audibly announced." | Every dialogue line is voiced (M5-VOICE-03). PIP's lesson cards (`src/ui/coach.ts`), toasts and HUD messages are text only. | Partly |
| 1 | Portraits move a little while speaking: "a few frames … of talking, based on what they're doing." | Portraits are still; some characters have expressions. | New (needs art) |
| 1 | The dialogue box should fill "60, 70% of the screen … still appropriate for mobile." | The dialogue sheet is at most 640 px wide with a 96×112 portrait (192×224 on large screens). | New |
| 1 | Clicking a character: the Talk button animates out of a corner frame (bottom right). Pre-built panels slide in and out, so the screen is never covered in panels. | Buttons appear in place; no slide-in frames. | New |
| 1 | Those panels take the ship's own menu style and colours. | Five monitor themes, chosen by ship (M6-UI-CRT-01); the HUD does not use them. | Partly |
| 2 | "Since there's so much text": bold key things like items, and put icons next to ores in the text, to reduce "the mental load for decision making. And improving the fun." | `[[X]]` references render in caps and a reference colour (M6-TEXT-02); no inline icons. | Partly |
| 2 | Voices are a premium edge: cheap to make. Look at other open-source voice tools on GitHub, and at what is worth paying for, for more and higher-quality voices. | Kokoro-82M (open, local); eSpeak phonemes for accents. | Research |

## F. Combat

| # | What was said | Today | Kind |
|---|---|---|---|
| 1 | "I love the animation when the ship breaks." | Break-up and explosion effects. | Praise |
| 2 | "Under attack, and you're in the menu." | The ship menu and journal pause the game; it is not confirmed which screen he was on. | New (check: every screen pauses, or warns, when an attack starts) |
| 2 | Combat starting needs "a warning that there's combat beginning, more of an obvious combat." "I could barely tell what was going on." | A hostile shooting at you says "Shooting at you" once in the target panel (M6-FIX-01); no combat-start alert. | New |
| 2 | "Your guns are offline … I don't even know what that was." | Sustained hull damage knocks subsystems out for a few seconds (M4-13); it was not understood. | Partly (explain it when it happens) |
| 1 | The enemy's firing sounds louder than the player's. | Not measured per side. | New (check the mix) |
| 1 | The player's own fire is "very minimal … I'm not sure if I'm doing it." Player shots should be bigger, louder, more obvious and flashier than the enemy's. | Shots are side-coded (teal cross ours, coral star theirs) but similar in size and weight. | New |
| 1 | "The arc thing is a little tricky." Guns should auto-follow the enemy, with visible auto-targeting. | Guns auto-aim at the selected hostile inside their arc; turrets swivel, fixed mounts don't; out of arc shows NO ARC. You still pick a target and press Attack. | Partly |
| 1 | When an enemy is behind you and a gun can't fire, the gun's movement should show it. Make that a design and functionality rule. | No such rule. | New (every mount's art shows what it can reach) |
| 1, 2 | "Enemies don't miss … there should be a way to miss or to dodge." "He doesn't miss shots." | No misses: every gun in range and arc hits; tracking only reduces damage on small ships. | Decision |
| 2 | "We're working on a bit of a mini-game for combat." | Combat timing mini-game designed (M6-COMBAT-02), awaiting the owner's yes. | Planned |
| 2 | Death moments: "portrait moments where your character is lost." | The defeat card explains the tow and fee (M6-FEEL-01); no portrait. | Partly |
| 1 | Shields and armour plating. | Both exist. | No action |

## G. World, travel and encounters

| # | What was said | Today | Kind |
|---|---|---|---|
| 2 | Random situations: "a major freighter passing by and you can either attack it or protect it", tied to factions and reputation ("a whole other conversation"). | Random encounters exist (raiders, traders in trouble, salvage pods; M6-WORLD-02). Reputation exists. No passing-freighter choice. | Partly |
| 2 | Patrols of the local governance, "whoever's in charge." | Security patrols exist (`src/domain/patrols.ts`: they check papers and hail by standing). | Partly (make them visible where each faction rules) |
| 2 | Gate jumps as a cinematic: the gate powers on, the portal opens, the ship is pulled in piece by piece, a tunnel, "their own personal journey", then arrival with a card saying where you are, perhaps relative to the galactic centre. | A jump rebuilds the scene (`src/render/flight-scene.ts`); there is no jump sequence beyond that. | New (needs a Reduce motion version; the owner switched off earlier speed effects as jarring) |
| 2 | "I have no idea what's in the background as you're going." | Neither player could tell what the background bodies were. | New (name what you're passing, e.g. on the map or on tap) |
| 2 | Background blur "a little more … maybe 10–15% more." | `DEPTH_BLUR.mix` is 0.6 (`src/render/depth-blur.ts`). | New (a tuning change, about 0.66–0.69) |
| 2 | "I do love your design style … the industrial stylings." | — | Praise |
| 1 | Ships flying into the station from far away "look like they're on the same surface". | Station traffic (M6-WORLD-02) flies in the play plane at full size. | New (depth cues: scale, a parallax layer, shade) |
| 1 | A mined-out asteroid should dissolve or break up. | Rocks fade by tint stages (carried follow-up: erosion art). | Planned |
| 1 | "Should be a bit of a docking sequence, but we've already talked about that." | Ship animation moves nozzles on docking (M6-SHIP-ANIM-01); no docking sequence, and none in the records. | New |

## H. HUD buttons

| # | What was said | Today | Kind |
|---|---|---|---|
| 2 | The Scan button "looks more like a speak button or the signal; should be more of a scan button." | The owner and brother read the icon as a signal or speak button. | New |
| 2 | Scan results: "it's letting you know there's stuff in the area, but I don't know what exactly it's telling you." | What a scan found was not clear to either player. | New |
| 2 | "What's the Talk button for?" | Its purpose wasn't clear to either player. | New |

## The owner's answers (2026-12-04, after reading this page)

1. **Ships at the first station.** Dock Nine sells "a small selection of ships, intro selection, with a peek into maybe a larger ship, but not even the largest ship or a full battleship". Who runs the station, where it is and what is going on in the sector shape that list; "we'll work that out later".
2. **Rocks regrow** in the area over time, "based on internal time or whatever": eventually, not only when you leave a sector.
3. **Misses and dodges: yes.** "The enemy ships should not be just completely 100% accurate all the time. That feels less fun."
4. **Docking sequence:** approach (stations are still to be made bigger) → a prompt to dock → autopilot docks, or you dock by hand → the ship prepares and enters a specific entrance or docking connection. 3–5 seconds at most, **skippable**.
5. **Jump sequence:** **not skippable**, "really cool … I want it to feel like we're really flying far" (gate powers on, portal opens, the ship is drawn in, a tunnel, arrival with where you are). A Reduce motion version is still required by the masterplan's accessibility rules.
6. **Defeat moments** ("talking portraits" meant this, not portraits moving while speaking): more cinematic; something visibly happens to the ship when you're beaten. Scenarios: **for most of the game, enemies disable your ship and steal from you** (today's tow plus losses, made visible). **Much later, death becomes possible**: enemies "fighting for keeps … fighting to kill you", and death reloads the most recent save. "Yeah, art for" those moments; the size of any PixelLab batch still needs the owner's cap.
7. **A design paper first** for building upgrades and the visual home rock: "really plan that out so it's really nice and aesthetically pleasing and fun and looks cool, and it's got a good visual design language."
8. **The phase list is accepted** (written into `docs/production/NEXT.md`).

Talking portraits in dialogue (portraits moving a little while speaking, item E2) were not ruled out; they stay in the dialogue phase.


## The owner on combat, 2026-12-05 (after playing the P1 build)

Verbatim, minus one aside to someone in the room:

> Did we already work on the way that fighting feels? If we did, it still doesn't feel very great. … The gun doesn't feel like it. Like there's not a deep enough shot sound. It doesn't feel like it's firing cannons in space, that kind of thing. The ship doesn't seem to be blasting. Also, the gun parabola doesn't seem to swivel enough. It should swivel at least in every area as far as it doesn't cross over the main ship. Or the mining laser. When it comes to missing dodging, I think some ships could come with like a strafe button or like a boost, a side boost, but not all. When it comes to missing, I think there should be a certain percentage of chance that like accuracy based on the gun or the gun part, so that it shoots and it misses, that there's some certain percentages. Same thing with my guns. There should be a accuracy percentage miss. I think enemies should be at least 75% accurate. Bosses maybe 80. Yeah, misses are shown by shots passing by and zooming past, either to the left or right above or below. I think difficulty should stay the same for now. Let's stay in P1 for now. Maybe possibly we can start working on that combat minigame or whatever it is, something that it makes combat more interactive by the player, other than just movement, but also their ability to attack or score extra hits or extra vital hits, and also the way that shields look, because right now they don't look like much.

Sorted into P1 tickets:
- **M6-COMBAT-05** cannon feel (deep shot sound, the ship visibly blasting) and gun and mining-laser arcs as wide as the hull allows.
- **M6-COMBAT-04** (build) accuracy per gun for both sides, hostiles 75%, bosses 80%, misses drawn passing by, a side boost on some hulls only, difficulty presets unchanged.
- **M6-SHIELD-01** shields that read: a bubble, impact ripples, collapse and recharge.
- **M6-COMBAT-02** the combat mini-game (`docs/design/combat-timing-minigame.md`), reshaped toward "extra hits or extra vital hits"; built after M6-COMBAT-04, which it sits on.


## The owner on hardpoints, 2026-12-05

> You know what might help? If you could give me the ships on a grid, and I can tell you where the weapon grids might be best to attach.

> And maybe a part of that is also adding hardpoints. So like it costs to add hardpoints to your car or to your ship, but then some of them have pre-built, but there's only so many options.

- Answered with the Hardpoint Grid page (all 31 hulls, pins for guns and the mining laser, built-in vs extra-spot pins, notes; saved to the page's database).
- Paid extra hardpoints are recorded as an owner idea in `docs/production/NEXT.md` (likely P9, M6-SHIP-MOD); not designed or built yet.


## The owner on a ship builder, 2026-12-05

> It would also be wonderful if we can customize the ships to be able to expand a little bit … add sections … like more of a custom ship builder kind of thing … customize the ship with parts and change colors … I'd like for you to think that through, but let me do this first. … a full custom ship suite within reason and logic, and the concept of expanding ships with more fuselage or more boosters or faster boosters or whatever. But that would require you to create more of a catalog to be used.

- Thought through in `docs/design/ship-builder.md` (draft). Nothing built; the Hardpoint Grid comes first.
