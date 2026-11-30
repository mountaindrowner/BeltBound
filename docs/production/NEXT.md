# Next

Bounded tasks in priority order. The phase order above these tickets is in `docs/production/ROADMAP.md` (stocktake 2026-11-30).

## Quality passes ("triple A standards", owner 2026-11-28)

Done: sound (synthesised prototype cues, music layers, mixer, measured levels); game feel (shake, flashes, explosions, HUD pulses, Reduce motion). Done: balance harness and findings (`docs/balance/FINDINGS.md`); accessibility (text size, ore legend) and a frame-time baseline in the busiest scenes (`docs/testing/evidence/performance.md`). Next once the owner decides the retune: apply it and rerun `npm run balance`; then device performance runs (needs phones).

## Owner ideas recorded for later (not scheduled)

- **Crew members** (owner, 2026-11-29; continued growth of the game): crew aboard your ships, recruitable and assignable, found all over the Reach (stations, contacts, wrecks, missions). A project of its own after the campaign chapters and the UI redesign; not designed yet.

- **Specialty mini-games** (owner, 2026-11-28): optional, module-gated mini-games with four tiers each (precision extraction around explosive pockets and brittle crystal, derelict intrusion/hacking, salvage cutting, linguistics, gas skimming, biological sampling, boarding breach, signature scrambling). Design notes, masterplan guardrails (optional, never required, fair fallbacks) and a suggested first prototype: `docs/design/future-specialty-minigames-and-cargo.md`.
- **Visual cargo hold** (owner, 2026-11-28): the hold as containers by cargo class (bulk, tanks, padded racks, pallets, crates, berths for passengers/refugees), sized by hull and modules. Same document; suggested first step is a visual-only view of today's hold.
- **Translator voices** (owner, 2026-11-28): aliens speak through the ship's translator: synthesised species voices with distortion and digital fuzz that follow translator quality (fluency, translator module, hazards, range), text that glitches and resolves into the authored translation, authored comic mistranslations, and a "clean translator" accessibility setting. Owner follow-up: the translator may speak lines in a deliberately synthetic (AI-sounding) voice; the distortion needs pre-rendered clips from an owner-approved TTS provider (licence and budget first). `docs/design/future-translator-voices.md`.
- **Planet interactions** (owner, 2026-11-28): concept paper `docs/design/planet-interactions.md` (being written in the M5 batch).

## Owner input that unblocks gates (none of this stops engineering)

