# Writing pass: side quests 1.4 to 3.5 (Anchor, Cinder, the Drift), 2026-12-24 (candidate, to the owner)

Ticket **W2a M8-SIDE-WORDS-1** of the build plan `docs/design/endgame-side-quests-2026-12.md` (§10, wave A), branch
`m8-side-words-1`. Owner, via the lead: "Yeah, let's go to the next portion that you think." Writing only: no game
code, no content JSON, no voice render. Every line below is **candidate** until the owner reads it; nothing is wired.
Ticket C1 (M8-SIDE-EARLY-1) copies each line into its slot by id. W2b writes §3.7 to §3.12 and W1 the late quests and
the endgame at the same time; none of their lines are here. Canon these words create is in
`docs/design/living-world/CANON_LEDGER.md` §7, marked PROPOSED. Script check: a one-off TypeScript check run with `node`
against this file (kept outside the repository, as the chapter 7 and 8 pass did; what it checks and its output are in
"Release check").

The six quests:

| Code | Mission | Giver | Unlocks after | Where |
|---|---|---|---|---|
| 1.4 | `mission.ch1.last-shift` Last Shift | Mara Venn | 1.3 Hollow-17 | Dock Nine, the Shale Belt |
| 1.5 | `mission.ch1.tiny-fortune` Tiny Fortune | Brrk-of-Seven (and the translator) | 2.1 More Than One Pair of Hands | Dock Nine, the Shale Belt |
| 2.4 | `mission.ch2.better-beam` A Better Beam | Tikk-of-Two | 2.2 The Ember Run | the Foundry Exchange, the Ember Ring |
| 2.5 | `mission.ch2.debt-of-steel` Debt of Steel | Tikk-of-Two; Ivo Serrat by one transmission | 2.3 Second Seat | the Foundry Exchange, your rock, Dock Nine |
| 3.4 | `mission.ch3.name-on-hull` A Name on the Hull | Sorrel Vane | 3.1 Freeport Passage | the Freeport, the Broken Armada |
| 3.5 | `mission.ch3.quiet-crossing` A Quiet Crossing | Vess Nine; Inspector Ilse Varga | 4.1 Ore Crown Dispute | the Freeport, Narrow Crossing, Ore Crown |

## How to read this file (for the wiring agent)

- **Dialogues.** One block per dialogue, headed by its id and its file (`content/dialogues/<id without "dialogue.",
  dots as dashes>.json`). Then `start`, `repeat` and `entries` in order (first match wins; `src/domain/missions.ts`
  line 224: an entry flag, else `repeat` once `dialogue.done.<id>` is set, else `start`). Each node is a heading
  `` #### `node` · Speaker · expression · voice … `` and a fenced `line` block holding the node's `text` exactly. A new
  line in the fence is `\n`; a blank line is a new page (`\n\n`). Voice clip ids are `<file stem>.<node>`, then `.p2`,
  `.p3` for later pages: one clip a page, as the loader checks. Under each node, a choice table: id, text, `next`, and
  effects and requirements. Speaker names are exactly those in `content/portraits.json`; expressions are from each
  speaker's list there. The translator speaks inside Brrk's nodes in brackets, as in `dialogue.brrk.first-contact`.
- **Effects and requirements** are in short form: `flag x`, `pay n`, `giveCargo r n`; requirements `needs credits n`,
  `needs space n`, `needs cargo r n`, `needs berth`, `needs flag x "text"` (the quoted text is the locked line the
  player reads; the loader words credits, cargo, space and berth itself).
- **Missions.** One table per mission: slot, text, short. Limits (loader): title 40, summary 320 characters and 50
  words, stage 120, objective and route text 90, objective short 24 and route short 12 (HUD rules: capital first, no
  colon, no closing stop, five words at most), reward text 160, requirement text 120. No markup and no line breaks.
  Slot names: `objective <stage>/<objective id>`, `route <stage>/<route id>`; objective ids are proposals where the
  plan named none. Every lead stage is `lead: true` with one flag objective at the giver's contact (plan §2).
- **Records.** Landmark, resource, module, specialist, livery and run words in the loader's fields, with limits.
- **Ambience.** The `content/ambience.json` format (`docs/design/living-world/AMBIENCE_FORMAT.md`): id, kind, where,
  title, lines (`role: text`), gate. Text only (CANON_LEDGER C8).
- **Gate tags** `{gate: c1}` on headings are for the script. Every text here is held to `c1`: no spoiler term at all.
  The current spoiler test reads a contact dialogue as chapter 1, and these quests unlock in chapters 1 to 4; none of
  them touches the mystery thread (plan §3).

## Architecture (bible III.3, the scene packet; skill pass 1)

**What these words are for.** Six small stories, one per corner of the first three systems, each 15 to 30 minutes, each
told by someone the player already knows, each about something ordinary that matters to that person: a miner who did
not come home from her last shift, a Klykk fortune that is really a shipping log, a dispute between two honest gauges,
a debt nobody wants to close, a freighter with three names, four crates of bells on the wrong list. No stakes bigger
than a person, a ledger or a crate (T30). Each can be played the week it unlocks or in chapter 8, so no line says
where anyone else is "now" or names a later event.

**The single required fact per scene (layer A)** sits in the objective texts and in one box of each giver: where to go,
what to bring, how many. Everything else is B (how to do it well) or C (who these people are). There is no D or E:
no lore, no mystery.

| Quest | Purpose | Layer A box | What changes |
|---|---|---|---|
| Last Shift | the Dock Nine custom (World Bible: "First Shift / Last Shift ... small gifts, notes and memories") made into a rescue and a small decision | Mara `where` (Shale Belt, east through the Shale Gate, deep scan where the ping stopped) | Agnes is home; the seam goes to the first-shift crews or to Brrk; she runs your fleet's mining orders |
| Tiny Fortune | Klykk debt logic at its silliest: the universe owes you, and Brrk knows where it keeps the money (the shipping logs) | Brrk `reading` (three survey nodes, then ferrite) | a Mk II rack |
| A Better Beam | Klykk dispute law played straight by Tikk: two right gauges need a third party | Tikk `how` (north vent outside the heat, great vent inside it, 20 copper each) | a Foundry beam; the dispute is closed either way |
| Debt of Steel | why a Klykk would rather owe you than be square with an old partner | Tikk `how` (24 copper wire: make or buy, then sell at the exchange) | the Foundry owes you; the Union pays in buildings |
| A Name on the Hull | a registrar's puzzle with a pun in the answer | Sorrel `names` (find the sister ship, or pay 9,000 in fees) | the Other Sock goes home, or becomes yours |
| A Quiet Crossing | the first time the player chooses between a smuggler and a customs officer | Vess `offer` p3 (two ways through Narrow Crossing) and Varga `declare` | the bells reach Crown Watch; Freeport or Helix standing moves |

**Context verified in data and code** (each fact used in a line was checked):
- Places and directions: the Shale Gate is east-south-east of Dock Nine's station (gate (3360, 560), station (0, -300),
  `content/sectors.json`). Impound Row is north-west of the Freeport (landmark (-1900, -1900), station (0, -80)). The
  Odd Socks is in the north of the Broken Armada ((-1100, -3500) in a sector 4,400 high). The Freeport's Kepler lane
  arrives at Narrow Crossing's Drift Lane gate; the Ore Crown Gate is north-east of Crossing Customs; Crown Watch is in
  Ore Crown. The Ember Ring's north vent and great vent are Tikk's own names from 2.2 (`dialogue.tikk.ember-run`
  `options`); the great vent is `hazard.ember.vent-4` (radius 320). C1 owns the quest coordinates (plan §3) and
  checks each direction word against them.
