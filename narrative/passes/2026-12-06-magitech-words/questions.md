# Magitech words: questions for the owner

Ticket Magitech R4, part 1, 2026-12-06. Each question is in plain words with a suggested answer. Saying "yes to all" accepts every suggestion. Nothing is applied until you answer; then the text in `inventory.md` goes into the game and the changed voice clips are re-rendered.

## Status after the owner's answers of 2026-12-07

| # | Question | Status |
|---|---|---|
| 1 | The canon | **Answered: yes in spirit.** "Keep it from being too convoluted, but make it feel cool and mystical." The addendum's "never mystic" rule is softened (addendum §8). |
| 2 | The word on the heat bar | **Open:** part of the vocabulary choice (styling D keeps "Heat" and says "LOCKED" when guns stop). |
| 3 | Heat in the world | **Open:** part of the vocabulary choice; heat in the world stays under every styling except C. |
| 4 | "Shields" in recorded lines | **Answered:** "we can make it, shields." The recorded lines stay. New ask: show the shield on the ship itself, and a sound when it goes (for the art and sound phases, R2/R5 and R6). |
| 5 | The Power core item | **Answered:** keep the name, with "a slight flair for the magic part" in its description. |
| 6 | The ship's power | **Answered:** keep it understandable, with magical flair ("same thing with the core"). |
| 7 | Colony power | **Answered:** keep the names, add a magical flair in descriptions, "but understandable". |
| 8 | Gun names and damage types | **Open:** part of the vocabulary choice. Target lock stays mechanical (owner). |
| 9 | The word "magic" | **Answered:** used like "science": for the whole system only. Magitech or another word names the field (options in the vocabulary file). |
| 10 | The Combine and humstone | **Answered: yes.** |
| 11 | Red and green | **Answered: yes,** bad tuning. |
| 12 | Violet that is not magic | **Answered: yes,** keep the words for now. |
| 13 | Text inside the simulation code | **Open:** asked again in plain words below. |
| 14 | New names (Ward booster and the rest) | **Answered: yes.** With "shields" kept, see the new open question on Ward gear and a Shield bar. |
| 15 | Approved text goes in with its recordings | **Answered: yes in spirit** ("make sure that relevant texts are changed"). |
| 16 | The Quor's teaching on screen | **Replaced** by the opening proposal (`../2026-12-07-magitech-voice/opening-proposal.md`), which shows it in play. |

### Owner answers, later on 2026-12-07

