# Magitech words: inventory (draft for owner review)

Ticket Magitech R4, part 1. Every player-facing string the Magitech retrofit touches, with the proposed text. **Nothing here is applied**: no content JSON, `src` text or voice file changed in this ticket. Canon behind the proposals: `bible-addendum.md` (same folder). Open decisions: `questions.md`.

How it was searched (2026-12-06, branch at a833062): every string value in `content/*.json` and `content/dialogues/*.json` (ids, sprite keys, flags and developer notes skipped), every string literal in `src/` outside tests, `index.html`, and PIP's voiced lines in `audio/voice/pip/lines.json`, for shield, quartz, crystal, heat, overheat, cool, power, reactor, core, lock-out, prism, resonance, Quor, emitter, projector, generator, coil, laser, phase, ion, plasma, EMP, tuning, hum, violet, lavender, magic, sigil, glyph and glow.

- **Strings found** in content with one of those words: 284 (189 on the core terms: shield, quartz, heat, power, reactor, core, lock-out, crystal, prism, resonance, Quor; 95 more on the wider terms). In `src/`: 265 matching lines, of which the player-facing text is in the src rows below; the rest are identifiers, comments, CSS and log-only messages.
- Rows below group several identical hits (the three Heat vents, 38 strings naming the comet core or the graveyard core, 15 voiced nodes naming guns) into one row each.

**Voiced** means a clip exists: every dialogue page (`audio/voice/clean/<file>.<node>[.pN].mp3`, record `audio/provenance/voice.m5-voice-03.md`) and every PIP line outside a conversation (`audio/voice/pip/lines.json`: tutorial and lesson cards, barks, news, boot). Mission text, codex, item and module text, sector notes, HUD words and toasts are not voiced. Changing a voiced line means re-rendering its clip in the same change (`.claude/rules/narrative.md`).

