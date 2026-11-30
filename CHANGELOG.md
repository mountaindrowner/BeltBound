# Changelog

User-facing changes by version. Development milestones use `0.x.y`; `1.0.0` is reserved for the public release.

## 0.27.0 — A cleaner flight screen (unreleased)

- **Twice the room:** every sector is twice as wide and tall, with more rocks and new things to find in the extra space (caches, derelicts, rich clusters, scenic spots). Saves move to schema 22 and convert automatically.
- **Every ship has its own engines:** plumes by maker and size, a boost flare, vents that open when you brake, and visible damage (scorch, flickering lights, smoke, sparks) as the hull drops.
- **Combat you can read:** starter guns fire slower, bigger shots (upgrades fire faster); your shots look different from enemy shots by shape and trail; guns fire from their mounts and only within their arcs, turrets swivel, and the ship turns to bring guns to bear when you let go of the stick.
- **The wilds:** sector edges are a fading caution-hologram band; PIP warns you're leaving the beacon net, and at the limit the autopilot politely turns you back.
- **Asteroids with meaning:** each resource has its own colour and mark, rocks come in boulder, rock and meteoroid sizes, a bright lode means a rich one, and shapes vary; a Rocks page in the Codex explains it. Small meteoroids get knocked when you bump them and drift back home.
- Saves move to schema 21; older saves migrate.
- **Flight feel:** a speed gauge; the far background is softly blurred so your ship is in focus; shield hits ring and hull hits spark.
- **Losing a fight is explained:** a "Hull breached" card says who beat you, where you were towed, the fee and what you lost.
- **New music direction (pilot):** Anchor of Home and the title theme are now neon cyber-folk (folk instruments meeting neon synths and chiptune) instead of orchestral.
- **Menus are your ship's own monitor:** a patched-up amber CRT on the starter Kestrel, up through green-screen, workhorse and corporate consoles to premium holo-glass on the finest hulls; docked, you use the station's terminal. Opening boots the screen with keyboard clatter. A Screen effects setting turns the scanlines and glow off.
- **The flight screen, redesigned icon-first:** hull and shield as bars, heat only when it rises, the hold as a small gauge, and credits only when they change. One objective chip at the top ("Scan creatures 0/3", tap it for the journal). The minimap and one pause button replace the Scan, Map and Menu buttons.
- **One action button** with an icon and a word (MINE, DOCK, TALK, SCAN, FIRING…), with brake and second actions as small icon buttons.
- **Targets** get a small label beside them; its **info button** pauses the game and shows everything about the target, with a large picture.
- **Boss fights**: a boss bar with phase diamonds and one short warning ("LUNGE · GET OFF ITS LINE") instead of a paragraph.
- One message at a time; every message is kept in an organized **message history** (Journal → Messages, saved with the game, filtered by missions, trade, combat, discovery, comms and system, with time and place). The sector name shows when you arrive.
- The small action buttons are icons only; a target's "fly closer" style hint is in its info panel.
- **Translator voices** (chapter 1): when Brrk-of-Seven first hails you, the Kestrel's translator is dead until you smack it; it boots up wrong ("SANDWICH… correction: DISTRESS") and settles into a warbly, mostly working voice. Brrk's chapter 1 lines are voiced; subtitles stay primary. New Voices volume and a Translator voices switch in Settings. Voices made with Kokoro-82M (Apache-2.0); credits list its CC BY training data.
- Saves move to schema 20 (the message history); older saves migrate.
- PIP's lesson cards are smaller and never catch taps meant for the world.
- The course planner never routes through a locked gate and says which lock is in the way; sector map labels no longer overlap.
- **Every menu on the same design:** the pause button opens the **ship menu** (it pauses): Journal, Map, Ship, a new **Cargo** page, Fleet, Claims, Codex and Settings, on an icon rail. Stations get a bottom bar: Market (your hold and their goods side by side, one quote, one action), Workshop (tap a socket, then a module, see the difference, fit or undo), Hangar, Jobs, Expedition, People. Colonies get Overview (the bottleneck and its fix), Build, Drones, Yard and Storage. Dialogue has Translate and History as icons; a target's info panel links to its Codex entry. About 90 new pixel icons, including one for every good.

