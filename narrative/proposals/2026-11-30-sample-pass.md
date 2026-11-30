# Sample writing pass, 2026-11-30 (proposal, not applied)

The first use of the narrative-writing skill (`.claude/skills/narrative-writing/SKILL.md`) on shipped text. Nothing in `content/` has changed: these are proposals for the owner.

Changed lines: 16. Words on those lines: 489 before, 390 after. Em dashes: 3 before, 0 after. Unattributed "I" lines given a speaker: 2.

## Tutorial steps (first five minutes)

### tutorial.json · move · detail (UI)

- **Before (23 words):** The stick appears wherever your thumb lands. Let go to coast; hold BRAKE to stop. You can skip this tutorial from the Menu.
- **After (14 words):** The stick appears under your thumb. Let go to coast; hold BRAKE to stop.
- **Rules:** one idea per box, §7 budget
- **Why:** Three ideas in one box. The skip note is a different job: it belongs on the tutorial card itself as a Skip control, not in the flying lesson. Needs a small UI check before applying.

### tutorial.json · mine · detail (UI)

- **Before (19 words):** MINE lights up once you are in range. Ore goes straight into the hold: watch the cargo count climb.
- **After (14 words):** MINE lights up once you are in range. Ore goes straight into the hold.
- **Rules:** A01 economy
- **Why:** "Watch the count climb" tells the player to look at something they will see anyway. First sentence kept word for word.

### tutorial.json · dock · detail (UI)

- **Before (14 words):** Stations buy ore, fit modules and repair your hull. Docking also saves your game.
- **After (14 words):** Docking saves your game. Stations also buy ore, fit modules and repair your hull.
- **Rules:** layer A first
- **Why:** Same words, reordered. The save is the fact a new player most needs (layer A), so it leads; the list is what they will discover in the next three steps.

### tutorial.json · fit · detail (PIP (was an unattributed "I"))

- **Before (23 words):** I'd start with a cargo rack: twenty more units in the hold on every trip. Each offer shows what changes before you buy.
- **After (20 words):** PIP: I'd fit the cargo rack. Twenty more units a trip means fewer trips, and fewer trips means fewer dents.
- **Rules:** wrong speaker, voice card, one idea per box
- **Why:** Who said "I"? No speaker, so no voice. It is now PIP, and the reason he gives is his own want (the ship in one piece), which is the first time the player hears his personality. The "each offer shows" sentence repeats what the screen already shows. Needs a speaker tag on tutorial details.

### tutorial.json · talk · text (and dockedText) (UI)

- **Before (11 words):** Someone is signalling to the south-west — tap their ship and TALK.
- **After (11 words):** Someone is signalling to the south-west. Tap their ship, then TALK.
- **Rules:** T01 em dash
- **Why:** The dash joins two complete sentences. Two sentences read faster on a phone. The detail line ("Strangers out here are worth a hello…") is good and stays.

### tutorial.json · free · text (UI)

- **Before (13 words):** Free flight: mine, trade and take jobs. Your journal is in the menu.
- **After (13 words):** Free flight: mine, trade and take jobs. Your Journal is in the Menu.
- **Rules:** house words
- **Why:** On-screen names are capitalised everywhere else (Menu, Journal, Trade). One-word fix for consistency.

## Lesson cards

### tutorial.json · lesson.trade-memory (PIP (was an unattributed "I"))

- **Before (36 words):** I keep every price you have seen. Trade shows the best run you know from here. / Remembered prices are the ones you saw; other ships trade too. A full hold is how a run is sized.
- **After (29 words):** PIP: I've logged every price you've seen. Trade shows the best run from here. / Logged prices go stale: other ships trade too. Runs are sized for a full hold.
- **Rules:** wrong speaker, voice card, A01 economy
- **Why:** Same problem as the fit step: an "I" with no owner. Keeping records is on PIP's card, so it is his line. "A full hold is how a run is sized" becomes plain.

### tutorial.json · lesson.escrow (UI)

- **Before (47 words):** Escorts are paid into escrow: the credits leave now and reach them only when you deliver a load. / A lost escort's share comes straight back, and all of it does if you dismiss them while docked, are towed, or recall the trip. Escrow is never lost unfairly.
- **After (38 words):** Escorts are paid into escrow. They get it only when you deliver a load. / If an escort is lost, their share comes back. Dismiss them while docked, get towed or recall the trip, and all of it does.
- **Rules:** §7 budget, T17/T29 summary line
- **Why:** The detail was 30 words plus a closing reassurance. "Escrow is never lost unfairly" restates the sentence before it as a slogan; the rules already prove it.