Proposed rule for voiced lines (the lead's): keep them unless a line is actively wrong. A line is **actively wrong** when it names something the player must find on screen (an item, building, module, the bar PIP reads) by a name that no longer exists there. A character saying "shields" for the mechanic in passing is old spacer usage under the addendum (§8) and is kept unless the owner says otherwise (question 4).

## Counts

| Priority | Rows | Of which voiced (clips) |
|---|---|---|
| (a) Must change | 97 | 14 |
| (b) Should change | 28 | 11 |
| (c) Leave as is | 33 | 7 |
| Total | 158 | 32 |

The voiced count for (c) is the rows tied to one clip; the grouped (c) rows cover more voiced lines (gun names, power cores, colony lessons, PIP's boot) that stay exactly as they are.

Re-voicing if the owner accepts the proposals as they stand: the **14 must** clips, plus the lesson.expedition card recommended in (b). Re-voicing everything in (b1) and (b2) as well: 25 clips. All renders are offline (Kokoro, no paid calls).

### Rows per file

| File | Strings found | Must | Should | Leave |
|---|---|---|---|---|
| `content/buildings.json` | 11 | 3 | 1 | 1 |
| `content/combat.json` | 7 | 4 |  | 1 |
| `content/dialogues (15 voiced nodes, 6 of them also listed above)` |  |  |  | 1 |
| `content/dialogues/achterberg-survey.json` | 1 |  |  | 1 |
| `content/dialogues/auntie-ool-procession-watch.json` | 4 |  |  |  |
| `content/dialogues/auntie-ool-route-call.json` | 1 |  |  |  |
| `content/dialogues/banda-crown-watch.json` | 2 | 2 |  |  |
| `content/dialogues/brrk-ember-run.json` | 2 |  |  | 2 |
| `content/dialogues/brrk-first-contact.json` | 4 |  |  |  |
| `content/dialogues/dory-stranded.json` | 4 |  |  | 1 |
| `content/dialogues/ink-in-a-cup-nursery.json` | 3 |  |  | 1 |
| `content/dialogues/ivo-hollow-17.json` | 1 |  |  |  |
| `content/dialogues/ivo-ore-crown.json` | 4 | 2 | 1 |  |
| `content/dialogues/ivo-pale-call.json` | 4 | 2 |  |  |
| `content/dialogues/ivo-pale-call.json, ivo-yard-call.json, brrk-first-contact.json, pip-chapter-six.json` |  |  |  | 1 |
| `content/dialogues/ivo-registered.json` | 1 |  |  | 1 |
| `content/dialogues/ivo-supply-call.json` | 2 |  |  |  |
| `content/dialogues/ivo-yard-call.json` | 1 |  |  |  |
| `content/dialogues/kade-armada.json` | 1 |  |  |  |
| `content/dialogues/kade-bypassed.json` | 1 |  |  |  |
| `content/dialogues/kade-crownbreaker.json` | 1 |  | 1 |  |
| `content/dialogues/kade-share-call.json` | 1 |  |  |  |
| `content/dialogues/mara-drift-lane.json` | 1 | 1 |  |  |
| `content/dialogues/mara-empty-rock.json` | 4 |  |  |  |
| `content/dialogues/mara-no-captain.json` | 4 |  | 4 |  |
| `content/dialogues/mara-prize.json` | 3 |  |  |  |
| `content/dialogues/nim-tave-core-tagged.json` | 2 |  |  |  |
| `content/dialogues/nim-tave-tail-field.json` | 5 |  |  |  |
| `content/dialogues/pip-chapter-six.json` | 1 |  |  |  |
| `content/dialogues/pip-comet.json` | 1 |  |  |  |
| `content/dialogues/pip-farwatch.json` | 1 | 1 |  |  |
| `content/dialogues/pip-pebble-mites.json` | 1 |  | 1 |  |
| `content/dialogues/prism-under-rain-vault.json` | 13 |  |  | 2 |
| `content/dialogues/quill-farwatch-lab.json` | 3 |  | 1 |  |
| `content/dialogues/quill-vault-call.json` | 1 |  |  |  |
| `content/dialogues/rill-lane-beacon.json` | 1 |  |  |  |
| `content/dialogues/rook-helix-gate.json` | 3 |  | 1 |  |
| `content/dialogues/rook-permit.json` | 1 |  |  |  |
| `content/dialogues/sorrel-harbourmaster.json` | 4 | 1 |  |  |
| `content/dialogues/tikk-ember-run.json` | 5 |  | 1 |  |
| `content/dialogues/tuesday-garden.json` | 1 |  |  |  |
| `content/enemies.json` | 13 | 4 | 2 | 1 |
| `content/enemies.json, content/fauna.json, content/hulls.json, content/missions.json` |  |  |  | 1 |
| `content/expeditions.json` | 7 | 2 |  |  |
| `content/factions.json` | 2 |  |  | 1 |
| `content/fauna.json` | 12 | 2 | 5 |  |
| `content/hulls.json` | 4 | 1 |  |  |
| `content/hulls.json, content/sectors.json` |  |  |  | 1 |
| `content/languages.json` | 1 |  |  |  |
| `content/missions.json` | 35 | 3 |  |  |
| `content/modules.json` | 17 | 9 |  | 1 |
| `content/monitors.json` | 7 |  |  |  |
| `content/portraits.json` | 2 |  |  |  |
| `content/recipes.json` | 5 | 1 |  |  |
| `content/resources.json` | 6 | 2 |  | 1 |
| `content/resources.json, recipes.json, pip-chapter-six, chapter 6 rewardText` |  |  |  | 1 |
| `content/scenarios.json` | 1 | 1 |  |  |
| `content/sectors.json` | 36 | 6 | 1 | 3 |
| `content/sectors.json, missions.json, expeditions.json, systems.json, dialogues` |  |  |  | 1 |
| `content/species.json` | 11 |  | 4 | 1 |
| `content/species.json, content/sectors.json, content/systems.json, content/monitors.json` |  |  |  | 1 |
| `content/systems.json` | 4 |  |  | 2 |
| `content/tutorial.json` | 9 | 2 | 1 | 1 |
| `content/vaults.json` | 1 |  |  |  |
| `index.html` | src |  | 1 |  |
| `src/application/chapter6-views.ts` | src | 2 |  |  |
| `src/application/combat-barks.ts` | src | 3 |  |  |
| `src/application/combat-clarity.ts` | src | 2 |  |  |
| `src/application/event-news.ts` | src | 2 |  | 1 |
| `src/application/falserock-views.ts` | src | 1 |  |  |
| `src/application/hud-views.ts` | src |  |  | 1 |
| `src/application/menu-views.ts` | src | 1 |  |  |
| `src/application/navigation.ts` | src | 1 |  |  |
| `src/application/save-codec.ts` | src |  | 1 |  |
| `src/application/selectors.ts` | src | 22 | 1 |  |
| `src/application/selectors.ts and src/ui/colony-sheet.ts` | src |  |  | 1 |
| `src/application/set-piece-toasts.ts` | src | 5 |  |  |
| `src/application/sim-view.ts` | src | 3 |  |  |
| `src/domain/boarding.ts` | src | 2 |  |  |
| `src/domain/commands.ts` | src | 1 |  |  |
| `src/domain/rock-looks.ts` | src |  | 1 |  |
| `src/domain/sim.ts, src/application/selectors.ts` | src |  |  | 1 |
| `src/domain/systems.ts` | src | 1 |  |  |
| `src/render/intro-script.ts and src/app/front-end.ts` | src |  |  | 1 |
| `src/ui/hub.ts` | src | 1 |  |  |
| `src/ui/hud.ts` | src | 1 |  |  |

Files with strings found and no row (portraits, vaults, languages, monitors' boot styles, several dialogues) hold only ids, expression names, place names or senses already covered by a grouped "leave" row.

## The words (one table, so every row uses the same ones)

| Old | New | Where | Note |
|---|---|---|---|
| shield, shields | ward (yours, one), wards (in general) | everywhere the mechanic is named | "Your ward", "its ward", "strips wards fast" |
| shield generator, emitter, projector | ward crystal | outages, boss wall, modules | the stone that casts the ward |
| shield wall / array / coil / booster; Helix shield frigate | ward wall / array / coil / booster; Helix ward frigate | names | ids unchanged |
| quartz, quartz crystal, [[QUARTZ]] | humstone, [[HUMSTONE]] | resource and every mention | id `resource.quartz-crystal` unchanged |
| heat (the bar's number) | ring | HUD, stats, codex thresholds | "Ring 40", "ring 5/s", "+15 ring" |
| overheated, overheat, lock-out | locked, lock | HUD, FIRE reason, stats | "LOCKED 3s" |
| cooling, cool down, heat recovered | settling, settle | stats, alerts, toasts | "settles 8/s", "let it settle" |
| reactor (the ship's) | core | fit refusals, PIP, laser Mk II | "power" stays the unit |
| heat (vents, hot rock, stars), coolant, colony reactors | unchanged | world and industry | the crystal also runs warm (addendum §5) |

## (a) Must change

### a1 Wards (shield)

| # | Location | Current | Proposed | Why | Voiced |
|---|---|---|---|---|---|
| M1 | `content/resources.json` resources[resource.shield-coil].name | Shield coil | Ward coil | Name: shield becomes ward (owner, 2026-12-06). | no |
| M2 | `content/recipes.json` recipes[recipe.shield-coil].name | Shield coil | Ward coil | Name: shield becomes ward (owner, 2026-12-06). Recipe and item keep one name. | no |
| M3 | `content/buildings.json` buildings[building.defence.shield-array].name | Shield array | Ward array | Name: shield becomes ward (owner, 2026-12-06). | no |
| M4 | `content/buildings.json` buildings[building.defence.shield-array].requires.lockedText | Needs a shield array plan: projector fields are licensed work | Needs a ward array plan: casting a ward over a rock is licensed work | Name: shield becomes ward (owner, 2026-12-06). Keeps the "X: Y is licensed work" pattern of the other locks. | no |
| M5 | `content/buildings.json` buildings[building.industry.assembler].description | A gantry of pick-and-place arms: wire and glass into circuits, crystal into optical lattice, and those into drone chassis, power cores and shield coils. | A gantry of pick-and-place arms: wire and glass into circuits, humstone into optical lattice, and those into drone chassis, power cores and ward coils. | Name: shield becomes ward (owner, 2026-12-06). Also names humstone, the lattice's real input (recipe.optical-lattice: 2 quartz-crystal + 1 glass). | no |
| M6 | `content/modules.json` modules[module.defence.shield-booster].name | Shield booster | Ward booster | Name: shield becomes ward (owner, 2026-12-06). | no |
| M7 | `content/modules.json` modules[module.defence.shield-booster].description | A second shield emitter: forty more points of shield before anything reaches the hull. | A second ward crystal in a steel clasp: forty more points of ward before anything reaches the hull. | Name: shield becomes ward (owner, 2026-12-06). Number checked: effects.shield.capacity 40. The clasp is the visual rule (crystals held in metal). | no |
| M8 | `content/modules.json` modules[module.weapon.autocannon-mk1].description | Union Works autocannon: two heavy rounds a second. Chews through hull plating, less good against shields. | Union Works autocannon: two heavy rounds a second. Chews through hull plating, less good against wards. | Name: shield becomes ward (owner, 2026-12-06). | no |
| M9 | `content/modules.json` modules[module.weapon.pulse-laser-mk1].description | Three pulses every two seconds, with longer reach; strips shields fast. Draws more power. | Three pulses every two seconds, with longer reach; strips wards fast. Draws more power. | Name: shield becomes ward (owner, 2026-12-06). | no |
| M10 | `content/modules.json` modules[module.weapon.ion-cannon-mk1].description | Strips shields and knocks out engines and guns while barely scratching the hull. The tool for taking ships, not wrecking them. | Strips wards and knocks out engines and guns while barely scratching the hull. The tool for taking ships, not wrecking them. | Name: shield becomes ward (owner, 2026-12-06). | no |
| M11 | `content/combat.json` damageTypes[kinetic].summary | Slugs and rails: chew through hull, weaker on shields. Armour plating resists it. | Slugs and rails: chew through hull, weaker on wards. Armour plating resists it. | Name: shield becomes ward (owner, 2026-12-06). | no |
| M12 | `content/combat.json` damageTypes[energy].summary | Lasers and plasma: strip shields fast. Helix shields resist it. | Lasers and plasma: strip wards fast. Helix wards resist it. | Name: shield becomes ward (owner, 2026-12-06). | no |
| M13 | `content/combat.json` damageTypes[ion].summary | Overloads shields and knocks systems out; barely scratches hull. | Overloads wards and knocks systems out; barely scratches hull. | Name: shield becomes ward (owner, 2026-12-06). | no |
| M14 | `content/enemies.json` enemies[enemy.red-wake.crownbreaker].description | The Red Wake's raider flagship: a Helix Leviathan taken off the Crown corridor, its eight gun mounts kept and its colours burned off. It screens with pickets, hides behind a shield wall and rams what will not move. | The Red Wake's raider flagship: a Helix Leviathan taken off the Crown corridor, its eight gun mounts kept and its colours burned off. It screens with pickets, hides behind a ward wall and rams what will not move. | Name: shield becomes ward (owner, 2026-12-06). | no |
| M15 | `content/enemies.json` enemies[enemy.red-wake.crownbreaker].boss.phases[shield-wall].name | Shield wall | Ward wall | Name: shield becomes ward (owner, 2026-12-06). Phase id `shield-wall` unchanged. | no |
| M16 | `content/enemies.json` enemies[enemy.helix.shield-frigate].name | Helix shield frigate | Helix ward frigate | Name: shield becomes ward (owner, 2026-12-06). | no |
| M17 | `content/enemies.json` enemies[enemy.helix.shield-frigate].description | A Bastion on picket duty: a slow wall of shield projectors with five gun batteries. Built to hold a corridor, not to chase anything out of it. It does not run, and it does not take terms. | A Bastion on picket duty: a slow wall of ward crystals with five gun batteries. Built to hold a corridor, not to chase anything out of it. It does not run, and it does not take terms. | Name: shield becomes ward (owner, 2026-12-06). | no |
| M18 | `content/hulls.json` hulls[hull.helix.bastion].description | Helix Forge defence frigate: a shield wall with five gun batteries and a forward shield projector. | Helix Forge defence frigate: a ward wall with five gun batteries and a ward crystal in the bow. | Name: shield becomes ward (owner, 2026-12-06). "five gun batteries" kept for tests/unit/hull-description-counts.test.ts. | no |
| M19 | `content/expeditions.json` bands[band.pale.tail-ice-north].description | A wall of tail ice falling south through the field. It burns shields and drags at thrust; fly the gaps or wait it out. | A wall of tail ice falling south through the field. It burns wards and drags at thrust; fly the gaps or wait it out. | Name: shield becomes ward (owner, 2026-12-06). | no |
| M20 | `content/missions.json` missions[mission.ch4.supply-line].rewardText | 8,000 Cr, a trade dock starter kit (your next dock is free; licence included) and the shield array plan | 8,000 Cr, a trade dock starter kit (your next dock is free; licence included) and the ward array plan | Name: shield becomes ward (owner, 2026-12-06). | no |
| M21 | `content/scenarios.json` defences[defence.kepler.crown-claim].description | The Crownbreaker's raiders come for the claim in three waves. Turrets and a shield array at the claim fight with you; the beacon has to stand. | The Crownbreaker's raiders come for the claim in three waves. Turrets and a ward array at the claim fight with you; the beacon has to stand. | Name: shield becomes ward (owner, 2026-12-06). | no |
| M22 | `content/tutorial.json` lessons[lesson.raider].detail (PIP card, "Why?") | Shields come back by themselves; hull needs a yard or a [[REPAIR KIT]].<br>If it goes badly, run for a station: raiders break off near a dock. | Your ward comes back by itself; hull needs a yard or a [[REPAIR KIT]].<br>If it goes badly, run for a station: raiders break off near a dock. | Name: shield becomes ward (owner, 2026-12-06). This is where the player first learns the bar's name, so the voiced line is actively wrong. Second line kept word for word. | yes: `pipcard.lesson-raider-why` |
| M23 | `src/application/combat-barks.ts` line 42, bark.shields-down.1 | Shields at zero, hull next. | Ward at zero, hull next. | Name: shield becomes ward (owner, 2026-12-06). PIP reports the bar by its name (card: everything is a measurement). | yes: `pipbark.shields-down-1` |
| M24 | `src/application/combat-barks.ts` line 43, bark.shields-down.2 | Shield reading: zero. | Ward reading: zero. | Name: shield becomes ward (owner, 2026-12-06). | yes: `pipbark.shields-down-2` |
| M25 | `src/application/combat-barks.ts` line 44, bark.shields-down.3 | Shields recharge once the shooting stops. | The ward rebuilds once the shooting stops. | Name: shield becomes ward (owner, 2026-12-06). "Rebuilds" is the ward's verb (it re-forms after the delay); same rule. | yes: `pipbark.shields-down-3` |
| M26 | `content/dialogues/banda-crown-watch.json` nodes.plan (Oriel Banda) | A [[SHIELD ARRAY]] plan, from the Union's works, licensed to you: a projector over a claim that takes part of every hit meant for what is under it. You will want it. | A [[WARD ARRAY]] plan, from the Union's works, licensed to you: a ward over a claim that takes part of every hit meant for what is under it. You will want it. | Name: shield becomes ward (owner, 2026-12-06). The [[ ]] mark names an item the player must find under its new name, so the voiced line is actively wrong. "a projector" becomes "a ward"; the rest word for word. | yes: `banda-crown-watch.plan` |
| M27 | `content/dialogues/banda-crown-watch.json` nodes.hold-warn (Oriel Banda) | Then understand what that means.<br>Three waves, coming for the beacon, not for you, unless you give them a reason.<br>[[DEFENCE TURRETS]] and a [[SHIELD ARRAY]] on the rock fight with you. | Then understand what that means.<br>Three waves, coming for the beacon, not for you, unless you give them a reason.<br>[[DEFENCE TURRETS]] and a [[WARD ARRAY]] on the rock fight with you. | Name: shield becomes ward (owner, 2026-12-06). The [[ ]] mark names an item the player must find under its new name, so the voiced line is actively wrong. | yes: `banda-crown-watch.hold-warn` |
| M28 | `content/dialogues/ivo-ore-crown.json` nodes.work (Ivo Serrat) | A [[SMELTER]], first. Nickel and ferrite plate in, alloy out, and alloy is what everything past this point is made of: trade docks, shield arrays, the big reactors.<br>Your licence covers it. Your rock at home can run one if you haul the nickel. Here, it would not need hauling. | A [[SMELTER]], first. Nickel and ferrite plate in, alloy out, and alloy is what everything past this point is made of: trade docks, ward arrays, the big reactors.<br>Your licence covers it. Your rock at home can run one if you haul the nickel. Here, it would not need hauling. | Name: shield becomes ward (owner, 2026-12-06). Names a building the player will look for in BUILD. "The big reactors" are colony fusion reactors and stay (question 7). | yes: `ivo-ore-crown.work` |
| M29 | `content/dialogues/ivo-ore-crown.json` nodes.kade (Ivo Serrat) | Oriel can light your claim beacon and call the miners in, if you mean to hold the claim; turrets and a shield array there will fight with you.<br>Whatever you do, don't drag it to the station. Crown Watch can't take a broadside. | Oriel can light your claim beacon and call the miners in, if you mean to hold the claim; turrets and a ward array there will fight with you.<br>Whatever you do, don't drag it to the station. Crown Watch can't take a broadside. | Name: shield becomes ward (owner, 2026-12-06). Names a building. | yes: `ivo-ore-crown.kade.p2` |
| M30 | `content/dialogues/ivo-pale-call.json` nodes.licence (Ivo Serrat) | Your [[ASSEMBLER]] licence: filed this morning, Union sponsor. An assembler on your claim makes circuits, lattice, power cores and shield coils. Feed it Pale's xenon and you have the parts of a ship.<br>Your yard authorization from the Crown wants a yard, and a yard wants cores. | Your [[ASSEMBLER]] licence: filed this morning, Union sponsor. An assembler on your claim makes circuits, lattice, power cores and ward coils. Feed it Pale's xenon and you have the parts of a ship.<br>Your yard authorization from the Crown wants a yard, and a yard wants cores. | Name: shield becomes ward (owner, 2026-12-06). Names an item. | yes: `ivo-pale-call.licence` |
| M31 | `content/dialogues/ivo-pale-call.json` nodes.else (Ivo Serrat) | Helix wants the xenon for its shield coils.<br>The Mutual wants the escort fees.<br>The Red Wake wants whatever you're carrying.<br>And the Choir wants everybody to come home, which in my experience is the hardest one to deliver. | Helix wants the xenon for its ward coils.<br>The Mutual wants the escort fees.<br>The Red Wake wants whatever you're carrying.<br>And the Choir wants everybody to come home, which in my experience is the hardest one to deliver. | Name: shield becomes ward (owner, 2026-12-06). Names an item. Joke on the last line kept word for word. | yes: `ivo-pale-call.else` |
| M32 | `content/dialogues/pip-farwatch.json` nodes.note (PIP) | Distress at Farwatch: logged. 12,000 Cr.<br>Four [[ADAPTIVE PLATES]] are in your first claim's storage.<br>The advanced lab plan is in your registry: 9,000 Cr, 20 [[ALLOY PLATES]] and 4 [[SHIELD COILS]] to build, and it draws 30 power. | Distress at Farwatch: logged. 12,000 Cr.<br>Four [[ADAPTIVE PLATES]] are in your first claim's storage.<br>The advanced lab plan is in your registry: 9,000 Cr, 20 [[ALLOY PLATES]] and 4 [[WARD COILS]] to build, and it draws 30 power. | Name: shield becomes ward (owner, 2026-12-06). The [[ ]] mark names an item the player must find under its new name, so the voiced line is actively wrong. | yes: `pip-farwatch.note` |
| M33 | `src/application/selectors.ts` line 189, hostile defence chip | Shields resist {types}  /  Plain shields | Ward resists {types}  /  Plain ward | Name: shield becomes ward (owner, 2026-12-06). | no |
| M34 | `src/application/selectors.ts` line 190, hostile defence chip | No shields | No ward | Name: shield becomes ward (owner, 2026-12-06). | no |
| M35 | `src/application/selectors.ts` line 378, target card detail |  · Shield {now}/{max} |  · Ward {now}/{max} | Name: shield becomes ward (owner, 2026-12-06). | no |
| M36 | `src/application/selectors.ts` line 782, gun line in the Workshop | ..., vs hull ×{h}, vs shields ×{s}, heat {n}/s | ..., vs hull ×{h}, vs wards ×{s}, ring {n}/s | Name: shield becomes ward (owner, 2026-12-06). Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M37 | `src/application/selectors.ts` line 788, module line | +{n} shield, recharge +{p}% | +{n} ward, recharge +{p}% | Name: shield becomes ward (owner, 2026-12-06). | no |
| M38 | `src/application/selectors.ts` line 813, fit change preview | shield {±n} | ward {±n} | Name: shield becomes ward (owner, 2026-12-06). | no |
| M39 | `src/application/selectors.ts` line 831, ship stats | Shield | Ward | Name: shield becomes ward (owner, 2026-12-06). | no |
| M40 | `src/application/selectors.ts` line 876, advanced stats | Shield recovery: No shield  /  {n}/s after {t} s without a hit | Ward recovery: No ward  /  {n}/s after {t} s without a hit | Name: shield becomes ward (owner, 2026-12-06). | no |
| M41 | `src/application/selectors.ts` line 1735, hull summary | Hull {h} · Shield {s} · Speed ... · Power {p} · Slots: ... | Hull {h} · Ward {s} · Speed ... · Power {p} · Slots: ... | Name: shield becomes ward (owner, 2026-12-06). | no |
| M42 | `src/application/selectors.ts` line 2238, boss bar (full / short) | SHIELD WALL: hits feed its generator (ion best) · {pct}%  /  SHIELD WALL {pct}% · ION BEST | WARD WALL: every hit rings its crystal (ion best) · {pct}%  /  WARD WALL {pct}% · ION BEST | Name: shield becomes ward (owner, 2026-12-06). The wall breaks the way your own crystal locks: rung too hard. Same meter, same rule. | no |
| M43 | `src/application/selectors.ts` line 2239, boss bar while down (full) | GENERATOR DOWN {s}s: its hull is open | WARD CRYSTAL DOWN {s}s: its hull is open | Name: shield becomes ward (owner, 2026-12-06). Short form "WALL DOWN {s}s · HULL OPEN" stays. | no |
| M44 | `src/application/menu-views.ts` line 158, Codex hull facts | Hull {h} · shield {s} | Hull {h} · ward {s} | Name: shield becomes ward (owner, 2026-12-06). | no |
| M45 | `src/ui/hub.ts` line 536, ship bar | Shield {v}/{max} | Ward {v}/{max} | Name: shield becomes ward (owner, 2026-12-06). | no |
| M46 | `src/ui/hud.ts` line 355, HUD vitals text (screen reader) | {ship}: hull {h}/{max} · shield {s}/{max} | {ship}: hull {h}/{max} · ward {s}/{max} | Name: shield becomes ward (owner, 2026-12-06). | no |
| M47 | `src/application/combat-clarity.ts` line 166, OUTAGE_WORDS.shields | SHIELD GENERATOR DOWN | WARD DOWN | Name: shield becomes ward (owner, 2026-12-06). Also shorter (the 2026-12-04 pass flagged it as the longest label, never seen on screen). | no |
| M48 | `src/application/combat-clarity.ts` line 172, OUTAGE_REASON.shields | Heavy hull damage tripped the shield generator. No recharge until it restarts. | Heavy hull damage knocked out your ward crystal. No recharge until it comes back. | Name: shield becomes ward (owner, 2026-12-06). | no |
| M49 | `src/application/set-piece-toasts.ts` line 24, defence zone toast | Defend {name}: enter the zone when you are ready. Turrets and a shield array there fight with you. | Defend {name}: enter the zone when you are ready. Turrets and a ward array there fight with you. | Name: shield becomes ward (owner, 2026-12-06). | no |
| M50 | `src/application/set-piece-toasts.ts` line 90, generator down toast (text / short) | Shield generator down: its hull is open for {s} s!  /  Generator down · hull open | Ward crystal down: its hull is open for {s} s!  /  Crystal down · hull open | Name: shield becomes ward (owner, 2026-12-06). | no |
| M51 | `src/application/set-piece-toasts.ts` line 92, wall back toast (text / short) | Its shield wall is back up: hits feed the generator again.  /  Shield wall back up | Its ward wall is back up: every hit rings its crystal again.  /  Ward wall back up | Name: shield becomes ward (owner, 2026-12-06). | no |
| M52 | `src/application/set-piece-toasts.ts` line 101, ice band toast | In the band: it burns shields and drags at thrust. Steer for a lane or out of its path. | In the band: it burns your ward and drags at thrust. Steer for a lane or out of its path. | Name: shield becomes ward (owner, 2026-12-06). | no |
| M53 | `src/application/event-news.ts` line 149, heat vent toast | Shields burning. Get clear of the {heat vent}. | Ward burning. Get clear of the {heat vent}. | Name: shield becomes ward (owner, 2026-12-06). The vent keeps its name (world heat, question 3). | no |
| M54 | `src/application/event-news.ts` line 219, boarding broken | Boarding link broken: its shields came back. | Boarding link broken: its ward came back. | Name: shield becomes ward (owner, 2026-12-06). | no |
| M55 | `src/application/navigation.ts` line 108, hazard note on the chart | Burns {n} shield or hull a second inside | Burns {n} ward or hull a second inside | Name: shield becomes ward (owner, 2026-12-06). | no |
| M56 | `src/domain/boarding.ts` line 90, boarding refusal | Knock its shields down first | Knock its ward down first | Name: shield becomes ward (owner, 2026-12-06). In src/domain: words only (question 13). | no |
| M57 | `src/domain/boarding.ts` line 201, terms refusal | Not beaten yet: knock its shields down, then disable it or bring its hull under a quarter | Not beaten yet: knock its ward down, then disable it or bring its hull under a quarter | Name: shield becomes ward (owner, 2026-12-06). In src/domain: words only (question 13). | no |
| M58 | `src/application/sim-view.ts` line 166, sim card | Shield damage taken | Ward damage taken | Name: shield becomes ward (owner, 2026-12-06). | no |

### a2 Humstone (quartz crystal)

| # | Location | Current | Proposed | Why | Voiced |
|---|---|---|---|---|---|
| M59 | `content/resources.json` resources[resource.quartz-crystal].name | Quartz crystal | Humstone | Name: quartz crystal is humstone (owner, 2026-12-06; id unchanged). Every {resource} token, market row and contract brief follows from this one field. | no |
| M60 | `content/sectors.json` sectors[sector.drift.glass-shoal].description | A shallow of crystal-bearing rock under a red static nebula. Quartz grows out of the stone in clusters that catch the cold star; carbon reefs lie black between them. Easy to get lost in the glare, and easier to hide. | A shallow of crystal-bearing rock under a red static nebula. Humstone grows out of the stone in clusters that catch the cold star; carbon reefs lie black between them. Easy to get lost in the glare, and easier to hide. | Name: quartz crystal is humstone (owner, 2026-12-06; id unchanged). | no |
| M61 | `content/sectors.json` sectors[sector.drift.glass-shoal].resourcesNote | Quartz crystal and carbon everywhere; the Shoal itself is rich in quartz, the Soot Reef in carbon. | Humstone and carbon everywhere; the Shoal itself is rich in humstone, the Soot Reef in carbon. | Name: quartz crystal is humstone (owner, 2026-12-06; id unchanged). | no |
| M62 | `content/sectors.json` sectors[sector.drift.freeport].resourcesNote | Thin carbon and silicate. Carbon, quartz and salvage plate sell cheap here; water, coolant and copper sell dear. | Thin carbon and silicate. Carbon, humstone and salvage plate sell cheap here; water, coolant and copper sell dear. | Name: quartz crystal is humstone (owner, 2026-12-06; id unchanged). | no |
| M63 | `content/sectors.json` sectors[sector.kepler.helix-gate].resourcesNote | Thin nickel and ferrite. Helix buys copper, carbon, quartz, glass and plate dear; nickel sells cheap here and alloy plate is on the restricted list. | Thin nickel and ferrite. Helix buys copper, carbon, humstone, glass and plate dear; nickel sells cheap here and alloy plate is on the restricted list. | Name: quartz crystal is humstone (owner, 2026-12-06; id unchanged). | no |
| M64 | `content/sectors.json` sectors[sector.drift.broken-armada].landmarks[landmark.escort-brevity].description | A Combine escort with its sensor mast snapped off. The targeting optics were quartz; most of them are still in their frames. | A Combine escort with its sensor mast snapped off. The targeting optics were humstone; most of them are still in their frames. | Name: quartz crystal is humstone (owner, 2026-12-06; id unchanged). Salvage yields resource.quartz-crystal 6, so the line still tells the player what is inside. | no |
| M65 | `content/sectors.json` sectors[sector.drift.glass-shoal].landmarks[landmark.clearwater].description | A Union dredger that cut quartz until its own canopy frosted over with it. The crew got out; the hopper did not. | A Union dredger that cut humstone until its own canopy frosted over with it. The crew got out; the hopper did not. | Name: quartz crystal is humstone (owner, 2026-12-06; id unchanged). Joke kept. | no |
| M66 | `content/dialogues/sorrel-harbourmaster.json` nodes.trade (Sorrel Vane) | [[CARBON]], [[QUARTZ]] and [[FERRITE PLATES]] are cheap here; the Armada keeps giving them up. Cinder and Dock Nine pay well for all three. | [[CARBON]], [[HUMSTONE]] and [[FERRITE PLATES]] are cheap here; the Armada keeps giving them up. Cinder and Dock Nine pay well for all three. | Name: quartz crystal is humstone (owner, 2026-12-06; id unchanged). The [[ ]] mark names an item the player must find under its new name, so the voiced line is actively wrong. | yes: `sorrel-harbourmaster.trade` |
| M67 | `content/dialogues/mara-drift-lane.json` nodes.bring (Mara Venn) | Drift carbon and quartz go for nothing over there and fetch real money in Cinder and at Dock Nine.<br>Mind the brokers: the Freeport takes a slice of every trade. | Drift carbon and humstone go for nothing over there and fetch real money in Cinder and at Dock Nine.<br>Mind the brokers: the Freeport takes a slice of every trade. | Name: quartz crystal is humstone (owner, 2026-12-06; id unchanged). Names a good the player must find in the Market under its new name. | yes: `mara-drift-lane.bring.p2` |

### a3 Ring, lock and settle (heat)

| # | Location | Current | Proposed | Why | Voiced |
|---|---|---|---|---|---|
| M68 | `src/application/selectors.ts` line 82, HUD heat label | Heat {n}  /  Heat {n} · guns {p}% | Ring {n}  /  Ring {n} · guns {p}% | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). The word on the bar (question 2). | no |
| M69 | `src/application/selectors.ts` line 80, HUD lock-out label | OVERHEATED {s}s | LOCKED {s}s | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M70 | `src/application/selectors.ts` line 391, FIRE reason while locked | Guns locked: overheated, cooling down | Guns locked: the crystal is settling | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M71 | `src/domain/systems.ts` line 130, refusal | Overheated: wait for the heat to fall | Crystal locked: wait for it to settle | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). In src/domain: words only (question 13). | no |
| M72 | `src/application/selectors.ts` line 180, PHASE button reason | {s} s of evasion, +{n} heat | {s} s of evasion, +{n} ring | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M73 | `src/application/selectors.ts` line 777, cutter line | mines {r}/s, heat {n}/s | mines {r}/s, ring {n}/s | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M74 | `src/application/selectors.ts` line 795, module line | cooling +{n}/s | settling +{n}/s | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M75 | `src/application/selectors.ts` line 796, phase module line | {s} s evasion, {c} s recharge, +{n} heat | {s} s evasion, {c} s recharge, +{n} ring | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M76 | `src/application/selectors.ts` line 822, fit change preview | cooling {±n}/s | settling {±n}/s | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M77 | `src/application/selectors.ts` line 861, advanced stats row | Heat: guns {g}/s, cutters {m}/s · cooling {a}/s in use, {i}/s idle | Ring: guns {g}/s, cutters {m}/s · settles {a}/s in use, {i}/s idle | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M78 | `src/application/selectors.ts` line 863, advanced stats row | Overheat: No guns fitted / All guns together never overheat / All guns firing: {soft} heat (guns at {p}%) in {t} s, locked {l} s at {max} | Lock: No guns fitted / All guns together never lock / All guns firing: {soft} ring (guns at {p}%) in {t} s, locked {l} s at {max} | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M79 | `src/application/selectors.ts` line 881, advanced stats row | Phase screen: {s} s of evasion, {c} s recharge, +{n} heat | Phase screen: {s} s of evasion, {c} s recharge, +{n} ring | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M80 | `src/application/sim-view.ts` line 171, sim card | Peak heat | Peak ring | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M81 | `src/application/sim-view.ts` line 172, sim card | Heat lock-out | Crystal locked | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). Value stays "{n} s". | no |
| M82 | `src/application/chapter6-views.ts` line 56, creature temper | drawn to heat over {n} | drawn to a ring over {n} | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). The number is the bar's, so the bar's word must be used. | no |
| M83 | `src/application/chapter6-views.ts` line 61, roused alert | ROUSED by your heat: cool down or leave | ROUSED by your ring: let it settle or leave | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M84 | `src/application/falserock-views.ts` line 45, roused alert | ROUSED by your heat: cool down or leave | ROUSED by your ring: let it settle or leave | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M85 | `src/application/set-piece-toasts.ts` line 117, coolant toast | Coolant vented: the overheat is gone. | Coolant vented: the crystal settles. | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M86 | `content/modules.json` modules[module.defence.thermal-sink].name | Thermal sink | Crystal damper | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). (question 14). | no |
| M87 | `content/modules.json` modules[module.defence.thermal-sink].description | Radiator fins and a coolant loop: sheds 8 more heat a second, so guns and cutters run longer before they lock. | Damping clamps and a coolant loop: settles 8 more ring a second, so guns and cutters run longer before they lock. | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). Number checked: effects.cooling 8. | no |
| M88 | `content/modules.json` modules[module.defence.phase-screen].description | Tap PHASE and the ship slips half out of phase for 3 s: incoming fire and missiles pass through. Costs 15 heat; 25 s to recharge. | Tap PHASE and the ship slips half out of phase for 3 s: incoming fire and missiles pass through. Costs 15 ring; 25 s to recharge. | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). Numbers checked: phase seconds 3, heat 15, cooldownSeconds 25. The rest already reads as magic and stays. | no |
| M89 | `content/combat.json` editions.heavy.line | Heavy-Duty edition: 15% more effect, 20% more draw, heat and mass. | Heavy-Duty edition: 15% more effect, 20% more draw, ring and mass. | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M90 | `content/expeditions.json` expeditions[expedition.great-haul].manifest[coolant].text | Coolant: each unit vents an overheat in the tail | Coolant: each unit settles a locked crystal in the tail | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M91 | `content/missions.json` missions[mission.ch5.tail-of-the-giant].stages[launch].objectives[coolant].text | Take 10 coolant aboard before launch (advised: each unit vents an overheat) | Take 10 coolant aboard before launch (advised: each unit settles a locked crystal) | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). | no |
| M92 | `content/missions.json` missions[mission.ch6.farwatch-distress].summary | Farwatch Lab lost its reef probe, and Nacre's creatures have been restless ever since. Dr. Lian Quill wants a pilot who scans before cutting: read three kinds of creature, learn what draws them (heat) and how they defend themselves, and bring the probe home. | Farwatch Lab lost its reef probe, and Nacre's creatures have been restless ever since. Dr. Lian Quill wants a pilot who scans before cutting: read three kinds of creature, learn what draws them (a ringing hull) and how they defend themselves, and bring the probe home. | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). 47 words, under the 50-word summary limit. | no |
| M93 | `content/fauna.json` catalogue[codex.shardling].heat | Blind, but feels heat: a hull running above 40 draws the school from 650 units. | Blind, but feels a ringing crystal: a hull ringing above 40 draws the school from 650 units. | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). Numbers checked: enemies.json atHeat 40, range 650. | no |
| M94 | `content/fauna.json` catalogue[codex.lurker].heat | Wakes to a mining beam, or a ship lingering beside it. Then it goes for engines running above 35 heat. | Wakes to a mining beam, or a ship lingering beside it. Then it goes for any ship ringing above 35. | Heat term: the bar is the ring; overheating is the crystal locking until it settles (owner, 2026-12-06). Number checked: atHeat 35. | no |

