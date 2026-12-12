# Interactive physicality: research and where BELTBORN can use it

Status: **research and design paper only, nothing built** (M7-PHYSICALITY-01, 2026-12-11). No game code, art, save or
content changed. Every proposal is a starting point for the owner to pick from.

Owner, 2026-12-11: "Let's also after that identify a few places we can add what is described as interactive
physicality. Let's do research into that and what is best and favorite and we can seek to add some in our own game."

## In one page

- **What it means.** "Interactive physicality" is not a named term with one source. It is used loosely to mean
  *things in a game behave as if they have weight, structure and material, and the player can push on them and see,
  hear and feel them answer.* The ideas behind it are well studied under other names: **game feel**, **juice**,
  **physics-driven play**, **procedural animation**, **diegetic (in-world) interfaces** and **haptics**.
- **What players love.** The best-loved moments share a few traits. You can see the cause before the effect. Heavy
  things are slow to start and slow to stop. Things break along their own structure. Sound (and, on a phone, a buzz)
  lands on the exact same frame as the picture. What you break or move stays that way. And you handle things
  directly, not through a list.
- **Where BELTBORN already is.** Further along than most. Ships turn about their centre of mass with inertia; their
  own parts move (ship life); knocked meteoroids drift and spring home; the Worldbreaker holds rocks in a field; station
  clamps reach for the hull; hits have hitstop, debris and shake. The gaps are in **mining's last moment**, **touch
  and haptics**, **salvage**, **drones**, **boarding** and **the menus**.
- **Suggested first three** (section 6): **rocks that crack and break apart as you mine them**; **phone haptics
  through a platform adapter, tied to the sound cues**; **a stamp and a lever on the ship's monitor**. All three are
  render, UI or platform work: no game rule, no save change, no determinism risk.

## 1. What the term means

### 1.1 The phrase itself

We searched for "interactive physicality" in game design writing, criticism and research. It has **no single
source**. Most uses are loose: tangible and exercise games use it for the player's own body; game-feel writing uses
it for the sense that game objects are physical.