## 0.26.0 — Nacre and chapter 6: Things in the Dark (unreleased)

- **Nacre**, a sixth system through a lane from Pale's Comet Approach: Farwatch Lab and its Shallows, the Nursery's living reef and the Glassmother's Cradle, and the Silent Vault's colonnade around a sealed Heart, under a living sky with a drifting leviathan. Biomass, chitin, relic fragments and bio-gel.
- **Chapter 6**: **Distress at Farwatch** (Dr. Lian Quill's call: scan three creatures and rescue a stranded probe), **The Glassmother** (hunt her limbs and core, or read her ringing nodules and silence the Meridian beacons to calm her; either way pays the same), **Silent Vault** (route power to three consoles in the order their glyphs give, survive or silence the sentries, and recover the Heart's coordinates and a wreck claim).
- **Wild creatures**: shardlings drawn by engine heat, spore rays guarding their reef, armoured crawlers that turn their shells to you; kills drop biomass or chitin; a Farwatch catalogue of what you have scanned. People are never targets: the game tells a person from a creature on the target card.
- The advanced lab (adaptive plates, relic cores) and the Manta's hull plan.
- New faces: Dr. Lian Quill, Tuesday, Ink-in-a-Cup and Prism-Under-Rain; the Glassmother, the shardling, spore ray and crawler; the Nacre Gardens theme and new creature and vault sounds (candidate, PixelLab-assisted).
- Saves move to schema 19 (creatures, vaults, organism scans); older saves migrate.

## 0.25.0 — Pale and chapter 5: The Great Haul (unreleased)

- **Pale**, a fifth system past the Freeport and the Helix Gate: Comet Approach and Procession Watch (the Choir of Routes, who charge no tolls), the Tail Field and the Deep Core, under a living comet with a coma, jets and two tails. Xenon and volatile ice to mine; its own recorded theme, Pale Procession.
- **Chapter 5**: **Tail of the Giant** (Auntie Ool's true route: fill the manifest, launch, cross the comet's sweeping ice bands and tag the deep core), **A Thousand Tons** (deliver 800 units of comet goods: hire escorts with escrow, send your fleet, haul alone or chase rare specimens; sign the Procession compact or go it alone; meet the Comet Maw, and fight it or lure it away), **From Rock to Ship** (build, restore or contract your first hull, then keep it or sell it).
- **Hazard bands** that telegraph, sweep and leave safe lanes; **expeditions** with a manifest and no clock until you launch; **escorts** paid from escrow and refunded if lost.
- **The Comet Maw**, a creature boss with ice plates to shatter, a gulp and an inhale (bespoke candidate art).
- **Industry**: the assembler (copper wire, carbon composite, optical lattice, circuits, power cores, drone chassis, shield coils) and the **shipyard** (hull plans, a build queue in active minutes, restoration).
- New faces: Auntie Ool, Rill, and the Eidu Nim and Tave (candidate portraits, PixelLab-assisted); new sound effects for the comet, the Maw and the shipyard.
- Fixed: countable goods are pluralised in messages ("4 comet specimens").
- Saves move to schema 18 (expeditions, industry); older saves migrate.

## 0.24.0 — Kepler, chapter 4: The Price of Ownership, combat depth and recorded music (unreleased)