### tutorial.json · lesson.raider (UI)

- **Before (16 words):** Raider! Tap it, then ATTACK: your guns fire on their own once it is in range.
- **After (13 words):** Raider! Tap it, then ATTACK. Your guns fire on their own in range.
- **Rules:** one instruction per line
- **Why:** Small: the instruction and the reassurance become two sentences. The detail line about running for a dock is good and stays.

## Brrk first contact (PIP, the translator, Brrk)

### brrk-first-contact.json · pip-fix (PIP)

- **Before (34 words):** The translator's been asleep since the contract folded. The manual says to run a full diagnostic. The previous owner's note, taped inside the manual, says: hit it on the left, where the dent is.
- **After (29 words):** Translator's been dark since the contract folded. Manual says: run a full diagnostic. Previous owner's note, taped inside the manual, says: hit it on the left, by the dent.
- **Rules:** voice card, §7 box budget
- **Why:** The joke was already right (he trusts the scribble). The change is rhythm: clipped log phrasing, so PIP sounds like a ship system rather than a narrator. 35 words down to 28.

### brrk-first-contact.json · diagnostic (the translator, then PIP)

- **Before (34 words):** [TRANSLATOR: DIAGNOSTIC RUNNING. TIME REMAINING: THREE HOURS, FIFTY-NINE MINUTES. PLEASE ENJOY THIS SILENCE.] That's the translator talking. It talks fine; it just doesn't translate. Outside, Brrk is clicking in a way I'd call pointed.
- **After (24 words):** [TRANSLATOR: DIAGNOSTIC RUNNING. TIME REMAINING: THREE HOURS, FIFTY-NINE MINUTES. PLEASE ENJOY THIS SILENCE.] Click rate outside is up forty percent. I'd call that pointed.
- **Rules:** explaining the joke, T26 knowledge, voice card
- **Why:** PIP explained the translator's joke to the player straight after it landed. Cut. "Brrk" became a measurement, because PIP doesn't know Brrk's name yet: nobody has been translated.

### brrk-first-contact.json · mostly (PIP)