### a4 The core (ship reactor)

| # | Location | Current | Proposed | Why | Voiced |
|---|---|---|---|---|---|
| M95 | `content/modules.json` modules[module.mining.laser-mk2].description | Hotter focus, half again the extraction rate, and a bigger bite of the reactor. | Hotter focus, half again the extraction rate, and a bigger bite of the core. | Ship power is the humstone core (owner, 2026-12-06); "power" stays the unit of draw. "Hotter focus" stays: the laser is tech. | no |
| M96 | `content/tutorial.json` lessons[lesson.extra-spots].detail (PIP card, "Why?") | An opened spot stays with this ship. Each new one costs half as much again as the last.<br>Anything fitted there draws power. The reactor has been informed. | An opened spot stays with this ship. Each new one costs half as much again as the last.<br>Anything fitted there draws power. The core has been informed. | Ship power is the humstone core (owner, 2026-12-06); "power" stays the unit of draw. PIP names a part the ship no longer has, so the voiced line is wrong; the joke survives one word lighter. | yes: `pipcard.lesson-extra-spots-why` |
| M97 | `src/domain/commands.ts` line 1087, fit refusal | needs {u} power, reactor supplies {b} | needs {u} power, the core gives {b} | Ship power is the humstone core (owner, 2026-12-06); "power" stays the unit of draw. In src/domain: words only (question 13). | no |

