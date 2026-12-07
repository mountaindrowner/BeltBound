# Magitech canon addendum

> **Owner, 2026-12-07.** Approved in spirit: "keep it from being too convoluted, but make it feel cool and mystical". Words: styling D, **"Shields that sing"** ("Like shield words"): Shield, Heat, Power and Lock stay on screen, OVERHEATED becomes LOCKED, the ship's reactor is its humstone core, and the magic shows in what things are made of. Magic is **measured**: "It's like 10,000 years in the future and magic has become a very understood thing, and science and magic have combined, and so it's measurable, but it's still, there's limits that are unknowable and mystical." This version is rewritten for both (ticket M7-WORDS-01). Later the same day the owner added: poetry about magic is held in disdain (§2b), and the shield needs a new word "between the two", tech-adjacent. **The owner picked Arcshell** (option 4 of `../2026-12-07-magitech-voice/shield-word-options.md`; applied in ticket M7-WORDS-02, §3). Word-only edits inside `src/domain` are applied.

Ticket Magitech R4 (part 1, 2026-12-06), revised for M7-WORDS-01 (2026-12-07). **Candidate**: the owner has approved the direction; this text is the working canon until the bible itself is amended (§11 lists where).

Sources: owner decisions of 2026-12-06 and 2026-12-07 (`docs/production/DECISIONS.md`), `docs/adr/0003-magitech-direction.md`, `docs/design/magitech/RETROFIT_PLAN.md` §2, `docs/design/magitech/runes-and-spells.md`, `art/style/depth-and-shapes.md` §7. Authority for how it is written: the owner's bible (`narrative/doctrine/MASTER_GAME_NARRATIVE_AND_DIALOGUE_BIBLE_V4.md`), its three laws of magic (line 71) and the seven questions for a science-fiction premise (IV.2, lines 941-953).

The short version: **the Reach runs on tuned crystal the way a port runs on diesel, and it has been charted for ten thousand years.** Same rules, same plot, same people. What changes is what the machines are made of, what the light looks like, a handful of words, and a few readings people quote the way they quote a tyre pressure.

## 1. Humstone

- **What it is.** A crystal that grows in the Reach's rock and hums when power runs through it. Push power through a tuned piece and it holds a shape: a shell of light, a push, a focus. That is what magic is in BELTBORN: humstone doing a job.
- **Where it comes from.** The rock. Richest in the Glass Shoal (Drift), and in the vault rubble at Nacre. It is resource `resource.quartz-crystal`, renamed only (display name **Humstone**): same id, 40 Cr reference price, mined at the hard-rock rate (0.55), sold, hauled and refined like copper. Two units of it and a glass make optical lattice, as today.
- **What it costs.** Money (it is ore, priced by the market), the fitting budget (every module draws power from the core), licences (Union and Helix paperwork, as today), and heat (§4). Nobody gets it free and nobody is born able to use it. **No chosen ones** (masterplan line 1511): anyone with a tuned stone and the right licence can fly on it.
- **What it does not do.** It does not resolve the plot (bible law 1). It does not explain the Meridian Heart, open gates by itself, heal, foretell or talk. It is a working material with limits the player can see on the HUD.

## 2. Measured magic (owner, 2026-12-07)