The closest root is Steve Swink's book *Game Feel* (2009). Swink defines game feel as "real-time control of virtual
objects in a simulated space, with interactions emphasized by polish". Polish is the layer that sells the physical
nature of things: animation, sound, particles, camera. A University of Montana thesis paraphrases Swink's "harmony"
test as every element of the game working together "to suggest an interactive physicality"
(https://scholarworks.umt.edu/cgi/viewcontent.cgi?article=12244&context=etd). That is the nearest thing to an origin
we found. We could not open Swink's book to confirm the exact wording.

**Working definition for this paper:** things in BELTBORN should behave as if they have mass, structure and material;
the player should be able to push on them; and the game should answer in picture, sound and touch at the same moment.

### 1.2 The established ideas it draws on

| Idea | What it says | Key sources |
|---|---|---|
| **Game feel** (Swink) | Real-time control, a simulated space, and polish that emphasises the interactions. | Swink, *Game Feel* (2009); summary: https://en.wikipedia.org/wiki/Game_feel ; chapter 1: https://puccjogos.github.io/balanceamento-2017-1s/materiais/GameFeel_Chap1.pdf |
| **Game feel, the survey** | Pichlmair and Johansen sort game feel into three parts: "physicality, amplification, and support". Polish takes the shape of *tuning* (physicality), *juicing* (amplification) and *streamlining* (support). Tuning physicality gives cohesion and predictability. | Pichlmair & Johansen, "Designing Game Feel: A Survey", IEEE Transactions on Games 14(2), 2022: https://arxiv.org/abs/2011.09201 |
| **Juice** | Take a dull, working Breakout and add tweening, squash and stretch, sound, particles and shake, without changing a rule: it becomes a different game. | Jonasson & Purho, "Juice it or lose it" (2012): https://talksaboutgames.tumblr.com/post/82715366324/juice-it-or-lose-it-martin-jonasson-petri ; counterpoint, Folmer Kelly, "Don't juice it or lose it": https://www.gamedeveloper.com/design/video-indies-resist-the-urge-to-juice-it-or-lose-it- |
| **Screenshake and permanence** | Jan Willem Nijman (Vlambeer) adds about 30 small changes to a dull shooter; among them bigger impacts, kickback and *permanence* (things that stay on screen after they happen). | "The art of screenshake", Control Conference, Amsterdam, 2013: https://www.gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games |
| **Forgiveness** | Hidden help (coyote time, jump buffering, corner correction) makes precise control feel fair. | Maddy Thorson, "Celeste & Forgiveness": https://maddymakesgames.com/articles/celeste_and_forgiveness/ |
| **Physics-driven and systemic play** | Build systems that make fun things happen, not set pieces. Everything that can move runs on physics, so it all combines. | Tears of the Kingdom GDC 2024 talk, reported by Shacknews: https://shacknews.com/article/139210/zelda-totk-gdc-2024-panel-recap and Digital Trends: https://digitaltrends.com/computing/how-nintendo-designed-tears-of-the-kingdom-physics |
| **Procedural animation** | Bodies moved by code and simple physics, not by fixed clips, so they react to the world. | Rain World, GDC 2016 Animation Bootcamp (Jakobsson, Therrien): https://gamedeveloper.com/art/video-animating-i-rain-world-i-and-its-many-squishy-stretchy-creatures ; Unity interview: https://unity.com/blog/exploring-procedural-design-rain-world |
| **Diegetic and tactile interfaces** | Information as an object in the world (Dead Space's health bar on Isaac's spine); paperwork as objects on a desk (Papers, Please). | Dead Space UI talk: https://gamedeveloper.com/design/video-designing-i-dead-space-i-s-immersive-user-interface ; https://www.hudsandguis.com/2012/08/22/dead-space-2-diegetic-interface-design |
| **Mobile haptics** | Short, crisp, few. Tie each one to a picture and a sound. Let players turn them off. | Apple HIG, Playing haptics: https://developer.apple.com/design/human-interface-guidelines/playing-haptics ; Android haptics principles: https://developer.android.com/develop/ui/views/haptics/haptics-principles |

## 2. Best-loved examples

What each game does, why players love it, and the principle we take from it. Quoted words are kept short and come
from the source named; see "What could not be checked" at the end.

| Game | The interaction | Why players love it | Principle for us | Sources |
|---|---|---|---|---|
| **Hardspace: Shipbreaker** (Blackbird, 2020/22) | Cutting a ship apart in zero g: cut along joints, grapple pieces, sort them into the barge, furnace or processor; the reactor is a tense set piece. | Developers wanted everything to feel "really heavy and physical", cutting to feel dangerous; director Trey Smith calls the player a "zero-g surgeon". Reviewers single out mass: a big section will not budge with the base grapple until it is upgraded; tethers let you chain scrap. PC Gamer: the core shipbreaking is "consistently satisfying". | Mass you can feel; things come apart along their own joints; a tool that pulls has a limit. | https://www.pcgamesn.com/hardspace-shipbreaker/gameplay ; https://www.gamedeveloper.com/production/inside-the-twisting-turning-development-of-i-hardspace-shipbreaker-i- ; https://www.pcgamer.com/hardspace-shipbreaker-review ; https://www.gamewatcher.com/reviews/hardspace-shipbreaker-review/13188 ; https://www.vice.com/en/article/hardspace-shipbreaker-early-access-review |
| **Outer Wilds** (Mobius, 2019) | A "ramshackle" ship flown with several thrusters against real gravity; landing takes care; the scout probe can even be fired as a thruster (Newton's third law). | The ship's clumsiness is part of its charm; mastering the flight feels earned; the physics gives the solar system a life of its own. | Inertia that you learn, not fight; one tool with more than one physical use. | https://www.vice.com/en/article/pkpde9/how-outer-wilds-developers-mobius-digital-made-space-physics-fun ; https://gameinformer.com/review/outer-wilds/wonder-and-frustration-intertwined ; https://wireframe.raspberrypi.com/articles/the-cosmic-cataclysmic-wonder-of-outer-wilds ; https://www.pressreader.com/australia/edge/20190104/281505047327666 |
| **Teardown** (Tuxedo Labs, 2020) | Every wall and object is voxels that break, fall and can be carried or stacked. | Reviews: destruction is "extremely satisfying"; holes you make stay and become your route. Dennis Gustafsson wanted destruction "used for actual gameplay and not just as an effect". Weak spot: no structural stress, so a building can hang from one voxel. | Breaking that changes the world and stays changed; designers set no single path. Also: Teardown syncs multiplayer destruction by determinism, as our sim is built. | https://www.pcgamer.com/teardown-review/ ; https://www.techradar.com/gaming/consoles-pc/teardown-devs-top-priority-is-always-physics-the-game-can-come-later ; https://80.lv/articles/teardown-developer-breaks-down-multiplayer-and-voxel-destruction-tech ; https://Techraptor.net/gaming/reviews/review-teardown |
| **Deep Rock Galactic** (Ghost Ship, 2020) | All terrain can be dug; picks and drills chip rock with chunky sound; on PS5 the DualSense adds haptics to digging. | Game Informer: it turns "drudgery into something thrilling, repeatable, and fun"; breaking into a cavern is "immensely satisfying". Players credit the clink of tools for immersion. | Constant small cause and effect on the core loop; sound and touch carry the weight. | https://www.gameinformer.com/review/deep-rock-galactic/deep-rock-galactic-review-off-to-work-we-go ; https://gamingtrend.com/feature/reviews/deep-rock-galactic-review-rock-solid ; https://blog.playstation.com/?p=359486 ; https://devtrackers.gg/deep-rock-galactic/p/049de3d7-a-final-rock-and-stone-for-the-sonic-architect-of-deep-rock-galactic |
| **Kerbal Space Program** (Squad, 2015) | Rockets built from parts fly (and fail) by real physics. | Failure is funny and teaches: KSP 2's creative director, Nate Simpson: the Kerbonauts "remind you that failure is actually laudable and funny". But players push back when wobble feels like a bug, not their own mistake. | Physics must be fair and readable; failure you caused is fun, failure the engine caused is not. | https://www.space.com/kerbal-space-program-10th-anniversary ; https://forum.kerbalspaceprogram.com/topic/213845-wobbly-rockets/page/2 ; https://www.pcgamer.com/au/kerbal-space-program-review |
| **Rain World** (Videocult, 2017) | Slugcat and every creature are moved by code and simple physics (the slugcat is two linked balls), not fixed clips. | Critics praised the procedural animation even when they disliked the difficulty; one called it a likely "milestone in animation". Creatures feel alive because they react to the world. | Procedural motion makes bodies answer the world; our ship life already does this for ships. | https://gamedeveloper.com/art/video-animating-i-rain-world-i-and-its-many-squishy-stretchy-creatures ; https://unity.com/blog/exploring-procedural-design-rain-world ; https://techraptor.net/content/rain-world-review-raining-death |
| **Noita** (Nolla, 2020) | Every pixel is simulated: sand falls, oil burns, ice melts, walls break. | Pixel art where every pixel is material; chain reactions players did not plan. | Pixel art can be physical; material rules make surprises. | https://gdcvault.com/play/1025695/Exploring-the-Tech-and-Design ; https://80.lv/articles/noita-a-game-based-on-falling-sand-simulation/ ; https://www.pcgamer.com/au/noita-is-a-hilarious-horrifying-wizard-death-experiment-where-every-pixel-is-simulated |
| **Death Stranding** (Kojima, 2019) | Cargo stacked on Sam's back changes his balance; heavy loads tilt him on slopes and turns; you lean to correct. | The load is visible and felt in every step; placing it is a choice. Some players find it frustrating by design. | Cargo you can see and that changes handling; keep it optional on phone. | https://www.gamedeveloper.com/design/a-design-discussion-on-death-stranding ; https://techradar.com/how-to/death-stranding-cargo-management-how-to-efficiently-spread-your-cargo-weight |
| **Papers, Please** (Lucas Pope, 2013) | Documents are dragged around a cramped desk; a stamp bar slides out; stamps thunk down slightly off-centre. | Players remember the clack of the shutter and the stamp sound. A fan wiki says early drag-the-stamp felt unresponsive, so Pope made the sliding stamp bar. | Direct handling of a few objects; the stamp is a moment you feel. | https://www.gamedeveloper.com/design/designing-the-bleak-genius-of-i-papers-please-i- ; https://dukope.com/devlogs/papers-please/tig-03 ; https://papersplease.fandom.com/wiki/Papers,_Please |
| **Inscryption** (Daniel Mullins, 2021) | Damage is teeth dropped on a brass scale; life is candles; you can stand up and handle items in the cabin. | The game's numbers are objects on a table; it feels like a ritual. | Show numbers as physical things. | https://www.pcgamer.com/inscryption-review ; https://gamesradar.com/have-you-tried-building-an-animal-army-fueled-by-dead-squirrels-in-the-madhouse-deckbuilder-inscryption ; https://dl.digra.org/index.php/dl/article/download/2474/2467/2503 |
| **Half-Life: Alyx** (Valve, 2020) | Gravity gloves: point, flick, and the object flies to your hand in an easy arc. | Grabbing anything feels natural; the arc is tuned to be easy to catch. Valve notes a limit: without force feedback, heavy things cannot push back. | Help the hand: magnet the last bit so a grab never misses. | https://www.engadget.com/2020/03/31/half-life-alyx-valve-interview-vr/ ; https://www.roadtovr.com/these-details-make-half-life-alyx-unlike-any-other-vr-game-inside-xr-design/ ; https://uploadvr.com/valve-interview-half-life-alyx/ |
| **Breath of the Wild / Tears of the Kingdom** (Nintendo) | Ultrahand glues anything to anything; every object runs on physics; sounds are made from each object's material, size and shape. | Players invent their own answers; the team says its aim was a system that makes fun happen. | One consistent rule set; sound follows the material. | https://shacknews.com/article/139210/zelda-totk-gdc-2024-panel-recap ; https://www.zeldadungeon.net/tears-of-the-kingdom-had-a-physics-engine-for-sound-developers-share/ ; https://gamesradar.com/tears-of-the-kingdom-dev-describes-utterly-chaotic-ultrahand-development-it-broke-it-went-flying |
| **Townscaper** (Oskar Stålberg, 2020) | Tap to place a block; the town reshapes itself around it with a soft "plop". | Stålberg calls it "more of a toy"; a reviewer says the plop "never gets old". | A tiny action with an instant, generous answer. | https://pcgamer.com/townscapers-developer-on-how-its-radically-casual-design-is-inspiring-a-new-wave-of-low-stress-builders-to-adapt-the-blueprint ; https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making |
| **Lunar Lander** (Atari, 1979) and **Thrust** (1986) | Lunar Lander: a spring-loaded thrust lever with ten levels; a hard landing on the pad is still a crash. Thrust: you lift a pod on a tether and it swings like a pendulum behind you. | Graded control rewards a light touch; in Thrust every move of the ship swings the pod, and an uncontrolled swing drags you into the wall. | Resistance and give; a towed load with its own momentum. | https://en.wikipedia.org/wiki/Lunar_Lander_(1979_video_game) ; https://arcade-museum.com/Videogame/lunar-lander ; https://en.wikipedia.org/wiki/Thrust_(video_game) ; https://redparsley.blogspot.com/2016/08/gravity-games-5.html |
| **Angry Birds** (Rovio, 2009) | Pull the sling back with a finger; the further you pull, the harder it flies; blocks topple. | Wikipedia: aiming was tuned so players could tell why they missed, and blocks were tuned to be more satisfying to break. | Touch-native anticipation (pull, hold, release); readable failure. | https://en.wikipedia.org/wiki/Angry_Birds_(video_game) ; https://techradar.com/news/software/applications/the-physics-of-angry-birds-how-it-works-1067809 |
| **Alto's Adventure** (Snowman) and mobile haptics | One of the first iOS games to add Taptic Engine feedback (2016, iPhone 7). | A light tap on landings and tricks makes the phone feel like the board. | Haptics on a phone: few, crisp, tied to an event. | https://www.macrumors.com/2016/09/29/altos-adventure-taptic-engine-haptic-feedback/ |
| **Celeste** (2018) | Coyote time, jump buffering and corner nudges. | Very hard, yet players feel supported. | Physical rules need hidden forgiveness, more so on touch. | https://maddymakesgames.com/articles/celeste_and_forgiveness/ |
| **Dead Space** (2008) | Health on the suit's spine, menus as holograms in the world. | Information is an object in the world; the eye stays on the action. | Our monitor menus are already in-world (M6-UI-CRT-01); push that further with handled objects. | https://gamedeveloper.com/design/video-designing-i-dead-space-i-s-immersive-user-interface ; https://www.hudsandguis.com/2012/08/22/dead-space-2-diegetic-interface-design |

## 3. The principles

What makes physicality feel good, distilled from the examples. Each one names where BELTBORN already does it.

1. **Weight and inertia.** Heavy things start slowly, stop slowly and push back (Hardspace's 3,000 kg section, Thrust's
   pod, Death Stranding's load). *Already ours:* flight inertia, centre-of-mass turning, the Worldbreaker's held rock
   that slows the turn (`src/domain/cradle.ts` `carryProfile`), cargo sag in ship life.
2. **Anticipation and follow-through.** A small wind-up before, an overshoot and settle after (Angry Birds' pull;
   the old animation principles). *Already ours:* ship life is built on it (`docs/design/ship-life/README.md` §1.2).
3. **Resistance and give.** Things resist, then yield at a threshold (Lunar Lander's sprung lever, a cut that takes a
   moment). Give is the reward. *Partly ours:* the meteoroid spring home (`src/domain/rocks.ts`).
4. **See the cause, then the effect.** Every effect has a visible cause, and failure reads (Angry Birds, KSP when it
   is fair, Deep Rock's every swing). *Already ours:* telegraphs, the aim line, the beam.
5. **Material and structure.** Things break along their own structure and sound like what they are (Teardown, Noita,
   Hardspace joints, Tears of the Kingdom's material sound). *Gap:* our rocks darken in three tint steps and vanish.
6. **Sound and touch on the same frame.** The picture, the sound and the buzz land together (Papers, Please stamp,
   Deep Rock on DualSense, Apple and Android guidance). *Gap:* no haptics at all yet.
7. **Things persist.** What you broke or moved stays that way for a while (Teardown holes, Vlambeer's "permanence").
   *Partly ours:* hull chunks after a kill (`src/render/hit-juice.ts`).
8. **Direct handling over menus.** Grab, press, pull and stamp instead of picking from a list (Papers, Please,
   Inscryption, Alyx, Dead Space). *Partly ours:* manual docking into capture zones; the menus are an in-world monitor
   but every control is still a plain button.
9. **Forgiveness.** Physics must not punish the hand: magnet the last bit, buffer the input, never make the player
   fight the engine (Celeste, Alyx's catch arc, KSP's wobble backlash). This matters most on a touch screen.
10. **Restraint.** Fewer, better effects. Android's guidance opens with "Less is more"; Folmer Kelly warns that juice
    can cost immersion. Our art rules already say the hull must read first and effects stay few.

## 4. What BELTBORN already has (checked in the code, 2026-12-11)

So the owner can see the gaps, here is what is already physical:

- **Flight:** inertia, turn rate that builds and eases, the turn about the centre of mass (`src/domain/flight.ts`);
  camera lead and thrust push (`src/render/flight-camera.ts`); speed dust (`src/render/motion-dust.ts`).
- **Ship life:** parts surge, brake, lean, recoil, jolt, shudder on a rock bump, sag with cargo, clamp on a rock
  (`src/render/ship-life.ts`, `art/recipes/ship-life/`).
- **Rocks:** meteoroids knocked loose drift and spring home, saved in state (`src/domain/rocks.ts`); ore fragments fly
  from the rock to the hold while mining; worked rocks darken in three steps and disappear when empty
  (`src/render/flight-scene.ts` `syncRocks`).
- **Rock capture:** the Worldbreaker's arms, lock pins and stasis field round a held rock (`src/domain/cradle.ts`,
  `src/render/cradle-rig.ts`, `src/render/stasis-field.ts`).
- **Docking:** autopilot or by hand through a capture zone; clamps that reach and lock; doors, cranes, the Foundry's
  Hopper claw that takes your rock to the crusher (`src/domain/docking.ts`, `src/render/station-life.ts`,
  `src/render/station-rig.ts`).
- **Combat:** hitstop, drifting hull chunks after a kill, shake (`src/render/hit-juice.ts`).
- **Gaps:** no haptics anywhere (no adapter, no setting; the masterplan asks for haptic toggles in Part IV §4 and
  §13); salvage and wreck recovery are instant buttons (`Salvage`, `RecoverWreck` in `src/domain/commands.ts`); colony
  drones carry real cargo (`src/domain/drones.ts`) but are drawn empty; boarding is a dashed line and a ring; the
  masterplan's overflow ore "bundle" (Part IV §5) is not built; menu controls are plain buttons.

## 5. Proposals, ranked

Ranked by how much the player feels it, against cost and risk. "Render-only" means presentation: it reads the game
state and never writes it, so determinism and saves are untouched (the rule in CLAUDE.md). "Domain" means a new game
rule in `src/domain`, stepped at 30 Hz, with tests and usually a save schema bump (today 35,
`src/application/save-codec.ts`). Sizes are agent work: **small** is one short ticket in a few files; **medium** is
one ticket with a new module, tests and a browser capture; **large** is several tickets with domain rules and a save
change.

Every proposal follows the art rules: whole pixels, palette colours only, light from the upper left, nothing allocated
per frame, and a defined pose under Reduce motion (`art/style/depth-and-shapes.md` §6, ship-life §1).

### 1. Rocks that crack and break apart as you mine them

- **What the player does and sees.** Mining stays the same: select, beam, hold fills. But the rock answers. Each rock
  has two or three seams, picked from its id. As it empties, a crack runs along a seam a few pixels at a time,
  starting where the beam touches. A chip of the rock's own colour jumps off at each crack step. At the last unit the
  rock splits along its seams into two to four pieces that drift apart slowly, tumble a step or two, and crumble away
  in whole-pixel steps. A soft "crack" sound at each step and a deeper "break" at the end.
- **Draws on.** Material and structure (Teardown, Noita, Hardspace's joints); see the cause, then the effect (Deep
  Rock's chipping); things persist for a moment. Masterplan §10.3 already asks for "endpoint sparks, fragments drawn
  toward hold".
- **Kind.** Render-only. Seams come from a hash of the sector seed and rock id, as `src/domain/rock-looks.ts` already
  does, so a rock always cracks the same way and the sim never sees it. The crack stage follows `remaining /
  initialYield`, which the renderer already reads. No save change: a mined-out rock is gone in the game, and the
  pieces are only its last frames on screen.
- **Files.** `src/render/flight-scene.ts` (`syncRocks`, the ore fragments); a new pure module such as
  `src/render/rock-break.ts` (seams, crack stage, pieces); `src/domain/rock-looks.ts` (read only, the hash);
  optionally seam hints per form in `art/recipes/asteroids.json`; a crack and a break cue in `src/audio/routing.ts`
  and `src/app/audio-director.ts`.
- **Risks.** 1x readability: a one-pixel crack on a 22-pixel meteoroid must stay dark enough to read, and must not
  hide the bright lode that marks a rich rock (`rock-looks.ts`). Performance: pieces from a pool with a hard cap, as
  hit-juice does. Reduce motion: cracks still show (they tell you how empty the rock is); the end is a two-step
  crumble with no drift. A Falserock's crust cracking already means "it is waking": seams must look different (straight
  breaks, not the crust's peel) so the two never read the same. Art is candidate until the owner approves it.
- **Size.** Medium.
- **Later, optional (domain):** the last break leaves one meteoroid-sized chunk that obeys `src/domain/rocks.ts` and
  can be bumped or mined. That is a save change and a field-refill rule; leave it until the render version is liked.

### 2. Phone haptics through a platform adapter, tied to the sound

- **What the player does and sees.** Nothing new to see; the phone answers in the hand. A short crisp tap when the
  docking clamps lock, when a rock breaks, when a heavy shot lands on you, when the stamp (proposal 3) comes down,
  when the Worldbreaker's pins lock on a rock. A softer tick on menu selections. Never on every gunshot or every ore
  unit. A **Haptics** switch in Settings.
- **Draws on.** Sound and touch on the same frame (Deep Rock on DualSense, Alto's Adventure); Apple and Android
  guidance: short haptics for discrete events, design picture, sound and haptic together, let people turn them off,
  "less is more". The masterplan asks for haptic toggles (Part IV §4, §13) and "limited shake/haptic optional" (§10.3).
- **Kind.** Platform and render-only. A new adapter (`src/platform/haptics/`) with a few named cues (light, medium,
  heavy, selection, success, warning). A small router maps game events to cues the same way `src/audio/routing.ts`
  maps them to sounds, with the same rate limits, so sound and haptic fire on the same event. No game state, no save
  (the switch is a device setting, like Reduce motion).
- **Where it works.** In the browser, Android Chrome supports the Vibration API; **iPhone browsers do not** (Safari
  never shipped it: https://caniuse.com/vibration ; https://w3c.github.io/vibration/reports/implementation.html).
  Real iPhone haptics need the native app. The repository has no native project yet (ADR 0001: "no
  Capacitor/native project"). When there is one, the official `@capacitor/haptics` plugin offers impact, notification
  and selection feedback (https://capacitorjs.com/docs/apis/haptics). Adding it needs the owner's approval and the
  package check in `.claude/rules/security.md`. Until then the adapter is web-only and does nothing on iPhone.
- **Files.** New `src/platform/haptics/` (interface, web adapter, no-op adapter); `src/app/audio-director.ts` or a
  sibling `haptics-director.ts` to fire cues from the same events; `src/ui/settings.ts` (the switch);
  `src/ui/press.ts` and `src/platform/input/press-router.ts` for menu ticks.
- **Risks.** Battery and annoyance if overused: keep a short list and a rate limit. Some players dislike buzz: the
  switch, and follow the system setting where the platform exposes it. Cannot be judged in headless Chromium: it needs
  a real Android phone, and an iPhone once there is a native build. Reduce motion does not turn haptics off; they are
  their own switch.
- **Size.** Small (web adapter, router, switch). The native part is a later small ticket after the owner approves a
  native project.

### 3. A stamp and a lever on the ship's monitor

- **What the player does and sees.** On the station terminal, selling ore and accepting a contract use a rubber
  stamp: tap the button and a stamp drops onto the manifest, squashes a pixel, and leaves an ink mark that stays on
  that row until you leave the page. Undocking is a lever: tap or pull it down and it clunks into place, the monitor
  flickers, and the ship releases. Tapping still works everywhere; dragging is never required.
- **Draws on.** Direct handling (Papers, Please's stamp bar and its sound, Inscryption's objects); Dead Space's
  in-world interface; Townscaper's instant generous answer. Masterplan §10.3: "snap module with tactile click".
- **Kind.** UI-only. The stamp and the lever send exactly the commands the buttons send today (`SellAll`,
  `AcceptContract`, `Undock`, all validated by the domain). Nothing else changes.
- **Files.** `src/ui/station.ts` (sell and contract buttons), `src/ui/panels.ts` (Undock), `src/ui/menus.css` and
  `src/ui/monitor.ts` (the monitor skin), `src/ui/press.ts` (press feedback), sound cues in `src/audio/routing.ts`.
- **Risks.** Speed: a repeated action must not get slower; the stamp lands within about a tenth of a second and never
  blocks the next tap. Accessibility: keyboard Enter and screen readers keep the plain button underneath; Reduce
  motion shows the mark with no travel. Phone layout: the stamp must fit the real button box at 844x390. Any new label
  goes through the narrative-writing skill.
- **Size.** Small to medium (small for the sell stamp alone).

### 4. Drones that visibly carry their load

- **What the player does and sees.** A colony's mining drone flies out empty, works the rock, and comes back with an
  ore bundle in the rock's colour slung under it. Loaded, it flies a pixel nose-heavy and swings wide on turns. At its
  bay it drops the bundle with a small bounce. Cargo drones carry a crate to the station and come back empty.
- **Draws on.** Objects that persist and show their weight (Death Stranding's visible load); see the cause (every unit
  a drone moves is already real, `src/domain/drones.ts`: now you see it).
- **Kind.** Render-only. The drone's cargo is already in state (`d.cargo`, its phase). The bundle size follows the load.
- **Files.** `src/render/flight-scene.ts` (`syncDrones`), `src/domain/drones.ts` (read only), `art/recipes/drones/`
  (a bundle drawing per resource family, or pixels drawn from the palette).
- **Risks.** Drones are tiny (11 to 12 pixels): the bundle is 2 to 3 pixels and must read on dark rock. The owner
  removed "crates, nets and tow chain" from the Burro in ship life version 1 (owner, 2026-12-07,
  `docs/design/ship-life/README.md`); this is different
  (it is the drone's real cargo, not decoration on a hull), but the owner should see it before it spreads. Reduce
  motion: the bundle shows, no swing.
- **Size.** Small.

### 5. A boarding pod that flies, bites and cuts in

- **What the player does and sees.** Today a dashed line and a closing ring show the five-second boarding link. With
  this, a small pod launches from your ship, flies the line, and bites onto the target's hull: both ships jolt a
  pixel, the target shudders, and sparks show at the breach as the team cuts in. The ring still shows progress. If the
  link breaks (you fly out of range), the pod lets go and drifts back.
- **Draws on.** Anticipation and follow-through; see the cause; Hardspace's cutting; Alyx's object that flies to its
  mark in an easy arc.
- **Kind.** Render-only. Boarding is already a domain rule with `state.boarding.ticks` and `LINK_TICKS`
  (`src/domain/boarding.ts`); the pod's position is a function of those ticks. Ship life already has a `board`
  signal.
- **Files.** `src/render/flight-scene.ts` (the boarding draw), `src/render/ship-life.ts` (the `board` signal and the
  hit jolt for the target), `src/render/hostile-life.ts` (the target's shudder), a sprite in `art/recipes/` (candidate).
- **Risks.** Small at 1x (the pod is a few pixels); sparks must stay few. Reduce motion: the pod is drawn at its spot,
  no jolt.
- **Size.** Medium.

### 6. Scrapes and bumps that carry weight

- **What the player does and sees.** Touching rocks feels like touching rock. A meteoroid knocked aside clicks and
  spins off (already there). Sliding along a boulder throws a spray of dust in the rock's colour from the contact
  point, a grinding sound, and the ship shudders; a hard knock nudges the camera a pixel. A heavy hull shoves harder
  than a light one (already in the rule).
- **Draws on.** Weight and inertia; sound and touch together; resistance and give.
- **Kind.** Mostly render-only. Meteoroid bumps already raise `RockBumped` (`src/domain/rocks.ts`). Ships slide off
  boulders and stations with no event, so the scrape needs either a new domain event (no state, no save change) or the
  renderer measuring contact itself. The event is cleaner.
- **Files.** `src/domain/rocks.ts` (the slide; a `RockScraped` event), `src/domain/state.ts` (the event type),
  `src/render/flight-scene.ts` (dust at the contact), `src/render/ship-life.ts` (the existing `shudder`),
  `src/audio/routing.ts` (a grind cue), proposal 2's haptics.
- **Risks.** Noise: a pilot hugging a rock must not get a constant buzz; rate-limit like `ui.snap`. Reduce motion and
  Screen effects off: no camera nudge, fewer specks.
- **Size.** Small.

### 7. Ore that spills and floats: overflow bundles to scoop up

- **What the player does and sees.** When the hold fills while mining, the extra ore no longer just stops: it spills as
  a small floating bundle by the rock (masterplan Part IV §5: "overflow becomes a collectible bundle for 60 active
  seconds"). Sell or drop some cargo, fly back, and the bundle drifts to you as you pass close. Optionally, the last
  break of a rock (proposal 1) also throws one out.
- **Draws on.** Things persist; Alyx's magnet catch (forgiveness: you never have to hit it exactly); Deep Rock's
  pickups.
- **Kind.** Domain. Bundles are game state: where they are, what they hold, when they expire. New state, a step in
  the 30 Hz sim, a pickup rule, and a save schema bump with a migration. Already in the masterplan, so this is not new
  scope.
- **Files.** `src/domain/commands.ts` (`miningBlocker`, the cargo-full case), `src/domain/world-step.ts` (step and
  pickup), `src/domain/state.ts` (state), `src/application/save-codec.ts` (schema), `src/render/flight-scene.ts`
  (draw), `src/application/hud-views.ts` (a hint).
- **Risks.** It changes mining's economy slightly (no ore wasted). A balance check with `tools/balance/run.ts`. Clutter
  on screen: cap bundles per sector. Reduce motion: bundles hold still.
- **Size.** Medium.

### 8. A real tow: a wreck on a cable that swings

- **What the player does and sees.** Today "Recover" tows a wreck home at once for a fee. With this, you can hook it
  yourself: a cable shoots out and bites, the wreck comes with you on a stiff, damped tether. It swings out on turns
  like Thrust's pod and slows your turns like the Worldbreaker's rock. Fly it into a station's apron and the station's
  tug or claw takes it. The paid instant tow stays as a choice.
- **Draws on.** Weight and inertia (Thrust, Hardspace's tether); resistance and give; things persist. Masterplan Part
  IV §5: "The player may tow intact disabled vessels".
- **Kind.** Domain, large. A tether is a new physics rule in the fixed 30 Hz step (a stiff spring with damping and a
  length cap, deterministic), with its own handling costs (like `carryProfile` in `src/domain/cradle.ts`), collisions
  for the wreck, docking with a tow, and a save schema bump.
- **Files.** `src/domain/commands.ts` (`RecoverWreck`, `recoverBlocker`), `src/domain/flight.ts` and
  `src/domain/world-step.ts` (the tether), `src/domain/docking.ts` (handing the wreck over), `src/domain/state.ts`,
  `src/application/save-codec.ts`; `src/render/flight-scene.ts` and `src/render/station-rig.ts` (the cable, the tug).
- **Risks.** A swinging load under a touch stick can be frustrating (KSP's lesson): keep it stiff and damped, with no
  cable snap in the first version. Performance is fine (one body). This touches flight feel, which the owner has tuned
  closely (centre-of-mass turning, 2026-12-11); it needs play on a phone before it ships. The owner removed decorative
  tow chains from hulls; this cable exists only while a tow runs.
- **Size.** Large.

### 9. A hold you can see filling (on top of the planned visual cargo hold)

- **What the player does and sees.** The visual cargo hold paper (`docs/design/visual-cargo-hold.md`, not built) draws
  the hold as containers. This adds weight to it: new ore pours into the hopper and settles, crates drop in with a
  bounce, a full rack sags a pixel, and tapping a container jiggles it.
- **Draws on.** Inscryption's numbers as objects; Death Stranding's visible load; Townscaper's plop.
- **Kind.** UI-only, no save change. It depends on that paper's step 1 being built.
- **Files.** `src/ui/hub.ts` (`cargoPage`), `src/ui/menus.css`, plus the files that paper names.
- **Risks.** Must stay quick to read; Reduce motion shows the settled state only.
- **Size.** Medium, after the visual hold exists.

### Judged and set aside

- **Ore pods on tethers behind every ship.** Not suggested. It would add a physics rule to every flight, fight the
  touch stick, and it is the kind of add-on the owner removed in ship life version 1. The real tow (proposal 8) gives
  the same feeling where it means something.
- **Docking clamps that grab the hull.** Already built (station clamps reach and lock; ship life has a `lock`
  signal). What is missing is the "clunk" in sound and hand: covered by proposal 2.
- **More station machinery.** Already rich (cranes, doors, the Hopper claw and crusher). Couple the moments you cause
  (the claw taking your rock) to haptics; no new machinery needed for physicality.

## 6. Suggested first three

1. **Rocks that crack and break apart (proposal 1).** Mining is the loop the player repeats most, and its last moment
   today is a rock that blinks out. This is the biggest felt change for the work, it is render-only (no save, no
   determinism risk), and it follows our art rules naturally.
2. **Haptics through a platform adapter (proposal 2).** Small, the masterplan already asks for the toggle, and it
   multiplies every other proposal: a crack, a clamp, a stamp each feel twice as solid with a matched tap. Web-first on
   Android; iPhone waits for the native app.
3. **The stamp and the lever (proposal 3).** The most direct answer to "interactive": the player's own finger presses
   something physical. Cheap, no rule changes, and it makes the CRT monitor feel like a machine.

After those, proposals 4 (drones) and 6 (scrapes) are small and render-only. Proposal 8 (the real tow) is the big
one; worth doing only after the first three are played on a phone.

Chosen without asking (the owner can overrule): haptics **on by default** where the phone supports them, with the
switch in Settings; seams and cracks drawn by code from the palette, not new PixelLab art.

## 7. What could not be checked

- **Pages were not opened.** This session's network allowed web search but blocked opening pages (Wikipedia and
  arXiv both failed to load). Every source above was found through search results and their extracts. Quoted words
  come from those extracts; check them against the page before using them anywhere public.
- **Reddit could not be searched** (the search tool refuses reddit.com). Player voices come from reviews, the Steam
  store page, Penny Arcade and Kerbal forum threads, and itch.io comments seen in search results. No ResetEra thread
  was found.
- **Swink's book** was not read directly; his definition is quoted as given in secondary sources, and the "interactive
  physicality" wording is from a thesis paraphrasing him.
- **Papers, Please's stamp bar story** comes from a fan wiki, not from Lucas Pope directly.
- **Haptics on iPhone web:** the sources agree Safari has no Vibration API; one unverified user report on MDN's issue
  tracker says otherwise.
- Nothing here was played or tested on a device. No code was written.