## (b) Should change

### b1 Voiced lines that say "shields" as a word for the mechanic (keep, unless the owner wants every clip re-voiced: question 4)

| # | Location | Current | Proposed | Why | Voiced |
|---|---|---|---|---|---|
| S1 | `content/dialogues/mara-no-captain.json` nodes.ways (Mara Venn) | Three ways.<br>Knock its shields down, put its engines out and board it. You'll want a [[BOARDING POD]]; the Freeport sells them.<br>Or beat it and offer its crew [[TERMS]]: fifteen hundred and a lift home, and they'll walk. | Three ways.<br>Knock its ward down, put its engines out and board it. You'll want a [[BOARDING POD]]; the Freeport sells them.<br>Or beat it and offer its crew [[TERMS]]: fifteen hundred and a lift home, and they'll walk. | Proposed only if re-voiced. Mara is a working spacer: "shields" reads as the old word, and the player sees WARD 0 on the card beside it. Recommend keep. | yes: `mara-no-captain.ways` |
| S2 | `content/dialogues/mara-no-captain.json` nodes.loaner (Mara Venn) | I'd take it without getting shot.<br>Here: my spare [[ION CANNON]]. It strips shields and puts out engines and guns without breaking the hull, which matters when you want to keep the hull.<br>Fit it in place of something you love less. It's a loan. | I'd take it without getting shot.<br>Here: my spare [[ION CANNON]]. It strips wards and puts out engines and guns without breaking the hull, which matters when you want to keep the hull.<br>Fit it in place of something you love less. It's a loan. | As above. Recommend keep. | yes: `mara-no-captain.loaner` |
| S3 | `content/dialogues/mara-no-captain.json` nodes.terms (Mara Venn) | Then you still have to make them want to stop. A crew takes [[TERMS]] when its shields are down and its engines are out, or when it's under a quarter hull. | Then you still have to make them want to stop. A crew takes [[TERMS]] when its ward is down and its engines are out, or when it's under a quarter hull. | As above. Recommend keep: the refusal toast on screen will say "ward" (boarding.ts line 201). | yes: `mara-no-captain.terms` |
| S4 | `content/dialogues/mara-no-captain.json` nodes.waiting (Mara Venn) | The Jackal's still out there. Shields first, then engines. If it comes to terms, they want fifteen hundred.<br>If you'd rather not shoot anything today, the Dazzle's in the east of the Shoal and the tug fee is two-fifty. | The Jackal's still out there. Ward first, then engines. If it comes to terms, they want fifteen hundred.<br>If you'd rather not shoot anything today, the Dazzle's in the east of the Shoal and the tug fee is two-fifty. | As above. Recommend keep. | yes: `mara-no-captain.waiting` |
| S5 | `content/dialogues/tikk-ember-run.json` nodes.heat (Tikk-of-Two) | Hot enough to strip your shields, then your hull.<br>Fly in, count to five, fly out.<br>If you count slower than that, the Mutual's tow will find you, and the Mutual's tow sends an invoice. | Hot enough to strip your ward, then your hull.<br>Fly in, count to five, fly out.<br>If you count slower than that, the Mutual's tow will find you, and the Mutual's tow sends an invoice. | Tikk counts costs, not crystals; "shields" is his old word. Recommend keep. Joke (the tow invoice) untouched either way. | yes: `tikk-ember-run.heat` |
| S6 | `content/dialogues/kade-crownbreaker.json` nodes.fight-warn (Captain Kade) | She screens with two pickets,<br>hides behind a shield wall when she is hurt,<br>and the ram is not decorative. | She screens with two pickets,<br>hides behind a ward wall when she is hurt,<br>and the ram is not decorative. | The phase is named "Ward wall" on screen; Kade saying "shield wall" is understandable. Recommend keep. | yes: `kade-crownbreaker.fight-warn.p2` |
| S7 | `content/dialogues/rook-helix-gate.json` nodes.ship (Director Sable Rook) | Slowly.<br>It was built to survive fleets… and you are one captain.<br>Its generator throws a shield wall when it is hurt, and ion fire overloads a generator fastest. | Slowly.<br>It was built to survive fleets… and you are one captain.<br>Its ward crystal throws a ward wall when it is hurt, and ion fire overloads the crystal fastest. | Rook signed the design: a Helix director would use the current word. If any voiced "shield" line is re-voiced, this is the first. Pauses kept. | yes: `rook-helix-gate.ship` |
| S8 | `content/dialogues/ivo-ore-crown.json` nodes.kade-options (Ivo Serrat) | Fight it: it's slow, it rams, and it hides behind a shield wall when it's hurt; ion fire breaks the wall fastest.<br>Hold the claim: three waves of its crews against your beacon. | Fight it: it's slow, it rams, and it hides behind a ward wall when it's hurt; ion fire breaks the wall fastest.<br>Hold the claim: three waves of its crews against your beacon. | Ivo files things by their names; second choice after Rook if re-voicing. Recommend keep otherwise. | yes: `ivo-ore-crown.kade-options` |

