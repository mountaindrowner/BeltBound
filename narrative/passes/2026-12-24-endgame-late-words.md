# Writing pass: the four late side quests and the endgame, 2026-12-24 (candidate, to the owner)

Ticket **W1 M8-ENDGAME-WORDS** of the build plan `docs/design/endgame-side-quests-2026-12.md` (§10), branch
`m8-endgame-words`. Owner, via the lead: "Yeah, let's go to the next portion that you think." Writing only: no game code,
no content JSON, no voice render. Every line below is **candidate** until the owner reads it. B1 (M8-SIDE-LATE) copies
the late quests' lines into their slots by id; B2 (M8-ENDGAME-CONTENT) copies the endgame's. Owner decisions in force
(the plan's §12, suggested answers): all sixteen side quests are built, these four and the endgame first; Ghost in the
Gate may tell the Broken Gate's last cycle within §2.3's limits; art stays code-drawn, so no line needs a new picture.
Canon: one PROPOSED row, "The Broken Gate's last cycle", in `docs/design/living-world/CANON_LEDGER.md` §3. The twelve
earlier quests are W2a's and W2b's; nothing of theirs is written here (two specialist and one livery line that belong
to their quests are offered as suggestions, marked).

## How to read this file (for the wiring agents)

The conventions are those of `narrative/passes/2026-12-23-campaign-ch7-8-words.md` ("How to read this file"), kept
exactly so the same one-off check runs on both:
- **Dialogues.** One block per dialogue, headed by its id; file `content/dialogues/<id without "dialogue.", dots as
  dashes>.json`. Then `start`, `repeat` and `entries` in order (first match wins, `openingNode` in
  `src/domain/missions.ts`: one flag per entry, at most 8; talk and comms share it, so a transmission's entries pick
  its opening node at the moment it is sent). Each node is a heading `` #### `node` · Speaker · expression · voice … ``
  and a fenced `line` block holding its `text` exactly: a new line is `\n`, a blank line a new page (`\n\n`). Voice
  ids are `<file stem>.<node>`, then `.p2`, `.p3`: one clip per page. Under each node a choice table: id, text, `next`,
  effects and requirements in the short form below. Speakers and expressions are exactly those in
  `content/portraits.json`.
- **Short form.** `flag x` (set flag x), `takeCargo r n`, `pay n`, `blueprint plan`, `convoy start id`,
  `transmission id`; requirements `needs cargo r n`, `needs credits n`, `needs flag x "text"`, `needs standing f min n
  "text"` (the quoted text is the locked line the player reads). `repeatable` marks a choice that may be taken again.
- **Missions.** One table per mission: slot, text, short. Loader limits: title 40, summary 320 characters and 50
  words, stage 120, objective and route text 90, objective short 24 (capital first, five words at most, no colon, no
  closing stop), route short 12, reward text 160, requirement text 120. No markup, no line breaks.
- **Items.** One table per group: slot, text, limit (the character limit the loader or the plan sets; `-` where none
  exists, held to 160 here). Tokens in braces are the template's own (`{station}`, `{resource}`, `{units}`).
- **Ambience.** The `content/ambience.json` format (`docs/design/living-world/AMBIENCE_FORMAT.md`): id, kind, where,
  title or source, lines (`role: text`, joined by " / "), gate, check. Text only (CANON_LEDGER C8). Every entry has a
  `minChapter`, because the spoiler test reads ambience at its `minChapter`.
- **Gate tags** like `{gate: c1}` are for the check script: `c1` no spoiler term at all (every contact dialogue, which
  the spoiler test reads as chapter 1 until B1's extension, and everything at the party, which the plan asks to keep
  restrained); `c7` chapter 7 before the relay's log; `c8` chapter 8 before the Archive. **No text in this pass uses a
  term from the spoiler list at any gate**, including the ones played after reveal point M8 (plan §2.3, §2.4).

## Architecture (bible III.3, the scene packet; skill pass 1)

**What these words are for.**
- **Broken Oath (7.4):** a small, local wrong inside the big peace. Kade's oath at the vote is broken by his own crew,
  and the player settles it for him, by his ledger or by capture. Dory, chapter 2's stranded hauler, gets her ship back
  and her catchphrase turns over ("which right now isn't" becomes "which right now is").
- **Fleet of One (7.5):** a legend parked on a gun range. The range machine's "Range target nine. Ready." (chapter 7
  ambience) turns out to be talking about the Iron Vigil. Ivo gets sentimental; Vess gets her commission.
- **Ghost in the Gate (8.4):** the quietest scene in the late game. A gate has been asking for a ship since the ring
  lit; the player answers it and rebuilds the one entry the Archive never received. It tells one thing: the keeper
  held the gate past tolerance for one late ship, the ship did not come, the gate failed while holding. It ends on PIP
  leaving the Kestrel's transponder on.
- **Homecoming (8.5):** the work given back to the player in front of the people they did it with. Mara's toast is
  about the work, not the history; every guest remembers one real thing from the player's save.
- **The endgame:** plain, exact words for things the player chooses and counts (electives, mastery, plans, discounts),
  with personality only where a person speaks (the Archivist's restores, PIP's news).

**The single required fact per scene (layer A)** is in each objective text and in one box of the giver: where to go,
what to bring, how many. Ghost in the Gate's log is layer D: nothing in play depends on it. The guests and the montage
are layer C.

**Context verified in data and code** (each fact used in a line was checked):
- Names on screen (`content/resources.json`, `modules.json`, `hulls.json`): Coolant, Armour tiles, Power core, Relic
  fragment, Relic core, Phase matrix, Exotic matter, Optical lattice, Adaptive plates, Arc coil, Alloy plates, Volatile
  ice. Shields are **arcshells** on screen (`module.defence.shield-booster` is "Arcshell booster"), so the lattice
  booster is written as an arcshell booster. The Titan is a "Union Works bulk excavator" (so the Iron Vigil held the line
  by not moving); the Shade is a "blacked-out blockade runner"; the Reliquary a "Meridian Legacy science ship";
  `module.utility.boarding-pod` is "Boarding pod". A module reward goes to the locker.