- **Ten thousand years of charts.** Magic is a science that people finished arguing about long ago. There are tables, standards, gauges and textbooks. "Magic" is the big word for the whole field, the way "science" is; **Magitech** is the craft (the engineering of it); **tuning** is the daily work.
- **Readings people use casually.** A stone has a **pitch** (its note, in hertz, which a good mechanic can hum back) and a **tuning** (how true it sits to that pitch, as a percentage: "tuned to 98" is good, "82" is a stone that will crack under load). A shield has a strength in points, as on the HUD. A sigil has a tuning value. Nobody explains these; they are said the way a driver says "thirty-two psi". Use them where a speaker would naturally measure something, not as decoration.
- **Instruments on the magic.** When the game shows a reading of something magical (a scan, a codex line, a module line), it is phrased as an instrument would report it: a number and a unit, a period, a range. That matches the art rule (`art/style/depth-and-shapes.md` §7: tech looking at magic).
- **The unknowable edge.** At the limits, the charts stop. The instruments fail in a way the player can read: a reading that runs off its scale, a pitch nobody can name, a number that will not hold still. This is kept for **deep things only**: the Meridian Heart and the Combine's sealed vaults, the Quor's oldest stones, the Glassmother's ring, the far side of Terminus. Never on the player's everyday gear, never as an excuse for a rule the player cannot see, and never as the answer to a plot question (bible law 1). It is where the mystical feeling lives: a quiet "we don't know" from people who know a great deal.
- **Not convoluted.** One reading per sentence at most. No invented units beyond pitch (Hz) and tuning (a percentage). If a player has to stop to work a line out, it is wrong.

## 2b. Poetry held in disdain (owner, 2026-12-07)

> "anything that's poetic should be referred to with disdain. You know, the ancient manuscripts said that the weave that controlled the magics were blah, blah, blah. All of that poetic nonsense gave way to hard understanding of the arcane."

- **The rule.** The Reach once talked about magic in poetry: the Weave, the song of the spheres, stones that "remember", power that chooses the worthy. Measurement won, a long time ago. Today that talk is an embarrassment, the way astrology is to a ship's navigator. The world's own voice (intro slides, codex, item text) mentions it only to brush it off, in a line, with a dry joke.
- **Who still talks that way.**
  - **Old texts:** manuscripts, Combine-era hymns on vault walls, a museum placard. Quoted briefly, then cut off ("…it goes on like that. Nine hundred pages.").
  - **Cranks:** a Weave preacher on a dock ring, a trinket seller with "attuned" charms, an old prospector who swears his stone loves him. Comic, harmless, never right about anything that matters.
  - **The Chantry, in its liturgy only.** They chant the old words, and then their stones measure true to the percent, which annoys everyone. The Chantry's craft is real; its poetry is ceremony. Other people tolerate the chanting the way you tolerate a colleague's lucky socks. (Owner, 2026-12-07: the Chantry keep the old poetic words in ceremony only; their stones measure true anyway. Outside a rite a Chantry tuner says "arcshell" and quotes the pitch like everyone else.)
- **How others react.** Short and dry: an eye-roll in words, a change of subject, a reading instead of an answer. Never a speech about why poetry is wrong (T27, T28), never cruelty. PIP files it ("Logged under: weather."). Mara asks what it costs. Ivo asks for the spec sheet. Brrk counts the adjectives.
- **"The Hum."** A workaday nickname, like "the juice" for power: "she's got good hum", "the hum's gone flat". Said plainly it is fine anywhere. Said reverently, as a capital-letter force, it is crank talk.
- **Mystery is not poetry.** At the deep limits (§2) the charts fail, and people say so flatly: "the gauge runs off the scale", "nobody has a table for that". The strangeness comes from what is measured and cannot be explained, not from ornate words. A character who meets the unknowable gets quieter and more exact, never more lyrical.
- **Alien magic** (owner, 2026-12-07: "very strange… slightly eldritch, or just totally out of left field. Completely irregular to what humans do") is not poetry either. Humans describe it the way an instrument would and admit the instrument is confused. The Quor's resonance is evidence, not verse (their card: "Avoid: mystic fortune-teller").

## 3. Shields: the Arcshell