### b2 Voiced lines where "heat" still holds under the canon (a ringing crystal runs warm)

| # | Location | Current | Proposed | Why | Voiced |
|---|---|---|---|---|---|
| S9 | `content/dialogues/quill-farwatch-lab.json` nodes.creatures (Dr. Lian Quill) | Three kinds near the Lab.<br>Shardlings school on the shoal east of here: blind, but they feel heat, so a hot hull draws them.<br>Spore rays guard the spawning reef to the south-east; their spores cling, burn and foul a scanner.<br>Crawlers graze under shells that turn lasers. | Three kinds near the Lab.<br>Shardlings school on the shoal east of here: blind, but they feel a ringing hull, so a loud crystal draws them.<br>Spore rays guard the spawning reef to the south-east; their spores cling, burn and foul a scanner.<br>Crawlers graze under shells that turn lasers. | Proposed only if re-voiced. Under the addendum's canon a ringing crystal runs hot, so "a hot hull" is still true. Recommend keep; the codex line beside it gives the number in ring. | yes: `quill-farwatch-lab.creatures` |
| S10 | `content/dialogues/pip-pebble-mites.json` nodes.note (PIP) | We have passengers. Pebble mites: the gravel back there was not gravel.<br>They are drinking our heat. Each one costs about an eighth of our speed. | We have passengers. Pebble mites: the gravel back there was not gravel.<br>They are drinking our ring. Each one costs about an eighth of our speed. | PIP's line is a joke about passengers; "heat" is true (the mites drink the warmth, and the ring with it). Recommend keep. | yes: `pip-pebble-mites.note` |
| S11 | `content/tutorial.json` lessons[lesson.expedition].detail (PIP card, "Why?") | Required lines must read [[READY]].<br>Advised ones are your call: [[COOLANT]] vents an overheat, an escort takes fire for you.<br>The clock only counts time you spend out in the expedition's sectors. | Required lines must read [[READY]].<br>Advised ones are your call: [[COOLANT]] settles a locked crystal, an escort takes fire for you.<br>The clock only counts time you spend out in the expedition's sectors. | A teaching line for the one thing coolant does; the HUD will never say "overheat" again. The one voiced heat line worth re-voicing. | yes: `pipcard.lesson-expedition-why` |