- **1, the words:** D, "Shields that sing" ("Like shield words"). Applied in M7-WORDS-01 (`../2026-12-07-magitech-voice/words-d-applied.md`), with magic measured like a science (addendum §2).
- **5, the first new people:** the Chantry, then the Druse, each its own ticket.
- **6, the name clash:** the Chantry's Lantern becomes Taper.
- **2, 3 and 4 are still open:** Ward or Shield names for the shield gear (today's Shield names are kept meanwhile, the Ward text is ready), word-only edits inside `src/domain` (listed, not made), and the opening.

### Still open on 2026-12-07, first round (each with a suggested answer)

1. **Which set of words?** Four complete stylings are in `../2026-12-07-magitech-voice/vocabulary-options.md`: A keeps every word and only renames quartz to humstone; B uses ward, ring and locked on screen; C goes full sorcery (aegis, song, runes); D keeps Shield, Heat, Power and Lock on screen and puts the magic in what things are made of (humstone core, ward gear, sigils, spells). This choice also settles questions 2, 3 and 8. *Suggested: D. It reads at a glance on a phone and still feels like magic. It re-records 10 clips.*
2. **Ward gear with a Shield bar.** In D, the bar says Shield, while the gear you approved says Ward (Ward booster, Ward coil, Ward array, Ward wall, Helix ward frigate). The idea: a ward is the stone that casts the shield. Is that clear enough, or should the gear go back to Shield names? *Suggested: keep the Ward gear. If you prefer Shield names, 7 fewer clips need re-recording.*
3. **Words inside the game-rules code.** A few messages the player sees, such as "Knock its shields down first", are typed inside the part of the code that runs the game's rules. The Magitech plan promised not to touch that part, so the rules cannot change by accident. Changing only the words there is safe, and the tests check that no rule moved. May we change those words? *Suggested: yes, words only.*
4. **How the opening shows the magic.** Option A names humstone in one intro slide and then shows the magic bit by bit as you play (the core hums, the buoys tune it, the shield shows, the wrecks ring). Option B rewrites the intro around singing gates and stones, so you know from the first second. Details in `../2026-12-07-magitech-voice/opening-proposal.md`. *Suggested: A, plus B's first slide if you want a stronger start.*
5. **Which new magical people first?** Four proposals in `../2026-12-07-magitech-voice/magical-races.md`: the Chantry (the wood-and-crystal order you have seen), the Nivi (snowflake ward-growers in the comet), the Auren (living aurora in humstone cages) and the Druse (soft people in humstone geodes). *Suggested: the Chantry first, then the Druse.*
6. **A name clash.** The Chantry's first ship is called Lantern, and the game already has a human survey hull called Lantern. Which one changes? *Suggested: rename the Chantry's ship, for example to "Taper" (a thin church candle); the human Lantern is already in players' games.*
7. **New peoples are new scope.** The masterplan has twelve species. Adding magical peoples means new species cards, voice cards, ships, art and recordings, done as their own tickets after the word change. Is that the plan? *Suggested: yes, one people at a time, starting with the one you pick.*

## The questions of 2026-12-06 (as asked)

1. **The canon.** Do you approve the addendum (`bible-addendum.md`): humstone is a crystal that hums when worked and is used like any other engineering material; wards, the ring and the core work exactly as shields, heat and power do now; the Quor first taught the Reach to tune it; red and green magic are badly tuned stones? *Suggested: yes.*

2. **The word on the heat bar.** The bar would read "Ring 40". When it stops your guns it reads "LOCKED 3s", and as it falls the game says it "settles". Is "Ring" the word you want? (The other word that fits is "Hum", as in humstone; "Ring" matches what you said, "the crystal ringing".) *Suggested: Ring, locked and settles.*

3. **Heat in the world.** Heat vents, hot rock, coolant and creatures that hunt warm ships would stay as they are, because a ringing crystal also runs warm. Only the bar and the numbers the player acts on say "ring". Is that right? *Suggested: yes. It also lets the recorded lines about heat stay as they are: Quill's shardlings, PIP's pebble mites, Ivo and Brrk on Cinder's vents, Brrk and Dory on coolant.*

4. **"Shields" in recorded voice lines.** Eight voiced lines have a character say "shields" or "shield wall" in passing (Mara four times, Tikk, Kade, Rook, Ivo). Keep them as recorded, with the canon that "shield" is the old word many spacers still use, and re-record only the lines that name an item, a building or PIP's own reading by its old name? *Suggested: yes. That re-records 14 clips. Re-recording the eight as well, plus the three heat lines, makes 25. If you want some of the eight changed, Rook (Helix, who signed the design) and Ivo are the first two.*

5. **The "Power core" item.** Ships are built from power cores (circuits, alloy and xenon; no humstone in the recipe). Five recorded lines say "power core" or "cores". Keep the name "Power core", read as the housing a ship's humstone sits in? *Suggested: keep it. Renaming it (for example to "Core housing") would mean re-recording five more clips.*

6. **The ship's power.** A ship's "reactor" becomes "the core" everywhere, but the number on the fit screen stays "Power 30/40". Right? *Suggested: yes.*

7. **Colony power.** Solar arrays, fusion reactors and fuel cells on your rocks stay plain technology, with no crystals. Right? *Suggested: yes. "Magic and tech exist together", and colonies are where the tech shows.*

8. **Gun names and damage types.** Autocannon, pulse laser, ion cannon, railgun, missiles and plasma lance keep their names, and the damage types stay Kinetic, Energy, Ion and Explosive. The magic shows in the turning triangle on the muzzle, not in the names. Right? *Suggested: yes. Guns and ion fire are named in fifteen recorded lines.*

9. **The word "magic".** Should anyone in the game say "magic"? *Suggested: almost never. The screens, the codex and PIP never do. People call it tuning or crystal work; an outsider or a child might say "magic" once, as a joke on them.*

10. **The Meridian Combine and humstone.** Were the Combine's rings, glyphs and sealed vaults built from tuned humstone, learned from the Quor and done on a huge scale? *Suggested: yes. It explains why the old ruins already look like Magitech. The Meridian Heart stays an industrial control system and the story does not change.*

11. **Red and green.** Is the Red Wake's red and the scavengers' green a result of bad tuning (pushed too hard: red; cracked and salvaged: green), rather than a colour they choose? *Suggested: bad tuning. Then a player can read any ship: violet is tuned, red is overdriven, green is scrap. Nobody treats a colour as good or evil.*

12. **Violet that is not magic.** The rule is that blue-violet belongs to magic. Nacre's living reef is described as violet in three places, a menu screen theme is "projected violet glass", and the Drift has a "lavender graveyard". Keep those words? *Suggested: keep them for now. The reef is alive, not magic. If the world art (phase R5) moves them off violet, the words follow then.*

13. **Text inside the simulation code.** About six messages the player sees live in the game-rules code (for example "Knock its shields down first" and "Overheated: wait for the heat to fall"). The Magitech plan says that code is not touched. May those messages have their words changed, and nothing else? *Suggested: yes, words only; the tests prove no rule moved.*

14. **New names.** "Thermal sink" becomes "Crystal damper"; "Shield booster" becomes "Ward booster"; "Shield coil" becomes "Ward coil"; "Shield array" becomes "Ward array"; the boss phase "Shield wall" becomes "Ward wall"; the "Helix shield frigate" becomes the "Helix ward frigate". Do these names work? *Suggested: yes.*

15. **When the text is approved.** Put the approved text in and re-record the changed clips in the same change (offline, no cost), then show you the before and after? *Suggested: yes.*

16. **The Quor's teaching on screen.** For now it would appear in one sentence of the Quor's codex entry ("The Quor first taught the Reach to tune humstone."), and nowhere in dialogue. Enough for now? *Suggested: yes. A scene with a Quor teacher would be new content and its own ticket.*
