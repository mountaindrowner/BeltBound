# Magitech canon addendum (draft for owner approval)

> **Owner, 2026-12-07: approved in spirit**, with a tone change: "keep it from being too convoluted, but make it feel cool and mystical"; familiar words stay readable "with a magical flair"; "magic" is used the way we use "science"; target lock stays mechanical. Until the vocabulary styling is chosen (`../2026-12-07-magitech-voice/vocabulary-options.md`), read every bar and item name below (ward, ring, lock, settle) as the B styling, which may change. Section 8 is updated below. Status of each question: `questions.md`.

Ticket Magitech R4, part 1, 2026-12-06. **Candidate, pending owner review.** Nothing in `content/`, `src/` or `audio/` changes until the owner approves this addendum and then the text in `inventory.md`. Open decisions are in `questions.md`, each with a suggested answer.

Sources: owner decisions of 2026-12-06 (`docs/production/DECISIONS.md`, both entries of that date), `docs/adr/0003-magitech-direction.md`, `docs/design/magitech/RETROFIT_PLAN.md` §2, `docs/design/magitech/README.md`. Authority for how it is written: the owner's bible (`narrative/doctrine/MASTER_GAME_NARRATIVE_AND_DIALOGUE_BIBLE_V4.md`), its three laws of magic (line 71) and the seven questions for a science-fiction premise (IV.2, lines 941-953).

The short version: **the Reach runs on tuned crystal the way a port runs on diesel.** Same rules, same plot, same people. What changes is what the machines are made of, what the light looks like, and a handful of words.

## 1. Humstone

- **What it is.** A crystal that grows in the Reach's rock and hums when it is worked. Push power through a tuned piece and it holds a shape: a skin of light, a push, a focus. That is all magic is in BELTBORN: humstone doing a job.
- **Where it comes from.** The rock. Richest in the Glass Shoal (Drift), and in the vault rubble at Nacre. It is resource `resource.quartz-crystal`, renamed only: same id, 40 Cr reference price, mined at the hard-rock rate (0.55), sold, hauled and refined like copper. Two units of it and a glass make optical lattice, as today.
- **What it costs.** Money (it is ore, priced by the market), the fitting budget (every module still draws power from the core), licences (Union and Helix paperwork, as today), and the ring (§4). Nobody gets it free and nobody is born able to use it. **No chosen ones** (masterplan line 1511): anyone with a tuned stone and the right licence can fly on it.
- **What it does not do.** It does not resolve the plot (bible law 1). It does not explain the Meridian Heart, open gates by itself, heal, foretell or talk. It is a working material with limits the player can see on the HUD.

## 2. Magic and tech together

- **Tech holds, magic drives.** Hulls are steel. Racks are bolted, wire is copper, fuel cells burn, colonies run on solar arrays and fusion reactors, drones are drones. The crystal sits in a metal clasp inside all of that and does the parts the old tech did badly: the ward, the lift in the engine fire, the focus in a gun's muzzle, the seam a cutter sings.
- **It is engineering to the people who use it.** There are tuning standards (Helix sets them: "Control manufacturing and set the standards", `content/factions.json`), tuning kits, licences, warranties and cheap knock-offs. A dock mechanic talks about a badly seated stone the way a car mechanic talks about a slipping belt. House voice: "the strange is treated as business as usual" (`narrative/style/house-voice.md:7`).
- **Shapes mean jobs** (owner decision). Square for flight, triangle for weapons, hexagon for wards, a circle split by a line for mining. They are maker's marks and readouts, not symbols of anything. Words describe them plainly ("a turning triangle on the muzzle") and never as runes or occult signs.
- **What stays tech.** Guns keep their names (autocannon, pulse laser, ion cannon, railgun, missiles, plasma lance) and their damage types. Lasers are lasers. The conjured triangle on the muzzle is the magic you see; the gun is still a gun. Colony power is industry (question 7).

## 3. Wards