### b3 Unvoiced descriptions of things that are now crystal work

| # | Location | Current | Proposed | Why | Voiced |
|---|---|---|---|---|---|
| S12 | `content/buildings.json` buildings[building.defence.shield-array].description | Three projector vanes throw a field over the rock. While powered, ships inside it take 40% less damage from raiders. | Three humstone vanes throw a ward over the rock. While powered, ships inside it take 40% less damage from raiders. | Was tech; now a cast ward. Number checked: reductionPermille 400. | no |
| S13 | `src/application/selectors.ts` line 1216, colony building status | Field up · raiders do {p}% less damage within {r} | Ward up · raiders do {p}% less damage within {r} | Matches the building's new name. | no |
| S14 | `content/species.json` species[species.quor].description | Silicon crystalline people with shifting inner light. A Quor greets you by how your hull rings, and believes the ring over anything you say. | Silicon crystalline people with shifting inner light. The Quor first taught the Reach to tune humstone. A Quor greets you by how your hull rings, and believes the ring over anything you say. | Owner decision: the Quor taught crystal tuning. One plain sentence, layer D; told straight (cards-codex.md:9). The existing joke is kept word for word. | no |
| S15 | `content/species.json` species[species.shardling].description | Small glassy Nacre fauna, blind and drawn to heat. | Small glassy Nacre fauna, blind and drawn to a ringing hull. | Glass animals that feel a ring: the codex and the alert say ring. | no |
| S16 | `content/species.json` species[species.shardling].scan | Creature: a shardling. An animal, not a person; it swarms toward hot engines and hot beams. | Creature: a shardling. An animal, not a person; it swarms toward a ringing hull. | As above. | no |
| S17 | `content/species.json` species[species.pebble-mite].scan | Creature: pebble mites. Animals, not people. They latch on for heat and let go when they are full. | Creature: pebble mites. Animals, not people. They latch on to drink your ring and let go when they are full. | They lower the bar (src/domain/falserocks.ts line 351); say so in the bar's word. | no |
| S18 | `content/enemies.json` enemies[enemy.fauna.shardling].description | A hand-sized glass swimmer that schools in the reef. It cannot see; it feels heat. A hot hull draws the whole school. | A hand-sized glass swimmer that schools in the reef. It cannot see; it feels a ringing crystal. A ringing hull draws the whole school. | As above. | no |
| S19 | `content/enemies.json` enemies[enemy.fauna.pebble-mite].description | A pebble of iron stone that splits open and walks. Pebble mites lie in gravel scatters, latch on to a passing hull and drink its heat until they are full. | A pebble of iron stone that splits open and walks. Pebble mites lie in gravel scatters, latch on to a passing hull and drink its ring until they are full. | As above. | no |
| S20 | `content/fauna.json` catalogue[codex.pebble-mite].heat | Woken by a ship flying through their gravel. Each one latched on drinks heat and costs about an eighth of your speed. | Woken by a ship flying through their gravel. Each one latched on drinks your ring and costs about an eighth of your speed. | Codex fact under the heat icon (menu-views.ts line 187): the bar's word. | no |
| S21 | `content/fauna.json` catalogue[codex.spore-ray].heat | Ignores heat; defends the reef itself within about 650 units. | Ignores your ring; defends the reef itself within about 650 units. | Same field, same word. | no |
| S22 | `content/fauna.json` catalogue[codex.armored-crawler].heat | Indifferent to heat. | Indifferent to your ring. | Same field. | no |
| S23 | `content/fauna.json` catalogue[codex.false-moon].heat | Indifferent to heat. Woken by a second cut or by drones on its shell; swats anything within 420 of where it lay. | Indifferent to your ring. Woken by a second cut or by drones on its shell; swats anything within 420 of where it lay. | Same field. | no |
| S24 | `content/fauna.json` catalogue[codex.glassmother].heat | Answers resonance, not heat: the Meridian beacons around its nest keep it in a frenzy. | Answers the beacons' resonance, not your ring: the Meridian beacons around its nest keep it in a frenzy. | Same field. Kept the existing "X, not Y" shape (surgical); it is a fact, not a cadence. | no |
| S25 | `content/sectors.json` sectors[sector.nacre.silent-vault].resourcesNote | Relic-bearing rock (relic fragments, slow to cut) in the Rubble and under the Fallen Spire; silicate, carbon and crystal. No station: sell at Farwatch Lab. | Relic-bearing rock (relic fragments, slow to cut) in the Rubble and under the Fallen Spire; silicate, carbon and humstone. No station: sell at Farwatch Lab. | "Crystal" here means the resource (sector rocks include quartz-crystal); name it. | no |
| S26 | `src/domain/rock-looks.ts` line 86, FAMILY_MARK['asteroid.quartz'] (Codex, Rocks page) | Indigo stone with violet crystal prisms breaking out of it. | Indigo stone with violet humstone breaking out of it. | The Rocks page pairs the look with the resource. In src/domain: words only (question 13). | no |
| S27 | `src/application/save-codec.ts` line 1093, save import refusal | the fit of your {ship} exceeds its reactor | the fit of your {ship} draws more than its core gives | Ship power is the humstone core (owner, 2026-12-06); "power" stays the unit of draw. Seen only on a bad save import. | no |
| S28 | `index.html` line 19 #hull-text and line 21 #heat-label (screen-reader placeholders) | Hull 0 · Shield 0  /  Heat 0 | Hull 0 · Ward 0  /  Ring 0 | Overwritten at the first frame; changed so a screen reader never hears the old words. | no |

