# Ship builder research: what other games do (D-SHIPBUILDER-02)

Research note for `docs/design/ship-builder.md` v2. Lead's work, 2026-12-05. **Proposal material only; nothing here is a decision.**

The owner's brief (2026-12-05, kept word for word in `owner-feedback-2026-12-05.md`) names Starfield as the reference for part logic and Armored Core for the feel of the trade-offs. This note covers both in depth and eleven other games more briefly, and ends with what BELTBORN takes from each.

## How this was researched, and its limits

- **Web searches only.** The session could not open web pages directly: fetching a page failed for the first two hosts tried (gamerguides.com, pcgamer.com: the hosts are outside this session's allowed network). Every fact below comes from the search tool's summaries of the pages listed, not from reading the pages myself. Treat specific numbers as "reported by these sources", and check them in the game before quoting them to players.
- **Community sources.** Most rules come from fan wikis and guides, not from the publishers. Where sources disagree, the note says so.
- **Not verified at all** (marked *unverified* where they appear): the details of Armored Core titles before VI; whether Armored Core VI's assembly screen colours its stat changes (no source found); Starfield's exact speed and jump formulas (no source publishes them); the mobile titles' internal rules.
- Sources are numbered **[S1]…** and listed at the end.

## 1. Starfield (Bethesda, 2023): the owner's reference

### The rules in plain words

- **Parts, not blocks.** A ship is a set of prefabricated modules: cockpit, reactor, grav drive, engines, fuel tanks, habs (rooms), structural pieces, a docker, landing gear and a landing bay, cargo holds, shield generator and weapons [S1][S5][S6]. Each module is a finished, art-directed piece with its own stats.
- **Snap points.** Modules join at attachment points shown as circles; a part "snaps" when it is placed next to a free point [S9]. A modder notes that fore/aft, port/starboard and top/bottom points each have their own visual style, so some joins look misaligned even though they are valid [S9].
- **One of each core part.** Exactly one cockpit, one reactor, one grav drive, one docker, one landing bay and one shield generator; fuel tanks and engines can be many [S5][S6][S10].
- **A flight check refuses bad ships.** The editor lists errors in red and the ship cannot fly or be saved while any remain [S2][S3]. Errors reported by the sources:
  - missing or extra reactor, missing cockpit, missing docker, missing landing bay or grav drive [S2][S5];
  - **unattached modules**: every part must connect to the ship; "select all" highlights the ship so loose parts stand out [S3][S4];
  - **too few landing gear**: one point of lander thrust carries about 200 mass [S2][S7];
  - landing gear misaligned with the bay, nothing below the gear [S2];
  - **docker not on the outside edge** [S2][S11];
  - **too much engine power** for the reactor: too many engines [S3];
  - a grav drive too weak for the ship's mass (sources give a floor of about 14–15 light years) [S6][S7];
  - **size**: a maximum length, width and height, reported as about 40 m long; no official figure was found [S7];
  - no walkable path between bay, docker and cockpit [S10].
- **Reactor class A/B/C.** Reactors, weapons, shields and engines come in classes A, B and C. A ship may only use parts of its reactor's class or lower. Flying a B or C ship needs the Piloting skill at rank 3 or 4; installing higher-class parts needs the Starship Design skill [S5][S12].
- **Power pips.** The reactor's output is a number of power bars. In flight the player spends them across weapon groups, shields, engines and the grav drive [S5]. A shield only reaches its full rating with all its bars: a 520-point shield that needs 6 bars can lose to a 310-point shield that needs 3 when only 3 are spare [S13].
- **Weapon groups.** Up to three weapon groups; reported limits are one weapon model per group and up to 12 power per group [S5]. Sources disagree on whether these are hard flight-check rules [S5].
- **Mass is the central trade-off.** Everything adds mass. Mass lowers speed, mobility (turning) and jump range; engines add thrust but also mass [S6][S14]. Mobility drops when mass outgrows thrust [S7]. No source publishes the formula.
- **Habs and crew.** Crew size is the lower of two numbers: crew stations (cockpit and habs) and crew capacity (reactor, weapons, engines and shields) [S13]. Doors and ladders are placed automatically when the design is saved, which players dislike [S10][S15].
- **Manufacturers.** Each maker's yard sells its own part line; parts from any makers can be mixed [S10].
- **Paint.** Each part takes a three-colour scheme set through a colour menu; a mod adds copy and paste for the three colours, which suggests the base game makes repainting tedious [S9].

### What makes it fun

- Ships look like ships: every module is designed art, so even clumsy builds read as vehicles [S16].
- The rules have reasons a player can say aloud: "it needs a reactor", "the docker goes on the outside", "too heavy for its landing gear". The checks are the logic the owner likes.
- Reviewers call the builder "one of the most rewarding" systems in the game [S16].

### What players find annoying

- The tools are "a little janky" [S16]; very little is explained and players learn by trial and error [S17].
- Loose parts are hard to find (the "select all" trick) [S4].
- Doors and ladders are placed for you and often wrong; a station can be removed to make room [S10][S15].
- Flip exists only for some parts, and flipping can break a valid ship (e.g. the bay no longer reaches the cockpit) [S9].
- Inconsistent controls between the builder and its menus [S18]; no saving a ship mid-build, no starting from scratch, can't preview a hab's interior before buying [S15].
- The 3D camera, clipping between parts, and seeing what fits where are common complaints in forums. *The search found no source that states these directly*; they are the lead's reading of the sources above, not a cited fact.

### What BELTBORN takes

- **Take:** prefabricated, art-directed parts; snap points with a visible style per direction; a flight check with plain-words errors; one-of-each core parts; mass against thrust; reactor class gating part size; maker part lines that can be mixed; three-zone paint.
- **Change:** show valid connectors *before* the player places anything (no hunting for loose parts: a part can only be placed on a lit connector, so "unattached" cannot happen); no landing gear, docker, habs, doors, fuel tanks or grav drive (BELTBORN ships don't land, crew is abstract, and fuel cells already live in the hold); power pips set in the builder, not juggled in flight on a phone (see the paper's owner question); paint copies across the whole ship by default.

## 2. Armored Core VI: Fires of Rubicon (FromSoftware, 2023), plus earlier titles

### The rules in plain words

- **Frame and parts.** An AC is head, core, arms, legs, plus booster, FCS (fire control) and generator, and four weapons (two arms, two shoulders) [S19][S20].
- **Two weight limits.** The legs set a **load limit**: the most weight everything above them may weigh. Over it the AC is *overburdened* and cannot sortie unless an OS upgrade (Weight Control) is bought, and even then it moves badly [S19][S21]. The arms have their own **arm load limit** for the weapons they hold; over it, aim and recoil control suffer [S19][S22].
- **Energy.** The generator's **EN output** must cover the parts' **EN load**, or the AC cannot sortie [S19][S22]. **EN capacity** is the tank boosting and energy weapons draw on; **EN supply efficiency** and recovery set how fast it refills [S19][S23]. Running close to the output limit slows recovery [S23].
- **Leg archetypes** [S24][S25]:
  - **Biped**: balanced, the default, no special mechanic.
  - **Reverse joint**: the jumper; most mobile, lightest load limit.
  - **Tetrapod**: hovers in the air; carries heavy loads.
  - **Tank**: highest AP (hit points) and load limit, worst mobility and turning, cannot fly.
- **Stagger.** Hits fill the target's ACS gauge; when full it is staggered and takes extra "direct hit" damage. **Attitude stability**, the sum of the frame parts, sets how much a player can take before staggering; tanks and tetrapods have a lot [S26][S27].
- **The regulation.** Balance patches are called *regulations* (e.g. 1.03.1, October 2023, adjusting 34 weapons, 57 frame parts and 16 inner parts) [S28]. Part balance is tuned as a whole set, not one item at a time.
- *Unverified*: earlier titles (Armored Core 3, For Answer) had similar weight and energy limits and part tuning; the search found only AC6 sources [S29].

### What makes it fun

- Reviews name customisation as the game's main strength, with combat; the build is how players express themselves [S30][S31].
- **Two hard limits, one soft curve.** Weight and energy are hard gates: you cannot launch an illegal build, so every build in the field is a deliberate choice. Inside the limits, weight is a smooth trade against speed.
- **Archetypes the player can say in one word.** "Tank", "reverse joint". Each has an obvious strength and an obvious price.
- **Rebuilding after failure.** A hard fight sends players back to the garage to try something else [S32]. The builder is part of the challenge loop.

### What's annoying

- Many numbers with similar names (EN capacity, EN output, EN supply efficiency, EN recovery) that even guide writers explain with "I think" [S23].
- Thin explanations of stats in game; players rely on community guides [S19][S23].

### What BELTBORN takes

- **Take:** a hard **load limit** per frame (can't launch over it); a hard **power** limit (can't launch over it); a soft **mass → speed and turn** curve; archetypes with one-word names; the "go back and rebuild" loop (the Battle sim, paper §10).
- **Change:** one power number, not four. One weight number used twice (it slows you down, and it must stay under the frame's load). Stagger isn't needed: BELTBORN already has subsystem knock-outs and heat lock-out.

## 3. Cosmoteer: Starship Architect & Commander (Walternate Realities, 2022)

- **Rules.** 2D top-down ships built on a square grid from parts: reactors make power that crew carry to where it is needed; thrusters, engine rooms that boost nearby thrusters, weapons, shields, storage, doors and corridors [S33][S34][S35]. A thruster's force is proportional to its cost [S36]. Fire spreads through doors [S34].
- **Fun.** "Deep ship customization", "addictive and highly replayable" [S37]; 2D top-down like BELTBORN, so the closest look and feel. Building big silly ships with friends [S38].
- **Annoying.** Crew walking distance and logistics drive design, so good ships become optimisation puzzles; the best guide is long and is already out of date [S34]. Story and endgame thin [S37].
- **Take:** 2D top-down snap parts read well at a glance; a stats panel that explains its ideal values on hover [S35]; thrust from parts. **Avoid:** crew logistics, cell-by-cell grid building, interior layout.

## 4. Reassembly (Anisoptera Games, 2015) and Captain Forever (Farbs, 2009)

- **Rules.** Reassembly: ships of many blocks that snap together in an editor; damage knocks blocks off, and ships pull loose parts back in [S39][S40]. Captain Forever: no editor at all; you blast an enemy apart, grab one of its parts and bolt it to your command module while flying; everything is physically simulated, so the shape changes how the ship flies [S41][S42].
- **Fun.** Simple blocks that snap nicely [S43]; Captain Forever's live salvage: "harvest their corpses for parts" [S44], the tension between protecting the soft core and growing too unwieldy [S41].
- **Annoying.** Shapes drift into abstract geometry; few part types [S45].
- **Take:** a vulnerable **core** that everything chains to; parts as salvage loot; the protect-the-core-versus-get-unwieldy tension. **Avoid:** free placement of abstract blocks (masterplan §08.2 forbids random hulls, and pixel art needs designed parts).

## 5. FTL: Faster Than Light (Subset Games, 2012)

- **Rules.** A reactor gives a pool of power bars. Shields, engines, weapons and other main systems take bars by hand; some subsystems draw automatically [S46][S47]. Upgrading a system means little without reactor bars to run it [S48]. Power can be moved mid-fight, e.g. from the medbay to shields [S48]. Ion weapons drain a system's bars [S48].
- **Fun.** Every bar is a visible, countable decision; the player sees the whole ship's state in one strip.
- **Annoying.** Juggling power by hand in a crisis; on a phone this would be fiddly in real-time combat.
- **Take:** **power as whole pips**, shown as a bar of squares in the builder and the Workshop. **Avoid:** in-flight power juggling as a default (proposed as an optional later "stance" at most).

## 6. Elite Dangerous (Frontier, 2014)

- **Rules.** Outfitting splits **core internals** (every ship must fill them: power plant, thrusters, frame shift drive, life support, power distributor, sensors, fuel tank) from **optional internals** that can stay empty [S49]. Hardpoints come in four sizes (small to huge); a hardpoint takes any weapon of its size or smaller [S50]. Utility mounts are separate [S50]. Every module adds mass, which hurts jump range [S49][S51]. Deploying weapons draws power; over the plant's output, modules shut down by priority [S50].
- **Fun.** Clear slots by size class; a ship's identity is its slot layout.
- **Annoying.** Large numbers of module ratings (A–E) and classes; the community uses external planners (e.g. EDSY) to make sense of it [S52].
- **Take:** **core parts the ship must have vs optional parts**; size classes S/M/L where a mount takes its size or smaller (BELTBORN already does this, `content/combat.json` `sizes`). **Avoid:** ratings A–E per class, power priorities.

## 7. Crossout (Targem, 2017)

- **Rules.** Vehicles are built on a 3D grid in a garage. Parts join at **welding points**; two parts are connected if they share one. The **cabin** is the core: it sets the tonnage and energy limits, and the vehicle dies when it dies. Frames form the chassis and must connect to each other. Energy (from the cabin and generators) limits how many weapons and modules run. Mass vs engine power sets acceleration; the cabin, engine and wheels set top speed. Each part has a power score; the total is used for matchmaking [S53][S54][S55].
- **Fun.** Very close to the owner's brief: parts with couplers, weight against power, a core that sets the limits.
- **Annoying.** Free-to-play balance and grind; open 3D grid lets builds look like scrap piles (fine for Crossout's style, not for ours).
- **Take:** the **core sets the limits** (load and energy); **connection points** that both parts must share; a **power score**-like single number for hostile variety and the Battle sim's tiers. **Avoid:** open 3D grid placement.

## 8. Avorion (Boxelware, 2020)

- **Rules.** Sandbox block building: thrusters, generators, integrity, shields, cargo and crew quarters scale with block volume; material sets what blocks do [S56][S57].
- **Fun.** Total freedom.
- **Annoying.** Building takes real effort; new players build ships "way too small and weak"; one writer called it "cobbling together a death brick" [S56][S57][S58]. Players turn on "show all ship stats" to see what a block does [S56].
- **Take:** live stats as a part is added. **Avoid:** volume-scaled blocks; sandbox freedom (owner: "It shouldn't be sandbox").

## 9. Space Engineers and Starbase (sandbox anti-examples)

- **Rules.** Space Engineers: blocks, conveyors, thrusters on every axis, real physics [S59][S60]. Starbase: ships assembled from beams and plates, each held by individual **bolts**; a turret mount needs ten bolts before it holds [S61][S62].
- **Fun.** Engineering satisfaction; huge variety [S62].
- **Annoying.** Complexity that "might baffle some" [S59] and holds interest "only so long" [S60]; days in the designer [S61]. Players argue whether simplification guts the game [S63].
- **Take:** nothing mechanical. They are the line the owner drew: "I don't want it to be so absolutely realistically limiting."

## 10. Hardspace: Shipbreaker (Blackbird Interactive, 2022)

- **Rules.** You cut derelict ships apart for salvage. Ships of a class share major structure and cut points; some internal parts move between ships [S64]. Heavy parts need tethers [S64].
- **Fun.** Ships feel engineered: you can see what each part does and where it joins.
- **Annoying.** Repetitive after a while [S65].
- **Take:** **parts look like they do something**: a visible coupler collar, bolted flanges, a reactor housing with a vent. This is the flavour for BELTBORN's couplers and for the salvager archetype pulling parts from wrecks.

## 11. Mobile ship and mech builders (touch UX)

- **Space Arena** (HeroCraft): a grid ship builder and auto-battler on phones, rated 4.7 from about 18K iOS ratings; complaints are about random-feeling fights and pay-to-win, not the builder [S66]. *Unverified*: its internal power and grid rules.
- **Astracraft**: a mobile mech builder where the build really changes the fight [S67].
- **Nova Drift** (mobile port): "over 200 modular upgrades" with a touch interface redesigned for phones [S68].
- **Spaceship Builder** (mobile): design every component, then fight with a touch pad [S69].
- **Take, for the phone:** pick a part from a filtered tray and tap a lit spot; big targets; fight right after building (Space Arena and Astracraft test the build at once). **Avoid:** cell-by-cell grid painting with a finger; pay-to-win part grades.

## 12. Briefly: Galactic Civilizations, Kerbal Space Program, Robocraft

- **Galactic Civilizations III/IV.** Hull size sets component capacity; mass is a budget and the change is shown before a part is placed [S70][S71][S72]. **Take:** hull class sets capacity; preview before placing.
- **Kerbal Space Program.** Parts join at **attach nodes** (stacked) or by surface attach; **symmetry mode** places 2, 3, 4, 6 or 8 copies at once, mirror by default in the plane hangar [S73][S74]. Symmetry has known bugs [S75]. **Take:** mirror on by default; attach nodes as the only legal places.
- **Robocraft.** A CPU limit caps how many blocks a robot may have; a robot ranking from its blocks sets its tier and matchmaking [S76][S77]. **Take:** one simple cap number per class (sections) and a rating for tiering opponents.

## Comparison

| Game | Build unit | Joins by | Core rule | Main limit | What we take | What we avoid |
|---|---|---|---|---|---|---|
| Starfield | prefab modules | snap points by direction | one of each core part | reactor class, power bars, mass, size box | flight check in plain words, couplers, class gate, maker lines, 3-zone paint | 3D camera, hunting loose parts, landing/habs/doors, in-flight power juggling |
| Armored Core VI | frame parts | fixed slots | legs carry the rest | load limit, EN output | hard load and power gates, soft mass curve, archetypes, rebuild loop | four EN stats |
| Cosmoteer | grid parts | grid adjacency | reactors and crew logistics | cost, crew walking | 2D top-down read, thrust from parts | crew logistics, cell building |
| Reassembly / Captain Forever | blocks | snapping, live salvage | protect the core | P cost / physics | core chain, salvage parts | abstract free shapes |
| FTL | systems | fixed rooms | reactor bars | bars | whole-number pips | real-time juggling |
| Elite Dangerous | modules | sized slots | core vs optional internals | power plant, mass | core vs optional, size S/M/L | A–E ratings, priorities |
| Crossout | 3D parts | welding points | cabin sets limits | tonnage, energy | core sets the limits, power score | open 3D grid |
| Avorion | blocks | free | volume scaling | thrust/power/mass | live stats on add | sandbox freedom |
| Space Engineers / Starbase | blocks, bolts | free, bolts | physics | everything | nothing | everything (the owner's anti-example) |
| Hardspace: Shipbreaker | (cutting) | cut points | class structure | tethers | parts that look engineered | repetition |
| Mobile builders | grid/modules | tap | build then fight | grade/power | tray + lit spots, test at once | finger grid painting, pay-to-win |
| GalCiv / KSP / Robocraft | modules, parts, blocks | slots, nodes | hull capacity, symmetry, CPU | capacity, CPU | preview, mirror default, one cap number | KSP's symmetry bugs |

## Sources

Searches made 2026-12-05. Pages were not opened directly (see the top); the claims cited come from the search tool's summaries of them.

- [S1] Starfield Wiki, "Ship Modules": https://starfieldwiki.net/wiki/Starfield:Ship_Modules
- [S2] Gamer Guides, "All ship errors and warnings in Starfield": https://gamerguides.com/starfield/guide/ships/ship-builder/all-ship-errors-and-warnings-in-starfield-how-to-fix-ship-builder-errors
- [S3] GameWith, Starfield ship builder errors: https://gamewith.net/starfield/article/show/41592 ; GameSpot, "How to upgrade and modify ships": https://www.gamespot.com/articles/starfield-upgrade-modify-ships-guide/1100-6517298/
- [S4] GamesRadar, "How to fix unattached modules in Starfield": https://www.gamesradar.com/starfield-unattached-modules ; Prima Games: https://primagames.com/tips/how-to-find-unattached-modules-in-starfield
- [S5] Starfield Wiki, "Ships" (flight check, power): https://starfieldwiki.net/wiki/Starfield:Ships ; Game8, reactors: https://game8.co/games/Starfield/archives/421096
- [S6] Starfield Fandom, "Ship Customization": https://starfield.fandom.com/wiki/Ship_Customization ; Fandom, "Grav Drive": https://starfield.fandom.com/wiki/Grav_Drive
- [S7] Steam guide "Starfield Ship Crafting": https://steamcommunity.com/sharedfiles/filedetails/?id=3031372964 ; Dot Esports, ship size limit: https://dotesports.com/?p=956703
- [S8] (merged into S7)
- [S9] Dot Esports, how to rotate ship parts: https://dotesports.com/starfield/news/starfield-how-to-rotate-ship-parts ; Nexus Mods forum on module attachment styles: https://forums.nexusmods.com/topic/13331124-editing-ship-module-nifs-nifskope-blender-other-tools ; GamesRadar builds guide: https://www.gamesradar.com/starfield-ship-customization-building-best-builds
- [S10] RPG Site, Starfield habs guide: https://www.rpgsite.net/feature/14778-starfield-ship-habs-guide-interiors-stations-and-what-every-hab-adds-to-your-ship ; ResetEra shipbuilding thread: https://www.resetera.com/threads/starfield-shipbuilding-thread.765632/
- [S11] GameRevolution, invalid docker position: https://www.gamerevolution.com/guides/944970-starfield-invalid-docker-module-position-need-to-be-on-outside-edge-of-ship-error
- [S12] Gamer Guides database, Starship Design skill: https://www.gamerguides.com/starfield/database/skills/technology/starship-design ; Starfield.gg tier list: https://starfield.gg/best-starfield-ship-builds-tier-list-2026-top-ships-ranked/
- [S13] GameSpot, crew size: https://www.gamespot.com/articles/starfield-increase-ship-crew-size-guide/1100-6517299/ ; Gamer Guides, ship stats explained: https://www.gamerguides.com/starfield/guide/ships/ship-builder/all-starfield-ship-stats-explained-max-crew-mass-hull-and-more
- [S14] Prima Games, mass: https://primagames.com/tips/how-does-mass-work-in-starfield-answered ; Sportskeeda, ship stats: https://www.sportskeeda.com/esports/all-stats-starfield-ships-explained
- [S15] Sportskeeda, players' list of 30 features: https://sportskeeda.com/esports/starfield-players-makes-list-30-features-game-needs-and-we-agree
- [S16] TechRadar, "Starfield's ship-builder makes me feel like a kid again": https://www.techradar.com/gaming/consoles-pc/starfields-ship-builder-makes-me-feel-like-a-kid-again
- [S17] Kotaku, Starfield review (quoting Paste): https://kotaku.com/review-starfield-release-early-access-spaceship-combat-1850793154
- [S18] Sportskeeda, inconsistent menu controls: https://sportskeeda.com/esports/starfield-player-points-inconsistent-control-pc-menu-navigation
- [S19] Dot Esports, all AC6 stats explained: https://dotesports.com/armored-core/news/armored-core-6-all-stats-in-ac6-explained
- [S20] Fextralife AC6 wiki, Stats: https://armoredcore6.wiki.fextralife.com/Stats
- [S21] GGRecon, overburdened explained: https://www.ggrecon.com/guides/armored-core-6-overburdened-weight-limit-how-to-fix/ ; Gameranx: https://gameranx.com/features/id/474410/article/armored-core-6-fires-of-rubicon-how-to-fix-being-overburdened-load-limit-explained/
- [S22] Game Rant, how EN load works: https://gamerant.com/armored-core-6-how-does-en-load-work/
- [S23] Steam guide "Actual practical stats explanation": https://steamcommunity.com/sharedfiles/filedetails/?id=3442993140 ; GameFAQs board: https://gamefaqs.gamespot.com/boards/389513-armored-core-vi-fires-of-rubicon/80546995
- [S24] PCGamesN, AC6 leg types: https://www.pcgamesn.com/armored-core-6/legs
- [S25] Charlie INTEL, leg types explained: https://www.charlieintel.com/games/all-armored-core-6-leg-types-explained-bipedal-tetrapod-tank-more-267452/ ; Fextralife, Legs: https://armoredcore6.wiki.fextralife.com/Legs
- [S26] Prima Games, AC6 stat terms: https://primagames.com/gaming/armored-core-6-all-detailed-ac-stat-and-part-spec-terms-explained
- [S27] Destructoid, stagger and the impact meter: https://destructoid.com/how-to-stagger-enemies-with-impact-meter-in-armored-core-6-ac6
- [S28] Bandai Namco, Regulation Update 1.03.1: https://www.bandainamcoent.com/news/armored-core-vi-fires-of-rubicon-regulation-update-v-1-03-1 ; GameSpot patch notes: https://www.gamespot.com/articles/major-armored-core-6-balance-update-nerfs-its-most-op-combo-full-patch-notes/1100-6518203/
- [S29] Armored Core Fandom, list of fourth-generation parts: https://armoredcore.fandom.com/wiki/List_of_Fourth_Generation_Parts
- [S30] Windows Central, AC6 review: https://www.windowscentral.com/gaming/armored-core-6-review
- [S31] NPR, AC6 review: https://www.npr.org/2023/08/23/1195396442/armored-core-6-fires-of-rubicon-review
- [S32] CGMagazine, AC6 review: https://www.cgmagonline.com/review/game/armored-core-vi-fires-of-rubicon
- [S33] Cosmoteer Wiki: https://cosmoteer.wiki.gg/wiki/Cosmoteer_Wiki ; Ship building checklist: https://cosmoteer.wiki.gg/wiki/Ship_building_Checklist
- [S34] Cosmoteer forum, Ultimate Ship Design and Part Guide (marked outdated): https://forum.cosmoteer.net/d/7783/5
- [S35] Gamepressure, Cosmoteer ship design guide: https://www.gamepressure.com/newsroom/cosmoteer-ship-design-guide-build-a-new-ship/z94bb1
- [S36] Cosmoteer devlog 0.14.0, thrusters and engine rooms: https://walternaterealities.itch.io/cosmoteer/devlog/33695/cosmoteer-0140-little-thrusters-big-thrusters-and-engine-rooms-oh-my
- [S37] VaporLens review summary: https://vaporlens.app/app/799600/cosmoteer_starship_architect_commander ; OpenCritic: https://opencritic.com/game/13901/cosmoteer-spaceship-architect-commander
- [S38] PC Gamer, "Build big, stupid custom spaceships with friends in Cosmoteer": https://pcgamer.com/build-big-stupid-custom-spaceships-with-friends-in-cosmoteer
- [S39] Wikipedia, Reassembly: https://en.wikipedia.org/wiki/Reassembly_(video_game)
- [S40] TV Tropes, Reassembly: https://www.tvtropes.org/pmwiki/pmwiki.php/VideoGame/Reassembly
- [S41] Steam, Captain Forever Trilogy: https://store.steampowered.com/app/758930/Captain_Forever_Trilogy/
- [S42] Wikipedia, Captain Forever: https://en.wikipedia.org/wiki/Captain_Forever
- [S43] GamingOnLinux, Reassembly: https://www.gamingonlinux.com/2014/12/reassembly-is-the-space-game-ive-been-waiting-for
- [S44] Game Developer, "Forever Fun: Captain Forever's design choices": https://www.gamedeveloper.com/game-platforms/analysis-forever-fun---i-captain-forever-i-s-game-design-choices
- [S45] TIGSource on Captain Forever: https://www.tigsource.com/?p=20079 ; PC Gamer, Captain Forever Remix review: https://www.pcgamer.com/captain-forever-remix-review
- [S46] GameSpot, FTL review: https://www.gamespot.com/reviews/ftl-faster-than-light-review/1900-6396645/
- [S47] "FTL Analysis: Subsystems": https://vigaroeentertainment.blogspot.com/2022/08/ftl-analysis-subsystems.html
- [S48] VideoGamer, FTL review: https://www.videogamer.com/reviews/ftl-faster-than-light-review ; Game Informer review: https://www.gameinformer.com/games/ftl_faster_than_light/b/pc/archive/2012/09/25/review.aspx
- [S49] Elite Dangerous Fandom, Outfitting: https://elite-dangerous.fandom.com/wiki/Outfitting
- [S50] Elite Dangerous Fandom, Hardpoint: https://elite-dangerous.fandom.com/wiki/Hardpoint ; Gamepressure, sub-systems: https://www.gamepressure.com/elitedangerous/sub-systems/z173a6
- [S51] Prima Games, mass and jump range: https://primagames.com/tips/elite-dangerous-mass-jump-range-and-ship-upgrades-guide
- [S52] EDSY ship planner: https://edsy.org
- [S53] Crossout archive wiki, Cabin: https://crossout-archive.fandom.com/wiki/Cabin ; Frame: https://crossout-archive.fandom.com/wiki/Frame?oldid=6206
- [S54] Crossout official guide: https://old.crossout.net/en/game/guide
- [S55] PCGamesN, Crossout build guide: https://www.pcgamesn.com/crossout/crossout-guide-combat-weapons-items
- [S56] Avorion wiki, basic ship construction: https://avorion.gamepedia.com/Basic_ship_construction_guide ; TV Tropes: https://tvtropes.org/pmwiki/pmwiki.php/VideoGame/Avorion
- [S57] GamingOnLinux, Avorion: https://www.gamingonlinux.com/2017/02/taking-on-the-universe-in-avorion-my-thoughts-on-this-new-sandbox-spaceship-building-game
- [S58] MassivelyOP, "Cobbling together a death brick in Avorion": https://massivelyop.com/2021/11/23/choose-my-adventure-cobbling-together-a-death-brick-in-avorion/
- [S59] PCGamesN, Space Engineers early access review: https://www.pcgamesn.com/space-engineers/space-engineers-early-access-review
- [S60] The Skinny, Space Engineers: https://www.theskinny.co.uk/tech/gaming/space-engineers
- [S61] Starbase forum and Steam discussions on bolts (via search summary): https://forum.starbasegame.com/threads/aries-news-corps-vision-article-3-ship-design.3280/
- [S62] Frozenbyte, building a small ship from scratch: https://www.frozenbyte.com/2019/11/starbase-building-a-small-ship-from-scratch-reverse-teardown-video/
- [S63] Keen support forum, "Oversimplification" (Space Engineers 2): https://support.keenswh.com/spaceengineers2/pc/topic/53522-oversimplification
- [S64] PC Gamer, Hardspace: Shipbreaker review: https://www.pcgamer.com/hardspace-shipbreaker-review
- [S65] Digital Trends, Hardspace: Shipbreaker review: https://digitaltrends.com/gaming/hardspace-shipbreaker-review
- [S66] App Store, Space Arena: https://apps.apple.com/app/id1134614037
- [S67] Pocket Gamer, Astracraft: https://www.pocketgamer.com/astracraft/astracraft-three-things-to-know-about-this-mech-building-extravaganza
- [S68] Pocket Gamer, Nova Drift on mobile: https://www.pocketgamer.com/nova-drift/official-launch-android-ios
- [S69] Pocket Gamer, Spaceship Builder launch: https://www.pocketgamer.com/spaceship-builder/official-launch-android-ios
- [S70] Stardock, Galactic Civilizations ship designer: https://www.stardock.com/games/article/481668/galactic-civilizations-ship-designer
- [S71] GalCiv III, equipment mass and hull sizes: https://www.galciv3.com/article/484121/equipment-mass-consumption-and-hull-sizes
- [S72] GalCiv IV dev journal 73, ship designer: https://www.stardock.com/games/article/530610/galciv-iv-supernova-dev-journal-73---ship-designer-practical-applications
- [S73] KSP Wiki, Vehicle Assembly Building: https://wiki.kerbalspaceprogram.com/wiki/VAB
- [S74] KSP Wiki, learning basics of rocket building: https://wiki.kerbalspaceprogram.com/wiki/Tutorial:Learning_basics_of_rocket_building
- [S75] KSP bug tracker, symmetry: https://bugs.kerbalspaceprogram.com/issues/2882
- [S76] Robocraft Wiki, Tier: https://robocraft.fandom.com/wiki/Tier
- [S77] Robocraft dev blog, CPU progression: https://robocraftgame.com/devblog/agility-and-cpu-progression-system

76 source URLs under 76 numbers ([S8] was merged into [S7]), from 35 web searches.