- **The rule is the shield rule, unchanged** (owner, 2026-12-06: "the ward bar is the magic bar that recharges"). A ward is a hexagon skin of light cast by the ship's ward crystal. Hits land on the ward first. After a few seconds without a hit it rebuilds at its recharge rate. Heavy hull damage can knock the ward crystal out, and then the ward does not rebuild until the crystal comes back (the existing subsystem rule).
- **Damage reads the same.** Kinetic fire is weaker on wards; energy fire strips them fast; ion fire overloads them and knocks systems out. Helix wards resist energy.
- **The same word for everyone.** Your ward, its ward, a ward wall (the boss phase), a ward array (the colony building), ward coils (the part), a ward booster (the module).
- **Colours.** Your ward is violet; Red Wake wards red; scavengers green (§7).

## 4. Ringing (the heat rule)

- **The rule is the heat rule, unchanged.** Every gun, cutter and the phase screen make the core's crystal ring. The bar shows how loud it rings. Past the soft mark the guns throttle; at the top the crystal **locks** and the guns stop until it **settles** below the resume mark. Damping rigs (the old thermal sink) and coolant settle it faster.
- **A ringing crystal runs warm.** That keeps the world's physical heat honest without new rules: heat vents still burn, coolant still cools, pebble mites still drink warmth (and the ring falls with it), and creatures that hunt warm ships find ringing ones. The HUD, the stats and every number the player must act on say **ring**; the world can still say heat.
- **People hear it.** A Quor greets you by how your hull rings (`content/species.json`, already canon). Prism-Under-Rain's "a ship, ringing at a low and anxious pitch" already fits word for word.

## 5. The core

- **Power is the ship's humstone core** (owner decision). How much the core can drive is the fitting budget: the number stays "power", the thing that supplies it is "the core", never "the reactor" for a ship.
- **Colonies, stations and big plants keep reactors** (fusion reactors, Tessel reactor engineering in masterplan §3, the Leviathan's rebuilt reactor in Achterberg's line). Question 7.
- The crafted item **Power core** is made of circuits, alloy and xenon, with no humstone in its recipe; it reads as the housing a hull's stone is seated in. Its name is question 5.

## 6. The Quor's teaching

- **The Quor first taught the Reach crystal tuning** (owner decision). Silicon crystalline people with violet resonance (masterplan line 1210: "interpret resonance as speech and evidence"; gameplay hook "crystal tuning, precision mining, resonance locks"). To a Quor a crystal is close kin to a body, and tuning one is a kind of speech.
- **What it changed.** Before the Quor, humstone was a pretty ore that broke drills. After, it was the Reach's engine. The Meridian Combine industrialised the teaching (question 10): its rings, glyphs and sealed vaults are tuned crystal at a scale nobody has matched since. When the Combine vanished, everyone kept tuning by half-remembered Combine standards. Most Quor find the result slightly flat (the Tuning Fork landmark, "It still hums, a little flat", already says so).
- **How it shows in ordinary things.** A Quor miner can tell a seam's grade by ear; a Quor bell-ship rings back at a badly tuned hull; Union yards still use a Quor word for a stone that will not settle. The teaching is background (layer D). It is told through use, never as a lecture (T27) and never through new proper nouns alone (T33).
- **The plot does not change.** No Quor secret, prophecy or betrayal is added. The Quor are not mystics (`narrative/style/cards-reach.md:31`: "Avoid: mystic fortune-teller").

## 7. Why the colours differ

- **Colour is pitch.** A stone tuned true shows blue-violet with a prismatic glint on its edges. A stone forced off its pitch shows another colour, and loses the glint. This is a consequence, not a livery (question 11), so the player can read a ship at a glance: violet means tuned, red means overdriven, green means scrap.
- **Red Wake magic is red.** The Wake flies free of the companies (`content/factions.json`: "Stay free of the companies by raiding their cargo"), so it runs stones without Helix tuning kits and pushes them hard. Overdriven crystal burns red, sheds broken shapes (triangles with a side missing) and never shows the prism. Achterberg already hears it on the Crownbreaker: "the third harmonic is flat. Somebody rebuilt the reactor without a Helix tuning kit."
- **Scavenger magic is green.** Scavengers strip whatever drifts, stones included. Cracked, mismatched, salvaged crystal sputters green in uneven squares.
- **Everyone else** keeps their own colour without the prism (owner decision 4). Red is never evil magic and green is never poison: both are bad tuning. No one in the Reach thinks a colour is a moral fact.

