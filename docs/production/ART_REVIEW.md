# Art review

All art below is **candidate**. Nothing is approved until the owner says so here. Scores use the masterplan §08.6 rubric (1–5 for silhouette, palette/material, craft, scale readability, integration); they need a human reviewer and are intentionally blank.

Sheet: [`art/review/m0-candidates.png`](../../art/review/m0-candidates.png) (1x, 2x, 4x on the game backdrop). In-game: [`docs/testing/evidence/m1/`](../testing/evidence/m1/). Regenerate with `npm run art:review`.

| Asset | Size | State | Automated gates | Owner decision |
|---|---|---|---|---|
| `hull.union.kestrel` | 40×43 | candidate | palette, hard alpha, mirror-symmetric silhouette, anchors | pending |
| `ship.kestrel.standard` (cutter + cargo rack) | 40×48 | candidate | mount alignment, differs from hull and bore | pending |
| `ship.kestrel.bore` (twin cutters + coolant tank) | 40×48 | candidate | mount alignment, beam anchors symmetric | pending |
| `kit.union.thruster-s`, `cutter-laser`, `cargo-rack`, `coolant-tank` | 6–12 px | candidate | palette, hard alpha | pending |
| `fx.exhaust.small-0..2` | 6×10 | candidate | palette, hard alpha | pending |
| `asteroid.belt-rock.small/medium/large` | 22 / 38 / 62 | candidate | palette, hard alpha, reproducible seed | pending |
| `background.anchor.amber-belt` (2 star planes, dust, ring giant) | tiles 256–512, giant 174×90 | candidate | palette, reproducible seed | pending |

## Self-assessment (author's notes, not approval)

- Kestrel: the split-nose forks, square ochre core and outriggers read at 1x and the front is unambiguous. The core is fairly symmetrical and "tidy"; it could use an asymmetric detail (antenna, patched plate) to feel inherited and worn.
- Kits change the silhouette (second cutter) and the centre read (crates vs teal tank), but the two loadouts are still close at 1x.
- Rotation: at non-cardinal headings the runtime nearest-neighbour rotation roughens edges (visible in any diagonal-flight screenshot). A cached 32-heading atlas should be compared before approving any hull.
- Asteroids: faceting and craters read well at 4x; the small rock is close to a blob at 1x.
- Background: ring giant is the focal point, up and right of the action; the dust band is deliberately faint. The 256 px star tiles may show repetition on a 640-wide view.

## Still missing from the M0 art gate

- A heavy freighter gold hull (the fast scout and 14 other hulls now exist as candidates).
- One alien portrait — needs owner approval for a PixelLab batch (or another source).
- Owner-supplied style reference (the OpenGameArt pack mentioned in the masterplan was not available).

## Fleet candidates — one hull per design language (2026-11-27)

Line-up: [`art/review/fleet-candidates.png`](../../art/review/fleet-candidates.png) (1x and 3x). Rules each hull must obey: [`art/style/design-languages.md`](../../art/style/design-languages.md). In game: **Next hull** button. All **candidate**; owner scores pending.