- Places and directions (`content/sectors.json`): the range hulk is at (-1700, -700) in the Forge Graveyard, the Siege
  Line Gate at (-6400, -3000); the Den's clamp holds the house rule (`ambience.den.notice.house-rule`); the Broken
  Gate's masts are north, east and south of the ring (east of Gatewatch); the First Camp at (-3000, 1300) is south-west of
  Gatewatch (-1600, -600) and its log is wiped; the Reading Room (900, 1500) is south-east of the Archive's lens (0,
  380), twelve index plates with numbers only; the first console sits beside the Heart's north stabiliser, "older than
  the other three and wired to nothing"; Hollow-17 is the survey crew's habitat in its own sector, through the Hollow
  Gate, west-north-west of Dock Nine; the first claim (`site.anchor.first-claim`, the crew's deed, 1.3) is
  east-north-east of Dock Nine (the port's radio says "north-east"). No line gives either direction.
- Markets: the Charter Ring sells armour tiles and power cores; Dock Nine and Gatewatch sell coolant. **The Charter
  Ring's market has no coolant row** (the plan says it sells it), so no line says it does; Kade asks for coolant
  "sold at the Ring", which needs the Ring to buy it (open item for B1).
- Cast continuity (`content/dialogues/`): Dory's "the Good Enough, which right now isn't" (`dory.stranded`) and "Not
  going anywhere, literally"; Kade's "I am not angry. Anger is a cost, and I keep my costs low", "Contractor", the
  house rule and its plate; Vess's "in the hundred", "Mind the price", her garden; Ivo's kettle (missing since
  chapter 7) and his crying blamed on the room ("It was the hall", the retrospective); Brrk's sandwich deal and favour
  ledger (`brrk.helped-free`, `brrk.helped-paid`, `brrk.shared-sandwich`), "once per arm"; Tikk's good column; Sorrel's
  brass stamp and the column "for people who are not in it"; Rill's "still not famous"; the Archivist's "catalogued
  provisionally, under visitors"; PIP's and Quill's "kept the old one, beside it"; PIP's calibration at the home rock
  (`HOLLOW_CLUE`). Each is used once.
- Box limits (`src/content/load.ts`): node text 600, choices 4 a node (120 characters each), entries 8, requirement text
  120, convoy and run names 40, ship and waypoint names 30, scenario descriptions 240, contract names 40 and briefs 240,
  wing names 40. Pages 50 words (`lintNarrativeText`, `src/application/text-layout.ts`).

**Structure the words need** (departures; each recorded in DECISIONS 2026-12-24 W1 for the lead, the plan's §9 rule):
1. **Mara's toast moves to a party contact.** An entry tests one flag, and the toast needs two (the party, and which
   ending). So: `contact.mara-party` ("Mara Venn · Second Opinion", same place and sprite) appears with
   `side.homecoming.party`, never leaves, dialogue `dialogue.mara.homecoming-party` (entries by ending, then `after`);
   `contact.mara-homecoming` gains `leavesWith: side.homecoming.party`, so one Mara stands at the dock at a time. The
   toast objective is `flag side.homecoming.toast` at `contact.mara-party`. The name follows the guests'
   `dialogue.<speaker>.homecoming-party`.
2. **Dory's ending line is a transmission**, `dialogue.dory.broken-oath-home`, sent by 7.4's rewards (same reason: her
   `return` node would need "settled and an ending"). Entries `ending.open`, `ending.license`; the start node serves the
   seal and "no decision yet", which the plan gives the same words ("no change").
3. **Ghost in the Gate's ending line opens the log** instead of closing it (entries pick the opening node), and Ivo's
   `fleet-of-one-home` has two ending entries with the start node serving the seal and "no decision yet" (the plan's
   seal line, "nobody asked, it is just home", reads true for both).
4. **The Archive's restores need five flags**, `legacy.restore-1` to `legacy.restore-5`, set by each restore choice, so
   the dialogue can show the next plan in order: six restore entries (five, and "all restored") beside the existing two
   is eight of eight.
5. **Kade at the party:** a contact appears on one flag, and the plan's "only if by-ledger or pledged to the Wake" is
   two. His dialogue has a node for every state, including an uninvited one; the suggestion is that he always comes.
   If B1 keeps the plan's rule, it needs one more flag set by both.

**Voices loaded** (cards): PIP, Mara, Ivo, Kade, Brrk, Archivist-7 (`character-voices.md`); Sorrel, Vess
(`cards-factions.md`); Quill, Rill, Dory (`cards-reach.md`); Tikk and the Klykk table (`cards-klykk.md`). Every speaker's
shipped dialogue was read before their lines. No new speaker; no line for the translator (Brrk speaks through it, so his
words are already the translation). Ambient roles are unnamed.

---

## Lines, 7.4 Broken Oath

<!-- check: dialogues -->

### `dialogue.dory.broken-oath-call` {gate: c7}

Transmission, 7.4's start effects. File `dory-broken-oath-call.json` · start `call` · repeat `null` · no entries.

#### `call` · Dory Kask · wry · voice `dory-broken-oath-call.call`, `dory-broken-oath-call.call.p2`
```line
Dory Kask, from a desk at the Charter Ring, which is where you end up when somebody takes your ship.

At the vote, Kade swore on the Den's ledger that no Red Wake crew would touch Lantern Row.
Then one of his prize crews took the Good Enough. With the Row's water still in her tanks.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | On my way. | null | |
| `who` | Which crew? | `who` | |

#### `who` · Dory Kask · wry · voice `dory-broken-oath-call.who`
```line
They call themselves the Fair Share. Four of them and a Shade.
The name's the only honest thing about them.
I'm at the Lantern Row desk, by the Ring.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | On my way. | null | |

### `dialogue.dory.broken-oath` {gate: c1}

Contact `contact.dory-oath` ("Dory Kask · Lantern Row desk", Siege Line, by the Charter Ring; appears with
`side.broken-oath.lead`, leaves with `side.broken-oath.done`). File `dory-broken-oath.json` · start `offer` · repeat
`null`.

| # | flag | node |
|---|---|---|
| 1 | `side.broken-oath.by-capture` | `back-capture` |
| 2 | `side.broken-oath.by-ledger` | `back-ledger` |
| 3 | `side.broken-oath.accepted` | `waiting` |

#### `offer` · Dory Kask · wry · voice `dory-broken-oath.offer`, `dory-broken-oath.offer.p2`
```line
Dory. Welcome to my desk. It's a crate. The Mutual says it's a desk.
The Good Enough was running water out to the Row when the Fair Share came alongside. A Red Wake prize crew, inside Kade's own oath.

They let me off at the Ring. Very polite. Kept the ship.
Kade will know where they are. Or you can track them yourself.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `take` | I'll get your ship back. | `taken` | `flag side.broken-oath.accepted` |
| `why` | Why not ask Kade yourself? | `why` | |
| `bye` | Not right now. | null | |

#### `why` · Dory Kask · neutral · voice `dory-broken-oath.why`
```line
I did. He listened, very politely, and wrote something down.
He won't shoot his own crew in his own house. He'd like somebody else to settle it. Then his books balance and his hands stay clean.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `take` | I'll settle it. | `taken` | `flag side.broken-oath.accepted` |
| `bye` | Let me think. | null | |

#### `taken` · Dory Kask · relieved · voice `dory-broken-oath.taken`
```line
Thanks. Kade keeps his ledger at the Den. Ask him where they're anchored. He'll tell you, if he still likes you.
If he doesn't, they're outside his clamp, where his house rule stops. Go and find them.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | On it. | null | |

#### `waiting` · Dory Kask · wry · voice `dory-broken-oath.waiting`
```line
Still a crate. Still a desk.
Kade's at the Den, and the Fair Share's somewhere outside his clamp.
Lantern Row has started counting its water in cups.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Hang on. | null | |

#### `back-ledger` · Dory Kask · relieved · voice `dory-broken-oath.back-ledger`
```line
The Fair Share handed her back. No shots. Just Kade closing a page, and the Row getting its coolant.
She's tied up at the Ring, a little emptier and a lot more mine. Say the word and I'll take her home.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `home` | Take her home, Dory. | null | `flag side.broken-oath.returned` |

#### `back-capture` · Dory Kask · relieved · voice `dory-broken-oath.back-capture`
```line
You took the Shade. The Fair Share's crew are walking home, and Kade says they're not his, so it's a long walk.
The Good Enough's tied up at the Ring. Say the word and I'll take her home.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `home` | Take her home, Dory. | null | `flag side.broken-oath.returned` |

### `dialogue.dory.broken-oath-home` {gate: c7}

Transmission, **new id** (departure 2), sent by 7.4's rewards. File `dory-broken-oath-home.json` · start `home` ·
repeat `null`. The start node is the seal's and the "no decision yet" line (the plan: "seal, no change").

| # | flag | node |
|---|---|---|
| 1 | `ending.open` | `home-open` |
| 2 | `ending.license` | `home-license` |

#### `home` · Dory Kask · relieved · voice `dory-broken-oath-home.home`
```line
Dory Kask, on the Good Enough, which right now is.
Water's in at Lantern Row. They're still drinking it out of cups, out of habit.
The Fair Share left their [[BOARDING POD]] clamped to my hull. It's in your locker. Call it rent.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Fly safe, Dory. | null | |

#### `home-open` · Dory Kask · relieved · voice `dory-broken-oath-home.home-open`
```line
Dory Kask, on the Good Enough, which right now is.
Water's in at Lantern Row. The public channel read out the Fair Share's names, twice. Their mothers called.
They left their [[BOARDING POD]] clamped to my hull. It's in your locker. Call it rent.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Fly safe, Dory. | null | |

#### `home-license` · Dory Kask · relieved · voice `dory-broken-oath-home.home-license`
```line
Dory Kask, on the Good Enough, which right now is.
A coalition checkpoint logged me home: one hauler, one load of water, no pirates. First form I've ever liked.
The Fair Share left their [[BOARDING POD]] clamped to my hull. It's in your locker. Call it rent.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Fly safe, Dory. | null | |

### `dialogue.kade.broken-oath` {gate: c1}

Contact `contact.kade-oath` ("Captain Kade · the ledger", the Den, beside `contact.kade-den`; appears with
`side.broken-oath.lead`, leaves with `side.broken-oath.done`). File `kade-broken-oath.json` · start `early` · repeat
`null`. Kade disowns the crew the moment the player takes the job (`entry`).

| # | flag | node |
|---|---|---|
| 1 | `side.broken-oath.by-capture` | `after-capture` |
| 2 | `side.broken-oath.by-ledger` | `after-ledger` |
| 3 | `side.broken-oath.ledger-closed` | `closed` |
| 4 | `side.broken-oath.told` | `told-again` |
| 5 | `side.broken-oath.accepted` | `entry` |

#### `early` · Captain Kade · neutral · voice `kade-broken-oath.early`
```line
Contractor. You have the look of someone on their way to Dory Kask.
One entry in my ledger is open. Hear her first. Then come back, and we will discuss my books.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Later, Kade. | null | |

#### `entry` · Captain Kade · stern · voice `kade-broken-oath.entry`, `kade-broken-oath.entry.p2`
```line
Contractor. At the vote I swore on this ledger that no Red Wake crew would touch Lantern Row. The Fair Share touched it.
They are not my crew. They are an entry I have not closed.

I will not shoot a crew in my own house. The house rule binds me first.
So. You can close the entry for me… or you can close the crew.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `where` | Where are they anchored? | `told` | needs standing `faction.red-wake` min -20 "Kade will not hear a captain who shot his crews this week" · `flag side.broken-oath.told` |
| `ledger` | How do I close the entry? | `ledger` | |
| `close` | The Row has its coolant. Close it. | `closing` | `flag side.broken-oath.ledger-closed` |
| `bye` | I'll find them myself. | null | |

#### `told` · Captain Kade · neutral · voice `kade-broken-oath.told`
```line
Outside my clamp, where my rule stops and theirs begins. They are sitting on Dory's hauler and calling it profit.
Their Shade has surrender terms. They are very proud of them. Make them use them, or board it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ledger` | Or I close the entry. How? | `ledger` | |
| `bye` | I'll go and see them. | null | |

#### `ledger` · Captain Kade · neutral · voice `kade-broken-oath.ledger`, `kade-broken-oath.ledger.p2`
```line
Lantern Row lost a hauler's worth of water. Sell 60 [[COOLANT]] at the Charter Ring, for the Row. Then tell me, and I close the entry.

The Fair Share will hand the hauler back, because I tell them to, and they would still like a share of something.
No shots. The Row drinks. My books balance.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `where` | And if I'd rather find them? | `told` | needs standing `faction.red-wake` min -20 "Kade will not hear a captain who shot his crews this week" · `flag side.broken-oath.told` |
| `bye` | Sixty coolant. Back soon. | null | |

#### `told-again` · Captain Kade · neutral · voice `kade-broken-oath.told-again`
```line
Contractor. Outside my clamp: a Shade with surrender terms, and Dory's hauler.
Or sixty [[COOLANT]] for the Row, sold at the Ring, and I close the entry. Either balances.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `close` | The Row has its coolant. Close it. | `closing` | `flag side.broken-oath.ledger-closed` |
| `bye` | I'm working on it. | null | |

#### `closing` · Captain Kade · pleased · voice `kade-broken-oath.closing`, `kade-broken-oath.closing.p2`
```line
Sold, or about to be. I will take your word. It goes in the book either way, and the book has a long memory.

Once the Row has its coolant, the Fair Share hands back the hauler. I have told them.
I am not angry. Anger is a cost, and today mine is very low.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Pleasure doing business. | null | |

#### `closed` · Captain Kade · neutral · voice `kade-broken-oath.closed`
```line
The entry is closed. When the Row has its sixty [[COOLANT]], the Fair Share hands back the hauler.
I have told them twice. Once was for them. Twice is for my records.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Understood. | null | |

#### `after-ledger` · Captain Kade · pleased · voice `kade-broken-oath.after-ledger`
```line
Contractor. The Row has its water, and my ledger has no loss on it. You have saved me the price of a crew.
I do not say thank you. I write it down. It is written.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | I'll take it. | null | |

#### `after-capture` · Captain Kade · rueful · voice `kade-broken-oath.after-capture`
```line
Contractor. You took the Fair Share. They were not mine. I said so, and it is in the book.
It still cost me a Shade I was not using. I have entered it as a donation.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Generous of you. | null | |

---

## Lines, 7.5 Fleet of One

### `dialogue.ivo.fleet-of-one-call` {gate: c7}

Transmission, 7.5's start effects. File `ivo-fleet-of-one-call.json` · start `call` · repeat `null` · no entries.

#### `call` · Ivo Serrat · pleased · voice `ivo-fleet-of-one-call.call`, `ivo-fleet-of-one-call.call.p2`
```line
Ivo Serrat, Belt Union claims office. Today, also the Union's sentimental department.
That range hulk on the old gun range in the Forge Graveyard? It's the Iron Vigil.

A Titan that held the Siege Line by itself in the first rush. The fleet of one. There's a song.
Some clerk parked it on the range and wrote it off. I want it home. Vess Nine is at the range. She wants the commission.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | I'll go and see Vess. | null | |
| `song` | How does the song go? | `song` | |

#### `song` · Ivo Serrat · wary · voice `ivo-fleet-of-one-call.song`
```line
Eleven verses. It rhymes "Vigil" with "vigil". The miners love it.
It held because a Titan doesn't move unless somebody asks it nicely. Nobody asked.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | I'll go and see Vess. | null | |

### `dialogue.vess.fleet-of-one` {gate: c1}

Contact `contact.vess-vigil` ("Vess Nine · the Vigil job", Forge Graveyard, beside the range; appears with
`side.fleet-of-one.lead`, leaves with `side.fleet-of-one.done`). File `vess-fleet-of-one.json` · start `offer` ·
repeat `null`. The `patched` node's tow choices are `repeatable`, so a lost tow restarts from here (plan §2.2).

| # | flag | node |
|---|---|---|
| 1 | `side.fleet-of-one.towed` | `towed` |
| 2 | `side.fleet-of-one.patched` | `patched` |
| 3 | `side.fleet-of-one.accepted` | `parts` |

#### `offer` · Vess Nine · neutral · voice `vess-fleet-of-one.offer`, `vess-fleet-of-one.offer.p2`
```line
Vess Nine. Ivo calls it the Iron Vigil. The range called it target nine. The Red Wake's breakers call it armour, by the tile.
I call it a commission, and I would like it before they do.

First, read it with a [[DEEP SCAN]], so we know what still holds. Then I patch it fit to tow, and we bring it out.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `take` | Let's bring it out. | `parts` | `flag side.fleet-of-one.accepted` |
| `breakers` | The Red Wake want it? | `breakers` | |
| `bye` | Later. | null | |

#### `breakers` · Vess Nine · neutral · voice `vess-fleet-of-one.breakers`
```line
Kade's breakers want the plate. Good plate. Every practice round the Union ever fired bounced off it.
They will not shoot me at the range. They might shoot the tow. That is why you are coming.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `take` | Then I'm coming. | `parts` | `flag side.fleet-of-one.accepted` |
| `bye` | Let me think. | null | |

#### `parts` · Vess Nine · neutral · voice `vess-fleet-of-one.parts`
```line
Scan it, if you have not. Then bring me 12 [[ARMOUR TILES]] and 4 [[POWER CORES]]. The Charter Ring sells both.
Tiles for the holes it is proudest of. Cores so its own clamps hold the tow.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `give` | Here are the parts. | `patched` | needs cargo `resource.armour-tile` 12 · needs cargo `resource.power-core` 4 · `takeCargo resource.armour-tile 12` · `takeCargo resource.power-core 4` · `flag side.fleet-of-one.patched` |
| `bye` | I'll bring them. | null | |

#### `patched` · Vess Nine · pleased · voice `vess-fleet-of-one.patched`, `vess-fleet-of-one.patched.p2`
```line
Patched. It will float behind a tug. Today, for a Titan, that is heroic.
If a tow goes wrong, the tugs come back here. So does the Vigil. Titans are hard to lose.

The tow runs from the range to the Siege Line Gate, slowly. The breakers know the way too.
Choose how it travels.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `escort` | Tow it now. I'll fly cover. | `go-escort` | `convoy start convoy.red-meridian.vigil-tow` · repeatable |
| `writ` | Pay the Den's salvage writ. (8,000 Cr) | `go-writ` | needs credits 8000 · `pay 8000` · `convoy start convoy.red-meridian.vigil-tow-quiet` · repeatable |
| `kade` | Kade owes me one. | `go-kade` | needs flag `side.broken-oath.done` "Kade owes you nothing yet" · `convoy start convoy.red-meridian.vigil-tow-quiet` · repeatable |
| `later` | Not yet. | null | |

#### `go-escort` · Vess Nine · neutral · voice `vess-fleet-of-one.go-escort`
```line
The tugs are moving. Two places on the way where I would wait, if I were a breaker, and I was once.
Keep them off the tow. The Vigil has enough holes.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Flying cover. | null | |

#### `go-writ` · Vess Nine · neutral · voice `vess-fleet-of-one.go-writ`
```line
The writ is filed. The breakers will watch it go past and do nothing, which they hate.
Fly alongside anyway. Paper stops most people. Most.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Flying alongside. | null | |

#### `go-kade` · Vess Nine · neutral · voice `vess-fleet-of-one.go-kade`
```line
Kade sent his breakers one word. I did not hear it. They have gone very quiet.
Fly alongside anyway. Quiet is not the same as asleep.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Flying alongside. | null | |

#### `towed` · Vess Nine · fond · voice `vess-fleet-of-one.towed`
```line
It is out. Ivo cried on the channel. He says it was static.
It is at the Charter Ring now, at forty in the hundred. Restore it at a [[SHIPYARD]] on any of your claims. Mind the price. It is still cheaper than a Titan.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thanks, Vess. | null | |

### `dialogue.ivo.fleet-of-one-home` {gate: c7}

Transmission, the `restore` stage's effects. File `ivo-fleet-of-one-home.json` · start `home` · repeat `null`. The
start node is the seal's and the "no decision yet" line (departure 3).

| # | flag | node |
|---|---|---|
| 1 | `ending.open` | `home-open` |
| 2 | `ending.license` | `home-license` |

#### `home` · Ivo Serrat · pleased · voice `ivo-fleet-of-one-home.home`, `ivo-fleet-of-one-home.home.p2`
```line
Ivo. The Iron Vigil is restored and in your hangar. A Titan, whole, for the first time since the first rush.
Nobody's asked for a parade. Nobody's asked for anything. It's just home.

Vess's yard crew is yours for heavy recoveries: half the tow fee, a quarter off the parts and the time.
I've put the kettle on. I found the kettle.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thanks, Ivo. | null | |

#### `home-open` · Ivo Serrat · pleased · voice `ivo-fleet-of-one-home.home-open`, `ivo-fleet-of-one-home.home-open.p2`
```line
Ivo. The Iron Vigil is restored and in your hangar. A Titan, whole, for the first time since the first rush.
It'll be on the public channel by supper. Somebody's already singing all eleven verses.

Vess's yard crew is yours for heavy recoveries: half the tow fee, a quarter off the parts and the time.
I've put the kettle on. I found the kettle.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thanks, Ivo. | null | |

#### `home-license` · Ivo Serrat · pleased · voice `ivo-fleet-of-one-home.home-license`, `ivo-fleet-of-one-home.home-license.p2`
```line
Ivo. The Iron Vigil is restored and in your hangar. A Titan, whole, for the first time since the first rush.
The coalition wants it in a parade. I told them a Titan parades at about the speed of paperwork.

Vess's yard crew is yours for heavy recoveries: half the tow fee, a quarter off the parts and the time.
I've put the kettle on. I found the kettle.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thanks, Ivo. | null | |

---

## Lines, 8.4 Ghost in the Gate

The canon this quest tells, and its limits, are the PROPOSED ledger row "The Broken Gate's last cycle": the keeper held
the gate open past its tolerance for one late inbound ship; the ship did not arrive; the gate failed while holding.
Never said: who or what the keeper was, the ship's designation or origin, why it was late, dates, Earth, why only one
settlement lived. The three pieces are read by deep scan; what each holds is told by the Archivist at assembly (a
landmark has no scan text of its own).

### `dialogue.rill.ghost-watch` {gate: c1}

Contact `contact.rill-ghost` ("Rill · the ghost watch", Broken Gate, by the beacon chain; appears with
`side.ghost-gate.lead`, leaves with `side.ghost-gate.done`). File `rill-ghost-watch.json` · start `offer` · repeat
`null`. The `offer` stage's effects arm `vault.terminus.ring-echo` when `take` is chosen.

| # | flag | node |
|---|---|---|
| 1 | `side.ghost-gate.assembled` | `assembled` |
| 2 | `side.ghost-gate.answered` | `answered` |
| 3 | `side.ghost-gate.accepted` | `watch` |

#### `offer` · Rill · unimpressed · voice `rill-ghost-watch.offer`, `rill-ghost-watch.offer.p2`
```line
You again. Still not famous. I'm still checking.
Since the ring lit, my beacon chain keeps catching a handshake from its dead side. Every few minutes. A gate, asking for a ship.

Same notes, same rest, then nothing. The Choir call it the ghost. I call it a hook nobody finished.
Answer it. Maybe it stops. It's ruining my chain's tuning.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `take` | I'll answer it. | `how` | `flag side.ghost-gate.accepted` |
| `sing` | Sing it for me. | `sing` | |
| `bye` | Later, Rill. | null | |

#### `sing` · Rill · singing · voice `rill-ghost-watch.sing`
```line
(Sung, flat on purpose.) Ask… and ask again… and hold…
…and then a rest that never ends.
It's a question with the answer cut off. Terrible for business.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `take` | I'll answer it. | `how` | `flag side.ghost-gate.accepted` |
| `bye` | Later, Rill. | null | |

#### `how` · Rill · neutral · voice `rill-ghost-watch.how`
```line
The three masts round the ring have consoles at their feet: north, east and south.
[[DEEP SCAN]] each console. Its glyph says where it falls in the handshake. Wake them in that order.
Get it wrong and the masts shout, and the sentries wake up cross.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | In order. Got it. | null | |

#### `watch` · Rill · unimpressed · voice `rill-ghost-watch.watch`
```line
Still asking. Consoles at the feet of the north, east and south masts.
[[DEEP SCAN]] each one for its glyph, then wake them in the handshake's order.
I'll be here, tuning around it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | On my way. | null | |

#### `answered` · Rill · neutral · voice `rill-ghost-watch.answered`
```line
It stopped asking. Now it hums one number, flat, and that's all.
PIP says it's an Archive index. The Archive's lens likes numbers. Take it there.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | To the Archive. | null | |

#### `assembled` · Rill · singing · voice `rill-ghost-watch.assembled`
```line
The Archive put it back together? Then you've heard it, or you're about to.
(Sung, quiet.) Ask… and ask again… and hold…
I'll write it a last line. A proper one. It's waited long enough for an ending.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Write it well. | null | |

### `dialogue.pip.ghost-answer` {gate: c8}

Transmission, the `answer` stage's effects. File `pip-ghost-answer.json` · start `note` · repeat `null`.

#### `note` · PIP · thinking · voice `pip-ghost-answer.note`, `pip-ghost-answer.note.p2`
```line
Handshake answered. All three masts, in order. The ghost has stopped asking.
It sent one thing back: an index number, with a mark on it. Entry incomplete. Held.

The number is the Archive's. Archivist-7 will know what is missing.
I would also like to know. Professionally.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | To the Archive. | null | |

### `dialogue.archivist.missing-entry` {gate: c1}

Contact `contact.archivist-7-ghost` ("Archivist-7 · the missing entry", the Archive, at `landmark.archive.reading-room`;
sprite `station.meridian-archivist`; suggested: appears with `side.ghost-gate.lead`, leaves with `side.ghost-gate.done`).
File `archivist-missing-entry.json` · start `early` · repeat `null`. Both assemble choices need the three deep scans;
the `assemble` stage's effects send `dialogue.archivist.ghost-log`.

| # | flag | node |
|---|---|---|
| 1 | `side.ghost-gate.assembled` | `after` |
| 2 | `side.ghost-gate.answered` | `pieces` |

#### `early` · Archivist-7 · neutral · voice `archivist-missing-entry.early`
```line
Received. A reader at the second lens.
The record of the Broken Gate is complete but for one entry: its last operating cycle. It was never entered here.
No request concerning it has reached this lens.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Noted. | null | |

#### `pieces` · Archivist-7 · answering · voice `archivist-missing-entry.pieces`, `archivist-missing-entry.pieces.p2`
```line
Received. The index number from the ring. Index plate eleven: the Broken Gate. Every cycle entered, but the last.
The last cycle was kept in three other places.

One: the First Camp's log. It was wiped. A wipe keeps its timings.
Two: the index plates in this Reading Room.
Three: the first console in the Heart Chamber, which was kept beside the record.
Read each with a [[DEEP SCAN]]. Bring them to this lens.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `enter` | Enter it in the record. | `entered` | needs flag `scanned.landmark.broken-gate.first-camp` "The First Camp's log is not yet read" · needs flag `scanned.landmark.archive.reading-room` "The Reading Room's plates are not yet read" · needs flag `scanned.landmark.heart.first-console` "The first console is not yet read" · `flag side.ghost-gate.entered` · `flag side.ghost-gate.assembled` |
| `beside` | Keep it beside the record. | `kept` | the same three requirements · `flag side.ghost-gate.beside` · `flag side.ghost-gate.assembled` |
| `difference` | What's the difference? | `difference` | |
| `bye` | I'll bring them. | null | |

#### `difference` · Archivist-7 · neutral · voice `archivist-missing-entry.difference`
```line
Entered: authenticated, indexed, part of the record.
Beside: kept next to the record, not authenticated, readable by anyone who asks.
The reading is the same. The shelf is different.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `enter` | Enter it in the record. | `entered` | the same three requirements · `flag side.ghost-gate.entered` · `flag side.ghost-gate.assembled` |
| `beside` | Keep it beside the record. | `kept` | the same three requirements · `flag side.ghost-gate.beside` · `flag side.ghost-gate.assembled` |
| `bye` | I'll bring the pieces. | null | |

#### `entered` · Archivist-7 · answering · voice `archivist-missing-entry.entered`
```line
Entered. Index plate eleven is complete.
The entry follows, as it was kept. I will read it to you.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Go on. | null | |

#### `kept` · Archivist-7 · answering · voice `archivist-missing-entry.kept`
```line
Kept beside. Index plate eleven is complete in every place but one, and that place is marked.
The entry follows, as it was kept. I will read it to you.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Go on. | null | |

#### `after` · Archivist-7 · neutral · voice `archivist-missing-entry.after`
```line
Received. The entry is assembled. It is in your messages, and it is here.
Both copies are accurate.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thank you. | null | |

### `dialogue.archivist.ghost-log` {gate: c8}

Transmission, the `assemble` stage's effects. File `archivist-ghost-log.json` · start `cycle` · repeat `null`. The
ending line opens the log (departure 3); before the decision the log starts at `cycle`. Every way out sets
`side.ghost-gate.heard` (the `hear` stage). Journal > Messages keeps it, as other transmissions are kept.

| # | flag | node |
|---|---|---|
| 1 | `ending.open` | `open` |
| 2 | `ending.license` | `license` |
| 3 | `ending.seal` | `seal` |

#### `open` · Archivist-7 · answering · voice `archivist-ghost-log.open`
```line
Received. Under the open record, this entry will also be read on the public channels.
It is read here first.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | Read it. | `cycle` | |

#### `license` · Archivist-7 · answering · voice `archivist-ghost-log.license`
```line
Received. Under the charter, a copy of this entry is filed with the coalition desk.
It is read here first.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | Read it. | `cycle` | |

#### `seal` · Archivist-7 · answering · voice `archivist-ghost-log.seal`
```line
Received. This entry is kept with the sealed controls. Sealed is not unreadable.
It is read here first.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | Read it. | `cycle` | |

#### `cycle` · Archivist-7 · answering · voice `archivist-ghost-log.cycle`, `archivist-ghost-log.cycle.p2`, `archivist-ghost-log.cycle.p3`
```line
The Broken Gate. Last operating cycle. Three sources, one account.
One: the handshake. A gate requesting a ship. Repeated until today.

Two: the index. One vessel inbound, logged as expected. Then logged as late. Its designation is not entered.
Three: the first console, in the keeper's hand. Hold open. Hold open. Hold past tolerance.

The ship did not arrive.
The gate failed while holding.
That is the whole entry. The keeper is not identified. Where the ship came from is not in the record.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `more` | That's all of it? | `close` | |
| `heard` | Thank you, Archivist. | null | `flag side.ghost-gate.heard` |

#### `close` · Archivist-7 · neutral · voice `archivist-ghost-log.close`
```line
That is all of it. The ring has its last entry. It will not ask again.
You were catalogued provisionally, under visitors. I have moved you to readers.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `heard` | Thank you, Archivist. | null | `flag side.ghost-gate.heard` |
| `pip` | PIP? | `pip` | |

#### `pip` · PIP · neutral · voice `archivist-ghost-log.pip`
```line
Logged. Tolerance: exceeded. Margin: not entered. Ship: late.
I have left our transponder on. No reason. It costs very little.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `heard` | Leave it on. | null | `flag side.ghost-gate.heard` |

---

## Lines, 8.5 Homecoming

### `dialogue.mara.homecoming` (extended) {gate: c1}

Contact `contact.mara-homecoming` (exists; appears with `reach.decided`; **gains `leavesWith: side.homecoming.party`**,
departure 1). File `mara-homecoming.json` · start `home` (exists, kept word for word with its clip) · repeat `null`.
New entries and nodes:

| # | flag | node |
|---|---|---|
| 1 | `side.homecoming.accepted` | `progress` |
| 2 | `side.homecoming.lead` | `offer` |

#### `offer` · Mara Venn · wary · voice `mara-homecoming.offer`, `mara-homecoming.offer.p2`
```line
Venn. Kestrel, Dock Nine wants to throw you a party. I told them you'd hate it.
They're doing it anyway. Nobody here listens to me. It's why I stay.

Before the party, go and look at Hollow-17. Your first deed came from there.
Then put something on the founder's board, whatever you've built. Then come home, and I'll make a toast. I'm told it's traditional.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `yes` | Fine. A party. | `yes` | `flag side.homecoming.accepted` |
| `board` | Put what on the board? | `board` | |
| `bye` | Not yet, Mara. | null | |

#### `board` · Mara Venn · neutral · voice `mara-homecoming.board`
```line
Dock Nine keeps a board for founders. Work, not speeches.
A hundred [[ALLOY PLATES]] from your claims. Or five ships, two of them on fleet orders. Or twenty-five thousand profit on trade. Or six drones on your first rock.
Pick one. They'll argue about it either way.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `yes` | Fine. A party. | `yes` | `flag side.homecoming.accepted` |
| `bye` | Let me think about it. | null | |

#### `yes` · Mara Venn · pleased · voice `mara-homecoming.yes`
```line
Good. Hollow-17 first, out the Hollow Gate. Take your time.
They're still hanging lights. Badly.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | On my way. | null | |

#### `progress` · Mara Venn · neutral · voice `mara-homecoming.progress`
```line
Kestrel. Hollow-17, the board, then home.
Brrk's in charge of food. I'm in charge of stopping Brrk.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Good luck with that. | null | |

### `dialogue.mara.homecoming-party` {gate: c1}

Contact `contact.mara-party` (**new**, departure 1: "Mara Venn · Second Opinion", Dock Nine, at `contact.mara-homecoming`'s
place and sprite; appears with `side.homecoming.party`, never leaves). File `mara-homecoming-party.json` · start
`toast` · repeat `null`. Only one entry matches during the party (the ending), and `after` once the mission is done.
The `drink` choice sets the toast objective; the mission completing opens the exhibition.

| # | flag | node |
|---|---|---|
| 1 | `side.homecoming.done` | `after` |
| 2 | `ending.open` | `toast-open` |
| 3 | `ending.license` | `toast-license` |
| 4 | `ending.seal` | `toast-seal` |

#### `toast` · Mara Venn · pleased · voice `mara-homecoming-party.toast`
```line
Venn. You came. Everybody's here, and they've all got a story about you. Most of them are true.
Talk to people. When you're ready, I'll make the toast.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ready` | I'm ready. | `glass` | |
| `later` | Give me a minute. | null | |

#### `toast-open` · Mara Venn · pleased · voice `mara-homecoming-party.toast-open`
```line
Venn. You came. Half the Reach is on the channel since you opened it up, and the other half's at this bar.
Talk to people. When you're ready, I'll make the toast.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ready` | I'm ready. | `glass` | |
| `later` | Give me a minute. | null | |

#### `toast-license` · Mara Venn · pleased · voice `mara-homecoming-party.toast-license`
```line
Venn. You came. There's a coalition inspector at the door checking charter numbers. Brrk sold him a sandwich.
Talk to people. When you're ready, I'll make the toast.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ready` | I'm ready. | `glass` | |
| `later` | Give me a minute. | null | |

#### `toast-seal` · Mara Venn · pleased · voice `mara-homecoming-party.toast-seal`
```line
Venn. You came. It's been quiet out there since the Heart was sealed. Not in here.
Talk to people. When you're ready, I'll make the toast.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ready` | I'm ready. | `glass` | |
| `later` | Give me a minute. | null | |

#### `glass` · Mara Venn · pleased · voice `mara-homecoming-party.glass`, `mara-homecoming-party.glass.p2`
```line
Right. Quiet. Brrk, put the ledger down.
To the captain who came out here to register a rock.

They found a dead claim and made it pay. They kept the lanes open for people like me. They've got more ships than I've ever owned, and they still answer when I call.
That's the toast. Drink. The coffee counts.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `drink` | To Dock Nine. | null | `flag side.homecoming.toast` |

#### `after` · Mara Venn · neutral · voice `mara-homecoming-party.after`
```line
Venn. Party's over. Brrk's still eating.
The founder's colours are yours, and Dock Nine put a trophy by your first rock. Don't let it go to your head. It's a small trophy.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thanks, Mara. | null | |

### `dialogue.pip.homecoming-hollow` {gate: c1}

Transmission, the `hollow` stage's effects. File `pip-homecoming-hollow.json` · start `note` · repeat `null`. The
reading repeats clue M1's words and explains nothing (the affinity's cause is OPEN).

#### `note` · PIP · thinking · voice `pip-homecoming-hollow.note`, `pip-homecoming-hollow.note.p2`
```line
Hollow-17. The survey crew's habitat. Their deed became your first claim.
The logs still end mid-shift. The airlocks are still open.

One reading. The core's [[HUMSTONE]] went a semitone sharp a second before we arrived. As on the first day.
Calibration. I still call it calibration.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Thanks, PIP. | null | |

### The party guests

Contacts at Dock Nine (`contact.<speaker>-party`, names "<speaker> · the party"), appearing with
`side.homecoming.party` and leaving with `side.homecoming.done`. One page each; the entry is the most specific thing the
guest remembers. Every closing choice sets the guest's `met` flag (Kade's sets none: he has no objective). Because the
guests exist only during the party, their entries may test the ending too; none needs to.

### `dialogue.brrk.homecoming-party` {gate: c1}

Contact `contact.brrk-party`. File `brrk-homecoming-party.json` · start `food` · repeat `null`.

| # | flag | node |
|---|---|---|
| 1 | `capital.shares-bought` | `shares` |
| 2 | `brrk.shared-sandwich` | `sandwich` |
| 3 | `brrk.helped-free` | `favour` |

#### `food` · Brrk-of-Seven · pleased · voice `brrk-homecoming-party.food`
```line
Klik! Contractor! On the first day you charged me two hundred and fifty credits, and the ledger balanced, and nobody owed anybody.
Tonight I owe you a party. A debt, at last! Have a sandwich.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thanks, Brrk. | null | `flag side.homecoming.met-brrk` |

#### `shares` · Brrk-of-Seven · pleased · voice `brrk-homecoming-party.shares`
```line
Contractor! You bought all twelve of my shares, and I have framed the receipt. It hangs beside the ledger, above the sandwich press.
I have catered this party at cost. At COST. I may need to sit down.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Sit down, Brrk. | null | `flag side.homecoming.met-brrk` |

#### `sandwich` · Brrk-of-Seven · pleased · voice `brrk-homecoming-party.sandwich`
```line
Contractor! On the first day you took half a sandwich for cutting me loose. I wrote it down three times, once per arm.
Tonight every sandwich here is the other half. The ledger is BALANCED. …It is a little lonely.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | I'll owe you one. | null | `flag side.homecoming.met-brrk` |

#### `favour` · Brrk-of-Seven · pleased · voice `brrk-homecoming-party.favour`
```line
Contractor! You cut me loose for nothing on the first day, and I still owe you an ENORMOUS favour.
I am not paying it tonight. A favour that size is a friendship. Have a sandwich. That is not payment either.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thanks, Brrk. | null | `flag side.homecoming.met-brrk` |

### `dialogue.ivo.homecoming-party` {gate: c1}

Contact `contact.ivo-party`. File `ivo-homecoming-party.json` · start `hello` · repeat `null`.

| # | flag | node |
|---|---|---|
| 1 | `side.fleet-of-one.done` | `vigil` |
| 2 | `capital.chosen` | `capital` |

#### `hello` · Ivo Serrat · pleased · voice `ivo-homecoming-party.hello`
```line
Ivo, off duty, which I'm told means no clipboard. I brought one anyway.
I registered your first rock. A filing's paperwork. A working rock's a result. You've got a lot of results.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Good to see you, Ivo. | null | `flag side.homecoming.met-ivo` |

#### `vigil` · Ivo Serrat · pleased · voice `ivo-homecoming-party.vigil`
```line
Ivo, off duty, which I'm told means no clipboard. I brought one anyway.
The Iron Vigil's home and whole. The miners sang all eleven verses at the Long Slip. I didn't cry. It was the kettle. Steam.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Of course it was. | null | `flag side.homecoming.met-ivo` |

#### `capital` · Ivo Serrat · pleased · voice `ivo-homecoming-party.capital`
```line
Ivo, off duty, which I'm told means no clipboard. I brought one anyway.
Your capital's still the biggest thing I ever built out of other people's parts. I tell everyone. Mostly people who didn't ask.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Good to see you, Ivo. | null | `flag side.homecoming.met-ivo` |

### `dialogue.dory.homecoming-party` {gate: c1}

Contact `contact.dory-party`. File `dory-homecoming-party.json` · start `hello` · repeat `null`.

| # | flag | node |
|---|---|---|
| 1 | `side.broken-oath.done` | `good-enough` |
| 2 | `siege.civilians-safe` | `row` |
| 3 | `dory.rescued` | `rim` |
| 4 | `dory.claimed` | `claimed` |

#### `hello` · Dory Kask · wry · voice `dory-homecoming-party.hello`
```line
Dory Kask. Somebody said there was a party for the captain who's been everywhere. I came for the soup.
There's always soup at a dock party. Is there soup?
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | There's soup. | null | `flag side.homecoming.met-dory` |

#### `good-enough` · Dory Kask · relieved · voice `dory-homecoming-party.good-enough`
```line
Dory Kask, on the Good Enough, which tonight is very good. I flew her here myself.
You got her back from the Fair Share. Lantern Row still talks about it. They talk about everything, but mostly that.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Glad you came, Dory. | null | `flag side.homecoming.met-dory` |

#### `row` · Dory Kask · wry · voice `dory-homecoming-party.row`
```line
Dory. Lantern Row's back, lights and all. Somebody's hung a lantern on the dock with your name on it.
Just a lantern. Don't make it weird.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | I won't. | null | `flag side.homecoming.met-dory` |

#### `rim` · Dory Kask · relieved · voice `dory-homecoming-party.rim`
```line
Dory. You stopped for me on the vent rim at Cinder, with ten coolant and no reason to.
I've told that story at every dock between here and Red Meridian. It gets colder every time.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Glad you came, Dory. | null | `flag side.homecoming.met-dory` |

#### `claimed` · Dory Kask · wry · voice `dory-homecoming-party.claimed`
```line
Dory. You took my ore pod on the vent rim at Cinder. Salvage law, fair and square.
Thirty copper, lightly toasted. I've forgiven you. I'm still telling everyone.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | That's fair. | null | `flag side.homecoming.met-dory` |

### `dialogue.tikk.homecoming-party` {gate: c1}

Contact `contact.tikk-party`. File `tikk-homecoming-party.json` · start `hello` · repeat `null`. The two side-quest
entries read only their `done` flags, so they hold whatever W2a's lines decide.

| # | flag | node |
|---|---|---|
| 1 | `side.debt-of-steel.done` | `debt` |
| 2 | `side.better-beam.done` | `beam` |
| 3 | `ember.paid` | `ember` |

#### `hello` · Tikk-of-Two · neutral · voice `tikk-homecoming-party.hello`
```line
Tikk-of-Two. There are forty-one guests. I counted.
My nephew counted forty-four. He counted the sandwiches as guests.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Good to see you, Tikk. | null | `flag side.homecoming.met-tikk` |

#### `debt` · Tikk-of-Two · neutral · voice `tikk-homecoming-party.debt`
```line
Tikk-of-Two. You paid the Foundry's debt of steel, so the Foundry owes you, so I came.
Klykk attend parties by arithmetic. My nephew attends by appetite.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Good to see you, Tikk. | null | `flag side.homecoming.met-tikk` |

#### `beam` · Tikk-of-Two · neutral · voice `tikk-homecoming-party.beam`
```line
Tikk-of-Two. You field-tested my two beam heads. The Foundry's two gauges still disagree about them.
I have counted the disagreements. Thirty-eight. I expect more. It is a healthy office.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Keep counting. | null | `flag side.homecoming.met-tikk` |

#### `ember` · Tikk-of-Two · pleased · voice `tikk-homecoming-party.ember`
```line
Tikk-of-Two. Your name is still in the good column. It is there twice now. I wrote it again by accident.
I have left it. My nephew is still not in it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Good to see you, Tikk. | null | `flag side.homecoming.met-tikk` |

### `dialogue.sorrel.homecoming-party` {gate: c1}

Contact `contact.sorrel-party`. File `sorrel-homecoming-party.json` · start `hello` · repeat `null`.

| # | flag | node |
|---|---|---|
| 1 | `pledge.charter` | `pledged` |
| 2 | `side.name-on-hull.done` | `names` |
| 3 | `freeport.registered` | `registered` |
| 4 | `freeport.unpapered` | `unpapered` |

#### `hello` · Sorrel Vane · excited · voice `sorrel-homecoming-party.hello`
```line
Sorrel Vane, off the desk. Dock Nine asked me to stamp the guest list.
I said no. Then I stamped it anyway. Reflex.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thanks for coming, Sorrel. | null | `flag side.homecoming.met-sorrel` |

#### `pledged` · Sorrel Vane · excited · voice `sorrel-homecoming-party.pledged`
```line
Sorrel Vane, off the desk. I brought the brass stamp anyway. It doesn't go anywhere without me.
You pledged to the charter, and the free captains still complain about you. Loudly. It's the highest honour they have.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Tell them thanks. | null | `flag side.homecoming.met-sorrel` |

#### `names` · Sorrel Vane · neutral · voice `sorrel-homecoming-party.names`
```line
Sorrel Vane, off the desk. You settled the names on that hull on Impound Row.
One fewer mystery in my ledger, captain. I'm pretending to be pleased.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thanks for coming, Sorrel. | null | `flag side.homecoming.met-sorrel` |

#### `registered` · Sorrel Vane · excited · voice `sorrel-homecoming-party.registered`
```line
Sorrel Vane, off the desk. You were my newest entry once, captain.
Now you've got a page to yourself. Two pages. I had to add a column.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thanks for coming, Sorrel. | null | `flag side.homecoming.met-sorrel` |

#### `unpapered` · Sorrel Vane · neutral · voice `sorrel-homecoming-party.unpapered`
```line
Sorrel Vane, off the desk. You never registered with me, captain.
The ledger keeps a column for people who are not in it. Yours is the longest entry there.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | I'm honoured. | null | `flag side.homecoming.met-sorrel` |

### `dialogue.quill.homecoming-party` {gate: c1}

Contact `contact.quill-party`. File `quill-homecoming-party.json` · start `hello` · repeat `null`.

| # | flag | node |
|---|---|---|
| 1 | `guardian.calmed` | `calmed` |
| 2 | `guardian.hunted` | `hunted` |
| 3 | `glass.calmed` | `glass-calmed` |
| 4 | `glass.hunted` | `glass-hunted` |

#### `hello` · Dr. Lian Quill · neutral · voice `quill-homecoming-party.hello`
```line
Dr. Quill. I was told there would be a quiet corner. There is not.
I am studying the party instead. It is a very loud ecosystem.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Glad you came, doctor. | null | `flag side.homecoming.met-quill` |

#### `calmed` · Dr. Lian Quill · fascinated · voice `quill-homecoming-party.calmed`
```line
Dr. Quill. I came for an hour. I have stayed for three.
You calmed the Guardian with a scanner and patience, captain. I have written that sentence in two papers. Both reviewers asked if it was a misprint.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | It wasn't. | null | `flag side.homecoming.met-quill` |

#### `hunted` · Dr. Lian Quill · grave · voice `quill-homecoming-party.hunted`
```line
Dr. Quill. I came for an hour.
The Guardian is in Farwatch's catalogue now, with every reading we took. You ended it cleanly, captain. I have written that down too. Both things are true.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thank you, doctor. | null | `flag side.homecoming.met-quill` |

#### `glass-calmed` · Dr. Lian Quill · fascinated · voice `quill-homecoming-party.glass-calmed`
```line
Dr. Quill. The Nursery has been quiet since you calmed the Glassmother.
Ink-in-a-Cup sends her regards, in a colour I have no word for. I measured it. It is mostly gratitude.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Give her mine. | null | `flag side.homecoming.met-quill` |

#### `glass-hunted` · Dr. Lian Quill · grave · voice `quill-homecoming-party.glass-hunted`
```line
Dr. Quill. Farwatch still plays the Glassmother's song, once a season. I thought you should know.
The record is complete, captain. I made sure of that.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thank you, doctor. | null | `flag side.homecoming.met-quill` |

### `dialogue.kade.homecoming-party` {gate: c1}

Contact `contact.kade-party` (departure 5: suggested to appear with `side.homecoming.party` like the others). File
`kade-homecoming-party.json` · start `uninvited` · repeat `null`. No objective.

| # | flag | node |
|---|---|---|
| 1 | `side.broken-oath.by-ledger` | `ledger` |
| 2 | `pledge.red-wake` | `pledged` |
| 3 | `side.broken-oath.by-capture` | `captured` |

#### `uninvited` · Captain Kade · neutral · voice `kade-homecoming-party.uninvited`
```line
Contractor. I was not invited. Nobody invites me. It saves them the trouble of being refused.
I came anyway. I keep my costs low, and the drinks here are free.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Behave, Kade. | null | |

#### `ledger` · Captain Kade · pleased · voice `kade-homecoming-party.ledger`
```line
Contractor. You closed an entry on my ledger without a shot, so I came to your party.
I brought a gift. It is an invoice, marked paid. I do not give many of those.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | I'll frame it. | null | |

#### `pledged` · Captain Kade · pleased · voice `kade-homecoming-party.pledged`
```line
Contractor. You flew Wake colours in the war. My crews still drink to it, when someone else is buying.
I am a guest tonight. The house rule applies: no shooting at a party. I checked with Mara Venn.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Good to see you, Kade. | null | |

#### `captured` · Captain Kade · neutral · voice `kade-homecoming-party.captured`
```line
Contractor. You took the Fair Share's Shade. It was not mine. I said so.
I am here to say so again, in person, with a drink. I am not angry. I have checked.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Cheers, Kade. | null | |

---

## Lines, the endgame: the Archive's restores

### `dialogue.archivist.archive` (new nodes and entries) {gate: c1}

Contact `contact.archivist-7` (exists). File `archivist-archive.json`: the existing nodes (`meet`, `what`, `register`,
`line`, `after`, `post`) are kept word for word. Six entries go **before** the existing two (departure 4), so the
full list is eight. Each restore choice needs the cargo and credits, takes them, grants the plan and sets its flag
(B2's `takeCargo`, `pay`, `blueprint`, idempotent).

| # | flag | node |
|---|---|---|
| 1 | `legacy.restore-5` (new) | `restored-all` |
| 2 | `legacy.restore-4` (new) | `restore-5` |
| 3 | `legacy.restore-3` (new) | `restore-4` |
| 4 | `legacy.restore-2` (new) | `restore-3` |
| 5 | `legacy.restore-1` (new) | `restore-2` |
| 6 | `charter.endgame` | `restore-1` |
| 7 | `heart.provenance` (exists) | `post` |
| 8 | `archive.authenticated` (exists) | `after` |

#### `restore-1` · Archivist-7 · answering · voice `archivist-archive.restore-1`, `archivist-archive.restore-1.p2`
```line
Received. The reader holds the charter. Five Meridian plans are kept here in damaged copies.
A copy is repaired from what it was made of: relic material, and credits for the work.

First: a resonance cutter. A mining head that cuts faster and cooler than the exotic cutter, and draws more power.
Restoration: 20 [[RELIC FRAGMENTS]], 2 [[RELIC CORES]], 10,000 credits.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `restore` | Restore it. (20 fragments, 2 cores, 10,000 Cr) | `restored` | needs cargo `resource.relic-fragment` 20 · needs cargo `resource.relic-core` 2 · needs credits 10000 · `takeCargo` both · `pay 10000` · `blueprint plan.module.resonance-cutter` · `flag legacy.restore-1` |
| `line` | Tell me about the blank line again. | `line` | |
| `bye` | Not yet. | null | |

#### `restore-2` · Archivist-7 · answering · voice `archivist-archive.restore-2`
```line
Received. Second copy: Meridian plating. Hull plate that turns aside most energy fire, and very little kinetic.
Restoration: 25 [[RELIC FRAGMENTS]], 3 [[RELIC CORES]], 15,000 credits.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `restore` | Restore it. (25 fragments, 3 cores, 15,000 Cr) | `restored` | needs cargo `resource.relic-fragment` 25 · needs cargo `resource.relic-core` 3 · needs credits 15000 · `takeCargo` both · `pay 15000` · `blueprint plan.module.meridian-plating` · `flag legacy.restore-2` |
| `bye` | Not yet. | null | |

#### `restore-3` · Archivist-7 · answering · voice `archivist-archive.restore-3`
```line
Received. Third copy: a lattice booster. An arcshell booster that holds less than the common kind, and recovers far faster.
Restoration: 30 [[RELIC FRAGMENTS]], 4 [[RELIC CORES]], 20,000 credits.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `restore` | Restore it. (30 fragments, 4 cores, 20,000 Cr) | `restored` | needs cargo `resource.relic-fragment` 30 · needs cargo `resource.relic-core` 4 · needs credits 20000 · `takeCargo` both · `pay 20000` · `blueprint plan.module.lattice-booster` · `flag legacy.restore-3` |
| `bye` | Not yet. | null | |

#### `restore-4` · Archivist-7 · answering · voice `archivist-archive.restore-4`
```line
Received. Fourth copy: a recipe, not a part. Six relic fragments, two coolant and a power core make one [[EXOTIC MATTER]], in an advanced lab.
Restoration: 35 [[RELIC FRAGMENTS]], 5 [[RELIC CORES]], 25,000 credits.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `restore` | Restore it. (35 fragments, 5 cores, 25,000 Cr) | `restored` | needs cargo `resource.relic-fragment` 35 · needs cargo `resource.relic-core` 5 · needs credits 25000 · `takeCargo` both · `pay 25000` · `blueprint plan.recipe.exotic-condenser` · `flag legacy.restore-4` |
| `bye` | Not yet. | null | |

#### `restore-5` · Archivist-7 · answering · voice `archivist-archive.restore-5`
```line
Received. Fifth copy, and the last: the Reliquary. A Meridian science ship, built at your own yard.
Restoration: 40 [[RELIC FRAGMENTS]], 6 [[RELIC CORES]], 30,000 credits.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `restore` | Restore it. (40 fragments, 6 cores, 30,000 Cr) | `restored-last` | needs cargo `resource.relic-fragment` 40 · needs cargo `resource.relic-core` 6 · needs credits 30000 · `takeCargo` both · `pay 30000` · `blueprint plan.hull.meridian.reliquary` · `flag legacy.restore-5` |
| `bye` | Not yet. | null | |

#### `restored` · Archivist-7 · neutral · voice `archivist-archive.restored`
```line
Restored. The plan is yours, as often as your materials allow: parts and hulls at a [[SHIPYARD]] on your claims, recipes in an advanced lab.
The next copy is in worse condition. It will cost more.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Understood. | null | |

#### `restored-last` · Archivist-7 · neutral · voice `archivist-archive.restored-last`
```line
Restored. That was the last damaged copy.
I have closed the index of damaged copies. It had five entries. It has none. I have kept it, beside the record.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thank you, Archivist. | null | |

#### `restored-all` · Archivist-7 · neutral · voice `archivist-archive.restored-all`
```line
Received. The reader returns. All five plans are restored; the Archive holds no damaged copies.
State your request.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `line` | Tell me about the blank line again. | `line` | |
| `what` | What are you? | `what` | |
| `bye` | Just visiting. | null | |

---

<!-- check: clues -->

## PIP's six news lines (`src/application/event-news.ts` format, B2)

Format as built (`text`, `short`, PIP voiced, Journal > Messages, once per save). Each text is held to 50 words. The
charter line is sent when `charter.endgame` is first set; each mastery line when its goal completes (§4.4), with the
goal's toast. The rewards named are the plan's (§4.4); B2 keeps the numbers in step with `content/specialists.json`.

### `pipnews.charter-open` {gate: c1}

#### `PIPNEWS_CHARTER_OPEN` · voice `pipnews.charter-open` · short `PIP: the charter is open · logged`
```clue
The charter is open. Archivist-7 will restore damaged Meridian plans, for relic material. The [[CHARTER]] tab at the bigger ports lists elective work, in five tiers. The Journal now counts five kinds of mastery.
I have already counted some of yours. I could not help it.
```

### `pipnews.mastery-industrial` {gate: c1}

#### `PIPNEWS_MASTERY_INDUSTRIAL` · voice `pipnews.mastery-industrial` · short `PIP: industrial mastery · logged`
```clue
Industrial mastery. Five straight minutes of a hundred finished goods a minute, a capital built with no voucher, and three systems hauling at once.
Your yards assemble for ten percent less now. There is a crucible tower by the home rock. It is mostly for looking at.
```

### `pipnews.mastery-collector` {gate: c1}

#### `PIPNEWS_MASTERY_COLLECTOR` · voice `pipnews.mastery-collector` · short `PIP: collector mastery · logged`
```clue
Collector mastery. Every hull in the catalogue, owned at least once.
The brokers know your name: five percent off hulls at every hangar. There is a plinth by the home rock with your rarest hull on it.
I dusted it. It does not need dusting. I dusted it.
```

### `pipnews.mastery-fleet` {gate: c1}

#### `PIPNEWS_MASTERY_FLEET` · voice `pipnews.mastery-fleet` · short `PIP: fleet mastery · logged`
```clue
Fleet mastery. A tier five battle won, a capital wreck brought home, and Two Fronts held.
Repairs cost fifteen percent less. The crews say they like you.
There is a mast by the home rock with your ensign on it. It does not flap. There is no wind. I checked.
```

### `pipnews.mastery-explorer` {gate: c1}

#### `PIPNEWS_MASTERY_EXPLORER` · voice `pipnews.mastery-explorer` · short `PIP: explorer mastery · logged`
```clue
Explorer mastery. A deep scan in every sector of all eight systems, six relic sites read, and six specimens in Farwatch's catalogue.
Fuel cells cost twenty percent less. There is a chart beacon by the home rock. It points at everywhere we have been.
That is all of it.
```

### `pipnews.mastery-commerce` {gate: c1}

#### `PIPNEWS_MASTERY_COMMERCE` · voice `pipnews.mastery-commerce` · short `PIP: commerce mastery · logged`
```clue
Commerce mastery. A high-volume contract, three trade routes in profit at once, and a million credits of turnover.
Brokerage fees are halved. The Klykk sent a ledger bell for the home rock.
Brrk says it is not from him. His name is engraved on the base.
```

---

<!-- check: missions -->

## Mission texts (`content/missions.json`, B1)

No markup, no line breaks. Slot names: `objective <stage>/<objective id>` and `route <stage>/<route id>`; objective
ids are proposals where the plan named none. A button word in capitals (DEEP SCAN) follows the shipped objectives
(the Glassmother's "SCAN her three resonant nodules").

### 7.4 `mission.ch7.broken-oath` {gate: c7}

| slot | text | short |
|---|---|---|
| title | Broken Oath | |
| summary | At the vote Kade swore that no Red Wake crew would touch Lantern Row. Then his prize crew, the Fair Share, took Dory Kask's water hauler. Kade won't shoot his own crew in his own house. Settle it for him: close his ledger, or take their Shade. | |
| stage offer | Hear Dory out | |
| objective offer/accept | Hear Dory Kask out at the Lantern Row desk (Siege Line, by the Charter Ring) | Hear Dory out |
| stage find | Find the Good Enough | |
| route find/ask | Ask Kade where his crew is anchored | Ask Kade |
| route find/track | Track the Fair Share yourself | Track |
| objective find/told | Ask Captain Kade where the Fair Share is anchored (the ledger, at the Den) | Ask Kade |
| objective find/anchorage | Find the Fair Share's anchorage, outside the Den's clamp | Find the anchorage |
| stage settle | Settle the broken oath | |
| route settle/ledger | Close the entry on Kade's ledger | Ledger |
| route settle/capture | Take the Fair Share's Shade | Capture |
| objective settle/coolant | Sell 60 coolant at the Charter Ring: water for Lantern Row | Sell 60 coolant |
| objective settle/close | Tell Kade the Row has its coolant (the ledger, at the Den) | Tell Kade |
| objective settle/capture | Make the Fair Share surrender, or board their Shade | Capture the Fair Share |
| stage return | Bring the Good Enough home | |
| objective return/dory | Tell Dory her ship is back (Lantern Row desk, by the Charter Ring) | Talk to Dory |
| reward | 12,000 Cr, a Ragline boarding pod and the Ragline livery | |
| requirement | Kade will not hear a captain who shot his crews this week | |

### 7.5 `mission.ch7.fleet-of-one` {gate: c7}

| slot | text | short |
|---|---|---|
| title | Fleet of One | |
| summary | The range hulk in the Forge Graveyard is the Iron Vigil, the Titan that held the Siege Line alone in the first rush. A Union clerk wrote it off as a target. Ivo wants it home. Vess wants the commission. The Red Wake's breakers want its armour. | |
| stage offer | Hear Vess out | |
| objective offer/accept | Talk to Vess Nine beside the old Union range (Forge Graveyard) | Talk to Vess |
| stage survey | Read the range hulk | |
| objective survey/scan | DEEP SCAN the range hulk on the old Union range (Forge Graveyard) | Scan the range hulk |
| stage patch | Make it fit to tow | |
| objective patch/tiles | Carry 12 armour tiles (the Charter Ring sells them) | Carry 12 armour tiles |
| objective patch/cores | Carry 4 power cores (the Charter Ring sells them) | Carry 4 power cores |
| objective patch/vess | Give Vess the parts, beside the range | Give Vess the parts |
| stage tow | Bring the Iron Vigil out | |
| route tow/escort | Fly cover for the tow | Escort |
| route tow/quiet | Tow it under the Den's writ, or Kade's word | Writ |
| objective tow/escort | Escort the Iron Vigil's tow to the Siege Line Gate; the tugs must get through | Escort the tow |
| objective tow/quiet | Fly alongside the quiet tow to the Siege Line Gate | Fly with the tow |
| stage restore | Restore the Iron Vigil | |
| objective restore/yard | Restore the Iron Vigil at a shipyard on one of your claims | Restore the Iron Vigil |
| reward | 18,000 Cr, the Iron Vigil and Vess's yard crew for heavy recoveries | |

### 8.4 `mission.ch8.ghost-in-the-gate` {gate: c8}

| slot | text | short |
|---|---|---|
| title | Ghost in the Gate | |
| summary | Since the ring lit, Rill's beacon chain has caught a handshake from its dead side every few minutes: a gate asking for a ship. Archivist-7 says the Broken Gate's record is missing one entry, its last cycle. Answer the ghost, find the pieces and rebuild the entry. | |
| stage offer | Hear Rill out | |
| objective offer/accept | Talk to Rill by the beacon chain (Broken Gate) | Talk to Rill |
| stage answer | Answer the ghost | |
| objective answer/vault | Wake the three mast consoles in the handshake's order (DEEP SCAN reads each glyph) | Answer the ghost |
| stage pieces | Find the missing pieces | |
| objective pieces/camp | DEEP SCAN the First Camp, south-west of Gatewatch | Scan the First Camp |
| objective pieces/plates | DEEP SCAN the index plates in the Archive's Reading Room | Scan the index plates |
| objective pieces/console | DEEP SCAN the first console, by the Heart's north stabiliser | Scan the first console |
| stage assemble | Rebuild the entry | |
| objective assemble/archivist | Bring the pieces to Archivist-7 at the Reading Room's lens (the Archive) | Rebuild the entry |
| stage hear | Hear the last cycle | |
| objective hear/log | Hear the Broken Gate's last cycle (Journal, Messages) | Hear the last cycle |
| reward | 15,000 Cr and the legacy core plan | |

### 8.5 `mission.ch8.homecoming` {gate: c1}

| slot | text | short |
|---|---|---|
| title | Homecoming | |
| summary | Dock Nine wants to throw you a party. Mara told them you'd hate it. They're doing it anyway. Go back to Hollow-17, put something you built on the founder's board, then come home to Dock Nine for Mara's toast. | |
| stage offer | Hear Mara out | |
| objective offer/accept | Talk to Mara Venn at Dock Nine | Talk to Mara |
| stage hollow | Go back to Hollow-17 | |
| objective hollow/reach | Fly to the Hollow-17 habitat, through the Hollow Gate from Dock Nine | Visit Hollow-17 |
| stage showcase | Show the Reach what you built | |
| route showcase/works | Make alloy plates at your claims | Works |
| route showcase/fleet | Run a fleet | Fleet |
| route showcase/trade | Turn a profit on trade | Trade |
| route showcase/home | Fill your first claim with drones | Home |
| objective showcase/alloy | Produce 100 alloy plates at any of your claims | Make 100 alloy plates |
| objective showcase/ships | Own five ships | Own five ships |
| objective showcase/orders | Put two ships on fleet orders (Hangar) | Two ships on orders |
| objective showcase/profit | Make 25,000 Cr profit on trade, in any goods | Make 25,000 Cr profit |
| objective showcase/drones | Keep six drones working at your first claim | Six drones at home |
| stage party | Come home to Dock Nine | |
| objective party/dock | Dock at Dock Nine | Dock at Dock Nine |
| stage toast | The founder's toast | |
| objective toast/toast | Hear Mara's toast at the party (Dock Nine) | Hear Mara's toast |
| objective toast/met-brrk | Say hello to Brrk-of-Seven at the party | Say hello to Brrk |
| objective toast/met-ivo | Say hello to Ivo Serrat at the party | Say hello to Ivo |
| objective toast/met-dory | Say hello to Dory Kask at the party | Say hello to Dory |
| objective toast/met-tikk | Say hello to Tikk-of-Two at the party | Say hello to Tikk |
| objective toast/met-sorrel | Say hello to Sorrel Vane at the party | Say hello to Sorrel |
| objective toast/met-quill | Say hello to Dr. Quill at the party | Say hello to Dr. Quill |
| reward | The founder's livery, a title and a trophy at your first claim | |

## Elective stage texts (`content/electives.json`, `stages`, B2)

Every elective uses the mission stage schema, so these follow the same limits. Objective ids are proposals. No
objective names a count that scales with the tier (the haul, the waves): the progress line shows the number.

### Electives, slots 1 to 7 {gate: c1}

| slot | text | short |
|---|---|---|
| stage maw-return/maw | Deal with the Comet Maw | |
| route maw-return/maw/fight | Fight the Maw | Fight |
| route maw-return/maw/decoy | Lure it off with volatile ice | Decoy |
| objective maw-return/maw/fight | Beat the Comet Maw in the Deep Core | Beat the Comet Maw |
| objective maw-return/maw/decoy | Lure the Comet Maw away with volatile ice (Deep Core) | Lure the Maw away |
| stage procession-haul/haul | Haul the comet to market | |
| route procession-haul/haul/hold | Haul it in your own hold | Hold |
| route procession-haul/haul/fleet | Send your fleet | Fleet |
| route procession-haul/haul/dock | Run it through a trade dock | Trade dock |
| objective procession-haul/haul/sell | Sell volatile ice at Procession Watch while the raiders come | Sell volatile ice |
| stage two-fronts/first | Hold your first claim | |
| objective two-fronts/first/held | Hold your first claim's beacon through every wave (Dock Nine) | Hold your first claim |
| stage two-fronts/second | Hold your second claim | |
| objective two-fronts/second/crown | Hold the Ore Crown claim's beacon through every wave | Hold the Ore Crown |
| objective two-fronts/second/shelf | Hold the Forge Shelf's beacon through every wave (Forge Graveyard) | Hold the Forge Shelf |
| stage range-trial/trial | Face the flagship on the old Union range | |
| objective range-trial/trial/won | Beat the flagship on the old Union range (Forge Graveyard) | Beat the flagship |
| stage armada-run/run | Run the wreck lanes | |
| objective armada-run/run/escaped | Fly the Broken Armada's wreck lanes past the Red Wake interceptors | Run the wreck lanes |
| stage nursery-watch/sled | Escort the sample sled | |
| objective nursery-watch/sled/arrived | Escort Farwatch's sample sled across the Nursery, through the migration | Escort the sample sled |
| stage slag-blockade/blockade | Get the crucible shipment past the toll line | |
| route slag-blockade/blockade/break | Break the toll line | Break |
| route slag-blockade/blockade/slip | Slip past on the slag-hugging path | Slip |
| objective slag-blockade/blockade/break | Break the Red Wake toll line in the Slag Fields | Break the toll line |
| objective slag-blockade/blockade/slip | Bring the crucible run through on the slag-hugging path | Slip the blockade |

### Electives, slot 8 (one per ending) {gate: c8}

| slot | text | short |
|---|---|---|
| stage survey-rescue/pods | Get the survey crews out | |
| objective survey-rescue/pods/a | Bring out the survey pod Fair Copy, in the scorched field by the ring | Rescue the Fair Copy |
| objective survey-rescue/pods/b | Bring out the survey pod Second Draft, in the scorched field | Rescue the Second Draft |
| objective survey-rescue/pods/c | Bring out the survey pod Margin Note, in the scorched field | Rescue the Margin Note |
| stage licensed-lane/convoy | Escort the licensed convoy | |
| objective licensed-lane/convoy/arrived | Escort the coalition convoy from the Broken Gate to the Archive | Escort the convoy |
| stage quiet-survey/consoles | Read the dark consoles | |
| objective quiet-survey/consoles/vault | DEEP SCAN three dark consoles in the sealed Heart Chamber, unseen | Scan three consoles |
| objective quiet-survey/consoles/out | Get back out past the sentries without a full lock | Get out unseen |

---

<!-- check: items -->

## Item, scenario and interface words (B1, B2, U1, U2)

One table per group: slot, text, limit (the loader's or the plan's character limit; `-` where none exists, held to
160 here). Names follow the shipped patterns: scenario names start lower case where they read inside a sentence
("the Crown corridor"), ship and wing names are proper names.

### 7.4 and 7.5 scenario words (B1) {gate: c7}

| slot | text | limit |
|---|---|---|
| enemy.red-wake.oath-escort name | Fair Share | 40 |
| enemy.red-wake.oath-escort description | A Ragline Shade crewed by four Red Wake prize hands, sitting on a stolen Lantern Row water hauler. They have surrender terms and are proud of them. | 200 |
| convoy.red-meridian.vigil-tow name | the Iron Vigil's tow | 40 |
| convoy.red-meridian.vigil-tow description | The Iron Vigil under Vess Nine's tugs, from the old Union range to the Siege Line Gate. It cannot fight or hurry. Red Wake breakers want its armour and wait twice on the way. | 240 |
| convoy.red-meridian.vigil-tow ship | Iron Vigil | 30 |
| convoy.red-meridian.vigil-tow-quiet name | the Iron Vigil's quiet tow | 40 |
| convoy.red-meridian.vigil-tow-quiet description | The same tow under a salvage writ or Kade's word. The breakers watch it go by and do nothing, which they hate. Fly alongside to the Siege Line Gate. | 240 |
| convoy.red-meridian.vigil-tow-quiet ship | Iron Vigil | 30 |
| contact.dory-oath name | Dory Kask · Lantern Row desk | 40 |
| contact.kade-oath name | Captain Kade · the ledger | 40 |
| contact.vess-vigil name | Vess Nine · the Vigil job | 40 |

### 8.4 and 8.5 scenario and contact words (B1) {gate: c8}

| slot | text | limit |
|---|---|---|
| vault.terminus.ring-echo name | the ring's last handshake | 40 |
| vault.terminus.ring-echo door | The ring's dead side | 40 |
| vault.terminus.ring-echo description | Three consoles at the feet of the Broken Gate's masts. Wake them in the order the handshake asks; a deep scan reads each glyph. A wrong console surges and wakes two sentries. | 240 |
| vault.terminus.ring-echo console east | East mast console · glyph Ask | 40 |
| vault.terminus.ring-echo console south | South mast console · glyph Ask again | 40 |
| vault.terminus.ring-echo console north | North mast console · glyph Hold | 40 |
| contact.rill-ghost name | Rill · the ghost watch | 40 |
| contact.archivist-7-ghost name | Archivist-7 · the missing entry | 40 |
| contact.mara-party name | Mara Venn · Second Opinion | 40 |
| contact.brrk-party name | Brrk-of-Seven · the party | 40 |
| contact.ivo-party name | Ivo Serrat · the party | 40 |
| contact.dory-party name | Dory Kask · the party | 40 |
| contact.tikk-party name | Tikk-of-Two · the party | 40 |
| contact.sorrel-party name | Sorrel Vane · the party | 40 |
| contact.quill-party name | Dr. Lian Quill · the party | 40 |
| contact.kade-party name | Captain Kade · the party | 40 |
| story entry (Journal > Story) | The homecoming | 40 |
| exhibition title | Dock Nine's board | 40 |
| exhibition caption | Every ship you own, at one scale, in the colours it wears. | 90 |
| exhibition close | Back to the party | 24 |
| exhibition livery label | Livery: {livery} | 40 |
| leads heading (Journal > Missions) | Leads | 24 |
| leads show all | Show all leads ({n}) | 30 |
| leads empty | No leads right now. Somebody will call. | 60 |
| lead pin button | Pin | 12 |

The console glyphs carry the order (Rill's song: "Ask… and ask again… and hold…"), so the console names stay plain
compass names; the consoles are not in compass order on purpose, which is what the deep scan is for. If B1 changes which
mast holds which glyph, only the glyph moves.

### Electives (B2) {gate: c1}

| slot | text | limit |
|---|---|---|
| elective.pale.maw-return name | The Maw Returns | 40 |
| elective.pale.maw-return summary | The comet is back, and so is the thing that lives in its Hollow. Fight the Comet Maw in the Deep Core, or lure it off with volatile ice, as before. It has had time to think about that. | 240 |
| elective.pale.maw-return board | The Maw is back. It remembers you. | 90 |
| elective.pale.procession-haul name | The Procession Haul | 40 |
| elective.pale.procession-haul summary | The Great Haul, again. The comet is in the lanes and Procession Watch is buying ice by the shipload. The raiders know it too. Sell the tier's haul of volatile ice at the Watch, by hold, fleet or trade dock. | 240 |
| elective.pale.procession-haul board | The comet's in. Ice by the shipload, raiders included. | 90 |
| elective.anchor.two-fronts name | Two Fronts | 40 |
| elective.anchor.two-fronts summary | Raiders hit your first claim, then your second, one after the other. Hold both beacons. You choose which claim is the second front: the Ore Crown or the Forge Shelf. Needs two claims. | 240 |
| elective.anchor.two-fronts board | Your first claim, then your second. Hold both. | 90 |
| elective.anchor.two-fronts option crown | Second front: the Ore Crown | 40 |
| elective.anchor.two-fronts option shelf | Second front: the Forge Shelf | 40 |
| elective.anchor.two-fronts locked | Needs two claims: your first, and the Ore Crown or the Forge Shelf | 120 |
| elective.red-meridian.range-trial name | Range Trial | 40 |
| elective.red-meridian.range-trial summary | The old Union range runs live-fire trials now, against a real flagship: the Siege Ark or the Aegis, rebuilt for practice and not told it is practice. The Charter range crew fly with you, if you want them. | 240 |
| elective.red-meridian.range-trial board | Live fire. The targets shoot back. | 90 |
| elective.red-meridian.range-trial option ark | Against the Siege Ark | 40 |
| elective.red-meridian.range-trial option aegis | Against the Aegis | 40 |
| elective.drift.armada-run name | The Armada Run | 40 |
| elective.drift.armada-run summary | Red Wake interceptors have taken to hunting the Broken Armada's wreck lanes. Run them end to end without being locked down. A full lock turns you back to try again. | 240 |
| elective.drift.armada-run board | Wreck lanes, interceptors, no stopping. | 90 |
| elective.nacre.nursery-watch name | Nursery Watch | 40 |
| elective.nacre.nursery-watch summary | A migration is crossing the Nursery, and Farwatch wants samples from the middle of it. Escort their sled through. The creatures are not hostile, mostly. The poachers following the migration are. | 240 |
| elective.nacre.nursery-watch board | Farwatch needs a sled through a migration. Mind the poachers. | 90 |
| elective.cinder.slag-blockade name | Slag Blockade | 40 |
| elective.cinder.slag-blockade summary | The Red Wake have put a toll line across the Slag Fields, right where the Foundry's crucible shipment has to pass. Break the line, or bring the shipment through on the slag-hugging path where their guns cannot follow. | 240 |
| elective.cinder.slag-blockade board | A toll line on the Foundry's road. Break it or slip it. | 90 |
| elective.terminus.survey-rescue name | Survey Rescue | 40 |
| elective.terminus.survey-rescue summary | The open record brought survey crews to the Broken Gate by the dozen, and three of them went where the arcs scorched the field. Old machines are waking around their pods. Get all three out. | 240 |
| elective.terminus.survey-rescue board | Three survey pods in the scorched field. The machines noticed. | 90 |
| elective.terminus.licensed-lane name | The Licensed Lane | 40 |
| elective.terminus.licensed-lane summary | The coalition runs a licensed lane from the Broken Gate to the Archive, and the old machines do not recognise the licence. Escort its convoy through. The paperwork is in order. The ambush is not. | 240 |
| elective.terminus.licensed-lane board | A coalition convoy, a valid licence, an ambush. | 90 |
| elective.terminus.quiet-survey name | Quiet Survey | 40 |
| elective.terminus.quiet-survey summary | The Heart Chamber is sealed, and sealed is not unreadable. Farwatch wants three dark consoles read by deep scan while the sentries keep their rounds. Get in, read them, get out unlocked. | 240 |
| elective.terminus.quiet-survey board | Three dark consoles. The sentries keep their rounds. | 90 |

### Elective pieces (B2) {gate: c1}

| slot | text | limit |
|---|---|---|
| defence.elective.first-claim name | your first claim | 40 |
| defence.elective.first-claim structure | Claim beacon | 40 |
| defence.elective.first-claim description | Raiders come for your first claim in waves. Your own turrets and arcshells fight beside you; the beacon has to stand. | 240 |
| defence.elective.crown-claim name | the Ore Crown claim | 40 |
| defence.elective.crown-claim structure | Claim beacon | 40 |
| defence.elective.crown-claim description | The second front. Raiders come for your Ore Crown claim in waves, straight after the first. The beacon has to stand. | 240 |
| defence.elective.forge-shelf name | the Forge Shelf | 40 |
| defence.elective.forge-shelf structure | Claim beacon | 40 |
| defence.elective.forge-shelf description | The second front. Raiders come for your Forge Shelf in waves, straight after the first, out of the graveyard's wrecks. The beacon has to stand. | 240 |
| run.elective.armada-run name | the wreck lanes | 40 |
| run.elective.armada-run description | End to end through the Broken Armada's wreck lanes while Red Wake interceptors try to lock you down. A full lock turns you back to try again. | 240 |
| run.elective.armada-run waypoint 1 | Long Division | 30 |
| run.elective.armada-run waypoint 2 | Quiet Arithmetic | 30 |
| run.elective.armada-run waypoint 3 | Rounding Error | 30 |
| run.elective.armada-run waypoint 4 | Graveyard marker | 30 |
| run.elective.quiet-survey name | the sealed Heart | 40 |
| run.elective.quiet-survey description | In and out of the sealed Heart Chamber while the sentries keep their rounds. A full lock turns you back to try again. | 240 |
| run.elective.quiet-survey waypoint 1 | Heart door | 30 |
| run.elective.quiet-survey waypoint 2 | Stabiliser ring | 30 |
| run.elective.quiet-survey waypoint 3 | Way out | 30 |
| vault.elective.quiet-survey name | the dark consoles | 40 |
| vault.elective.quiet-survey door | The sealed controls | 40 |
| vault.elective.quiet-survey description | Three consoles left dark when the Heart was sealed. Read them in order by deep scan; a wrong one lights up, and the sentries come to see why. | 240 |
| vault.elective.quiet-survey console 1 | Low console · glyph Dark | 40 |
| vault.elective.quiet-survey console 2 | West console · glyph Darker | 40 |
| vault.elective.quiet-survey console 3 | High console · glyph Darkest | 40 |
| convoy.elective.sample-sled name | Farwatch's sample sled | 40 |
| convoy.elective.sample-sled description | One Farwatch sled full of cold boxes, crossing the Nursery through a migration. It keeps moving while you stay close; poachers follow the herd and go for the sled. | 240 |
| convoy.elective.sample-sled ship | Cold Comfort | 30 |
| convoy.elective.crucible-run name | the Foundry's crucible run | 40 |
| convoy.elective.crucible-run description | Two Foundry haulers carrying the crucible's next pour through the Slag Fields. The Red Wake's toll line waits on the open road; the slag-hugging path is slower and out of their guns' reach. | 240 |
| convoy.elective.crucible-run ship 1 | Long Pour | 30 |
| convoy.elective.crucible-run ship 2 | Ladle | 30 |
| convoy.elective.licensed-lane name | the coalition convoy | 40 |
| convoy.elective.licensed-lane description | Three coalition ships on the licensed lane from the Broken Gate to the Archive. Their licence is valid. The old machines along the lane do not read licences. | 240 |
| convoy.elective.licensed-lane ship 1 | Form A | 30 |
| convoy.elective.licensed-lane ship 2 | Form B | 30 |
| convoy.elective.licensed-lane ship 3 | Duplicate | 30 |
| wing.charter.range-crew name | Charter range crew | 40 |
| landmark.broken-gate.survey-pod-a name | Survey pod Fair Copy | 40 |
| landmark.broken-gate.survey-pod-b name | Survey pod Second Draft | 40 |
| landmark.broken-gate.survey-pod-c name | Survey pod Margin Note | 40 |
| landmark.broken-gate.survey-pod description | An open-record survey pod, stalled in the scorched field with its crew aboard and its beacon on. | 200 |

### Tiers, conditions and refusals (E1b, U2) {gate: c1}

| slot | text | limit |
|---|---|---|
| tier 1 | Tier 1 · Steady | 30 |
| tier 2 | Tier 2 · Hard | 30 |
| tier 3 | Tier 3 · Harder | 30 |
| tier 4 | Tier 4 · Brutal | 30 |
| tier 5 | Tier 5 · Maximum threat | 30 |
| first clear | First clear at this tier: credits ×1.5, once | 60 |
| condition max-threat name | Maximum threat | 30 |
| condition max-threat rule | Runs at tier 5. | 120 |
| condition fixed-loadout name | Fixed loadout | 30 |
| condition fixed-loadout rule | No fitting, no ship swaps and no module purchases until the run ends. +15% credits. | 120 |
| condition escort-only name | Escort only | 30 |
| condition escort-only rule | Your guns stay cold; the elective's wing fights for you. +20% credits. | 120 |
| condition pacifist name | Pacifist | 30 |
| condition pacifist rule | Nothing in the run's sectors is destroyed, by anyone. Finish without a fight. +25% credits. | 120 |
| condition low-cost name | Low cost | 30 |
| condition low-cost rule | Spend {limit} Cr or less during the run, on anything. +15% credits. | 120 |
| condition broken (HUD, once) | {condition} broken. Its bonus is gone; the run goes on. | 60 |
| board tab (Station) | Charter | 12 |
| board heading | Elective work | 30 |
| board start | Start the run | 24 |
| board abandon | Abandon | 24 |
| board abandon confirm | Abandon the run? You keep everything earned so far. Only the pay is lost. | 120 |
| board labels | Place · Time · Danger · Pay · Recommended fit | 60 |
| refusal elective-busy | Another elective is running. Finish it or abandon it first. | 120 |
| refusal elective-locked | Not open yet: {reason} | 120 |
| refusal elective-tier | Choose a tier from 1 to 5. | 120 |
| refusal elective-option | Choose one of this elective's options. | 120 |
| refusal elective-condition | That condition isn't offered on this elective. | 120 |
| refusal fit-locked | Fixed loadout: fitting is locked until the run ends. | 120 |
| refusal guns-locked | Escort only: your guns stay cold until the run ends. | 120 |
| refusal livery-locked | That livery isn't unlocked yet. | 120 |
| refusal title-locked | That title isn't earned yet. | 120 |
| refusal decal-locked | That decal isn't earned yet. | 120 |
| refusal plan-unknown | You don't hold that plan. | 120 |
| refusal yard-missing | Build this at a claim with a shipyard. | 120 |

### Mastery (B2, U1) {gate: c1}

| slot | text | limit |
|---|---|---|
| mastery.industrial name | Industrial | 30 |
| mastery.industrial.throughput | Steady output: {n} of 5 minutes; last minute {u} of 100 | 90 |
| mastery.industrial.capital | A capital built at your own yard, no voucher | 90 |
| mastery.industrial.chain | Three systems hauling at once: {n} of 3 | 90 |
| mastery.collector name | Collector | 30 |
| mastery.collector.known | Hulls known {n} / {total} | 90 |
| mastery.collector.half | Hulls owned {n} / {half} | 90 |
| mastery.collector.all | Hulls owned {n} / {total} | 90 |
| mastery.fleet name | Fleet | 30 |
| mastery.fleet.tier-five | A tier 5 battle elective won | 90 |
| mastery.fleet.capital-recovered | A capital wreck recovered | 90 |
| mastery.fleet.two-fronts | Two Fronts held, at any tier | 90 |
| mastery.explorer name | Explorer | 30 |
| mastery.explorer.systems | Sectors surveyed {n} / 24 | 90 |
| mastery.explorer.relic-sites | Relic sites read {n} / 6 | 90 |
| mastery.explorer.catalogue | Specimens catalogued {n} / 6 | 90 |
| mastery.commerce name | Commerce | 30 |
| mastery.commerce.bulk | A high-volume contract completed | 90 |
| mastery.commerce.routes | Trade routes in profit {n} / 3 | 90 |
| mastery.commerce.turnover | Turnover {n} / 1,000,000 Cr | 90 |
| part toast | Mastery · {goal}: {part} | 60 |
| goal toast | {goal} mastery complete | 60 |
| summary toast (first charter) | Mastery so far: {n} parts done | 60 |
| charter page heading | Charter | 24 |
| charter sections | Mastery · Legacy plans · Elective records | 60 |
| title.industrial | Master of Works | 30 |
| title.collector | Keeper of Hulls | 30 |
| title.fleet | Admiral of the Reach | 30 |
| title.explorer | Chartmaker | 30 |
| title.commerce | Honest Broker | 30 |
| title.founder | Founder | 30 |
| decal.industrial | Crucible | 30 |
| decal.collector | Plinth | 30 |
| decal.fleet | Ensign | 30 |
| decal.explorer | Chart star | 30 |
| decal.commerce | Ledger bell | 30 |
| monument.industrial | Crucible tower | 40 |
| monument.collector | Hull plinth | 40 |
| monument.fleet | Ensign mast | 40 |
| monument.explorer | Chart beacon | 40 |
| monument.commerce | Ledger bell | 40 |
| monument.founder-trophy | Founder's trophy | 40 |
| pilot title picker | Title: {title} | 40 |
| pilot decal picker | Decal: {decal} | 40 |
| pilot none | None | 12 |

### Specialists and liveries (B2) {gate: c1}

The two side-quest specialists and `livery.registry` are W2a's quests: their words here are suggestions, and W2a's
wording wins if the two differ.

| slot | text | limit |
|---|---|---|
| specialist.vigil-yard-crew name | Vess's yard crew | 40 |
| specialist.vigil-yard-crew description | Vess Nine's heavy-recovery crew. Heavy hulls tow for half the fee and restore with 25% fewer parts, in 25% less time. | 160 |
| specialist.industrial-yard name | Yard foreman | 40 |
| specialist.industrial-yard description | Runs your yards like a pour line. Ship assembly costs 10% less. | 160 |
| specialist.collector-broker name | Hull broker | 40 |
| specialist.collector-broker description | Knows every hangar's back room. Hulls cost 5% less at every hangar. | 160 |
| specialist.fleet-repair name | Fleet repair crew | 40 |
| specialist.fleet-repair description | Patches anything that comes home. Repairs cost 15% less. | 160 |
| specialist.explorer-fuel name | Lane quartermaster | 40 |
| specialist.explorer-fuel description | Keeps a fuel cell wherever you will need one. Fuel cells cost 20% less. | 160 |
| specialist.commerce-broker name | Klykk broker | 40 |
| specialist.commerce-broker description | Files every trade of yours in the good column. Brokerage fees are halved. | 160 |
| specialist.last-shift-foreman name (W2a, suggestion) | Last Shift foreman | 40 |
| specialist.last-shift-foreman description (W2a, suggestion) | A retired Dock Nine miner who runs your fleet's mining orders. They bring back 15% more. | 160 |
| specialist.registry-tow-desk name (W2a, suggestion) | Registry tow desk | 40 |
| specialist.registry-tow-desk description (W2a, suggestion) | The Freeport registry's tow desk handles your tows. Tow fees are half price. | 160 |
| specialists tab (Fleet) | Specialists | 24 |
| livery.standard | Yard colours | 40 |
| livery.founder | Founder's colours | 40 |
| livery.ragline | Ragline black | 40 |
| livery.registry (W2a, suggestion) | First owner's colours | 40 |
| hangar livery picker | Livery: {livery} | 40 |

### Legacy plans, modules and recipe (B2) {gate: c1}

| slot | text | limit |
|---|---|---|
| module.utility.legacy-core name | Legacy core | 40 |
| module.utility.legacy-core description | A Meridian power core for a utility socket. Raises the ship's power budget by 25 and runs cool. One per ship. | 200 |
| module.mining.resonance-cutter name | Resonance cutter | 40 |
| module.mining.resonance-cutter description | A Meridian mining head. Faster and cooler than the exotic cutter, and hungrier for power. | 200 |
| module.defence.meridian-plating name | Meridian plating | 40 |
| module.defence.meridian-plating description | Hull plate that turns aside most energy fire and stops very little kinetic. Choose your enemies. | 200 |
| module.defence.lattice-booster name | Lattice booster | 40 |
| module.defence.lattice-booster description | An arcshell booster on a Meridian lattice. Holds less than the common booster and recovers far faster. | 200 |
| recipe.exotic-condenser name | Exotic condenser | 40 |
| recipe.exotic-condenser description | Six relic fragments, two coolant and a power core make one exotic matter. Runs in any advanced lab. | 200 |
| plan.module.legacy-core name | Legacy core plan | 40 |
| plan.module.legacy-core lockedText | From the Broken Gate's missing entry (Ghost in the Gate) | 160 |
| plan.module.resonance-cutter name | Resonance cutter plan | 40 |
| plan.module.resonance-cutter lockedText | Restore this plan with Archivist-7 at the Archive (first damaged copy) | 160 |
| plan.module.meridian-plating name | Meridian plating plan | 40 |
| plan.module.meridian-plating lockedText | Restore this plan with Archivist-7 at the Archive (second damaged copy) | 160 |
| plan.module.lattice-booster name | Lattice booster plan | 40 |
| plan.module.lattice-booster lockedText | Restore this plan with Archivist-7 at the Archive (third damaged copy) | 160 |
| plan.recipe.exotic-condenser name | Exotic condenser plan | 40 |
| plan.recipe.exotic-condenser lockedText | Restore this plan with Archivist-7 at the Archive (fourth damaged copy) | 160 |
| plan.hull.meridian.reliquary name | Reliquary plan | 40 |
| plan.hull.meridian.reliquary description | Build the Meridian science ship at your own yard, as often as your materials allow. | 200 |
| plan.hull.meridian.reliquary lockedText | Restore this plan with Archivist-7 at the Archive (fifth damaged copy) | 160 |
| yard module list heading | Module plans | 30 |
| yard module job | Building {module} · {time} | 60 |
| yard module done (toast) | {module} built. It's in your locker. | 60 |

### Contract templates (B2) {gate: c1}

| slot | text | limit |
|---|---|---|
| contract.template.bulk-ore name | Bulk ore order | 40 |
| contract.template.bulk-ore brief | {station} is feeding a whole pour line and wants {units} {resource} in one go. Bring a big hold, or a fleet. | 240 |
| contract.template.bulk-refined name | Bulk refined order | 40 |
| contract.template.bulk-refined brief | {station} has signed for {units} {resource}, all at once. The penalty clause is in the Mutual's handwriting. | 240 |

---

<!-- check: ambience -->

## Ambience (`content/ambience.json`, B1 and B2; §5.3, late places only)

One row per entry, as the chapter 7 and 8 pass. **lines** are `role: text`, separated by " / ". Every entry carries a
`minChapter`. No line names a speaker; no line carries a dash or a reference mark. The Dock Nine Last Shift notice and
the Freeport claimant notice are W2a's.

### Broken Gate and Gatewatch (`sector.terminus.broken-gate`)

| id | kind | where | title / source | lines | gate | check |
|---|---|---|---|---|---|---|
| `ambience.broken-gate.radio.ghost-ask` | radio | broken-gate | Ring, dead side | dead side: Handshake. Requesting vessel. / dead side: Handshake. Requesting vessel. | minChapter 8 · `side.ghost-gate.lead` · not `side.ghost-gate.answered` | c8 |
| `ambience.gatewatch.radio.ghost-chain` | radio | gatewatch | Choir beacon chain | beacon keeper: Chain to Gatewatch. The ghost again, on the dead side. / beacon keeper: Same notes, same rest. Rill says not to sing along. | minChapter 8 · `side.ghost-gate.lead` · not `side.ghost-gate.answered` | c8 |
| `ambience.gatewatch.radio.ghost-quiet` | radio | gatewatch | Choir beacon chain | beacon keeper: Chain to Gatewatch. The ring's quiet now. / beacon keeper: Rill is writing it a last line. Nobody is allowed to hear it yet. | minChapter 8 · `side.ghost-gate.done` | c8 |

### Charter Ring (`station.red-meridian.charter-ring`)

| id | kind | where | title / source | lines | gate | check |
|---|---|---|---|---|---|---|
| `ambience.charter-ring.notice.good-enough` | notice | charter-ring | Lantern Row desk | Lantern Row desk: Missing: one water hauler, the Good Enough. Answers to Dory. Last seen with the Fair Share, who answer to nobody. | minChapter 7 · `side.broken-oath.lead` · not `side.broken-oath.done` | c7 |
| `ambience.charter-ring.notice.elective-board` | notice | charter-ring | Charter board | Klykk Mutual: Elective work, five tiers, paid in full. Live-fire trials at the old Union range: bring a flagship. The targets shoot back. | minChapter 8 · `charter.endgame` | c1 |

### Forge Graveyard (`sector.red-meridian.forge-graveyard`)

| id | kind | where | title / source | lines | gate | check |
|---|---|---|---|---|---|---|
| `ambience.forge-graveyard.radio.vigil` | radio | forge-graveyard | Old Union range | range machine: Range target nine. Ready. / salvor: That's no target. That's the Iron Vigil. / range machine: Range target nine. Ready. | minChapter 7 · `side.fleet-of-one.lead` · not `side.fleet-of-one.towed` | c7 |
| `ambience.forge-graveyard.radio.target-gone` (extra, see Departures) | radio | forge-graveyard | Old Union range | range machine: Range target nine. … Range target nine. / range machine: Target not found. Ready. | minChapter 7 · `side.fleet-of-one.towed` | c7 |

The existing `ambience.forge-graveyard.radio.range` ("Range target nine. Ready." twice) gains `notFlags:
side.fleet-of-one.lead` (B1), so the old line and the Vigil line never play together.

### Dock Nine and Anchor (`station.anchor.dock-nine`, the radio in `sector.anchor.dock-nine`)

The montage: six radio lines while the party runs, one per chapter milestone the save really passed (each gated on its
mission), and one of three by the ending. Two notices.

| id | kind | where | title / source | lines | gate | check |
|---|---|---|---|---|---|---|
| `ambience.dock-nine.radio.party-first-rock` | radio | dock-nine | Dock Nine traffic | claims clerk: Party's for the captain who made the Hollow-17 filing pay. / hauler crew: The rock nobody wanted? / claims clerk: Still paying. | minChapter 8 · `side.homecoming.party` · not `side.homecoming.done` · mission `mission.ch1.hollow-17` | c1 |
| `ambience.dock-nine.radio.party-ember` | radio | dock-nine | Cinder Lane | Klykk trader: Cinder sends a crate of copper for the party. Warm. / hauler crew: How warm? / Klykk trader: Do not hold it. | minChapter 8 · `side.homecoming.party` · not `side.homecoming.done` · mission `mission.ch2.ember-run` | c1 |
| `ambience.dock-nine.radio.party-crown` | radio | dock-nine | Crown Watch | crown watch: Crown Watch to Dock Nine. No tolls on the commons since that captain came through. / crown watch: Raise one for us. | minChapter 8 · `side.homecoming.party` · not `side.homecoming.done` · mission `mission.ch4.crownbreaker` | c1 |
| `ambience.dock-nine.radio.party-comet` | radio | dock-nine | Procession Watch | Choir tender: Procession Watch sends a verse for the captain who brought the comet in. / Choir tender: It is a long verse. It will arrive in parts. | minChapter 8 · `side.homecoming.party` · not `side.homecoming.done` · mission `mission.ch5.thousand-tons` | c1 |
| `ambience.dock-nine.radio.party-vault` | radio | dock-nine | Farwatch relay | Farwatch relay: Farwatch Lab sends its regards. / Farwatch relay: Also a reminder: the Vault's samples are not party snacks. | minChapter 8 · `side.homecoming.party` · not `side.homecoming.done` · mission `mission.ch6.silent-vault` | c1 |
| `ambience.dock-nine.radio.party-row` | radio | dock-nine | Charter Ring | Klykk control: Charter Ring to Dock Nine. Lantern Row's lights are on tonight. / Klykk control: They asked us to tell you. | minChapter 8 · `side.homecoming.party` · not `side.homecoming.done` · mission `mission.ch7.siege-line` | c1 |
| `ambience.dock-nine.radio.party-open` | radio | dock-nine | Open channel | open channel: Public channel, live from Dock Nine. / open channel: Could somebody take the microphone off the Klykk? | minChapter 8 · `side.homecoming.party` · not `side.homecoming.done` · `ending.open` | c1 |
| `ambience.dock-nine.radio.party-license` | radio | dock-nine | Coalition desk | coalition desk: Coalition desk to Dock Nine. Your party licence is approved. / coalition desk: Retroactively. | minChapter 8 · `side.homecoming.party` · not `side.homecoming.done` · `ending.license` | c1 |
| `ambience.dock-nine.radio.party-seal` | radio | dock-nine | Gatewatch relay | Choir warden: Gatewatch to Dock Nine. Quiet out here tonight. / Choir warden: You're the noisy end of the map. Enjoy it. | minChapter 8 · `side.homecoming.party` · not `side.homecoming.done` · `ending.seal` | c1 |
| `ambience.dock-nine.notice.party` | notice | dock-nine | Party tonight | harbour office: Party at the Long Arm tonight, for the captain. Food by Brrk-of-Seven, at cost. Speeches by Mara Venn, short. | minChapter 8 · `side.homecoming.party` · not `side.homecoming.done` | c1 |
| `ambience.dock-nine.notice.founders-board` | notice | dock-nine | Founder's board | Belt Union: The founder's board. Work, not speeches. Add yours at the claims office. | minChapter 8 · `side.homecoming.accepted` | c1 |

<!-- check: end -->

## Alternatives (skill pass 8: major concepts)

| Concept | Options weighed | Chosen, and why |
|---|---|---|
| What the ghost log says | (a) a keeper's spoken last words; (b) a list of timings only; (c) three sources read as one account, the keeper's hand as three short orders | (c): the Archivist can only read what was kept (card: never interprets), so the drama sits in "Hold open. Hold open. Hold past tolerance." and in what is not entered. (a) would make the keeper a character and answer an OPEN item; (b) loses the one human beat |
| The log's last word | (a) the Archivist closes; (b) Rill sings the last line; (c) PIP leaves the transponder on | (c) as an optional third box after the Archivist's close: the player's own ship answers a ship that never came, in PIP's understatement, and explains nothing. Rill's last line stays promised, not heard (her `assembled` node and the quiet-after radio) |
| The ghost's puzzle | (a) compass order; (b) glyphs as the song's words, consoles out of compass order | (b): the song Rill sings is the solution, and the deep scan is needed to read which mast holds which word |
| Kade's stake | (a) Kade is angry at his crew; (b) the oath is a loss on his books | (b), the plan's and his card's: "Anger is a cost". The capture route ends on his joke ("entered it as a donation"), the ledger route on his rarest line ("I do not say thank you. I write it down") |
| Mara's toast | (a) the history of the Reach; (b) the player's work, told by someone who saw it from Dock Nine | (b), the plan's restraint rule: a dead claim made to pay, lanes kept open, ships, and "they still answer when I call" |
| Dory's turn | (a) a thank-you speech; (b) the catchphrase turns over | (b): "the Good Enough, which right now isn't" (chapter 2) becomes "which right now is" in three places, and "very good" at the party |
| Titles | (a) plain goal names ("Industrialist"); (b) small earned names | (b): "Master of Works", "Keeper of Hulls", "Admiral of the Reach", "Chartmaker", "Honest Broker", "Founder"; short enough for the pilot card |

## Diagnosis (skill pass 3)

### The jokes, per scene (the comedy must survive)

| Scene | Jokes |
|---|---|
| 7.4 Dory | the desk that is a crate ("The Mutual says it's a desk"); the Fair Share's name "the only honest thing about them"; "Very polite. Kept the ship."; Kade "listened, very politely, and wrote something down"; Row counting water in cups (and still drinking from cups "out of habit"); "Call it rent"; "Their mothers called."; "First form I've ever liked" |
| 7.4 Kade | "close the entry for me… or you can close the crew"; "they would still like a share of something"; "Once was for them. Twice is for my records."; "I do not say thank you. I write it down. It is written."; "I have entered it as a donation." |
| 7.5 Ivo | "the Union's sentimental department"; the song rhymes "Vigil" with "vigil"; a Titan moves only if asked nicely, "Nobody asked"; the kettle found; "a Titan parades at about the speed of paperwork" |
| 7.5 Vess | three names for one hulk (Vigil, target nine, armour by the tile); "every practice round the Union ever fired bounced off it"; "Titans are hard to lose"; "where I would wait, if I were a breaker, and I was once"; "which they hate"; "Paper stops most people. Most."; "Ivo cried on the channel. He says it was static."; "still cheaper than a Titan" |
| 8.4 Rill | "Still not famous. I'm still checking."; "a hook nobody finished"; "ruining my chain's tuning"; sung "flat on purpose"; "Terrible for business"; "the sentries wake up cross" |
| 8.4 PIP and the Archivist | PIP's "Professionally"; the Archivist re-files the player "under readers"; "Both copies are accurate"; PIP's transponder ("No reason. It costs very little") is the scene's one warm beat, not a joke, kept dry |
| 8.5 Mara | "I told them you'd hate it. They're doing it anyway"; "Nobody here listens to me. It's why I stay"; "They're still hanging lights. Badly."; "I'm in charge of stopping Brrk"; "Brrk, put the ledger down"; "The coffee counts"; "It's a small trophy"; the inspector checking charter numbers, sold a sandwich |
| 8.5 guests | Brrk: "A debt, at last!", the framed receipt, "At COST. I may need to sit down", the lonely balanced ledger; Ivo: the clipboard off duty, "It was the kettle. Steam."; Dory: soup, the lantern ("Don't make it weird"), the toasted copper; Tikk: guests counted, "He counted the sandwiches as guests", attending "by arithmetic", thirty-eight disagreements "a healthy office", his name written twice; Sorrel: the guest list stamped by reflex, "I had to add a column", "pretending to be pleased"; Quill: "a very loud ecosystem", reviewers asking if it was a misprint, a colour "mostly gratitude"; Kade: uninvited "saves them the trouble of being refused", the paid invoice as a gift, the house rule cleared with Mara |
| Archive restores | "I have closed the index of damaged copies. It had five entries. It has none. I have kept it, beside the record." |
| PIP news | "I could not help it"; the dusting; the ensign that does not flap ("I checked"); Brrk's name on the bell's base |
| Endgame copy | Range Trial's flagship "not told it is practice", "The targets shoot back"; the Licensed Lane's paperwork in order and ambush not; ship names Form A, Form B, Duplicate; the survey pods Fair Copy, Second Draft, Margin Note; consoles Dark, Darker, Darkest; the condenser's penalty clause "in the Mutual's handwriting"; Meridian plating "Choose your enemies" |
| Ambience | the handshake repeating; "Rill says not to sing along"; the range machine still looking for target nine; the montage (copper "Do not hold it", a verse "in parts", samples "not party snacks", the licence approved "Retroactively", the microphone and the Klykk) |

### Watchlist read-back (codes from bible V.2)

| Line | Code | Finding |
|---|---|---|
| Ivo call: "…isn't a target. It's the Iron Vigil." | T04 | revised |
| Rill `sing`: "It's not a song. It's a question…" | T04 | revised |
| Vess `patched`: "It will not fight, but it will float…" | T04 | revised |
| Dory party `row`: "It's not a shrine. It's a lantern." | T04 | revised |
| Archivist `early`: "The entry was not lost. It was never entered here." | T04 | revised |
| Quill `glass-hunted`: "Not as a reproach, captain. As a record." | T04 (the owner flagged Quill for exactly this) | revised |
| Kade `entry`: "They are not my crew. They are an entry I have not closed." | T04 | **kept on purpose**: the plan quotes it as Kade's line and it is his ledger voice; the owner may cut it |
| Archivist `difference`: "The reading is the same. The shelf is different." | T06 | kept: the Archivist's card is status words and exact contrasts; it answers the one question asked |
| Ivo party `hello`: "A filing's paperwork. A working rock's a result." | T06 | kept: a callback to Ivo's chapter 1 view of filings; one mirrored pair in his three nodes |
| Mara `glass`: three sentences about the captain | T05 | kept: a toast is a list, and the third item turns on Mara ("they still answer when I call") |
| "Sealed is not unreadable" (ghost log `seal`, Quiet Survey summary) | T04, repetition | kept: a rule statement, used once by the Archivist and once on the board, where it explains why the elective exists |
| Every guest opens with name and a place | T21 (everyone takes a turn) | accepted: guests are one-page vignettes the player chooses to visit; each turns on a different flag |
| Sarcasm sameness | T23 | checked: Dory (gallows), Kade (accounting), Vess (dry craft), Rill (vanity), Mara (fond grumble), Tikk (counting), Brrk (capitals and debt), Sorrel (stamp), Quill (scholar) stay distinct |
| Lore dump | T27 | none: the log answers only "what happened" and says twice what is not in the record |
| Characters knowing too much | T26 | checked: nobody names the keeper, the ship's origin or why it was late; PIP calls the Hollow reading calibration |

## Surgical revision (skill pass 4)

Only the lines above marked "revised" changed (before → after):
- Ivo: "The range hulk … isn't a target. It's the Iron Vigil." → "That range hulk on the old gun range in the Forge Graveyard? It's the Iron Vigil."
- Rill: "It's not a song. It's a question with the answer cut off." → "It's a question with the answer cut off."
- Vess: "It will not fight, but it will float behind a tug, and today that is the same thing." → "It will float behind a tug. Today, for a Titan, that is heroic." (joke kept, reshaped)
- Dory: "It's not a shrine. It's a lantern." → "Just a lantern." (the punchline "Don't make it weird" kept)
- Archivist: "The entry was not lost. It was never entered here." → "It was never entered here."
- Quill: "Not as a reproach, captain. As a record." → "The record is complete, captain. I made sure of that."
- Release-check fixes: Kade's `closing` split into two pages (55 words on one); PIP's charter, collector, fleet and explorer lines trimmed to 50 words or fewer ("five tiers of it. And" → "in five tiers."; "known, and every one owned" → ", owned"; "it is because they like you" → "they like you"; "all six" → "six", "cost you" → "cost"). Brrk's `food` gains his "Klik!" (card).

Jokes: none cut; one reshaped (Vess); every other line kept word for word.

## Departures from the plan, and slots not filled

New ids and changes (each goes to DECISIONS 2026-12-24 W1; the lead approves before B1 and B2 wire them):

| # | Change | Why |
|---|---|---|
| 1 | `contact.mara-party` and `dialogue.mara.homecoming-party` (new); `contact.mara-homecoming` gains `leavesWith: side.homecoming.party`; the toast objective is at `contact.mara-party` | an entry tests one flag, and the toast needs the party and the ending. Fallback if B1 declines: a toast node in `mara.homecoming` with no ending line |
| 2 | `dialogue.dory.broken-oath-home` (new transmission, sent by 7.4's rewards) carries Dory's ending line | the same one-flag rule; Dory's contact `return` nodes are ending-free |
| 3 | The ghost log's ending line opens the log; Ivo's and Dory's start nodes serve both the seal and "no decision yet" | entries choose the opening node only; the seal lines ("Nobody's asked", "no change") read true before a decision too |
| 4 | `legacy.restore-1` to `legacy.restore-5` (new flags, set by the restore choices); six entries before the existing two in `archivist-archive.json` (eight of eight; the plan counted seven, without the "all restored" node) | to show the next plan in order and a closing state |
| 5 | Kade at the party always (suggested); his dialogue has an uninvited start node | a contact appears on one flag; the plan's rule needs two. If B1 keeps the rule, it needs one more flag |
| 6 | `ambience.forge-graveyard.radio.target-gone` (one extra radio line, after the tow) and `notFlags: side.fleet-of-one.lead` on the existing range line | the payoff for the hulk's `hideWith`; B1 may drop the extra line without loss |
| 7 | Proposed objective ids (`find/told`, `settle/coolant`, `toast/met-brrk` …) and elective stage ids | the plan named stages, not every objective id |
| 8 | The founder's board notice is gated on `side.homecoming.accepted` | the board is named in Mara's offer; the plan's table gave only `party` and `ending.*` |
| 9 | UI strings for Leads, the exhibition, the board, refusals, the Charter page, pilot pickers and the yard's module jobs | U1 and U2 must word refusals and labels (their tests say "refusals worded"); offered so they need no second words pass |

Open items for the builders (not decided here):
- **Coolant at the Charter Ring.** The Ring's market has no coolant row today. Kade's line and the `settle/coolant` objective say "sell 60 coolant at the Charter Ring", so B1 must add coolant to the Ring's market (buying) or move the objective and both lines to Gatewatch or Dock Nine. The plan's fail-safe ("coolant is sold at the Charter Ring") is untrue today.
- **Hollow-17 versus the first claim.** Clue M1's reading happened at `site.anchor.first-claim` (Dock Nine sector); the `hollow` stage goes to the Hollow-17 habitat in its own sector. PIP's line is worded to be true at the habitat ("Their deed became your first claim"; "As on the first day"), and makes no claim that this is the same rock.
- **Capture outcome.** If a surrender records `surrendered` rather than `captured` (plan §2.1), no words change.
- **The specialist kinds.** "Ship assembly costs 10% less" assumes `assembly` is a cost; if it is time, B2 changes "costs" to "takes".
- **Voices.** 121 dialogue clips and 6 PIP news clips to render after the owner signs off the text (ROADMAP phase B); no new speaker.
- **W2a's three items** (two specialists, `livery.registry`) are suggestions; W2a's words win.

## Release check (skill pass 5)

One-off script `check-endgame.ts` (scratch, not in the repository; adapted from the M8-WORDS check): it reads this file
between `<!-- check: … -->` marks, runs `lintNarrativeText` and `wordCount` from `src/application/text-layout.ts`,
checks speakers and expressions against `content/portraits.json` (plus Archivist-7's `neutral`, `answering`), voice ids
(`<stem>.<node>[.pN]`, one per page, no duplicates), box limits (node 600, choice 120, requirement 120, mission
surfaces, item limits as listed, ambience line lengths and counts, no named speaker as an ambient role), em and en
dashes, balanced upper-case `[[ ]]`, and the spoiler term list (`tests/unit/spoiler-gates.test.ts` terms plus the
chapter 7 and 8 refinements) at each block's gate. Output on this file:

```
Checked: 22 dialogues, 101 nodes, 121 pages, 144 choices, 127 unique voice ids;
         6 clue/news lines, 114 mission cells, 0 boss cells, 0 finale cells, 0 retrospective lines, 246 item cells, 18 ambience entries.
Failures: none.
Review hits (OPEN items and writers' rules; read by a person, not failures): 2
  review mastery.industrial.throughput [a date or year count] gate c1: "100"
  review mastery.commerce.turnover [a date or year count] gate c1: "000"
```

Both review hits are progress targets (100 goods a minute; 1,000,000 Cr), not dates. Negative run (a copy with an em
dash in Rill's offer, "The keeper came from Earth." in the log, an unclosed `[[SHIPYARD`, a 61-word news line and a
47-character title): all five caught (`em-dash`, `spoiler term "earth" at gate c8`, `unbalanced-ref`, `clue has 61
words`, `47 characters > 40`), exit 1.

Ids and links: every `next` names a node in its own dialogue; every flag is from §9, an existing flag (verified in
`content/`), or one of the new ids listed under Departures; every speaker and expression is in `content/portraits.json`.

## Rubric (bible §15; 0 to 4, one line of evidence each)

| Scene | Attn | Mom | Voice | Truth | Econ | Inter | Clar | Cont | Deliv | Dist | Mean |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 7.4 Broken Oath | 3 | 3 | 4 | 3 | 3 | 3 | 4 | 4 | 3 | 3 | 3.3 |
| 7.5 Fleet of One | 3 | 3 | 3 | 3 | 3 | 3 | 4 | 4 | 3 | 3 | 3.2 |
| 8.4 Ghost in the Gate | 4 | 3 | 4 | 4 | 4 | 2 | 3 | 4 | 3 | 4 | 3.5 |
| 8.5 Homecoming | 3 | 3 | 4 | 4 | 3 | 3 | 4 | 4 | 3 | 3 | 3.4 |
| Archive restores and PIP news | 3 | 3 | 3 | 2 | 4 | 3 | 4 | 4 | 3 | 3 | 3.2 |

Evidence: **7.4** two settle routes each with its own Kade payoff; the required fact (sell 60 coolant, or find the
Shade) is in one box each; Dory's catchphrase turns over. **7.5** the range line from chapter 7 pays off; every number
(12 tiles, 4 cores, 8,000 Cr, forty in the hundred) checked against the plan and markets. **8.4** says the canon in
three sentences and states twice what is not recorded; interactivity is low by design (the log is listened to; the
only choice that matters is enter or beside). **8.5** every guest turns on a real flag of the save; the toast is about
the work. **Endgame** plain, exact, numbers matched to §4; the Archivist's closing line is the one character beat.
Nothing under 2; no hard failure found (no missing layer A fact, no spoiler, no wrong speaker, no box overflow).

## Pass checklist (skill)

| Item | Result |
|---|---|
| Load cards | done: every speaker has a card (Archivist-7's is in `character-voices.md`); no new speaker, no new card |
| Scene packet and context verified | done: places, directions, markets, names on screen, flags and cast continuity checked in `content/` (Architecture); two discrepancies reported (Charter Ring coolant, Hollow-17) |
| Purpose and layer A per scene | done (Architecture; required facts in objectives and one giver box each) |
| Jokes listed | done, per scene (Diagnosis) |
| Diagnosis with codes | done (watchlist read-back table) |
| Surgical revision with kept lines | done: six lines revised, release-check trims listed, everything else kept word for word; jokes none cut |
| Automated release check | done: no em or en dashes, `[[ ]]` balanced and upper case, pages of 50 words or fewer, box limits, spoiler terms; failures none; negative run caught all five plants |
| Ids and links untouched | done: §9 ids used exactly; new ids listed under Departures for the lead |
| Per-scene rubric with evidence | done (means 3.2 to 3.5, nothing under 2) |
| Fit in the real box | partly: limits checked by script against the loader's numbers; not seen on screen (nothing is wired; B1 and B2 capture) |
| Owner review | not possible yet: candidate text for the owner; voices wait for sign-off |