0. **Listen to the PixelLab audio** (batch M5-AUDIO-01, 318 generations): four regional themes with calm, tension and combat takes, the title and story themes, 55 effects and 8 loops. Play with sound on, or open `audio/pixellab/clean/` and the spectrograms in `audio/review/`. Nobody has listened; approve or reject per file in ART_REVIEW. `combat.phase-off` in particular is a rising swell where a falling sound may suit better.
0. **Review chapter 6's PixelLab art and audio** (batch M5-ART-04 part 1, 196 of 700 generations): the Glassmother and its states, the shardling, spore ray and armoured crawler, Dr. Lian Quill's portrait, and in part 2 (90 generations; 414 of the 700 left) Tuesday, Ink-in-a-Cup and Prism-Under-Rain (`docs/testing/evidence/m5-art-04/`; Prism's humanoid face and halo-like rings, Ink's sleepy polite eye), the Nacre Gardens theme and 12 effects. Calls to make: a saturated emerald glow tone (none in the palette, so the Glassmother's glow is paler than drawn); Quill's look (late forties, silver-streaked hair, brass loupes, teal coat: not in the masterplan); the theme's heavy low end (28–36% of its energy below 60 Hz, against 8–20% for earlier music); the crawler's bright shell against §07.3.
0. **Chapter 6 decisions**: 6.1's "adaptive plating" is 4 adaptive plates (exactly the Manta plan's extra), not the Adaptive plating module; the Reliquary wreck claim stays a flag; build the Nacre Shell claim?; the sixth creature variant; the Glassmother calm route at 3–4 min (shorter than the boss target) and the hunt at 3.8 min with a double autocannon and missiles; Farwatch's prices; the story choice of Tuesday, Ink-in-a-Cup and Prism-Under-Rain as chapter 6's cast.
0. **Review chapter 5's PixelLab art and audio** (batch M5-ART-03, 221 of 600 generations): the Pale cast portraits (`docs/testing/evidence/m5-art-03/portraits/`), the Comet Maw and its states (`docs/testing/evidence/m5-art-03/`), the Pale Procession theme and 12 effects. Art calls to confirm: each Eidu carries a small host companion; Rill's warm plumage; the Maw's paler throat glow (no saturated cyan in the palette).
0. **Chapter 5 decisions**: the Pale Anchor claim (build it?), a gas scoop module, whether the Hammerhead voucher should be usable before heavy hulls unlock, the specimen route's profit, the Maw's long fight time with energy fits (9–11 min).
0. **Review the Kepler portraits and the title key art** (batch M5-ART-02): `docs/testing/evidence/m5-art-02/`.
0. **Combat and chapter 4 balance**: the Breaker now runs 5–8 min with the chapter 3 fit (2.6 min with two lasers); the Crownbreaker 3–6 min and sits near a cliff; 4.3's fight route also pays the 6,000 Cr bounty; the 4.2 fleet route costs more than it pays. Details in DECISIONS (Kepler and chapter 4; combat depth).
0. **Review the PixelLab art and record the terms.** 28 portraits (`art/review/portrait-candidates.png`) and 5 intro scenes (`docs/testing/evidence/m5-art/`) are candidates; approve or reject per asset in ART_REVIEW. Record PixelLab's current terms of use (commercial use) for this batch (masterplan §09.1); the API carries no terms text and this session's network refuses pixellab.ai, so the page needs your browser or an allowed host. The title key art now exists (batch 2). Terms are still owed for the images and the audio.
0. **Planet interactions**: three decisions in `docs/design/planet-interactions.md` (a new early gas resource; inhabited bodies as named customers; no second claim tier).
0. **Decide the balance retune.** `docs/balance/FINDINGS.md`: progression is about ten times faster than the masterplan's pacing for an attentive pilot; the proposed fixes change numbers the masterplan states (Kestrel mining rate, hull and drone prices, market recovery, combat rewards).
0. **Listen to it.** WAVs of every sound are written to `artifacts/audio-review/` by `npm run qa:capture`; or play with sound on. The masterplan wants a listening pass on a phone speaker and headphones.
1. **Play it.** `npm run dev`, or the built `dist/` on a phone browser in landscape. The M1 gate needs real people: ideally five newcomers, no coaching, timing first move → first ore → first sale → first fitting → first choice (masterplan §06.3). Nobody has played this build; only a script has.
2. **Art review:** `art/review/fleet-candidates.png`, `art/style/design-languages.md`, `docs/production/ART_REVIEW.md`.
4. **Native spike (M0-08):** app identifier, device floor, macOS/Xcode host, Android tooling.
5. **Repository governance:** licence, CODEOWNERS, branch protection, and whether to open a pull request so CI runs (it has never run).

## M6 — owner playtest on PC (2026-11-30): feel, ships, world, menus

Every idea from the session is sorted in `docs/design/owner-feedback-2026-11-30.md` (areas, tickets, waves, decisions).

