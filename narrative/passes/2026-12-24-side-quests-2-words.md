# Writing pass: side quests 4.4 to 6.6 (Kepler, Pale, Nacre), 2026-12-24 (candidate, to the owner)

Ticket **W2b M8-SIDE-WORDS-2** of the build plan `docs/design/endgame-side-quests-2026-12.md` (§3.7 to §3.12, §10),
branch `m8-side-words-2`. Owner, via the lead: "Yeah, let's go to the next portion that you think." Writing only: no
game code, no content JSON, no voice render. Every line below is **candidate** until the owner reads it; nothing is
wired. Ticket C2 (M8-SIDE-EARLY-2) copies each line into its slot by id. W2a writes §3.1 to §3.6 and W1 the late quests
at the same time; none of their lines are here. Canon these words create is in `docs/design/living-world/CANON_LEDGER.md`
§5 as PROPOSED rows. Script check: a one-off TypeScript check run with `node` against this file, kept outside the
repository (what it checks and its output are in "Release check").

The six quests:

| Code | Mission | Giver | Speakers |
|---|---|---|---|
| 4.4 | The Empty Convoy (`mission.ch4.empty-convoy`) | Pell Achterberg | Achterberg; Director Rook by one transmission |
| 4.5 | One Rock, Two Flags (`mission.ch4.two-flags`) | Zekk-of-Nine | Zekk |
| 5.4 | Cold Storage (`mission.ch5.cold-storage`) | Auntie Ool | Auntie Ool |
| 5.5 | The Long Tail (`mission.ch5.long-tail`) | Rill | Rill |
| 6.5 | Song of the Nursery (`mission.ch6.nursery-song`) | Ink-in-a-Cup | Ink-in-a-Cup |
| 6.6 | The Collector's Eye (`mission.ch6.collectors-eye`) | Prism-Under-Rain | Prism-Under-Rain |

## How to read this file (for the wiring agent)

The format is the chapter 7 and 8 pass's (`narrative/passes/2026-12-23-campaign-ch7-8-words.md`), so C2 reads both the
same way.

- **Dialogues.** One block per dialogue, headed by its id, then its file (`content/dialogues/<id without "dialogue.",
  dots as dashes>.json`), `start`, `repeat` and `entries` in order (first match wins, `src/domain/missions.ts` line 224:
  entries first, then `repeat` once the dialogue has been finished, else `start`). Each node is a heading
  `` #### `node` · Speaker · expression · voice … `` and a fenced `line` block holding the node's `text` exactly: a new
  line in the fence is `\n`, a blank line is a new page (`\n\n`). Voice clip ids are `<file stem>.<node>`, then `.p2`,
  `.p3` for later pages: one clip per page. Under each node, a choice table: id, text, `next`, effects and requirements
  in the plan's short form (`flag x`, `pay n`, `takeCargo r n`, `expedition id offer`, `encounter id`, `needs cargo r n`,
  `needs credits n`, `needs flag x "locked text"`). Speaker names and expressions are exactly those in
  `content/portraits.json`.
- **Givers.** Each giver contact appears with `side.<key>.lead` and leaves with `side.<key>.done` (plan §2). `start` is
  the offer; "not now" ends the dialogue without an effect, so the lead stays, and the dialogue's `repeat` node
  re-offers it next time. The accept choice sets `side.<key>.accepted`.
- **Missions.** One table per mission: slot, text, short. Limits held (loader): title 40, summary 320 characters and 50
  words, stage 120, objective and route text 90, objective short 24 and route short 12 (HUD rules: capital first, no
  closing stop, five words at most), reward text 160, requirement text 120. No markup and no line breaks on mission
  surfaces. Objective ids are proposals where the plan named none.