## (c) Leave as is

### c1 Already Magitech: keep word for word

| # | Location | Current | Proposed | Why | Voiced |
|---|---|---|---|---|---|
| L1 | `content/dialogues/prism-under-rain-vault.json` nodes.meet (Prism-Under-Rain) | Ah. A ship, ringing at a low and anxious pitch. I am Prism-Under-Rain. I mine the rubble here for relic stone, which reads like old poetry with the vowels taken out. | (unchanged) | Prism hears the ship ring: exactly the new canon. | yes: `prism-under-rain-vault.meet` |
| L2 | `content/dialogues/prism-under-rain-vault.json` nodes.order (Prism-Under-Rain) | Your scanner can. [[SCAN]] a console and it reads where its glyph falls.<br>Guess wrong and the vault shouts: every console goes dark, the sentries wake again and your hull rings. | (unchanged) | "your hull rings": fits ringing. | yes: `prism-under-rain-vault.order` |
| L3 | `content/dialogues/achterberg-survey.json` nodes.crownbreaker (Pell Achterberg) | That's a Leviathan. HX-L series; I can tell from the drive, because the third harmonic is flat. Somebody rebuilt the reactor without a Helix tuning kit. | (unchanged) | A flat third harmonic and a Helix tuning kit: reads as crystal tuning already, and explains why the Red Wake's magic is off-colour (addendum §6). Its "reactor" is a big ship's plant; tech still exists. | yes: `achterberg-survey.crownbreaker` |
| L4 | `content/sectors.json` sectors[sector.drift.glass-shoal].landmarks[landmark.tuning-fork].description | A Quor prospector rung so long by the crystals round it that it shattered in sympathy. It still hums, a little flat. | (unchanged) | Quor bell-ship and humming crystal: on canon. | no |
| L5 | `content/sectors.json` sectors[sector.drift.glass-shoal].landmarks[landmark.overtone].description | A Quor bell-ship that came looking for the Tuning Fork and found the same note. It still hums when the Shoal turns. | (unchanged) | As above. | no |
| L6 | `content/species.json` species[species.quor].scan | Person: Quor. The crystal is a body, and the resonance on the band is talk. | (unchanged) | On canon. | no |
| L7 | `content/enemies.json` enemies[enemy.creature.glassmother].boss.phases[shatter].telegraph | RESONANCE PEAK: get beyond 170 now | (unchanged) | Resonance already. | no |
| L8 | `src/application/hud-views.ts` line 343, STATUS_WORDS.ringing | Ringing now | (unchanged) | The Glassmother's nodules. Shares the word with the ring bar; context (a creature card) keeps them apart. | no |

### c2 World heat, colony power and other tech that stays tech