| ID | Task | Wave |
|---|---|---|
| M6-FEEL-01 | **Done; speed effects switched off by the owner** ("bad, jarring, remove them for now"): camera lead, zoom-out, thrust push, dust and streaks are behind `SPEED_EFFECTS_ENABLED = false`. Kept: speed gauge, background blur, shield and hull hit feedback, the "Hull breached" card. Owner questions: tow fee (masterplan 5% up to 500 vs the game's 10% up to 300); blur the animated planets too | done |
| M6-FEEL-02 | A gentler sense of speed, if the owner wants one later (the switched-off effects are kept for reference) | later, owner |
| M6-UI-CRT-01 | **Done.** Five monitor themes (patched-up CRT, surplus green-screen, workhorse terminal, corporate console, premium holo-glass) chosen by ship and by station terminal; boot with keyboard clatter, usable from the first frame; Screen effects setting. Owner questions: the theme mapping; clatter on docking too; a manual theme choice | done |
| M6-UI-PC | Menus and HUD at PC sizes: detail panes leave large empty areas at 1600×900; scale type and use the space | 2 |
| M6-WORLD-01 | **Done** (schema 21). The wilds band (400 units outside each beacon net; PIP warns, the autopilot turns you back at the limit); asteroid looks by a rule (resource colour and mark, boulder/rock/meteoroid, bright lode = rich), 183 new rock sprites, a Codex Rocks tab; meteoroids bump and drift home. Owner questions: band outside the old edge (adds space); names, the 1.5× rich threshold and PIP's lines; show the band on the minimap and map; meteoroid settle time 10–15 s | done |
| M6-SHIP-FX-01 | **Done.** Engine plumes per ship (16 styles by maker, length by class, per-hull overrides), a boost flare in the plume only, brake ports (retro jets, side vents, gills, flaps, field emitter), damage looks at 60% and 30% and when disabled. Owner questions: Pelagi plume colour (bio-green vs coral); stealth wisps; stronger stage-1 damage; boost size; Ool and Nimbri nozzles; engines on escorts and freighters | done |
| M6-COMBAT-01 | **Done.** Slower base fire (same DPS), faster Precision editions; side-coded shots; mounts with firing arcs, hostiles turning to bring guns to bear, a turn assist, NO ARC; Breaker and Maw hulls retuned. Owner questions: keep the turn assist; Mk II guns; the hull retunes and the Crownbreaker's 6.2 min; turret swivel hard to see on phones; approve kits and anchors. Not done: missiles still launch from the ship centre; escorts ignore arcs | done |
| M6-COMBAT-01b | **Done.** Manual turning (no turn assist), turrets drawn over the hull and larger, stronger stage-1 damage; boss lengths still in their windows (Breaker 6.3, Maw 6.5, Glassmother 6.7 min) | done |
| M6-WORLD-02 | Larger stations with traffic and drifting life around them; random encounters matched to area and strength | 2–3 |
| M6-SHIP-ANIM-01 | Per-ship animation (Kestrel's arms push back under thrust; flying, docking, damage) from the recipes | 3 |
| M6-ART-LIGHT-01 | Lighting on sprites; textured, layered background planets; stations with more depth | 3 |
| M6-TUTORIAL-01 | Industry tutorials; PIP with more personality and shorter lessons | 3 |
| M6-MUSIC-01 | Round 2 done (gritty folk, mid-tempo, minor/modal): Anchor of Home calm, tension, combat and the title calm; the title tension still the cyber-folk pilot take (8 of the batch's 160 generations left; it needs 14). Comparison https://claude.ai/artifact/84heRq2RMF99ekMRj5PZcW. Owner: listen; budget for the title tension; then the other six regions | owner listening |
| M6-WORLD-SCALE | **Done** (schema 22). Every sector doubled; 55 new places; crossing Dock Nine 21.7 → 46.7 s. Owner questions: 44–80 s to cross; grow the Silent Vault and stations; the convoy speed and 70-minute wager; re-measure journal time estimates; stop saving untouched rock fields (worst-case save 1.76 MB) | done |
| Later | Combat timing mini-game; space anomalies and ghosts; HD ship cutaways with rooms; breakable wild zones | — |

## M4 — chapters 1–8 (chapters 1–6 built)

Done: M4-17 Nacre and chapter 6, Things in the Dark (wild fauna, the Glassmother hunted or calmed, the Silent Vault, the advanced lab; Distress at Farwatch, The Glassmother, Silent Vault). Done: M4-15 Pale and chapter 5, The Great Haul (hazard bands, expeditions and the great haul, escrowed escorts, the Comet Maw, the assembler and shipyard; Tail of the Giant, A Thousand Tons, From Rock to Ship). Done: M4-09 Kepler and chapter 4 (several claims, fusion, trade docks, defences, convoys, defended zones, evasion runs, fleet trade, the Crownbreaker; Ore Crown Dispute, Supply Line, Crownbreaker); M4-13 combat depth (damage types, shields, armour, heat, subsystems, missiles, point defence, the phase screen, a 42-module catalogue with editions); M4-10 chapter 3 by touch in the e2e; M4-12 edge markers and the target card kept clear of the HUD; M5-F2 the Ember hit identified (an ordinary raider). Done: M4-06 the Drift; M4-07 chapter 3 mechanics (trade memory and brokerage, surrender, wreck recovery, scripted bosses, licences); M4-08 chapter 3; M4-05 chapter 2 by touch in the e2e. Before that: M4-01 the mission engine and chapter 1 (Broken Contract, The Empty Rock, Hollow-17), journal, comms, waypoints; M4-02 chapter 2 (More Than One Pair of Hands, The Ember Run, Second Seat) with stage routes and automation objectives.

| ID | Task | Acceptance |
|---|---|---|
| M4-14 | E2E: chapter 4 by touch. **Harness merged; awaits one owner-approved full run** (every part passed in focused runs; the latest fixes have not run) | an approved full capture passes through Crownbreaker |
| M4-22 | Chapter 6 follow-ups: the sixth creature variant (story input); a chapter 6 lesson card for heat and biological defences (needs a tutorial trigger); recovering the Reliquary wreck (a flag today; a 110k heavy hull against the "no heavy hull" exit); the probe's size at phone zoom; the HUD over big bosses (the Glassmother as the Maw: target card and objective box cover half the view) | owner/story decisions; phone screenshots |
| M5-HUD-01 | **Done (0.27.0).** Owner questions open: the 20 extra pipeline icons; tiny words under secondary buttons; the boss bar moving to the bottom when the boss is high; Messages kept for the session only; the target chip's hint line. Not shown in a screenshot yet: the ship alert banner, the expedition line, the boarding ring, an allied freighter chip, the Messages page | owner answers; an approved play-through for capture.ts |
| M5-UI-02 | **Done (0.27.0).** Owner questions: remote fleet job orders (today only docked where the ship is parked); remote colony orders (none exist); talking while docked (refused today, People offers "Undock & go"); a player Protect and Jettison for cargo (no commands yet); per-line Translate (needs language data on lines); a Save-now action (saves when the menu opens); rail size (43–44 px, Crew 30 px); Codex rules (peoples met by answering a contact; ships owned or seen in a hangar); 87 candidate icons (weakest: mirror, motion, market coin). Not seen: coach cards over the new sheets, widths under 700 px except Largest text | owner answers and icon review; an approved play-through for capture.ts |
| M5-HUD-02 | **Done.** Small polish found: info-panel action lines lack an icon when the icon exists only at 24 px (BOARD); a hostile ship's panel says "Shooting at you" twice | — |
| M5-VOICE-01 | **Done (candidate audio; nobody has listened).** Brrk-of-Seven's chapter 1 lines and the smack-the-translator introduction voiced with Kokoro-82M (`bf_emma`, medium warble). Listening page https://claude.ai/artifact/FBsnJnSR1Gyu2hLzDZsF7u. Owner questions: warble strength; voice (`bf_emma`, `af_heart`, `am_puck`, `jf_alpha`); PIP voiced or not; which species next; keep the intro length | owner listening |
| M5-VOICE-02 | **Done (candidate; nobody has listened).** Pitch and formant motion in the voice (drift, jumps, tape sags, granular stretch, stepped repeats), stronger fuzz, a vocal profile for each of the 12 peoples, Klykk androgynous (af_heart/am_puck blend) with synthesised stims; Brrk's 11 clips re-rendered; 20 species samples. Owner: strength, Klykk blend, stims, per-character variants, translator glitch | owner listening |
| M6-TEXT-01 | **Applied (owner: "run these rules through all our dialogue").** All 84 dialogue files and the tutorial rewritten by the narrative-writing skill in five groups (`narrative/passes/2026-11-30-{pip,klykk,mara-ivo,factions,reach}.md`): 415 text changes, jokes 539 kept, 12 added, 2 cut (both replaced), 37 continuity bugs fixed. Brrk's 11 voiced lines got layout only; their rewording waits for re-voicing (owner hold). New voice and species cards pending owner review (`narrative/style/cards-*.md`). Open owner questions in the pass records | owner review of cards; re-voicing go |
| M6-TEXT-02 | **Merged.** `\n` lines, blank-line pages with Continue, `[[X]]` references in caps and the monitor's reference colour; coach card, History, comms replay and Lessons render the markup; HUD strip, toasts and log use plain text; `tests/unit/narrative-content.test.ts` lints every shipped line (no em dashes, balanced references, no empty pages, 50 words a page). `capture.ts` turns pages before replies (unverified: needs an approved run). Seen in the built game on PIP's card | owner look at colours; approved capture run |
| M6-TEXT-03 | **Fixed.** Stale positions after the doubling: Auntie Ool's routes (both scenes), Mara's Tallow distance, and two fight sites in Kade's dialogue effects (the Breaker, the Crownbreaker) that the doubling missed; chapter3 test pins the doubled site. Still open (data/design, owner): Crown directions (Union beacon about NW, the Shoulder about NE, text says north and east); the Helix permit can be granted twice; seed capsules don't exist; Crown Watch doesn't buy the volatile ice Banda asks for; "keep every credit" in the comet ruling; two accounts of the Leviathan's origin; "a thousand years" vs "decades ago" for the vault; the standing lesson points at a button on another Codex page | owner |
| M5-VOICE-03 | Voice casting (owner plan). **On hold (owner):** no voices or line rendering until the writing pass (ROADMAP phase B) settles the text | after phase B |
| M4-20 | E2E: chapter 6 by touch | capture passes through Silent Vault |
| M4-23 (waiting, owner) | Red Meridian (seventh system: Red Wake Den, Siege Line, Forge Graveyard; tungsten) and chapter 7, The War of Claims (7.1 The Vote of Captains, 7.2 Shipwright's Promise, 7.3 The Siege Line). **In progress:** the world (M4-23a) and mechanics (M4-23b) in parallel; the missions follow on the merged result | `chapter7.test.ts` drives the chapter by commands; screenshots of each stage |
| M4-21 | Game fixes found by the chapter 4 e2e: **Done (M4-21b): the course planner respects gate locks and says which lock blocks a route; sector chart labels never overlap.** Folded into M5-HUD-01: PIP's lesson cards taking taps; the missile raider in Ore Crown and Narrow Crossing towed the Kestrel more than once; with mirrored controls at the Largest text size the shrunken target card covers the objective strip; the boss target card can creep 3–4 px over the Crownbreaker (its candidate places are sized at its home place, then it grows with telegraph and note lines; 2 of 244 samples in one run) | unit tests where the rule is pure; phone screenshots |
| M4-18 | E2E: chapter 5 by touch (5.1 by the patient route, 5.2 by escort, the Maw decoyed, 5.3 by build and keep) | capture passes through From Rock to Ship |
| M4-19 | Chapter 5 follow-ups: the drone fabricator building (5.3's plan is a flag); a gas scoop module; the Pale Anchor claim (owner decision); tungsten for armour tiles; balance of the specimen route; the HUD during the Maw fight (objective box, target card and toasts crowd an 844×390 view) | owner balance decision; phone screenshots |
| M4-16 | Combat depth follow-ups: reactors and a reactor slot, missile ammunition, enemy heat, allied wings; whether missiles and module kits read at phone size | phone screenshots, owner balance decision |
| M4-03 | Deferred campaign rewards: starter docking pad (colony docking), first three mastery nodes (mastery system), circuit recipe and assembler blueprint (assembler), storage reserves, captain voucher (vouchers), an advanced scanner and upgraded beam (new modules, owner art/approval) | masterplan rewards complete |
| M4-11 | Economy follow-ups: station stock drifting back toward target over active time (Crown Watch's demand was raised to work round it); volatile-ice and xenon sources come with Pale and chapter 5 | owner balance decision first |
| M5-F1 | Tutorial follow-up: judge lesson pacing with people (the "Undock." line and the station-name wrap are fixed) | novice test |

## M3 — core sandbox systems (done in engineering)

Done: Anchor as a three-sector system with gates, persistence, discovery, salvage, minimap and full map with courses; M3-03 boarding and capture with a ship broker; M3-04 contracts at Dock Nine (delivery, bounty, survey); M3-06 faction standing with price, work and raid consequences; M3-02 active scanner pulse and deep scan; M3-05 fleet orders (captains, remote mining and hauling); M3-07 Cinder, the second system (lane, fuel cells, Foundry Exchange, heat vents); the language prototype (Clicktrade, codex, favour clauses).

| ID | Task | Acceptance |
|---|---|---|

## M2 — first home vertical slice (engineering done; M2-05b done 2026-11-28)

Done: M2-01 claim and sockets, M2-02 power and construction, M2-03 refinery and recipe jobs, M2-04 mining and cargo drones, M2-09 capped offline production, M2-06 first pirate encounter, M2-07 ship ownership and a second ship, and the single-blocker part of M2-05.

| ID | Task | Acceptance |
|---|---|---|
| M2-08 | Vertical slice end to end | 1–2 hours playable with story context; human playtest |

## Carried follow-ups (small)

- Building art reads poorly against the rock (low contrast); manual socket placement; demolish/refund.

- Boarding: Red Wake response to captures (bounty hunters, closed docks) belongs to M3-06; capture tutorial mission 3.2 with the campaign; the masterplan capture loop's scan step (M3-02) and a surrender choice for badly damaged crews; towing the prize home instead of an instant transfer.
- Contracts: the other four masterplan templates (convoy escort, trade arbitrage shipment, creature research, colony emergency supply) need escorts, a second market and creatures; delivering from colony storage; a journal list in the menu.
- Factions: witnesses and sector jurisdiction; Freeport reconciliation (restitution plus three jobs) once Freeport exists; pinning three factions; faction episodes; ways to raise Red Wake standing (their own jobs and routes).
- Scanning: the discovery log (first sightings, best finds, coordinates); advanced scanners exposing concealed deposits; hazards for deep scan to reveal.
- Fleet: wingmen and combat orders (follow, protect, engage, retreat); salvage and trade-route jobs; specialists; insurance; repairing parked ships; recall from anywhere (a fleet page outside the Hangar); chapters raising command points.
- Cinder: its own weak raiders and story missions; heat as a ship stat (heat sinks, vents that cool).
- Languages: the other eight learnable languages; clarification requests in dialogue; an auto-translate toggle; Meridian codes as a research track.
- Station stock drifting back toward target over active time; selling modules back.
- Mining depth from the masterplan: heat, weak-point bonus, overflow bundles.
- Tap-to-move / one-thumb mode, pinch zoom, text-size setting, hints toggle.
- Three flyable hulls (the M1 gate lists three; one exists in gameplay).
- Asteroid erosion art instead of tint stages; cached 32-heading rotation benchmark (M0-04b).
- Per-tradition snap-on kits and palette clean-up (M0-06d); revise weakest hulls after feedback (M0-06c).
- Split `m0-verification` into the §04.5.4 job names after the first green CI run.