- **The word: Arcshell** (owner, 2026-12-07; ticket M7-WORDS-02). Arc for the tech side (an electrical arc) and for the magic side (arcane). On screen everywhere the player reads it: the bar `Arcshell 60/60`, the target card `Arcshells resist NRG 40%` or `Plain arcshells`, gear **Arcshell booster**, **Arc coil**, **Arcshell array**, the boss phase **Arcwall**, the **Helix arcshell frigate**, the outage `ARCSHELL GENERATOR DOWN`, PIP's "Arcshell down, hull next." and the spell refusal `Arcshell too low: needs N`. A capital at the start of a label or line, lower case in running text ("knock its arcshell down"); plural "arcshells" for many ships' ("strip arcshells fast"). The spell sigil once called Arc chain is **Chain bolt** on screen (owner, 2026-12-07; ticket M7-WORDS-03; id `module.sigil.arc-chain` unchanged), so "arc" on screen means the shell and nothing else. Ids, code names, icon ids and save fields keep "shield" (ADR 0003). Seven recorded lines that said "shields" or "shield wall" in passing were rewritten and re-recorded with arcshell and arcwall (owner, 2026-12-07; M7-WORDS-03). Tikk keeps "strip your shields" (`tikk-ember-run.heat`): spacers' old word as slang, and nobody corrects him.
- **The rule is the shield rule, unchanged.** The arcshell is a hexagon shell of light cast by the ship's shield stone. Hits land on the arcshell first. After a few seconds without a hit it recharges at its rate. Heavy hull damage can knock the shield system out, and then it does not recharge until the system comes back (the existing subsystem rule).
- **Damage reads the same.** Kinetic fire is weaker on arcshells; energy fire strips them fast; ion fire overloads the stone and knocks systems out. Helix arcshells resist energy.
- **Other words.** "Ward" stays the family word for arcshell spells (Ripple ward). "Shielded" as a plain verb or adjective ("the core is shielded", "an unshielded hull") stays English, not gear.
- **Seen and heard** (owner, logged for the art and sound phases): the arcshell shows on the ship as a shell when hit, and makes a power-down sound when it goes.
- **Colours.** Your arcshell is violet; Red Wake arcshells red; scavengers green (§7).

## 4. Heat and the lock

- **The rule is the heat rule, unchanged; the word stays Heat.** Every gun, cutter and the phase screen push power through the core, and the crystal runs hot and rings louder as it does. Past the soft mark the guns throttle; at the top the crystal **locks** and the guns stop until it cools below the resume mark. On screen: `Heat 72`, `LOCKED 3s`. The **Crystal damper** (was Thermal sink) and coolant cool it faster.
- **A hot crystal is a hot ship.** The world's physical heat stays honest without new rules: heat vents still burn, coolant still cools, pebble mites still drink warmth, and creatures that hunt warm ships still find them.
- **People hear it.** A Quor greets you by how your hull rings (`content/species.json`, already canon). Prism-Under-Rain's "a ship, ringing at a low and anxious pitch" already fits word for word.

## 5. The core

- **Power is the ship's humstone core** (owner decision). How much the core can drive is the fitting budget: the number stays "power", the thing that supplies it is "the core", never "the reactor" for a ship.
- **Colonies, stations and big plants keep their names** (Solar array, Fusion reactor, Tessel reactor engineering in masterplan §3, the Leviathan's rebuilt reactor in Achterberg's line), with a little flair where they are described: solar mirrors tuned with humstone; a humstone spark lights a fusion burn. Readable first.
- The crafted item **Power core** keeps its name (owner). Its recipe has no humstone (circuits, alloy and xenon): it is the cradle a ship's stone is seated in.

## 6. The Quor's teaching

- **The Quor first taught the Reach crystal tuning** (owner decision). Silicon crystalline people with violet resonance (masterplan line 1210: "interpret resonance as speech and evidence"; gameplay hook "crystal tuning, precision mining, resonance locks"). To a Quor a crystal is close kin to a body, and tuning one is a kind of speech.
- **What it changed.** Before the Quor, humstone was a pretty ore that broke drills. After, it was the Reach's engine. The Meridian Combine industrialised the teaching (owner: yes): its rings, glyphs and sealed vaults are tuned crystal at a scale nobody has matched since, and some of what it built still reads off every chart. When the Combine vanished, everyone kept tuning by half-remembered Combine standards. Most Quor find the result slightly flat (the Tuning Fork landmark, "It still hums, a little flat", already says so).
- **How it shows in ordinary things.** A Quor miner can tell a seam's grade by ear; a Quor bell-ship rings back at a badly tuned hull; Union yards still use a Quor word for a stone that will not cool. The teaching is background (layer D), told through use, never as a lecture (T27) and never through new proper nouns alone (T33).
- **The plot does not change.** No Quor secret, prophecy or betrayal is added. Prism's readings stay practical (`narrative/style/cards-reach.md:31`: "Avoid: mystic fortune-teller"); the mystery is in what even the Quor cannot measure, not in fortune-telling.