| Hull | Tradition (species) | Size | Reads as | Known weaknesses (author's notes) | Owner decision |
|---|---|---|---|---|---|
| `hull.union.kestrel` | Union Works (human) | 40×43 | split-nose industrial miner | tidy and symmetric; wants one worn, inherited detail | pending |
| `hull.vela.needle` | Vela Dynamics (human) | 32×45 | white dart on pylons | nacelles slightly blocky; pale skin washes out detail at 1x | pending |
| `hull.helix.wasp` | Helix Forge (human) | 44×55 | black stepped wedge | very dark: barrels and seams nearly vanish at 1x; short nose | pending |
| `hull.ragline.jackal` | Ragline (human) | 50×54 | asymmetric claw raider | core is an upright slab; bow is busy at 1x | pending |
| `hull.klykk.vow` | Klykk Foundries (Klykk) | 52×58 | three-fold hex core and trident claw | rear arms thin; engine pods plain | pending |
| `hull.tessel.osprey` | Tessel Assembly (Tessel) | 56×59 | cube grid with drone bays | front is weak at 1x; outer pods under-detailed | pending |
| `hull.quor.bell` | Quor Resonance (Quor) | 36×46 | twin crystal spires in a ring | ring reads as a continuous band, not separate crystals | pending |
| `hull.glubbi.bloom` | Glubbi Fluidworks (Glubbi) | 52×64 | glass tanks, pipes, a Glubbi visible inside | rear is busy; fins narrower than "wide" | pending |
| `hull.ool.jellyjar` | Ool drift-craft (Ool) | 64×90 | hanging gas sacs and ribbons | gas jars half hidden behind the gondola | pending |
| `hull.verdant.sporelight` | Verdant Engineering (Thrum) | 72×84 | grown trunk, antler fronds, glowing seam | trunk too straight; 1-px antler tips will shimmer when rotated | pending |
| `hull.nimbri.rookery` | Nimbri wing-yards (Nimbri) | 64×56 | spread-winged bird | dark-to-light feathers can read as flame | pending |
| `hull.morrow.murmur` | Morrow quiet-hulls (Morrow) | 58×42 | dark crescent with two eyes | the owner rejected the M7-ROSTER-02 drawing (2026-12-11: too minimal, not symmetrical); redrawn the same day in M7-ROSTER-03 with far more detail, an exact mirror (see the M7-ROSTER-02 section below) | pending |
| `hull.pelagi.cuttle` | Pelagi tide-works (Pelagi) | 46×68 | mantle over rib arches, trailing arms | arms hook a little crab-like | pending |
| `hull.varkuun.palisade` | Varkuun yards (Varkuun) | 66×80 | shield wall of scarred slabs, six eyes | rear third muddier than the front | pending |
| `hull.eidu.thread` | Eidu pair-craft (Eidu) | 60×88 | unequal twin hulls bound by ribbons | bodies are plain rockets; thin loops dot at 1x | pending |
| `hull.meridian.reliquary` | Meridian Legacy (ancient) | 74×88 | interlocked rings and floating shards | core is a sparkle, not a monolith | pending |

Cross-fleet notes: silhouettes are distinguishable in pure black, which was the goal. Value range varies a lot (Wasp and Murmur are near the backdrop; Needle and Reliquary are near white) — worth checking on a real phone in daylight. Thin features (ribbons, antlers, quills) will suffer most from runtime rotation. None of the new hulls has snap-on kits yet; only Union Works does.

## M1 additions (2026-11-27)

| Asset | Size | State | Owner decision |
|---|---|---|---|
| `station.union.dock-nine` (wheel station) | 96×96 | candidate | pending |
| `asteroid.ferrite.*`, `asteroid.silicate.*`, `asteroid.ice.*` | 22 / 38 / 62 | candidate — ore type reads from rock colour and seam | pending |
| `ship.kestrel.base` (no rack) | 40×48 | candidate | pending |
| Dialogue portrait | — | **missing**: marked placeholder frame in game | needs approved source |

Author's notes: the station is a clean wheel but generic for Union Works (no cargo arms, no clutter); worked rocks only darken in three steps rather than showing chips and cracks.

## Standardized catalogue (2026-11-27)

Sheet: [`art/review/ship-catalogue.png`](../../art/review/ship-catalogue.png) shows every buyable hull grouped by role at 2x. Rules: the "Reach Standard Frame" section of [`art/style/design-languages.md`](../../art/style/design-languages.md). All **candidate**.

| Hull | Role / class | Size | Author's notes (not approval) |
|---|---|---|---|
| `hull.vela.pipit` | common S | 28×36 | engines dominant as intended; 2-px pylons may shimmer when rotated |
| `hull.union.burro` | common S | 40×44 | unmistakably a cage hauler; silhouette is a flat rectangle |
| `hull.union.mole` | common M | 48×56 | gantry I-beam reads as a prospector; thin braces; cages merge at 1x |
| `hull.vela.lantern` | common M | 40×56 | dish and fins read as survey; straight-sided amidships |
| `hull.union.mule` | common M | 56×72 | cage count reads as capacity; near-rectangular, cheek guns barely visible |
| `hull.ragline.sifter` | industrial M | 48×60 | asymmetric crane salvager; boxy slab, thin boom |
| `hull.union.dredger` | industrial H | 64×84 | clear deep miner; plain core |
| `hull.klykk.atlas` | industrial H | 76×100 | strong three-arm silhouette; faint ribs at 1x |
| `hull.union.hammerhead` | industrial H | 72×96 | hammer head unmistakable; flat ochre face |
| `hull.glubbi.hearth` | industrial H | 72×96 | rich detail; can read as a face; grey-heavy |
| `hull.union.titan` | industrial H | 80×108 | sells scale; reads as a bigger Dredger; dense cage grid may shimmer |
| `hull.ragline.shade` | raider M | 42×58 | theft legible; wings dim at 1x |
| `hull.ragline.gnat` | raider S (pirates only) | 26×26 | frame, plate and gun read; stolen pod not obvious |
| `hull.helix.tern` | military M | 44×60 | Helix wedge on standard thrusters; dark, close to the Wasp |
| `hull.helix.specter` | military H | 52×76 | stepped stealth wedge; weapons nearly invisible at 1x |

Reviewer's notes across the set (Claude, not approval): the Union line (Burro, Mole, Mule, Dredger, Hammerhead, Titan) clearly shares one factory's parts, which was the goal. The three Helix warships (Wasp, Tern, Specter) are all very dark and the Tern is too close to the Wasp; Titan and Dredger are close. These are the first candidates to revise.

## Full roster (2026-11-27)

Same sheet, now 30 hulls: [`art/review/ship-catalogue.png`](../../art/review/ship-catalogue.png). All **candidate**.

| Hull | Role / class | Size | Author's notes (not approval) |
|---|---|---|---|
| `hull.pelagi.manta` | common M | 60×68 | unmistakable ray; ribs streak the wing shading; plain tail |
| `hull.vela.nomad` | common H | 60×100 | Vela expedition cruiser on the standard frame; cargo pods read as ladder rungs; thin ring may shimmer |
| `hull.meridian.reliquary` | common H | 74×88 | (earlier candidate, now in the catalogue) |
| `hull.helix.bastion` | military H | 64×88 | light-grey shield wall, clearly not a Wasp; stepped rectangle, plain panels |
| `hull.ragline.chimera` | military H | 68×92 | harpoon booms, ram prow, trophy plates; turrets look like taps |
| `hull.helix.leviathan` | military C | 96×150 | stepped Helix wedge with eight turrets; plain engine block |
| `hull.helix.dominion` | military C | 120×184 | arrowhead over twin hulls; reads well in flight; flat arrowhead plate |
| `hull.tessel.mothership` | military C | 111×156 | carrier decks with drone bays; nozzles small for a capital |
| `hull.meridian.meridian-one` | military C, locked | 122×168 | sceptre through a broken ring; low-contrast seams |
| `hull.union.forge-ark` | industrial C | 112×168 | flying factory with a hull on the slip; plain aft yoke |
| `hull.union.worldbreaker` | industrial C, locked | 120×184 | arms clamping an asteroid; the rock may read as a real asteroid in flight |
| `hull.helix.tern` (redesign) | military M | 44×58 | wide-shouldered sponsons, squared stern; now distinct from the Wasp |
| `hull.union.titan` (redesign) | industrial H | 80×108 | bucket drum, conveyor spine, hoppers on struts; distinct from the Dredger |

## Cinder (2026-11-28)

All **candidate**, made with the deterministic local generators and recipes; no paid or external generation.

| Asset | Size | State | Author's notes (not approval) |
|---|---|---|---|
| `station.klykk.foundry-exchange` | 96×96, pivot at the hub (48, 58) | candidate | Klykk three-fold: hex core and glass dome, three ribbed arms with brass joints, hex pods with amber lamps, a faint steel brace frame. Distinct from Dock Nine at a glance; the diagonal arms step visibly and the brace frame is very faint at 1x |
| `background.cinder.ember-ring` (red sun close, red dust) | tiles 256–512 | candidate | hottest sky; check the centre stays dark enough to read vents |
| `background.cinder.slag-fields` (rust giant, ochre dust) | tiles 256–512 | candidate | — |
| `background.cinder.foundry` (small red sun, brass ringed giant) | tiles 256–512 | candidate | — |
| Heat vents | procedural (palette colours, no sprite) | candidate | rim, pulsing ring, hot core and embers drawn each frame |
| Mara Venn's tug (contact) | reuses `hull.ragline.sifter` | candidate | an independent salvager flying a scavenger-tradition hull; owner may want a bespoke tug later |
| Survey skiff Tallow (wreck) | reuses `hull.vela.pipit` | candidate | — |
| Mission waypoints | procedural (palette colours, no sprite) | candidate | a 3×7 beacon with a blinking lamp and a ring; chevron at the screen edge; a flag glyph on the chart |
| Tikk-of-Two (contact) | reuses `hull.klykk.vow` (Brrk's ship) | candidate | Brrk's uncle; a family resemblance is plausible but a variant would read better |
| Dory Kask's miner (contact) | reuses `hull.union.burro` | candidate | — |
| `station.compact.freeport` | 104×104, pivot (52,52) | candidate | patchwork ring on an old ore carrier, scaffold gap, mooring spars with lamps, salvage crane |
| `asteroid.carbon.small/medium/large` | 22/38/62 | candidate | gunmetal body, steel glints |
| `asteroid.quartz.small/medium/large` | 22/38/62 | candidate | indigo body, a cluster of violet prisms |
| `background.drift.freeport` / `.broken-armada` / `.glass-shoal` | tiles 256–512 plus layers | candidate | antenna field; lavender graveyard with wreck-rib arches (may read as wire frames); red static band (check it never hides rocks) |
| `building.union.smelter`, `building.union.chemical-plant` | building size | candidate | — |
| Contacts Sorrel Vane, Vess Nine, Captain Kade; Mara's Freeport tug; the Dazzle wreck | reuse `hull.nimbri.rookery`, `hull.varkuun.palisade`, `hull.ragline.chimera`, `hull.ragline.sifter`, `hull.ragline.jackal` | candidate | Kade may deserve his own flagship sprite; portraits remain placeholders |
| The Breaker (boss) | reuses `hull.ragline.chimera` | candidate | telegraph ring and regroup shimmer are procedural |
| `portrait.human.{mara,ivo,kade}.*` (4 each), `portrait.human.dory.{neutral,relieved}` | 96×112 | candidate (PixelLab-assisted) | sheet `art/review/portrait-candidates.png`; identity holds across expressions |
| `portrait.klykk.brrk.*` (4), `portrait.klykk.tikk.*` (2), `portrait.nimbri.sorrel.*` (2), `portrait.varkuun.vess.*` (2), `portrait.ship-ai.pip.*` (4) | 96×112 | candidate (PixelLab-assisted) | PIP pleased and thinking are close at 1x |
| `scene.intro.01-reach` … `scene.intro.05-void` (M5-ART-01 paintings) | 480×270 | **replaced 2026-12-07** by the M7-ART-01 picks under the same ids (see the M7-ART-01 sub-batch A section); the old files stay in git history | in-game: `docs/testing/evidence/m5-art/intro-*`; the transit ship is Kestrel-like, not the exact sprite |
| Title wordmark (procedural) | runtime | candidate | palette ramps, hard alpha; "A BELTBORN PROJECT" boot text |
| Living sky: all 9 sector backgrounds rebuilt (giants r88–300, moons, suns with coronas) | tiles + runtime frames | candidate | check rocks over rings (Dock Nine), vents over the corona (Ember Ring), static over the ring (Glass Shoal) |

## Kepler, chapter 4 and combat depth (2026-11-28)

All **candidate**. Local deterministic generators and recipes unless marked PixelLab-assisted (owner-approved batch M5-ART-02). Notes are the authors', not approval.

| Asset | Size | State | Author's notes (not approval) |
|---|---|---|---|
| `station.helix.gate`, `station.helix.checkpoint` | station sizes | candidate | Helix gunmetal wedges; check the checkpoint reads as a customs post, not a gate |
| `background.kepler.*` (Ledger the ring giant, corporate skyline, mirror arrays, green shipping nebula) | tiles + living-sky frames | candidate | evidence `docs/testing/evidence/m4-kepler/` |
| `asteroid.nickel.small/medium/large` | 22/38/62 | candidate | green garnierite veins |
| `building.union.{fusion-reactor,trade-dock,turret,shield-array}` | building size | candidate | turret bursts brightened once; shield array field is procedural |
| The Crownbreaker (boss) and Kade's contact on the commons | reuse `hull.helix.leviathan` | candidate | shield wall hex, ram telegraph and escorts procedural; a bespoke rebuilt-Leviathan variant would read better |
| `portrait.human.rook.{neutral,pleased,cold,wry}`, `portrait.human.varga.{neutral,stern}`, `portrait.human.banda.{neutral,worried}`, `portrait.human.achterberg.{neutral,eager}`, `portrait.klykk.zekk.{neutral,pleased}` | 96×112 | candidate (PixelLab-assisted) | contact sheets `docs/testing/evidence/m5-art-02/`; expressions edited from the cleaned neutral and remapped to its palette |
| `scene.title.keyart` | 480×270 | candidate (PixelLab-assisted) | the Kestrel, the ringed giant and the belt over Dock Nine; dark sky remapped to space-navy so it meets the title without a frame |
| `kit.module.{shield-emitter,armour-plate,adaptive-plate,missile-pod,railgun,plasma-lance,point-defence,radiator,phase-emitter}` | kit sizes | candidate | snap onto the slot's anchor or the next free utility anchor; on the Jackal only two show. Unconfirmed whether they read at phone size |
| Combat effects (shield shimmer, armour sparks, missile trails, point-defence tracers, rail streak, lance beam, overheat vents, phased hull) | procedural | candidate | missiles are a few pixels at phone size (enlarged once); Reduce motion stops flicker and puff movement |
| Missile raider (`enemy.red-wake.missile-raider`) | reuses `hull.ragline.sifter` with two `kit.module.missile-pod` kits | candidate | — |

## Audio, PixelLab batch M5-AUDIO-01 (2026-11-28)

All **candidate** (PixelLab-assisted; one provenance record per file in `audio/provenance/`, batch record `audio/provenance/pixellab-m5-audio-01.md`). **Nobody has listened to any of it**; picks were made by measurement (loudness, low-frequency share, envelopes, seam correlation, spectrograms in `audio/review/`).

| Asset | Files | State | Author's notes (not approval) |
|---|---|---|---|
| `music.anchor-of-home.{calm,tension,combat}` | 3 loops | candidate | warm amber frontier; tension and combat are restyles of the calm song |
| `music.cinderlight.{calm,tension,combat}` | 3 loops | candidate | red heat, invented click percussion |
| `music.driftwood-stars.{calm,tension,combat}` | 3 loops | candidate | lavender graveyard, midnight smugglers |
| `music.keplers-ledger.{calm,tension,combat}` | 3 loops | candidate | corporate and precise |
| `music.beltborn-title.{calm,tension}`, `music.small-kindnesses.calm` | 3 loops | candidate | title and story intro; the story's tension take was paid for but not used |
| Effects: `ui.*`, `ship.*`, `mining.*`, `combat.*` (16), `comms.*`, `explore.*`, `industry.*`, `mission.*`, `faction.*`, `alien.klykk` | 42 one-shots | candidate | gains set to sit at the synthesised mix; three UI cues 2–4 dB lower |
| Combat-depth effects: `combat.{missile-launch,missile-hit,point-defence,railgun,plasma,shield-resist,deflect,overheat,cooldown,subsystem-down,subsystem-up,phase-on,phase-off}` | 13 one-shots | candidate | one take each; `phase-off` is a rising swell that ends hard (a falling sound may suit better); `overheat`, `cooldown` and `subsystem-up` had no decay of their own and are faded |
| Loops: `loop.mining.{ferrite,silicate,ice,copper,nickel}`, `loop.engine`, `loop.vent`, `loop.deep-scan` | 8 loops | candidate | seams measured, not heard |
| Kept synthesised | `title.sting`, `title.start`, `intro.*`, `alien.phrase` | candidate | timed to authored beats or the language prototype |

## Pale and chapter 5 (2026-11-28)

All **candidate**. Procedural recipes unless marked PixelLab-assisted (owner-approved batch M5-ART-03, `art/provenance/pixellab-m5-art-03.md`). Notes are the authors', not approval.

| Asset | Size | State | Author's notes (not approval) |
|---|---|---|---|
| `background.pale.{comet-approach,tail-field,deep-core}` with the `comet` living-sky body | tiles + runtime frames | candidate | evidence `docs/testing/evidence/m4-pale/`; a comet window refreshes about once a second at the pixel budget (phone cost unmeasured) |
| `station.choir.procession-watch` | station size | candidate | Ool buoyancy sacs, Nimbri vanes, beacon mast |
| `asteroid.xenon.*`, `asteroid.volatile.*` | 22/38/62 | candidate | glowing gas pockets; sublimation vents |
| Shed plates in the Hollow | reuse `asteroid.quartz.large` | candidate | not judged at phone size |
| Hazard bands | procedural | candidate | hatched strip, chevrons, dotted safe lanes |
| `building.industry.{assembler,shipyard}` | building size | candidate | — |
| `creature.comet-maw`, `.telegraph`, `.damaged` | 160×160 | candidate (PixelLab-assisted) | ice-plated serpent; open jaw for its telegraph; cracked plates and violet core when damaged; the palette has no saturated cyan, so the throat glow is paler than drawn (a glow tone is the owner's call) |
| `portrait.ool.auntie.{neutral,pleased,concerned}` | 96×112 | candidate (PixelLab-assisted) | lilac gas sac, spectacles, shawl, breathing harness; first base rerolled (it drew a human face) |
| `portrait.nimbri.rill.{neutral,singing,unimpressed}` | 96×112 | candidate (PixelLab-assisted) | russet plumage (distinct from Sorrel), bells and a tuning fork; "unimpressed" instead of "worried" to fit her lines |
| `portrait.eidu.nim.{neutral,eager}`, `portrait.eidu.tave.{neutral,sceptical}` | 96×112 | candidate (PixelLab-assisted) | the first Eidu: ribbon beings coiled round a small host companion; Tave indigo to tell the pair apart |
| `music.pale-procession.{calm,tension,combat}` | 3 loops | candidate (PixelLab-assisted) | E dorian bells, celesta, fretless bass; the combat seam's correlation (0.83) is the lowest of the recorded music, no click visible |
| `hazard.*`, `mining.xenon`, `loop.mining.xenon`, `industry.{assembler,shipyard,hull-complete}`, `creature.maw-*`, `expedition.launch` | 12 effects | candidate (PixelLab-assisted) | synthesised fallbacks for each; nobody has listened |

## Nacre and chapter 6 (2026-11-29)

All **candidate**. Procedural recipes unless marked PixelLab-assisted (owner-approved batch M5-ART-04, `art/provenance/pixellab-m5-art-04.md`). Notes are the authors', not approval.

| Asset | Size | State | Author's notes (not approval) |
|---|---|---|---|
| `background.nacre.{farwatch,nursery,silent-vault}` with the `leviathan` living-sky body | tiles + runtime frames | candidate | evidence `docs/testing/evidence/m4-nacre/`; reef and monolith horizons carry a dark foot; the leviathan costs 40–65 ns a pixel in Node (phone cost unmeasured) |
| `station.farwatch.{lab,buoy}`, `station.meridian.{vault-heart,vault-pylon}` | station size | candidate | the pylons and Heart lightened to read against the Vault sky |
| `asteroid.{reef,husk,relic}.*` | 22/38/62 | candidate | living reef, shed crawler shells, relic stone |
| `station.meridian.{beacon,sentry,vault-console,vault-seal,vault-seal.open}`, `creature.glassmother.limb`, `building.union.advanced-lab` | various | candidate (placeholder) | the mechanics agent's procedural placeholders; the seal is drawn over the Heart (M4-17c looked in the built game: shut, it covers the Heart whole; open, its ring frames the Heart's core; `docs/testing/evidence/m4-ch6/25-*`, `29-*`) |
| `station.farwatch.probe` | 20×22 | candidate | M4-17c: probe FW-7 (6.1's rescue), a float with folded vanes and a red distress lamp, so it does not read as one of the three listening buoys; small at phone zoom |
| `creature.glassmother`, `.telegraph`, `.damaged`, `.pacified` | 192×192 | candidate (PixelLab-assisted) | six separate limbs to suit the hunt route; telegraph and limb glow paler than drawn (no saturated emerald in the palette); the telegraph state has 25 colours (base cap 24, compiler cap 32) |
| `creature.shardling` (40), `creature.spore-ray` (64), `creature.armored-crawler` (64) | — | candidate (PixelLab-assisted) | spore ray picked for wings that stand off the navy; the crawler's near-white shell may be too bright (§07.3) |
| `portrait.human.quill.{neutral,fascinated,alarmed,grave}` | 96×112 | candidate (PixelLab-assisted) | late forties, silver-streaked hair, brass loupes, teal coat (the masterplan does not describe her) |
| `music.nacre-gardens.{calm,tension,combat}` | 3 loops | candidate (PixelLab-assisted) | F# minor, 66 BPM; heavier under 60 Hz than earlier music (calm 28%, tension 36%); a tension reroll for that reason; one calm take refused by the service and unused |
| `creature.glass-{chime,shatter,calm}`, `fauna.{shardling,spore-burst,crawler-shell}`, `scan.organism`, `vault.{console,power-route,sentry,open}`, `lab.process` | 12 effects | candidate (PixelLab-assisted) | synthesised fallbacks; scan, console and power-route sit mostly under 250 Hz; nobody has listened |
| `portrait.thrum.tuesday.{neutral,cooking,sleuthing}` | 96×112 | candidate (PixelLab-assisted, part 2) | one mauve fungal colony with gold filaments and two faces: the cook (toque, spoon) left, the detective (plain brimmed hat, brass lens) right; candidates with a deerstalker were refused |
| `portrait.pelagi.ink-in-a-cup.{neutral,polite,alarmed}` | 96×112 | candidate (PixelLab-assisted, part 2) | cephalopod in a water dome on a pearl-white exosuit with a leaf badge; coral at rest, green when polite, blanched with plum bands when alarmed; the polite eye is half closed and may read sleepy at small size |
| `portrait.quor.prism-under-rain.{neutral,listening,resonant}` | 96×112 | candidate (PixelLab-assisted, part 2) | faceted violet crystal with a prism crown, ochre harness, tuning fork; the face keeps a humanoid layout though the prompt asked for none; the resonant rings may read as a halo (raw candidate 3 is the alternative); the listening rings are faint at panel size |
| `portrait.pilot.{01…12}.neutral` (M6-ART-PILOT) | 96×112 | candidate (PixelLab-assisted) | twelve player pilots for pilot selection, not dialogue speakers; sheets `docs/testing/evidence/m6-art-pilot/`; ages early twenties to late sixties; as they read: men 01, 04, 05, 07, 08, 10, women 02, 03, 06, 09, 11, 12 (04, 08 and 12 were prompted androgynous); 09's flat pink cheek blushes |
| `portrait.pilot.{13…20}.neutral` (M6-ART-PILOT addendum B) | 96×112 | candidate (PixelLab-assisted) | eight more player pilots so the set is 10 men and 10 women (owner): men 13-16, women 17-20; sheets `docs/testing/evidence/m6-art-pilot/pilots-20-chosen.png` and `pilots-b-candidates.png`; 16's hearing aid is only a faint band behind the ear; 17's nose ring reads as a septum ring; 18's chin scar is faint and her bob has no fringe |

## Rock looks (M6-WORLD-01, 2026-11-30)

All **candidate**, procedural (`tools/art/lib/asteroid.ts`, `art/recipes/asteroids.json` `looks`). The rule for what each look means: `docs/design/world-edges-and-rocks.md`. Notes are the author's, not approval.

| Asset | Size | State | Author's notes (not approval) |
|---|---|---|---|
| `asteroid.copper.{small,medium,large}` | 22/38/62 | candidate | copper's own family (it used ferrite's): graphite stone with rust-red veins |
| `asteroid.<family>.<size>-{b,c}` for all twelve families | 22/38/62 | candidate | forms only (slab, fractured, rubble, frost-capped); small rubble fragments are 2–3 px |
| `asteroid.<family>.<size>[-b\|-c]-rich` | 22/38/62 | candidate | a bright lode in the mark colour plus more of the family's mark; reads at phone zoom on boulders and rocks, faint on meteoroids. Sheets at 4x: `docs/testing/evidence/m6-world-01/rocks-*-x4.png` |

## World art, PixelLab batch M6-ART-WORLD (2026-12-01)

All **candidate** (PixelLab-assisted, owner-approved batch, 402 of the 560-generation cap). Batch record `art/provenance/pixellab-m6-art-world.md`; one record per asset in `art/provenance/<id>.md`. Contact sheet of every pick `docs/testing/evidence/m6-art-world/contact-sheet.png`; every raw result `candidates-{backdrops,plates,items,fonts}.png`; in-game screenshots in the same folder. Notes are the author's, not approval. Approve or reject per asset.

| Asset | Size | State | Author's notes (not approval) |
|---|---|---|---|
| `scene.dock.{dock-nine,foundry-exchange,freeport,crossing-customs,helix-gate,crown-watch,procession-watch,farwatch-lab}` | 480×270 | candidate | each station's interior behind its docked screens, under a scrim; first takes, no retakes. Built from content (the brief called Dock Nine a "Klykk logistics dock"; content says it is the Belt Union's, so it is drawn as a Union bay). Crossing Customs' booth has small red screens that could read as text at 4x. Each view shows the sector's own sky body through a window |
| `font.clicktrade` | TTF, 16 px | candidate | Klykk Clicktrade glyphs: angular, notched, none reads as a Latin letter. Used for the raw signal of a garbled translator line (Brrk's warm-up), hail tokens and Codex phrases, always with the readable words beside it |
| `font.vault-glyphs` | TTF, 16 px | candidate | the Silent Vault's relic glyphs (take 2; take 1 was legible Latin letters). Rings, dials, stars; several look alike and they fill the whole cell. Shown on a console in the target info panel with the word beneath. Canon: the vault is Meridian; the brief called these "Quor vault glyphs" (Prism-Under-Rain, a Quor, reads them) |
| `item.<resource>` for all 31 resources | 64×64 | candidate | item details (Market, Cargo, Codex Rocks); every colour is a palette colour (PixelLab was given the palette). Weakest: chitin (reads as a curled shell or larva), relic fragment (no blue seam), adaptive plates (gel seams faint). Retaken once: coolant, carbon composite, adaptive plates, relic core, relic fragment, chitin |
| `plate.{human,klykk,glubbi,varkuun,ool,nimbri,thrum,quor,tessel,morrow,pelagi,eidu}` | 128×128 | candidate | field-guide plates in the Codex's Peoples pages, matched to the named characters' portraits where they exist. Glubbi, Tessel and Morrow had no art: derived from species.json, the codex cards and the design languages. Morrow reads close to a rabbit in a cloak; the Klykk's third arm does not read at this size |
## PixelLab experiments, batch M6-ART-EXP (2026-12-02)
All **candidate** (PixelLab-assisted; `art/provenance/pixellab-m6-art-exp.md`; 20.6 of the 80 generations approved). Evidence `docs/testing/evidence/m6-art-exp/`; recommendations in `docs/production/NEXT.md` (M6-ART-EXP). Notes are the author's, not approval.
| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `creature.shardling.idle-{0…8}` (`art/pixellab/anim/creature.shardling.idle.png`) | 40×40, 9 frames | candidate, **in the game** | pixminimax from our own shardling: legs paddle, body bobs a pixel, eye kept; only the sprite's own 12 palette colours; loops without a seam. `shardling-idle.gif`, `ingame-idle.gif` | pending |
| `creature.shardling.attack-{0…7}` (`…attack.png`) | 40×40, 8 frames | candidate, **in the game** | draws back two pixels, flares to a wide arrowhead (held two frames), settles to rest; reads as a flare more than a lunge; loops while it attacks. `shardling-attack.gif`, `ingame-attack.gif` | pending |
| v3 takes of both (`art/pixellab/raw/creature.shardling.anim/v3-*`) | 40×40 | evidence only | 6-13 off-palette colours per frame, loose sparkle pixels, the eye goes dark: fails the palette gate | — |
| `normal.{station.union.dock-nine, station.klykk.foundry-exchange, asteroid.ferrite.large, asteroid.ice.large, ship.kestrel.base, creature.shardling}` | sprite size | candidate, **behind `?normals=1` only** | lite and pro barely differ; lit by the existing shader, the stations' rings and hubs read as rounded parts, but panels and rock faces pick up single-pixel speckle and the Kestrel's clean rim is lost. `normal-lighting.png`, `normals-off-on-crop.png` | pending |
| `alien.klykk.mandible`, `alien.ool.hum`, `alien.thrum.rustle`, `alien.nimbri.chirp`, `loop.dock`, `ship.airlock`, `trade.chime`, `cargo.clank`, `explore.ping`, `comms.static`, `vault.hum`, `combat.alarm-tone` | 0.8-2.9 s | candidate, cleaned, **not wired** | nobody has listened. Ool hum, Nimbri chirp, Thrum rustle, cargo clank and the dock loop are as asked and have no cue yet; the alarm is one tone (not two beeps), the chime one note (not two), the Klykk clicks thin; ping, static and vault hum are close to the samples their cues already play. Spectrograms `audio/review/<id>.png`, `sfx-spectrograms.png` | pending |

## Falserocks, PixelLab batch M6-FAUNA-MIMIC (2026-12-02)
All **candidate** (PixelLab-assisted except the dormant forms; `art/provenance/pixellab-m6-fauna-mimic.md`; **49 of the 150 generations approved**). Evidence `docs/testing/evidence/m6-fauna-mimic/` (`contact-sheet.png` holds every candidate and every clip frame). Notes are the author's, not approval.
| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `asteroid.ferrite.pebble{,-b,-c}`, `asteroid.ferrite.moonlet` (procedural, `art/recipes/asteroids.json`) | 12-14 px; 128 px | candidate, **in the game** | Our own rock generator, ferrite ramps: the gravel of a mite bed and the false moon's dormant shell. The Lurker's dormant form is the existing `asteroid.ferrite.large-rich`, so a sleeping Lurker is a real rock pixel for pixel. The moonlet is rough-edged and reads as a big boulder more than a moon | pending |
| `creature.lurker` (shown as "Glintback") | 80×80 | candidate, **in the game** | candidate 4 of 9: four crust plates still carrying the ochre seams, six coral tendrils, a round toothed mouth; 11 palette colours | pending |
| `creature.pebble-mite` | 32×32 | candidate, **in the game** | candidate 13 of 64: stone wing cases over a coral body, antennae north; about 20 px of body, so mites riding the hull look large beside a Kestrel (`mites-full.png`) | pending |
| `creature.false-moon` | 128×128 | candidate, **in the game** | candidate 1 of 4: the moonlet's cratered rim, a ridged coral belly, baleen mouth north, paddles round the rim | pending |
| clips `creature.lurker.{unfurl,idle,attack}`, `creature.pebble-mite.{unfurl,idle}`, `creature.false-moon.{unfurl,idle,attack}` | 9 frames each | candidate, **in the game** | pixminimax on our imported sprites. Unfurls interpolate from our dormant rock to the awakened sprite: the Lurker's seams crack, glow red and open; the mite's pebble swells into its shell and splits; the moon turns and its rim lifts. Two unfurls had off-palette in-between pixels (915 and 13), mapped to their end sprites' nearest colours. Idle loops sway; attacks lunge (Lurker tendrils whip north) or swat (moon paddles). Reduce motion shows the still sprite | pending |
| `item.lure-ore` | 64×64 | candidate, **in the game** | the only take: a glossy amber lump grown in layers, iron flecks; 13 colours. Goods icon `icon.res.lure-ore.16` typed by hand in the goods-icon style | pending |
| `fauna.crust-crack`, `fauna.tendril-hiss`, `fauna.moon-roll`, `fauna.mite-skitter` | 1.0-1.95 s | candidate, **wired** as samples of new cues (synthesised fallbacks beside them) | **nobody has listened**; levels set to sit with the other creature samples (about -26 LUFS at the cue gain); the moon roll cut at 1.95 s | pending |

## Gun kits as base and barrel, docked on the hull (M6-HARDPOINTS-04, 2026-12-05)
All **candidate**, hand-authored recipes (no PixelLab). Evidence `docs/testing/evidence/m6-hardpoints-04/`: `kit-parts-8x.png` (every part, hinge and muzzle marked), `review/<hull>.{before,after}.png` (all 31 hulls at 6x, faces marked), `closeups/` (8x; the Kestrel first), `capture/` (in the game). Notes are the author's, not approval.
| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `kit.module.<gun>.barrel` (autocannon, pulse laser, railgun, ion cannon, plasma lance, missile pod, point defence) | 3-5 × 4-10 | candidate, **in the game** | each gun's barrel on its own: autocannon 8 px pale with a dark brake; pulse laser a teal lens and cooling rings; railgun twin rails with violet bands; ion twin violet prongs; plasma lance a hot-cored barrel with collars; missile pod a four-tube pod that turns on its root; point defence a short quick barrel. Muzzle anchor at the tip | pending |
| `kit.module.<gun>.base.starboard`, `.base.fore` (all eight guns, the phase emitter a base only) | 5×5, 5×4 | candidate, **in the game** | squat bases on one footprint (3×3 and 3×2 body px) so any gun fits any seat: a steel1 plate along the hull, the gun's colour in the breech | pending |
| Generated: `.base.port` (mirrored), `.barrel.starboard`/`.barrel.port` (edge-pivoted), `.wide` of turret kits, fore bases, barrels and `kit.mount.turret-ring.wide` (centre column doubled) | as their sources | candidate, **in the game** | from the authored parts by `tools/art/lib/kit-parts.ts`; the port base is relit from the upper left | pending |
| `kit.module.missile-pod` (turret kit) | 7×9 (was 8×9) | candidate, **in the game** | redesigned odd-width (two tube pairs either side of a spine) so it can be centred on a mirror axis | pending |

## Ship builder mock-up parts, Union Works Small (D-SHIPBUILDER-03, 2026-12-05)
All **candidate**, hand-authored recipes in `art/recipes/parts/union/` (no PixelLab), **not in the game build**: `buildArt()` does not read `art/recipes/parts/`, so they are compiled only into `docs/design/shipbuilder/mockup.html` by `node tools/art/shipbuilder-mockup.ts`, which also runs the style gate (palette, hard alpha, navy outline, exact-mirror starboard pieces, every joint flush). Provenance: the `part.union.` record in `art/provenance/m0-local-generation.json`. Evidence `docs/testing/evidence/d-shipbuilder-03/`: `parts-8x.png` (every piece), `combinations-4x.png` (each part on each connector that takes it), `build-{hauler,interceptor,artillery}-8x.png`. Notes are the author's, not approval.
| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `part.union.coupler-s` | 12×4 | candidate, mock-up only | a two-row bolted collar; against dark space its shared outline lines make it read a little like a gap | pending |
| `part.union.midsection-s`, `part.union.cargo-bay-s` | 18×10, 16×10 | candidate, mock-up only | the Kestrel's ochre-and-steel squares; sections are 8 body rows so a full hauler fits the 60 px build box exactly | pending |
| `part.union.cargo-pod-s`, `booster-s`, `gun-wing-s`, `armour-skirt-s`, `radiator-s` (port pieces; starboard generated by `mirrored()`) | 6–7 × 10 | candidate, mock-up only | side parts are 4×8 body px, limited by the section height; the gun wing's outer top corner is the pylon a side gun's base docks on | pending |
| `part.union.turret-ring-s`, `shield-mast-s`, `cutter-fork-s` | 10×10, 8×8, 6×8 | candidate, mock-up only | deck plinth with a dark socket (the gun is drawn on it without the standard ring); teal dome; a third tine between the Kestrel's forks | pending |

## Intro history montage, PixelLab batch M7-ART-02 (2026-12-12)
All **candidate** (PixelLab-assisted; `art/provenance/pixellab-m7-art-02.md`; **275 of the 350 generations approved**). **The `.alt`s are in the game since 2026-12-12** (owner chose the right-hand alternate for all four; M7-INTRO-MONTAGE-2): each `.alt` was copied byte for byte to `art/pixellab/clean/scene.intro.h*.png` under the live ids, with motion layers cut from its own pixels by `src/render/painted-motion.ts` (the intro's cinemagraph parts). The picks stay in `art/pixellab/clean/intro-history/` as alternatives, unused; the live-drawn stand-ins remain the fallback when a painting is missing. h1, h2 and h3 share one hill and camera for the in-place dissolve: the global shift is 0,0 and the median drift is 0 px on the traced hill and ridge against the h1 pick. Evidence `docs/testing/evidence/m7-art-02/` (`review-sheet.png` pick and alt at 2×, `alignment.png`, `notes.md`). Notes are the author's, not approval.
| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `scene.intro.h1-homeworld` (+ `.alt`) | 480×270 | alt: candidate, **in the game**; pick: candidate, not used | dusk over a green world: a stone wizard's tower with one violet window on a hill right of centre, a walled town, a river, fields and forest, one moon with a small dragon across it. The spire tip touches the top edge (a phone clips the point). The alt is the same composition redrawn (0 px drift) | owner: alternates into the game as candidates, 2026-12-12 (picks kept as alternatives, unused) |
| `scene.intro.h2-workshops` (+ `.alt`) | 480×270 | alt: candidate, **in the game**; pick: candidate, not used | the same hill and tower, grown chimneys, pipes, a crane and gantries; the town spread into a city of spires and factory chimneys with violet lamps, rail, bridges, an engine with a sigil circle, an airship, smoke. The alt stays closer to h1, with the town still inside its walls | owner: alternates into the game as candidates, 2026-12-12 (picks kept as alternatives, unused) |
| `scene.intro.h3-contact` (+ `.alt`) | 480×270 | alt: candidate, **in the game**; pick: candidate, not used | the same hill as a launch site: a gantry, a rocket on violet fire from the tower's old place (about 8 px right of its axis), a city of lights, a long dark alien ship beside a segmented stone ring gate (slide 02's look), one moon. The gate is about the moon's size beside it. The alt has a closer rocket and more stars but a small saucer-like ship | owner: alternates into the game as candidates, 2026-12-12 (picks kept as alternatives, unused) |
| `scene.intro.h4-neighbours` (+ `.alt`) | 480×270 | alt: candidate, **in the game**; pick: candidate, not used | a warm shared workshop: a human wizard-engineer with an open sigil book and a humstone and a Klykk engineer (on model, three arms as in canon) at one engine with gauges, screens and sigils, a dusk window. The alt's window shows space with slide 01's ringed planet | owner: alternates into the game as candidates, 2026-12-12 (picks kept as alternatives, unused) |

## Portraits, PixelLab batch M7-ART-01 sub-batch B (2026-12-07)
All **candidate** (PixelLab-assisted; `art/provenance/pixellab-m7-art-01b.md`; 320 of the sub-batch's 380 generations). **In the game since 2026-12-07** (owner, shown the sheet with the lead's recommendation of all the new portraits: "yes lets do it"): moved up into `art/pixellab/clean/`, mapped in `content/portraits.json`, the ten extras set on one to three dialogue lines each; Held-Chord's face is on the Ninth's Keeper tab; the Chantry priest and Mox are mapped but no content uses them yet. Working names only. Still candidate, not approved. Evidence `docs/testing/evidence/m7-art-01/portraits-sheet.png` (3×). Notes are the author's, not approval.
| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `portrait.quor.held-chord.{neutral,listening,approving,displeased}` | 96×112 | candidate, **in the game** | Quor tuner of the Ninth: older, broad crown of blunt prisms, charcoal tuner's apron, steel loupe with a teal light. Face keeps a humanoid layout like Prism-Under-Rain; listening and approving are subtle at panel size | owner: into the game, 2026-12-07 |
| `portrait.human.freeport-broker.{neutral,grinning,sceptical,rueful}` | 96×112 | candidate, **in the game** | human woman in her late fifties, jacket patched from mismatched ship upholstery, cargo tags, stylus, hex-bolt earring, slate. Human chosen because the Freeport's other species are already Vess and Sorrel | owner: into the game, 2026-12-07 |
| `portrait.human.chantry-priest.{neutral,reverent,disapproving,kindly}` | 96×112 | candidate, **in the game** | older human priest: plum robe, silver old-wood mantle with carved violet sigils, violet crystal in brass, cyan temple circuitry to a brass lens (70% magic, 30% tech) | owner: into the game, 2026-12-07 |
| `portrait.morrow.mox.{neutral,hushed,showman,dark}` | 96×112 | candidate, **in the game** | Mox the Morrow auctioneer (masterplan cast; working id): hood, long ears, warranty tags, gavel. Neutral reads cute rather than unsettling, like the species plate; `dark` (only eyeshine) carries the uncanny side | owner: into the game, 2026-12-07 |
| `portrait.eidu.nim.wistful`, `portrait.eidu.tave.relieved`, `portrait.human.achterberg.sheepish`, `portrait.human.banda.pleased`, `portrait.human.dory.wry`, `portrait.human.varga.wry`, `portrait.klykk.tikk.exasperated`, `portrait.klykk.zekk.solemn`, `portrait.nimbri.sorrel.disapproving`, `portrait.varkuun.vess.fond` | 96×112 | candidate, **in the game** | one extra expression each, edited from the existing cleaned neutral and remapped to its palette. Zekk solemn (eyes closed) can read as dozing; Nim wistful and Varga wry are quiet changes | owner: into the game, 2026-12-07 |

## Intro backgrounds for the magic story, PixelLab batch M7-ART-01 sub-batch A (2026-12-07)
All **candidate** (PixelLab-assisted; `art/provenance/pixellab-m7-art-01a.md`; **375 of the 420 generations approved** for sub-batch A). **The picks are in the game since 2026-12-07** (owner, shown the sheet with the lead's pick for all five slides: "yes lets do it"): each pick was copied over `art/pixellab/clean/scene.intro.0N-*.png` (same ids; the old paintings stay in git history), and the intro's overlays were re-measured on them. The `.alt`s stay in `art/pixellab/clean/intro-magic/`, kept as alternatives, not used. Still candidate, not approved. Evidence `docs/testing/evidence/m7-art-01/intro-before-after.png` (current | pick | alt, 2×). Notes are the author's, not approval.
| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `scene.intro.01-reach.magic` (+ `.alt`) | 480×270 | pick: candidate, **in the game**; alt: candidate, not used | the spellbook pushed aside with glowing sigils, a humstone crystal in a brass-and-steel gauge rig, green and amber CRTs, the belt, ring arcs and giant through the window. The pick keeps the bench above the text plate; the alt has calipers on the crystal but sits lower | pick: owner: into the game, 2026-12-07; `.alt`: kept as alternative, not used |
| `scene.intro.02-meridian.magic` (+ `.alt`) | 480×270 | pick: candidate, **in the game**; alt: candidate, not used | the current gate yard; the gate is eight violet humstone segments in a steel scaffold with readout panels and a tick-mark scale ring, two segments dark and cracked, ships streaming out. The alt is more crystal, less instrument | pick: owner: into the game, 2026-12-07; `.alt`: kept as alternative, not used |
| `scene.intro.03-rim.magic` (+ `.alt`) | 480×270 | pick: candidate, **in the game**; alt: candidate, not used | the current wheel station with humstone-veined rocks, violet engine fire, crystals on the ring, a tiny castle sanctum in its bubble at the top, a dark shape drifting in at the left. The pick's drifter may read as a dark ship; the alt's is subtler | pick: owner: into the game, 2026-12-07; `.alt`: kept as alternative, not used |
| `scene.intro.04-transit.magic` (+ `.alt`) | 480×270 | pick: candidate, **in the game**; alt: candidate, not used | the current framing with the game's Kestrel (forks, teal dome, no crystal on the hull), violet fire, a faint hex Arcshell; the pick's geometric wake is small; the alt has the clearer triangle wake but a grid floor the current painting lacks | pick: owner: into the game, 2026-12-07; `.alt`: kept as alternative, not used |
| `scene.intro.05-void.magic` (+ `.alt`) | 480×270 | pick: candidate, **in the game**; alt: candidate, not used | the current cockpit and red void screen, a humstone crystal in a brass gauge by the screen, a dead cracked hexagon Arcshell gauge (half behind the headrest in the pick, whole but low in the alt, partly under the text plate) | pick: owner: into the game, 2026-12-07; `.alt`: kept as alternative, not used |

## Magitech R5 World, first pass and stronger pass (2026-12-07, 2026-12-08)

All **candidate**. The owner found the first pass too quiet (many touches 1–2 px that vanish at game size) and said "Let's do it" to a stronger pass (2026-12-08): one clear humstone feature per station, about twice the touch on each building (the assembler seam the ceiling), a lens that reads at 1x on the drones, rocks unchanged. The rows below are the stronger pass. Pipeline only: the `magitech` layer in each recipe (`tools/art/lib/magitech.ts`, now also for stations, buildings and drones, with four new pieces: a humstone cell in clamps with a tick gauge, a round gauge, a small sigil panel and a glowing seam ring) and the asteroid generator's `seams` (`tools/art/lib/asteroid.ts`). Recolour only: the alpha and outline of every sprite are unchanged (tested). No PixelLab. Before (the original, pre-R5 art) / after (the stronger pass) sheets at 1x and 4x (buildings and drones larger): `docs/testing/evidence/m7-world-r5/`; in-game at 844×390 and 1280×720: `docs/testing/evidence/m7-world-r5/game/`. Notes are the author's, not approval.

| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `asteroid.quartz.*` (humstone, all 18 sizes, forms and rich) | 22/38/62 | candidate | flecks now the magic-violet ramp (was Quor violet) plus one or two thin violet seams; the only violet on any rock. Reads as humstone at 1x and further from reef than before; near xenon's blue in hue, told apart by the prisms (sheet `m7-world-r5-ores.png`) | owner: pending |
| `station.union.dock-nine` | 96×96 | candidate | unchanged from the first pass (it already read): the hub sphere is violet humstone in its clamp ring, one gauge below; prism glint (ours) | owner: pending |
| `station.klykk.foundry-exchange` | 96×96 | candidate | unchanged from the first pass: the violet core under the dome is its clear feature; three small joint stones, no clasp, no glint (theirs). The joint stones are faint at 1x | owner: pending |
| `station.compact.freeport` | 104×104 | candidate | a bank of three clamped humstone cells across the spine under the core (reads at 1x as violet bars), a big gauge on the spine above; no glint | owner: pending |
| `station.helix.gate`, `station.helix.checkpoint` | 112×112, 64×64 | candidate | gate: a two-pixel glowing seam ring round the core, four gunmetal clamps, lit upper-left and dark lower-right, plus the thin spine seams; checkpoint: its bright customs panel is a humstone bar in gunmetal clamps. Both read at 1x | owner: pending |
| `station.union.jump-gate` | 48×48 | candidate | a one-pixel glowing seam all the way round the ring in four steel clamps (on the ring's groove); prism glint. Reads at 1x as a violet ring. One pixel, not two: a two-pixel ring would be over a quarter of the gate, past the test's fifth | owner: pending |
| `station.choir.procession-watch` | 104×104 | candidate | a big diamond core stone (8 px) in the eye, and a mirrored pair of flight sigils on the piers, now a square stood on its point (an open diamond outline, no longer a window); no glint. The sigils are small at 1x | owner: pending |
| `station.farwatch.lab`, `.buoy`, `.probe` | 112×112, 24×40, 20×22 | candidate | lab and buoy unchanged (the violet specimen tank and the 4x4 lens already read); the probe's lens grew to the whole disc inside its green ring | owner: pending |
| `building.union.*` (all 14 colony buildings) | 6×8 to 22×16 | candidate | one touch each, about twice the first pass: a tall clamped cell (advanced lab, drone bay, shipyard core, smelter stack), a clamped bar (chemical plant, fusion reactor crown), a crystal block (refinery flux bed, solar mast, trade-dock pod, turret barrel root), a crate stack (depot), a shard in prongs (claim beacon); the assembler seam and the shield-array pylons kept as they were. 6 to 12 violet pixels each, the assembler's 11 the ceiling. Visible at the home rock's game zoom as violet points; still small | owner: pending |
| `drone.union.hauler`, `drone.union.miner` | 12×9, 11×10 | candidate | a 2×2 lens (hauler) and a five-pixel diamond lens (miner); both read at 1x | owner: pending |

Not changed on purpose: the Meridian stations (their own ancient seam), the Ninth (owner-approved concept), the claim rocks, ship hulls (R2). The PixelLab normal maps (`normal.station.union.dock-nine`, `normal.station.klykk.foundry-exchange`) still match the sprites' alpha but were made from the pre-R5 colours; they are used only with `?normals=1`.

## M7 combat polish: the Kestrel's signature stone removed (2026-12-08)

The owner: "the crystal between the prongs of the kestrel is too big, its jammed in between. just remove it for now". Recipe change only (`art/recipes/hulls/kestrel.json`: the `magitech.signature` is gone; the humstone canopy, the clasped ward stone and the fork-tip gems are kept). No other hull changed. Before and after at 3x: `docs/testing/evidence/m7-combat-polish/compare-kestrel-calm.png`.

| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `hull.union.kestrel` R2b signature (floating shard stone in a cradle between the tool forks, 4×6) | 4×6 | removed | the gap between the prongs is empty again; the ship has no signature piece until a smaller one is made | owner: removed for now, 2026-12-08 |

## Ship life part layers (M7-SHIP-LIFE, 2026-12-09)

Moving parts cut from the compiled hull sprites (no new pixels except the Taproot hull itself), driven by the ship's motion in flight. Evidence: `docs/testing/evidence/m7-ship-life/` (strips at 1x and 4x, tour GIFs, in-game stills).

| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `life.ship.kestrel.*` (13 parts, also on the standard and bore loadouts) | 40×48, moves up to 3 px | candidate | pods, caps and nozzles push 2 px forward under thrust and back on the brake; pods swing in turns and breathe out of step; the nozzle flare reads as two splayed lobes at 4x | owner: pending |
| `life.hull.vela.needle.*` (10 parts) | 32×45, moves up to 2 px | candidate | stiff and quick: nacelles with fins and nozzles 1 px, nose spike 1 px; subtle at 1x by design | owner: pending |
| `life.hull.pelagi.manta.*` (8 parts) | 60×68, moves up to 3 px | candidate | wings sweep 2 px forward under thrust, back on the brake; the tail bends 2 px into turns; reads best of the four | owner: pending |
| `hull.chantry.taproot` and `life.hull.chantry.taproot.*` (9 parts) | 45×79, moves up to 2 px | candidate | the Chantry concept as a concept hull recipe (not flown); prongs lean into turns, crystals and engine settle; drawn on fours; no root trail yet | owner: pending |
| Main gun mounts, 31 hulls (`content/main-mounts.json`, `main-N` anchors in 26 hull recipes; M7-MAIN-GUNS, 2026-12-10) | turret ring, 12 px (11 on an odd spine) | candidate | placed by `tools/art/main-mounts.ts` (spine, middle section, clear of glass, signature pieces and other guns; `--check` in `validate:content`); one per S and M hull, two per H and C; 10 promoted owner turret marks (Kestrel, Lantern, Sifter, Osprey, Jackal extra-2; Leviathan extra-2, Specter extra-1, Chimera extra-1, Reliquary weapon-1, Nomad weapon-4); judgement calls: Jackal (off-centre at 7,-5, the hull is asymmetric), Reliquary (nose mark promoted, second ring "anywhere" with a 22 px overhang), Titan main-1 "anywhere", Pipit and Meridian One aft ring overhang the edge, several rings cover the ward stone; sheet [`main-mounts-sheet.png`](../testing/evidence/m7-main-guns/main-mounts-sheet.png) | owner: pending |
| Recipe edits for the main rings (M7-MAIN-GUNS) | n/a | candidate | Mole: the floating stone signature piece removed (no ring fitted clear of it); Needle signature seam shortened to `at [15,37]`, length 5 (was [15,27], 14); Pipit seam `at [13,26]`, length 6 (was [13,21], 10); Dominion hex seam length 40 (was 89): so no ring sits on a flat inlay (`magitech-r2b` rule). Hashes updated with `art:compile -- --update-hashes` | owner: pending |

## Ship life, the second eight (M7-SHIP-LIFE-02, 2026-12-10)

Moving parts cut from the compiled sprites of eight more flown hulls (no new pixels), on the same motion set as the first four. Guns now ride the part their anchor sits on (every main mount sits on the still core). Evidence: `docs/testing/evidence/m7-ship-life-02/` (strips at 1x and 4x, tour GIFs, a contact sheet of all 12 living hulls at 1x, an in-game still).

| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `life.hull.union.burro.*` (11 parts) | 40×44, moves up to 2 px | candidate | slow loaded hauler: the three cargo tiers settle one after another, forward under thrust and back on the brake; prongs dip 1 px when docking | owner: pending |
| `life.hull.ragline.gnat.*` (4 parts) | 26×26, moves up to 2 px | candidate | twitchy scrap skiff: the long boom snaps 2 px and wobbles, the bolted plate rattles; small, so few parts | owner: pending |
| `life.hull.vela.pipit.*` (8 parts) | 28×36, moves up to 2 px | candidate | light courier: the nacelles tuck in on turns and spread on docking, the nozzles flare on boost | owner: pending |
| `life.hull.ragline.jackal.*` (9 parts) | 50×54, moves up to 3 px | candidate | lopsided salvager: the claw swings 3 px and its jaws open on the brake, the mast leans, the side pod and port bob out of step | owner: pending |
| `life.hull.vela.lantern.*` (7 parts) | 40×56, moves up to 2 px | candidate | calm survey ship: the dish cups forward and billows back, the tail fins sweep like slow fins, the feed arm nods | owner: pending |
| `life.hull.union.mule.*` (15 parts) | 56×72, moves up to 2 px | candidate | heavy freighter: five container racks a side settle in a wave front to back; the cutter drops 2 px when docking | owner: pending |
| `life.hull.helix.wasp.*` (12 parts) | 44×55, moves up to 2 px | candidate | stiff, quick fighter: mandibles, blades and outer vanes move 1–2 px with little overshoot; dark gunmetal makes the moves subtle at 1x | owner: pending |
| `life.hull.tessel.osprey.*` (15 parts) | 56×59, moves up to 2 px | candidate | modular escort: the modules ripple outward and open hairline seams (no stretch fill, on purpose), the wing tips swing 2 px into turns | owner: pending |
| Ship life gap fill fix (`src/render/ship-life.ts`, all living hulls) | n/a | candidate | a part that moves now fills its whole gap (up to 4 px) instead of leaving the last pixel open; the Kestrel nozzle flare is now one solid bell 2 px wider instead of two splayed lobes | owner: pending |

## Ship life v2: modes, reflexes and puffs (M7-SHIP-LIFE-V2, 2026-12-10)

The same part layers (no new pixels), moved for more reasons: modes (warp, dock, mining, scan, combat, cruise, park), thrust vectoring, heat, cargo, the Arcshell, missile, cast, dodge, rock and near-miss reflexes. Thruster puffs are drawn at runtime as 1 to 4 single pixels of the engine's own ramp at vents on the parts. Vocabulary: `docs/design/ship-life/motion-vocabulary.md`. Evidence: `docs/testing/evidence/m7-ship-life-v2/` (labelled strips of every move at 1x and 4x, tour GIFs, in-game Kestrel bursts; `batch-02/` for the eight).

| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `life.ship.kestrel.*` / `life.hull.union.kestrel.*` v2 manifest | moves up to 3 px | candidate | mining: the forks lift 2 px and clamp, chattering a pixel; combat: the pods spread and the shoulder plates lift, settling a pixel past and back; cargo: the pods sag; heat: the caps lift; 6 vents (pod sides, cap tops); the nozzle opens only its 2 mouth rows (`flareRows`), on top of the gap fill fix | owner: pending |
| `life.hull.vela.needle.*` v2 manifest | moves up to 2 px | candidate | cruise: the nacelles tuck in and back; scan: the spike telescopes 2 px; crisp side puffs on STRAFE; the smallest moves of the four, quick shifts (260 ms) | owner: pending |
| `life.hull.pelagi.manta.*` v2 manifest | moves up to 3 px | candidate | warp: the wings furl back 2 px and the tail tucks; combat: the wings spread; scan: the tail curls and sways slowly, the barbels reach; slowest settle; reads best of the four | owner: pending |
| `life.hull.chantry.taproot.*` v2 manifest | moves up to 2 px | candidate | cast: the prongs open wide; Arcshell refill: the crystals rise; mining: the laser slides forward and chatters; no settle bounce (heavy); modes are 1 px prong leans, subtle at 1x | owner: pending |
| The eight M7-SHIP-LIFE-02 manifests, first modes | moves up to 3 px | candidate | one to three mode or channel moves each from the README section 4b ideas (vocabulary section 5b); no vents yet, so no puffs | owner: pending |
| Thruster puffs (runtime, `src/render/ship-fx-layer.ts`) | 1–4 px, 100–200 ms | candidate | drawn in the engine (or magic fire) ramp's three tones; very small at 1x by design | owner: pending |

## Ship life v2 finished on the second eight, four medium hulls (M7-SHIP-LIFE-03, 2026-12-10)

The same kind of part layers (no new pixels): vents on all twelve, one signature move each with its reason (`docs/design/ship-life/README.md` §4c), and the Mole, Sifter, Shade and Tern cut into parts for the first time. Evidence: `docs/testing/evidence/m7-ship-life-03/` (labelled strips at 1x and 4x, a tour GIF per hull, a 1x contact sheet, in-game bursts of a target lock, a boarding link and a cruise).

| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| The eight M7-SHIP-LIFE-02 manifests, v2 finished | moves up to 3 px | candidate | side jets and a retro port on parts of each; signatures: Burro forklift at the dock, Gnat plate hackle on a lock, Pipit centre mouth breathing for warp, Jackal claw clamp while boarding, Lantern dish into the turn (was out), Mule dock wave, Wasp flats in two heat detents (blades 1 px bigger), Osprey scan ripple | owner: pending |
| `life.hull.union.mole.*` (7 parts) | moves up to 2 px | candidate | heavy digger: the twin cutters bite 2 px in turn mining, the ore cages sag, the thruster pods brace out to mine | owner: pending |
| `life.hull.ragline.sifter.*` (6 parts) | moves up to 2 px | candidate | crane barge: the torch chatters mining while the crane clamp reaches out and hauls back every 1.6 s; the big port engine judders with heat | owner: pending |
| `life.hull.ragline.shade.*` (6 parts) | moves up to 2 px | candidate | stolen Vela dart: only the original nacelle folds in at cruise, the welded pylon stays rigid, the oversized engine shoves last | owner: pending |
| `life.hull.helix.tern.*` (9 parts) | moves up to 1 px | candidate | gun platform on threes: the gun heads converge a pixel on a target lock, the flanks step out of turns and for a fight; 1 px moves, subtle at 1x | owner: pending |

## Ship life, the six capital hulls (M7-SHIP-LIFE-05, 2026-12-10)

The same kind of part layers (no new pixels): the six capitals cut into parts, with modes, vents and one signature move each with its reason (`docs/design/ship-life/README.md` §4e, written to carry over to the bigger redraw the owner wants later). Evidence: `docs/testing/evidence/m7-ship-life-05/` (labelled strips at 1x and 4x, a tour GIF per hull, a 1x contact sheet, an in-game burst of the Crownbreaker).

| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `life.hull.helix.leviathan.*` (10 parts) | moves up to 2 px | candidate | the Crownbreaker: for a fight the ram runs 2 px out and the armour flats fold back behind it, inner then outer; 1 to 2 px moves on a 150 px hull, subtle at 1x | owner: pending |
| `life.hull.union.forge-ark.*` (13 parts) | moves up to 2 px | candidate | mining: the drill mast drives 2 px out and the tool arms rake into the forge mouth in turn on a 1.6 s stroke | owner: pending |
| `life.hull.tessel.mothership.*` (10 parts) | moves up to 1 px | candidate | combat: the launch doors slide back bay by bay, fore to aft, on a 1.8 s cycle; one 1 px edge notch on the aft door | owner: pending |
| `life.hull.union.worldbreaker.*` (15 parts) | moves up to 1 px | candidate | owner direction: capture, carry, hand over; mandibles open and clamp, the meteoroid settles with the ship's speed changes and is handed over at the dock; the seams round the rock are the move | owner: pending |
| `life.hull.helix.dominion.*` (6 parts) | moves up to 2 px | candidate | combat: the twin battle hulls run out 2 px on telescoping braces, port first | owner: pending |
| `life.hull.meridian.meridian-one.*` (16 parts) | moves up to 2 px | candidate | the Arcshell refilling: the ring of ten slabs turns clockwise slab by slab while the inner arcs turn back | owner: pending |

## Ship scale pilot: Mole, Specter and Leviathan redrawn bigger (M7-SHIP-SCALE-PILOT, 2026-12-10)

Owner, 2026-12-10: the resize starts with a pilot of three. Each hull redrawn at its new length with more structure at the same pixel size (never stretched), gun spots, mounts, arcs, turning, collision and ship life redone. Evidence: `docs/testing/evidence/m7-ship-scale-pilot/` (old and new side by side at 1x and 4x, all 31 hulls at true scale, ship-life strips and tours, in-game stills).

| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `hull.union.mole` | 60x64 (drawn 62, was 51) | candidate | same gantry, cages, cutters and pods; new red three-tooth cutter crowns, hazard band, doubled struts, crates, hopper, wider bells; the main gun's ring sits over most of the ward stone when a main gun is fitted | owner: pending |
| `hull.helix.specter` | 76x108 (drawn 104, was 72) | candidate | same three stepped layers and long nose; brass-recessed steps, a stern fold, boxed gun flats, notched nacelles; plates now slide 2 px for running silent | owner: pending |
| `hull.helix.leviathan` | 136x212 (drawn 210, was 145) | candidate | same ram, spine, three flats, stern, fins and six nozzles; grooved ram, studded decks, a straight side-battery face, eight turret domes, hex-stone hatch, grilled stern; signature ram 3 out, flats 2 and 3 back | owner: pending |
| `life.hull.union.mole.*`, `life.hull.helix.specter.*`, `life.hull.helix.leviathan.*` | re-cut | candidate | same parts and moves on the new pixels; rest pose equals the sprite, 0 cracks, no holes | owner: pending |

## Ship scale, the medium batch: nine hulls redrawn bigger (M7-SHIP-SCALE-MEDIUM, 2026-12-10)

Owner, 2026-12-10: "Yes keep going." The pilot's method (redraw at the same pixel size, never stretched; gun spots, mounts, arcs, turning, collision and ship life redone). Evidence: `docs/testing/evidence/m7-ship-scale-medium/` (old and new at 1x and 4x, every hull at true scale, ship-life strips and tours, in-game stills).

| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `hull.vela.lantern` | 48x68 (drawn 65, was 53) | candidate | same dish, feed horn, fins and sampling arm; wider dish, big window, panelled spine, flared wing root (keeps its gun kinds) | owner: pending |
| `hull.ragline.jackal` | 62x68 (drawn 65, was 53) | candidate | same claw boom, patched hull, stolen Vela pod and little port engine; hooked jaws, hydraulic line, hazard strip, grilled pod, bigger bell | owner: pending |
| `hull.helix.wasp` | 54x68 (drawn 67, was 55) | candidate | same spike, prongs and stepped blades; stepped collar, gold-framed windows, longer spine; prongs a pixel further out | owner: pending |
| `hull.ragline.shade` | 52x72 (drawn 70, was 57) | candidate | same needle nose, chevron spine, nacelle, pylon and rust engine box; more chevrons, boxed pylon, two bells | owner: pending |
| `hull.helix.tern` | 54x72 (drawn 71, was 58) | candidate | same twin towers, dome bridge, flanks and thrusters; windows and twin barrels on the towers, ribbed flanks, brass stern deck | owner: pending |
| `hull.ragline.sifter` | 58x74 (drawn 72, was 59) | candidate | same torch, crane clamp, ore window and odd engines; lattice boom, boxed clamp, bigger window and port bell | owner: pending |
| `hull.tessel.osprey` | 68x74 (drawn 72, was 59) | candidate | same separate modules on the Tessel grid; bigger stone prow, lit core, slotted columns, twin-nozzle bays | owner: pending |
| `hull.pelagi.manta` | 74x84 (drawn 74, was 60) | candidate | same swept frilled wing, mantle, mouth, barbels, siphons and tail; more veins, spots and chromatophores, riveted mantle edge | owner: pending |
| `hull.union.mule` | 72x88 (drawn 84, was 68) | candidate | same bridge, cutter, aerial, spine, racks, crossbar and stern; bigger crates, grilled stern, larger window | owner: pending |
| `life.hull.*.{lantern,jackal,wasp,shade,tern,sifter,osprey,manta,mule}.*` | re-cut | candidate | same parts and moves; rest pose equals the sprite; Lantern, Mule, Sifter, Shade 0 cracks; Jackal, Manta, Osprey keep HEAD's kinds of joint crack | owner: pending |
## Ship scale, the capitals: five redrawn bigger, the Leviathan detailed, the Worldbreaker's jaws (M7-SHIP-SCALE-CAPITAL, 2026-12-10)

Owner, 2026-12-10: "Yes keep going. The largest ships also need a bit more detailing so they're not too blocky and plain." Each capital redrawn at its new drawn length (outline included, nose up), never stretched, with a detailing pass: structure that has a job (plate seams, hatches, grilles, lit bays and ports, pipes, radiators, turret domes, worn edges). Same mount ids, counts and kinds. Evidence: `docs/testing/evidence/m7-ship-scale-capital/` (old and new side by side at 1x and 4x, all 31 hulls at true scale, the Worldbreaker's jaws, ship-life strips and tours, in-game stills).

| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `hull.tessel.mothership` | 165x232 (drawn 161x227, was 153) | candidate | same bridge head, lit spine and two chevron bay columns; bays now lit deck by deck, vent grilles and hatches on the decks, side lights down the columns, a stepped stern with six bells | owner: pending |
| `hull.meridian.meridian-one` | 186x252 (drawn 180x246, was 162) | candidate | same sceptre spire through a broken ring of ten slabs, inner arcs and the glass heart with four stones; plate seams on the slabs, six pylons, a segmented stern stack; the two owner-placed nose guns on the same flat faces of the spire | owner: pending |
| `hull.union.forge-ark` | 172x256 (drawn 170x252, was 165) | candidate | same cutter head with its V arms and mast, the factory with a hull on the slip, twin turbine towers; louvered radiators, grille bars, a glass slip window, four turbines a tower, a conveyor deck and five bell pods; the plain aft yoke is gone | owner: pending |
| `hull.union.worldbreaker` | 176x276 (drawn 174x269, was 173) | candidate | same crescent claws over the factory body and orange blocks; the rock is out of the picture (its own sprite now), the claws carry lock pins, ribbed radiators on the flanks, riveted twin blocks, a lit spine and eight bells | owner: pending |
| `hull.helix.dominion` | 192x288 (drawn 186x280, was 178) | candidate | same arrowhead over twin battle hulls; the arrowhead ribbed with a lit spine and the bow stone, window bands down the keel, turret domes and hatches on the battle hulls, gold running lights, one joined stern nozzle block | owner: pending |
| `hull.helix.leviathan` | 136x212 (drawn 128x210, unchanged) | candidate | detailing pass by recolour only (alpha unchanged): lit port rows, hatches, vent and radiator grilles, a spine conduit, a pipe run, a docking clamp, a hazard band, plate laps and worn paint | owner: pending |
| the held rock (`asteroid.<family>.{small,medium,large}`, existing sprites) | true size | candidate | drawn under the Worldbreaker on its grip line: the jaws open to its width, close a pixel into it, the pins lock; it settles forward on braking, lags in turns and is pushed out at a dock | owner: pending |
| `life.hull.tessel.mothership.*`, `life.hull.meridian.meridian-one.*`, `life.hull.union.forge-ark.*`, `life.hull.union.worldbreaker.*` (14 parts: the rock and hinges gone, two lock pins), `life.hull.helix.dominion.*` | re-cut | candidate | same moves and signature moves on the new pixels; rest pose equals the sprite and 0 cracks on all, except the Worldbreaker's grip line opening when its jaws part (mining pulse, dock), which is the move | owner: pending |
## Ship scale, the heavy hulls: nine redrawn bigger, more detail on all ten (M7-SHIP-SCALE-HEAVY, 2026-12-10)

Owner, 2026-12-10: "Yes keep going. The largest ships also need a bit more detailing so they're not too blocky and plain." The nine remaining heavies are redrawn at their new lengths with the pilot's method (never stretched). All ten, the Specter included, get a detailing pass: seams, plate layers, hatches, vents, lit ports, pipes and armour edges in place of flat areas and checker fills, with no noise or dither. Gun spots, mounts, arcs, turning, collision and ship life are redone. Evidence: `docs/testing/evidence/m7-ship-scale-heavy/` (old and new at 1x and 4x, all 31 hulls at true scale, ship-life strips and tours, in-game stills).

| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `hull.union.dredger` | 88x120 (drawn 115, was 81) | candidate | same rig, three cutters, outrigger hoppers, hold and six thrusters; toothed crowns, louvred walkway, hazard bands, riveted hopper ribs with lumped ore, strapped crates | owner: pending |
| `hull.helix.bastion` | 88x124 (drawn 118, was 84) | candidate | same shield arc, bridge pod, three stepped tiers, spine and four bells; lit port rows on the step faces, lap seams, louvred radiators, conduits, docking points | owner: pending |
| `hull.meridian.reliquary` | 100x124 (drawn 121, was 86) | candidate | same interlocked rings, violet core, monoliths, slabs and shard; ring joints and a lit groove, glyph bands, light seams in the fractures, a cracked shard | owner: pending |
| `hull.glubbi.hearth` | 100x128 (drawn 123, was 88) | candidate | same scoops, crew bubble, furnace drum, coolant vessels, fins and nozzles; crew behind the glass, a furnace window, gauges, louvres in place of the checker grille, portholes | owner: pending |
| `hull.ragline.chimera` | 96x128 (drawn 126, was 90) | candidate | same mismatched harpoon booms, welded ram, reel, hauled rock and trophy hide; weld seams, patch plates, a Red Wake chevron, pipe runs, wound cable; the hide is a little wider (keeps the main gun on its owner mark) | owner: pending |
| `hull.union.hammerhead` | 104x132 (drawn 130, was 94) | candidate | same head with four cutters and intakes, caged spine, wings, rear bar with the owner's rack walls; fuel canisters in place of the checker cells, louvred intakes and wings, hazard bands | owner: pending |
| `hull.vela.nomad` | 80x136 (drawn 133, was 96) | candidate | same white spine and teal stripe, masts, cutters, habitat ring, eight pods; lit chine, mast dishes, lit ring windows with nav lights, pod latches and labels; prism seam now aft of the main gun | owner: pending |
| `hull.klykk.atlas` | 108x136 (drawn 134, was 97) | candidate | same fore stack on clamp and neck, hex core, two arms with side stacks, three engines; corrugated containers (2:1 ribs, no dither), lock bars, brass collars, amber lamps, hydraulic rams | owner: pending |
| `hull.union.titan` | 112x148 (drawn 146, was 107) | candidate | same drum with five heads, yokes, conveyor, six hoppers, eight thrusters; helical drum ridge, lattice yokes, rollers with lumped ore, lit hopper rims (no checker), vent bays; ward shard higher on the drum | owner: pending |
| `hull.helix.specter` | 76x108 (drawn 104, unchanged) | candidate | the pilot's redraw plus nose seams, a sensor blister and hatches, layering and a grille on the sliding plate, a stern lap plate and docking point, four nozzle cells | owner: pending |
| `life.hull.*` for the nine | re-cut | candidate | same parts, moves and signatures on the new pixels; rest pose equals the sprite, 0 cracks, no holes (the Specter's manifest unchanged) | owner: pending |

## The Worldbreaker, old design back at 269 px, with a stasis field (M7-WORLDBREAKER-LOOK, 2026-12-10)

Owner, 2026-12-10: "The World Breaker actually had better grips with the other one, like the large mandibles that were really just like status fields holders. [...] The new change looks too, I don't know, edgy maybe." Evidence: `docs/testing/evidence/m7-worldbreaker-look/` (old, first resize and now at 1x and 4x; the jaws strip at 1x and 3x; the field; ship-life strips and tour).

| Asset | Size | State | What changed | Review |
| --- | --- | --- | --- | --- |
| `hull.union.worldbreaker` | 176x276 (drawn 176x269) | candidate | the 89c8b7c design scaled up: open slim segmented arms with emitter nodes on their inner faces, shoulders on rails, the crusher, the bridge with violet glass, the ore spine, four binned hold pods with radiators, the stern bar and bells; no rock in the picture | owner: pending |
| the stasis field (`src/render/stasis-field.ts`, drawn in code) | round the held rock | candidate | beams from the six emitters to a shell round the rock, four magitech violets and a pale cyan glint, whole pixels, a travelling shimmer; one still frame under Reduce motion | owner: pending |
| `life.hull.union.worldbreaker.*` (14 parts) | re-cut | candidate | same parts and moves on the new pixels; rest pose equals the sprite, 0 cracks, no holes, nothing comes away | owner: pending |

## Dock Nine as a port (M7-STATION-PILOT, 2026-12-10)

Owner, 2026-12-10: "We do need to make stations much larger and nuanced and detailed". Drawn by the tracked generator `tools/art/dock-nine-port.ts` from the berth geometry in `src/render/station-life.ts`. Evidence: `docs/testing/evidence/m7-station-pilot/` (old against new at 1x and 2x; a Kestrel, a Titan and a Dominion at their berths; the port in the running game).

| Asset | Size | State | What it is | Review |
| --- | --- | --- | --- | --- |
| `station.union.dock-nine-port` | 526x484, scale 1 | candidate | Union industrial port: habitat ring and hub with humstone cells, hangar block with two bays, the Long Arm (heavy bay) with cab and clamp mounts, the Breakwater Pier (capital clamps), tank farm, container yard, mast with dishes, radar pedestal, solar wings, radiator | owner: pending |
| `station.union.dock-nine-port.roof` | 213x88 | candidate | the hangar roof, drawn over ships in the bays | owner: pending |
| `station.union.dock-nine-port.door` | 86x7 | candidate | a roller door, rolls up under the roof | owner: pending |
| `station.union.dock-nine-port.clamp` | 12x10 | candidate | a clamp head on a ram drawn in code (steel ramp) | owner: pending |
| `station.union.dock-nine-port.crane`, `.trolley`, `.box` | 10x82, 14x10, 8x12 | candidate | the yard crane, its trolley and a container | owner: pending |
| `station.union.dock-nine-port.radar` | 23x9 | candidate | the turning radar | owner: pending |
| chase lights and beacons (drawn in code) | 2x2 and 3x3 px | candidate | palette amber and red lamps | owner: pending |

`station.union.dock-nine` (96 px) is unchanged; Crown Watch has its own port since M7-STATION-01, and the old sprite is still drawn in the intro scenes.

## Crown Watch and Crossing Customs as ports (M7-STATION-01, 2026-12-10)

Station batch 1 from `docs/design/stations/station-looks-2026-12.md` (§4.7 and §4.5). Drawn by the tracked generators `tools/art/crown-watch-port.ts` and `tools/art/crossing-customs-port.ts` through the shared painter `tools/art/lib/port-paint.ts`, from the geometry in `src/render/ports/`. Evidence: `docs/testing/evidence/m7-station-01/` (old against new at 1x and 2x; an S, an H and a C hull at their berths; both ports in the running game on phone and PC; docking GIFs).

| Asset | Size | State | What it is | Review |
| --- | --- | --- | --- | --- |
| `station.union.crown-watch-port` | 427x398, scale 1 | candidate | Union claims office in Ore Crown: blockhouse office painted UNION CLAIMS and CROWN WATCH with Banda's window, bolted to a stake rock of Crown nickel (quarried benches, survey stakes, drill holes); lattice mast taller than the office with the filing beacon and its K-114 plate, humstone cells and a gauge; empty cage shelves east with a hoist rail and the shelf berth's cradle; fuel tank farm west under the far clamp's gantry; two-bay hangar south with a steel roof and ochre bay numbers | owner: pending |
| `station.union.crown-watch-port.roof` | 189x104 | candidate | the hangar roof, drawn over ships in the bays | owner: pending |
| `station.union.crown-watch-port.hoist` | 8x72 | candidate | the shelf hoist's bridge (works once mission 4.2 is done) | owner: pending |
| `station.union.crown-watch-port.stock` | 129x61 | candidate | the shelves stocked (crates, lamps lit), shown once mission 4.2 is done | owner: pending |
| `station.union.crown-watch-port.window` | 48x6 | candidate | Banda's window lit, while you dock and stay | owner: pending |
| `station.helix.crossing-customs-port` | 389x288, scale 1 | candidate | Helix checkpoint in Narrow Crossing: a long east-west inspection lane between two chamfered gunmetal walls (armoured spines, point-defence domes, scanner slit recesses, red-and-white mouth bands, LANE and HOLD FOR SCAN, a length scale), the stepped customs block with Varga's amber window, a humstone bar in clamps, sensor fins and CUSTOMS; violet ward emitters at the east mouth; two holding-mark buoys west; the inspection boom's rail outside the south wall | owner: pending |
| `station.helix.crossing-customs-port.clamp` | 12x10 | candidate | a Helix clamp head (brass teeth, white slit) on a ram drawn in code | owner: pending |
| `station.helix.crossing-customs-port.carriage` | 28x18 | candidate | the inspection boom's scanner carriage | owner: pending |
| slits, scan bar and readout, ward curtain, fuel hoses (drawn in code) | 1-3 px | candidate | palette whites (vela-alloy), violets (magic-violet) and ochre | owner: pending |

Crown Watch reuses Dock Nine's roller door, clamp head, trolley and crate (same Union hardware). `station.union.dock-nine` (still in the intro scenes) and `station.helix.checkpoint` are unchanged.

## Foundry Exchange as a port (M7-STATION-02, 2026-12-10)

Paper: `docs/design/stations/station-looks-2026-12.md` §4.2. Drawn by the tracked generator `tools/art/foundry-port.ts` from the berth geometry in `src/render/ports/foundry-exchange.ts`, with the brush shared with Dock Nine (`tools/art/lib/port-paint.ts`). Evidence: `docs/testing/evidence/m7-station-02/` (old against new at 1x and 2x; a Kestrel, a Titan, a Dominion and the Worldbreaker at their berths; the port in the running game).

| Asset | Size | State | What it is | Review |
| --- | --- | --- | --- | --- |
| `station.klykk.foundry-port` | 510x453, scale 1 | candidate | Klykk three-fold port: hex core under a teal glass dome with the crucible glowing in it, three ribbed steel arms with brass collars and humstones, a brass brace triangle, nine hex pods in threes on the west and south-west, three heavy cradles (two on the north arm, one on the east), the crusher block with roller drums, flue and toothed intake at the east tip, a conveyor down the east arm, a tally board on the core, tug pads and ingot racks on the apron | owner: pending |
| `station.klykk.foundry-port.tug` | 19x20 | candidate | a three-armed Klykk tug that pushes S, M and H ships into their berths | owner: pending |
| `station.klykk.foundry-port.clamp` | 11x8 | candidate | a cradle's brass clamp bar with three teeth and an amber eye, on a brass ram drawn in code | owner: pending |
| `station.klykk.foundry-port.pour` | 38x45 | candidate | the crucible's pour, shown over the dome when it brightens | owner: pending |
| claws, chase lights, lamps, sparks, tally marks, belt chunks (drawn in code) | 1 to 3 px strokes | candidate | three-fingered claws on every pod, the Third Arm and the Hopper; amber lamps that blink in threes; red lamps on the capital berths; palette ramps only | owner: pending |

`station.klykk.foundry-exchange` (96 px) is unchanged; it is now used only in the old-against-new sheet. The body is 510x453, under the paper's "576": the claws, the booms and the Third Arm's reach go past it, and the berths did not need more. The station recipe limit stays at 544.

## Helix Gate as a port (M7-STATION-04, 2026-12-10)

Paper: `docs/design/stations/station-looks-2026-12.md` §4.6. Drawn by the tracked generator `tools/art/helix-gate-port.ts` from the berth geometry in `src/render/ports/helix-gate.ts`, through the shared port painter (`tools/art/lib/port-paint.ts`). The east half is drawn and mirrored, so the outline is exactly symmetric (tested); the words are painted after the mirror so they read the right way. Evidence: `docs/testing/evidence/m7-station-04/` (old against new at 1x and 2x; a Kestrel, a Mule, a Titan, a Dominion and the Leviathan at their berths; the port in the running game).

| Asset | Size | State | What it is | Review |
| --- | --- | --- | --- | --- |
| `station.helix.gate-port` | 602x610, scale 1 | candidate | Helix Forge port, the black cross with two white panels: a stepped gunmetal pyramid of four chamfered octagonal tiers (darker outside, lighter to the top) with amber strips and white slits, the violet humstone seam ring and its gauge, amber listing boards at the summit, turrets on the diagonals; an armoured spine north and south with violet slits; the south pier with six slot doorways, pockets and fingers; the north pier with four heavy bays (hazard bands, clamp mounts) and a T-head with a white light bar; two gantry rails east and west for the capital slips; trusses out to two big white mirror arrays. Words: HELIX GATE, S1 to S6, N1 to N4, SLIP A, SLIP B | owner: pending |
| `station.helix.gate-port.door` | 3x20 | candidate | a slot's door, sliding north into its pocket | owner: pending |
| `station.helix.gate-port.collar` | 12x6 | candidate | the boarding collar that reaches out of a slot's door to a ship's nose | owner: pending |
| bay and slip clamps (reuse `station.helix.crossing-customs-port.clamp`), status strips, lamps, welding arcs, mirror glints (drawn in code) | 1 to 3 px | candidate | two clamps a bay, three a slip; one amber strip per berth; violet seam pulse, red beacons at the gantry ends and pier tips; sparks on the Leviathan in Slip A, dark under Reduce motion and while you use that slip | owner: pending |

`station.helix.gate` (112 px at scale 2) is unchanged; it is now used only in the old-against-new sheet. The station recipe limit is now 640 (was 544), for stations only.

Seen at 1x and in 3x crops while drawing, and in the evidence: faults found and fixed were slits outside the core, turret barrels past the hull, a notch in the gantry rail, busy truss braces and an empty summit. Known: the turrets are drawn still (the paper's "track flagged ships" is not built; there is no flag for it); the mirror arrays do not turn (glints only), since a turning array would need a rotating layer the size of the array.

## Red Meridian: the Charter Ring, the Den and the Siege Line's things (M8-WORLD-RED, 2026-12-23)

Paper: `docs/design/campaign-ch7-8-2026-12.md` §3.2 and §3.4. Recipe-built and code-drawn only (no PixelLab). The ports are drawn by `tools/art/charter-ring-port.ts` and `tools/art/den-port.ts` from the geometry in `src/render/ports/charter-ring.ts` and `src/render/ports/den.ts` through the shared painter; the relay, its drive and the lifepod by `tools/art/red-meridian-structures.ts`. Big sprites, the tungsten rocks and the claim rock are on the atlas's second page. Evidence: `docs/testing/evidence/m8-world-red/` (each sector and both ports at 844x390 and 1280x720, docking at each class).

| Asset | Size | State | What it is | Review |
| --- | --- | --- | --- | --- |
| `station.red-meridian.charter-ring` | 464x620, scale 1 | candidate | the Klykk Mutual's hall ring: a brass ring on six spokes round a hexagonal hall with the counting table and its humstone counting stone; CHARTER on the north; four pledge masts with pennants (Union ochre, Helix teal, Red Wake red, charter white); the pier west with four numbered berths and beams; the Muster Bay pad on the ring; Ivo's Long Slip south between two rails, LONG SLIP stencilled down the west rail | owner: pending |
| `station.red-meridian.den` | 458x485, scale 1 | candidate | the Red Wake's hollowed rock: a round keep with two horns curling south round a harbour; rust scrap plates riveted on, a red chevron, a prize humstone; HOUSE RULES over the harbour head; four numbered berths, the Lookout pad, jaw mounts and hazard bands on the horn tips; a mast with a red flag | owner: pending |
| `station.red-meridian.den.jaw` | 13x9 | candidate | a scrap jaw that closes on a moored ship | owner: pending |
| `station.siege-relay` | 64x64 | candidate | Line Relay Ninety (also the line relay enemy and the relay vault's seal): four steel arms with dishes off a rust drum with a red band, 90 stencilled, a humstone lens | owner: pending |
| `station.siege-relay-drive` | 18x20 | candidate | the relay's log drive: a ribbed gunmetal case, an amber eye, a cut cable | owner: pending |
| `station.lantern-pod` | 14x23 | candidate | a Lantern Row lifepod: an ochre capsule, a white hatch ring, its red lantern lit | owner: pending |
| `building.union.command-center` | 22x16 | candidate | the command centre: an octagonal deck round a plot table (a humstone cell), a mast and aerials, a hazard skirt | owner: pending |
| `asteroid.tungsten` (small 22, medium 38, large 62; forms, rich) | | candidate | tungsten: dark gunmetal with silver seams | owner: pending |
| `asteroid.forge.claim` | 128 | candidate | the tungsten shelf's claim rock | owner: pending |
| `background.red-meridian.siege-line`, `.red-wake-den`, `.forge-graveyard` | | candidate | stars, dust, far derelict silhouettes and the Meridian itself, a vast red sun cropped where it leaves the screen (bottom left in the Siege Line, top right in the Den, bottom right in the Graveyard); navy, rust and rock backdrops. In the Den on a phone the sun sits partly under the minimap | owner: pending |
| `icon.res.tungsten-ore.16`, `icon.res.armour-tile.16`, `icon.res.capital-section.16`, `icon.res.lantern-pod.16` | 16x16 | candidate | goods icons, hand-authored | owner: pending |
| pier, bay and slip clamps (reuse `station.klykk.foundry-port.clamp`), the slip's Forge Ark (reuses `hull.union.forge-ark`), the Lookout's Chimera, chases, tally lamps, mast lamps, welding arcs, the HOUSE RULES lamp, work craft (drawn in code or reused) | | candidate | the tally board counts in threes in the four sides' colours; the Den's horn lamps blink out of step | owner: pending |

Seen at 1x, 4x and 8x while drawing and in the evidence. Faults found and fixed: the Den first drawn as strings of beads with salt-and-pepper noise (now a smooth rock with plateaus), HOUSE RULES unreadable with wear, the relay's lamps and number floating off it, a pale lantern, spokes short of the hall, the Muster Bay on top of a mast, tungsten that read as ice (now gunmetal). Not painted (owner budget, §3.4): dock backdrops for both ports and item art for the four goods; each falls back as planned.

## Procession Watch and Farwatch Lab as ports (M7-STATION-05, 2026-12-10)

Paper: `docs/design/stations/station-looks-2026-12.md` §4.8 and §4.9. Drawn by the tracked generators `tools/art/procession-watch-port.ts` and `tools/art/farwatch-lab-port.ts` from the geometry in `src/render/ports/procession-watch.ts` and `src/render/ports/farwatch-lab.ts`, through the shared port painter (`tools/art/lib/port-paint.ts`). Both are on the sprite atlas's second page (`sprites-1.png`). Evidence: `docs/testing/evidence/m7-station-05/` (old against new at 1x and 2x; a Kestrel, a Mule, a Titan and a Dominion at their berths; both ports in the running game).

| Asset | Size | State | What it is | Review |
| --- | --- | --- | --- | --- |
| `station.choir.procession-watch-port` | 406x539, scale 1 | candidate | Choir of Routes comet watch, built the Ool way and sung the Nimbri way: a round pale lantern hall with a ring of teal windows and a big violet humstone heart, PROCESSION WATCH on its roof; a steel docking ring on four spokes with six numbered piers (mist-white bumpers, the Choir's flight sigil beside each); four pale ool-mist sacs on banded harness struts in harness nets, the lower two smaller, a bollard for the Long Line on the north-east sac; the singing mast north with three pairs of horn resonators, the fan's boss and the cyan lamp housing; the procession pier south banded in mist white; the telescope's boom south-east | owner: pending |
| `station.choir.procession-watch-port.telescope` | 10x32 | candidate | the comet telescope, turning to follow the Procession across the north-east | owner: pending |
| `station.farwatch.lab-port` | 375x483, scale 1 | candidate | Farwatch's research station, quiet and soft: a greenhouse dome of dark teal glass on white ribs over clumps of living garden; a white habitat ring with a teal stripe and FARWATCH on its north face, warm windows on four spokes; five specimen tanks round the rim (the north one violet with the humstone sample); the telescope boom north-east; two hydrophone posts west; the docking arm south with QUIET APPROACH down its spine, the cradle numbers, padded green beams; a green padded strip on the ring for the Padded Bay. No hazard paint, no steel clamps | owner: pending |
| `station.farwatch.lab-port.pad` | 14x10 | candidate | a cradle's padded arm head (green), closing on a ship's flank | owner: pending |
| `station.farwatch.lab-port.telescope` | 10x34 | candidate | the lab's telescope, tracking the ribbon of living light | owner: pending |
| `station.farwatch.lab-port.hydrophone` | 24x12 | candidate | a hydrophone vane array, turning toward your ship when it is within 700 | owner: pending |
| pier and heavy clamps (reuse `station.union.dock-nine-port.clamp`), the Standoff's buoy (reuses `station.farwatch.buoy`); chases, lamps, sac breaths, ribbon vanes, garden fronds, the mast's feather fan, Nimbri walkers, tank bubbles, soft pad rams (drawn in code) | 1 to 3 px | candidate | the Watch's sigils light on the pier in use; its cyan mast lamp sings while the fan opens; the Lab's cradle guides are steady teal, no blinking; all still under Reduce motion | owner: pending |

`station.choir.procession-watch` and `station.farwatch.lab` (104 and 112 px at scale 2) are unchanged; they are now used only in the old-against-new sheets.

Seen at 1x and in 8x crops while drawing, and in the evidence. Faults found and fixed: blotchy hash on the hall (now seams), windows too small to read, invisible sigil stubs, a striped heart sparkle, the Lab's garden drawn as a block grid (now round clumps), lamps and chase lamps hanging off the arm, the ring and the sacs (every lamp now sits on structure, tested). Known: the Watch's body is long rather than the paper's 480 square (the mast and the procession pier); the Lab's hydrophone heads overhang their hull circle when they turn (the dish is 24 wide; its circle is 6).

## The Freeport and the Ninth as ports (M7-STATION-03, 2026-12-10)

Paper: `docs/design/stations/station-looks-2026-12.md` §4.3 and §4.4. Drawn by the tracked generators `tools/art/freeport-port.ts` and `tools/art/ninth-port.ts` from the berth geometry in `src/render/ports/freeport.ts` and `src/render/ports/ninth.ts`, with the shared brush (`tools/art/lib/port-paint.ts`, which gained a `Z` glyph). Evidence: `docs/testing/evidence/m7-station-03/` (old against new at 1x and 2x, scale sheets, every class at both ports, the ports in the running game). No PixelLab, no paid calls.

| Asset | Size | State | What it is | Review |
| --- | --- | --- | --- | --- |
| `station.compact.freeport-port` | 522x539, scale 1 | candidate | Free Compact port on an old ore carrier: a patchwork ring whose sections each borrow a maker's look (Helix white, Vela, ochre, rust, steel, coral, Klykk brass, plain plate), a scaffold gap, twelve numbered mooring spars pointing every way, the carrier with the Port and Starboard Holds, a market hold with awnings and lamp strings, humstone cells, a pod, a tank, the crane's foot and stack, PORT/STBD/FREEPORT stencils | owner: pending |
| `station.compact.freeport-port.yoke` | 55x48 | candidate | the bow yoke where a capital is clamped (always shown; reaches past the body) | owner: pending |
| `station.compact.freeport-port.bollards` | 51x32 | candidate | the stern bollards for a second capital (always shown) | owner: pending |
| `station.compact.freeport-port.section` | 27x17 | candidate | a ring section on the jib crane's hook, swung to the scaffold | owner: pending |
| `station.compact.freeport-port.dish` | 19x12 | candidate | a dish that turns toward the sector's gates | owner: pending |
| `station.sanctum.ninth-body` | 95x161 | candidate | the Ninth's tower regrown at 1.5 times from the sanctum shape, NINTH carved on the plinth | owner: pending |
| `station.sanctum.ninth-port` | 419x140 | candidate | the Ninth's fixture under the bubble: the ward gate's hex frame with emitter stones, the landing rails, two beams with struts and hazard ends, stencils (APERTURE, M, PERIOD 61 S, PITCH 432 HZ) | owner: pending |
| mooring lines, jib boom, sparks, tank bubbles, ward aperture, readout, lamps (drawn in code) | 1 to 3 px | candidate | ropes from spar tips that go taut in the lock; spar lamps lit when offered or in use; a hex ward that opens to the ship's width; the bubble, ring and orbiters at the Ninth's size | owner: pending |

`station.compact.freeport` (104 px) and `station.sanctum.ninth` are unchanged; the old Freeport is used only in the old-against-new sheet, and the old Ninth shape is the source the new tower is grown from. The Freeport's body is held under the 544 px recipe ceiling; the Yoke and bollards make the port about 640 px long, as the paper asks. The Freeport reuses Dock Nine's clamp head.

## The Murmur, a flown Morrow scout (M7-ROSTER-02, 2026-12-11)

Paper: `docs/design/roster-early-mid-2026-12.md` §2 (Murmur). Hand drawn in `art/recipes/hulls/murmur.json` (no PixelLab, no new palette colours), its moves in `art/recipes/ship-life/murmur.json`. The concept's weak spots were the interior detail invisible at 1x and values near the backdrop: the redraw lights the upper facets and a pale lit edge along the top of each wing and horn, keeps the lower edge and crease dark, and puts two steel eye-lights either side of a blunt snout, so the crescent reads on the dark sky at 1x with the fewest light pixels of any yard (the Morrow "quiet" look). Evidence: `docs/testing/evidence/m7-roster-02/` (review sheets beside the small ships, the Lantern and the Jackal at 1x and 4x; a labelled horn timeline; the ship-life strip and tour; in-game crops of scan, cruise, near miss and parked).

| Asset | Size | State | What it is | Review |
| --- | --- | --- | --- | --- |
| `hull.morrow.murmur` | 58x42 | candidate | M7-ROSTER-03 redraw (2026-12-11; the owner rejected the 46x31 drawing as "too minimal, too basic ... not symmetrical"): an exact mirror, lit from straight above (`node tools/art/symmetry-check.ts`: 0 failing pairs; only the compiler-lit ward stone differs, by one tone). A dark crescent wing with a bright leading strip, calm lit armour plates over stepped trailing shingles; two heavy ribbed listening horns curving in at the tips, dim violet slits in their cups, on dark hinge roots with two pins; three baffled gills with lids at each wing root, violet in their slats; a ribbed gunmetal keel with a calm deck for the main gun; a sensor dish between two steel eye-lights on a blunt snout carrying the fixed nose gun; two engine housings under the rear lip with dim violet nozzles; the violet ward stone between them on the axis (navy clasp). Style influence: Paul Chadeisson's principles (big masses, calm planes against dense clusters), nothing copied. Evidence: `docs/testing/evidence/m7-roster-03/murmur/` | owner: pending |
| `life.hull.morrow.murmur.*` (11 parts) | moves up to 3 px | candidate | re-cut for the M7-ROSTER-03 redraw: the listening horns rise two pixels and spread one on a scan pulse, then turn three pixels toward each other and back; fold flat at cruise; a near miss flicks the horn on that side flat with its tip thrown three pixels out (two before: the owner was told the old flick might be too subtle on a phone); parked or docked the gill lids close fore to aft and the horns lie down. Morrow feel: no bounce, nothing else moves, one-pixel surge, single-pixel strafe puffs. Rest pose equals the sprite | owner: pending |

Seen at 1x and 4x on the review sheet and in the running game (1280x720, headless Chromium). Faults found and fixed while drawing: the nose gun was planned as a turret (the snout sat outside the front 40% of the hull because the horns extend its top; snout lengthened, horns a row shorter); the ward stone fell off the hull (rear lip a row longer); the hit jolt on the horns too small to show (raised to 2). Known: the violet ward stone is the brightest spot on the hull, which the R2 rule requires (exactly one ward); the horn flick is subtle at 1x on a phone-sized screen, two pixels.

## The Bell, redrawn and alive (M7-ROSTER-02-BELL, 2026-12-11)

Paper: `docs/design/roster-early-mid-2026-12.md` §2 "Bell". Hand drawn (no PixelLab, no generator): `art/recipes/hulls/bell.json` (the grid) and `art/recipes/ship-life/bell.json` (its moving parts). Evidence: `docs/testing/evidence/m7-roster-bell/` (strips at 1x and 4x, the tuning-fork strip over time, the tour GIF, in-game bursts of mining, scanning, a lane jump and a struck bell). The fleet-candidates row above (`hull.quor.bell`, "ring reads as a continuous band") is the old drawing.

| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| `hull.quor.bell` | 48×48 (was 36×46) | candidate | **redrawn again for M7-ROSTER-03-BELL** (owner, 2026-12-11: "too minimal, too basic ... not symmetrical"; styled after Paul Chadeisson's principles at the owner's direction): an exact mirror (`tools/art/symmetry-check.ts`: 741 mirrored pairs, all identical), lit from straight above (the one-step upper-left variant read as a darker starboard side at 1x, `lighting-test-4x.png`). A heavy dark-steel octagon resonance frame is the mass, with a deep dark well where the faceted heart crystal hangs on tuned spokes; Quor violet is the one accent: two clamped crystal tines in steel sockets (tips bent in so the fork closes to a point), six separate ring crystals in steel cradles, the heart, the rear prism between two small engine housings, a violet light strip on the dark spine. Twin mining turrets between the tines over a crew pod with lit windows; a window strip on the aft band; vent grilles; the ward stone on the port flank with a hand-drawn twin to starboard. Size class S caps the length at 48 px, so it is square, not taller. Evidence: `docs/testing/evidence/m7-roster-03/bell/` (`bell-compare-5x.png`: old Bell, new Bell, Jackal, Tern). Glass Shoal wrecks and the Quor miner contact use the same sprite: the wrecks now read as a grey hulk with violet shards rather than a violet ring | owner: pending |
| `life.hull.quor.bell.*` (10 parts) | 48×48, moves up to 3 px | candidate | the same moves, re-cut for the M7-ROSTER-03-BELL drawing: on the beam the tines spread a pixel and shiver on a 0.4 s beat while the ring steps round one crystal at a time, clockwise (0.8 s beat while scanning); before a warp the tines close 3 px until their bent-in tips meet on the axis and every ring crystal draws a pixel in; a Quor bell struck nearby makes the tines shiver once. Cracks: a crystal stepping out of its cradle opens a gap, by design; drawing in for a warp the diagonal crystals stretch toward their old place (moments 74, tour at most 30 px, was 39 and 10); rest pose equals the sprite | owner: pending |

## The Vow, redrawn and flown (M7-ROSTER-02-VOW, 2026-12-11)

Paper: `docs/design/roster-early-mid-2026-12.md` §2 (Vow). Hand drawn (no PixelLab, no external input): the recipe grid `art/recipes/hulls/vow.json` is the source, compiled by `npm run art:compile`. The id stays `hull.klykk.vow`, so Brrk, Tikk and Zekk (contacts) and the Klykk contract escort (expedition) fly the new drawing too. Evidence: `docs/testing/evidence/m7-roster-vow/` (`vow-review.png` at 1x and 4x with its anchors; `vow-signature-1x.png`, `-4x.png` and `vow-steering-4x.png`, labelled strips of each move; `vow-strip-*.png` and `vow-moves.txt`, the whole motion vocabulary; `ingame-*.png`, the production build flying, turning, braking, mining and fighting).

| Asset | Size | State | What changed | Review |
| --- | --- | --- | --- | --- |
| `hull.klykk.vow` | 68x78 (was 52x58) | candidate | **Redrawn by M7-ROSTER-03-VOW (2026-12-11)** after the owner's rejection ("too minimal, too basic … not symmetrical"), styled after Paul Chadeisson's principles: an exact mirror (`tools/art/symmetry-check.ts`: mask exact, 0 mismatched pairs; the old drawing had 183), lit from straight above; a heavy iron frame with a brass edge, brass vertex clamps with running lights, rivets in threes, lit ports in the top bevel; three steel plates in deep-cut seams, the light top plate calm round the turret ring; an eye-lamp cluster of three round the ward stone; an inboard bay per lower plate (slatted vent, ledger tally lamps: three lit, one owed); arrowhead trident prongs with brass collars on a palm slab with a lamp slot; a brass-ribbed neck between hydraulic pistons; hydraulic arms (fat cylinder, bright ram rod, cable); pods with intake grille, heat fins, tally lamps, running light and ribbed bell. Evidence `docs/testing/evidence/m7-roster-03/vow/` | owner: pending |
| `life.hull.klykk.vow.*` (10 parts) | moves up to 3 px | candidate | steers with its arms: a turn swings both engine arms and pods to the outside of the turn a notch at a time (port arm first), now three notches at full lock (M7-ROSTER-03-VOW; two before) with no smear and no joint parting (the pods slide without stretching and their arm's end moves with them; the crack check finds at most 2 px in a held turn, the elbow's notch carried along, against 4 before); badly damaged a pod hangs a notch off its elbow with its arm sagging too, and a hit or rock scrape jolts arm and pod together; a hard brake ratchets both arms forward; in a fight the trident lifts and points at the threat (the `aim` cue); mining, the tines open and close and the centre tine jabs; idle, the tines tick in threes. Re-cut for the redraw | owner: pending |

Seen at 1x and 4x while drawing and in the evidence. Known: the main gun (on `weapon-2`, at the core's centre) covers the lower half of the ward socket in game, as main guns sit on every hull's core; the ring does not cover the ward stone (`tools/art/main-mounts.ts`). After the M7-ROSTER-03-VOW redraw the crack check in `tools/qa/ship-life-sheet.ts` finds at most 2 px in any frame (5 px over all the moments, in the turns and vectoring): the small notches beside the elbow and the heat fins, carried along with the pod onto pixels that were hull at rest. No joint parts. The contacts that fly the Vow keep their collision radius (20 and 22) though the drawing grew (the hull's own is now 27).

## Rocks that crack and break apart (M7-PHYS-01-ROCKS, 2026-12-12)

Proposal 1 of `docs/design/interactive-physicality-2026-12.md` (owner, 2026-12-12: "Yes! You totally understood the assignment"). Drawn by code at run time (`src/render/rock-break.ts`), from each rock sprite's own pixels: no new sprite, recipe or generated art, no PixelLab. Evidence: `docs/testing/evidence/m7-phys-rocks/` (in-game strips at 1x and 3x, normal and Reduce motion; an offline sheet of ten rocks from the atlas at 1x and 4x).

| Asset | Size | State | Author's notes (not approval) | Owner decision |
|---|---|---|---|---|
| Rock cracks, chips and the break (every mined field rock: meteoroids, rocks, boulders, all forms and rich looks) | 1 px cracks; 2 to 4 pieces | candidate | two or three straight seams per rock (a kink at most) from the sector seed and rock id; the crack grows in from the beam's side in the rock's outline colour with a one-pixel lip of its light tone on the lower right, never over a rich rock's lode; a chip of its body colour jumps off each step; at the last unit the pieces drift apart (9 px/s), tumble one or two sixteenths of a turn (exact three-shear rotation) and crumble in 1x1 or 2x2 crumbs, outer first, in 1.1 s; Reduce motion: cracks show, a still chip, a two-step crumble in place. Worked rocks no longer darken in three tint steps (the cracks tell how empty they are); a Falserock keeps the old darkening and never cracks. Known: the pieces are drawn unlit, so for the second of the break they lose the sprite light shader's tint; the mining sigil covers the first crack pixels (they start where the beam touches); on a big rich lode much of the crack runs under the lode | owner: pending |

## The station terminal's stamp and Undock lever (M7-PHYS-03-STAMP, 2026-12-12)

Menu art for proposal 3 of `docs/design/interactive-physicality-2026-12.md`: a rubber stamp that drops onto a sold good
or a taken job, and the Undock button drawn as a lever. Tracked recipes compiled by `npm run art:compile` (provenance:
the `icon.hud.stamp.` and `icon.hud.lever` records in `art/provenance/m0-local-generation.json`, original project work).
The ink mark itself is CSS in the screen's own gold (`src/ui/menus.css`, "Stamp and lever"), whole pixels, no rotation.

| Asset | Size | State | What it is | Review |
| --- | --- | --- | --- | --- |
| `icon.hud.stamp.24` | 24x24, drawn at 2x | candidate | the rubber stamp from the side: an ochre knob on a neck, a wide steel mount with a brass trim line, a red rubber pad; it falls 16 art px in four steps, presses one pixel, and lifts (260 ms, landing at 80 ms) | owner: pending |
| `icon.hud.lever.24` | 24x24 | candidate | the lever's housing: a steel plate with a dark slot and a teal mark at the bottom detent, in place of the Undock icon in the station's bottom bar | owner: pending |
| `icon.hud.lever-handle.24` | 24x24 | candidate | the lever's red grip on a steel stem; slides 11 whole art px down the slot (dragged, or slammed down on a tap on the closing screen) | owner: pending |

Seen at 1x and 8x while drawing and in the running build at 844x390 (3 device pixels per CSS pixel), 1280x720 and
1920x1080: `docs/testing/evidence/m7-phys-stamp/`. Known: at 1920x1080 the ink and the head keep their phone size (the
rows do not grow there), so they read small beside the 2x icons.

## Speaking portraits: Mara, Brrk and PIP (M7-WORLD-SPEAK-01, 2026-12-12)

Phase C pilot of the owner's speaking-portrait spec (`docs/design/living-world/package-2026-12/BELTBORN_Narrative_Revision.md` §12; canon ledger conflict C6). Hand edits of the existing candidate portraits, no PixelLab and no generator: each frame's changed pixels are written down in `art/pixellab/talk-frames.json` and applied by `node tools/art/talk-frames.ts`; every colour is one its base portrait already uses (the compiler checks, at most 80 changed pixels). One record per frame in `art/provenance/portrait.*.talk{1,2}.md`. Review sheets: `docs/testing/evidence/m7-world-speak/talk-frames@1x.png` and `@4x.png` (one row per expression: still, talk1, talk2); in the game `docs/testing/evidence/m7-world-speak/`.

| Asset | Size | State | Author's notes (not approval) | Owner decision |
| --- | --- | --- | --- | --- |
| `portrait.human.mara.{neutral,pleased,wary,stern}.talk{1,2}` | 96x112 | candidate | talk1 half open (the lip line darkens, a sliver of mouth under it, 12 to 14 px), talk2 open (two rows of mouth, the lower lip and its shadow one pixel lower, 24 to 30 px); face, scar, headset and palette untouched. Pleased's open mouth is narrower (it follows her half smile) | owner: pending |
| `portrait.klykk.brrk.{neutral,pleased,suspicious,alarmed}.talk{1,2}` | 96x112 | candidate | Klykk mouthparts, no human mouth: neutral and suspicious part the mandibles (a dark gap under the mouth plate, wider on talk2; neutral's talk2 also swings the right mandible hook one pixel out); pleased and alarmed (already open) spread the hook one pixel out, then drop the mouth plate one pixel so the maw narrows. The feelers do not move. The mouth-plate drop leaves a one-pixel band of head colour above the plate that reads as a seam at 4x | owner: pending |
| `portrait.ship-ai.pip.{neutral,pleased,thinking,alarmed}.talk{1,2}` | 96x112 | candidate | the speaker grille lights in a waveform (13 to 16 holes in PIP's brightest cyan, `#9CF7DF`; alarmed lights its tan holes orange, `#F67A47`), peak left of centre on talk1, right on talk2; the eye does not change. Small at 1x on a phone | owner: pending |

Everyone else keeps a still face while talking. With Reduce motion no frame moves: three still level bars beside the speaker's name and a thin teal edge on the portrait show while the line is said.

## Speaking portraits: Kade, Ivo, Sorrel, Tikk and Quill (M7-WORLD-SPEAK-02, 2026-12-23)

Phase C, the next five of the voiced cast (owner approved 2026-12-23). Made the same way as M7-WORLD-SPEAK-01: hand edits of the existing candidate portraits, no PixelLab and no generator, every changed pixel written down in `art/pixellab/talk-frames.json` and applied by `node tools/art/talk-frames.ts`, only colours the base portrait already uses and at most 80 changed pixels (the compiler checks), at most 16 pixels changing transparency (`tests/unit/talk-frames.test.ts`). One record per frame in `art/provenance/portrait.*.talk{1,2}.md`. Review: `docs/testing/evidence/m7-world-speak-02/contact-sheet@1x.png` and `@4x.png` (one row per expression: still, talk1, talk2; rows Kade, Ivo, Quill, Sorrel, Tikk), the mouths at 8x (`<who>-mouth@8x.png`), the talk cycle as a GIF at 1x and 2x (`<who>-talking.gif`), and the production build on a phone and a PC (`phone-*`, `pc-*`, `capture-log.txt`).

| Asset | Size | State | Author's notes (not approval) | Owner decision |
| --- | --- | --- | --- | --- |
| `portrait.human.kade.{neutral,pleased,stern,rueful}.talk{1,2}` | 96x112 | candidate | a human mouth under the grey moustache: talk1 the lip line darkens and a sliver of mouth shows (12 to 18 px); talk2 two rows of mouth, the lower lip and the crease under it one pixel lower, so the top row of the soul patch is covered (30 to 36 px). Beard, scar and coat untouched | owner: pending |
| `portrait.human.ivo.{neutral,pleased,wary,stern}.talk{1,2}` | 96x112 | candidate | the mouth opens under the brown upper-lip band, not at the moustache, so the opening never merges with the black moustache: talk1 a one-row sliver (10 to 11 px, small at 1x), talk2 two rows of mouth with the lower lip and crease two pixels lower (41 to 47 px) | owner: pending |
| `portrait.human.quill.{neutral,grave}.talk{1,2}` | 96x112 | candidate | as Kade: talk1 a darker lip line and a sliver (20 to 22 px), talk2 two rows of mouth, the lower lip one pixel lower (41 to 43 px). Neutral's open mouth is straight where her closed smile curves | owner: pending |
| `portrait.human.quill.{fascinated,alarmed}.talk{1,2}` | 96x112 | candidate | these faces are drawn with the mouth already open, so talk1 closes it a pixel (the lower lip, or the lower teeth and lip, rise one pixel) and talk2 opens it a pixel (they drop one, more dark mouth shows); 33 to 37 px | owner: pending |
| `portrait.nimbri.sorrel.{neutral,disapproving}.talk{1,2}` | 96x112 | candidate | a beak, no lips: talk1 the front of the lower mandible drops one pixel and a dark gape opens under the upper beak (51 px); talk2 the mandible drops one pixel at the hinge and two at the front and the warm mouth colour shows in the gape (70 px). The upper beak and its hook do not move. A one-pixel step shows in the mandible at 8x where the moved part starts | owner: pending |
| `portrait.nimbri.sorrel.excited.talk{1,2}` | 96x112 | candidate | drawn with the beak open: talk1 the front of the lower mandible rises one pixel, talk2 it drops one pixel (48 and 33 px); the step in its light top edge shows at 8x | owner: pending |
| `portrait.klykk.tikk.{neutral,pleased,exasperated}.talk{1,2}` | 96x112 | candidate | Klykk mouthparts like Brrk, no human mouth: talk1 the right mandible hook swings one pixel out (49 to 50 px); talk2 it swings out one pixel at its root and two at its tip, and the lower edge of the mouth plate lifts one pixel over the maw (71 to 72 px). The left mandible and the feelers do not move. At 8x the hook shows a one-pixel kink where the moved part starts, and talk2's tip is stepped | owner: pending |

Every one of the five has voice clips in the game, so all five animate while their clips play (checked in the build for one line each).

## Speaking portraits: the rest of the voiced cast (M7-WORLD-SPEAK-03, 2026-12-23)

Owner: "keep going, finish it" (2026-12-23). Talk frames for the fourteen remaining speakers who have voice clips, made exactly as M7-WORLD-SPEAK-01 and -02: hand edits of the existing candidate portraits written down in `art/pixellab/talk-frames.json`, applied by `node tools/art/talk-frames.ts`, no PixelLab, no generator, only colours the base portrait already uses, at most 80 changed pixels (the most here is 76, Rill singing talk2) and at most 16 changing transparency, each face's edits kept to its mouth area (`tests/unit/talk-frames.test.ts`). One record per frame in `art/provenance/portrait.*.talk{1,2}.md`. Review: `docs/testing/evidence/m7-world-speak-03/contact-sheet@1x.png` and `@4x.png` (one row per expression: still, talk1, talk2; rows Dory, Vess, Rook, Varga, Banda, Achterberg, Zekk, Auntie Ool, Rill, Nim, Tave, Tuesday, Ink-in-a-Cup, Prism-Under-Rain), `<who>-mouth@8x.png`, `<who>-talking.gif` (the game's talk cycle at 1x and 2x), and the production build on a phone and a PC for seven of them (`phone-*`, `pc-*`, `capture-log.txt`).

| Asset | Size | State | Author's notes (not approval) | Owner decision |
| --- | --- | --- | --- | --- |
| `portrait.human.dory.{neutral,relieved,wry}.talk{1,2}` | 96x112 | candidate | a human mouth: neutral and relieved show teeth, so the jaw drops under them (a dark row, then two); wry's closed lips part a sliver, then two rows. Neutral's orange lip highlight stays under the lip on talk1 and is gone on talk2 (it read as a stray pixel two rows down). 5 to 22 px; wry talk1 (5 px) is small at 1x | owner: pending |
| `portrait.varkuun.vess.{neutral,pleased,fond}.talk{1,2}` | 96x112 | candidate | a Varkuun snout, no lips: the long mouth line doubles toward the snout tip (talk1); on talk2 the jaw opens in a wedge, widest at the snout and tapering to the hinge, a dark-red throat line in it and the jaw's lit edge a row lower. 12 to 37 px. At 8x talk2's lit edge reads as a thin pale line | owner: pending |
| `portrait.human.rook.{neutral,pleased,cold,wry}.talk{1,2}` | 96x112 | candidate | the lower lip block (lip, highlight, shadow) drops one pixel over a dark sliver, then two, the top row darkest. 28 to 47 px | owner: pending |
| `portrait.human.varga.{neutral,stern,wry}.talk{1,2}` | 96x112 | candidate | as Rook; talk2's lower row of mouth is a shade lighter so the opening has depth. 27 to 41 px | owner: pending |
| `portrait.human.banda.{neutral,pleased}.talk{1,2}` | 96x112 | candidate | under the grey moustache: the lower lip drops a pixel; on talk2 one more in the middle than at the corners, so the opening is round, not a slot. 30 to 43 px. The beard does not move | owner: pending |
| `portrait.human.banda.worried.talk{1,2}` | 96x112 | candidate | drawn open with teeth: talk1 closes a pixel (the lower lip rises), talk2 opens one (the lip drops, the dark under the teeth deepens). 39 and 42 px | owner: pending |
| `portrait.human.achterberg.{neutral,sheepish}.talk{1,2}` | 96x112 | candidate | neutral: the lower lip drops over a dark sliver, then rounder; sheepish (clenched teeth): the lower teeth and lip drop off the upper teeth. 29 to 40 px | owner: pending |
| `portrait.human.achterberg.eager.talk{1,2}` | 96x112 | candidate | a wide open grin: talk1 the lower teeth and lip rise over the tongue, talk2 they drop and more tongue shows. 24 and 25 px. A grey canine pixel from the base stays put and shows on talk2 at 8x | owner: pending |
| `portrait.klykk.zekk.{neutral,pleased,solemn}.talk{1,2}` | 96x112 | candidate | Klykk, no human mouth: neutral's gold mandible tips drop a pixel (talk1), then drop and spread a pixel apart (talk2); pleased's upright mandibles swing out, then out and down with the purple of the mouth between; solemn's folded tips drop, then spread. 15 to 50 px; up to 3 px change transparency. Solemn is subtle at 1x | owner: pending |
| `portrait.ool.auntie.{neutral,pleased,concerned}.talk{1,2}` | 96x112 | candidate | Ool have a drawn mouth: under the smile (or frown) a dark crescent opens, then two rows with the lip's shade a row lower. 5 to 24 px; talk1 is small at 1x | owner: pending |
| `portrait.nimbri.rill.{neutral,unimpressed}.talk{1,2}` | 96x112 | candidate | a beak, like Sorrel: only the lower mandible's pixels move (it follows the diagonal mouth line), a pixel in front of the hinge, then a pixel more at the front with the warm mouth colour in the gape. 42 to 54 px; up to 14 px change transparency where the mandible's underside meets the gap below the beak | owner: pending |
| `portrait.nimbri.rill.singing.talk{1,2}` | 96x112 | candidate | drawn singing with the beak open: talk1 the mandible tip drops a pixel, talk2 the whole lower mandible a pixel and the tip one more, the red inside growing. 44 and 76 px. It opens wider on both frames (never closes) because she is singing | owner: pending |
| `portrait.eidu.nim.{neutral,wistful}.talk{1,2}` | 96x112 | candidate | the symbiont's drawn mouth (the host does not talk): dark rows open under the mouth line, its lit lower edge drops. 4 to 20 px; wistful talk1 (4 px) is small at 1x | owner: pending |
| `portrait.eidu.nim.eager.talk{1,2}` | 96x112 | candidate | drawn open with a tongue: talk1 closes a pixel, talk2 opens one (the lower edge drops, the chin outline with it). 43 and 39 px | owner: pending |
| `portrait.eidu.tave.{neutral,sceptical,relieved}.talk{1,2}` | 96x112 | candidate | a small mouth at the edge of the face: dark rows under it, the lit lower edge lower; relieved's smile fills dark inside its curve, then a row more. 4 to 12 px; talk1 is small at 1x | owner: pending |
| `portrait.thrum.tuesday.{neutral,cooking,sleuthing}.talk{1,2}` | 96x112 | candidate | a Thrum colony with two faces: on cooking lines the cook's open mouth (chef's hat) closes, then opens a pixel; on sleuthing lines the detective's smile (monocle) parts a row, then two with the lit lip lower; on neutral lines ("we") both mouths open together. 11 to 38 px | owner: pending |
| `portrait.pelagi.ink-in-a-cup.{neutral,polite,alarmed}.talk{1,2}` | 96x112 | candidate | no visible mouth (it is under the arm web). Pelagi speak in colour, so the web over the mouth flushes into a crease between the arm roots and the shadow between the roots reaches up toward it, deeper on talk2, in each expression's own colours (red, green, white). 13 to 25 px. Subtle at 1x and 2x by design; tried and dropped: a flush blob (read as a smudge on the white face) and rings (read as a target drawn on) | owner: pending |
| `portrait.quor.prism-under-rain.{neutral,listening,resonant}.talk{1,2}` | 96x112 | candidate | Quor talk by resonance: the lit slit of the crystal mouth burns brighter and the glow spreads a row (talk1), then the mouth opens on its light over three rows and the dark lower edge drops (talk2). 12 to 30 px | owner: pending |

Not given talk frames, because none of them has a voice clip in the game: Held-Chord (the Ninth's keeper, text only on its Keeper tab), the Freeport broker (text only, the Workshop's sigil pointer), and the Chantry priest and Mox (no lines yet). With this batch every speaker who is heard speaks with a moving face.

## Terminus world (M8-WORLD-TERMINUS, 2026-12-23)

Chapter 8's places, made without PixelLab: recipes written by code generators and compiled by `npm run art:compile`, plus one code-drawn portrait. In-game evidence (phone and PC) in [`docs/testing/evidence/m8-world-terminus/`](../testing/evidence/m8-world-terminus/); the portrait's review sheet is written by `node tools/art/machine-portrait.ts` to `artifacts/art-review/machine-portrait.png`.

| Asset | Size | State | Author's notes (not approval) | Owner decision |
| --- | --- | --- | --- | --- |
| `station.terminus.gatewatch` (+ `.horn`) | 470×126 (horn 14×20) | candidate | the Choir's camp as a port at 1x: a truss spine with numbered tie-ups, five tents of patched plate with lit seams, a gunmetal hub with a brass mast head holding a small violet humstone route stone, the listening horn at the west end. Reads as a camp, not a station; the tents' ochre patches carry the Choir's colour | owner: pending |
| `station.jump-gate-broken` | 208×208 | candidate | the dead ring: graphite segments with blue seams, three gaps and one segment drifted out of true, a dark inner gate ring with ochre and blue lamps | owner: pending |
| `station.archive-stacks`, `station.archive-cache`, `station.archive-index` | 258×170, 40, 84×46 | candidate | the stacks are rows of graphite shelving with pale caps and lit cells; the cache a sealed case; the index twelve plates with lit numbers. The stacks read as a building block at 1x more than as "shelved vaults" | owner: pending |
| `station.meridian-archivist` | 48 | candidate | a lens panel (used by T6's contact) | owner: pending |
| `station.heart-core` | 200 | candidate | a ringed core, hot rose and violet rings under a pale seal with four struts | owner: pending |
| `station.meridian-emitter` | 36 | candidate | broken rings round a three-pronged horn (a new shape, not a recolour of the beacon) | owner: pending |
| `station.choir-buoy` | 24 | candidate | a Choir route buoy: steel float, four fins, ochre lantern glass round a brass cap, its lamp a humstone glass (the R5 Magitech layer) | owner: pending |
| `creature.heart-guardian` (+ `.telegraph`, `.damaged`, `.pacified`), `creature.heart-guardian-vane` | 176, vane 32×56 | candidate | a graphite ringed shell with a soft blue heart, four amber nodules and bone sockets for the vanes; the telegraph flares the seams, damaged cracks the shell, pacified goes teal. The vanes are bone blades with a lit edge | owner: pending |
| `building.union.gate-relay` | 22×16 | candidate | a coil mast round a relic cell set in humstone glass (the R5 Magitech layer) | owner: pending |
| `asteroid.exotic.*` (18 looks) | 22 / 38 / 62 | candidate | black graphite rock with quor-violet pockets (not humstone's violet) and blue seams, in the fractured and slab forms, rich variants by the shared look grammar | owner: pending |
| `icon.res.exotic-matter.16`, `icon.res.phase-matrix.16` | 16 | candidate | plain item icons (the painted item art is an optional owner-budget item) | owner: pending |
| `background.terminus.{broken-gate,archive,heart-chamber}` | tiles | candidate | stars, seam-blue static, a monolith horizon and the eclipsed white star (a pale sun behind a dark disc, a thin white rim) in each; a sanctum glimpse at the Broken Gate and the Heart. The three skies are close to one another and to the Silent Vault's (same generators); the Heart Chamber's static is the loudest and could be calmer. The eclipse is big (a crescent a third of the screen across) and its pale dither halo is the brightest thing in the sky; it could be smaller or further off | owner: pending |
| `portrait.ship-ai.archivist-7.{neutral,answering}` (+ `.talk1`, `.talk2`) | 96×112, 13 colours | candidate | drawn by code (`tools/art/lib/machine-portrait.ts`): a graphite machine panel with a pale collar, sensor stubs and a lit lens; answering narrows the pupil and lights the bezel cells and lamps. Talk frames light the grille slits (44 and 68 px changed). No one speaks with it yet (T6) | owner: pending |

Not made (optional owner-budget items in the plan's §3.4, none requested): a painted Archivist-7 portrait, a Gatewatch dock backdrop, item art for exotic matter and the phase matrix, Terminus region music. The fallbacks are in place: the code face, no backdrop, the plain icons, the sequencer theme `music.terminus`.

## Endgame art: liveries, decals, home monuments, quest icons, party lights (M8-ENDGAME A1, 2026-12-24)

Made without PixelLab: recipes and a decal script compiled by `npm run art:compile`, liveries as runtime ramp swaps. Review sheet [`art/review/endgame-candidates.png`](../../art/review/endgame-candidates.png) (1x, 2x and 4x); in-game evidence (phone and PC) in [`docs/testing/evidence/m8-endgame-art/`](../testing/evidence/m8-endgame-art/).

| Asset | Size | State | Author's notes (not approval) | Owner decision |
| --- | --- | --- | --- | --- |
| `livery.founder`, `livery.ragline`, `livery.registry` | ramp swaps | candidate | founder turns grey and pale bodies white-pale and trim gold; ragline turns bodies rust and trim dark gunmetal; registry turns bodies sea-green and trim pale. Outlines, glass, lamps, engines and magic keep their colours. Every hull changes; two-tone hulls stay two-tone | owner: pending |
| `decal.{industrial,collector,fleet,explorer,commerce}` (+ `.small`, `.tiny`) | 9, 7, 5 | candidate | a cog, a gem, an ensign, a compass star, a bell, each outlined; seated on flat plating of every hull (28 at 9 px, 6 smaller hulls at 7 or 5 px). Small at 1x on capital ships by design. The explorer star reads faintly on the registry livery | owner: pending |
| `monument.{industrial,collector,fleet,explorer,commerce,founder-trophy}` | 26 to 38 wide, up to 46 tall | candidate | a crucible tower, a plinth, a mast with an ensign, a chart beacon with a split ring, a bell in a frame, a gold cup; each plinth carries a pair of small humstones (the R5 Magitech layer). The Collector carries your rarest hull at 1x on a pad east of the home rock, so with a capital ship it is large | owner: pending |
| `icon.res.{miner-pod,bell-crate,winter-stock,relic-specimen}.16` | 16 | candidate | a pod with a porthole and a lamp, a crate with a bell stencil, an ice-pale crate with rime, a comet vial with a violet shard | owner: pending |
| Dock Nine party lights | 3×3 lamps | candidate | six palette colours chasing along the booms, the arm, the pier and a garland on the bays' lip while Homecoming's party is on; small at 1x | owner: pending |