- **Kepler**, a fourth system past Cinder and the Drift: Helix Gate (the Consortium's hub, a premium workshop and a restricted list), Narrow Crossing (the patrol corridor and Crossing Customs) and Ore Crown (the disputed rock and the Reach's richest nickel). Helix patrols that hail and move on, unless you have made them your enemy.
- **Chapter 4**: **Ore Crown Dispute** (Oriel Banda and Director Sable Rook both claim the Crown: work for the deed, buy it, earn it with standing, or let Zekk-of-Nine arbitrate), **Supply Line** (land a hundred plates at Crown Watch by trade dock, fleet trade route or escorting a convoy), **Crownbreaker** (Kade's rebuilt Helix Leviathan: fight it, hold your claim against three waves, or seal the evidence and run the Crown corridor to a hearing that finds out what really happened to the lost convoy).
- Several claims: stake a second rock; fusion reactors, trade docks, turrets and shield arrays.
- **Combat depth**: kinetic, energy, ion and explosive damage against shields, armour and resistances; heat that throttles and locks out guns and mining tools; subsystems knocked out as hull falls; homing missiles and point defence; the phase screen (PHASE). Nine new modules (railgun, missile rack, plasma lance, shield booster, armour tile, adaptive plating, point defence, thermal sink, phase screen) and Efficient, Heavy-Duty and Precision editions of the guns, the shield booster and the armour tile, sold chapter by chapter; module kits you can see on the hull. The Workshop shows six headline stats with a folding advanced view; the HUD has a heat bar and alerts; the target card names a target's defences. A missile raider. The Breaker and the Crownbreaker are now proper boss fights.
- **Recorded music and sound** (candidate, made with PixelLab assistance): themes for Anchor, Cinder, the Drift, Kepler, the title and the story, each region with calm, tension and combat versions of one melody that crossfade as danger rises; recorded effects for weapons, hits, mining, docking, comms, industry and the new combat systems. Music for a region loads when you arrive; the synthesised sounds still play if a file is missing.
- Portraits for the Kepler cast (Rook, Varga, Banda, Achterberg, Zekk) and title key art (candidate, PixelLab-assisted).
- HUD: edge markers never sit under a HUD box; the target card moves off its target and never covers a boss.
- Fixed: a fleet ship selling a load anywhere let go of your thumbstick mid-flight. PIP's talk line no longer says "Undock." after you have undocked.
- Saves move to schema 17 (several claims, the encounter wing and scenarios, fleet trade orders, ship systems); older saves migrate.

## 0.23.0 — Title, story intro, portraits, PIP's tutorial and living planets (unreleased)

- A title screen and start menu: a pixel wordmark over a living Dock Nine scene, Continue (with ship, credits, mission, place and play time), New game, Settings, Story and Credits; its own title theme.
- A story intro on New game (skippable, replayable from the title): the Vesper Reach, the fall of the Meridian Combine, the rim reopening, the Calloway contract and its collapse, then PIP wakes you at Dock Nine. Five illustrated scenes (candidate art, made with PixelLab assistance) and a story theme.
- Portraits for every speaking character (Mara, Ivo, Kade, Brrk, Tikk, Dory, Sorrel, Vess and PIP), with expressions that follow the conversation (candidate art, PixelLab-assisted).
- PIP coaches the first five minutes with a highlight on exactly what to touch, then teaches one new thing at a time the first time it matters (22 lessons: claims, building, drones, raiders, scanning, gates, lanes, jobs, trade, TERMS/BOARD/TOW and more). Hints can be turned off; the tutorial can be replayed; every lesson can be reread in the journal.
- Much larger planets, moons and suns in every sector, alive: drifting bands, turning storms, ring shimmer, aurora, corona flicker and a slowly moving day line (frozen under Reduce motion). Planet glyphs on the system chart.
- Saves move to schema 14 (lessons learned and the tutorial replay); older saves migrate.

## 0.22.0 — Chapter 3: Beyond the Rim, and the Drift (unreleased)

- **The Drift**, a third system past Cinder: the Freeport (a Compact station welded from other people's ships), the Broken Armada (a graveyard of derelicts) and the Glass Shoal (quartz and carbon). New rocks, skies, a station and the "Driftwood Stars" theme.
- **Chapter 3**: **Freeport Passage** (Sorrel Vane: run a profitable cargo between hubs, then register with the Compact or take Vess Nine's terms), **A Ship Without a Captain** (Mara: board a damaged Jackal, take its surrender, or tow a vacant wreck home), **Broken Armada** (recover the seals, then deal with Captain Kade: fight his Breaker, pay his share, or slip past in the dark). The smelter and chemical licences, and Kade's promise of something bigger.
- Trade: the Trade tab remembers prices you have seen, shows the best run you know and the profit on a full hold; stations may charge brokerage, which registration lowers.
- Pirates can surrender: pay their price (TERMS) and the hull is yours with a smaller standing cost than boarding.
- Vacant wrecks can be towed home whole (TOW).
- Named boss fights with telegraphed phases, regroup checkpoints and a retreat that never fails the campaign.
- Licensed buildings and recipes (smelter, chemical plant) shown locked with the reason until licensed.
- Fixed: a save made in the middle of a trade objective could not be loaded.
- Saves move to schema 13 (remembered prices, scripted encounters, boss phases); older saves migrate.

## 0.21.0 — Chapter 2: Let the Machines Work (unreleased)

- Chapter 2: **More Than One Pair of Hands** (Ivo: a granted drone bay, two Union drones, the first automated delivery), **The Ember Run** (Cinder: Tikk-of-Two at the Foundry Exchange; rescue Dory Kask with coolant or take her ore; deliver 80 copper or run the recon route through the vents) and **Second Seat** (Mara: a second hull by broker, capture or a lease; a captain; a remote mining job).
- Missions can offer alternative routes; the journal shows EITHER/OR and the HUD names both until you commit.
- Command points grow with the campaign chapter.
- Colony: the bottleneck line names a specific fix (a solar array, a depot, unloading ore, a miner drone) and takes you to it without buying anything; a collapsed Flow view shows what moves in and out per minute.
- Touch: brushing the thumbstick never clears your target; a tap there on an object still selects it. The first hint names the stick's side, so it reads right with mirrored controls.
- Journal: transmissions you have heard can be read again, with the answers you gave.

## 0.20.0 — Chapter 1: A Ship and a Claim (unreleased)

- The campaign begins. Three missions: **Broken Contract** (your first credits, with PIP), **The Empty Rock** (Mara Venn's salvage job, a raider, a claim deed and a laser of your choice) and **Hollow-17** (survey, claim and light up your rock for Ivo Serrat of the Belt Union).
- A journal in the menu: the pinned job, its objectives with progress, what it pays and what you have finished. The HUD line follows the pinned job; pin or unpin from the journal.
- Transmissions: characters call over comms. A lit COMMS button shows who is waiting.
- Dialogue choices that need something first stay visible, with the reason.
- Mission waypoints blink in space with an arrow at the screen edge, and carry a flag on the sector chart.
- A repair kit in the ship's locker (menu): 60 hull in the field.
- Claiming the first rock now needs the deed from The Empty Rock, and the Cinder lane opens when Hollow-17 is registered. Saves from earlier builds keep both open.

## 0.19.0 — Accessibility and performance (unreleased)

- A Text size setting in the menu (Normal, Large, Largest) scales the HUD, panels and dialogue; the objective line moves down with the larger status plate.
- The sector chart has an ore legend, so rock colours are explained in words, not by colour alone.

## 0.18.0 — Game feel (unreleased)

- Hits shake the view a little; pirates flash when your shots land and break apart in fire, flying plates and smoke when destroyed.
- Docking pulses a ring from the station; credits and cargo pulse when they change.
- A Reduce motion setting turns off the shake and flashes (on automatically if your device asks for reduced motion).

## 0.17.0 — Sound (unreleased)

- The game has sound: engines, mining lasers that sound different on each ore, weapons with their own voices, shields and hull hits, explosions, docking clunks, jumps and lane transits, scanner pings, heat vents, drones, Klykk clicks and quiet interface sounds.
- Music for Anchor and Cinder that builds from calm to tension to combat and back as the situation changes.
- A Sound page in the menu: separate music, effects, ambience and alien chatter volumes, and mute.
- All prototype sound, synthesised in the game, until the final score is made.

## 0.16.0 — Clicktrade (unreleased)

- Learn the Klykk language, Clicktrade, one phrase at a time: from Brrk, a primer at the Foundry Exchange, radio chatter, old logs and finished jobs.
- Klykk speech is shown in its own glyphs with a translation that improves as you learn: "Something about ore, a number and a debt" becomes "The three-load ore debt is being transferred to a rival hauler. This is not a purchase."
- Read the favour clauses on Klykk jobs and they pay more.
- A Codex in the menu lists every phrase you know and where to look for the rest.

## 0.15.0 — Cinder (unreleased)

- A second system opens: Cinder, a red star with three sectors. Take the Cinder Lane from Shale Belt.
- Lanes between systems burn a fuel cell each way; buy them at Dock Nine or in Cinder. Gates inside a system stay free.
- The Foundry Exchange, a Klykk Mutual trading hub, buys Cinder's copper and iron and has its own shipyard and job board.
- Ember Ring holds the richest copper and iron so far, beside heat vents that burn shields and then hull. Slag Fields hides wrecks and raiders among old smelter waste.
- Fixed: older saves keep loading when new stations and goods appear.

## 0.14.0 — Fleet orders (unreleased)

- Parked ships can work for you. Hire a captain in the Hangar, open Jobs and assign one: mine a sector, or haul your colony's goods to Dock Nine.
- Every job shows what it carries, how long a trip takes, what it should earn and how risky it is before you commit.
- Ships keep working until you recall them, wear a little in raider space and come home on their own when damaged.
- One command point for now: a single light ship can work at a time.

## 0.13.0 — Scanning (unreleased)

- A Scan button sends out a pulse every eight seconds: wrecks, ruins, rich fields and hostiles within 1,500 light up with direction markers.
- Wrecks and ruins a pulse finds stay on your maps as unknown signals until you chart them.
- Select one (from the map if it is off screen) and press DEEP SCAN: two seconds later you know what it is and what is aboard. Deep-scan a rock to see its exact yield from afar.

## 0.12.0 — Standing (unreleased)

- Factions remember you. Jobs for the Belt Union raise your standing; destroying or taking pirate ships lowers it with their owners.
- Standing changes prices at a faction's stations (up to 10% off when allied, up to 25% more when hostile), adds a job to their board when they trust you, and a hostile station offers no work.
- Anger Red Wake enough and their raiders come looking for you sooner.
- Pay restitution at a station to make amends. Docking, trade and repairs are never refused.
- A Standing page in the menu shows who you have dealt with, where you stand and what it means; a warning appears whenever a standing changes band.

## 0.11.0 — Contracts (unreleased)

- Dock Nine has a Jobs board: ore orders, refined-goods deliveries, raider bounties and survey charting, paid well above market value.
- Take up to three at a time. They never expire; abandoning one costs a little standing with the Belt Union.
- Your first contract is shown at the top of the screen with its progress.
- New jobs come in as you take or decline them, and when you come back after a while.

## 0.10.0 — Taking ships (unreleased)

- New at Dock Nine: the ion cannon, which strips shields and knocks out engines and guns, and the boarding pod.
- Disable a pirate, fly alongside and press BOARD: hold position for five seconds and the ship is yours, parked in Dock Nine's hangar. The button shows your odds first; close odds need a boarding charge (sold at Dock Nine).
- Captured ships come damaged and empty, and their owners remember. There is no bounty for a ship you take.
- Sell parked ships to the Dock Nine broker from the Hangar; their modules stay in your locker.
- Scavenger skiffs can be captured as a Gnat, a ship nobody sells.
- Fixed: a save made away from Dock Nine with a ship or colony there could fail to load.

## 0.9.0 — The Anchor system (unreleased)

- Anchor is now a solar system of three large sectors joined by jump gates: Dock Nine (four times its old area), Shale Belt and Hollow-17, each with its own sky.
- Asteroid clusters worth seeking out (Ochre Drift, Ice Shelf, The Shale, Copper Seam, Frost Ring), and landmarks your scanner charts when you come within range: wrecks and ruins you can SALVAGE once.
- Fly into a gate ring and press JUMP. Your colony and drones keep working in the sector you left; mined-out rocks grow back after you have been away a while.
- A minimap, and a full map with three views: this sector, the Anchor system and the whole Reach. Tap a place and press Go, or set a course to another sector, and a marker leads you there, gate by gate.
- Opening the map pauses the game.
- Lose your ship in a sector without a station and you are towed home to Dock Nine.

## 0.8.0 — The full roster (unreleased)

- Every hull in the masterplan's original 30-ship roster now exists: 30 ships in the Hangar.
- New heavy ships: Manta (Pelagi bio-adapted scout), Bastion (Helix defense frigate), Nomad (Vela expedition cruiser), Chimera (Ragline monster hunter), Reliquary (restored Meridian science ship).
- Capital ships: Leviathan battlecruiser, Dominion dreadnought, Forge Ark mobile factory, Mothership carrier, and two campaign rewards shown locked with how to get them: Worldbreaker and Meridian One.
- Redesigned the Tern (no longer a Wasp look-alike) and the Titan (a bucket-drum excavator instead of a bigger Dredger).

## 0.7.0 — Ship catalogue (unreleased)

- 19 ships for sale at Dock Nine, grouped as Common, Industrial, Raider and Military, with filters in the Hangar.
- New common ships: Pipit courier, Burro cargo skiff, Mole prospector, Lantern survey ship, Mule freighter; a second Kestrel can be bought too.
- New industrial ships: Sifter salvager, Dredger deep miner, Atlas heavy hauler (Klykk), Osprey drone tender (Tessel), Hammerhead cutter, Hearth mobile refinery (Glubbi), Titan bulk excavator.
- New raider and military ships: Shade blockade runner, Wasp interceptor, Tern escort corvette, Specter stealth frigate.
- Human civilian ships are built from one standard frame: the same cockpit, thrusters, cargo cages and markings, so a maker's product line reads as a family.
- Two new pirate types take turns with the skirmisher: scavenger swarm skiffs and Red Wake blockade runners.
- Multi-tool mining hulls mine faster with every tool fitted.

## 0.6.0 — M2 second ship (unreleased)

- Dock Nine has a Hangar: buy the Vela Needle light fighter (5,500 Cr) or the Ragline Jackal raider (14,000 Cr).
- Own up to six ships and switch while docked. Each keeps its own fit and hull damage; modules come from one shared locker.
- The HUD names the ship you are flying.
- Saves from every earlier version load and continue.

## 0.5.0 — M2 first pirate (unreleased)

- The Kestrel now has a hull (130) and shields (60) and carries its autocannon; a pulse laser is for sale at Dock Nine.
- A while after you claim your rock, Red Wake skirmishers come looking for you. Fight with ATTACK (weapons aim themselves when in range), or run for Dock Nine: they won't follow you into the station's guns.
- Pirates telegraph: they charge, fire, then reposition. Shields recharge after five seconds without a hit.
- Lose the fight and you are towed to Dock Nine with a damaged hull, a small fee and a little raw cargo lost; repair in the Workshop.
- Saves from earlier versions load; Kestrels from older saves receive their missing autocannon.

## 0.4.0 — M2 first home, part two (unreleased)

- Drone bay and two drones: a mining drone that keeps your colony supplied with the ore you choose, and a cargo drone that sells your goods at Dock Nine.
- Your colony keeps refining while the game is closed or in the background, up to 30 minutes, and tells you what it made when you return.
- The objective strip goes away once the tutorial is over.
- Saves from 0.2.0 and 0.3.0 load and continue.

## 0.3.0 — M2 first home, part one (unreleased)

- Claim the big rock north-east of Dock Nine with your inherited transponder.
- Build on eight sockets: solar arrays, a refinery (the first one is free), storage depots.
- Refine ferrite into plates, silicate into glass and ice into coolant; the colony keeps working while you fly, trade or dock.
- Haul goods between ship and colony storage; plates, glass and coolant sell at Dock Nine.
- The colony screen names the one thing holding production back.
- Saves from 0.2.0 load and continue.

## 0.2.0 — M1 five-minute loop (unreleased)

- Mine asteroids, haul ore, dock at Dock Nine, sell at prices that move with station stock.
- Workshop: buy modules and snap them onto slots; cargo rack, Mk II laser, thruster tuning, survey scanner.
- First contact with Brrk-of-Seven, with three ways to answer.
- Tutorial that follows what you actually do; skippable.
- Automatic saving with two verified slots; continue where you left off.
- Tap-to-select, context action button, held brake, off-screen markers.

## 0.1.0 — M0 foundation (unreleased)

- Playable flight spike: fly the Kestrel through a deterministic asteroid sector with touch or keyboard.
- Candidate pixel art: Kestrel hull, four snap-on kits, two compiled loadouts, thruster plume, three asteroids, Anchor "amber belt" background.
- Sixteen candidate hulls in sixteen distinct design languages (every species tradition plus Meridian Legacy), each with its own thruster plume; "Next hull" art-review control to fly them.
- Repository contract, pinned toolchain, tests and CI definition.