| # | Location | Current | Proposed | Why | Voiced |
|---|---|---|---|---|---|
| L9 | `content/sectors.json` sectors[sector.cinder.ember-ring].hazards[*].name (3) | Heat vent | (unchanged) | Physical heat in the world (question 3). | no |
| L10 | `content/systems.json` systems[system.cinder].description | Copper and heat: a red star, slag fields and a busy foundry exchange. | (unchanged) | World heat. | no |
| L11 | `content/dialogues/ivo-registered.json` nodes.cinder (Ivo Serrat) | Copper, Klykk traders who haggle in clicks, and heat vents that cook careless hulls.<br>Buy a [[FUEL CELL]] before you go: the lane burns one per jump. The gate is in Shale Belt. | (unchanged) | World heat. Voiced. | yes: `ivo-registered.cinder` |
| L12 | `content/dialogues/brrk-ember-run.json` nodes.job (Brrk-of-Seven) | This cycle's copper parked itself on a heat vent and became soup.<br>He needs eighty [[COPPER ORE]], or someone brave enough to chart the vents so it never happens again. | (unchanged) | World heat. Voiced. | yes: `brrk-ember-run.job.p2` |
| L13 | `content/dialogues/brrk-ember-run.json` nodes.brave (Brrk-of-Seven) | Bring [[COOLANT]], Contractor; it is cheaper than courage. | (unchanged) | Coolant stays coolant. Voiced. | yes: `brrk-ember-run.brave.p2` |
| L14 | `content/dialogues/dory-stranded.json` nodes.plea (Dory Kask) | Dory Kask, on the Good Enough, which right now isn't.<br>My coolant loop cooked through on the vent rim.<br>I can limp out cold, but only if I dump the ore pod, and that's thirty copper and a week of my life.<br>Ten units of [[COOLANT]] and I keep both. | (unchanged) | A hauler's coolant loop: tech. Voiced. | yes: `dory-stranded.plea` |
| L15 | `content/resources.json` resources[resource.power-core].name / recipes[recipe.power-core].name | Power core | (unchanged, question 5) | Made of circuits, alloy and xenon, no humstone; said in 5 voiced Ivo/PIP/Brrk lines. | no |
| L16 | `content/buildings.json` building.power.solar-array, building.power.fusion-reactor (names, descriptions, lockedText) | Solar array / Fusion reactor / "Sixty units of power..." | (unchanged, question 7) | Colony power is industry; Tessel reactor engineering is canon (masterplan line 1210 table). | no |
| L17 | `content/tutorial.json` lessons build, recipe, second-claim, trade-dock, fusion (text and detail) | "Machines need power: a [[SOLAR ARRAY]] first." and four more | (unchanged) | Colony power. Voiced. | no |
| L18 | `src/application/selectors.ts and src/ui/colony-sheet.ts` colony power lines 1194-1240, 1400, 1515-1525, 1658 | Power deficit / Unpowered / Supplying {n} power ... | (unchanged) | Colony power. | no |
| L19 | `src/application/event-news.ts` line 273 | {Reactor} dark at {rock}: out of {fuel}s. | (unchanged) | Colony fusion reactor. | no |
| L20 | `src/domain/sim.ts, src/application/selectors.ts` sim.ts line 150, selectors.ts lines 835, 883, 913 | Power deficit: needs {u}/{b}  /  Power {u}/{b}  /  Power: {u} of {b} (static draw) | (unchanged, question 6) | "Power" stays the unit the core supplies. | no |
| L21 | `src/render/intro-script.ts and src/app/front-end.ts` scene.intro.06-pip; PIP_BOOT_LINES | Emergency power. Hello. I am PIP.  /  EMERGENCY POWER ······ ON | (unchanged) | PIP on emergency power is his card's limitation. Voiced (pipboot.hello). | no |
| L22 | `content/modules.json` module names: Cutting laser Mk I/II, Pulse laser Mk I, Ion cannon Mk I, Plasma lance Mk I, Thruster tuning kit, Phase screen | (names) | (unchanged, question 8) | Guns stay guns; the conjured triangle carries the magic. PHASE is a button. | no |
| L23 | `content/combat.json` damageTypes[*].name / short | Kinetic, Energy, Ion, Explosive / NRG, ION ... | (unchanged, question 8) | Mechanic labels on every gun line. | no |
| L24 | `content/dialogues (15 voiced nodes, 6 of them also listed above)` brrk-first-contact leads; ivo-ore-crown kade-options; mara-empty-rock catch, lasers, seat-catch; mara-no-captain loaner, terms; prism-under-rain-vault order; quill-farwatch-lab creatures, glass-wait; rook-helix-gate permit, ship; rook-permit note; sorrel-harbourmaster yard; tikk-ember-run tools (and unvoiced choices in mara-prize, rook-helix-gate, sorrel, tikk) | "ion cannon", "pulse lasers", "cutting lasers", "Ion fire. Understood." | (unchanged) | Gun names stay. | no |
| L25 | `content/dialogues/ivo-pale-call.json, ivo-yard-call.json, brrk-first-contact.json, pip-chapter-six.json` nodes call, cores, start, mule, note | "a power core needs xenon", "four power cores", "four cores and three coils", "Plates, coils, cores", "[[POWER CORE]]" | (unchanged if question 5 keeps the name) | Voiced; correct while the item keeps its name. "three coils" stays true of ward coils. | no |
| L26 | `content/factions.json` helix benefit; tessel benefit | High-power advanced components.  /  Automation and efficient reactors. | (unchanged) | Tech still exists. | no |
| L27 | `content/hulls.json, content/sectors.json` hull.glubbi.hearth; landmarks vent-watcher, surveyors-camp, slag-chimney; comet-approach note | "coolant tanks", "coolant loop", "left the coolant", "ticks as it cools" | (unchanged) | Coolant and cooling as physical things. | no |

### c3 "Core", "shield" and "crystal" in other senses

| # | Location | Current | Proposed | Why | Voiced |
|---|---|---|---|---|---|
| L28 | `content/sectors.json, missions.json, expeditions.json, systems.json, dialogues` Deep Core, Core Vein, Core approach, Old core marker, Deep Core Gate, Core shard band, graveyard core; Auntie Ool, Nim and Tave, Kade lines | the comet's core; the Armada's graveyard core | (unchanged) | Places, not the ship's core. 38 strings. | no |
| L29 | `content/enemies.json, content/fauna.json, content/hulls.json, content/missions.json` glassmother, glassmother-limb, meridian.beacon, meridian.sentry, meridian.reliquary; ch6 glassmother objectives; fauna defences | "soft, singing core", "the core is shielded", "Armoured limbs shield its core", "Its core does not survive an EMP" | (unchanged) | A creature's or construct's body; "shield" as a plain verb. | no |
| L30 | `content/resources.json, recipes.json, pip-chapter-six, chapter 6 rewardText` Relic core | Relic core | (unchanged) | A Meridian part (question 10 covers what it is made of). | no |
| L31 | `content/systems.json` systems[system.drift].description | Wrecks, crystals and pirates: a freeport, a lavender graveyard of ships and a shoal of glass. | (unchanged) | "Crystals" stays true; flagged for the violet rule (question 12). | no |
| L32 | `content/species.json, content/sectors.json, content/systems.json, content/monitors.json` species.nacre-reef; sector.nacre.nursery; system.nacre; monitor.holo-glass | "Nacre's violet reef", "a violet living reef", "projected violet glass" | (unchanged, question 12) | Violet that is not magic. | no |
| L33 | `content/dialogues/ink-in-a-cup-nursery.json` nodes.colours | "Purple is a word Trade Basic does not have." | (unchanged) | Pelagi colour speech; a lovely accidental fit, no change. Voiced. | no |

## Checks on the proposed text

- Em dashes in proposed text: none (checked by script over this file).
- `{tokens}`, `[[ ]]` marks, ids, speaker ids, choice ids and `next` links: unchanged in every row; `[[ ]]` balanced.
- Numbers restated in proposals were checked against content: ward booster 40, ward array 40% within 260, crystal damper 8/s, phase 3 s, 15, 25 s, shardling 40 within 650, glintback 35.
- Page lengths: no changed dialogue page grows by more than one word; all stay under 50 words.
- Jokes: every joke in a touched line is kept word for word ("The core has been informed." loses nothing; Ivo's Choir line, Tikk's invoice, Brrk's sandwich, the frosted canopy). None added, none cut.
- Not checked: fit in the real boxes (no build run; nothing was applied). "WARD DOWN" and "LOCKED {s}s" are shorter than what they replace; "Crystal locked" in the sim card is one character shorter.