## 8. How people talk about it

- **Register.** Trade talk. Humstone is "humstone" or "stone"; the core is "the core"; wards, ring, lock and settle as on the HUD; tuning, tuning kit, clasp, seat, seam. People talk about it the way they talk about fuel and hulls: cost, wear, who sold it.
- **"Magic."** (updated 2026-12-07) Used the way we use "science": the big word for the whole system, said when someone means all of it, not for any one part. The Reach's own name for the craft is Magitech (vocabulary options); day to day it is "tuning" or "crystal work".
- **Mystical, in measure** (updated 2026-12-07; was a "never" list). The owner wants it to feel cool and mystical. Sigils and named spells are allowed (`docs/design/magitech/runes-and-spells.md`), and the mystical peoples (the Quor, the Chantry, any new magical people) may sound it. Still never: mana, destiny, the chosen one, ancient power as a plot answer, or stock fantasy metaphors (bible line 47); images still come from the speaker's work, and nothing mystical may make a sentence hard to read.
- **"Shield"** (updated 2026-12-07). The owner: "we can make it, shields." The recorded lines that say shields stand. Whether the bar and the gear also say Shield, or the gear says Ward ("ward gear casts the shield", styling D), is the vocabulary choice.
- **PIP** reports readings: "Ward at zero." "Ring 80, guns throttled." "Core: 40 of 40." He is a cheap model, so he has no opinions on crystal theory, and he never calls it magic. His card does not change (`narrative/style/character-voices.md:5-16`).
- **Per speaker** (cards unchanged; this is only what each would notice): Mara, what it costs and whether it works; Ivo, the licence and the spec sheet; Brrk, how many, counted in threes; Tikk, the invoice; Kade, a locked crystal as an expense; Rook, the Helix standard she signed; Prism-Under-Rain, the pitch; Quill, the graph of what Prism hears; the translator, its own bracketed self-importance (resonance is not a language it supports).

## 9. What must not change

- **The plot.** Every chapter beat stays: the broken contract, the empty rock, the Ember Run, the Jackal with no captain, the Broken Armada and Kade's share, Ore Crown and the Crownbreaker, the supply line, the Procession and the Great Haul, Farwatch, the Glassmother, the Silent Vault and the Meridian Heart. The Heart stays "a distributed industrial control system" (masterplan line 1513); its secret is not magic.
- **The characters.** Every voice card stands as written. Nobody becomes mystical, solemn or reverent about crystals. Kade's refrain, PIP's readings, Brrk's ledger, Auntie Ool's wrong proverbs and exact routes, Tuesday's arguing parts.
- **The rules, numbers and ids** (ADR 0003). Ward = shield, ring = heat, core = power. Every content id stays (`resource.quartz-crystal`, `building.defence.shield-array`, `module.defence.thermal-sink`, phase `shield-wall`, bark ids).
- **The comedy.** Every joke in a touched line survives word for word (inventory, "Checks").
- **The buttons.** FIRE, MINE, PHASE, SCAN, DOCK and the rest keep their words.

## 10. Where this touches or contradicts existing canon