- Landmarks used: `landmark.impound-row` ("Ships held for unpaid berth fees ... the harbourmaster counts them every
  shift"), `landmark.odd-socks` ("A Union freighter whose manifest lists four hundred left boots"), the Foundry's
  `landmark.foundry.assay-mast` ("a Quor tuning fork that graded ore by its ring. A digital gauge was bolted on beside it
  later. Both still read every passing hauler, and the clerks log both"): these are the "two gauges" of A Better Beam.
- Resource, module and building names on screen: Ferrite ore, Copper ore, Copper wire, Coolant; Bolt-on cargo rack,
  Cutting laser Mk II; Refinery. `recipe.copper-wire` is refinery work, 3 copper ore to 3 wire (one ore a spool).
  `grantBuilding` adds a free build credit at the claim, not a placed building (`src/domain/missions.ts`), so Ivo says
  "on your rock's build list".
- Markets: Dock Nine and the Foundry Exchange list neither circuits nor copper wire; circuits are sold only at Farwatch
  Lab, the Den and Gatewatch, and made by the assembler, whose licence comes with 5.1 (`licence.assembler`). So the
  plan's 12 circuits cannot be made or bought by a chapter 2 player. These words use **24 copper wire** (departure 1).
- Rescue: salvaging a pod puts it in the hold and docking at its station hands it over, setting
  `rescued.<landmark>` (`src/domain/rescue.ts`); Mara's entry reads that flag.
- Stage effects fire when the stage completes (the chapter 7 and 8 pass relies on this for `siege.standoff-over`).
- Box limits: `src/content/load.ts` (node text 600, choices 4 per node, choice text 120, entries 8, requirement text
  120, landmark description 200, run name 40, waypoint name 30, run label 40, run locked text 160). Pages 50 words.
- Cast continuity, read in `content/dialogues/`: Mara calls the player "Kestrel" in every chapter and opens on names
  ("Kestrel, Mara."); Brrk calls the player "Contractor", has the sandwich press and writes things down "once per arm";
  the translator's bracketed capitals; Tikk counts, never exclaims, says "Fly in, count to five, fly out" and keeps the
  good column (not reused here); Sorrel's crest and the good stamp; Vess's size, seed capsules and "mind the price";
  Varga's checklist opening and the coffee machine; Ivo's office-first opening and form jokes. One callback each.
- Timing: Mara is at Dock Nine through chapter 2 and in the Drift and Red Meridian later, but her quest contact stands at
  Dock Nine whenever the quest is open; no line says where she is otherwise. Vess may be dealing with a papered or an
  unpapered captain; she addresses neither. Varga's convoy file may be pending or closed; her lines leave it alone.

**Structure the words need (new flags, recorded in DECISIONS; plan §9 allows per-quest dialogue flags
`side.<key>.<word>`):** `side.last-shift.logs-returned`, `side.last-shift.logs-sold` (the two route objectives);
`side.better-beam.tested` (set by the `hot` stage's own effects, so Tikk knows the tests are done) and
`side.better-beam.cool` / `.hot` (flavour, beside the plan's `.verdict`); `side.debt-of-steel.sourced` (set by the
`source` stage's effects); `side.name-on-hull.read` (set by the choice that reports the names, so Sorrel's dialogue
can open on them). None changes an objective, a reward or a route.

**Voices loaded** (cards): Mara, Ivo, Brrk, the translator (`character-voices.md`); Tikk (`cards-klykk.md`); Sorrel,
Vess, Varga (`cards-factions.md`); the Nimbri and Quor species cards (`cards-reach.md`); the codex voice and item copy
(`cards-codex.md`). No new speaker; no new card. Agnes Tull, the Other Sock's owners and Vess's client are talked about,
never heard; the notices' posters are unnamed roles, as the format requires.

---

## Lines, Anchor

<!-- check: dialogues -->

### `dialogue.mara.last-shift` {gate: c1}

Contact `contact.mara-last-shift`, name **"Mara Venn · last shift"** (`sector.anchor.dock-nine`, appears with
`side.last-shift.lead`, leaves with `side.last-shift.done`). File `mara-last-shift.json` · start `offer` · repeat
`again`.

| # | flag | node |
|---|---|---|
| 1 | `rescued.landmark.shale.last-shift-pod` | `home` |
| 2 | `scanned.landmark.shale.last-shift-pod` | `found` |
| 3 | `side.last-shift.accepted` | `search` |

#### `offer` · Mara Venn · wary · voice `mara-last-shift.offer`, `mara-last-shift.offer.p2`
```line
Kestrel, Mara. Agnes Tull flew her last shift this morning. She's mined the Shale Belt longer than I've been flying, and the dock's throwing her a party tonight.
Her beacon went quiet two hours ago.

She'll have ejected. Agnes always ejects. She says it's the only part of the job that's never let her down.
The pod keeps her breathing.
It doesn't find her.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `look` | I'll find her. | `where` | flag `side.last-shift.accepted` |
| `why` | Why not the Union tug? | `why` | |
| `later` | Not right now, Mara. | null | |

#### `why` · Mara Venn · neutral · voice `mara-last-shift.why`
```line
The tug's out past Hollow-17, hauling a dredger nobody wants back. I asked. They put her on a list.
Agnes has been on Union lists before. She says the view from them is terrible.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `look` | Then I'll find her. | `where` | flag `side.last-shift.accepted` |
| `later` | Not right now. | null | |

#### `where` · Mara Venn · neutral · voice `mara-last-shift.where`, `mara-last-shift.where.p2`
```line
Her last ping came from the Shale Belt, through the Shale Gate on the dock's east side. PIP will have it pinned.

Deep scan the belt where the ping stopped.
A pod's small and it's painted to be seen. Rocks are bigger, and there are more of them.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | On my way. | null | |
| `gifts` | Anything aboard I should know about? | `gifts` | |

#### `gifts` · Mara Venn · pleased · voice `mara-last-shift.gifts`
```line
Gifts. First shift, last shift: the crew gives you something small. Notes. A flask. Somebody's lucky bolt.
She'll have filled the pod with them. Agnes keeps everything.
She still has my first invoice. She says it's the funniest thing I've ever written.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | On my way. | null | |

#### `again` · Mara Venn · wary · voice `mara-last-shift.again`
```line
Agnes's beacon is still quiet. Shale Belt, east through the Shale Gate.
You going?
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `look` | I'll find her. | `where` | flag `side.last-shift.accepted` |
| `later` | Not yet. | null | |

#### `search` · Mara Venn · neutral · voice `mara-last-shift.search`
```line
Anything? Her ping stopped in the Shale Belt. Deep scan around where it stopped.
If you find a lot of rock, keep looking. If you find a lot of gifts, that's her.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | Still looking. | null | |

#### `found` · Mara Venn · pleased · voice `mara-last-shift.found`, `mara-last-shift.found.p2`
```line
PIP's relayed it. One pod, one light, one Agnes, swearing on the open channel.
That's her being well.

[[SALVAGE]] the pod and bring her to Dock Nine.
Mind the gifts. Somebody's put a cake in there.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | Bringing her home. | null | |

#### `home` · Mara Venn · pleased · voice `mara-last-shift.home`, `mara-last-shift.home.p2`, `mara-last-shift.home.p3`
```line
She's in the med bay, eating the cake. The doc says she's fine. Agnes says the doc's fine too, which the doc didn't ask.

She gave me her logs for you. Her last shift found a seam: rich ferrite, deep in the belt, and nobody's filed it.

By the custom, that seam's her last-shift gift. She meant it for the dock's first-shift crews.
She also says it's yours now, and she means that too.
Brrk's already been round. He's offered six thousand for the coordinates.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `union` | Give the logs to the Union, for the first-shift crews. | `returned` | flag `side.last-shift.logs-returned` |
| `brrk` | Sell the coordinates to Brrk. | `sold` | flag `side.last-shift.logs-sold` |
| `think` | Let me think about it. | null | |

The route effects (plan §3.1) pay out: `return` reputation `faction.belt-union` +10; `sell` credits 6,000 and
`faction.belt-union` -5. The mission's rewards follow (3,000 Cr, `side.last-shift.done`).

#### `returned` · Mara Venn · pleased · voice `mara-last-shift.returned`, `mara-last-shift.returned.p2`
```line
I'll walk them to Ivo myself. The first-shift kids get the seam, and a lecture from Agnes on how to cut it, free.

One more thing. She's not retiring after all.
She wants to run your fleet's mining orders. Says the party was lovely and she's bored already.
Your captains will bring in more. She'll make sure. Loudly.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Welcome aboard, Agnes. | null | |

#### `sold` · Mara Venn · neutral · voice `mara-last-shift.sold`, `mara-last-shift.sold.p2`
```line
Six thousand, then. Brrk's written it down three times.
The Union will grumble, and they'll grumble at you. Agnes won't. She said it was yours, and she doesn't say things twice.

One more thing. She's not retiring after all.
She wants to run your fleet's mining orders. Says the party was lovely and she's bored already.
Your captains will bring in more. She'll make sure. Loudly.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Welcome aboard, Agnes. | null | |

### `dialogue.brrk.tiny-fortune` {gate: c1}

Contact `contact.brrk-fortune`, name **"Brrk-of-Seven · fortunes desk"** (`sector.anchor.dock-nine`, beside his usual
contact; appears with `side.tiny-fortune.lead`, leaves with `side.tiny-fortune.done`). File `brrk-tiny-fortune.json` ·
start `offer` · repeat `again`.

| # | flag | node |
|---|---|---|
| 1 | `side.tiny-fortune.accepted` | `waiting` |

#### `offer` · Brrk-of-Seven · pleased · voice `brrk-tiny-fortune.offer`, `brrk-tiny-fortune.offer.p2`, `brrk-tiny-fortune.offer.p3`
```line
Contractor! Brrk-of-Seven, now also of the fortunes desk. The sandwich press is in for repairs, so I have diversified.

I am selling fortunes. Two hundred credits. Very reasonable, for a fortune.

[TRANSLATOR: CLARIFICATION. A KLYKK FORTUNE IS A STATEMENT OF DEBT. THE UNIVERSE OWES THE BEARER. THIS MODULE IS NOT A PARTY TO THE DEBT.]
Yes! Humans buy fortunes that say nice things. Klykk fortunes say who owes you, and where to collect.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `buy` | Buy a fortune. (200 Cr) | `reading` | `pay 200` ("the fortune's fee"); flag `side.tiny-fortune.accepted`; needs credits 200 |
| `how` | How does the universe owe me anything? | `how` | |
| `later` | Not today, Brrk. | null | |

#### `how` · Brrk-of-Seven · neutral · voice `brrk-tiny-fortune.how`, `brrk-tiny-fortune.how.p2`
```line
Everyone is owed something by the universe. Most people never collect, because they do not know where it keeps the money.
I know where it keeps the money. I have the shipping logs.

This is not cheating.
This is reading!
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `buy` | Fine. Buy a fortune. (200 Cr) | `reading` | `pay 200`; flag `side.tiny-fortune.accepted`; needs credits 200 |
| `later` | Not today. | null | |

#### `reading` · Brrk-of-Seven · pleased · voice `brrk-tiny-fortune.reading`, `brrk-tiny-fortune.reading.p2`
```line
Klik! Your fortune.
[TRANSLATOR: THE BEARER IS OWED ONE (1) DEBT BY THE UNIVERSE, PAYABLE IN FERRITE. COLLECTION ROUTE ATTACHED. THIS MODULE TRANSLATED IT FLAWLESSLY.]

The universe is sending the signal through three old survey nodes in the Shale Belt. Follow it, node by node, and the debt is at the end.
Bring a laser. The universe does not deliver.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | Node by node. Got it. | null | |
| `rack` | Do I get anything else? | `rack` | |

#### `rack` · Brrk-of-Seven · pleased · voice `brrk-tiny-fortune.rack`
```line
A [[CARGO RACK MK II]], to your locker, when the fortune is collected.
It is not part of the fortune. It is so you can carry the fortune.
The universe is generous. It is not practical.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | Generous, not practical. Noted. | null | |

#### `again` · Brrk-of-Seven · neutral · voice `brrk-tiny-fortune.again`
```line
Contractor! The fortunes desk is still open. Two hundred credits: one debt from the universe, collection route included.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `buy` | Buy a fortune. (200 Cr) | `reading` | `pay 200`; flag `side.tiny-fortune.accepted`; needs credits 200 |
| `how` | How does the universe owe me anything? | `how` | |
| `later` | Not today. | null | |

#### `waiting` · Brrk-of-Seven · suspicious · voice `brrk-tiny-fortune.waiting`
```line
You have not collected yet? Klik. Three survey nodes in the Shale Belt, then the ferrite.
The universe is patient. I am less patient. I told Ivo about your fortune, and now he wants to know how it ends.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | It ends with ferrite. | null | |

---

## Lines, Cinder

### `dialogue.tikk.better-beam` {gate: c1}

Contact `contact.tikk-beam`, name **"Tikk-of-Two · beam bench"** (`sector.cinder.foundry-exchange`, beside his crucible
office; appears with `side.better-beam.lead`, leaves with `side.better-beam.done`). File `tikk-better-beam.json` ·
start `offer` · repeat `again`.

| # | flag | node |
|---|---|---|
| 1 | `side.better-beam.tested` (new, set by the `hot` stage's own effects) | `verdict` |
| 2 | `side.better-beam.accepted` | `testing` |

#### `offer` · Tikk-of-Two · neutral · voice `tikk-better-beam.offer`, `tikk-better-beam.offer.p2`, `tikk-better-beam.offer.p3`
```line
Tikk-of-Two, beam bench. The crucible office is closed for counting.
I have built two beam heads for the Ember Ring's heat. One cool and slow. One hot and fast.

The Foundry's two gauges disagree about which is better.
The old Quor fork on the assay mast prefers the cool head. It says the ore rings true.
The digital gauge prefers the hot head. It says there is more ore.

Both read correctly. That is the problem.
In the Mutual, two correct instruments are a dispute, and a dispute needs a third party.
You are the third party. Test both heads in the vents and tell me which you would fly.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `test` | I'll test them. | `how` | flag `side.better-beam.accepted` |
| `why` | Why not decide yourself? | `why` | |
| `later` | Not now, Tikk. | null | |

#### `why` · Tikk-of-Two · exasperated · voice `tikk-better-beam.why`
```line
I built both. A Klykk who judges his own work has signed a contract with himself, and those never close.
My nephew offered to judge. He chose the one shaped like a sandwich.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `test` | I'll test them. | `how` | flag `side.better-beam.accepted` |
| `later` | Not now. | null | |

#### `how` · Tikk-of-Two · neutral · voice `tikk-better-beam.how`, `tikk-better-beam.how.p2`
```line
Both heads ride on your laser's housing. They do not touch your aim. They only count.
Cool head first: by the north vent, outside the heat. Twenty [[COPPER ORE]].
Hot head second: inside the great vent's heat. Twenty more.

Cut in short runs. The copper will wait.
The vent will not.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | North vent, then the great vent. | null | |
| `bring` | Anything I should bring? | `bring` | |

#### `bring` · Tikk-of-Two · neutral · voice `tikk-better-beam.bring`
```line
[[COOLANT]].
The hot head is well named. I named it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | Coolant. Understood. | null | |

#### `again` · Tikk-of-Two · neutral · voice `tikk-better-beam.again`
```line
Two heads, two gauges, one dispute. I am still short one third party.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `test` | I'll test them. | `how` | flag `side.better-beam.accepted` |
| `later` | Not now. | null | |

#### `testing` · Tikk-of-Two · neutral · voice `tikk-better-beam.testing`
```line
The heads are still counting. The north vent, outside the heat, then inside the great vent's heat. Twenty [[COPPER ORE]] each.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | Still cutting. | null | |

#### `verdict` · Tikk-of-Two · neutral · voice `tikk-better-beam.verdict`, `tikk-better-beam.verdict.p2`
```line
Both heads have reported.
Cool: clean cuts, slow. The fork rang true.
Hot: more ore, faster. The gauge counted higher.

Your verdict, third party. Which would you fly?
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `cool` | The cool head. Slow and clean. | `cool` | flag `side.better-beam.verdict`; flag `side.better-beam.cool` |
| `hot` | The hot head. More ore, faster. | `hot` | flag `side.better-beam.verdict`; flag `side.better-beam.hot` |

#### `cool` · Tikk-of-Two · pleased · voice `tikk-better-beam.cool`, `tikk-better-beam.cool.p2`
```line
Cool. The fork wins. The digital gauge has filed a complaint. I have counted it.

Your [[FOUNDRY BEAM]]: the cool head, with the hot head's focus. It runs cooler than a Mk II.
Fee: two thousand five hundred.
The other verdict would have got you the same beam. The dispute, though, is closed. That is what I paid for.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `klik` | Klik-klik, Tikk. | null | |

#### `hot` · Tikk-of-Two · pleased · voice `tikk-better-beam.hot`, `tikk-better-beam.hot.p2`
```line
Hot. The gauge wins. The fork has gone quiet, which for a fork is sulking.

Your [[FOUNDRY BEAM]]: the hot head, in the cool head's housing. It runs cooler than a Mk II.
Fee: two thousand five hundred.
If the fork had won, I would have built the same beam. Do not tell the fork.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `klik` | Klik-klik, Tikk. | null | |

### `dialogue.tikk.debt-of-steel` {gate: c1}

Contact `contact.tikk-steel`, name **"Tikk-of-Two · Mutual debts"** (`sector.cinder.foundry-exchange`; appears with
`side.debt-of-steel.lead`, leaves with `side.debt-of-steel.done`). File `tikk-debt-of-steel.json` · start `offer` ·
repeat `again`.

| # | flag | node |
|---|---|---|
| 1 | `side.debt-of-steel.settled` | `wait-count` |
| 2 | `side.debt-of-steel.sourced` (new, set by the `source` stage's own effects) | `deliver` |
| 3 | `side.debt-of-steel.accepted` | `sourcing` |

Entry 1 only matters if the player reports the debt closed before the exchange has counted the sale (the `deliver`
stage needs both objectives); once both are done the mission completes and the contact leaves.

#### `offer` · Tikk-of-Two · neutral · voice `tikk-debt-of-steel.offer`, `tikk-debt-of-steel.offer.p2`, `tikk-debt-of-steel.offer.p3`
```line
Tikk-of-Two, Mutual debts. Today I am the debts desk. Tomorrow I am the crucible office again. The crucible does not mind.

The Foundry owes the Belt Union twenty-four spools of [[COPPER WIRE]]. They lent us windings when our pour line burned out its motors.

A Klykk debt is paid in kind. Wire for wire.
The Foundry could draw the wire itself. Then the Foundry and the Union would be square, and have nothing to say to each other ever again.
I would rather you paid it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `take` | I'll pay it. | `how` | flag `side.debt-of-steel.accepted` |
| `owe` | What happens if I do? | `owe` | |
| `later` | Not now, Tikk. | null | |

#### `owe` · Tikk-of-Two · neutral · voice `tikk-debt-of-steel.owe`, `tikk-debt-of-steel.owe.p2`
```line
Then the Union is square, and the Foundry owes you. Everyone still has someone to write to.
This is how Klykk stay friends.

The Foundry's column of people it owes is empty. It is a very clean column.
I would like to spoil it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `take` | Spoil it. I'll pay. | `how` | flag `side.debt-of-steel.accepted` |
| `later` | Not now. | null | |

#### `how` · Tikk-of-Two · neutral · voice `tikk-debt-of-steel.how`, `tikk-debt-of-steel.how.p2`
```line
Twenty-four spools. Two ways.
Make them: a [[REFINERY]] at your rock draws [[COPPER WIRE]] from [[COPPER ORE]], spool for ore.
Or buy them at Dock Nine, if you would rather pay a Union price to pay the Union.

Then sell them here, at the exchange. The clerks will mark them for the Union.
Then tell me.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | Twenty-four spools. On it. | null | |

#### `again` · Tikk-of-Two · neutral · voice `tikk-debt-of-steel.again`
```line
The Union's wire is still owed. Twenty-four spools of [[COPPER WIRE]]. The column is still clean.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `take` | I'll pay it. | `how` | flag `side.debt-of-steel.accepted` |
| `later` | Not now. | null | |

#### `sourcing` · Tikk-of-Two · neutral · voice `tikk-debt-of-steel.sourcing`
```line
Twenty-four spools of [[COPPER WIRE]]. Make them at your rock's [[REFINERY]], or buy them at Dock Nine.
Then sell them here, and tell me.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | Working on it. | null | |

#### `deliver` · Tikk-of-Two · pleased · voice `tikk-debt-of-steel.deliver`
```line
Twenty-four spools. I counted them from here.
Sell them at the exchange; the clerks have them marked for the Union. Then the debt is closed.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `sold` | Sold. Close the debt. | `closed` | flag `side.debt-of-steel.settled` |
| `later` | Selling them now. | null | |

#### `closed` · Tikk-of-Two · pleased · voice `tikk-debt-of-steel.closed`, `tikk-debt-of-steel.closed.p2`
```line
Closed. The Union is square. The Foundry owes you. I have opened the column, and your name is the first line in it.

Fee: three thousand credits.
Ivo Serrat will call about the Union's side. The Union pays in kind as well. It pays in buildings.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `klik` | Klik-klik. | null | |

#### `wait-count` · Tikk-of-Two · exasperated · voice `tikk-debt-of-steel.wait-count`
```line
The ledger says closed. The exchange says it has counted no wire.
One of them is wrong, and the exchange does not make mistakes. Neither do I.
Sell the spools here.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | Selling them now. | null | |

### `dialogue.ivo.debt-of-steel-thanks` {gate: c1}

Transmission, sent when 2.5 completes (a `transmission` effect beside its rewards; C1 picks the slot). File
`ivo-debt-of-steel-thanks.json` · start `call` · repeat `null` · no entries.

#### `call` · Ivo Serrat · pleased · voice `ivo-debt-of-steel-thanks.call`, `ivo-debt-of-steel-thanks.call.p2`
```line
Ivo Serrat, Belt Union claims office. The Foundry's wire just reached our books, paid by you. I've never filed that sentence before.

The Union's grateful in the usual way: a second [[REFINERY]] at your rock, free. It's on your rock's build list.
No fee, no plates, no form.
I did the form.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Thanks, Ivo. | null | |

---

## Lines, the Drift and Kepler

### `dialogue.sorrel.name-on-hull` {gate: c1}

Contact `contact.sorrel-registry`, name **"Sorrel Vane · registry"** (`sector.drift.freeport`, beside her harbourmaster
contact; appears with `side.name-on-hull.lead`, leaves with `side.name-on-hull.done`). File `sorrel-name-on-hull.json` ·
start `offer` · repeat `again`.

| # | flag | node |
|---|---|---|
| 1 | `side.name-on-hull.read` (new, set by the `read` choice) | `names` |
| 2 | `side.name-on-hull.accepted` | `reading` |

#### `offer` · Sorrel Vane · excited · voice `sorrel-name-on-hull.offer`, `sorrel-name-on-hull.offer.p2`, `sorrel-name-on-hull.offer.p3`
```line
Captain. Registry office. Forgive the crest; I have a puzzle, and the crest likes puzzles more than I do.

On Impound Row there is a freighter with a name painted over three times. Three names. One hull.

Impounded ships are sold for their fees. I cannot sell a ship when I do not know whose it is; the ledger needs a name to close the fees under.
Read her names for me. Then we find out which one is hers.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `take` | I'll read them. | `where` | flag `side.name-on-hull.accepted` |
| `why` | Why not scrape the paint yourself? | `why` | |
| `later` | Another time. | null | |

#### `why` · Sorrel Vane · disapproving · voice `sorrel-name-on-hull.why`
```line
Scraping is a form. Form S, in triplicate, signed by the owner. The owner is the question.
The Compact also frowns on harbourmasters in vacuum suits. I asked once. There is a form for that too.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `take` | I'll read them. | `where` | flag `side.name-on-hull.accepted` |
| `later` | Another time. | null | |

#### `where` · Sorrel Vane · neutral · voice `sorrel-name-on-hull.where`
```line
Impound Row is north-west of the harbour, chained nose to tail. She is the one with the most paint.
A deep scan reads under it. Bring me whatever it reads.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | On my way. | null | |

#### `again` · Sorrel Vane · neutral · voice `sorrel-name-on-hull.again`
```line
The freighter on Impound Row still has three names and no owner. The crest has not given up. Will you read them?
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `take` | I'll read them. | `where` | flag `side.name-on-hull.accepted` |
| `later` | Another time. | null | |

#### `reading` · Sorrel Vane · neutral · voice `sorrel-name-on-hull.reading`
```line
Her names, captain? A deep scan on Impound Row, north-west of the harbour.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `read` | I have them. Here. | `names` | flag `side.name-on-hull.read`; needs flag `scanned.landmark.impound-row` "Deep scan the freighter on Impound Row first (north-west of the harbour)" |
| `later` | Not yet. | null | |

#### `names` · Sorrel Vane · excited · voice `sorrel-name-on-hull.names`, `sorrel-name-on-hull.names.p2`
```line
Three names, newest first.
Not Stolen. Painted by someone nervous.
Fresh Start. Painted by someone who meant it, once.
Other Sock. The yard's own lettering, under everything.

A yard does not name one ship Other Sock. It names two.
Find her sister, and the claim proves itself.
Or pay the fees she owes, nine thousand, and the ledger writes a fourth name. Yours.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `claim` | I found her sister: the Odd Socks. | `matched` | needs flag `scanned.landmark.odd-socks` "Deep scan her sister ship first: the Odd Socks, in the Broken Armada" |
| `sister` | Where would her sister be? | `sister` | |
| `buy` | I'll pay her fees and take her. (9,000 Cr) | `bought` | `pay 9000`; flag `side.name-on-hull.bought`; needs credits 9000; needs berth |
| `later` | Let me think. | null | |

#### `sister` · Sorrel Vane · neutral · voice `sorrel-name-on-hull.sister`
```line
The Armada's salvage charter lists a Union freighter called the Odd Socks. Same yard, by the lettering. The Compact never logged a sister.
She is in the north of the Armada. If a deep scan reads the same yard number on her, that is proof.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | I'll scan her. | null | |
| `buy` | I'll pay her fees instead. (9,000 Cr) | `bought` | `pay 9000`; flag `side.name-on-hull.bought`; needs credits 9000; needs berth |

#### `matched` · Sorrel Vane · excited · voice `sorrel-name-on-hull.matched`, `sorrel-name-on-hull.matched.p2`
```line
Same yard number. Same lettering. Odd Socks and Other Sock: one order, two hulls.
One went into the Armada. One went onto my row.

The yard's register names the owners: a hauling family out of Dock Nine. I have sent them a notice.
The crest has not gone down since.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `file` | File it. | `filed` | flag `side.name-on-hull.claimant` |

#### `filed` · Sorrel Vane · excited · voice `sorrel-name-on-hull.filed`, `sorrel-name-on-hull.filed.p2`
```line
Filed. Stamped. The good stamp, captain.

The Compact pays four thousand credits for a hull returned to its owners, and the harbour office will hold your tows at half fee from now on.
The family has asked that their colours be registered to you as well, so the Sock's paint flies somewhere.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thank you, harbourmaster. | null | |

Route effects (`reunite`): reputation `faction.freeport-compact` +10; flag `side.name-on-hull.by-reunite`. Rewards as
the plan (4,000 Cr; `side.name-on-hull.done`, which unlocks `livery.registry` and `specialist.registry-tow-desk`).

#### `bought` · Sorrel Vane · neutral · voice `sorrel-name-on-hull.bought`, `sorrel-name-on-hull.bought.p2`
```line
Nine thousand, received. The fees are closed, and the ledger has a fourth name: yours.
She is in the Freeport [[HANGAR]], in poor condition. A shipyard can restore her.

The registry pays four thousand for a cleared berth on the row, and the harbour office will hold your tows at half fee.
Her first owners' colours come with her.
If you repaint her, please use a smaller brush.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Smaller brush. Understood. | null | |

Route effects (`buy`): `giveHull` the impounded hull at `station.drift.freeport`, conditionPermille 350; flag
`side.name-on-hull.by-buy`.

### `dialogue.vess.quiet-crossing` {gate: c1}

Contact `contact.vess-crossing`, name **"Vess Nine · consignments"** (`sector.drift.freeport`, beside her salvage
broker contact; appears with `side.quiet-crossing.lead`, leaves with `side.quiet-crossing.done`). File
`vess-quiet-crossing.json` · start `offer` · repeat `again`.

| # | flag | node |
|---|---|---|
| 1 | `side.quiet-crossing.accepted` | `underway` |

#### `offer` · Vess Nine · neutral · voice `vess-quiet-crossing.offer`, `vess-quiet-crossing.offer.p2`, `vess-quiet-crossing.offer.p3`
```line
Vess Nine. I have four crates for Crown Watch, and nobody to carry them who is not afraid of paperwork.
Quor bells, from a client. A Union survey crew at the Crown has paid for them; they find seams by ear.

Helix has put Quor bells on its restricted list, under resonance equipment.
They are bells. They ring.
Helix has decided ringing is a weapon.

Two ways through Narrow Crossing.
Quiet: past the Helix patrols, unseen, to the Ore Crown Gate.
Or legal: Inspector Varga at Crossing Customs will clear them for a duty of three thousand. She will also mean it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `take` | I'll carry them. | `loaded` | flag `side.quiet-crossing.accepted`; `giveCargo resource.bell-crate 4`; needs space 4 |
| `client` | Who's the client? | `client` | |
| `later` | Not now, Vess. | null | |

#### `client` · Vess Nine · fond · voice `vess-quiet-crossing.client`
```line
I do not name clients. It is the only thing I do not weigh.
I will tell you this much: the client pays in seed capsules, and pays early.
I would carry the crates myself, if I were smaller.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `take` | I'll carry them. | `loaded` | flag `side.quiet-crossing.accepted`; `giveCargo resource.bell-crate 4`; needs space 4 |
| `later` | Not now. | null | |

#### `loaded` · Vess Nine · pleased · voice `vess-quiet-crossing.loaded`, `vess-quiet-crossing.loaded.p2`
```line
Four crates in your [[HOLD]], sealed. Do not ring them. A Quor bell answers, and then you are having a conversation with a crate.

Crown Watch is in Ore Crown, through Narrow Crossing and out by the Ore Crown Gate.
Choose your way at the Crossing.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Sealed and quiet. | null | |
| `quiet` | Tell me about the quiet way. | `quiet` | |

#### `quiet` · Vess Nine · neutral · voice `vess-quiet-crossing.quiet`
```line
Helix corvettes patrol the corridor and read anything that comes close. Stay out of their reach and keep moving, all the way to the Ore Crown Gate.
If one locks on, you are turned back, and you try again. Nobody is fined for trying. Only for arriving.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Out of reach, keep moving. | null | |

#### `again` · Vess Nine · neutral · voice `vess-quiet-crossing.again`
```line
Four crates of Quor bells, still waiting for someone who is not afraid of paperwork. Will you carry them?
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `take` | I'll carry them. | `loaded` | flag `side.quiet-crossing.accepted`; `giveCargo resource.bell-crate 4`; needs space 4 |
| `later` | Not now. | null | |

#### `underway` · Vess Nine · neutral · voice `vess-quiet-crossing.underway`
```line
The bells are in your hold. Crown Watch, through Narrow Crossing: quietly past the patrols, or legally through Inspector Varga.
Mind the price, either way.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Either way. | null | |

### `dialogue.varga.quiet-crossing` {gate: c1}

Contact `contact.varga-crossing`, name **"Inspector Ilse Varga · declarations"** (`sector.kepler.narrow-crossing`,
beside her customs contact; appears with `side.quiet-crossing.lead`, leaves with `side.quiet-crossing.done`). File
`varga-quiet-crossing.json` · start `idle` · repeat `idle`.

| # | flag | node |
|---|---|---|
| 1 | `side.quiet-crossing.cleared` | `cleared` |
| 2 | `side.quiet-crossing.accepted` | `declare` |

#### `idle` · Inspector Ilse Varga · neutral · voice `varga-quiet-crossing.idle`
```line
Crossing Customs, declarations desk. Transponder: read. Cargo: nothing restricted.
That is the best box on the form, captain. Keep it ticked.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Nothing to declare. | null | |

#### `declare` · Inspector Ilse Varga · stern · voice `varga-quiet-crossing.declare`, `varga-quiet-crossing.declare.p2`
```line
Crossing Customs, Inspector Varga.
Transponder: read.
Cargo: four crates, sealed, Freeport consignment.
Contents: Quor bells. Restricted, under resonance equipment.

Resonance equipment is on the list because nobody at Helix could say what it does. The list is where things go when nobody can say.
I can clear them. The duty is three thousand. Then they travel on my seal, and my corvettes wave.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `pay` | Clear them. (3,000 Cr) | `cleared-now` | `pay 3000`; flag `side.quiet-crossing.cleared`; needs credits 3000; needs cargo `resource.bell-crate` 4 |
| `list` | Do you agree with the list? | `list` | |
| `no` | I'll take my chances. | `chances` | |

#### `list` · Inspector Ilse Varga · wry · voice `varga-quiet-crossing.list`
```line
I agree that it is the list.
A customs officer who argues with the list becomes a customs officer with a coffee machine and no list.
I already have the coffee machine.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `pay` | Clear them. (3,000 Cr) | `cleared-now` | `pay 3000`; flag `side.quiet-crossing.cleared`; needs credits 3000; needs cargo `resource.bell-crate` 4 |
| `no` | I'll take my chances. | `chances` | |

#### `chances` · Inspector Ilse Varga · wry · voice `varga-quiet-crossing.chances`
```line
Customs answers questions. Nobody has asked me what is in your hold.
My corvettes ask everyone. They are very literal.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Understood, Inspector. | null | |

#### `cleared-now` · Inspector Ilse Varga · neutral · voice `varga-quiet-crossing.cleared-now`
```line
Duty: paid. Seal: mine. Four crates of resonance equipment, cleared to Crown Watch.
The corvettes will read the seal and wave. Try to look like someone who gets waved at.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Thank you, Inspector. | null | |

#### `cleared` · Inspector Ilse Varga · wry · voice `varga-quiet-crossing.cleared`
```line
Transponder: read. Crates: sealed, cleared, still in your hold.
Crown Watch is through the Ore Crown Gate, north-east. The seal does not deliver them.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | On my way. | null | |

---

## Mission texts (`content/missions.json`, C1)

<!-- check: missions -->

No markup, no line breaks. Codes and ids are the plan's (§5.1).

### 1.4 `mission.ch1.last-shift` {gate: c1}

| slot | text | short |
|---|---|---|
| title | Last Shift | |
| summary | Agnes Tull, a Dock Nine miner, flew her last shift before retiring, and her beacon went quiet in the Shale Belt. Mara Venn wants her found. Find the pod, bring her home, and decide what becomes of the seam in her logs. | |
| stage offer | Hear Mara out | |
| objective offer/accept | Talk to Mara Venn at Dock Nine about Agnes Tull | Talk to Mara |
| stage search | Find her beacon | |
| objective search/scan | Deep scan the Shale Belt where Agnes's beacon stopped (east, through the Shale Gate) | Find her pod |
| stage rescue | Bring her home | |
| objective rescue/pod | Salvage Agnes Tull's lifepod and dock with it at Dock Nine | Bring Agnes home |
| stage logs | Her last shift's logs | |
| route logs/return | Give her logs to the Belt Union, for the first-shift crews | Return |
| route logs/sell | Sell the seam's coordinates to Brrk-of-Seven for 6,000 Cr | Sell |
| objective logs/return | Tell Mara Venn the logs go to the Union | Return the logs |
| objective logs/sell | Tell Mara Venn to sell the coordinates to Brrk | Sell to Brrk |
| reward | 3,000 Cr, and Agnes Tull runs your fleet's mining orders (15% more) | |

### 1.5 `mission.ch1.tiny-fortune` {gate: c1}

| slot | text | short |
|---|---|---|
| title | Tiny Fortune | |
| summary | Brrk-of-Seven has opened a fortunes desk. A Klykk fortune is a debt the universe owes you, payable in ferrite. Buy one, follow its signal through three survey nodes in the Shale Belt, and collect. | |
| stage offer | Hear Brrk's offer | |
| objective offer/accept | Buy a fortune from Brrk-of-Seven at Dock Nine (200 Cr) | Buy a fortune |
| stage trace | Trace the signal | |
| objective trace/node-1 | Follow the fortune's signal to the first survey node in the Shale Belt | Survey node 1 |
| objective trace/node-2 | Follow the signal to the second survey node | Survey node 2 |
| objective trace/node-3 | Follow the signal to the third survey node | Survey node 3 |
| stage collect | Collect the fortune | |
| objective collect/cluster | Reach the ferrite-rich cluster at the end of the signal | Reach the cluster |
| objective collect/mine | Mine 60 ferrite ore: the universe pays in ferrite | Mine 60 ferrite ore |
| reward | A Cargo rack Mk II, so you can carry the fortune | |

### 2.4 `mission.ch2.better-beam` {gate: c1}

| slot | text | short |
|---|---|---|
| title | A Better Beam | |
| summary | Tikk-of-Two built two beam heads for the Ember Ring's heat, and the Foundry Exchange's two gauges disagree about which is better. Field-test both by the vents, then give Tikk your verdict. | |
| stage offer | Hear Tikk out | |
| objective offer/accept | Talk to Tikk-of-Two at the Foundry Exchange about his beam heads | Talk to Tikk |
| stage cool | Test the cool head | |
| objective cool/vent | Reach the north vent in the Ember Ring (stay outside its heat) | Reach the north vent |
| objective cool/mine | Mine 20 copper ore with the cool head | Mine 20 copper ore |
| stage hot | Test the hot head (effects: flag `side.better-beam.tested`) | |
| objective hot/vent | Fly into the great vent's heat in the Ember Ring | Into the great vent |
| objective hot/mine | Mine 20 copper ore with the hot head, in short runs | Mine 20 copper ore |
| stage verdict | Give Tikk your verdict | |
| objective verdict/tell | Tell Tikk-of-Two which head you would fly (Foundry Exchange) | Give your verdict |
| reward | 2,500 Cr and a Foundry beam (runs cooler than a Mk II) | |

The stage text is "Test the hot head"; the bracket is a note for C1, not text.

### 2.5 `mission.ch2.debt-of-steel` {gate: c1}

| slot | text | short |
|---|---|---|
| title | Debt of Steel | |
| summary | The Foundry Exchange owes the Belt Union copper wire for its pour line, and a Klykk debt is paid in kind. Tikk-of-Two would rather you paid it, so the Foundry owes you. Make or buy 24 spools and sell them at the exchange. | |
| stage offer | Hear Tikk out | |
| objective offer/accept | Talk to Tikk-of-Two at the Foundry Exchange about the Union's debt | Talk to Tikk |
| stage source | Source the wire (effects: flag `side.debt-of-steel.sourced`) | |
| route source/make | Make the wire at your rock's refinery | Make |
| route source/buy | Buy the wire at Dock Nine | Buy |
| objective source/make | Refine 24 copper wire at your rock (one copper ore a spool) | Refine 24 copper wire |
| objective source/buy | Buy 24 copper wire at Dock Nine | Buy 24 copper wire |
| stage deliver | Pay the Union's debt | |
| objective deliver/sell | Sell 24 copper wire at the Foundry Exchange, marked for the Union | Sell 24 copper wire |
| objective deliver/settle | Tell Tikk-of-Two the debt is paid (Foundry Exchange) | Close the debt |
| reward | 3,000 Cr, the Union's thanks (standing) and a free second refinery at your rock | |

The stage text is "Source the wire"; the bracket is a note for C1.

### 3.4 `mission.ch3.name-on-hull` {gate: c1}

| slot | text | short |
|---|---|---|
| title | A Name on the Hull | |
| summary | On the Freeport's Impound Row, one freighter carries a name painted over three times. Sorrel Vane cannot release or sell it until someone proves whose it is. Read the names, then find its owners or pay its fees. | |
| stage offer | Hear Sorrel out | |
| objective offer/accept | Talk to Sorrel Vane at the Freeport registry | Talk to Sorrel |
| stage read | Read the names | |
| objective read/scan | Deep scan the freighter on Impound Row, north-west of the Freeport | Scan Impound Row |
| stage claim | Settle whose ship she is | |
| route claim/reunite | Find her sister ship and prove the claim | Reunite |
| route claim/buy | Pay the fees she owes and take her (9,000 Cr) | Buy |
| objective claim/sister | Deep scan the Odd Socks, her sister ship, in the north of the Broken Armada | Scan the Odd Socks |
| objective claim/file | Bring the proof to Sorrel Vane at the Freeport registry | File the claim |
| objective claim/fees | Pay the 9,000 Cr in fees at Sorrel Vane's registry desk | Pay the fees |
| reward | 4,000 Cr, half-price tows and the Odd Pair livery | |
| requirement (choice `buy`) | none of its own: credits and berth are worded by the loader | |

### 3.5 `mission.ch3.quiet-crossing` {gate: c1}

| slot | text | short |
|---|---|---|
| title | A Quiet Crossing | |
| summary | Vess Nine has four crates of Quor bells for a Union survey crew at Crown Watch, and Helix restricts them as resonance equipment. Carry them through Narrow Crossing: quietly past the patrols, or legally on Inspector Varga's seal. | |
| stage offer | Hear Vess out | |
| objective offer/accept | Take Vess Nine's four crates aboard at the Freeport (4 units of hold) | Take the crates |
| stage cross | Get the bells through Narrow Crossing | |
| route cross/quiet | Slip past the Helix patrols to the Ore Crown Gate | Smuggle |
| route cross/legal | Clear the crates with Inspector Varga (3,000 Cr duty) | Legal |
| objective cross/run | Run Narrow Crossing to the Ore Crown Gate without a corvette locking on | Run the crossing |
| objective cross/clear | Pay the duty at Inspector Varga's declarations desk, Crossing Customs | Clear with Varga |
| stage deliver | Deliver the bells | |
| objective deliver/sell | Sell the 4 bell crates at Crown Watch, in Ore Crown | Deliver to Crown Watch |
| reward | 6,000 Cr and a Quiet drive (a little faster and cooler) | |

---

## Records (`content/sectors.json`, `resources.json`, `modules.json`, `specialists.json`, `cosmetics.json`, `scenarios.json`; C1)

<!-- check: records -->

| record | field | text |
|---|---|---|
| `landmark.shale.last-shift-pod` | name | Agnes Tull's lifepod |
| `landmark.shale.last-shift-pod` | description | A Union miner's lifepod, lantern lit, packed to the hatch with small gifts. The beacon is flat. The occupant is not: she is on the open channel, describing the rock. |
| `resource.miner-pod` | name | Agnes Tull's lifepod |
| `resource.bell-crate` | name | Quor bell crate |
| `module.utility.cargo-rack-mk2` | name | Cargo rack Mk II |
| `module.utility.cargo-rack-mk2` | description | A wider, braced cage for a small slot, with room for more than the bolt-on rack. Mutual stock: every strut is numbered, three times. |
| `module.mining.foundry-beam` | name | Foundry beam |
| `module.mining.foundry-beam` | description | Tikk-of-Two's beam head for hot rock: less heat than the Mk II. Built to settle a dispute between two gauges, which it did. |
| `module.utility.quiet-drive` | name | Quiet drive |
| `module.utility.quiet-drive` | description | A retuned stock drive: a little quicker, a little cooler, and slower to catch the notice of anything that hunts by heat. |
| `specialist.last-shift-foreman` | name | Agnes Tull, mining foreman |
| `specialist.last-shift-foreman` | description | Retired for most of an afternoon. Your fleet's mining orders bring 15% more, and every captain hears how. |
| `specialist.registry-tow-desk` | name | Freeport registry tow desk |
| `specialist.registry-tow-desk` | description | Sorrel Vane keeps your name in the column for captains who return ships. Compact tow fees are half price. |
| `livery.registry` | name | Odd Pair |
| `run.kepler.quiet-crossing` | name | the quiet crossing |
| `run.kepler.quiet-crossing` | requires.label | Vess's crates aboard |
| `run.kepler.quiet-crossing` | requires.lockedText | Take Vess Nine's four crates aboard first, at the Freeport |
| `run.kepler.quiet-crossing` | waypoint names (suggested, C1 sets the count) | Drift Lane mouth / Short Weight's shadow / Pylon gap / Ore Crown Gate |
| `run.kepler.quiet-crossing` | description (author note) | A Quiet Crossing's smuggle route (3.5): carry Vess Nine's bell crates from the Drift Lane gate to the Ore Crown Gate while Helix patrol corvettes try to lock on. A full lock turns you back to try again. |

Specialist names and descriptions: W1's scope also lists "specialist names and descriptions" for the endgame's
specialists. These two belong to these quests' reward texts, so they are written here to match; if W1 wrote them too,
the lead keeps one pair (plan §9 gives the side-quest specialists to "their quest ticket only if B2 has not").

---

## Ambience (`content/ambience.json`, C1)

<!-- check: ambience -->

Plan §5.3 lists two lines for these quests. Both are notices (text only), spoiler tier `public`, `minChapter` set so the
spoiler test reads them at the quest's chapter. No role is a name; no dash; no reference mark.

| id | kind | where | title | lines | gate | check |
|---|---|---|---|---|---|---|
| `ambience.dock-nine.notice.last-shift` | notice | `station.anchor.dock-nine` | Last shift | her crew: Agnes Tull is back from her last shift, and has decided it was not her last. The party is on anyway: Bay Two, after the late shift. Bring something small. | `side.last-shift.done` · minChapter 1 | c1 |
| `ambience.freeport.notice.other-sock` | notice | `station.drift.freeport` | Thank you | the Sock's owners: The Other Sock is home, thanks to the captain who read her name. Her hold still held four hundred right boots. If anyone has the left ones, we would like to talk. | `side.name-on-hull.by-reunite` · minChapter 3 | c1 |

Weights and cooldowns: weight 2, `cooldownSeconds` 0 (a notice that stays posted), as the Freeport's `kepler-filed`
notice.

---

## Alternatives (skill pass 8: major concepts)

| Concept | Alternatives considered | Chosen, and why |
|---|---|---|
| Who Agnes is and why the seam matters (1.4) | (a) she is dead and the logs are a memorial; (b) she is fine and the logs are just money; (c) she is fine, and the seam was her last-shift gift to the first-shift crews by the custom | (c): the plan's routes (Union or Brrk) become a real choice between a custom and a price, and Agnes herself says both are fine, so nobody is scolded (house voice: no moral). (a) would make a 15-minute side quest a funeral (T30) and the specialist reward grotesque. |
| What a Klykk fortune is (1.5) | (a) a real omen; (b) a scam; (c) logistics dressed as fortune-telling: Brrk reads the shipping logs | (c): it keeps the Reach rational (magic is measured, DECISIONS 2026-12-07), keeps Brrk sincere and never in on the joke, and gives the translator a disclaimer to be pompous about. No prophecy word anywhere (the spoiler test holds it OPEN). |
| The two gauges (2.4) | (a) two invented instruments; (b) the assay mast's Quor fork and its digital gauge, both already in the game | (b): the player can fly out and see them; "both read correctly" is the mast's own description ("the clerks log both"). |
| Why a third party pays (2.5) | (a) the Foundry cannot make wire; (b) Klykk custom: being square ends a relationship | (b): it is the Klykk card's worldview ("being paid in full is restful and a little lonely") applied to an institution, and it is funnier because the Foundry obviously could make wire. |
| The three names (3.4) | (a) three owners' names with a family story; (b) a pun that proves the claim | (b): "Other Sock" is a pair with the Odd Socks already in the Armada (its manifest of left boots), so the puzzle solves itself on screen and the notice pays it off with the right boots. |
| Where the bells go (3.5) | (a) Crossing Customs, as the plan says; (b) Crown Watch, beyond the Ore Crown Gate | (b): smuggling crates past Helix corvettes to sell them at the Helix customs post makes no sense; Crown Watch is "the far side of Narrow Crossing" and a Union buyer fits the restriction. Departure 2. |

## Diagnosis (skill pass 3)

### Jokes in the batch (owner: the comedy must survive)

| # | Where | Joke | Mode (speaker's card) |
|---|---|---|---|
| 1 | Mara `offer` | "Agnes always ejects. ... the only part of the job that's never let her down." | Mara's dry understatement, through someone else |
| 2 | Mara `why` | on Union lists: "the view from them is terrible" | Mara |
| 3 | Mara `where` | "Rocks are bigger, and there are more of them." | Mara |
| 4 | Mara `gifts` | Agnes keeps Mara's first invoice: "the funniest thing I've ever written" | Mara at her own expense |
| 5 | Mara `search` | "If you find a lot of gifts, that's her." | Mara |
| 6 | Mara `found` | "swearing on the open channel. That's her being well." / the cake | Mara |
| 7 | Mara `home` | "Agnes says the doc's fine too, which the doc didn't ask." | Mara |
| 8 | Mara `returned`/`sold` | "Says the party was lovely and she's bored already." / "Loudly." | Mara |
| 9 | Mara `sold` | "Brrk's written it down three times." | callback (once per arm) |
| 10 | Brrk `offer` | the press is in for repairs, "so I have diversified" | Brrk, earnest merchant |
| 11 | translator `offer` | "THIS MODULE IS NOT A PARTY TO THE DEBT." | the translator, officious |
| 12 | Brrk `offer` | humans buy nice fortunes; Klykk fortunes say who owes you | Klykk debt logic |
| 13 | Brrk `how` | "I know where it keeps the money. I have the shipping logs. ... This is reading!" | Brrk, never in on the joke |
| 14 | translator `reading` | "ONE (1) DEBT ... THIS MODULE TRANSLATED IT FLAWLESSLY." | the translator wants credit |
| 15 | Brrk `reading` | "The universe does not deliver." | Brrk |
| 16 | Brrk `rack` | the rack "is so you can carry the fortune. The universe is generous. It is not practical." | Brrk |
| 17 | Brrk `waiting` | told Ivo, "and now he wants to know how it ends" | Brrk and Ivo, gossip partners |
| 18 | Tikk `offer` | "The crucible office is closed for counting." | Tikk deadpan |
| 19 | Tikk `offer` | "Both read correctly. That is the problem." | Klykk dispute law |
| 20 | Tikk `why` | a contract with himself "never close[s]"; Brrk picked the head "shaped like a sandwich" | Tikk on his nephew |
| 21 | Tikk `how` | "The copper will wait. The vent will not." | Tikk |
| 22 | Tikk `bring` | "The hot head is well named. I named it." | Tikk |
| 23 | Tikk `cool` | the gauge "has filed a complaint. I have counted it." / same beam either way | Tikk |
| 24 | Tikk `hot` | "which for a fork is sulking" / "Do not tell the fork." | Tikk |
| 25 | Tikk `offer` (steel) | the Foundry and the Union would be square "and have nothing to say to each other ever again" | Klykk worldview (being square is lonely) |
| 26 | Tikk `owe` | "It is a very clean column. I would like to spoil it." | Tikk |
| 27 | Tikk `how` (steel) | "pay a Union price to pay the Union" | Tikk counting |
| 28 | Tikk `wait-count` | "the exchange does not make mistakes. Neither do I." | Tikk |
| 29 | Ivo `call` | "I've never filed that sentence before." / "No form. I did the form." | Ivo's bureaucracy jokes |
| 30 | Sorrel `offer` | "the crest likes puzzles more than I do" | Sorrel's crest |
| 31 | Sorrel `why` | Form S; harbourmasters in vacuum suits, "There is a form for that too." | institutional absurdity |
| 32 | Sorrel `names` | Not Stolen ("someone nervous"), Fresh Start ("meant it, once"), Other Sock; "A yard does not name one ship Other Sock. It names two." | Sorrel; the pun |
| 33 | Sorrel `matched` | "The crest has not gone down since." | the crest gives her away |
| 34 | Sorrel `bought` | "please use a smaller brush" | Sorrel |
| 35 | notice `other-sock` | four hundred right boots; "If anyone has the left ones, we would like to talk." | payoff of the Odd Socks' manifest |
| 36 | Vess `offer` | "They are bells. They ring. Helix has decided ringing is a weapon." | Vess, plain |
| 37 | Vess `offer` | Varga "will also mean it" | Vess |
| 38 | Vess `client` | "It is the only thing I do not weigh." / "if I were smaller" | size against tenderness |
| 39 | Vess `loaded` | "a conversation with a crate" | Vess |
| 40 | Vess `quiet` | "Nobody is fined for trying. Only for arriving." | Vess |
| 41 | Varga `declare` | "The list is where things go when nobody can say." | Varga deadpan about her job |
| 42 | Varga `list` | "I already have the coffee machine." | callback |
| 43 | Varga `chances` | "Nobody has asked me what is in your hold. My corvettes ask everyone. They are very literal." | Varga's rule ("Customs answers questions") |
| 44 | Varga `cleared-now` | "Try to look like someone who gets waved at." | Varga |
| 45 | records | the rack's struts "numbered, three times"; the foreman "Retired for most of an afternoon"; the pod's occupant "describing the rock" | codex voice, one turn each |
| 46 | notice `last-shift` | "has decided it was not her last. The party is on anyway." | the crew |

### Read-back against the watchlist

Two read-backs: the planning draft (the lines as first drafted in working notes, read against the cards and the data
before this file was written), then this file as written (by eye and by the script below).

| Code | Where | Finding | Pass |
|---|---|---|---|
| T23 (one tic for everyone) | Sorrel `filed` | the planning draft ended "It is a short column. It is my favourite.": Tikk's joke from 2.2 ("the good column ... a short column") in Sorrel's mouth | planning draft |
| T30 (inflated stakes) | Mara `offer` | the planning draft had "A lifepod holds air for a day, give or take": a deadline the game does not have (plan §2: no timers on leads) | planning draft |
| Data | Tikk `how` (steel) | the planning draft said "three ore to a spool"; `recipe.copper-wire` gives 3 wire for 3 ore | planning draft |
| Data | Tikk `cool`, `hot` | the planning draft said the beam "cuts nearly as fast"; the plan gives it only "lower heat than the Mk II" (its rate is C1's) | planning draft |
| A40-adjacent (state fit) | Tikk `deliver` | the planning draft said "Twenty-four spools in your [[HOLD]]"; spools made at the rock sit in its storage | planning draft |
| A40-adjacent (state fit) | Sorrel `filed` | the planning draft named the family's colours; the livery's colours are A1's ramp swap, not chosen yet | planning draft |
| Delivery (one clip a page) | Brrk `offer`, Sorrel `offer` (by eye), Mara `home` (script) | three-page nodes headed with two voice ids | this file |
| T23 | Mara `returned` and `sold` | the same three closing lines in both. Kept on purpose: Agnes joins on both routes (plan: alternatives do not lock rewards), and the player should hear the same news either way | this file |
| T23 | Sorrel `why` ("There is a form for that too."), Ivo `call` ("I did the form."), Varga `idle` ("the best box on the form") | three form jokes in the batch. Checked against the faction cards' table: Sorrel's are forms and stamps, Varga's boxes, Ivo "files things"; each is in its owner's mode and in a different quest. Kept | this file |
| T29 (recap) | Tikk `testing` and `sourcing`, Vess `underway`, Varga `cleared` | each repeats its objective. These are the "still working on it" nodes a returning player opens, one box each; repeating layer A is their job. Kept | this file |
| Soft flag "quietly" | Vess `underway`, the 3.5 summary | literal: the smuggle route is the plan's "quiet" route. Kept | this file (script review hit) |
| T04, T06, T07, T12, T14, T17, T19, T28 | whole batch | none found. "Both read correctly. That is the problem." states a fact, not a contrast. No scene ends on a moral: Agnes approves both choices; Varga takes no side on the list | this file |

## Surgical revision (skill pass 4)

Only the lines diagnosed above changed; every other line is the first draft, word for word.

| Where | Before | After | Fixes |
|---|---|---|---|
| Sorrel `filed` | It is a short column. It is my favourite. | (cut; her column appears instead in the tow desk's description, "the column for captains who return ships", which is her ledger's own image) | T23 |
| Mara `offer` | A lifepod holds air for a day, give or take. | The pod keeps her breathing. / It doesn't find her. | T30 |
| Tikk `how` (steel) | three ore to a spool | spool for ore | data |
| Tikk `cool`, `hot` | It cuts nearly as fast and runs cooler than a Mk II. | It runs cooler than a Mk II. | data |
| Tikk `deliver` | Twenty-four spools in your [[HOLD]]. | Twenty-four spools. | state fit |
| Sorrel `filed` | (the colours named) | so the Sock's paint flies somewhere | state fit |
| Brrk `offer`, Sorrel `offer`, Mara `home` headings | two voice ids | three (`.p3` added) | one clip a page |

**Jokes:** 46 listed, all kept. Added in revision: none. Cut: none (Sorrel's "short column" was Tikk's joke borrowed,
not hers; her `filed` node keeps the good stamp).

## Departures from the plan, and slots not filled

**Departures** (each recorded in DECISIONS 2026-12-24, M8-SIDE-WORDS-1; the lead or the owner can overrule any):
1. **Debt of Steel uses 24 copper wire, not 12 circuits** (`resource.copper-wire` for `resource.circuit` in the
   `source` and `deliver` objectives). A chapter 2 player cannot make circuits (the assembler licence comes with 5.1) or
   buy them (only Farwatch Lab, the Den and Gatewatch sell them). Copper wire is refinery work from chapter 1, and 24
   spools are worth about what 12 circuits were (24 × 23 against 12 × 47 reference). The buy route still needs C1 to add
   copper wire to Dock Nine's market (it lists none today), as circuits would have. If the lead keeps circuits, seven
   lines change: Tikk `offer` p2, `how`, `again`, `sourcing`, `wait-count`, and the 2.5 summary and objectives.
2. **A Quiet Crossing delivers at Crown Watch** (`station.kepler.crown-watch`), not Crossing Customs. The smuggle route
   runs past Helix corvettes; selling the crates at the Helix customs post afterwards contradicts it. Crown Watch is on
   "the far side of Narrow Crossing" through the Ore Crown Gate, and the smuggle run ends at that gate, like 4.3's
   manifest run. C1 lists `resource.bell-crate` at Crown Watch for the sale.
3. **New dialogue flags** (plan §9: per-quest `side.<key>.<word>`): `side.last-shift.logs-returned`,
   `side.last-shift.logs-sold`, `side.better-beam.tested` (the `hot` stage's effects), `side.better-beam.cool`,
   `side.better-beam.hot`, `side.debt-of-steel.sourced` (the `source` stage's effects), `side.name-on-hull.read`.
4. **Ivo's transmission is sent when 2.5 completes** (the plan named the id, not the moment).
5. **Brrk's 200 Cr fee is a `pay` effect on the buy choice** beside `side.tiny-fortune.accepted` (the plan's "accept
   choice `pay` 200"), and Vess's crates are a `giveCargo` on hers with `needs space 4` (as planned).
6. **Suggested hull for A Name on the Hull: `hull.union.mule`**, because its sister, the Odd Socks, is drawn as a Mule
   (`landmark.odd-socks` sprite) and both are "Union freighters" in these words. C1 chooses (plan §3.5).

**Not filled:** nothing in the ticket's list is missing. Outside it and left to their tickets: the livery's colour
mapping (A1), the module stats (C1, plan §5.2), the quest coordinates and the run's waypoint count (C1), the voice
renders (C1, after the owner reads the lines).

## Release check (skill pass 5)

**Script output** (the one-off check, run on this file as committed; the script is outside the repository):

```text
Checked: 8 dialogues, 56 nodes, 89 pages, 97 choices, 89 unique voice ids;
         77 mission cells, 20 record cells, 2 ambience entries; 293 texts scanned for dashes and spoiler terms.
Failures: none.
Review hits (read by a person, not failures): 2
  L786 dialogue.vess.quiet-crossing/underway: soft-flag "quietly"
  L977 mission summary: soft-flag "quietly"
```

What the script checks: every `line` block through the game's own `lintNarrativeText`, `wordCount` and `layoutText`
(`src/application/text-layout.ts`: balanced capital `[[ ]]`, no nesting, no em dash, no empty page or line, 50 words a
page) and 600 characters a node; pages against voice ids (one clip a page, `<file stem>.<node>[.pN]`, unique across the
batch); speakers and expressions against `content/portraits.json`; `start`, `repeat`, every entry and every `next`
naming a node, every node reachable, at most 8 entries; choice text 120 and no reference marks in choices; requirement
text 120; mission limits (title 40, summary 320 characters and 50 words, stage 120, objective and route text 90,
objective short 24 and route short 12 with the HUD rules of `tests/unit/hud-text.test.ts`, reward 160, no markup);
record limits (landmark description 200, specialist description 160, run name and label 40, locked text 160, waypoint
names 30); ambience (notice title 30, line 200, role present and never a named speaker, no reference mark); em and en
dashes in every text; every text against the spoiler test's patterns (`tests/unit/spoiler-gates.test.ts`, copied: Earth,
ancestry, second humanity, the original homeworld, Meridian were human, ancient humans, manuscript, seeded worlds, total
control, hydra, prophecy) at gate `c1`, so any hit fails, plus any mention of "Meridian" as a review hit; soft-flag
words, "not ... but" and year counts as review hits.

**Negative run:** a copy with an em dash and "Earth" in Mara `offer`, an unclosed `[[` in `gifts`, an 84-word page in
`search`, "prophecy" in Brrk `reading`, a 49-character title, a 31-character five-plus-word short, a named speaker as a
notice's role, a wrong voice id in `why` and a `next` to a missing node: the script failed on each (14 failures, and the
orphaned node it caused).

**Review hits, read:** both are "quietly", literal (see the read-back). No "Meridian", no year count, no "not ... but".

**Ids and links:** every `next` names a node in its dialogue; every entry names a node that exists; contacts and
dialogue ids are plan §9's exactly; flags are §9's (`side.<key>.lead`, `.accepted`, `.done`, `.by-<route>`, the
per-quest `side.name-on-hull.claimant`, `.bought`, `side.debt-of-steel.settled`, `side.quiet-crossing.cleared`,
`side.better-beam.verdict`) plus the seven new dialogue flags in departure 3. Effects are in the plan's shapes; C1
types them exactly.

**For C1 when wiring:**
- Mara's entry 1 is `rescued.landmark.shale.last-shift-pod` (the rescue's own flag); entry 2 the scan flag.
- Set `side.better-beam.tested` in the `hot` stage's effects and `side.debt-of-steel.sourced` in the `source` stage's.
- Ivo's transmission goes with 2.5's completion.
- Departure 1 (copper wire) needs `resource.copper-wire` in Dock Nine's market; departure 2 (Crown Watch) needs
  `resource.bell-crate` sellable at Crown Watch, and the smuggle run ending at the Ore Crown Gate.
- A player who has already run the crossing and then visits Varga still sees `declare`, and could pay a duty that no
  longer buys anything (the stage is done). If the run sets a flag on success, give Varga's quest contact `leavesWith`
  that flag; if not, leave it (the player is told the price before paying).
- Check each direction word against the built coordinates: the Shale Gate east of the dock; the north vent outside its
  heat and the great vent's heat; Impound Row north-west of the Freeport; the Odd Socks in the north of the Armada; the
  Ore Crown Gate north-east of Crossing Customs.
- Render every clip after the owner reads the lines (voices are on hold until then).

## Rubric (bible §15; 0 to 4, one line of evidence each)

| Scene | Attention | Momentum | Voice | Human truth | Economy | Interactivity | Clarity | Continuity | Delivery | Distinct | Mean |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Last Shift (Mara) | 4: a person missing, two pages | 3: `where` sends you off in two taps | 4: Mara's understatement, Agnes through her | 4: "She said it was yours, and she doesn't say things twice." | 3: 17 pages across 10 nodes, most optional | 3: one real choice, no wrong answer | 4: belt, gate, deep scan, dock | 4: Kestrel, Union lists, Brrk's three writings | 3 | 4: a custom, not a fetch | 3.6 |
| Tiny Fortune (Brrk, translator) | 3 | 3: buy, then go | 4: Brrk sincere, translator pompous, kept apart | 3: Brrk believes his fortunes, and he is right | 4: 10 pages | 3: one optional question | 4: three nodes, then ferrite | 4: the press, Ivo the gossip | 3 | 3 | 3.4 |
| A Better Beam (Tikk) | 3 | 3: three-page opener before the task | 4: deadpan counting, no exclamations | 3: two honest gauges | 3 | 3: a verdict with its own joke | 4: vent, heat, 20 each | 4: "count to five" kept as "short runs"; the assay mast | 3 | 4: Klykk dispute law | 3.4 |
| Debt of Steel (Tikk, Ivo) | 3 | 3 | 4: the clean column; Ivo's form | 4: being square as loneliness | 3 | 3: make or buy | 4: 24 spools, two ways, then sell here | 4 | 3 | 4 | 3.5 |
| A Name on the Hull (Sorrel) | 4: a puzzle in the first box | 3 | 4: the crest, the stamp, Form S | 3 | 3 | 4: reunite or buy, both clear | 4: names, sister, fees | 4: Odd Socks' boots paid off | 3 | 4: the pun proves the claim | 3.6 |
| A Quiet Crossing (Vess, Varga) | 3 | 3: three-page offer, both ways named | 4: Vess plain and huge, Varga's checklist | 3: Varga follows a list she knows is silly | 3 | 4: smuggle or pay, both routes voiced | 4: route, duty, destination | 4: coffee machine, "mind the price" | 3 | 3 | 3.4 |
| Records and notices | 3 | N/A | 3: codex voice, one turn each | 3 | 4 | N/A | 4: no unverified numbers | 4 | 3 | 3 | 3.4 |

Delivery is 3 throughout because no clip is rendered (voices on hold until the owner reads the lines). No hard failure
found: each quest's essential facts are in its objectives and one giver box; no path is broken by these words; no
spoiler term; no truncation by the limits. Two plan problems are worked round, not hidden (departures 1 and 2).

## Pass checklist (skill)

| Item | Result |
|---|---|
| Load cards (new cards to the owner first) | Done. Mara, Ivo, Brrk, the translator, Tikk, Sorrel, Vess, Varga read, with the Nimbri and Quor species cards and the codex voice. No new speaker, so no new card. |
| Scene packet and context verified | Done: directions, landmarks, markets, recipes, `grantBuilding`, the rescue flag, stage effects, box limits and each speaker's shipped dialogue (see Architecture). Coordinates are C1's; the direction words are listed for C1 to recheck. |
| Purpose and layer A per scene | Done (Architecture table). |
| Jokes listed | Done: 46. |
| Diagnosis with codes | Done: two read-backs, codes and findings above. |
| Surgical revision with kept lines | Done: 7 revisions; every other line kept as drafted; jokes kept 46, added 0, cut 0. |
| Automated release check | Done: the script above (em and en dashes, `[[` closed, 50 words a page, pages against clips, ids and links, limits, the spoiler term list). Failures: none; a negative run failed on every planted fault. |
| Ids and links untouched | Done: plan §9's ids used exactly; seven new dialogue flags and two content changes recorded as departures. |
| Per-scene rubric with evidence | Done; means 3.4 to 3.6, nothing under 3. |
| Fit in the real box | Not possible yet: nothing is wired or rendered (C1). Limits are checked against the loader's numbers. |
| Owner review | Not done: these words and the departures go to the owner before C1 wires them. |