- **Gate tags.** `{gate: c1}` on every heading: the spoiler test reads a contact dialogue as chapter 1 (plan §11.3, until
  B1's extension lands), and nothing here needs more. Mission texts and Rook's transmission would read at chapters 4 to
  6; they hold no spoiler term either. None of these quests touches the mystery thread (plan §3).

## Architecture (bible III.3, the scene packet; skill pass 1)

**What these words are for.** Six small stories, one per giver, each the size of a good afternoon: a fraud with a
paper trail, a dispute too small to matter and too beautiful to ignore, a race against weather that forgives you if you
lose, a song with a gap in it, a wildlife survey where the rule is that nothing dies, and a scale with three notes
missing. They are optional (plan §7: "the campaign never needs one") and can be played chapters after they unlock, so
each giver's lines stand on their own: no line assumes which main-story route the player took or what they have done
since.

**Per scene: purpose, the single required fact (layer A), what changes.**

| Quest | Purpose | Layer A (the required fact, in one giver box and the objective texts) | What changes |
|---|---|---|---|
| 4.4 | A Kepler joke about paperwork that is also a real fraud; pays out the Market history tool | the hauler is north of Customs; after it, two ways: ten alloy plates at Helix Gate (permit needed), or the crew behind the Toll Scree | `tool.market-history`; Helix +5 |
| 4.5 | Zekk gets a dispute after the Crown; the Union and Helix argue over nothing, which is the point | deep scan the third filing west of the Crown; then mediate or pay 12,000 | claim upgrade goods to the first claim; mediate gives Union and Helix +5 |
| 5.4 | A clock that forgives: the masterplan's "clear in-game clock and a failure that is not a disaster" | three pods (Rime Veil north-west, Xenon Drifts north-east, Plume south-west), ten minutes, launch from the Expedition board | crystal damper; Choir +5; 8,000 or 3,000 Cr |
| 5.5 | A walk in the tail with no fight; Rill gets a verse | deep scan three fragments (named, placed) | xenon cache; Choir +5 |
| 6.5 | Ecology by watching, not cutting; the Accord's rule made a mechanic | read 3 shardlings and their spore ray, follow them; heat under 40; nothing dies in the Nursery | adaptive plating; Accord +10 |
| 6.6 | A quiet Quor want: to hear a thing whole | three relic specimens: the hunters' cases by the toppled pylon, or Farwatch Lab's shelf | the Collector's eye (relic scanner) |

Everything else is layers B to E and can be skipped: every giver's lore and jokes sit behind optional choices.

**Context verified in data and code** (each fact used in a line was checked):
- **Places and directions** come from `content/sectors.json`: Crossing Customs at (0, 240); the Toll Tailings
  (1300, -2300) north of it and the Toll Scree (-2300, -2160) to its west; the third filing (-4800, -800), west of the
  Crown's stakes and survey camp; the Tail Field's Rime Veil (-4100, -3100, north-west), Xenon Drifts (3000, -2600,
  north-east), Plume (-1800, 2600, south-west), Glitter Wake (4800, 2600, south-east), lost Choir buoy (-6300, -3300,
  far north-west) and Brief Optimism (-300, 3100, south of the middle); the Nursery's grazing floor nest (-2200, -1200)
  east of Ink's Accord buffer (-4300, -1600); the toppled pylon (900, -3600) north of the Nave (about 1800, -200); Prism's
  contact in the vault rubble, south-west. New landmarks have no coordinates yet: the direction words below are where C2
  should put them (see "For C2").
- **Helix alloy is restricted.** `station.kepler.helix-gate` lists `resource.alloy-plates` on its restricted list
  (permit `helix.permit`, or Helix standing 25+). The 4.4 test purchase therefore needs a permit, and the lines and
  objective say so, as 4.2's fleet objective does ("Helix alloy needs a permit"). 4.4 unlocks when 4.3 starts
  (`kepler.kade`); during 4.3 Rook's dialogue opens on `crownbreaker`, which sells no permit, and 4.3's rewards grant
  the permit. So the no-fight route is open to a permit holder, a Trusted customer, or anyone after 4.3 (open item 1).
- **Resource and module names on screen:** `resource.shield-coil` is **Arc coil**; `module.defence.thermal-sink` is
  the **Crystal damper**; `module.defence.adaptive-plating` is **Adaptive plating**. Module rewards go to the locker
  (`giveModule`); `giveStorage` goes to a claim's storage, overflow to the hold (`src/domain/missions.ts`), written "to
  your first claim's storage" as 6.1's reward text does.
- **Encounter outcomes:** destroyed, captured and surrendered all set `won.<id>` (`src/domain/encounters.ts`), so
  Achterberg's chase turn-in names no outcome ("won't be selling anything for a while").
- **Creatures:** a shardling is blind but a hull above heat 40 draws the school from 650 units; a spore ray guards its
  spawning reef (`content/fauna.json` codex). The Nursery today has a grazing floor with 3 shardlings and 3 crawlers and
  **no spore ray** (open item 4). The Nursery's threats are poachers (scavengers and Wake runners), and the pacifist
  stage counts any hostile destroyed in the sector (plan §8.2), so Ink warns that poachers count too.
- **Box limits:** node text 600 characters, 4 choices a node, choice text 120, 8 entries a dialogue, 50 words a page
  (`src/content/load.ts`, `src/application/text-layout.ts`).
- **Cast continuity** (each speaker's chapter 4 to 6 dialogue read in `content/dialogues/`): Achterberg's "Oh! Hello.",
  secrets printed on a beacon, "I'm not supposed to tell people that", the Crown's three pitches; Rook's invoices, short
  notes and "the world fits together"; Zekk's "retained by nobody, which is to say by both", "I owe you a ruling, you owe
  me a walk", equal thirds and the third third, `[klik-vek]`; Banda's stamps and "Helix filed one day before us"; Auntie
  Ool's "four hundred and twelve" in every later node, ellipses, the scarf, one wrong proverb a visit; Rill's "still not
  famous, I checked" and "the Choir pays twice"; Ink's colours (green welcome, grey worry, blue a careful truth, orange
  a slip, purple no word in Trade Basic) and "half the shoals in Nacre hatched under her"; Prism's pitch readings, "old
  poetry", the relic hunters who whisper (`places/silent-vault.md`). Ink's quest unlocks after 6.1 and before 6.2, so
  her lines work whether or not the player has met her or settled the Glassmother.
- **Not reused on purpose:** Prism's "I am a coward with excellent hearing" belongs to chapter 8 (`prism-under-rain.heart`);
  a side quest played at chapter 6 must not spend it.

**Voices loaded** (cards): Pell Achterberg, Rill, Ink-in-a-Cup and Prism-Under-Rain from `cards-reach.md`; Director
Rook (and Banda, who is reported, never heard) from `cards-factions.md`; Zekk and Auntie Ool from
`character-voices.md`; the Klykk, Ool, Nimbri, Pelagi and Quor species cards. No new speaker, no new
card (plan §6.2). The translator is absent on purpose: Zekk's Clicktrade marks are his own, as in his chapter 4 lines.

---

## Lines: Kepler

<!-- check: dialogues -->

### `dialogue.achterberg.empty-convoy` {gate: c1}

Contact `contact.achterberg-convoy`. File `achterberg-empty-convoy.json` · start `offer` · repeat `offer-again`.

| # | flag | node |
|---|---|---|
| 1 | `side.empty-convoy.traced` | `report-ledgers` |
| 2 | `won.encounter.empty-convoy-buyers` | `report-chase` |
| 3 | `side.empty-convoy.chasing` (new, set by the `chase` choice) | `chase-wait` |
| 4 | `salvaged.landmark.crossing.empty-convoy` | `records` |
| 5 | `side.empty-convoy.accepted` | `waiting` |

#### `offer` · Pell Achterberg · eager · voice `achterberg-empty-convoy.offer`, `achterberg-empty-convoy.offer.p2`
```line
Oh! Hello. Sorry. I'm waiting for my supplies.
They came. Sort of.

That hauler drifting north of Customs is my survey supply convoy. Helix calls anything that arrives on a schedule a convoy.
It arrived on schedule. The holds are empty, and the manifests say everything was delivered.
Delivered to whom? I have no tripod. I have no biscuits.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `accept` | I'll salvage it and read the manifests. | `accepted` | `flag side.empty-convoy.accepted` |
| `why` | Who steals a surveyor's biscuits? | `why` | |
| `later` | Not now, Pell. | null | |

#### `why` · Pell Achterberg · sheepish · voice `achterberg-empty-convoy.why`
```line
Nobody stole anything. That's the strange part.
Somebody ordered my whole stock at Helix Gate, signed for it at the dock and took it away: tripods, sounding charges, alloy for the mounts, the biscuits.
Then the hauler flew out empty, on time. Helix is very proud of the time.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `accept` | I'll read the manifests. | `accepted` | `flag side.empty-convoy.accepted` |
| `later` | Not now, Pell. | null | |

#### `accepted` · Pell Achterberg · eager · voice `achterberg-empty-convoy.accepted`
```line
Thank you! She's called Paid in Full, which feels a bit pointed now.
North of Crossing Customs, by the Toll Tailings. Salvage her and the manifests come with you.
Records always say who. That's what I like about records.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | On my way. | null | |

#### `offer-again` · Pell Achterberg · neutral · voice `achterberg-empty-convoy.offer-again`
```line
Oh, you're back. The hauler's still out there: still empty, still on schedule.
Will you read her manifests?
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `accept` | I'll read them. | `accepted` | `flag side.empty-convoy.accepted` |
| `later` | Not yet. | null | |

#### `waiting` · Pell Achterberg · neutral · voice `achterberg-empty-convoy.waiting`
```line
Paid in Full is north of Customs, by the Toll Tailings. Salvage her and the manifests come with you.
I've been measuring the corridor while I wait. It's narrower than the charts say. Nobody asked.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | On it. | null | |

#### `records` · Pell Achterberg · sheepish · voice `achterberg-empty-convoy.records`, `achterberg-empty-convoy.records.p2`, `achterberg-empty-convoy.records.p3`
```line
You read them? So did Director Rook. She called me. Her calls are always short. This one felt shorter.

The order was signed with my survey code. My code.
I put it on my beacon's broadcast, so the supply office could find me.
…Everyone could find me.

Two ways to the buyer.
Helix stamps every lot. Buy any ten [[ALLOY PLATES]] at Helix Gate and the stamp names whoever sold them.
Or the buyers themselves. Somebody's been selling tripods behind the Toll Scree all week.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ledgers` | I'll buy a test lot at the Gate. | `ledgers` | `flag side.empty-convoy.accepted` |
| `chase` | I'll go after the buyers. | `chase` | `flag side.empty-convoy.accepted` |
| `stamp` | Here are ten plates. Read the stamp. | `lots` | `flag side.empty-convoy.accepted` · needs cargo `resource.alloy-plates` 10 |
| `bye` | Later, Pell. | null | `flag side.empty-convoy.accepted` |

Every choice sets `accepted`, so a hauler salvaged before the offer still closes the lead stage (see "For C2").

#### `ledgers` · Pell Achterberg · neutral · voice `achterberg-empty-convoy.ledgers`
```line
Any ten plates. Helix alloy is on the Gate's restricted list, so you need a trade permit, or Helix's trust.
Then bring them here and I'll read the stamp. I read stamps for fun. I'm told that's unusual.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Ten plates. Got it. | null | |

#### `chase` · Pell Achterberg · eager · voice `achterberg-empty-convoy.chase`
```line
A crew calling itself Clean Receipt. They're parked behind the Toll Scree, west of Customs, with what's left of my stock.
They signed for it, so they think it's theirs. It isn't. I looked it up.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | Then I'll take it back. | null | `flag side.empty-convoy.chasing` · `encounter encounter.empty-convoy-buyers` (scavenger lead and escorts from existing defs, behind the Toll Scree; C2 places it) |
| `ledgers` | What about the stamps? | `ledgers` | |

#### `chase-wait` · Pell Achterberg · sheepish · voice `achterberg-empty-convoy.chase-wait`
```line
Clean Receipt is behind the Toll Scree, west of Customs.
If you can, don't hit the tripods. They're calibrated.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `stamp` | Here are ten plates. Read the stamp. | `lots` | needs cargo `resource.alloy-plates` 10 |
| `again` | I lost them. Where are they? | `chase` | |
| `ledgers` | What about the stamps? | `ledgers` | |
| `bye` | On my way. | null | |

#### `lots` · Pell Achterberg · eager · voice `achterberg-empty-convoy.lots`
```line
Lot stamp HX, Gate batch… there. Sold to the Gate's market four days ago by Clean Receipt, registered reseller.
Registered! They registered. Under their own name.
That's everything Director Rook needs. Can I file it?
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `file` | File it. | `report-ledgers` | `flag side.empty-convoy.traced` · needs cargo `resource.alloy-plates` 10 |

#### `report-ledgers` · Pell Achterberg · eager · voice `achterberg-empty-convoy.report-ledgers`, `achterberg-empty-convoy.report-ledgers.p2`
```line
Filed. Director Rook has the name, the Gate has stopped buying from it, and Clean Receipt has an invoice coming that I would not like to read.

She asked me to give you something: Helix's price log, opened to your [[MARKET]] tab. The last prices you saw, at every station.
She said anyone who reads a ledger like that should have one. I think it was a compliment. It was very short.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `thanks` | Tell her thanks. | null | `flag side.empty-convoy.reported` |

#### `report-chase` · Pell Achterberg · eager · voice `achterberg-empty-convoy.report-chase`, `achterberg-empty-convoy.report-chase.p2`
```line
You got it back! Most of it. The biscuits didn't make it, and one tripod is now a slightly different shape.
Clean Receipt won't be selling anything for a while, and Director Rook has its name.

She asked me to give you something: Helix's price log, opened to your [[MARKET]] tab. The last prices you saw, at every station.
She said anyone who reads a ledger like that should have one. I think it was a compliment. It was very short.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `thanks` | Tell her thanks. | null | `flag side.empty-convoy.reported` |

### `dialogue.rook.empty-convoy-records` {gate: c1}

Transmission, sent by the `inspect` stage's effects (as the hauler is salvaged).
File `rook-empty-convoy-records.json` · start `call` · repeat `null` · no entries.

#### `call` · Director Sable Rook · wry · voice `rook-empty-convoy-records.call`, `rook-empty-convoy-records.call.p2`
```line
Captain, Sable Rook. You have salvaged a Consortium hauler. Normally I would invoice you. Today I will thank you instead. Enjoy the novelty.

Its manifests are in order. That is the problem.
Forty crates of survey stock, ordered at Helix Gate on a survey purchase code, signed for at the dock and carried away. Then the hauler left on schedule, carrying nothing.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `code` | Whose code? | `code` | |

#### `code` · Director Sable Rook · cold · voice `rook-empty-convoy-records.code`, `rook-empty-convoy-records.code.p2`
```line
It belongs to my one surveyor of the second grade. He has explained how it happened. It took eleven minutes and a diagram.

The stock was then sold back to the Gate's own market. The Consortium has now paid for it twice.
I would like to stop at twice.
Every Helix lot is stamped. Pell will tell you the rest. At length.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | I'll find who did it. | null | |
| `permit` | And if I have no permit? | `permit` | |

#### `permit` · Director Sable Rook · neutral · voice `rook-empty-convoy-records.permit`
```line
Then the Gate will refuse you the alloy, politely, until you hold one or Helix trusts you.
Or find the sellers. They are not hiding as well as they believe. Few people are.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Understood, Director. | null | |

### `dialogue.zekk.two-flags` {gate: c1}

Contact `contact.zekk-two-flags`. File `zekk-two-flags.json` · start `offer` · repeat `offer-again`.

| # | flag | node |
|---|---|---|
| 1 | `side.two-flags.accepted` | `walking` |

The count needs `scanned.landmark.third-filing`, an existing landmark a player may have scanned in 4.1, so the count is
reached by a choice that requires the flag, never by an entry (an entry would open before the offer is accepted).

#### `offer` · Zekk-of-Nine · pleased · voice `zekk-two-flags.offer`, `zekk-two-flags.offer.p2`, `zekk-two-flags.offer.p3`
```line
Zekk-of-Nine, arbiter of the Mutual, retained again, by both parties, which is to say by nobody.

West of the Crown, past the scree, is a rock no bigger than a Mule. The third filing's old beacon stands on it. The company that filed it no longer exists, and this month the beacon went dark for a full day. Under both charters, that is a lapse.

The next morning Oriel Banda planted a Union flag on it, and Pell Achterberg planted a Helix survey flag on it.
Two parties. One rock. Each of them certain.
I have been sent nothing so beautiful since the Crown.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `walk` | I'll walk it for you. | `walk` | `flag side.two-flags.accepted` |
| `why` | Why would Pell plant a flag? | `why` | |
| `later` | Not now, Zekk. | null | |

#### `why` · Zekk-of-Nine · neutral · voice `zekk-two-flags.why`, `zekk-two-flags.why.p2`
```line
He says the rock rings at a fourth pitch, which the Crown does not, and Helix procedure is to mark what you measure. He marked it with a flag.

Banda says the Union files on every lapsed rock in Kepler, by charter. And that Helix will not be first again.
Not by a day. Not by a minute.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `walk` | I'll walk it for you. | `walk` | `flag side.two-flags.accepted` |
| `later` | Not now, Zekk. | null | |

#### `walk` · Zekk-of-Nine · pleased · voice `zekk-two-flags.walk`
```line
[klik-vek]. Retained. I owe you a ruling; you owe me a walk.
A [[DEEP SCAN]] of the third filing, from close in, measures the rock and reads both flags where they stand.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | On my way. | null | |
| `done` | I've already scanned it. | `count` | needs flag `scanned.landmark.third-filing` "Deep scan the third filing first (west of the Crown)" |

#### `offer-again` · Zekk-of-Nine · neutral · voice `zekk-two-flags.offer-again`
```line
The rock is still small, and both parties are still certain. Will you walk it?
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `walk` | I'll walk it. | `walk` | `flag side.two-flags.accepted` |
| `later` | Not yet. | null | |

#### `walking` · Zekk-of-Nine · neutral · voice `zekk-two-flags.walking`
```line
The walker returns. Has the rock been measured?
The third filing, west of the Crown, past the scree. A [[DEEP SCAN]], from close in.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `count` | Measured. Here's the count. | `count` | needs flag `scanned.landmark.third-filing` "Deep scan the third filing first (west of the Crown)" |
| `bye` | Still walking. | null | |

#### `count` · Zekk-of-Nine · solemn · voice `zekk-two-flags.count`, `zekk-two-flags.count.p2`
```line
Then the ritual, short form.
The rock: one Mule long, a little less wide. Too small to build on.
Banda's flag reads four seconds earlier than Pell's.
By the Helix clock, Pell's went in five seconds earlier than Banda's.

The difference is the Union's clock, which Helix says runs nine seconds slow. The Union says it is not slow. It is traditional.
And each flag stands inside the other's claim, because the rock is not big enough for one.
Each party right by its own clock. It is perfect.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `mediate` | Mediate. They file it together. | `mediated` | `flag side.two-flags.mediated` · needs flag `scanned.landmark.third-filing` "Deep scan the third filing first (west of the Crown)" |
| `stake` | I'll buy both filings. | `stake` | |
| `think` | Let me think about it. | null | |

#### `mediated` · Zekk-of-Nine · pleased · voice `zekk-two-flags.mediated`, `zekk-two-flags.mediated.p2`
```line
A joint filing. Both flags stay. The rock belongs to the Union and Helix equally, so neither can touch it without the other.
Banda has agreed, through her teeth. Pell has agreed, and asked whether he may still measure it.
[klik-vek-klik]. Both parties lose exactly half. Klykk arithmetic weeps.

Now your fee, by Klykk arithmetic. Both parties paid me in equal thirds; the third third is the walker's.
Forty [[ALLOY PLATES]], twenty [[CIRCUITS]] and four [[ARC COILS]], to your first claim's storage. Build something bigger than this rock.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | A beautiful dispute. | null | |

#### `stake` · Zekk-of-Nine · neutral · voice `zekk-two-flags.stake`
```line
You would buy both filings. Twelve thousand credits, for a rock you cannot build on, from two people who will each tell you they were first.
Nobody has ever offered that. Not in my ledger, and my ledger is long.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `pay` | Pay it. (12,000 Cr) | `staked` | `pay 12000` · `flag side.two-flags.staked` · needs credits 12000 · needs flag `scanned.landmark.third-filing` "Deep scan the third filing first (west of the Crown)" |
| `back` | On second thought. | `count` | |

#### `staked` · Zekk-of-Nine · pleased · voice `zekk-two-flags.staked`, `zekk-two-flags.staked.p2`
```line
[klik-vek]. Sold, twice, to one buyer. Banda has stamped it. Pell has asked if he may visit.
The rock is yours. It holds nothing, earns nothing and argues with nobody.
I admire it very much. Klykk will tell this story at weddings.

Now your fee, by Klykk arithmetic. Both parties paid me in equal thirds; the third third is the walker's.
Forty [[ALLOY PLATES]], twenty [[CIRCUITS]] and four [[ARC COILS]], to your first claim's storage. Build something bigger than this rock.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Invite me to one. | null | |

---

## Lines: Pale

### `dialogue.auntie-ool.cold-storage` {gate: c1}

Contact `contact.auntie-ool-cold`. File `auntie-ool-cold-storage.json` · start `offer` · repeat `offer-again`.

| # | flag | node |
|---|---|---|
| 1 | `side.cold-storage.late` | `late` |
| 2 | `side.cold-storage.accepted` | `waiting` |

#### `offer` · Auntie Ool · concerned · voice `auntie-ool-cold-storage.offer`, `auntie-ool-cold-storage.offer.p2`
```line
…Four hundred and twelve. …Sit a moment, dear.
The Choir's ice tender came in from the tail last night. Three pods of our winter stock did not. They slipped the tow somewhere in the Tail Field.

…When the tail turns, it sweeps the whole field downstream, and the pods go with it.
Ten minutes out there, dear. Not one more.
…Will you bring them home?
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | I'll bring them in. | `clock` | `flag side.cold-storage.accepted` · `expedition expedition.pale.cold-storage offer` |
| `what` | What's in the pods? | `what` | |
| `later` | Not now, Auntie. | null | |

#### `what` · Auntie Ool · pleased · voice `auntie-ool-cold-storage.what`
```line
…Winter stock. Lamp cells, tea, and wool.
Mostly wool. The Choir knits through the whole passage, and the winter after the comet is very long.
…It is scarves, dear. Three pods of scarves.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | I'll bring them in. | `clock` | `flag side.cold-storage.accepted` · `expedition expedition.pale.cold-storage offer` |
| `later` | Not now, Auntie. | null | |

#### `clock` · Auntie Ool · neutral · voice `auntie-ool-cold-storage.clock`, `auntie-ool-cold-storage.clock.p2`, `auntie-ool-cold-storage.clock.p3`
```line
…The routes, then. They are true.
One pod in the Rime Veil, north-west.
One by the Xenon Drifts, north-east.
One in the Plume, south-west.

Launch from the Watch's [[EXPEDITION]] board. The clock counts only while you are out in the Tail Field.
Bring them to the Watch. If the clock runs out, come home anyway. The tender will fetch the rest, slowly, and complain.

…And remember, dear. Ice never melts while somebody is watching it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `true` | That isn't true. | `proverb` | |
| `bye` | Thank you, Auntie. | null | |

#### `proverb` · Auntie Ool · pleased · voice `auntie-ool-cold-storage.proverb`
```line
…It is true for Ool, dear. We watch very hard.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Yes, Auntie. | null | |

#### `offer-again` · Auntie Ool · neutral · voice `auntie-ool-cold-storage.offer-again`
```line
…Four hundred and twelve. The pods are still out there, dear, and the tail has not turned yet.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | I'll bring them in. | `clock` | `flag side.cold-storage.accepted` · `expedition expedition.pale.cold-storage offer` |
| `later` | Not yet. | null | |

#### `waiting` · Auntie Ool · neutral · voice `auntie-ool-cold-storage.waiting`
```line
…The pods, dear. The Rime Veil, north-west. The Xenon Drifts, north-east. The Plume, south-west.
Launch from the [[EXPEDITION]] board. Ten minutes in the Tail Field, and the clock only counts out there.
…Eat something first. A pod is not a meal.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | On my way. | null | |

#### `late` · Auntie Ool · concerned · voice `auntie-ool-cold-storage.late`, `auntie-ool-cold-storage.late.p2`
```line
…The tail turned, dear. I felt it from here.
The tender went out for the rest. It found them, and it complained the whole way, which is how tenders say they care.

…Nobody is cold tonight. Thank you for going.
Here: something for your trouble, and a crystal damper for your guns. You run hot, dear. Everyone your age runs hot.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `thanks` | Thank you, Auntie. | null | `flag side.cold-storage.debrief` |

### `dialogue.auntie-ool.cold-storage-home` {gate: c1}

**New id (departure 1).** Transmission, sent by the `in-time` route's effects, so the player who wins the race hears
Auntie too (the giver contact leaves with `done` the moment the route closes).
File `auntie-ool-cold-storage-home.json` · start `home` · repeat `null` · no entries.

#### `home` · Auntie Ool · pleased · voice `auntie-ool-cold-storage-home.home`, `auntie-ool-cold-storage-home.home.p2`
```line
…Four hundred and twelve. All three, and the tail still asleep.
The Choir is unpacking on the pier. Somebody is already wearing two scarves.

…Your pay is in your account, and a crystal damper is in your locker. You run hot, dear.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Stay warm, Auntie. | null | |

### `dialogue.rill.long-tail` {gate: c1}

Contact `contact.rill-long-tail`. File `rill-long-tail.json` · start `offer` · repeat `offer-again`.

| # | flag | node |
|---|---|---|
| 1 | `side.long-tail.accepted` | `waiting` |

Fragment A is The Cold Bit, B is Everyone Claps Here, C is Key Change (in verse order).

#### `offer` · Rill · unimpressed · voice `rill-long-tail.offer`, `rill-long-tail.offer.p2`
```line
Oh. You. Still not famous. I checked again.
I keep the Choir's song-list: every fragment that's broken off the Procession, named for the verse we were singing when it fell. Four hundred and six names.

Three fell in the tail this passage and nobody's tagged them. Untagged, they're not in the song.
That's a gap. I don't do gaps.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `tag` | I'll tag them. | `where` | `flag side.long-tail.accepted` |
| `sing` | Sing me some of it. | `song` | |
| `later` | Not now, Rill. | null | |

#### `song` · Rill · singing · voice `rill-long-tail.song`, `rill-long-tail.song.p2`
```line
(Sung, low.)
Out past the Watch where the cold comes in,
the ice lets go and the verse begins…

That's verse one. There are a hundred and twelve. The rest costs money.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `tag` | I'll tag them. | `where` | `flag side.long-tail.accepted` |
| `later` | Not now, Rill. | null | |

#### `where` · Rill · neutral · voice `rill-long-tail.where`, `rill-long-tail.where.p2`
```line
[[DEEP SCAN]] each one. The scan tags it.
The Cold Bit, verse nine: south of the middle, past Brief Optimism.
Everyone Claps Here, verse fourteen: by the lost Choir buoy, far north-west.
Key Change, verse twenty-two: in the Glitter Wake, south-east.

No fight. Fragments don't shoot. They drift and look important.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Three scans. Easy. | null | |
| `done` | I've already tagged them. | `sing-in` | needs flag `scanned.landmark.tail.fragment-a` "Deep scan The Cold Bit first (south of the middle)" · needs flag `scanned.landmark.tail.fragment-b` "Deep scan Everyone Claps Here first (far north-west)" · needs flag `scanned.landmark.tail.fragment-c` "Deep scan Key Change first (Glitter Wake, south-east)" |

#### `offer-again` · Rill · unimpressed · voice `rill-long-tail.offer-again`
```line
Back. There are still three fragments not in the song. Still a gap.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `tag` | I'll tag them. | `where` | `flag side.long-tail.accepted` |
| `later` | Still not now. | null | |

#### `waiting` · Rill · neutral · voice `rill-long-tail.waiting`
```line
The Cold Bit, south of the middle, past Brief Optimism.
Everyone Claps Here, by the lost Choir buoy, far north-west.
Key Change, in the Glitter Wake, south-east.
[[DEEP SCAN]] all three, then come back and hear yourself not get a verse.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `done` | All three tagged. | `sing-in` | the same three flag requirements as `where`/`done` |
| `bye` | Working on it. | null | |

#### `sing-in` · Rill · singing · voice `rill-long-tail.sing-in`, `rill-long-tail.sing-in.p2`, `rill-long-tail.sing-in.p3`
```line
(Sung, on every Choir beacon.)
Verse nine, the cold bit, a piece of the sky,
verse fourteen, clap, as the ice goes by,
verse twenty-two, and the key goes up,
and a captain who tagged them, not famous enough…

That last line doesn't scan. It's staying in.

The Choir pays twice, so you get paid twice: two thousand credits, and thirty [[XENON GAS]] from the beacon stores, sent to your claim.
The beacons won't miss it for forty years.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `thanks` | Thanks, Rill. | null | `flag side.long-tail.sung` · the same three flag requirements |

---

## Lines: Nacre

### `dialogue.ink-in-a-cup.nursery-song` {gate: c1}

Contact `contact.ink-nursery-song`. File `ink-in-a-cup-nursery-song.json` · start `offer` · repeat `offer-again`.

| # | flag | node |
|---|---|---|
| 1 | `side.nursery-song.followed` (new, set by the `follow` stage's effects) | `report` |
| 2 | `side.nursery-song.accepted` | `waiting` |

#### `offer` · Ink-in-a-Cup · polite · voice `ink-in-a-cup-nursery-song.offer`, `ink-in-a-cup-nursery-song.offer.p2`
```line
Captain. My colour is a careful blue, which means I am about to say something true, carefully.
Ink-in-a-Cup, of the Verdant Accord.

Half the shoals in Nacre hatched under the Glassmother. The shardlings are the other half. Nobody knows where their schools go to spawn.
The last pilot who wanted to know cut one open to look. It told him nothing.
Would you follow a school for the Accord? Nothing dies.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | I'll follow them. Quietly. | `terms` | `flag side.nursery-song.accepted` |
| `poacher` | Nothing dies? Not even a poacher? | `poacher` | |
| `later` | Not now. | null | |

#### `poacher` · Ink-in-a-Cup · alarmed · voice `ink-in-a-cup-nursery-song.poacher`
```line
Not even a poacher. My colour on that is grey, captain. I do not like it either.
But while a survey runs, the Accord counts every death in the Nursery, and I will not ask it to count selectively.
If they come, outrun them. They are slower than they believe.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | Then I'll follow them. Quietly. | `terms` | `flag side.nursery-song.accepted` |
| `later` | Let me think. | null | |

#### `terms` · Ink-in-a-Cup · neutral · voice `ink-in-a-cup-nursery-song.terms`, `ink-in-a-cup-nursery-song.terms.p2`
```line
The school grazes on the grazing floor, east of this buffer.
Read three shardlings and the spore ray that shadows them, from close in. Then follow them to wherever they stop.

Two rules.
Keep your heat under forty. Above it, the school turns to look at you, and then nobody is following anybody.
And nothing dies in the Nursery while you follow. If anything does, the Accord's count starts over.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Cold and quiet. | null | |

#### `offer-again` · Ink-in-a-Cup · polite · voice `ink-in-a-cup-nursery-song.offer-again`
```line
Captain. The schools are still keeping their secret. Will you follow one for the Accord?
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | I'll follow them. | `terms` | `flag side.nursery-song.accepted` |
| `later` | Not yet. | null | |

#### `waiting` · Ink-in-a-Cup · neutral · voice `ink-in-a-cup-nursery-song.waiting`
```line
The grazing floor, east of this buffer. Three shardlings and their spore ray, read from close in, then wherever they stop.
Heat under forty. Nothing dies.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Cold and quiet. | null | |

#### `report` · Ink-in-a-Cup · polite · voice `ink-in-a-cup-nursery-song.report`, `ink-in-a-cup-nursery-song.report.p2`, `ink-in-a-cup-nursery-song.report.p3`
```line
You found it. My colour is purple, captain, which Trade Basic has no word for. I will not try.

A reef where the rays spawn, and the schools spawn under them. The rays guard both.
Nobody knew. Nobody had to shoot anything to learn it.
The Accord will write it down tonight: never taken, never cut.

The Accord pays in credits, and in kind. This plating was grown on our reef farms; it hardens against whatever keeps hitting it.
My colour says the thanks is real. You may check.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `thanks` | I'll check. | null | `flag side.nursery-song.reported` |

### `dialogue.prism-under-rain.collectors-eye` {gate: c1}

Contact `contact.prism-collector`. File `prism-under-rain-collectors-eye.json` · start `offer` · repeat `offer-again`.

| # | flag | node |
|---|---|---|
| 1 | `side.collectors-eye.accepted` | `waiting` |

#### `offer` · Prism-Under-Rain · listening · voice `prism-under-rain-collectors-eye.offer`, `prism-under-rain-collectors-eye.offer.p2`
```line
Captain. Your hull rings lower than when we met. You have been somewhere loud.
Along the causeway there was a row of cases, each holding one stone, tuned. Played end to end, they made a scale.

Relic hunters took three. Now the causeway plays a scale with holes in it.
I hear the holes more than the notes.
I do not want the stones to sell. I want to hear the scale whole. Once would do.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `help` | I'll find the three stones. | `where` | `flag side.collectors-eye.accepted` |
| `why` | Why does a scale matter? | `why` | |
| `later` | Not now, Prism. | null | |

#### `why` · Prism-Under-Rain · resonant · voice `prism-under-rain-collectors-eye.why`
```line
Because a catalogue is a chord. Each case says what it is, and the row says what they were together.
With three gone, the row says something else. Something smaller.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `help` | I'll find the three stones. | `where` | `flag side.collectors-eye.accepted` |
| `later` | Not now, Prism. | null | |

#### `where` · Prism-Under-Rain · neutral · voice `prism-under-rain-collectors-eye.where`, `prism-under-rain-collectors-eye.where.p2`
```line
Three [[RELIC SPECIMENS]].
The hunters keep the cases they took near the toppled pylon, north of the Nave. One stone in each. The hunters shoot first, and they whisper while they do it.

Or Farwatch Lab sells three. A salvor sold them there last season, and Dr. Quill filed them under curiosities.
When I told her where they came from, her pitch went very small. Her price did not.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Three stones. | null | |
| `pylon` | Anything else out there? | `pylon` | |

#### `pylon` · Prism-Under-Rain · listening · voice `prism-under-rain-collectors-eye.pylon`
```line
The toppled pylon itself. The hunters camp in its lee. Read it, and your scanner shows you their whole camp.
I would read it myself. I mine rubble. I do not argue with guns.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | I'll read it. | null | |

#### `offer-again` · Prism-Under-Rain · listening · voice `prism-under-rain-collectors-eye.offer-again`
```line
The causeway still plays with holes in it. Will you find the three stones?
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `help` | I'll find them. | `where` | `flag side.collectors-eye.accepted` |
| `later` | Not yet. | null | |

#### `waiting` · Prism-Under-Rain · listening · voice `prism-under-rain-collectors-eye.waiting`
```line
Three stones. The hunters' cases, near the toppled pylon north of the Nave, or Farwatch Lab's shelf, at Farwatch's price.
I am listening for them.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `give` | Here are three specimens. | `whole` | `takeCargo resource.relic-specimen 3` · `flag side.collectors-eye.whole` · needs cargo `resource.relic-specimen` 3 |
| `bye` | Still looking. | null | |

#### `whole` · Prism-Under-Rain · resonant · voice `prism-under-rain-collectors-eye.whole`, `prism-under-rain-collectors-eye.whole.p2`, `prism-under-rain-collectors-eye.whole.p3`
```line
Place them. …Listen.

There. The scale, end to end. No holes.
It has not sounded whole since before I came here. Your hull joined in, a little flat. That is allowed.

Take this. I tuned a scanner head to the cases while I waited for you. It hears relic stone from much farther out than yours.
I will not need it now. I can hear the causeway from here.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thank you, Prism. | null | |

<!-- check: end -->

---

## Mission texts (`content/missions.json`, C2)

No markup, no line breaks. Slot names: `objective <stage>/<objective id>` and `route <stage>/<route id>`. Every mission
is `primary: false`, `start: 'auto'`; start effects set `side.<key>.lead`; stage 0 is the lead stage.

<!-- check: missions -->

### 4.4 `mission.ch4.empty-convoy` {gate: c1}

| slot | text | short |
|---|---|---|
| title | The Empty Convoy | |
| summary | Pell Achterberg's survey supply hauler came through Narrow Crossing on schedule, holds empty, manifests saying everything was delivered. Someone bought his whole stock before it left. Read the manifests, then follow the records: a test purchase at Helix Gate, or the crew that has the goods. | |
| stage offer | Hear Pell Achterberg out | |
| objective offer/accept | Hear Pell Achterberg in Narrow Crossing, by Crossing Customs | Hear Pell Achterberg |
| stage inspect | Read the empty convoy's manifests | |
| objective inspect/salvage | Salvage the hauler Paid in Full, north of Crossing Customs, for its manifests | Salvage Paid in Full |
| stage records | Follow the records to the buyer | |
| route records/ledgers | Ledgers: a test purchase at Helix Gate names the seller | Ledgers |
| route records/chase | Chase: catch the crew that has the goods | Chase |
| objective records/ledgers-buy | Buy 10 alloy plates at Helix Gate (Helix alloy needs a permit or Helix's trust) | Buy 10 alloy plates |
| objective records/ledgers-stamp | Show the plates' lot stamp to Pell Achterberg in Narrow Crossing | Show Pell the stamp |
| objective records/chase-win | Beat Clean Receipt's crew behind the Toll Scree, west of Crossing Customs | Beat Clean Receipt |
| stage report | Report to Pell Achterberg | |
| objective report/report | Report to Pell Achterberg in Narrow Crossing | Report to Pell |
| reward | 7,000 Cr, Helix's thanks (standing) and Market history: the Market tab shows the last prices you saw at each station | |

### 4.5 `mission.ch4.two-flags` {gate: c1}

| slot | text | short |
|---|---|---|
| title | One Rock, Two Flags | |
| summary | Oriel Banda and Pell Achterberg planted claim flags on the same small rock, under the third filing west of the Crown, on the same morning. Zekk-of-Nine is delighted: a dispute of exactly two parties, each certain. Measure the rock, then settle it. | |
| stage offer | Hear Zekk-of-Nine out | |
| objective offer/accept | Hear Zekk-of-Nine at Ore Crown about the third filing | Hear Zekk-of-Nine |
| stage measure | Measure the rock | |
| objective measure/scan | DEEP SCAN the third filing, west of the Crown past the scree | Scan the third filing |
| stage settle | Settle the two flags | |
| route settle/mediate | Mediate: the Union and Helix file the rock together | Mediate |
| route settle/stake | Stake: buy both filings for 12,000 Cr | Stake |
| objective settle/mediate | Propose a joint filing to Zekk-of-Nine at Ore Crown | Mediate with Zekk |
| objective settle/stake | Buy both filings through Zekk-of-Nine at Ore Crown (12,000 Cr) | Buy both filings |
| reward | 40 alloy plates, 20 circuits and 4 arc coils (to your first claim's storage) | |

### 5.4 `mission.ch5.cold-storage` {gate: c1}

| slot | text | short |
|---|---|---|
| title | Cold Storage | |
| summary | The Choir's ice tender lost three pods of winter stock in the Tail Field, and when the tail turns it sweeps the field downstream. Auntie Ool asks you to bring them in first: ten minutes on a clock that runs only out in the field. Late is not a disaster. | |
| stage offer | Hear Auntie Ool out | |
| objective offer/accept | Hear Auntie Ool at Procession Watch (Comet Approach) | Hear Auntie Ool |
| stage pods | Bring in the winter stock | |
| route pods/in-time | In time: all three pods to Procession Watch before the tail turns | In time |
| route pods/late | Late: the tail turned; tell Auntie Ool | Late |
| objective pods/pod-a | Bring the Rime Veil pod (Tail Field, north-west) to Procession Watch | Rime Veil pod |
| objective pods/pod-b | Bring the Xenon Drifts pod (Tail Field, north-east) to Procession Watch | Xenon Drifts pod |
| objective pods/pod-c | Bring the Plume pod (Tail Field, south-west) to Procession Watch | Plume pod |
| objective pods/turned | Ten minutes pass in the Tail Field and the tail turns | The tail turns |
| objective pods/debrief | Tell Auntie Ool at Procession Watch | Tell Auntie Ool |
| reward | A crystal damper and the Choir's thanks (standing); 8,000 Cr in time, 3,000 Cr late | |

### 5.5 `mission.ch5.long-tail` {gate: c1}

| slot | text | short |
|---|---|---|
| title | The Long Tail | |
| summary | Rill keeps the Choir's song-list: every fragment that broke off the Procession, named for the verse it fell in. Three fell in the Tail Field this passage and were never tagged. Deep scan all three, then let Rill sing them in. | |
| stage offer | Hear Rill out | |
| objective offer/accept | Hear Rill at Procession Watch (Comet Approach) | Hear Rill |
| stage tag | Tag three fragments | |
| objective tag/a | DEEP SCAN The Cold Bit, south of the Tail Field's middle, past Brief Optimism | Tag The Cold Bit |
| objective tag/b | DEEP SCAN Everyone Claps Here, by the lost Choir buoy (Tail Field, far north-west) | Tag Everyone Claps Here |
| objective tag/c | DEEP SCAN Key Change, in the Glitter Wake (Tail Field, south-east) | Tag Key Change |
| stage sing | Hear them sung in | |
| objective sing/sung | Hear Rill sing them in at Procession Watch | Hear the song |
| reward | 2,000 Cr, 30 xenon gas (to your first claim's storage) and the Choir's thanks (standing) | |

### 6.5 `mission.ch6.nursery-song` {gate: c1}

| slot | text | short |
|---|---|---|
| title | Song of the Nursery | |
| summary | The Verdant Accord wants to know where the shardling schools go to spawn, without anyone shooting one to find out. Follow a school through the Nursery for Ink-in-a-Cup, reading it as it goes. Nothing may die in the Nursery while you follow, or the count starts over. | |
| stage offer | Hear Ink-in-a-Cup out | |
| objective offer/accept | Hear Ink-in-a-Cup at the Accord buffer (Nursery, west) | Hear Ink-in-a-Cup |
| stage follow | Follow the school; nothing dies in the Nursery | |
| objective follow/shardlings | SCAN three shardlings from the school on the grazing floor | Scan 3 shardlings |
| objective follow/ray | SCAN the spore ray that shadows the school | Scan the spore ray |
| objective follow/reef | Follow the school to where it spawns | Find where they spawn |
| stage report | Tell the Accord | |
| objective report/report | Tell Ink-in-a-Cup what you found (Accord buffer) | Tell Ink-in-a-Cup |
| reward | 5,000 Cr, adaptive plating and the Verdant Accord's thanks (standing) | |

### 6.6 `mission.ch6.collectors-eye` {gate: c1}

| slot | text | short |
|---|---|---|
| title | The Collector's Eye | |
| summary | Relic hunters stripped three specimen cases from the Silent Vault's causeway. Prism-Under-Rain wants the catalogue whole again: not to sell, to hear it whole. Bring her three relic specimens, from the hunters' cases or from Farwatch Lab's shelf. | |
| stage offer | Hear Prism-Under-Rain out | |
| objective offer/accept | Hear Prism-Under-Rain in the vault rubble (Silent Vault, south-west) | Hear Prism |
| stage specimens | Find three relic specimens | |
| objective specimens/carry | Have 3 relic specimens in your hold (Farwatch Lab sells them) | Carry 3 specimens |
| objective specimens/case-a | Salvage a specimen case by the toppled pylon (one specimen) | Salvage case one |
| objective specimens/case-b | Salvage a second specimen case by the toppled pylon (one specimen) | Salvage case two |
| objective specimens/case-c | Salvage a third specimen case by the toppled pylon (one specimen) | Salvage case three |
| objective specimens/pylon | DEEP SCAN the toppled pylon, north of the Nave, where the hunters camp | Scan the toppled pylon |
| stage catalogue | Make the catalogue whole | |
| objective catalogue/whole | Give Prism-Under-Rain the three specimens | Give Prism the stones |
| reward | 6,000 Cr and the Collector's eye, a one-of-a-kind long-range relic scanner | |

<!-- check: end -->

---

## Other text: contacts, landmarks, items, the expedition

<!-- check: cells -->

**Contact labels** (the `name` shown on the map and the People tab; the pattern is the plan's "Name · job"):

| contact | label |
|---|---|
| `contact.achterberg-convoy` | Pell Achterberg · convoy inquiry |
| `contact.zekk-two-flags` | Zekk-of-Nine · the third filing |
| `contact.auntie-ool-cold` | Auntie Ool · winter stock |
| `contact.rill-long-tail` | Rill · the song-list |
| `contact.ink-nursery-song` | Ink-in-a-Cup · Accord survey |
| `contact.prism-collector` | Prism-Under-Rain · the causeway cases |

**New landmarks** (name, then the scan description; directions are where C2 places them):

| landmark | name | description | where |
|---|---|---|---|
| `landmark.crossing.empty-convoy` | Hauler Paid in Full | A Helix survey supply hauler on autopilot, holds swept clean. Every crate on its manifest is signed for, delivered and gone. | Narrow Crossing, north of Crossing Customs by the Toll Tailings |
| `landmark.tail.cold-pod-a` | Winter stock pod | A Choir cargo pod adrift with its tow ring snapped. The label says LAMP CELLS AND TEA. It rattles when the tail gusts. | Tail Field, the Rime Veil (north-west) |
| `landmark.tail.cold-pod-b` | Winter stock pod | A Choir cargo pod trailing its tow line. Stencilled on the side: WOOL. WINTER. DO NOT STACK ON ICE. | Tail Field, by the Xenon Drifts (north-east) |
| `landmark.tail.cold-pod-c` | Winter stock pod | A Choir cargo pod, frosted shut. Someone has knitted a cover for its beacon. | Tail Field, the Plume (south-west) |
| `landmark.tail.fragment-a` | The Cold Bit | A shelf of volatile ice the size of a hauler, calved off the Procession during verse nine. The Choir sings verse nine slowly. So did the ice. | Tail Field, south of the middle, past Brief Optimism |
| `landmark.tail.fragment-b` | Everyone Claps Here | A block of ice that broke away during verse fourteen, where the audience claps. It is still turning, as if it heard. | Tail Field, by the lost Choir buoy (far north-west) |
| `landmark.tail.fragment-c` | Key Change | A long blade of ice that sheared off on the key change in verse twenty-two. It catches the light a tone higher than the ice around it. | Tail Field, the Glitter Wake (south-east) |
| `landmark.vault.specimen-case-a` | Specimen case | A Meridian specimen case pried off the causeway, its tuned stone still in the cradle. Scratched on the lid: a price, crossed out, and a lower price. | Silent Vault, by the toppled pylon (north of the Nave) |
| `landmark.vault.specimen-case-b` | Specimen case | A specimen case wedged into the rubble by the hunters' camp. Its stone hums when your scanner touches it. | the same |
| `landmark.vault.specimen-case-c` | Specimen case | A specimen case with its lid wired shut and a hunter's tag on it that says MINE, in three different hands. | the same |

**Items:**

| id | name | description |
|---|---|---|
| `resource.winter-stock` | Choir winter stock | (resources carry no description) |
| `resource.relic-specimen` | Relic specimen | (resources carry no description) |
| `module.utility.relic-scanner` | Collector's eye | A scanner head Prism-Under-Rain tuned to the Silent Vault's specimen cases. It hears relic stone and old ruins from far beyond a survey scanner's reach. There is only one. |

**The expedition `expedition.pale.cold-storage`** (format of `expedition.great-haul`):

| slot | text |
|---|---|
| name | Winter Stock |
| manifest `hold` (space 3, required) | Free hold space for the three pods |
| event at 480 s (proposed, text only, no effects) | Two minutes before the tail turns |
| event at 600 s (effects: `flag side.cold-storage.late`) | The tail turns: the Choir's tender goes out for the rest |

**A toast for the pacifist stage** (proposed; the `StageReset` event, plan §8.2, has no words yet; E1a or U1 decide where
it shows): `A kill in the Nursery: count restarts` (6 words).

<!-- check: end -->

**Ambience:** none. Plan §5.3 lists no ambience lines for Kepler, Pale or Nacre in these six quests, so none are written
(no scope added). The places' existing ambience (`places/narrow-crossing.md`, `ore-crown.md`, `comet-approach.md`,
`tail-field.md`, `nursery.md`, `silent-vault.md`) is untouched.

---

## Alternatives (skill pass 8: major concepts)

| Concept | Alternatives considered | Chosen, and why |
|---|---|---|
| Who emptied the convoy (4.4) | (a) Red Wake raiders after all; (b) a Helix clerk embezzling; (c) a resale crew using Achterberg's survey code, which he broadcast himself | (c): chapter 4 already proved the Wake innocent of one convoy, so (a) would undo it; (b) makes Rook's office the villain of a comedy. (c) comes from Achterberg's card ("secrets printed on a beacon are not secrets"; "he cannot stop telling people things"), keeps the paper trail the plan asks for, and gives Rook a joke in her own currency (Helix paid for the stock twice). |
| Why two careful people planted flags on a pebble (4.5) | (a) a misunderstanding; (b) Helix's and the Union's offices ordered it; (c) the third filing lapsed, and each acts on character: Banda by charter, never second again; Pell because the rock rings a fourth pitch | (c): both reasons come from their cards and chapter 4 (the one-day filing gap; the Crown's three pitches). The lapse uses Banda's own rule (a beacon dark for a full day is a lapse). The clocks make "each certain" literal and give Zekk a ritual count. |
| What the winter stock is (5.4) | (a) food; (b) ice; (c) mostly knitted scarves | (c): small stakes (house voice), Auntie's scarf from chapter 5 paid off, and nobody is in danger if it is late, which is the masterplan's "failure that is not a disaster". |
| How a fragment is named (5.5) | (a) Rill names them; (b) numbered; (c) named for the verse the Choir was singing when it fell | (c): the plan's premise, and it makes the names funny on their own ("Everyone Claps Here") while the directions stay plain. |
| Where the schools spawn (6.5) | (a) under the Glassmother; (b) somewhere unknown and dangerous; (c) on the spore rays' spawning reef, under the rays' guard | (c): consistent with Ink's chapter 6 line (half the shoals hatched under the Glassmother, so the shardlings must be elsewhere) and the codex (rays guard their spawning reef); the discovery is a relationship between two creatures the player has scanned, learned by watching. |
| What the specimens are (6.6) | (a) Meridian artefacts with a history; (b) creature samples; (c) tuned stones that together make a scale | (c): Quor value resonance; Prism's want ("to hear it whole") becomes literal, and nothing in it touches the mystery thread. |

## Diagnosis (skill pass 3)

### Jokes, by scene (owner: the comedy must survive)

| # | Scene | Joke | Mode (speaker's card) |
|---|---|---|---|
| 1 | Achterberg `offer` | "Helix calls anything that arrives on a schedule a convoy." | academic precision about corporate habit |
| 2 | Achterberg `offer` | "I have no tripod. I have no biscuits." | earnestness in the wrong register |
| 3 | Achterberg `why` | "Helix is very proud of the time." | dry about his employer |
| 4 | Achterberg `accepted` | the hauler is called Paid in Full, "which feels a bit pointed now" | understatement |
| 5 | Achterberg `waiting` | the corridor is narrower than the charts say. "Nobody asked." | he cannot stop measuring |
| 6 | Achterberg `records` | his code on his beacon "so the supply office could find me. …Everyone could find me." | card: secrets printed on a beacon |
| 7 | Achterberg `ledgers` | "I read stamps for fun. I'm told that's unusual." | academic earnestness |
| 8 | Achterberg `chase` | "It isn't. I looked it up." | earnest |
| 9 | Achterberg `chase-wait` | "don't hit the tripods. They're calibrated." | priorities |
| 10 | Achterberg `lots` | "Registered! They registered. Under their own name." | delight at bad fraud |
| 11 | Achterberg `report-*` | Rook's compliment: "I think it was a compliment. It was very short." | callback: Rook's short notes |
| 12 | Achterberg `report-chase` | "one tripod is now a slightly different shape" | understatement |
| 13 | Rook `call` | "Normally I would invoice you… Enjoy the novelty." | corporate euphemism turned on herself |
| 14 | Rook `code` | "It took eleven minutes and a diagram." | her surveyor |
| 15 | Rook `code` | "The Consortium has now paid for it twice. I would like to stop at twice." | invoices |
| 16 | Rook `permit` | "They are not hiding as well as they believe. Few people are." | she measures people |
| 17 | Zekk `offer` | "retained again, by both parties, which is to say by nobody" | callback, inverted |
| 18 | Zekk `offer` | "nothing so beautiful since the Crown" | his sense of beauty |
| 19 | Zekk `why` | "Helix procedure is to mark what you measure. He marked it with a flag." | ritual statement |
| 20 | Zekk `why` | "Not by a day. Not by a minute." | callback (the one-day filing) |
| 21 | Zekk `count` | the Union's clock "is not slow. It is traditional." | Klykk reporting both sides fairly |
| 22 | Zekk `count` | each flag stands inside the other's claim; "It is perfect." | his sense of beauty |
| 23 | Zekk `mediated` | "Both parties lose exactly half. Klykk arithmetic weeps." | Klykk arithmetic |
| 24 | Zekk `mediated` | Pell "asked whether he may still measure it" | Achterberg by report |
| 25 | Zekk fee | "the third third is the walker's" | callback (equal thirds) |
| 26 | Zekk `staked` | "It holds nothing, earns nothing and argues with nobody… Klykk will tell this story at weddings." | admiration (plan) |
| 27 | Auntie `what` | "It is scarves, dear. Three pods of scarves." | aunt; callback (the scarf) |
| 28 | Auntie `clock` / `proverb` | "Ice never melts while somebody is watching it." / "It is true for Ool, dear. We watch very hard." | her wrong proverb (species card: Ool love to look at ice) |
| 29 | Auntie `waiting` | "A pod is not a meal." | aunt |
| 30 | Auntie `late` | the tender "complained the whole way, which is how tenders say they care" | aunt |
| 31 | Auntie `late` | "You run hot, dear. Everyone your age runs hot." | aunt, the reward as advice |
| 32 | Auntie `home` | "Somebody is already wearing two scarves." | callback |
| 33 | Rill `offer` | "Still not famous. I checked again." | callback |
| 34 | Rill `offer` | "That's a gap. I don't do gaps." | showbusiness pragmatism |
| 35 | Rill `song` | "There are a hundred and twelve. The rest costs money." | sells anything except mercy |
| 36 | Rill `where` | fragments "drift and look important" | deflation |
| 37 | Rill `waiting` | "come back and hear yourself not get a verse" | deflating the player's fame |
| 38 | Rill `sing-in` | the last line "doesn't scan. It's staying in." | showbusiness |
| 39 | Rill `sing-in` | "The Choir pays twice, so you get paid twice" / "The beacons won't miss it for forty years." | callback |
| 40 | fragment names | The Cold Bit; Everyone Claps Here; Key Change | Choir naming |
| 41 | Ink `offer` | "The last pilot who wanted to know cut one open to look. It told him nothing." | courteous statement of a hard truth |
| 42 | Ink `poacher` | "I will not ask it to count selectively." | diplomatic precision |
| 43 | Ink `terms` | above heat forty "nobody is following anybody" | plain statement |
| 44 | Ink `report` | purple, "which Trade Basic has no word for. I will not try." | callback (her colours) |
| 45 | Ink `report` | "My colour says the thanks is real. You may check." | colour report |
| 46 | Prism `offer` | "Your hull rings lower… You have been somewhere loud." | reading people by pitch |
| 47 | Prism `where` | Quill's "pitch went very small. Her price did not." | pitch reading |
| 48 | Prism `where` | the hunters "shoot first, and they whisper while they do it" | callback (the vault's place card) |
| 49 | Prism `pylon` | "I mine rubble. I do not argue with guns." | plain, not on purpose |
| 50 | Prism `whole` | "Your hull joined in, a little flat. That is allowed." | pitch reading |
| 51 | landmarks | Paid in Full; LAMP CELLS AND TEA; DO NOT STACK ON ICE; the knitted beacon cover; "So did the ice."; "as if it heard"; "a tone higher"; a price crossed out; MINE in three hands | per object |

### Read-back against the watchlist (first draft, before revision)

| Code | Where | Finding |
|---|---|---|
| T23 (one tic for everyone) | Achterberg `chase` ("I looked it up. Twice."), Zekk `staked` (first draft "Sold, twice"), Rill (Choir pays twice) | "Twice" was ending a line for three speakers. Kept where the count is the joke (Rill's callback; "sold twice to one buyer" is literal); cut from Achterberg. |
| Box | Zekk `offer` p2, Achterberg `records` p3 | pages near the 50-word limit; checked by the script (see Release check). |
| State fit | Achterberg `report-chase` (first draft "Clean Receipt has gone home with nothing") | a won encounter may have destroyed, captured or made it surrender; "gone home" would be false for two of three. |
| State fit | Auntie `late` (first draft "for the pods you brought") | a player may bring none before the tail turns. |
| State fit | Ink `offer` | must work before and after 6.2 and whether or not the player met her: no line names the Glassmother's fate or a first meeting. Clean. |
| Continuity | Zekk `count` (first draft: the Union clock nine seconds **fast**) | a fast clock stamps later, so Banda's earlier stamp would have meant she was first outright, and the dispute would end. Now slow, so both stamps can be right by their own clock. |
| Reuse | Prism `pylon` (first draft "I am a coward with excellent hearing") | chapter 8's line (`prism-under-rain.heart`, M8-WORDS joke 50); a chapter 6 side quest must not spend it. |
| T17 (aphorism) | Auntie `late` (first draft ended "time is the one thing a comet gives back") | generic wisdom with no information. |
| T26 | Rook `code` | Rook names her surveyor's grade, never his name on an open transmission; Pell is named only as the person who will explain. Clean. |
| T04, T06, T07, T12, T14, T19, T28, T29 | whole batch | none found. Soft-flag words: none ("a moment" appears in Auntie's "Sit a moment, dear": literal, her pacing). |

## Surgical revision (skill pass 4)

Only the lines diagnosed above changed; every other line is the first draft, word for word.

| Where | Before | After | Fixes |
|---|---|---|---|
| Achterberg `chase` | It isn't. I looked it up. Twice. | It isn't. I looked it up. | T23 |
| Achterberg `report-chase` | Clean Receipt has gone home with nothing but its name, and Director Rook has that too. | Clean Receipt won't be selling anything for a while, and Director Rook has its name. | state fit |
| Auntie `late` | Here: for the pods you brought, and for going. | Here: something for your trouble, | state fit |
| Auntie `late` | …Nothing was lost but time, and time is the one thing a comet gives back. | …Nobody is cold tonight. Thank you for going. | T17 |
| Zekk `count` | The Union's clock runs nine seconds fast. | The difference is the Union's clock, which Helix says runs nine seconds slow. The Union says it is not slow. It is traditional. | continuity (arithmetic), and a better joke in Zekk's fair-reporting mode |
| Prism `pylon` | I would read it myself. I am a coward with excellent hearing. | I would read it myself. I mine rubble. I do not argue with guns. | reuse of a chapter 8 line |

**Jokes:** 51 listed after revision. Kept: all. Added in revision: 1 (21, "It is traditional", replacing the broken clock
arithmetic). Cut: none ("Twice." in Achterberg's mouth was a tic, not a joke; Prism's chapter 8 line was never this
scene's to spend).

## Departures from the plan, and id changes

Each is recorded in DECISIONS 2026-12-24 (M8-SIDE-WORDS-2); the owner and the lead can overrule any.

1. **New transmission `dialogue.auntie-ool.cold-storage-home`**, sent by the `in-time` route's effects. The giver
   contact leaves with `side.cold-storage.done` as the route closes, so without it the player who wins the race gets
   no turn-in at all, while the late player gets one. One node, two pages.
2. **New flag `side.nursery-song.followed`**, set by the `follow` stage's own effects: the report node needs a flag to
   open on, and the stage's objectives (two scans and a reach) leave none. The desk flag the plan left unnamed is
   `side.nursery-song.reported`.
3. **New flag `side.empty-convoy.chasing`**, set by the `chase` choice, so Achterberg's dialogue can say where the crew
   is while you hunt it. The plan's `side.empty-convoy.traced` and `.reported` are used as named.
4. **Rook's transmission timing:** the plan names `dialogue.rook.empty-convoy-records` but not when it is sent; here, by
   the `inspect` stage's effects.
5. **Desk flags the plan left open:** `side.two-flags.mediated` and `.staked` (plan), `side.long-tail.sung` (plan),
   `side.cold-storage.debrief` (plan), `side.collectors-eye.whole` (plan). Objective ids (`accept`, `salvage`,
   `ledgers-buy`, `pod-a`, `case-a`, and so on) are proposals.
6. **The 480-second expedition event** is proposed (text only, no effect) so the clock warns before it ends; the plan
   names only the 600-second event.
7. **"Spawning reef" is not called that in Ink's lines.** Quill already calls the rays' reef near Farwatch "the spawning
   reef" (`dialogue.quill.farwatch-lab`); the Nursery's is "a reef where the rays spawn, and the schools spawn under
   them". The objective says "where it spawns".
8. **A toast for `StageReset`** is proposed (the plan's event has no words).

Not changed: every mission, contact, dialogue, landmark, resource, module and flag id in plan §9 is used exactly.

## Release check (skill pass 5)

**Script output** (the one-off check, `node check.ts <worktree> <this file>`, kept in the session scratchpad and not
committed; run on this file as committed):

```text
Checked: 8 dialogues, 51 nodes, 82 pages, 93 choices, 82 unique voice ids;
         121 mission and other cells, 312 player-facing strings in all.
Failures: none.
```

**Negative run** (a copy of this file with six faults planted: an em dash and "Earth" in Achterberg's `offer`, a
45-character title, 50 extra words on Rill's last page, "seeded worlds" in a landmark description, a lower-case short
with a closing stop, an unclosed `[[` in a choice). All caught; output, trimmed:

```text
Failures: 12
  dialogue.achterberg.empty-convoy/offer: em-dash: an em dash (U+2014, written out here so this file holds none): use a full stop, a comma or a new line
  dialogue.achterberg.empty-convoy/offer: reference mark in choice later
  dialogue.rill.long-tail/sing-in: node text 685 > 600
  dialogue.rill.long-tail/sing-in: long-page: page 2 has 58 words (at most 50)
  mission.ch5.long-tail title: 45 > 40
  mission.ch5.long-tail objective tag/a: short not capitalised
  mission.ch5.long-tail objective tag/a: short ends with a stop
  dialogue.achterberg.empty-convoy/offer: spoiler term Earth
  cells L941: spoiler term seeded worlds
  L132: em dash in the file
```

**What it checks.** Every node's text through the game's own `lintNarrativeText` and `wordCount`
(`src/application/text-layout.ts`: balanced upper-case `[[ ]]`, no em dash, no empty page or line, at most three new
lines in a row, 50 words a page); node text 600 characters; one to four choices, choice text 120, requirement text 120,
no `[[` or dash in a choice; speaker and expression against `content/portraits.json`; `start`, `repeat`, entry nodes
and every `next` resolve; at most 8 entries; voice ids equal `<stem>.<node>` plus `.p2`, `.p3` per page and the file
stem equals the dialogue id; mission titles 40, summaries 320 characters and 50 words, stages 120, objective and route
texts 90, reward 160, no markup or line break; objective shorts 24 and route shorts 12, capital first, no closing stop
or ellipsis, five words at most, different from a longer text, route shorts unique per stage; contact labels, landmark
names and descriptions, item and expedition texts and the toast; the spoiler term list of
`tests/unit/spoiler-gates.test.ts` (Earth, ancestry, second humanity, home world, Meridian near human, ancient humans,
manuscript, seeded worlds, total control, hydra, prophecy) on all 312 strings, read as chapter 1; no em or en dash
anywhere in player text and no em dash anywhere in this file.

**Not run, and why.** `npm run check` and `npm run build`: this ticket changes no code and no content, and the worktree
has no `node_modules`; the wiring ticket (C2) runs the narrative lint, spoiler-gate and loader tests on the real JSON.
No voice clip rendered: voices wait for the owner's sign-off of the text (ROADMAP phase B), and `audio/` is not checked
out in this worktree (sparse checkout, disk full; see STATUS).

**Review hits (by eye, after the script).** "Meridian" appears once, in a specimen case's description ("A Meridian
specimen case"), nowhere near "human"; the vault is Meridian in chapter 6 canon already. "Twice" appears in Rook's,
Zekk's and Rill's lines, each literal (paid twice, sold twice, pays twice), after the T23 cut. No soft-flag word except
Auntie's literal "Sit a moment, dear".

**Ids and links.** Every id in plan §9 for these quests used exactly (mission, contact, dialogue, landmark, resource,
module, expedition, encounter and flag ids); new ids listed under "Departures" (two flags, one transmission, objective
ids). No existing content id touched; no content file edited.

## Rubric (bible §15; 0 to 4, one line of evidence each)

| Scene | Attn | Mom | Voice | Truth | Econ | Inter | Clar | Cont | Deliv | Dist | Mean |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 4.4 Achterberg | 3 | 3 | 4 | 3 | 3 | 4 | 3 | 4 | 3 | 4 | 3.4 |
| 4.4 Rook transmission | 3 | 4 | 4 | 3 | 4 | 2 | 4 | 4 | 3 | 4 | 3.5 |
| 4.5 Zekk | 3 | 3 | 4 | 3 | 3 | 4 | 3 | 4 | 3 | 4 | 3.4 |
| 5.4 Auntie Ool (+ home) | 3 | 4 | 4 | 4 | 3 | 3 | 4 | 4 | 4 | 3 | 3.6 |
| 5.5 Rill | 3 | 3 | 4 | 3 | 3 | 3 | 4 | 4 | 3 | 4 | 3.4 |
| 6.5 Ink-in-a-Cup | 3 | 3 | 4 | 4 | 3 | 3 | 4 | 4 | 3 | 3 | 3.4 |
| 6.6 Prism-Under-Rain | 3 | 3 | 4 | 4 | 3 | 3 | 3 | 4 | 3 | 4 | 3.4 |

Evidence, one line per criterion across the batch:
- **Attention fit:** each offer is one task and a reason inside three pages; lore and jokes sit behind optional choices
  (`why`, `what`, `song`, `poacher`, `pylon`).
- **Momentum:** every accept choice sets the quest going and the `waiting` node repeats only layer A; turn-ins end on
  the reward and hand control back.
- **Voice:** each line uses its card's devices (Achterberg's "Oh! Hello." and printed secrets, Rook's invoices, Zekk's
  ritual count and `[klik-vek]`, Auntie's ellipses and wrong proverb, Rill's deflation, Ink's colours, Prism's pitch).
- **Human truth:** Achterberg's "…Everyone could find me."; Auntie's "Nobody is cold tonight"; Prism hearing the holes
  more than the notes; Ink refusing to count selectively.
- **Economy:** the longest page is 50 words or fewer and the longest node is under 600 characters; Zekk's count is the
  one long scene, and it is the joke.
- **Interactivity:** both route choices are offered in the giver's own words (ledgers or chase; mediate or stake); the
  Rook transmission scores 2 because it is a call with one real question.
- **Clarity:** every place has a direction from the data; the permit need is stated where the player chooses the route.
  4.4 and 6.6 score 3 because they depend on C2 placing the hauler and cases where the words say.
- **Continuity:** callbacks checked in data (the one-day filing, the scarf, the Choir paying twice, the shoals, the
  whispering hunters); Prism's chapter 8 line is not spent.
- **Delivery:** pages break where the subject changes; ellipses only for Auntie and the two held moments (Achterberg's
  realisation, Prism's "Listen").
- **Distinctiveness:** a fraud solved by a lot stamp, a dispute settled by clocks, a race that forgives, a song with a
  gap, a survey where nothing dies, a scale with holes: no two quests share a shape.

No hard failure: no essential fact missing, no broken path known (see "For C2" for the guards), no spoiler, no
truncated text. Mean across the batch 3.4; nothing under 2.

## Pass checklist (skill)

| Item | Result |
|---|---|
| Load cards | Done: every speaker has a card (no new speaker, plan §6.2); species cards read. |
| Scene packet and context verified | Done: see "Context verified"; two data gaps found and handed to C2 (the permit during 4.3; no spore ray in the Nursery). |
| Purpose and layer A per scene | Done: the architecture table. |
| Jokes listed | Done: 51, by scene. |
| Diagnosis with codes | Done: T23, T17, state fit, continuity, reuse; the rest of the watchlist clean. |
| Surgical revision with kept lines | Done: six lines changed, everything else word for word; jokes kept 51, added 1, cut 0. |
| Automated release check | Done: the one-off script (dashes, `[[ ]]`, 50-word pages, 600 characters, voice ids, speakers and expressions, links, mission limits and HUD shorts, spoiler terms), with a negative run. The repository's own tests run when C2 wires the JSON. |
| Ids and links untouched | Done: plan §9 ids exact; new ids listed; no content file edited. |
| Per-scene rubric with evidence | Done: mean 3.4, nothing under 2. |
| Fit in the real box | Partly: page and character limits checked by the game's own functions; not seen on a phone screen, because nothing is wired yet (C2's `qa:capture`). |
| Owner review | Not yet: every line is candidate. |

## For C2 when wiring

1. **The permit during 4.3.** The ledger route needs Helix alloy, which Helix Gate sells only to permit holders or
   Trusted customers; most players get the permit from 4.3's rewards. During 4.3 the chase route is the only open one
   for most players. The lines say so honestly. If the lead would rather 4.4 unlock after 4.3, change its `requires`
   to `mission.ch4.crownbreaker` (a plan change; not made here).
2. **The ledger route's first objective.** A player may already carry ten Helix plates. Either make the objective
   "have 10 alloy plates in the hold" (Achterberg's `stamp` choice needs the cargo anyway) or keep a purchase objective
   and accept that a carried stack must be topped up by buying.
3. **No spore ray in the Nursery.** The `follow` stage scans a spore ray, and the Nursery today has none
   (`content/fauna.json`). Add a ray, or a ray with its school, at the grazing floor (east of the Accord buffer), and put
   the "spawns" reach point (radius 300) where the school stops.
4. **Placement.** The directions in the words are the placements: the hauler north of Crossing Customs by the Toll
   Tailings; Clean Receipt behind the Toll Scree; the pods in the Rime Veil, by the Xenon Drifts and in the Plume; the
   fragments past Brief Optimism, by the lost Choir buoy and in the Glitter Wake; the specimen cases by the toppled
   pylon. If any must move, change the direction words with it.
5. **Guards against a flag set before acceptance.** Give every new quest landmark `showWith: side.<key>.lead` so it
   cannot be salvaged or scanned before the offer. The dialogues also guard: every `records` choice sets
   `side.empty-convoy.accepted`; Zekk's and Rill's offers have an "already done" choice behind the scan flags; the
   third filing is an existing landmark that 4.1 players may have scanned already.
6. **Effects the words assume.** `inspect` stage effects send `dialogue.rook.empty-convoy-records`; the `in-time` route
   sends `dialogue.auntie-ool.cold-storage-home` and pays 8,000; the late route pays 3,000; the `follow` stage sets
   `side.nursery-song.followed`; `encounter.empty-convoy-buyers` may be re-offered from the `chase` node, so the effect
   must be harmless on an active encounter.
7. **Rewards the words name.** Two Flags: 40 alloy plates, 20 circuits, 4 arc coils to the first claim. Long Tail: 2,000
   Cr and 30 xenon gas to the first claim. Cold Storage: the Crystal damper to the locker. Nursery: 5,000 Cr and
   adaptive plating. Collector's Eye: 6,000 Cr and the Collector's eye. The words say "your first claim's storage" and
   "your locker" because that is where `giveStorage` and `giveModule` put them.
8. **Spoiler reading.** Every contact dialogue here passes as chapter 1 already, so B1's extension changes nothing for
   these files.