| Where | What it says now | Effect |
|---|---|---|
| `narrative/style/house-voice.md:49` | "The game's words: ... Credits, hold, hull, shields, ore, claim, rock" | **Contradiction.** Becomes "wards"; add humstone, ring, core. Update after approval. |
| `narrative/style/house-voice.md:7` | "the strange is treated as business as usual" | Supports §2: magic told as everyday engineering. |
| `narrative/style/character-voices.md:12` | PIP "a cheap model on emergency power" | Fits. "Emergency power" stays (his boot line is voiced). |
| `narrative/style/character-voices.md:15` | PIP "Sounds like: ... Hull at 40%." | Fits; new examples in §8 follow the same shape. |
| `narrative/style/cards-reach.md:25-31` | Quor card: resonance as speech and evidence; "a pilot is greeted by how their hull rings" | Fits. Add one canon line: the Quor first taught the Reach crystal tuning. Line 31 "Avoid: mystic fortune-teller" now matters more. |
| `narrative/style/cards-reach.md:91-99` | Prism-Under-Rain: "everything rings; a pitch is a truth" | Fits word for word; her voiced lines need no change. |
| `narrative/style/cards-codex.md:9` | "Quor, Pelagi, Nimbri and Tessel are told straight" | The proposed Quor codex sentence is straight (no joke). |
| `narrative/style/cards-klykk.md:19,31` | Tikk: "logistics of heat and metal", images "heat" | No conflict: world heat stays (§4). |
| Bible line 71 | Three laws of magic | Satisfied: the crystal does not resolve the plot; costs and limits are on the HUD (ward delay, ring lock, power budget, price); built on existing systems only. |
| Bible lines 941-953 (IV.2) | "Decide the project's spectrum ... Maintain internal consistency" | **Changes the spectrum** from plain space opera to science fantasy. The consistency rules are §1-§5 above. |
| Bible line 47 | "Replace interchangeable fantasy metaphors" | Now a live risk; §8's never-list applies it. |
| Bible line 124 | "depth before breadth" | Followed: one premise (tuned crystal) touches trade, licences, combat, colour and the Quor, nothing more. |
| Bible line 1271 (T33) | proper nouns as fake worldbuilding | "Humstone" earns its name through price, use and sound; no other new proper nouns proposed. |
| `docs/BELTBORN_MASTERPLAN.md:1509` | The Vesper Reach setting paragraph has no magic | Extended, not contradicted: humstone added; transit network, Combine and frontier unchanged. |
| `docs/BELTBORN_MASTERPLAN.md:1511` | "There is no chosen-one mythology" | Kept: §1, anyone can tune a stone. |
| `docs/BELTBORN_MASTERPLAN.md:1513` | Meridian Heart, an industrial control system | Kept: §9. |
| `docs/BELTBORN_MASTERPLAN.md:1210` | Quor: "crystal tuning, precision mining, resonance locks" | Direct support for §6. |
| `docs/BELTBORN_MASTERPLAN.md:707, 782` | "Quor violet ... resonance tech"; Quor Resonance maker, "crystal tuner" | Supports violet as the colour of tuned crystal. |
| `docs/BELTBORN_MASTERPLAN.md:1635` | "Quartz crystal \| 40 \| Drift, targeting/sensors" | Renamed only; the escort-wreck line ("targeting optics were humstone") keeps the sensor use. Masterplan text not edited here. |
| `docs/BELTBORN_MASTERPLAN.md:1384` | Mission idea 20, Rock Opera: "rare quartz" | Would read "rare humstone" if built. |
| `docs/BELTBORN_MASTERPLAN.md:1871` | Capture rules: "shields down" | Rule text, not player words; the rule is unchanged. |
| `docs/design/magitech/README.md:6` | "BELTBORN's canon has no magic" | **Stale** since ADR 0003; for the lead to update. |
| `docs/design/magitech/README.md:21` | Lead's rule "Blue-violet belongs to magic only" | **Conflicts in words** with Nacre's "violet reef" (`content/species.json:22`, `content/sectors.json:5044`, `content/systems.json:177`), the holo-glass monitor's "projected violet glass" (`content/monitors.json:52`) and Drift's "lavender graveyard" (`content/systems.json:78`). Question 12. |
| `content/species.json:11` | Quor codex entry | One sentence added (inventory S14). |

## Pass checklist

- Load cards: done (house voice, character voices, cards-reach Quor and Prism, cards-codex, cards-klykk, species cards). No new speaker, so no new card.
- Scene packet and context verified: done for every number restated (inventory "Checks").
- Purpose and layer A: the addendum is layer D canon; the only layer A facts are the HUD words (ward, ring, lock, core), which match the rules exactly.
- Jokes listed: none in this file; for touched lines, see the inventory.
- Diagnosis with codes: watched for T27 (lore dump: the Quor history stays out of dialogue), T33 (one new proper noun), T30 (no new stakes), T17 (no aphorisms), soft-flag words (none used).
- Surgical revision: N/A (no player text changed).
- Automated release check: no em dashes in this folder (checked by script).
- Ids and links untouched: yes, nothing applied.
- Rubric, fit in the real box: not possible yet (nothing applied).
- Owner review: pending.