## 7. Why the colours differ

- **Colour is pitch.** A stone tuned true shows blue-violet with a prismatic glint on its edges. A stone forced off its pitch shows another colour, and loses the glint. This is a consequence, not a livery (owner: yes), so the player can read a ship at a glance: violet means tuned, red means overdriven, green means scrap.
- **Red Wake magic is red.** The Wake flies free of the companies (`content/factions.json`: "Stay free of the companies by raiding their cargo"), so it runs stones without Helix tuning kits and pushes them hard. Overdriven crystal burns red, sheds broken shapes and never shows the prism. Achterberg already hears it on the Crownbreaker: "the third harmonic is flat. Somebody rebuilt the reactor without a Helix tuning kit."
- **Scavenger magic is green.** Scavengers strip whatever drifts, stones included. Cracked, mismatched, salvaged crystal sputters green in uneven squares.
- **Everyone else** keeps their own colour without the prism. Red is never evil magic and green is never poison: both are bad tuning.
- **Violet that is not magic** (owner, 2026-12-07: keep the words for now): Nacre's living reef, the holo-glass monitor and the Drift's lavender graveyard.

## 7b. Alien magic (owner, 2026-12-07)

The owner said yes to these seven lines (DECISIONS 2026-12-07, "fewer questions; passing lines, slide 1, Chain bolt, alien v2 answers, voices"; ticket M7-WORDS-03). Source and reasons: `docs/design/magitech/alien-magic/v2/README.md`, "Revised canon lines". They refine §1 (humstone), §2 (the unknowable edge), §6 (the Quor's teaching) and the colour rule above; where they differ, these win.

1. Humstone is the source of human magic and of most magic in the Reach. Not all of it. Some peoples work with something else entirely.
2. Human instruments were built for humstone and read everything as humstone. That is why alien readings go wrong, and why they go wrong the same way every time. Humans have charted each rule. Nobody has charted the reason.
3. Colour is pitch for cut stones. Alien colours are not bad tuning; most are not tuning at all.
4. The Quor taught humans to tune humstone. Human tuning is the Quor method with the ringing stopped. A Quor stone, struck, answers at half the beat of what struck it, for ever. The oldest answer a beat before they are struck.
5. What each people draws on: the Klykk, debt; the Glubbi, humstone in their tank water, which remembers both ways; the Varkuun, humstone grown where they were hurt; the Ool, cold; the Nimbri, the reply; the Thrum, humstone dust, eaten and grown; the Quor, whole humstone; the Tessel, place; the Morrow, not being watched; the Pelagi, truth; the Eidu, paired stones that disagree.
6. Human records describe alien magic the way they describe anything: what it did, and what the gauge said. The old manuscripts' talk of alien "mysteries" is quoted only to be corrected.
7. No alien magic resolves the plot, and none of it makes anyone chosen.

Canon only: no player-facing line says any of this yet. Lines that do (scan readouts, the translator, species cards) get their own narrative pass.

## 8. How people talk about it

- **Register.** Trade talk with instruments. Humstone is "humstone" or "stone"; the core is "the core"; the arcshell, heat and lock as on the HUD; tuning, tuning kit, clasp, seat, seam, pitch. People talk about it the way they talk about fuel and hulls: cost, wear, who sold it, what it reads.
- **"Magic"** is the big word for the whole system, like "science": said when someone means all of it, rarely about one part. **Magitech** names the craft (codex, shop signs, a guild). Day to day it is "tuning" or "crystal work".
- **Mystical, in measure.** Sigils and named spells are allowed (`docs/design/magitech/runes-and-spells.md`). The mystical feeling comes from the unknowable edge (§2), from alien strangeness, from pauses and from what a speaker will not claim to know, never from ornate words: poetry about magic is crank talk (§2b). Still never: mana, destiny, the chosen one, ancient power as a plot answer, or stock fantasy metaphors (bible line 47). Images come from the speaker's work, and nothing mystical may make a sentence hard to read.
- **Target lock and guns are machinery** (owner). LOCK, FIRE, autocannon, pulse laser, ion cannon, railgun, missiles, plasma lance and the damage types keep their words and are never described as magic. A gun may have a humstone focus in its muzzle; the gun is still a gun.
- **PIP** reports readings: "Arcshell down, hull next." "Arcshell holding; the violet is ours." "Heat 80, guns throttled." "Core: humming. Tuning: in range." "Pitch: steady." He is a cheap model, so he has no opinions on crystal theory, and he never calls it magic. His card does not change (`narrative/style/character-voices.md:5-16`).
- **Per speaker** (cards unchanged; only what each would notice): Mara, what it costs and whether it works; Ivo, the licence and the spec sheet; Brrk, how many, counted in threes; Tikk, the invoice; Kade, a locked crystal as an expense; Rook, the Helix standard she signed; Prism-Under-Rain, the pitch; Quill, the graph of what Prism hears and the part of it that will not graph; the translator, its own bracketed self-importance (resonance is not a language it supports).

## 9. What must not change

- **The plot.** Every chapter beat stays: the broken contract, the empty rock, the Ember Run, the Jackal with no captain, the Broken Armada and Kade's share, Ore Crown and the Crownbreaker, the supply line, the Procession and the Great Haul, Farwatch, the Glassmother, the Silent Vault and the Meridian Heart. The Heart stays "a distributed industrial control system" (masterplan line 1513); it sits at the unknowable edge of the charts, but its secret is not magic.
- **The characters.** Every voice card stands as written. Nobody becomes solemn or reverent about crystals. Kade's refrain, PIP's readings, Brrk's ledger, Auntie Ool's wrong proverbs and exact routes, Tuesday's arguing parts.
- **The rules, numbers and ids** (ADR 0003). Every content id stays (`resource.quartz-crystal`, `building.defence.shield-array`, `module.defence.thermal-sink`, phase `shield-wall`, bark ids).
- **The comedy.** Every joke in a touched line survives word for word, or one word lighter.
- **The buttons.** FIRE, MINE, PHASE, SCAN, DOCK, LOCK and the rest keep their words.
- **Change only what is relevant** (owner: "Not everything has to be remade"). Recorded lines stay unless they are actively wrong: they name something the player must find on screen by a name that no longer exists there.

## 10. Where this touches or contradicts existing canon

| Where | What it says now | Effect |
|---|---|---|
| `narrative/style/house-voice.md:49` | "The game's words: ... Credits, hold, hull, shields, ore, claim, rock" | "shields" becomes arcshell (M7-WORDS-02); add humstone, core, heat, locked. For the lead to edit. |
| `narrative/style/house-voice.md:7` | "the strange is treated as business as usual" | Supports §2: magic told as charted engineering. |
| `narrative/style/character-voices.md:12` | PIP "a cheap model on emergency power" | Fits. "Emergency power" stays (his boot line is voiced). |
| `narrative/style/cards-reach.md:25-31` | Quor card: resonance as speech and evidence; "a pilot is greeted by how their hull rings" | Fits. One canon line added: the Quor first taught the Reach crystal tuning. |
| `narrative/style/cards-reach.md:91-99` | Prism-Under-Rain: "everything rings; a pitch is a truth" | Fits word for word; her voiced lines need no change. |
| `narrative/style/cards-klykk.md:19,31` | Tikk: "logistics of heat and metal" | No conflict: heat stays. |
| Bible line 71 | Three laws of magic | Satisfied: the crystal does not resolve the plot; costs and limits are on the HUD; built on existing systems. The unknowable edge (§2) never resolves a plot question. |
| Bible lines 941-953 (IV.2) | "Decide the project's spectrum ... Maintain internal consistency" | **Changes the spectrum** from plain space opera to measured science fantasy. Amendment proposed (§11). |
| Bible line 47 | "Replace interchangeable fantasy metaphors" | A live risk; §8 applies it. |
| Bible line 1271 (T33) | proper nouns as fake worldbuilding | "Humstone" and "Magitech" earn their place through price, use and sound. |
| `docs/BELTBORN_MASTERPLAN.md:1509` | The Vesper Reach setting paragraph has no magic | Extended, not contradicted. |
| `docs/BELTBORN_MASTERPLAN.md:1511` | "There is no chosen-one mythology" | Kept (§1). |
| `docs/BELTBORN_MASTERPLAN.md:1513` | Meridian Heart, an industrial control system | Kept (§9). |
| `docs/BELTBORN_MASTERPLAN.md:1210` | Quor: "crystal tuning, precision mining, resonance locks" | Direct support for §6. |
| `docs/BELTBORN_MASTERPLAN.md:1635` | "Quartz crystal \| 40 \| Drift, targeting/sensors" | Renamed only. Masterplan text not edited here. |
| `docs/design/magitech/README.md:6` | "BELTBORN's canon has no magic" | **Stale** since ADR 0003; for the lead to update. |

## 11. Proposed amendments to the owner's bible (not written; the owner amends the bible)

1. **Part IV.2, the project's spectrum (lines 941-953).** Record BELTBORN as measured science fantasy: magic is a charted science (Magitech) running on humstone, with an unknowable edge kept for deep things. Answer the seven premise questions for humstone (§1, §2).
2. **The three laws of magic (line 71).** Add a worked example: an arcshell is a humstone shell with a strength, a recharge delay and a heat cost, all on the HUD; the unknowable edge never pays off a plot.
3. **Stock fantasy metaphors (line 47).** Add the Magitech never-list (mana, destiny, chosen one, ancient power as an answer), the rule that mystery comes from the instruments failing, not from ornate words, and the disdain rule (§2b): poetic talk about magic belongs to old texts, cranks and Chantry ceremony, and the world brushes it off.
4. **The house's game words (the bible's word list behind `house-voice.md:49`).** Add Humstone, core, Heat and LOCKED, Magitech, sigil, spell; Shield becomes Arcshell (owner, 2026-12-07).
5. **Species cards (IV.3), the Quor.** Add: the Quor first taught the Reach crystal tuning; their oldest stones sit past the charts.
6. **World canon (setting paragraph, masterplan line 1509 mirror).** The Meridian Combine built on tuned humstone; the Heart stays an industrial control system at the edge of what can be measured.
7. **The diagnosis watchlist (Part V.2).** A new code for "magic as decoration": a magical word or image that changes nothing a player can see, measure or use.

## Pass checklist

- Load cards: done (house voice, character voices, cards-reach Quor and Prism, cards-klykk). No new speaker.
- Context verified: numbers restated here (40 Cr, 0.55 hardness, two humstone and a glass to optical lattice, the Power core recipe) checked against `content/resources.json` and `content/recipes.json`.
- Purpose and layer A: canon (layer D); the layer A facts are the HUD words (Arcshell since M7-WORDS-02, Heat, LOCKED, Power), which match the rules exactly.
- Jokes: none in this file.
- Diagnosis: watched T27, T33, T30, T17 and the soft-flag words.
- Automated release check: no em dashes in this file (checked by script).
- Owner review: direction approved 2026-12-07; Arcshell and the Chantry rule recorded from the owner's answers of the same day (M7-WORDS-02); this revision pending.