- **Before (32 words):** Mostly working. It speaks Clicktrade in its own voice, not Brrk's, and that voice has opinions about vowels. If it sounds odd, it is odd. The subtitles are what it's sure of.
- **After (19 words):** Translation at 81%. The voice is the translator's, not Brrk's, and it has opinions about vowels. Trust the subtitles.
- **Rules:** T17 aphorism, voice card, layer A
- **Why:** This line carries one fact the player needs (the voice is the machine's, the subtitles are reliable). "If it sounds odd, it is odd" was a neat-sounding nothing. PIP gives a number where a person would give a feeling. The "not Brrk's" contrast stays because it corrects a real misunderstanding.

### brrk-first-contact.json · hail (Brrk)

- **Before (42 words):** Klik! As I was saying, contractor: you have arrived at the precise moment of my embarrassment. My sandwich press has welded itself to the favour ledger, and the ledger is bolted to the engine. I cannot move, and worse, I cannot eat.
- **After (31 words):** Klik! As I was saying, contractor: my sandwich press has welded itself to the favour ledger, and the ledger is bolted to the engine. I cannot move. Worse, I cannot eat.
- **Rules:** T13 naming the emotion, §7 box budget
- **Why:** "The precise moment of my embarrassment" tells you how Brrk feels; the welded sandwich press already shows it, and it is funnier unannounced. 44 words to 31.

### brrk-first-contact.json · hail · choice 1 (player)

- **Before (8 words):** Hold still. I'll cut it loose — no charge.
- **After (8 words):** Hold still. I'll cut it loose for free.
- **Rules:** T01 em dash
- **Why:** Choices are the player's voice: short and plain. The em dash goes; the meaning stays.

### brrk-first-contact.json · freed-gift (Brrk)

- **Before (61 words):** No charge?! Then I am in your debt, and a Klykk in debt is a dangerous friend. Take one hundred and fifty credits — this is not payment, it is a deposit against the favour, which remains outstanding and ENORMOUS. I have written it down. Three times, one per arm. Klik-klik! That means hello, and that my ledger is open to you.
- **After (50 words):** No charge?! Then I owe you, contractor, and a Klykk does not forget a debt. Take one hundred and fifty credits. Not payment! A deposit against the favour, which remains ENORMOUS. I have written it down three times, once per arm. Klik-klik: hello, and my ledger is open to you.
- **Rules:** T01 em dash, T17 aphorism, voice card
- **Why:** "A Klykk in debt is a dangerous friend" was ominous wisdom, and it contradicts Brrk's card: for a Klykk a debt is how friendship works, not a threat. The dash becomes its own exclamation, which is how Brrk talks. Still two boxes long, which is fine for a reward beat. 60 words to 50.

### brrk-first-contact.json · leads (Brrk)

- **Before (76 words):** Three things pay in the Reach. Rock: Dock Nine is short of ferrite, so prices are good until you fill them up. Trade: buy where a thing is common, sell where it is not. Tools: a rack or a hotter laser pays for itself in a few runs. Pick one. And that transponder blinking on your dash? It is a claim key. The big rock north-east of the Dock is nobody's. I shall be here, eating.
- **After (63 words):** Three things pay in the Reach. Rock: Dock Nine is short of ferrite. Trade: buy where a thing is common, sell where it is not. Tools: a rack or a hotter laser pays for itself. Pick one. / And that transponder blinking on your dash? It is a claim key. The big rock north-east of the Dock is nobody's. I shall be here, eating.
- **Rules:** §7 budget, one idea per box
- **Why:** Two ideas in one 77-word box: the three paths, and the claim key. Split into two boxes at the idea break. The three-part list stays (it is not a T05 reflex triplet; it maps to the three choices that follow). "I shall be here, eating" is the best line in the scene and stays.

## Kept on purpose

### brrk-first-contact.json · booting (Brrk (via the translator))

- **Before (14 words):** Klik! Contractor! This is a SANDWICH… correction: DISTRESS call! Repeat: distress! Also, slightly, sandwich.
- **Rules:** kept
- **Why:** Short, specific, funny because Brrk is completely sincere. Nothing to fix.

### mara-drift-hail.json · hail and ship (Mara Venn)

- **Before (42 words):** Kestrel, Mara. I'm in the Freeport, tied up west of the dock where Sorrel can't see my paperwork. Come and find me. I've got a job, and it comes with a ship. / (What kind of ship?) The kind that isn't yours yet.
- **Rules:** kept, reference for her card
- **Why:** Already does what the bible asks: a goal, a place, one detail that tells you how she lives, and an evasive answer instead of a full one (T22 done right). Used as the reference for Mara's voice card.

### missions.json · mission.ch1.broken-contract · summary (journal)

- **Before (35 words):** Your employer folded somewhere between the inner systems and the Reach. The contract is void, the Kestrel is yours, and PIP has just woken up on emergency power. Earn your first credits at Dock Nine.
- **Rules:** kept
- **Why:** The three-part list is earned: each item is a concrete fact that changes what the player does. Clear task, clear reason, 36 words.

## Brrk first contact: rubric (bible §15, 0-4)

| Dimension | Before | After | Evidence |
|---|---:|---:|---|
| Attention fit | 2 | 3 | Boxes of 44-77 words before; all under about 35 now, the long beat split at its idea break. |
| Momentum | 3 | 3 | Unchanged: the scene already moves from static to fix to job. |
| Voice | 3 | 4 | PIP and the translator were both wry; now PIP measures and the translator pontificates. |
| Human truth | 3 | 3 | Brrk's behaviour already followed his motive. |
| Economy | 2 | 3 | Joke explanation, emotion label and aphorism cut. |
| Interactivity | 3 | 3 | Choices unchanged except the dash. |
| Clarity | 3 | 3 | The one critical fact (trust the subtitles) is now its own sentence. |
| Continuity | 3 | 4 | PIP no longer knows Brrk's name before the translator works; Klykk debt line matches the species. |
| Delivery | 2 | 3 | Em dashes gone; box lengths fit the dialogue panel. Not yet checked in the build. |
| Distinctiveness | 4 | 4 | The sandwich press, the dent, the ledger: all kept. |
| **Total** | **28** | **33** | target 32 of 40, nothing under 2 |

Scores are the writer's own judgement, which the bible says is not proof. The owner's read is the test.
