# Writing pass: chapters 7 and 8, the endings and the finale, 2026-12-23 (candidate, to the owner)

Ticket **T4 M8-WORDS** of the build plan `docs/design/campaign-ch7-8-2026-12.md` (§5.3), branch `m8-words`. Owner,
2026-12-23: "keep going, finish it". Writing only: no game code, no content JSON. Every line below is **candidate**
until the owner reads it; nothing is wired or rendered. T6 (M8-CAMPAIGN-BUILD) copies each line into its slot by id,
after the owner has read these words and the Archivist-7 card (`narrative/style/character-voices.md`, marked "TO THE
OWNER"). Cards for the eight new places: `docs/design/living-world/places/{charter-ring,siege-line,den,forge-graveyard,
gatewatch,broken-gate,archive,heart-chamber}.md`. Canon: M7 and M8 are PROPOSED rows in
`docs/design/living-world/CANON_LEDGER.md`. Script check: a one-off TypeScript check run with
`node` against this file (kept outside the repository, so no unlinted code is added; what it checks and its output are
in "Release check" below; T6's content tests repeat the same rules once the lines are in `content/`).

## How to read this file (for the wiring agent)

- **Dialogues.** One block per dialogue, headed by its id and its file (`content/dialogues/<id without "dialogue.",
  dots as dashes>.json`, the existing pattern). Then `start`, `repeat` and `entries` in order (first match wins,
  `src/domain/missions.ts` `entryNode`). Each node is a heading `` #### `node` · Speaker · expression · voice … `` and a
  fenced `line` block: the fence holds the node's `text` exactly. A new line in the fence is `\n`; a blank line is a new
  page (`\n\n`). Voice clip ids follow the format `<file stem>.<node>`, then `.p2`, `.p3` for later pages: one clip per
  page, as the loader checks. Under each node, a choice table: id, text, `next`, and the effects and requirements the
  plan names (§2, §5.1). Speaker names are exactly those in `content/portraits.json` (plus "Archivist-7", whose portrait
  T3 adds). Expressions are from each speaker's list there.
- **Missions.** One table per mission: slot, text, short. Limits held (loader): title 40, summary 320 characters and 50
  words, stage 120, objective and route text 90, objective short 24, route short 12, reward text 160, requirement text
  120. No markup and no line breaks on mission surfaces.
- **Ambience.** One table per place in the `content/ambience.json` format (`docs/design/living-world/AMBIENCE_FORMAT.md`):
  id, kind, where, title or source, lines (`role: text`, lines joined by " / "), gate. Every entry is text only
  (CANON_LEDGER C8). Ids are `ambience.<place>.<name>`.
- **Gate tags** like `{gate: m7}` on headings are for the script, not for content. `c1`: no spoiler term at all (contact
  dialogues, the finale and anything the current spoiler test reads as chapter 1). `c7`: chapter 7 before the relay's
  log. `m7`: at or after reveal point M7 (`relay.read`). `c8`: chapter 8 before the Archive. `arc`: after
  `archive.authenticated`, before `heart.provenance`. `m8`: at or after reveal point M8 (`heart.provenance`).

## Architecture (bible III.3, the scene packet; skill pass 1)

**What these words are for.** Chapter 7 makes the four sides' claims on the Heart into a war the player can end with or
without a shot, and turns the mystery from "the machines answer the captain" into "the Heart tried to hold everything
still, and that is what broke". Chapter 8 repairs the last gate, reveals the history in two steps (the seeding at the
Archive, the ancestry at the Heart, never both at once: Creative Directions §9) and hands the player a decision none of
the cast can rank. The finale gives the work back to the player: their first rock, their fleet, their numbers, and Mara.

**The single required fact per scene (layer A)** is in each mission's objective texts and in one line of each giver's
dialogue: where to go, what to bring, how many. Everything else is B to E and can be skipped. The clue lines (M7, the
seeding, M8) are layer D: nothing in play depends on them, and each is told once on every route (plan D6, §2).

**Context verified in data and code** (each fact used in a line was checked):
- Resource names on screen: `resource.shield-coil` is called **Arc coil** (`content/resources.json`), so the war chest is
  written "8 arc coils" and `[[ARC COILS]]`, not "shield coils". Alloy plates, power cores, relic cores and circuits keep
  their names. Phase matrices, exotic matter, capital sections and the exotic cutter use the plan's names (§3.5; T2 and T3
  create them).
- Hull names and kinds: Hammerhead (Union industrial cutter), Bastion (Helix defence frigate), Chimera (Ragline monster
  hunter, ram prow), Nomad (Vela expedition cruiser), Forge Ark (Union mobile factory), Leviathan (Helix battlecruiser),
  Mothership (Tessel carrier with rows of launch bays), Worldbreaker (Union excavation capital), Dominion (Helix
  dreadnought, central citadel) (`content/hulls.json`).
- A module reward goes to the module locker, not the hold (`giveModule` in `src/domain/missions.ts`); Mara already calls
  it "your locker" (`dialogue.mara.prize`).
- Box limits: `src/content/load.ts` (node text 600, choices 4 per node, choice text 120, entries 8, banner 28 in capitals
  with no colon, telegraph 70, chip shorts as `tests/unit/hud-text.test.ts` reads them: capital first, no closing stop,
  five words at most). Pages 50 words (`lintNarrativeText`, `src/application/text-layout.ts`).
- The spoiler test (`tests/unit/spoiler-gates.test.ts`) reads every **contact** dialogue as chapter 1 (only dialogues a
  mission names get a later chapter), and `content/finale.json` as chapter 1. So contact dialogues, the council (opened
  by a dialogue choice, not a mission) and the finale hold **no** spoiler term at all, whatever their chapter. The terms
  appear only in the transmissions and clue lines that missions name at or after their reveal point. "Manuscript" appears
  nowhere: the test holds it to clue M3 alone, so the comparison says "the old text from the Armada" (M5's words).
- Positions and directions in objective texts come from the plan's drafts (§3.2, §3.3: negative y is north, as in every
  built sector). T2 and T3 own the real coordinates; T6 checks each direction against the built sector before wiring
  (release check).
- Cast continuity: Dory's chapter 2 meeting may have ended with the rescue or with the pod taken (`dory.rescued`), so her
  line names the meeting, not the outcome. Auntie Ool's "four hundred and twelve" is how she addresses the player in
  every later node whatever the first meeting (`dialogue.auntie-ool.procession-watch`). Sorrel's brass stamp, Kade's
  Symmetry account and lifeboats, Varga's coffee machine, Rook's short notes, Zekk's "all three arms" and "signed the
  second part first", Vess's garden and "mind the price", Rill's "still not famous": callbacks, one each.

**Structure the words need (two new flags, recorded in DECISIONS for the lead; plan §5.1 allows it):**
1. **`war.pledged`**, set by each of the four pledge choices beside `pledge.<side>`. With it, each pledge speaker's
   dialogue needs two "already pledged" entries (`pledge.<own>` and `war.pledged`) instead of four, and Zekk's filing
   node has one key. Without it, Ivo's and Zekk's dialogues need 10 and 14 entries; the loader allows 8.
2. **`siege.standoff-over`**, set by the 7.3 `standoff` stage's own effects (every route passes it once). Zekk's debrief
   node opens on it; the alternative, the three `siege.by-*` flags, costs three entries Zekk does not have.
   Neither flag changes an objective, a reward or a route.

Two more things the wiring needs that the plan does not list: a PIP news line as the Guardian's stage closes ("the same
words from PIP on both routes", plan §2.5), proposed as constant `GUARDIAN_NEWS` with voice id `pipnews.heart-guardian`;
and one voice clip for PIP's finale line, proposed `finale.pip-first-asteroid`.

**Voices loaded** (cards): PIP, the translator (absent on purpose: no alien speech needs translating here), Mara, Ivo,
Kade, Zekk, Brrk, Auntie Ool (`character-voices.md`); Rook, Sorrel, Vess, Varga (`cards-factions.md`); Quill, Rill,
Prism-Under-Rain, Dory (`cards-reach.md`); the Klykk table (`cards-klykk.md`); **Archivist-7, new, to the owner**. Each
speaker's chapter 1 to 6 dialogue was read in `content/dialogues/` before their lines were written. No other new
speaker: ambient roles are unnamed, as the format requires.

---

## Lines, chapter 7: The War of Claims

<!-- check: dialogues -->

Choice effects and requirements are written in short form: `flag x` (set flag x), `takeCargo r n`, `pay n`,
`rep faction +n`, `wing join id`, `convoy start id`, `encounter …`, `contractHull plan`, `blueprint plan`,
`voucher …`, `transmission id`. A requirement is `needs cargo r n`, `needs credits n`, `needs berth`, `needs flag x
"text"` or `needs standing f min n "text"`; the quoted text is the locked line the player reads (flag and standing
requirements only carry one; the loader words cargo, credits and berth itself). Exact effect shapes are the plan's
(§2, §5.1).

### `dialogue.zekk.vote-call` {gate: c7}

Transmission, sent by 7.1's start effects. File `zekk-vote-call.json` · start `call` · repeat `null` · no entries.

#### `call` · Zekk-of-Nine · pleased · voice `zekk-vote-call.call`, `zekk-vote-call.call.p2`
```line
Zekk-of-Nine, arbiter of the Mutual, on every open channel in the Reach, and several that are closed.
The Silent Vault's chart is out. Everyone with a ship has read it.

Four fleets want the last gate. They are parked at the Siege Line, an arm's length apart.
The Mutual has called a vote of captains at the Charter Ring. I chair it, because nobody trusts anyone else to count.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | On my way. | null | |
| `why` | Why do they want me there? | `why` | |

#### `why` · Zekk-of-Nine · neutral · voice `zekk-vote-call.why`
```line
Because you opened the Vault, and a vote of captains counts ships, and you have several.
Also, a captain with no flag yet is the most beautiful thing at any vote. Every side wants to owe you first.
Red Meridian's lane is on the east side of Ore Crown.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | On my way. | null | |

### `dialogue.zekk.charter-ring` {gate: c1}

Contact `contact.zekk-charter`. File `zekk-charter-ring.json` · start `open` · repeat `null`.

| # | flag | node |
|---|---|---|
| 1 | `reach.decided` | `after` |
| 2 | `reach.council-heard` | `council-done` |
| 3 | `heart.recovery-plan` | `council` |
| 4 | `siege.debrief` | `terminus` |
| 5 | `siege.standoff-over` (new, set by 7.3's `standoff` stage) | `debrief` |
| 6 | `siege.begun` | `siege` |
| 7 | `war.pledge-filed` | `filed` |
| 8 | `war.pledged` (new, set by every pledge choice) | `file` |

#### `open` · Zekk-of-Nine · pleased · voice `zekk-charter-ring.open`, `zekk-charter-ring.open.p2`
```line
Zekk-of-Nine, in the chair. Welcome to the Charter Ring: four fleets, one table, and a Klykk to count the votes.
Every side has filed a claim to the Heart. Every side has also filed a claim against every other side.

The vote is sitting now. Hear the claims. Then pledge your hold to one of them.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `hear` | Hear the vote. | `vote-ivo` | |
| `rules` | How does a vote of captains work? | `rules` | |
| `bye` | Later, Zekk. | null | |

#### `rules` · Zekk-of-Nine · neutral · voice `zekk-charter-ring.rules`, `zekk-charter-ring.rules.p2`
```line
A captain pledges to a side and pays into its war chest. Then the pledge is filed with me, and it binds, on all three arms.

The chest is 40 [[ALLOY PLATES]], sold at your side's port, and 8 [[ARC COILS]], handed over when you pledge.
One captain, one pledge. The Mutual does not do refunds. It does not know the word.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `hear` | Then let me hear the vote. | `vote-ivo` | |
| `bye` | Understood. | null | |

#### `vote-ivo` · Ivo Serrat · neutral · voice `zekk-charter-ring.vote-ivo`
```line
Ivo, for the Belt Union.
The people who reopened this frontier did it in hulls I patched together. They should have rights to what they found: lanes, berths, a fair share of the work.
Pledge at the Long Slip. The chest goes to Crown Watch.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `listen` | (Listen.) | `vote-rook` | |

#### `vote-rook` · Director Sable Rook · cold · voice `zekk-charter-ring.vote-rook`
```line
Director Rook, for the Consortium.
A gate is infrastructure. When it fails, someone must answer for it, and keep answering. Helix has done that for every lane in Kepler.
Dependable is less romantic than rights. It also works.
Pledge at my war table. The chest goes to Helix Gate.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `listen` | (Listen.) | `vote-kade` | |

#### `vote-kade` · Captain Kade · stern · voice `zekk-charter-ring.vote-kade`, `zekk-charter-ring.vote-kade.p2`
```line
Kade, for the Red Wake.
Everyone at this table wants to own the Heart so they can tax whoever uses it. I want a share nobody can tax.

Pledge at the Den. The chest stays at the Den.
Of course it does.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `listen` | (Listen.) | `vote-sorrel` | |

#### `vote-sorrel` · Sorrel Vane · neutral · voice `zekk-charter-ring.vote-sorrel`
```line
Sorrel Vane, harbourmaster, for the Freeport Compact's charter captains.
We want commerce that stops at no toll. Any toll. Mine included, and I collect them.
Pledge at the Ring's harbour desk. The chest stays here. I have a stamp ready.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `listen` | (Listen.) | `vote-pip` | |

#### `vote-pip` · PIP · thinking · voice `zekk-charter-ring.vote-pip`
```line
Four claims. I have filed them side by side.
Three of them are the plans from the survey camp at Ore Crown: public works, a licensed network, salvage tonnage. With guns now.
The fourth wants no tolls at all.
None of the three plans was ever carried out.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `listen` | (Listen.) | `vote-close` | |

#### `vote-close` · Zekk-of-Nine · solemn · voice `zekk-charter-ring.vote-close`
```line
The claims are entered. The vote stays open until someone wins a war, which is how votes of captains usually close.
Pledge where you like, captain. Then come back to me and file it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | I'll pledge. | null | `flag war.vote-heard` |
| `advice` | Who would you pledge to? | `advice` | `flag war.vote-heard` |

#### `advice` · Zekk-of-Nine · neutral · voice `zekk-charter-ring.advice`
```line
I am the chair. The chair has no side, only a ledger.
Off the ledger: whichever side you pick, the other three will still trade with you. The Mutual wrote that into the vote. Nobody loses standing for a pledge.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Good to know. | null | |

#### `file` · Zekk-of-Nine · pleased · voice `zekk-charter-ring.file`
```line
[klik-vek]. A pledge. I will file it, on all three arms.
A filed pledge binds. The Mutual holds your deed to the tungsten shelf until your side's war chest lands at its port.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `file` | File my pledge. | `filed` | `flag war.pledge-filed` |
| `chest` | Where does the war chest go? | `chest` | |

#### `chest` · Zekk-of-Nine · neutral · voice `zekk-charter-ring.chest`
```line
To your side's port. Crown Watch for the Union. Helix Gate for Helix. The Den for the Wake. This harbour for the charter.
40 [[ALLOY PLATES]], sold on the market there. The port knows who it is for.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `file` | File my pledge. | `filed` | `flag war.pledge-filed` |

#### `filed` · Zekk-of-Nine · neutral · voice `zekk-charter-ring.filed`
```line
Filed. Ninth ledger, third column, between a berth dispute and a debt of honour older than this Ring.
When your side's chest has landed, the shelf in the Forge Graveyard is yours, and so is a third claim.
After that, Ivo wants you at the Long Slip.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thanks, Zekk. | null | |

#### `siege` · Zekk-of-Nine · solemn · voice `zekk-charter-ring.siege`
```line
The war has started without the vote, which is rude.
Muster with the side you pledged to; they will send ships to fly with you. Then the line relay, Lantern Row and the flagships, in whatever order keeps you alive.
I am keeping count.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Count well. | null | |

#### `debrief` · Zekk-of-Nine · pleased · voice `zekk-charter-ring.debrief`, `zekk-charter-ring.debrief.p2`
```line
The flagship is out of the standoff. Lantern Row is clear. The relay's log is in your registry.
Three things I could not have arranged with a vote.

Report, captain. The Mutual pays for the end of a war in coordinates.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `report` | Reporting. | `coordinates` | `flag siege.debrief` |

#### `coordinates` · Zekk-of-Nine · solemn · voice `zekk-charter-ring.coordinates`
```line
Terminus. The final gate. Its coordinates were in the relay's last entries, and now they are in your registry.
Every side will follow you there. Go first.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Going first. | null | |

#### `terminus` · Zekk-of-Nine · neutral · voice `zekk-charter-ring.terminus`
```line
[klik-vek]. The arbiter of a finished war. It is like owning a very good chair in an empty hall.
Auntie Ool has gone ahead to Terminus with the Choir. The sides are rebuilding their fleets and their excuses.
When there is something to decide, it will be decided here.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Keep the chair warm. | null | |

#### `council` · Zekk-of-Nine · solemn · voice `zekk-charter-ring.council`, `zekk-charter-ring.council.p2`
```line
Captain. The Heart is stable, and its recovery plan is in your hands. Every side has noticed both.

They are back at this table: Ivo, Director Rook and Dr. Quill, each with an opinion and none with the plan.
Hear them. Then decide at the Heart. You hold it. The decision is yours.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `hear` | Open the council. | null | `transmission dialogue.reach.council` |
| `bye` | Not yet. | null | |

#### `council-done` · Zekk-of-Nine · neutral · voice `zekk-charter-ring.council-done`
```line
The council has spoken, at length, in three directions. I counted the words. Director Rook wins on number.
The decision is at the Heart. Archivist-7 will lay out the choices, and PIP will be with you.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `again` | Let me hear them again. | null | `transmission dialogue.reach.council` |
| `bye` | To the Heart, then. | null | |

#### `after` · Zekk-of-Nine · pleased · voice `zekk-charter-ring.after`
```line
Decided. The ninth ledger has a new column, and your name heads it.
Whatever you chose, the sides will argue about it at this table for a very long time. That is what the Ring is for.
Come and listen whenever you like. The chair is comfortable.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | I'll visit. | null | |

### `dialogue.ivo.long-slip` {gate: c1}

Contact `contact.ivo-slip`. File `ivo-long-slip.json` · start `meet` · repeat `null`.

| # | flag | node |
|---|---|---|
| 1 | `unlock.terminus` | `after-war` |
| 2 | `siege.begun` | `siege` |
| 3 | `capital.sections-landed` | `landed` |
| 4 | `capital.forge-ark` | `promise-forge-ark` |
| 5 | `capital.leviathan` | `promise-leviathan` |
| 6 | `capital.mothership` | `promise-mothership` |
| 7 | `capital.worldbreaker` | `promise-worldbreaker` |
| 8 | `war.pledged` | `pledged` |

#### `meet` · Ivo Serrat · pleased · voice `ivo-long-slip.meet`, `ivo-long-slip.meet.p2`
```line
Ivo. Welcome to the Long Slip, the only capital berth this side of Helix Gate, and the only one with a kettle.
The Union's case is simple. Miners and haulers reopened this frontier. When the Heart's lanes open, they shouldn't be paying rent on them.

Pledge with us and the Union flies with you. The chest is 40 [[ALLOY PLATES]] sold at Crown Watch, and 8 [[ARC COILS]] to me, now.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `pledge` | I pledge to the Union. (8 arc coils) | `pledge-union` | needs cargo `resource.shield-coil` 8 · `takeCargo resource.shield-coil 8` · `flag pledge.union` · `flag war.pledged` · `rep faction.belt-union +15` |
| `slip` | What's the Long Slip? | `slip` | |
| `bye` | I'm still listening. | null | |

#### `slip` · Ivo Serrat · neutral · voice `ivo-long-slip.slip`
```line
A capital berth the Mutual leases to the Union, by the hour, at Klykk rates.
Every side wants capitals for this war. I can build them, if somebody commits.
Come back when the vote's done. I'll have an offer.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `back` | And the Union's case? | `meet` | |
| `bye` | I'll come back. | null | |

#### `pledge-union` · Ivo Serrat · pleased · voice `ivo-long-slip.pledge-union`
```line
Done. You're Union, for the duration, which in a war is either very short or very long.
Sell the 40 [[ALLOY PLATES]] at Crown Watch and the chest is paid. Then file with Zekk. He'll want it in triplicate. He'll accept it once.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Crown Watch, then Zekk. | null | |

#### `pledged` · Ivo Serrat · neutral · voice `ivo-long-slip.pledged`
```line
Ivo. Pledged, I hear. Union or not, the Long Slip builds for paying customers, and the Union never holds a grudge longer than a shift.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `capital` | About that capital. | `offer` | needs flag `capital.offered` "Finish the vote first: Ivo makes his offer after it" |
| `bye` | Just saying hello. | null | |

#### `offer` · Ivo Serrat · pleased · voice `ivo-long-slip.offer`
```line
Here's the promise. The Union backs one capital for a pledged captain, whatever the side.
Long Slip capital promise: sixty per cent of the parts and all the assembly.
Four plans on my board. Two that work, two that fight.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `works` | Show me the ones that work. | `pick-works` | |
| `fights` | Show me the ones that fight. | `pick-fights` | |
| `later` | I'll think about it. | null | |

#### `pick-works` · Ivo Serrat · neutral · voice `ivo-long-slip.pick-works`
```line
The Forge Ark: refinery towers, smelters and a fabrication bay on a flying deck. Your industry, wherever you park it.
The Worldbreaker: an excavation capital. It picks up asteroids and takes them apart. Loudly.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `forge-ark` | The Forge Ark. | `promise-forge-ark` | `blueprint plan.hull.union.forge-ark` · `voucher voucher.capital-promise` (class C, parts 600, assembly 1000, text "Long Slip capital promise: 60% of the parts and all the assembly") · `flag capital.forge-ark` · `flag capital.chosen` |
| `worldbreaker` | The Worldbreaker. | `promise-worldbreaker` | `blueprint plan.hull.union.worldbreaker` · the same voucher · `flag capital.worldbreaker` · `flag capital.chosen` |
| `back` | Show me the others. | `pick-fights` | |

#### `pick-fights` · Ivo Serrat · neutral · voice `ivo-long-slip.pick-fights`
```line
The Leviathan: a Helix battlecruiser, eight gun mounts on stepped decks. Every side will want to borrow it.
The Mothership: a Tessel carrier with rows of launch bays. You don't fight. Your drones do.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `leviathan` | The Leviathan. | `promise-leviathan` | `blueprint plan.hull.helix.leviathan` · the same voucher · `flag capital.leviathan` · `flag capital.chosen` |
| `mothership` | The Mothership. | `promise-mothership` | `blueprint plan.hull.tessel.mothership` · the same voucher · `flag capital.mothership` · `flag capital.chosen` |
| `back` | Show me the others. | `pick-works` | |

The four `promise-<hull>` nodes share one text with the hull's name changed; each needs its own clip.

#### `promise-forge-ark` · Ivo Serrat · neutral · voice `ivo-long-slip.promise-forge-ark`, `ivo-long-slip.promise-forge-ark.p2`
```line
Ivo. Your Forge Ark, four ways.
Build it at your own [[SHIPYARD]]: the voucher pays sixty per cent of the parts and all the assembly.
Or haul 30 [[CAPITAL SECTIONS]] from Helix Gate to me, and the Long Slip does the rest.

Or buy shares in a contracted one from Brrk-of-Seven, here at the Ring.
Or tow a wreck out of the Forge Graveyard and restore it. Vess Nine knows which is which. That way the voucher stays unspent, for later.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `sections` | I have the 30 sections. | `landed` | needs cargo `resource.capital-section` 30 · needs berth · `takeCargo resource.capital-section 30` · `contractHull plan.hull.union.forge-ark` (fee 0, at `station.red-meridian.charter-ring`) · `flag capital.sections-landed` |
| `bye` | Working on it. | null | |

#### `promise-leviathan` · Ivo Serrat · neutral · voice `ivo-long-slip.promise-leviathan`, `ivo-long-slip.promise-leviathan.p2`
```line
Ivo. Your Leviathan, four ways.
Build it at your own [[SHIPYARD]]: the voucher pays sixty per cent of the parts and all the assembly.
Or haul 30 [[CAPITAL SECTIONS]] from Helix Gate to me, and the Long Slip does the rest.

Or buy shares in a contracted one from Brrk-of-Seven, here at the Ring.
Or tow a wreck out of the Forge Graveyard and restore it. Vess Nine knows which is which. That way the voucher stays unspent, for later.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `sections` | I have the 30 sections. | `landed` | as `promise-forge-ark`, with `contractHull plan.hull.helix.leviathan` |
| `bye` | Working on it. | null | |

#### `promise-mothership` · Ivo Serrat · neutral · voice `ivo-long-slip.promise-mothership`, `ivo-long-slip.promise-mothership.p2`
```line
Ivo. Your Mothership, four ways.
Build it at your own [[SHIPYARD]]: the voucher pays sixty per cent of the parts and all the assembly.
Or haul 30 [[CAPITAL SECTIONS]] from Helix Gate to me, and the Long Slip does the rest.

Or buy shares in a contracted one from Brrk-of-Seven, here at the Ring.
Or tow a wreck out of the Forge Graveyard and restore it. Vess Nine knows which is which. That way the voucher stays unspent, for later.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `sections` | I have the 30 sections. | `landed` | as `promise-forge-ark`, with `contractHull plan.hull.tessel.mothership` |
| `bye` | Working on it. | null | |

#### `promise-worldbreaker` · Ivo Serrat · neutral · voice `ivo-long-slip.promise-worldbreaker`, `ivo-long-slip.promise-worldbreaker.p2`
```line
Ivo. Your Worldbreaker, four ways.
Build it at your own [[SHIPYARD]]: the voucher pays sixty per cent of the parts and all the assembly.
Or haul 30 [[CAPITAL SECTIONS]] from Helix Gate to me, and the Long Slip does the rest.

Or buy shares in a contracted one from Brrk-of-Seven, here at the Ring.
Or tow a wreck out of the Forge Graveyard and restore it. Vess Nine knows which is which. That way the voucher stays unspent, for later.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `sections` | I have the 30 sections. | `landed` | as `promise-forge-ark`, with `contractHull plan.hull.union.worldbreaker` |
| `bye` | Working on it. | null | |

#### `landed` · Ivo Serrat · pleased · voice `ivo-long-slip.landed`
```line
Thirty sections, one plan, one very loud berth. The Long Slip is assembling your capital now.
It goes into your [[HANGAR]] here at the Ring when it's done.
Twenty years I've built hulls out of other people's parts. This is the biggest.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thanks, Ivo. | null | |

#### `siege` · Ivo Serrat · stern · voice `ivo-long-slip.siege`
```line
Ivo. The Union has four Hammerheads fuelled, and a claim-guard crew that's been waiting all week to be useful.
If you pledged with us, say the word and they fly with you. If the wing gets knocked about, come back. I'll send it out again.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `muster` | Send the claim guard. | `mustered` | needs flag `pledge.union` "Only for a Union pledge: muster with your own side" · `flag siege.mustered` · `wing join wing.union.claim-guard` |
| `bye` | Not now. | null | |

#### `mustered` · Ivo Serrat · neutral · voice `ivo-long-slip.mustered`
```line
They're on your wing. Bring them home, or at least bring the hulls home. I'll fix what's left.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | I'll bring them home. | null | |

#### `after-war` · Ivo Serrat · pleased · voice `ivo-long-slip.after-war`
```line
Ivo. The war's over, more or less, and the Long Slip has capital orders from all four sides. Nobody wants to be the side without one next time.
Build another and bring it here. I'll give you the Union rate. It's the same rate. I'll say it nicer.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Say it nicer, then. | null | |

### `dialogue.rook.war-table` {gate: c1}

Contact `contact.rook-war-table`. File `rook-war-table.json` · start `meet` · repeat `null`.

| # | flag | node |
|---|---|---|
| 1 | `unlock.terminus` | `after-war` |
| 2 | `relay.read` | `siege-read` |
| 3 | `siege.begun` | `siege` |
| 4 | `pledge.helix` | `pledged-here` |
| 5 | `war.pledged` | `pledged-other` |

#### `meet` · Director Sable Rook · wry · voice `rook-war-table.meet`, `rook-war-table.meet.p2`
```line
Director Rook. The war table: a map, a kettle Ivo has not yet noticed is missing, and a plan.
Helix wants the Heart for one reason. A gate that fails kills whoever is in it. Someone must answer for that, and keep answering.

Pledge to the Consortium and Helix flies with you. The chest is 40 [[ALLOY PLATES]] sold at Helix Gate, and 8 [[ARC COILS]] here.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `pledge` | I pledge to Helix. (8 arc coils) | `pledged-now` | needs cargo `resource.shield-coil` 8 · `takeCargo resource.shield-coil 8` · `flag pledge.helix` · `flag war.pledged` · `rep faction.helix-consortium +15` |
| `answer` | Answer to whom? | `answer` | |
| `bye` | I'm still listening. | null | |

#### `answer` · Director Sable Rook · cold · voice `rook-war-table.answer`
```line
To the people who use the lane. In writing, with a complaints desk and a director who signs.
I signed the Kepler directive. I will sign this one too. That is what answering means: my name on the failure, if it fails.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `back` | And the pledge? | `meet` | |
| `bye` | Noted. | null | |

#### `pledged-now` · Director Sable Rook · pleased · voice `rook-war-table.pledged-now`
```line
Noted, and countersigned. Sell the 40 [[ALLOY PLATES]] at Helix Gate and the chest is paid. Then file with Zekk.
The Consortium's welcome pack is a form. I have filled it in for you.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thank you, Director. | null | |

#### `pledged-here` · Director Sable Rook · neutral · voice `rook-war-table.pledged-here`
```line
Director Rook. Your chest goes to Helix Gate: 40 [[ALLOY PLATES]], on the market there. Then Zekk files the pledge.
I do not chase captains. I send them reminders. This is one.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Reminded. | null | |

#### `pledged-other` · Director Sable Rook · cold · voice `rook-war-table.pledged-other`
```line
Director Rook. You pledged elsewhere. Helix takes note, and nothing else; the Mutual made sure of that.
When your side needs a gate it can trust, my door is the one with the queue.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | I'll remember the queue. | null | |

#### `siege` · Director Sable Rook · cold · voice `rook-war-table.siege`
```line
Director Rook. Three Bastions are waiting on Helix Gate's orders, which means mine.
If you pledged with Helix, the lance flies with you. Lose it and come back. I keep spares.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `muster` | Send the lance. | null | needs flag `pledge.helix` "Only for a Helix pledge: muster with your own side" · `flag siege.mustered` · `wing join wing.helix.lance` |
| `bye` | Not now. | null | |

#### `siege-read` · Director Sable Rook · neutral · voice `rook-war-table.siege-read`, `rook-war-table.siege-read.p2`
```line
Director Rook. I have read the relay's log. Every revision, signed by people who were sure.
If we cannot explain how it failed, we cannot promise it will be safe.

I have written that down. I may need it later, against myself.
The lance is still yours, if you pledged for it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `muster` | Send the lance. | null | as `siege` |
| `bye` | Keep that note. | null | |

#### `after-war` · Director Sable Rook · wry · voice `rook-war-table.after-war`
```line
Director Rook. Helix's position on the Heart has not changed: someone must answer for it. My position on you has. You end things.
The board would like to hire you. I told them you would invoice.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | I would. | null | |

### `dialogue.sorrel.charter` {gate: c1}

Contact `contact.sorrel-charter`. File `sorrel-charter.json` · start `meet` · repeat `null`.

| # | flag | node |
|---|---|---|
| 1 | `unlock.terminus` | `after-war` |
| 2 | `siege.begun` | `siege` |
| 3 | `pledge.charter` | `pledged-here` |
| 4 | `war.pledged` | `pledged-other` |

#### `meet` · Sorrel Vane · neutral · voice `sorrel-charter.meet`, `sorrel-charter.meet.p2`
```line
Sorrel Vane, harbourmaster. The Ring lends me a desk for the charter captains. The brass stamp I brought myself.
The Compact's case: commerce that stops at no toll. The Heart's lanes should be open water, with nobody's hand out.

Pledge to the charter and the free captains fly with you. The chest is 40 [[ALLOY PLATES]] sold here at the Ring, and 8 [[ARC COILS]] to me.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `pledge` | I pledge to the charter. (8 arc coils) | `pledged-now` | needs cargo `resource.shield-coil` 8 · `takeCargo resource.shield-coil 8` · `flag pledge.charter` · `flag war.pledged` · `rep faction.freeport-compact +15` |
| `toll` | You collect tolls. | `toll` | |
| `bye` | I'm still listening. | null | |

#### `toll` · Sorrel Vane · disapproving · voice `sorrel-charter.toll`
```line
Harbour dues. Different word, same stamp.
The Freeport takes its dues to keep the lights on. Whoever owns the Heart could take whatever they liked, for as long as they liked.
I can count, captain.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `back` | And the pledge? | `meet` | |
| `bye` | Fair. | null | |

#### `pledged-now` · Sorrel Vane · excited · voice `sorrel-charter.pledged-now`
```line
Stamped. Hard. The free captains are yours for the duration, and they'll complain the whole way, which is how you know they're loyal.
Sell the 40 [[ALLOY PLATES]] on the Ring's market and the chest is paid. Then file with Zekk.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thanks, Sorrel. | null | |

#### `pledged-here` · Sorrel Vane · neutral · voice `sorrel-charter.pledged-here`
```line
Sorrel Vane. Your chest is 40 [[ALLOY PLATES]], sold on this Ring's market. Then Zekk files the pledge.
The stamp is ready when you are. The stamp is always ready.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Soon. | null | |

#### `pledged-other` · Sorrel Vane · neutral · voice `sorrel-charter.pledged-other`
```line
Sorrel Vane. You pledged elsewhere. The Compact doesn't do grudges; grudges don't pay harbour dues.
The market's open to every flag. Even yours.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Generous. | null | |

#### `siege` · Sorrel Vane · neutral · voice `sorrel-charter.siege`
```line
Sorrel Vane. Four Nomads of free captains, fuelled and arguing.
If you pledged with the charter, they fly with you. Lose them and come back. Free captains are the one thing the Freeport never runs short of.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `muster` | Send the free captains. | null | needs flag `pledge.charter` "Only for a charter pledge: muster with your own side" · `flag siege.mustered` · `wing join wing.charter.free-captains` |
| `bye` | Not now. | null | |

#### `after-war` · Sorrel Vane · excited · voice `sorrel-charter.after-war`
```line
Sorrel Vane. The Ring's harbour has never been so busy, or so full of people blaming each other politely. I'm stamping as fast as I can.
You did well, captain. Don't tell the free captains I said so.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Your secret's safe. | null | |

### `dialogue.kade.den` {gate: c1}

Contact `contact.kade-den`. File `kade-den.json` · start `meet` · repeat `null`.

| # | flag | node |
|---|---|---|
| 1 | `unlock.terminus` | `after-war` |
| 2 | `siege.begun` | `siege` |
| 3 | `pledge.red-wake` | `pledged-here` |
| 4 | `war.pledged` | `pledged-other` |

#### `meet` · Captain Kade · neutral · voice `kade-den.meet`, `kade-den.meet.p2`, `kade-den.meet.p3`
```line
Kade. Welcome to the Den, contractor. House rule: no shooting in the house. Outside the house is a different conversation.

The Red Wake salvaged this frontier before the Union had a form for it. When the Heart opens, I want a share nobody can tax. Not Helix, not the Union, not the Mutual.

Pledge to the Wake and my prize crews fly with you. The chest is 40 [[ALLOY PLATES]] sold here, and 8 [[ARC COILS]] to me.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `pledge` | I pledge to the Red Wake. (8 arc coils) | `pledged-now` | needs cargo `resource.shield-coil` 8 · needs standing `faction.red-wake` min -20 "Kade will not hear a captain who shot his crews this week" · `takeCargo resource.shield-coil 8` · `flag pledge.red-wake` · `flag war.pledged` · `rep faction.red-wake +15` |
| `share` | A share of what, exactly? | `share` | |
| `bye` | I'm still listening. | null | |

#### `share` · Captain Kade · rueful · voice `kade-den.share`
```line
Of whatever comes through the gate. Salvage, cargo, the lanes themselves.
Everyone else will build a toll booth. I will build a dock and charge for parking. There is a difference. I will explain it when you are older.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `back` | And the pledge? | `meet` | |
| `bye` | I'm old enough. | null | |

#### `pledged-now` · Captain Kade · pleased · voice `kade-den.pledged-now`
```line
Then you fly Wake colours for the duration. My crews will remember it, and I remember everything I do not take.
Sell the 40 [[ALLOY PLATES]] on the Den's market and the chest is paid. Then file with the Klykk. He enjoys it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Wake colours it is. | null | |

#### `pledged-here` · Captain Kade · neutral · voice `kade-den.pledged-here`
```line
Contractor. Your chest is 40 [[ALLOY PLATES]], sold on the Den's market. Then the Klykk files it.
I am patient. My crews are not. Do not make them wait for their share.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Soon. | null | |

#### `pledged-other` · Captain Kade · stern · voice `kade-den.pledged-other`
```line
Contractor. You pledged elsewhere. That is business, and the house rule still holds: no shooting in the house.
Outside, my crews will do as they like. Today they would like to trade.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Trade, then. | null | |

#### `siege` · Captain Kade · stern · voice `kade-den.siege`
```line
Kade. Four Chimeras of prize crews, harpoons greased.
If you pledged with the Wake, they fly with you. Lose them and come back. I have a whole row of prizes, and crews who want to earn more.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `muster` | Send the prize crews. | null | needs flag `pledge.red-wake` "Only for a Red Wake pledge: muster with your own side" · `flag siege.mustered` · `wing join wing.red-wake.prize-crews` |
| `bye` | Not now. | null | |

#### `after-war` · Captain Kade · pleased · voice `kade-den.after-war`
```line
Contractor. The war is over and the Den is full: Union, Helix and my crews at one bar, not shooting.
The house rule held. I have put up a plate for it, next to the Crownbreaker's.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | It earned a plate. | null | |

### `dialogue.brrk.capital-shares` {gate: c1}

Contact `contact.brrk-shares`. File `brrk-capital-shares.json` · start `wait` · repeat `null`.

| # | flag | node |
|---|---|---|
| 1 | `capital.shares-bought` | `owner` |
| 2 | `capital.forge-ark` | `shares-forge-ark` |
| 3 | `capital.leviathan` | `shares-leviathan` |
| 4 | `capital.mothership` | `shares-mothership` |
| 5 | `capital.worldbreaker` | `shares-worldbreaker` |

#### `wait` · Brrk-of-Seven · pleased · voice `brrk-capital-shares.wait`
```line
Brrk-of-Seven, Mutual shares! Ivo has not promised you a capital yet. When he does, come back, and I will sell you most of one!
Most is the best part.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | I'll be back. | null | |

The four `shares-<hull>` nodes share one text with the hull's name changed.

#### `shares-forge-ark` · Brrk-of-Seven · pleased · voice `brrk-capital-shares.shares-forge-ark`, `brrk-capital-shares.shares-forge-ark.p2`
```line
Brrk-of-Seven! A Forge Ark, contracted at the Long Slip, in twelve shares. Twelve hundred credits each! Buy all twelve and the hull is YOURS, and the voucher is spent.

Before you ask: each share is one deck. You own all the decks. Nobody else owns any decks. I checked twice, on two arms.
The third arm is for the sandwich.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `buy` | Buy all twelve. (14,400 Cr) | `owner` | needs credits 14,400 · needs berth · `pay 14400` · `contractHull plan.hull.union.forge-ark` (fee 0, at `station.red-meridian.charter-ring`) · `flag capital.shares-bought` |
| `bye` | Not today, Brrk. | null | |

#### `shares-leviathan` · Brrk-of-Seven · pleased · voice `brrk-capital-shares.shares-leviathan`, `brrk-capital-shares.shares-leviathan.p2`
```line
Brrk-of-Seven! A Leviathan, contracted at the Long Slip, in twelve shares. Twelve hundred credits each! Buy all twelve and the hull is YOURS, and the voucher is spent.

Before you ask: each share is one deck. You own all the decks. Nobody else owns any decks. I checked twice, on two arms.
The third arm is for the sandwich.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `buy` | Buy all twelve. (14,400 Cr) | `owner` | as `shares-forge-ark`, with `contractHull plan.hull.helix.leviathan` |
| `bye` | Not today, Brrk. | null | |

#### `shares-mothership` · Brrk-of-Seven · pleased · voice `brrk-capital-shares.shares-mothership`, `brrk-capital-shares.shares-mothership.p2`
```line
Brrk-of-Seven! A Mothership, contracted at the Long Slip, in twelve shares. Twelve hundred credits each! Buy all twelve and the hull is YOURS, and the voucher is spent.

Before you ask: each share is one deck. You own all the decks. Nobody else owns any decks. I checked twice, on two arms.
The third arm is for the sandwich.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `buy` | Buy all twelve. (14,400 Cr) | `owner` | as `shares-forge-ark`, with `contractHull plan.hull.tessel.mothership` |
| `bye` | Not today, Brrk. | null | |

#### `shares-worldbreaker` · Brrk-of-Seven · pleased · voice `brrk-capital-shares.shares-worldbreaker`, `brrk-capital-shares.shares-worldbreaker.p2`
```line
Brrk-of-Seven! A Worldbreaker, contracted at the Long Slip, in twelve shares. Twelve hundred credits each! Buy all twelve and the hull is YOURS, and the voucher is spent.

Before you ask: each share is one deck. You own all the decks. Nobody else owns any decks. I checked twice, on two arms.
The third arm is for the sandwich.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `buy` | Buy all twelve. (14,400 Cr) | `owner` | as `shares-forge-ark`, with `contractHull plan.hull.union.worldbreaker` |
| `bye` | Not today, Brrk. | null | |

#### `owner` · Brrk-of-Seven · pleased · voice `brrk-capital-shares.owner`
```line
The owner of twelve shares! The Mutual has entered you as the whole of a capital, which is the best thing to be the whole of.
The Long Slip is assembling it now. The sandwich is on me. You have earned a whole one.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thanks, Brrk. | null | |

### `dialogue.vess.graveyard` {gate: c1}

Contact `contact.vess-graveyard`. File `vess-graveyard.json` · start `meet` · repeat `null` · no entries. Positions of the
wrecks are T2's: Vess names the hulls, never where they lie.

#### `meet` · Vess Nine · neutral · voice `vess-graveyard.meet`, `vess-graveyard.meet.p2`
```line
Vess Nine. Do not mind the size of the ship; mind the four capitals behind it. Nobody paid for their last refit, so they came here.

Tow one to the Charter Ring and restore it in a [[SHIPYARD]]. The Mutual tug charges four thousand. The hulls are at about half, which is better than it sounds.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `which` | Which wreck is which? | `which` | |
| `garden` | How's the garden? | `garden` | |
| `bye` | Just looking. | null | |

#### `which` · Vess Nine · neutral · voice `vess-graveyard.which`
```line
The Unfinished Promise is a Forge Ark. Final Word, a Leviathan. Long Memory, a Mothership. Open Hand, a Worldbreaker.
Captains name their ships for what they meant to do. Then the ships come here, still meaning it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `garden` | How's the garden? | `garden` | |
| `bye` | Thanks, Vess. | null | |

#### `garden` · Vess Nine · fond · voice `vess-graveyard.garden`
```line
Eleven trays, and a twelfth now: a moss off the tungsten shelf out there. It grows about a hair a year.
If you claim the shelf, do not mine the moss. It took longer to grow than your ship took to build.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `which` | Which wreck is which? | `which` | |
| `bye` | I'll leave the moss. | null | |

### `dialogue.mara.war-of-claims` {gate: c1}

Contact `contact.mara-meridian` (appears with `capital.chosen`, leaves with `unlock.terminus`). File
`mara-war-of-claims.json` · start `brief` · repeat `null`.

| # | flag | node |
|---|---|---|
| 1 | `siege.begun` | `siege` |

#### `brief` · Mara Venn · neutral · voice `mara-war-of-claims.brief`, `mara-war-of-claims.brief.p2`
```line
Venn. Saw your capital on Ivo's board, Kestrel. Big. Expensive. Very you.
You have people counting on you now. That's different from having ships.

A capital takes orders like any ship in your fleet: open the [[HANGAR]], pick it, give it a job.
And the command center plan Zekk paid you with lets you run more ships at once. Build it on a claim.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Understood. | null | |
| `side` | Whose side are you on? | `side` | |

#### `side` · Mara Venn · wary · voice `mara-war-of-claims.side`
```line
Mine. I don't pledge. I haul for whoever pays on time, and this week that's all four.
When it's over, I'd like there to still be a Reach to haul in. That's my side.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Good side. | null | |

#### `siege` · Mara Venn · neutral · voice `mara-war-of-claims.siege`
```line
Venn. Your side's mustering, and I'm hauling soup to Lantern Row because somebody has to.
If you want a second opinion: Dory Kask's on the Row. Three haulers, no escort.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | I'll find her. | null | |

### `dialogue.pip.chapter-seven-one` {gate: c7}

Transmission, 7.1's reward. File `pip-chapter-seven-one.json` · start `note` · repeat `null`.

#### `note` · PIP · neutral · voice `pip-chapter-seven-one.note`, `pip-chapter-seven-one.note.p2`
```line
The vote of captains: logged. 20,000 Cr.
The command center plan is in your registry. A third claim is on your charter: the tungsten shelf in the Forge Graveyard, south-east of the Siege Line.

Your pledge is filed with the Mutual. I filed a copy with myself.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Thanks, PIP. | null | |
| `good` | Was that a good vote, PIP? | `good` | |

#### `good` · PIP · pleased · voice `pip-chapter-seven-one.good`
```line
You listened to four speeches without leaving. Statistically, that is the hardest part of any vote.
Then you picked a side and paid for it.
I am keeping this one.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Keep it. | null | |

### `dialogue.pip.chapter-seven-two` {gate: c7}

Transmission, 7.2's reward. File `pip-chapter-seven-two.json` · start `note` · repeat `null`.

#### `note` · PIP · neutral · voice `pip-chapter-seven-two.note`, `pip-chapter-seven-two.note.p2`
```line
Shipwright's promise: kept. 22,000 Cr.
The command center's materials: 40 [[ALLOY PLATES]] and 6 [[POWER CORES]], in your colony's storage where there was room and your [[HOLD]] where there was not.

Your capital is yours. Its maintenance history begins today. I have opened a page.
It is a large page.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Thanks, PIP. | null | |
| `good` | Was that a good promise, PIP? | `good` | |

#### `good` · PIP · pleased · voice `pip-chapter-seven-two.good`
```line
A capital hull, and you gave it its first order before you had finished admiring it. Mostly before.
I am keeping this one too.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Keep it. | null | |

### `dialogue.zekk.siege-call` {gate: c7}

Transmission, 7.3's start (the `muster` stage: no total-control words). File `zekk-siege-call.json` · start `call` ·
repeat `null`.

#### `call` · Zekk-of-Nine · solemn · voice `zekk-siege-call.call`, `zekk-siege-call.call.p2`, `zekk-siege-call.call.p3`
```line
Zekk-of-Nine, on every channel. The war of claims has begun. I object to the timing; the vote was still open.
The Siege Line, in order of shouting:

Line Relay Ninety, in the middle of the line. It holds the last lane shut, and both fleets are parked round it.
Lantern Row, the habitat to the south, between the fleets.
And two flagships, each waiting for the other to blink.

Muster with your side first. Then the relay. Then the rest, in whatever order keeps you alive.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Mustering. | null | |
| `relay` | How do I stop a relay? | `relay` | |

#### `relay` · Zekk-of-Nine · neutral · voice `zekk-siege-call.relay`
```line
Three ways, all of them filed with me.
Shoot it. It has no gun, but the Wake has pickets.
Wake its two junction buoys in order, about fifteen hundred out, and read each one by [[SCAN]].
Or find its log drive. It blew loose and drifts near Lantern Row.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Three ways. Got it. | null | |

### `dialogue.dory.lantern-row` {gate: c1}

Contact `contact.dory-lantern` (appears with `siege.begun`, leaves with `siege.civilians-safe`). File
`dory-lantern-row.json` · start `meet` · repeat `again` · no entries.

#### `meet` · Dory Kask · wry · voice `dory-lantern-row.meet`, `dory-lantern-row.meet.p2`, `dory-lantern-row.meet.p3`
```line
Dory Kask, on the Good Enough, which these days is a lifeboat for a whole street.

We met on the vent rim at Cinder. I came out here for some quiet. I picked a habitat between two fleets.

Lantern Row has three haulers ready to run for the Charter Ring. They need an escort. Or, if the fleets get closer, three lifepods to fly in one by one.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `convoy` | Form up. I'll escort you. | `convoy` | `convoy start convoy.red-meridian.lantern-convoy` |
| `pods` | Where are the lifepods? | `pods` | |
| `bye` | Hold tight, Dory. | null | |

#### `convoy` · Dory Kask · relieved · voice `dory-lantern-row.convoy`
```line
Two Mules and a Glubbi Hearth, and the Hearth has the soup.
We go when you go. Keep two of us alive to the Ring and nobody on Lantern Row will ever charge you for a meal again.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `go` | Moving out. | null | |

#### `pods` · Dory Kask · neutral · voice `dory-lantern-row.pods`
```line
Scattered south of the Row, where the last pickets pushed them. One person in each, and plenty of patience.
Pick one up and fly it to the Charter Ring. Three pods, three trips. They're light. They complain a lot.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `convoy` | I'd rather escort the convoy. | `convoy` | `convoy start convoy.red-meridian.lantern-convoy` |
| `bye` | Three trips. | null | |

#### `again` · Dory Kask · wry · voice `dory-lantern-row.again`
```line
Dory again. If the convoy's gone wrong, we can form up again; the Row has more haulers than sense.
Or fly the pods in. Either way, we're still here. Not going anywhere, literally.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `convoy` | Form up again. | `convoy` | `convoy start convoy.red-meridian.lantern-convoy` |
| `pods` | Where are the lifepods? | `pods` | |
| `bye` | Hold tight. | null | |

### `dialogue.varga.truce-table` {gate: c1}

Contact `contact.varga-truce` (appears with `siege.begun`). File `varga-truce-table.json` · start `wait` · repeat
`null`. Every save reaches the standoff with `relay.read` and one `siege.relay-by-*` flag, so one evidence node always
opens.

| # | flag | node |
|---|---|---|
| 1 | `siege.evidence-filed` | `filed` |
| 2 | `siege.relay-by-strike` | `evidence-wreckage` |
| 3 | `siege.relay-by-sabotage` | `evidence-copy` |
| 4 | `siege.relay-by-log` | `evidence-drive` |

#### `wait` · Inspector Ilse Varga · wry · voice `varga-truce-table.wait`, `varga-truce-table.wait.p2`
```line
Inspector Varga, on loan to the Mutual. They asked for a customs officer every side would trust, and settled for one every side has been audited by.
Transponder: read.

If this ends at a table, it ends with evidence. Bring me something nobody can argue with.
The coffee machine came with me. It still does not work.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `truce` | What would a truce need? | `truce` | |
| `bye` | I'll find something. | null | |

#### `truce` · Inspector Ilse Varga · stern · voice `varga-truce-table.truce`
```line
Two things.
Lantern Row supplied, so nobody can say the truce starved it: 6 [[POWER CORES]], sold on the Ring's market for the Row.
And evidence that the thing both fleets want is not what they think it is. That part I cannot buy.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | I'll bring both. | null | |

#### `evidence-wreckage` · Inspector Ilse Varga · neutral · voice `varga-truce-table.evidence-wreckage`
```line
Transponder: read. You brought me the relay's log, out of the wreckage you made of the relay.
Damaged, signed and complete. Every revision. Every failure.
Entered as evidence, both fleets must read it before they fire again. Neither will enjoy that.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `enter` | Enter the log as evidence. | `filed` | needs flag `relay.read` "Read the relay's log first: disable the line relay" · `flag siege.evidence-filed` |
| `bye` | Not yet. | null | |

#### `evidence-copy` · Inspector Ilse Varga · neutral · voice `varga-truce-table.evidence-copy`
```line
Transponder: read. The junction buoys kept a copy of the relay's log when you woke them. Neat work.
A copy is admissible if the one who made it swears to it. You made it.
Swear?
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `enter` | I swear to it. Enter the log. | `filed` | needs flag `relay.read` "Read the relay's log first: disable the line relay" · `flag siege.evidence-filed` |
| `bye` | Not yet. | null | |

#### `evidence-drive` · Inspector Ilse Varga · neutral · voice `varga-truce-table.evidence-drive`
```line
Transponder: read. The relay's own log drive, salvaged near Lantern Row. Seal intact.
The best evidence is the kind that fell off the thing it describes. Enter it?
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `enter` | Enter the drive as evidence. | `filed` | needs flag `relay.read` "Read the relay's log first: disable the line relay" · `flag siege.evidence-filed` |
| `bye` | Not yet. | null | |

#### `filed` · Inspector Ilse Varga · wry · voice `varga-truce-table.filed`
```line
Entered. Stamped. Both fleets have it.
The truce also needs Lantern Row supplied: 6 [[POWER CORES]] sold on the Ring's market, marked for the Row.
For once, a file of mine is not pending. I may frame the stamp.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Frame it. | null | |

### `dialogue.pip.relay-log` {gate: m7}

Transmission, sent by the `relay` stage's effects (reveal point M7). File `pip-relay-log.json` · start `open` · repeat
`null`. The affinity choice: both answers open the log and lead to the same reading. RELAY_CLUE (below) is told after
this transmission closes (see the release check: T6 sequences it with a delay longer than the conversation, or on the
dialogue's close).

#### `open` · PIP · alarmed · voice `pip-relay-log.open`, `pip-relay-log.open.p2`
```line
The relay is down. Its log is not. The log is locked, and the lock is doing something I have seen once before.
It is reaching for our core. Like the Ninth Hour. It wants to read the ship before it answers.

I can let it. Or I can take the long way round: every cipher by hand. Slower. Ours.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `let` | Let it read the ship. | `opened` | `flag affinity.opened` |
| `long` | Take the long way round, PIP. | `withheld` | `flag affinity.withheld` |

#### `opened` · PIP · thinking · voice `pip-relay-log.opened`
```line
It read us. Under a second. Then it opened… as if it had been waiting for this ship in particular.
I do not like that sentence either.
The log is open.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `read` | What does it say? | `reading` | |

#### `withheld` · PIP · pleased · voice `pip-relay-log.withheld`
```line
Long way round. Every cipher by hand, which I enjoyed more than I will admit.
It kept reaching for the core the whole time. It never got it.
The log is open.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `read` | What does it say? | `reading` | |

#### `reading` · PIP · neutral · voice `pip-relay-log.reading`, `pip-relay-log.reading.p2`, `pip-relay-log.reading.p3`
```line
It is a list of control revisions, oldest first.
A constraint on the Heart. Then behaviour outside the model. Another constraint. Wider behaviour. More constraints.

Then the last entries. Gate failures. One after another, each logged with the same calm.

Plainly: the Heart was built to hold everything still. Every time they tightened it, more of the outside moved.
And every fleet at the Siege Line wants to own it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Understood. | null | |
| `who` | Who wrote it? | `who` | |

#### `who` · PIP · thinking · voice `pip-relay-log.who`
```line
The Meridian. Signed at every step by people who were sure. The handwriting never changes. Only the outside does.
I have filed it under "unexplained", beside the old text from the Armada. The shelf is getting crowded.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Keep the shelf. | null | |

### `dialogue.war.standoff-brief` {gate: m7}

Transmission, sent by the `civilians` stage's effects. File `war-standoff-brief.json` · start `union` (every save has
exactly one pledge, so an entry always matches; `union` is the start only because a start is required) · repeat `null`.
Each node's one choice runs the encounter (plan §2.3): `encounter encounter.siege-flagship`, enemy as listed, at the
centre of `clearing.siege.standoff`, radius 1,400, hullPermille 1000.

| # | flag | node |
|---|---|---|
| 1 | `pledge.union` | `union` |
| 2 | `pledge.helix` | `helix` |
| 3 | `pledge.red-wake` | `red-wake` |
| 4 | `pledge.charter` | `charter` |

#### `union` · Ivo Serrat · stern · voice `war-standoff-brief.union`, `war-standoff-brief.union.p2`
```line
Ivo. Lantern Row's clear. Good. Now the bad news: Helix has brought the Aegis up to the standoff clearing, east of the relay. A dreadnought, with a citadel.

Fight it with the claim guard. Or slip a sabotage run past its pickets to the command array. Or Varga's truce table, if you'd rather end it with paper.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Understood. | null | `encounter encounter.siege-flagship`, enemy `enemy.helix.aegis` |

#### `helix` · Director Sable Rook · cold · voice `war-standoff-brief.helix`, `war-standoff-brief.helix.p2`
```line
Director Rook. The Red Wake has brought up the Siege Ark, east of the relay: a Union Forge Ark they took and refitted to break lines.

Engage it with the lance. Or run the command array on its flank and blind it. Or bring Varga her evidence and the Row its supplies, and nobody fires at all. I would not mind that.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Understood. | null | `encounter encounter.siege-flagship`, enemy `enemy.red-wake.siege-ark` |

#### `red-wake` · Captain Kade · stern · voice `war-standoff-brief.red-wake`, `war-standoff-brief.red-wake.p2`
```line
Kade. The Row is clear, so now Helix shows its hand: the Aegis, in the standoff clearing east of the relay.

Take it with my prize crews. Or ghost past its pickets to the command array and blind it. Or the Klykk's truce, if you are feeling expensive.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Understood. | null | `encounter encounter.siege-flagship`, enemy `enemy.helix.aegis` |

#### `charter` · Sorrel Vane · neutral · voice `war-standoff-brief.charter`, `war-standoff-brief.charter.p2`
```line
Sorrel Vane. The Row's clear. The Red Wake has answered by bringing up the Siege Ark, east of the relay: a stolen Forge Ark with rams and broadsides.

Fight it with the free captains. Or run the command array on its flank. Or the truce: Varga's evidence, the Row's supplies, and the Ark goes home.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Understood. | null | `encounter encounter.siege-flagship`, enemy `enemy.red-wake.siege-ark` |

### `dialogue.pip.chapter-seven` {gate: m7}

Transmission, 7.3's reward. File `pip-chapter-seven.json` · start `note` · repeat `null`.

#### `note` · PIP · neutral · voice `pip-chapter-seven.note`, `pip-chapter-seven.note.p2`
```line
The Siege Line: logged. 30,000 Cr.
Terminus is in your registry: the final gate's coordinates. The lane opens from the east side of the Siege Line, and from the Silent Vault.
The Charter Ring's hangar now sells the late shipyards' capitals.

The war of claims is over. Nobody won it. Everybody signed something.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Thanks, PIP. | null | |
| `good` | Was that a good chapter, PIP? | `good` | |

#### `good` · PIP · pleased · voice `pip-chapter-seven.good`
```line
You ended a war, and fired only where it helped.
You got a street of people out from between two fleets.
You read a log that says the people before us were certain too.
I am keeping this one. I am keeping the log as well. Separately.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Keep them both. | null | |

## Lines, chapter 8: The Meridian Heart

### `dialogue.auntie-ool.gatewatch-call` {gate: c8}

Transmission, 8.1's start. File `auntie-ool-gatewatch-call.json` · start `call` · repeat `null`.

#### `call` · Auntie Ool · neutral · voice `auntie-ool-gatewatch-call.call`, `auntie-ool-gatewatch-call.call.p2`
```line
…Four hundred and twelve. …The Choir has gone ahead of you to the last gate. It is broken, dear, which is why we like it.
We have made a camp. We call it Gatewatch. We are watching the gate. …We are not good at names.

…Come through the lane at the Siege Line, or the one from the Silent Vault. Bring a [[HOLD]]. Bring a scarf.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | On my way, Auntie. | null | |
| `why` | Why is the Choir there? | `why` | |

#### `why` · Auntie Ool · concerned · voice `auntie-ool-gatewatch-call.why`
```line
…A route that ends is the saddest song there is. We would like it to go on.
…Also there is an Archive, and it answers questions. We asked it to guess what is behind the gate. It declined, beautifully.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | I'll come and see. | null | |

### `dialogue.auntie-ool.gatewatch` {gate: c1}

Contact `contact.auntie-ool-gate`. File `auntie-ool-gatewatch.json` · start `meet` · repeat `null`.

| # | flag | node |
|---|---|---|
| 1 | `unlock.heart-chamber` | `after` |
| 2 | `relay.rented` | `rented` |

#### `meet` · Auntie Ool · pleased · voice `auntie-ool-gatewatch.meet`, `auntie-ool-gatewatch.meet.p2`, `auntie-ool-gatewatch.meet.p3`
```line
…Four hundred and twelve. Welcome to Gatewatch, dear. Tents, lanterns, and a ring that does not answer.

…To wake it: [[DEEP SCAN]] its three masts, north, east and south of the ring. Rill relights the beacons. The Archive, through the gate to the north, wants a word.

…Then power. Three [[RELIC CORES]] and two [[PHASE MATRICES]] feed a gate relay, and the ring wakes. Build one on a claim, or rent ours.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `rent` | Rent the Choir's relay. (12,000 Cr) | `rented` | needs cargo `resource.relic-core` 3 · needs cargo `resource.phase-matrix` 2 · needs credits 12,000 · `takeCargo resource.relic-core 3` · `takeCargo resource.phase-matrix 2` · `pay 12000` · `flag relay.rented` |
| `opinions` | Is the Choir's relay any good? | `opinions` | |
| `bye` | Thank you, Auntie. | null | |

#### `opinions` · Auntie Ool · neutral · voice `auntie-ool-gatewatch.opinions`
```line
…The Choir has a relay. The Choir also has opinions about it.
…It works. It hums in a key nobody likes.
…Never rent a relay from a choir. That one is right.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `back` | Tell me again what the ring needs. | `meet` | |
| `bye` | Noted. | null | |

#### `rented` · Auntie Ool · pleased · voice `auntie-ool-gatewatch.rented`
```line
…It is yours to use, dear, and ours to complain about. Fly into the middle of the ring and it will wake.
…Never open a door you have not knocked on. You have knocked. Go.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Going. | null | |

#### `after` · Auntie Ool · pleased · voice `auntie-ool-gatewatch.after`
```line
…It sings again, four hundred and twelve. The Choir has been crying for an hour. Happily. Mostly.
…Behind the ring is the Heart. Prism-Under-Rain went ahead to listen. Prism always goes ahead to listen.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | I'll follow. | null | |

### `dialogue.rill.gate-beacons` {gate: c1}

Contact `contact.rill-gate`. File `rill-gate-beacons.json` · start `meet` · repeat `null`.

| # | flag | node |
|---|---|---|
| 1 | `gate.beacons-lit` | `lit` |

#### `meet` · Rill · unimpressed · voice `rill-gate-beacons.meet`, `rill-gate-beacons.meet.p2`
```line
Oh. You. You ended a war and you're still not famous. I checked.
The Choir's beacon chain along the lane went dark with the ring. Every buoy sings flat, then not at all.

I can relight it. I need 6 [[CIRCUITS]]. Gatewatch sells them, at Choir prices, which are normal prices, sung.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `give` | Here are 6 circuits. | `lit-now` | needs cargo `resource.circuit` 6 · `takeCargo resource.circuit 6` · `flag gate.beacons-lit` |
| `bye` | I'll bring circuits. | null | |

#### `lit-now` · Rill · singing · voice `rill-gate-beacons.lit-now`
```line
(Sung, rising.) Bea-con one… bea-con six… all the way to the ring.
There. Lit. The ring heard it too. It didn't answer, but it heard. That's more than most audiences.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Lovely. | null | |

#### `lit` · Rill · unimpressed · voice `rill-gate-beacons.lit`
```line
The chain's singing. You're welcome.
If the ring wakes up, I want it on record that it woke up in tune.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | On record. | null | |

### `dialogue.archivist.archive` {gate: c1}

Contact `contact.archivist-7` (appears with `unlock.terminus`). File `archivist-archive.json` · start `meet` · repeat
`null`. **Speaker card to the owner first.** The seeding is told here in the paper's words ("settlement programme",
"established"); the spoiler test reads contact dialogues as chapter 1, so no word from the term list appears.

| # | flag | node |
|---|---|---|
| 1 | `heart.provenance` | `post` |
| 2 | `archive.authenticated` | `after` |

#### `meet` · Archivist-7 · neutral · voice `archivist-archive.meet`
```line
Received. A reader. The first request in some time.
I am Archivist-7. I keep the Archive: entered, indexed, authenticated.
State your request.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `register` | Authenticate this register. | `register` | `flag archive.authenticated` |
| `what` | What are you? | `what` | |
| `bye` | Just looking. | null | |

#### `what` · Archivist-7 · answering · voice `archivist-archive.what`
```line
No record. The Archive holds what was entered. I was not entered.
You are catalogued provisionally, under visitors.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `register` | Then authenticate this register. | `register` | `flag archive.authenticated` |
| `bye` | Fair enough. | null | |

#### `register` · Archivist-7 · answering · voice `archivist-archive.register`, `archivist-archive.register.p2`, `archivist-archive.register.p3`
```line
Received. A copy of a settlement register, made by your ship's assistant at the vault in Nacre. The copy is accurate. The original is entered here: index plate four. Provenance complete.

Authenticated: the Meridian ran a settlement programme. Each numbered line is a world they established. The seals are on the plate.

I can authenticate the record. I cannot authenticate your interpretation of it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `line` | And the line that stops at "candidate world"? | `line` | |
| `ok` | Thank you, Archivist. | null | |

#### `line` · Archivist-7 · neutral · voice `archivist-archive.line`
```line
Candidate world… then space reserved. The entry was never completed in the Archive.
If it was completed, it was completed at the Heart. The Heart's records are not entered here. That is all the record says.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Thank you, Archivist. | null | |

#### `after` · Archivist-7 · neutral · voice `archivist-archive.after`
```line
Received. The reader returns. Your register remains authenticated. Authentication does not wear off.
I have opened a new index for the arguments it has caused. Two entries so far. Both from Dr. Quill.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `line` | Tell me about the blank line again. | `line` | |
| `what` | What are you? | `what` | |
| `bye` | Just visiting. | null | |

#### `post` · Archivist-7 · answering · voice `archivist-archive.post`
```line
Received. The Heart's records are now entered here, beside the register. The index is complete to the point at which my instruments stopped.
The decision is at the Heart. I will lay out the choices there. I will not rank them.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Understood. | null | |

### `dialogue.quill.field-desk` {gate: c1}

Contact `contact.quill-gate` (appears with `archive.authenticated`). File `quill-field-desk.json` · start `meet` ·
repeat `null`. A contact dialogue: the comparison's result is named here only as "it holds"; the words are in the M8
transmission.

| # | flag | node |
|---|---|---|
| 1 | `heart.provenance` | `after` |

#### `meet` · Dr. Lian Quill · fascinated · voice `quill-field-desk.meet`, `quill-field-desk.meet.p2`, `quill-field-desk.meet.p3`
```line
Dr. Quill. I have borrowed a desk from the Choir, a lamp, and most of their patience.

The Archive has authenticated the settlement register. A programme. Established worlds. Numbered lines. I have read it four times.

I am comparing it against Farwatch's archive, line by line. If the Heart holds the rest, I would like to be the second person to read it. You may be first.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `theory` | What's your theory now? | `theory` | |
| `bye` | I'll bring you the rest. | null | |

#### `theory` · Dr. Lian Quill · neutral · voice `quill-field-desk.theory`
```line
Unknown. Still. It sits in the catalogue beside the struck-through line, and it has been the most useful word I own.
When the Heart is stable, PIP and I will compare its records against every archive we hold. Bring me what it says.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | I will. | null | |

#### `after` · Dr. Lian Quill · grave · voice `quill-field-desk.after`, `quill-field-desk.after.p2`
```line
Captain. PIP and I have finished the comparison. Every archive, every line, and the old text from the Armada.
It holds. I have rewritten my introduction. I kept the old one, beside it.

The council will want me at the Charter Ring. I will tell them to seal what is dangerous. I may be wrong. I will say that too.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | See you at the Ring. | null | |

### `dialogue.pip.ring-alive` {gate: c8}

Transmission, the `gate` stage's effects. File `pip-ring-alive.json` · start `note` · repeat `null`.

#### `note` · PIP · pleased · voice `pip-ring-alive.note`
```line
Ring alive. Power: steady. All three masts reading, and the beacon chain in tune. Rill asked me to note that. Noted.
The gate to the Heart Chamber is open, in the middle of the ring.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Thanks, PIP. | null | |

### `dialogue.pip.chapter-eight-one` {gate: c8}

Transmission, 8.1's reward. File `pip-chapter-eight-one.json` · start `note` · repeat `null`.

#### `note` · PIP · neutral · voice `pip-chapter-eight-one.note`
```line
The Broken Gate: logged. 25,000 Cr.
An exotic cutter is in your locker, made for the Heart's rock. Fit it before you mine in there; that rock is slow without one.
Gatewatch sells more of them now. Rill says the price is in tune.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Thanks, PIP. | null | |
| `good` | Was that a good gate, PIP? | `good` | |

#### `good` · PIP · pleased · voice `pip-chapter-eight-one.good`
```line
You asked an archive a question and listened to the whole answer. Most readers stop at the seals.
I am keeping this one.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Keep it. | null | |

### `dialogue.prism-under-rain.heart-call` {gate: c8}

Transmission, 8.2's start. File `prism-under-rain-heart-call.json` · start `call` · repeat `null`.

#### `call` · Prism-Under-Rain · listening · voice `prism-under-rain-heart-call.call`, `prism-under-rain-heart-call.call.p2`
```line
Ah. A ship, ringing steadier than last time. I am in the Heart Chamber. I came to listen.
It is singing, and the song is wrong. Three stabiliser consoles round the chamber, gone dark. Arcs sweeping between them.

Wake the consoles in their glyph order; your scanner reads it. Then something at the centre will wake too. I can hear it sleeping. It sleeps loudly.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | On my way, Prism. | null | |
| `what` | What's asleep at the centre? | `what` | |

#### `what` · Prism-Under-Rain · resonant · voice `prism-under-rain-heart-call.what`
```line
A guardian, I think. It rings like the Glassmother, in a lower key, and older.
The emitters round the chamber nag at it. I can hear them nagging. When it wakes, you may break it, or quiet it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | On my way. | null | |

### `dialogue.prism-under-rain.heart` {gate: c1}

Contact `contact.prism-heart` (appears with `terminus.prism`). File `prism-under-rain-heart.json` · start `meet` · repeat
`null`.

| # | flag | node |
|---|---|---|
| 1 | `guardian.calmed` | `calmed` |
| 2 | `guardian.hunted` | `hunted` |
| 3 | `heart.powered` | `powered` |

#### `meet` · Prism-Under-Rain · listening · voice `prism-under-rain-heart.meet`, `prism-under-rain-heart.meet.p2`, `prism-under-rain-heart.meet.p3`
```line
Ah. You came. Three consoles, three glyphs, and the order hidden in the rhyme, as at the vault.

[[SCAN]] each console. Then give them [[POWER]] in order, between the arcs. The arcs warn you first: a crackle, then the sweep.

When the third console wakes, so does the Guardian. I will be listening from a safe distance. I am a coward with excellent hearing.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `guardian` | How do I deal with the Guardian? | `guardian` | |
| `bye` | Listen safely. | null | |

#### `guardian` · Prism-Under-Rain · resonant · voice `prism-under-rain-heart.guardian`
```line
Two songs.
Break its four vanes and beat it.
Or silence the three emitters that nag at it, and ring its four nodules at your pitch, as with the Glassmother.
Either way, it ends. One way, it ends quietly.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thank you, Prism. | null | |

#### `powered` · Prism-Under-Rain · listening · voice `prism-under-rain-heart.powered`
```line
The consoles are singing. In tune. And the Guardian is awake… listening to you. I can hear it deciding.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `guardian` | How do I deal with it? | `guardian` | |
| `bye` | Let it decide. | null | |

#### `calmed` · Prism-Under-Rain · resonant · voice `prism-under-rain-heart.calmed`
```line
Quiet. It answered your pitch with one note and lay down. The whole chamber has gone to a rest.
Now the Heart. Two [[PHASE MATRICES]], carried to the core. Steady it, and it will tell you what it remembers.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | To the core. | null | |

#### `hunted` · Prism-Under-Rain · resonant · voice `prism-under-rain-heart.hunted`
```line
Quiet. A hard quiet. Its vanes are on the floor, and the chamber is still ringing from it.
Now the Heart. Two [[PHASE MATRICES]], carried to the core. Steady it, and it will tell you what it remembers.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | To the core. | null | |

### `dialogue.archivist.heart-record` {gate: m8}

Transmission, sent by the `stabilize` stage's effects: **reveal point M8**, the four sources (plan §1.3), each in its
own node, numbered by the Archivist. File `archivist-heart-record.json` · start `founding` · repeat `null`. What stays
open, and is not said here or anywhere: where the original Earth is and what became of it, why one settlement took
root, why the ship's core answers, how the old text's writer knew. "The one settlement where the programme took root"
is the plan's line and states no reason.

#### `founding` · Archivist-7 · answering · voice `archivist-heart-record.founding`, `archivist-heart-record.founding.p2`
```line
Received. The Heart is stable, and its records have opened to this reader. I will give them in order, and number the sources.
Source one: the founding records. They name the Meridian's origin world, and their own people.

The people are human. The origin world is entered as Earth.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `listen` | (Listen.) | `provenance` | |

#### `provenance` · Archivist-7 · answering · voice `archivist-heart-record.provenance`, `archivist-heart-record.provenance.p2`
```line
Source two: settlement provenance. The register's unfinished line is completed here.
Candidate world… then your home world. Settled from outside, by the programme.

Your home world was not the origin. It is the one settlement in the register where the programme took root.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `listen` | (Listen.) | `comparison` | |

#### `comparison` · PIP · thinking · voice `archivist-heart-record.comparison`, `archivist-heart-record.comparison.p2`
```line
Source three, and it is ours: an independent comparison. Dr. Quill and I checked the founders' records against every modern archive we hold. Language, names, calendars, and the old text from the Armada.

They match. The founders are in our own record. The old text describes them accurately.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `listen` | (Listen.) | `quill` | |

#### `quill` · Dr. Lian Quill · grave · voice `archivist-heart-record.quill`
```line
Dr. Quill. I checked PIP's work, and he checked mine, and neither of us enjoyed it.
The Meridian were ancient humans, from the world these records call Earth. I have revised the catalogue. The old line stays, beside the new one.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `listen` | (Listen.) | `testimony` | |

#### `testimony` · Archivist-7 · neutral · voice `archivist-heart-record.testimony`
```line
Source four: my testimony. The records are complete up to the point at which our instruments ceased to describe the event.
After that point there is no record. Where the origin world is now, and what became of it, is not in the Heart.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `listen` | (Listen.) | `pip` | |

#### `pip` · PIP · neutral · voice `archivist-heart-record.pip`
```line
The records are consistent. Our previous chronology is not.
I will need a new shelf. Possibly a new archive.
Captain… the people who built the Heart came from the same place we did. Before the Reach. Before home.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Log it, PIP. | null | |
| `earth` | What happened to Earth? | `earth` | |

#### `earth` · PIP · thinking · voice `archivist-heart-record.earth`
```line
No record. The instruments stopped first.
I have logged the question. It is the largest entry I have.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Keep it open. | null | |

### `dialogue.pip.chapter-eight-two` {gate: m8}

Transmission, 8.2's reward. File `pip-chapter-eight-two.json` · start `note` · repeat `null`.

#### `note` · PIP · neutral · voice `pip-chapter-eight-two.note`
```line
The Heart Chamber: logged. 35,000 Cr.
The Heart's recovery plan is in your registry. What happens to the Heart is yours to decide.
Zekk has called the sides back to the Charter Ring. They would like to tell you what to decide. All of them. Separately.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Thanks, PIP. | null | |
| `good` | Was that a good chapter, PIP? | `good` | |

#### `good` · PIP · pleased · voice `pip-chapter-eight-two.good`
```line
You woke a room that had been asleep since before home was home.
You heard all four sources, and asked the right question at the end.
I am keeping this one. I may need two shelves.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Take two. | null | |

### `dialogue.reach.council` {gate: c1}

Transmission, opened by Zekk's `council` choice (no mission names it, so the spoiler test reads it as chapter 1: the
positions are argued on the Heart's control, not on the history). File `reach-council.json` · start `open` · repeat
`null`. WC-04 is Ivo's (plan §2.6).

#### `open` · Zekk-of-Nine · solemn · voice `reach-council.open`
```line
The council of the Reach, in session. Three speakers, one Heart, and a captain who holds its plan.
Ivo, you asked to go first. You always ask to go first.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `listen` | (Listen.) | `ivo` | |

#### `ivo` · Ivo Serrat · stern · voice `reach-council.ivo`, `reach-council.ivo.p2`
```line
Open it. Every lane, every record, read by everyone. The people out there found this frontier; they can read what's under it.

Rook will quote the charter. Fine. I can tell you what the rules say too. We still have to decide what protects the people out there.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `listen` | (Listen.) | `rook` | |

#### `rook` · Director Sable Rook · cold · voice `reach-council.rook`
```line
License it. A coalition charter, signed by every side, with someone answerable for every gate.
The relay's log was signed by people who were sure. I would like ours signed by people who can be sued.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `listen` | (Listen.) | `quill` | |

#### `quill` · Dr. Lian Quill · grave · voice `reach-council.quill`
```line
Seal the control layer. Keep the gates open, keep the records public, and shut the part that tried to hold everything still.
The Meridian were certain too. I would rather be careful and wrong.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `listen` | (Listen.) | `close` | |

#### `close` · Zekk-of-Nine · pleased · voice `reach-council.close`
```line
Three positions, one Heart, and the chair has no vote. The chair has never been happier.
Captain, the decision is yours, at the Heart. Whatever you choose, the Mutual will count it honestly.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | I'll decide at the Heart. | null | `flag reach.council-heard` |

### `dialogue.pip.heart-decision` {gate: c1}

Contact `contact.archivist-7-heart` (appears with `heart.provenance`). File `pip-heart-decision.json` · start
`layout-union` (every save has one pledge; the start is required) · repeat `null`. The four `layout-<pledge>` nodes and
the four `choose-<pledge>` nodes carry identical text; they exist only so the license choice can add +10 with the
pledged side (plan §2.6). Each needs its own clip id (the loader wants every clip unique); T6 may render one take and
copy it. The objective text tells the player to hear the council first, and every ending choice requires it.

| # | flag | node |
|---|---|---|
| 1 | `reach.decided` | `decided` |
| 2 | `pledge.union` | `layout-union` |
| 3 | `pledge.helix` | `layout-helix` |
| 4 | `pledge.red-wake` | `layout-red-wake` |
| 5 | `pledge.charter` | `layout-charter` |

#### `layout-union` · Archivist-7 · neutral · voice `pip-heart-decision.layout-union`, `pip-heart-decision.layout-union.p2`, `pip-heart-decision.layout-union.p3`
```line
Received. The decision. I will lay out what each choice does. I will not rank them.
Open: the Heart's lanes and records are public. Trade is cheaper. Traffic grows. No one answers for what the Heart does next.

License: a coalition of the sides runs it under charter. Contracts pay more. Checkpoints and paperwork follow.
Seal: the control layer is shut, and the gates stay open. Fewer creatures and machines are drawn in. The record is kept by a few.

In every case, no gate closes and nothing you have earned is lost. The history is public in all three.
The choice cannot be undone.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `pip` | PIP? | `choose-union` | |

#### `layout-helix` · Archivist-7 · neutral · voice `pip-heart-decision.layout-helix`, `pip-heart-decision.layout-helix.p2`, `pip-heart-decision.layout-helix.p3`
```line
Received. The decision. I will lay out what each choice does. I will not rank them.
Open: the Heart's lanes and records are public. Trade is cheaper. Traffic grows. No one answers for what the Heart does next.

License: a coalition of the sides runs it under charter. Contracts pay more. Checkpoints and paperwork follow.
Seal: the control layer is shut, and the gates stay open. Fewer creatures and machines are drawn in. The record is kept by a few.

In every case, no gate closes and nothing you have earned is lost. The history is public in all three.
The choice cannot be undone.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `pip` | PIP? | `choose-helix` | |

#### `layout-red-wake` · Archivist-7 · neutral · voice `pip-heart-decision.layout-red-wake`, `pip-heart-decision.layout-red-wake.p2`, `pip-heart-decision.layout-red-wake.p3`
```line
Received. The decision. I will lay out what each choice does. I will not rank them.
Open: the Heart's lanes and records are public. Trade is cheaper. Traffic grows. No one answers for what the Heart does next.

License: a coalition of the sides runs it under charter. Contracts pay more. Checkpoints and paperwork follow.
Seal: the control layer is shut, and the gates stay open. Fewer creatures and machines are drawn in. The record is kept by a few.

In every case, no gate closes and nothing you have earned is lost. The history is public in all three.
The choice cannot be undone.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `pip` | PIP? | `choose-red-wake` | |

#### `layout-charter` · Archivist-7 · neutral · voice `pip-heart-decision.layout-charter`, `pip-heart-decision.layout-charter.p2`, `pip-heart-decision.layout-charter.p3`
```line
Received. The decision. I will lay out what each choice does. I will not rank them.
Open: the Heart's lanes and records are public. Trade is cheaper. Traffic grows. No one answers for what the Heart does next.

License: a coalition of the sides runs it under charter. Contracts pay more. Checkpoints and paperwork follow.
Seal: the control layer is shut, and the gates stay open. Fewer creatures and machines are drawn in. The record is kept by a few.

In every case, no gate closes and nothing you have earned is lost. The history is public in all three.
The choice cannot be undone.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `pip` | PIP? | `choose-charter` | |

The four `choose-<pledge>` nodes: identical text and choices; only the license choice's reputation differs.

#### `choose-union` · PIP · neutral · voice `pip-heart-decision.choose-union`
```line
I have run the numbers. All of them.
I cannot calculate the correct decision. I can remain with you while you make it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `open` | Open it. Everyone reads it. | `entered` | needs flag `reach.council-heard` "Hear the council at the Charter Ring first" · `flag ending.open` · `flag reach.decided` |
| `license` | Give it to the coalition, under charter. | `entered` | needs flag `reach.council-heard` "Hear the council at the Charter Ring first" · `flag ending.license` · `flag reach.decided` · `rep faction.belt-union +10` |
| `seal` | Shut the control layer. Keep the gates. | `entered` | needs flag `reach.council-heard` "Hear the council at the Charter Ring first" · `flag ending.seal` · `flag reach.decided` |
| `wait` | Not yet. | null | |

#### `choose-helix` · PIP · neutral · voice `pip-heart-decision.choose-helix`
```line
I have run the numbers. All of them.
I cannot calculate the correct decision. I can remain with you while you make it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `open` | Open it. Everyone reads it. | `entered` | as `choose-union` |
| `license` | Give it to the coalition, under charter. | `entered` | as `choose-union`, with `rep faction.helix-consortium +10` |
| `seal` | Shut the control layer. Keep the gates. | `entered` | as `choose-union` |
| `wait` | Not yet. | null | |

#### `choose-red-wake` · PIP · neutral · voice `pip-heart-decision.choose-red-wake`
```line
I have run the numbers. All of them.
I cannot calculate the correct decision. I can remain with you while you make it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `open` | Open it. Everyone reads it. | `entered` | as `choose-union` |
| `license` | Give it to the coalition, under charter. | `entered` | as `choose-union`, with `rep faction.red-wake +10` |
| `seal` | Shut the control layer. Keep the gates. | `entered` | as `choose-union` |
| `wait` | Not yet. | null | |

#### `choose-charter` · PIP · neutral · voice `pip-heart-decision.choose-charter`
```line
I have run the numbers. All of them.
I cannot calculate the correct decision. I can remain with you while you make it.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `open` | Open it. Everyone reads it. | `entered` | as `choose-union` |
| `license` | Give it to the coalition, under charter. | `entered` | as `choose-union`, with `rep faction.freeport-compact +10` |
| `seal` | Shut the control layer. Keep the gates. | `entered` | as `choose-union` |
| `wait` | Not yet. | null | |

#### `entered` · Archivist-7 · answering · voice `pip-heart-decision.entered`
```line
Entered. It is the first entry in this record made by a reader.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | (Leave the Heart.) | null | |

#### `decided` · Archivist-7 · neutral · voice `pip-heart-decision.decided`
```line
Received. Your decision is entered. It is the first entry in this record made by a reader.
The record remains open to you. State a request whenever you like.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Thank you, Archivist. | null | |

### Ending transmissions {gate: m8}

Sent by the `decide` stage's route effects. Each file has one node, `note`, start `note`, repeat `null`.

### `dialogue.pip.ending-open` {gate: m8}

File `pip-ending-open.json`.

#### `note` · PIP · neutral · voice `pip-ending-open.note`, `pip-ending-open.note.p2`
```line
Opened. The Heart's lanes are public, and its record is being read aloud on every open channel. Badly, in places.
Station prices are coming down. More traffic, more calls for help, more salvage.
Nobody answers for what the Heart does next. Director Rook has said so, on the record.

Dock Nine, when you are ready. Someone is waiting.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Take me home, PIP. | null | |

### `dialogue.pip.ending-license` {gate: m8}

File `pip-ending-license.json`.

#### `note` · PIP · neutral · voice `pip-ending-license.note`, `pip-ending-license.note.p2`
```line
Licensed. The coalition has signed: the Union, Helix, the Wake and the charter captains, on one page, with Zekk counting.
Contracts on every board pay more from today. Coalition checkpoints will hail you and inspect your hold. There will be forms. I have filled in the first ones.

Dock Nine, when you are ready. Someone is waiting.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Take me home, PIP. | null | |

### `dialogue.pip.ending-seal` {gate: m8}

File `pip-ending-seal.json`.

#### `note` · PIP · neutral · voice `pip-ending-seal.note`, `pip-ending-seal.note.p2`
```line
Sealed. The Heart's control layer is shut. The gates are open, every one.
Whatever drew the creatures and machines in has stopped; expect fewer of them. Farwatch and Gatewatch are hiring surveyors.

The Heart's record is kept by a few now. Dr. Quill is one of them. She has started an index.
Dock Nine, when you are ready. Someone is waiting.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `ok` | Take me home, PIP. | null | |

### `dialogue.mara.homecoming` {gate: c1}

Contact `contact.mara-homecoming` at Dock Nine (appears with `reach.decided`). File `mara-homecoming.json` · start
`home` · repeat `null`. When T7 builds the Homecoming side quest, it adds a choice here that points at it; until then
the dialogue promises nothing that does not exist.

#### `home` · Mara Venn · pleased · voice `mara-homecoming.home`
```line
Venn. There you are, Kestrel. You look like someone who's been to the end of the map.
Welcome home. The rock's still yours. The coffee here's still bad. Some things hold.
```
| choice | text | next | effects / requires |
|---|---|---|---|
| `bye` | Good to be home, Mara. | null | |

<!-- check: clues -->

## The clue lines (`src/application/event-news.ts`, T6)

Format as built (`{ mission, stage, text, short, delayMs }`, PIP voiced, Journal > Messages, once per save). Each text
is held to 50 words, so it renders under 30 s. `[[HUMSTONE]]` is not needed in any of them.

### `RELAY_CLUE` (clue M7) {gate: m7}

Mission `mission.ch7.siege-line`, stage `relay`. Told **after** `dialogue.pip.relay-log` closes: the transmission is
where the log opens, the clue is the log itself. If the news system cannot wait for a conversation, a delay longer than
the transmission's reading (about 40 s) does the same.

#### `RELAY_CLUE` · voice `pipnews.relay-log` · short `PIP: tightened, every time · logged`
```clue
The relay's log, as it opened:
Constraint. Deviation. Constraint. Wider deviation. Four constraints at once.
Then: gate failure. Gate failure. Gate failure.
Every entry signed. Every signer certain.
They tightened it every time. Every time, more of the outside moved.
```

### `ARCHIVE_CLUE` (the seeding, authenticated) {gate: arc}

Mission `mission.ch8.broken-gate`, stage `archive`. The first place the seeding is said in plain words (plan §1.5); no
ancestry word.

#### `ARCHIVE_CLUE` · voice `pipnews.archive-register` · short `PIP: a settlement programme · logged`
```clue
Archive: register authenticated. Index plate four.
The Meridian ran a settlement programme. Numbered lines, each one a world they seeded and established.
One line still stops at candidate world…
The Archivist would not guess. I am not guessing either. I am, however, wondering.
```

### `GUARDIAN_NEWS` (proposed, not a clue) {gate: c8}

Mission `mission.ch8.heart-chamber`, stage `guardian` (both routes): the plan's "same words from PIP on both routes"
(§2.5), which no table lists. Proposed constant `GUARDIAN_NEWS`, voice `pipnews.heart-guardian`. Told once, on the
stage's close; it says only what happened.

#### `GUARDIAN_NEWS` · voice `pipnews.heart-guardian` · short `PIP: it stopped for us · logged`
```clue
Guardian: quiet. Logged.
One thing. When we came into the chamber, it stopped. Every vane. One second, as the Glassmother did.
I have the second on record. I do not have a reason.
```

### `HEART_CLUE` (clue M8, MH-02) {gate: m8}

Mission `mission.ch8.heart-chamber`, stage `stabilize`. Told after `dialogue.archivist.heart-record` closes (same rule
as RELAY_CLUE).

#### `HEART_CLUE` · voice `pipnews.heart-record` · short `PIP: four sources, one account · logged`
```clue
Heart: stable. Records: open.
Four sources, one account. The Meridian were human. Our home world was settled from outside; the origin is entered as Earth.
The records are consistent. Our previous chronology is not.
I have kept the old chronology. Beside the new.
```

<!-- check: missions -->

## Mission texts (`content/missions.json`, T6)

No markup, no line breaks. Slot names: `objective <stage>/<objective id>` and `route <stage>/<route id>`; objective ids
are proposals where the plan named none.

### 7.1 `mission.ch7.vote-of-captains` {gate: c7}

| slot | text | short |
|---|---|---|
| title | The Vote of Captains | |
| summary | Four fleets want the last Meridian gate, parked at the Siege Line an arm's length apart. The Klykk Mutual has called a vote of captains at the Charter Ring, with Zekk-of-Nine in the chair. Hear the claims, pledge to one side and pay into its war chest. | |
| stage arrive | Reach the Charter Ring | |
| objective arrive/dock | Dock at the Charter Ring (Red Meridian: the lane on the east side of Ore Crown) | Dock at the Charter Ring |
| stage vote | Hear the vote of captains | |
| objective vote/hear | Hear the four claims at Zekk-of-Nine's chair (Charter Ring) | Hear the vote |
| stage pledge | Pledge to a side and pay its war chest | |
| route pledge/union | The Union: Ivo at the Long Slip; the chest goes to Crown Watch | Union |
| route pledge/helix | Helix: Director Rook's war table; the chest goes to Helix Gate | Helix |
| route pledge/red-wake | The Red Wake: Kade at the Den; the chest stays at the Den | Red Wake |
| route pledge/charter | The charter: Sorrel at the Ring's harbour desk; the chest stays at the Ring | Charter |
| objective pledge/union-pledge | Pledge to the Union with Ivo Serrat at the Long Slip (hand over 8 arc coils) | Pledge with Ivo |
| objective pledge/union-chest | Sell 40 alloy plates at Crown Watch for the Union's war chest | Pay the Union chest |
| objective pledge/helix-pledge | Pledge to Helix at Director Rook's war table (hand over 8 arc coils) | Pledge with Rook |
| objective pledge/helix-chest | Sell 40 alloy plates at Helix Gate for Helix's war chest | Pay the Helix chest |
| objective pledge/red-wake-pledge | Pledge to the Red Wake with Captain Kade at the Den (hand over 8 arc coils) | Pledge with Kade |
| objective pledge/red-wake-chest | Sell 40 alloy plates at the Den for the Red Wake's war chest | Pay the Wake chest |
| objective pledge/charter-pledge | Pledge to the charter with Sorrel Vane at the Ring's harbour desk (8 arc coils) | Pledge with Sorrel |
| objective pledge/charter-chest | Sell 40 alloy plates at the Charter Ring for the charter's war chest | Pay the charter chest |
| stage charter | File your pledge | |
| objective charter/file | File your pledge with Zekk-of-Nine at the Charter Ring | File with Zekk |
| reward | 20,000 Cr, the command center plan and a third claim: the tungsten shelf in the Forge Graveyard | |
| requirement red-wake pledge | Kade will not hear a captain who shot his crews this week | |
| lock site.red-meridian.forge-shelf | The Charter Ring holds this shelf for a pledged captain (chapter 7.1) | |
| lock gate.crown.meridian-lane | Red Meridian's lane is sealed by Union and Helix order. The Silent Vault's findings open it (chapter 6). | |

### 7.2 `mission.ch7.shipwrights-promise` {gate: c7}

| slot | text | short |
|---|---|---|
| title | Shipwright's Promise | |
| summary | Every side wants capitals for this war, and Ivo Serrat has a berth to build them at the Long Slip. Choose a Forge Ark, Leviathan, Mothership or Worldbreaker. Then get it: build it, haul its sections, buy it in shares, or tow a wreck home and restore it. | |
| stage choose | Choose your capital | |
| objective choose/choose | Choose a capital plan with Ivo Serrat at the Long Slip (Charter Ring) | Choose with Ivo |
| stage promise | Get the hull | |
| route promise/build | Build it at your own shipyard; the voucher pays most of it | Build |
| route promise/sections | Haul 30 capital sections from Helix Gate to the Long Slip | Sections |
| route promise/shares | Buy all twelve shares in a contracted hull from Brrk-of-Seven | Shares |
| route promise/derelict | Tow a capital wreck out of the Forge Graveyard and restore it | Derelict |
| objective promise/build | Build your capital at a shipyard on any claim (the voucher pays 60% of the parts) | Build your capital |
| objective promise/sections-buy | Buy 30 capital sections at Helix Gate | Buy 30 sections |
| objective promise/sections-land | Bring the 30 sections to Ivo at the Long Slip (Charter Ring) | Land them with Ivo |
| objective promise/shares | Buy all twelve shares from Brrk-of-Seven at the Charter Ring (14,400 Cr) | Buy Brrk's shares |
| objective promise/derelict-tow | Tow a capital wreck from the Forge Graveyard to the Charter Ring (4,000 Cr) | Tow a wreck |
| objective promise/derelict-restore | Restore the wreck at a shipyard | Restore the wreck |
| stage commission | Take command | |
| objective commission/order | Give any ship a fleet order from the Hangar (your capital is the obvious choice) | Give a fleet order |
| objective commission/command-center | Build a command center on a claim to command more ships | Build a command center |
| reward | 22,000 Cr and the command center's materials; your capital is yours | |

### 7.3 `mission.ch7.siege-line` (stages before `relay`) {gate: c7}

| slot | text | short |
|---|---|---|
| title | The Siege Line | |
| summary | The war of claims has started without the vote. Muster with your side, disable the line relay that holds the last lane shut, get Lantern Row clear of the fleets, and end the flagship standoff: by fighting, by sabotage or at Inspector Varga's truce table. | |
| stage muster | Muster with your side | |
| objective muster/muster | Muster with the side you pledged to; they send a wing to fly with you | Muster your wing |
| stage relay | Disable the line relay | |
| route relay/strike | Strike: destroy the relay; Red Wake pickets guard it | Strike |
| route relay/sabotage | Sabotage: wake its two junction buoys in order | Sabotage |
| route relay/log | Log: salvage its loose log drive near Lantern Row | Log |
| objective relay/strike | Destroy Line Relay Ninety, in the middle of the line, and clear its pickets | Destroy the relay |
| objective relay/sabotage | Wake the relay's two junction buoys in order (scan each; about 1,500 out) | Wake the buoys |
| objective relay/log | Salvage the relay's log drive, drifting near Lantern Row (south) | Salvage the log drive |

### 7.3 `mission.ch7.siege-line` (stages after `relay`) {gate: m7}

| slot | text | short |
|---|---|---|
| stage civilians | Get Lantern Row clear | |
| route civilians/convoy | Escort Dory's convoy to the Charter Ring | Convoy |
| route civilians/evacuate | Fly Lantern Row's three lifepods to the Charter Ring | Evacuate |
| objective civilians/convoy | Escort Dory Kask's convoy from Lantern Row to the Charter Ring (keep two alive) | Escort the convoy |
| objective civilians/pod-a | Fly a lifepod from south of Lantern Row to the Charter Ring (1 of 3) | Rescue lifepod 1 |
| objective civilians/pod-b | Fly a lifepod from south of Lantern Row to the Charter Ring (2 of 3) | Rescue lifepod 2 |
| objective civilians/pod-c | Fly a lifepod from south of Lantern Row to the Charter Ring (3 of 3) | Rescue lifepod 3 |
| stage standoff | End the flagship standoff | |
| route standoff/fight | Fight: beat the enemy flagship with your wing | Fight |
| route standoff/sabotage | Sabotage: blind its command array on a stealth run | Sabotage |
| route standoff/truce | Truce: supply Lantern Row and file Varga's evidence | Truce |
| objective standoff/fight | Beat the enemy flagship in the standoff clearing (east of the relay) | Beat the flagship |
| objective standoff/array | Run the flank to the flagship's command array unseen (south-east) | Run the array |
| objective standoff/supply | Sell 6 power cores at the Charter Ring, marked for Lantern Row | Supply Lantern Row |
| objective standoff/evidence | File the relay's log as evidence with Inspector Varga (Charter Ring) | File the evidence |
| stage debrief | Report to the Charter Ring | |
| objective debrief/report | Report to Zekk-of-Nine at the Charter Ring | Report to Zekk |
| reward | 30,000 Cr, the final gate's coordinates (Terminus) and the late shipyards' capitals at the Charter Ring | |
| run label run.red-meridian.array-run | the relay's log | |
| lock gate.siege.terminus-lane | The last lane. Its coordinates are behind the Siege Line (chapter 7). | |
| lock gate.vault.terminus-lane | A lane the vault's chart names but no one has flown. Its coordinates are behind the Siege Line (chapter 7). | |

### 8.1 `mission.ch8.broken-gate` (stages before `archive` closes) {gate: c8}

| slot | text | short |
|---|---|---|
| title | The Broken Gate | |
| summary | Past the Siege Line, the last Meridian gate is dead. The Choir has camped beside it at Gatewatch and called you in. Survey the ring's masts, relight Rill's beacons, ask the Archive what it holds, gather the ring's power and wake the gate. | |
| stage arrive | Reach Gatewatch | |
| objective arrive/dock | Dock at Gatewatch (Terminus: the lane east of the Siege Line, or the Silent Vault's) | Dock at Gatewatch |
| stage survey | Survey the dead ring | |
| objective survey/mast-north | Deep scan the ring's north mast | Scan the north mast |
| objective survey/mast-east | Deep scan the ring's east mast | Scan the east mast |
| objective survey/mast-south | Deep scan the ring's south mast | Scan the south mast |
| objective survey/beacons | Relight Rill's beacon chain (she needs 6 circuits; Gatewatch sells them) | Relight the beacons |
| stage archive | Ask the Archive | |
| objective archive/authenticate | Ask Archivist-7 to authenticate the settlement register (the Archive, north) | Ask the Archive |
| stage supplies | Gather the ring's power | |
| objective supplies/relic-cores | Carry 3 relic cores (Gatewatch sells them; an advanced lab makes them) | Carry 3 relic cores |
| objective supplies/phase-matrices | Carry 2 phase matrices (Gatewatch sells them; a lab makes them) | Carry 2 phase matrices |
| objective supplies/cache-east | Salvage the Archive's east cache: relic cores and a phase matrix | Salvage the east cache |
| objective supplies/cache-west | Salvage the Archive's west cache: relic cores and a phase matrix | Salvage the west cache |
| stage relay | Power the ring | |
| route relay/build | Build a gate relay on one of your claims | Build |
| route relay/rent | Rent the Choir's relay from Auntie Ool (12,000 Cr) | Rent |
| objective relay/build | Build a gate relay on any claim you own (3 relic cores, 2 phase matrices) | Build a gate relay |
| objective relay/rent | Rent the Choir's relay from Auntie Ool at Gatewatch | Rent from Auntie Ool |
| stage gate | Open the Broken Gate | |
| objective gate/reach | Fly into the middle of the ring (east of Gatewatch) | Fly into the ring |
| reward | 25,000 Cr and an exotic cutter, made for the Heart's rock | |
| lock gate.broken.heart | The ring is dark. Power it with a gate relay (chapter 8.1). | |

### 8.2 `mission.ch8.heart-chamber` {gate: c8}

| slot | text | short |
|---|---|---|
| title | The Heart Chamber | |
| summary | Behind the ring is the room built to hold the Meridian's machines still. Its consoles are dark, its arcs are loose, and something at its centre is asleep. Restore power, meet the Guardian and stabilise the Heart. Prism-Under-Rain is already there, listening. | |
| stage power | Restore power to the Heart | |
| objective power/consoles | Power the three stabiliser consoles in their glyph order (scan reads it; mind the arcs) | Power the consoles |
| stage guardian | Meet the Guardian | |
| route guardian/hunt | Hunt: break its vanes, then beat it | Hunt |
| route guardian/calm | Calm: silence the emitters, ring its nodules | Calm |
| objective guardian/vanes | Break the Guardian's four vanes: they guard its core while one stands | Break its vanes |
| objective guardian/win | Beat the Guardian through its three phases: Warden, Ward, Unbound | Beat the Guardian |
| objective guardian/emitters | Knock out the three emitters round the chamber (ion fire keeps them dark) | Silence the emitters |
| objective guardian/nodules | SCAN its four nodules while it rings (they answer only then) | Scan its nodules |
| objective guardian/pacified | Let it quiet | Let it quiet |
| stage stabilize | Stabilise the Heart | |
| objective stabilize/matrices | Carry 2 phase matrices | Carry 2 phase matrices |
| objective stabilize/core | Bring them to the Heart's core, in the middle of the chamber | Reach the core |
| reward | 35,000 Cr and the Heart's recovery plan: what happens to it is yours to decide | |

### 8.3 `mission.ch8.future-of-the-reach` {gate: m8}

| slot | text | short |
|---|---|---|
| title | The Future of the Reach | |
| summary | The Heart is stable and its record is open. The sides are back at the Charter Ring, round the table where the war began, and each wants the Heart run its way. Hear the council. Then decide at the Heart, and go home. | |
| stage council | Hear the council | |
| objective council/hear | Hear the council at Zekk-of-Nine's chair (Charter Ring) | Hear the council |
| stage decide | Decide at the Heart | |
| route decide/open | Open it: everyone reads it | Open |
| route decide/license | License it to a coalition, under charter | License |
| route decide/seal | Seal the control layer; keep the gates | Seal |
| objective decide/open | Decide at the Heart, with Archivist-7 and PIP (Heart Chamber) | Decide at the Heart |
| objective decide/license | Decide at the Heart, with Archivist-7 and PIP (Heart Chamber) | Decide at the Heart |
| objective decide/seal | Decide at the Heart, with Archivist-7 and PIP (Heart Chamber) | Decide at the Heart |
| stage return | Go home | |
| objective return/dock | Dock at Dock Nine | Dock at Dock Nine |
| reward | 20,000 Cr, the Worldbreaker and Meridian One plans and the endgame charter | |
| requirement decision | Hear the council at the Charter Ring first | |

The gate locked texts are the plan's (§3.1), read and kept as they are: each says what opens it and in which chapter.

<!-- check: bosses -->

## Boss words (`content/enemies.json`, T2 and T3)

Telegraphs are the plan's drafts, kept (each names the cue and the move, in the Glassmother's and Crownbreaker's
pattern). Banners are separate fields, as built.

### Siege Ark `enemy.red-wake.siege-ark` {gate: m7}

| slot | text |
|---|---|
| name | Siege Ark |
| title | Red Wake siege platform |
| description | A Union Forge Ark the Red Wake took and refitted to break lines: a ram prow, broadside plates fed from its own smelters, and hatches full of boarding crews. |
| phase ram-line | Ram line |
| telegraph ram-line | ENGINES FLARE: it rams next; side-step |
| banner ram-line | RAM · SIDE-STEP |
| phase forge-broadside | Forge broadside |
| telegraph forge-broadside | FORGE GLOW: broadside next; get behind it |
| banner forge-broadside | BROADSIDE · GET BEHIND |
| phase scuttle-crews | Scuttle crews |
| telegraph scuttle-crews | HATCHES OPEN: boarding crews next; break the escorts |
| banner scuttle-crews | CREWS · BREAK ESCORTS |

### Aegis `enemy.helix.aegis` {gate: m7}

| slot | text |
|---|---|
| name | Aegis |
| title | Helix line dreadnought |
| description | A Helix Dominion held back for a war nobody admitted planning: twin armoured hulls round a citadel, a shield wall, and a lance that fires down one line. |
| phase shield-wall | Shield wall |
| telegraph shield-wall | WALL CHARGING: knock out its generator |
| banner shield-wall | WALL · HIT GENERATOR |
| phase battle-hulls | Battle hulls out |
| telegraph battle-hulls | HULLS UNDOCK: escorts next; split them |
| banner battle-hulls | ESCORTS · SPLIT THEM |
| phase citadel-lance | Citadel lance |
| telegraph citadel-lance | CITADEL LOCKS: lance next; leave its line |
| banner citadel-lance | LANCE · LEAVE ITS LINE |

### Line relay `enemy.red-wake.line-relay` {gate: c7}

Two phases (ids are T2's; `pulse` and `second-pulse` proposed). It is fought in the `relay` stage, before the log is
read: nothing here names what the relay controls.

| slot | text |
|---|---|
| name | Line Relay Ninety |
| title | Meridian line relay |
| description | An old Meridian relay ring that holds the last lane shut. It has no gun. The Red Wake pickets round it do. |
| phase pulse | Relay pulse |
| telegraph pulse | RELAY PULSES: pickets launch; clear them |
| banner pulse | PICKETS · CLEAR THEM |
| phase second-pulse | Second pulse |
| telegraph second-pulse | RELAY PULSES AGAIN: more pickets; clear them |
| banner second-pulse | PICKETS · CLEAR THEM |

### The Guardian `enemy.meridian.guardian` {gate: c8}

What it recognises stays open (plan §1.5): the description says what it does, not why.

| slot | text |
|---|---|
| name | Heart Guardian |
| title | Warden of the Heart |
| description | Something between a creature and a machine, coiled round the Heart's core: four vanes, a ring of nodules, and a voice like a struck bell. The emitters round the chamber keep it agitated. |
| phase warden | Warden |
| telegraph warden | RING RISING: arc lance next; break its line |
| banner warden | LANCE · BREAK LINE |
| phase ward | Ward |
| telegraph ward | THREE TONES: ward pulse next; leave the ring |
| banner ward | PULSE · LEAVE RING |
| phase unbound | Unbound |
| telegraph unbound | LIGHT DROPS: it charges next; side-step |
| banner unbound | CHARGE · SIDE-STEP |
| pacify | It goes still at your pitch. Then one note back, and the chamber is quiet. |
| name enemy.meridian.guardian-vane | Guardian vane |
| name enemy.meridian.emitter | Meridian emitter |

<!-- check: finale -->

## The finale (`src/ui/finale.ts` and `content/finale.json`, T5) {gate: c1}

The spoiler test reads `content/finale.json` as chapter 1, so nothing in the finale names a term from the list; the
history is in the ending transmissions and the Archive.

| slot | text | voice |
|---|---|---|
| pip first-asteroid | This is where you started. It is still yours. | `finale.pip-first-asteroid` |
| heading fleet | Your fleet | |
| label credits | Credits | |
| label ships | Ships | |
| label capitals | Capitals | |
| label claims | Claims staked | |
| label colonies | Colonies | |
| label buildings | Buildings standing | |
| label missions | Missions completed | |
| label places | Places charted | |
| label codex | Codex entries | |
| label ending | The Reach | |
| ending open | You opened the Reach. Everyone reads the Heart's record. | |
| ending license | You put the Heart under a coalition charter. | |
| ending seal | You sealed the Heart's control layer and kept every gate open. | |
| button hear-mara | Hear Mara | |
| button back | Back to the Reach | |
| journal story | The future of the Reach | |

<!-- check: retro -->

## Mara's retrospective (`content/finale.json`, `retrospective`) {gate: c1}

Picked in order, first match per slot (plan §4.3). One flag per line means the plan's combined slots ("the war:
`pledge.*` and `siege.by-*`"; "the Heart: `guardian.*` and `affinity.*`") cannot be one line without sixteen
variants, so each is split in two: the side, then how the line ended; the Guardian, then the relay. A full save hears 10 lines
(opening, Crown, first ship, Glassmother, war, war's end, Heart, affinity, ending, closing), about 150 words and under a
minute of voice. The plan's own slot table already has 8 slots against its "5 to 7 lines"; the split makes 10. Recorded in
DECISIONS; the owner can drop the two added slots (`war's end`, `affinity`) to get back to the plan's 8. Voice clips `finale.mara-<line id>`. Mara's register: contractions, understatement, "Kestrel" once.

| line id | slot | flag | text |
|---|---|---|---|
| `opening` | opening | always | When we first met, you were trying to register a rock. |
| `crown-fight` | crown | `crown.by-fight` | Then you put Kade's flagship on the rocks at Ore Crown. I heard it from three people. Two of them were Kade. |
| `crown-hold` | crown | `crown.by-hold` | Then you held Ore Crown against the Wake with turrets and stubbornness. Mostly stubbornness. |
| `crown-ceasefire` | crown | `crown.by-ceasefire` | Then you ended Ore Crown with two manifests and a hearing. Oriel still talks about the staple. |
| `ship-kept` | first ship | `yard.first-kept` | You kept your first hull. Ivo cried. He says it was the hall. |
| `ship-sold` | first ship | `yard.first-sold` | You sold your first hull to build a second. Ivo approved. He still has his, with something nesting in it. |
| `glass-calmed` | Glassmother | `glass.calmed` | You calmed the Glassmother with a scanner and patience. I'd have shot her. I'm glad you didn't ask me. |
| `glass-hunted` | Glassmother | `glass.hunted` | You ended the Glassmother's pain the hard way. Quill didn't say you were wrong. Neither will I. |
| `war-union` | war | `pledge.union` | You stood with the Union at the Siege Line. Ivo built you a capital and pretended it wasn't a thank-you. |
| `war-helix` | war | `pledge.helix` | You stood with Helix. Rook sent me a note about it. Four words. From her, that's a letter. |
| `war-red-wake` | war | `pledge.red-wake` | You flew Wake colours. Kade remembers everything he doesn't take. He didn't take you. |
| `war-charter` | war | `pledge.charter` | You stood with the charter captains. Sorrel stamped your pledge so hard the desk has a dent. |
| `end-fight` | war's end | `siege.by-fight` | And you ended the standoff the loud way. Lantern Row watched from the windows. |
| `end-sabotage` | war's end | `siege.by-sabotage` | And you blinded a flagship without firing on it. I'd have paid to see their faces. |
| `end-truce` | war's end | `siege.by-truce` | And you ended a war with a stamp and six power cores. Varga framed the stamp. |
| `heart-calmed` | Heart | `guardian.calmed` | At the Heart, the Guardian answered you with one note and lay down. Prism won't stop telling people. |
| `heart-hunted` | Heart | `guardian.hunted` | At the Heart, you broke the Guardian's vanes and walked in. Somebody had to. |
| `affinity-opened` | affinity | `affinity.opened` | You let that old relay read your ship. It knew it. I don't pretend to understand that, Kestrel. |
| `affinity-withheld` | affinity | `affinity.withheld` | You made PIP crack the relay's log by hand. He loved it. Don't tell him I know. |
| `ending-open` | ending | `ending.open` | And you opened it all up. I'll haul for whoever comes through. That's a lot of whoevers. |
| `ending-license` | ending | `ending.license` | And you put it under charter. I'll fill in the forms. Slowly. On principle. |
| `ending-seal` | ending | `ending.seal` | And you shut the part that tried to hold everything still. I'll keep hauling. Quieter lanes suit me. |
| `closing` | closing | always | Remember when all you wanted was a decent mining claim? |

<!-- check: ambience -->

## Ambience (`content/ambience.json`, T6; worksheets in `docs/design/living-world/places/`)

One row per entry. **lines** are `role: text`, lines separated by " / ". **gate** is the entry's `gate` (all fields
named are required unless marked `not`). Every entry carries a `minChapter`, even when a flag already implies it: the
spoiler test reads an ambience entry at its `minChapter` (default 1), so a flag-only gate would be read as chapter 1. **check** is the spoiler gate the script applies. Ids follow the built pattern
(`ambience.<place>.<name>`, notices `…notice.<name>`, radio `…radio.<name>`). Weights and cooldowns are on the place
cards; spoiler tier is `public` throughout except the one epilogue line that names Earth (tier `specialist`, reveal
`{ "flag": "heart.provenance" }`, its gate holds the flag). No line names a speaker; no line carries a dash or a
reference mark. The Heart Chamber has none (silent by design) and no `radioPace` (the loader refuses a pace with no
radio lines).

### Charter Ring `station.red-meridian.charter-ring` (radio in `sector.red-meridian.siege-line`)

| id | kind | where | title / source | lines | gate | check |
|---|---|---|---|---|---|---|
| `ambience.charter-ring.notice.vote-board` | notice | charter-ring | Vote of captains | Klykk Mutual: The vote is open. Captains pledge at their side's desk; pledges are filed with the chair. The chair does not accept pledges by shouting. | minChapter 7 · not `siege.begun` | c7 |
| `ambience.charter-ring.notice.house-rules` | notice | charter-ring | Mutual house rules | Klykk Mutual: No weapons drawn in the hall. No debts called in the hall. Debts may be discussed in the hall, at length, with refreshments. | minChapter 7 | c7 |
| `ambience.charter-ring.notice.long-slip` | notice | charter-ring | The Long Slip | Long Slip office: Capital berth, leased to the Belt Union by the hour. The kettle is missing. Questions to the Helix war table. | minChapter 7 | c7 |
| `ambience.charter-ring.notice.lantern-row` | notice | charter-ring | Lantern Row appeal | Klykk Mutual: Lantern Row asks for power cores, soup and patience. The Mutual will carry all three. Soup first. | minChapter 7 · `siege.begun` · not `siege.civilians-safe` | c7 |
| `ambience.charter-ring.notice.licensed-lanes` | notice | charter-ring | Licensed lanes | coalition desk: Lane licences issued here. Bring your charter number, your manifest and a second copy of your manifest. The desk keeps the first. | minChapter 7 · `ending.license` | c7 |
| `ambience.charter-ring.notice.public-reading` | notice | charter-ring | Public reading | Klykk Mutual: The Heart's record is read aloud every evening at the long table. Bring your own chair. Questions to the Archive, not to the reader. | minChapter 7 · `ending.open` | c7 |
| `ambience.charter-ring.counting` | overheard | charter-ring | | Union deckhand: Who's counting the votes? / Klykk clerk: The chair. The chair counts everything. It counted you coming in. | minChapter 7 | c7 |
| `ambience.charter-ring.free-lunch` | overheard | charter-ring | | free captain: Four desks, four speeches and a free lunch. / Helix aide: The lunch is Mutual. Nothing Mutual is free. | minChapter 7 · not `siege.begun` | c7 |
| `ambience.charter-ring.pledge-union` | overheard | charter-ring | | Union rigger: Heard the new captain signed with us. / Union rigger: Good. We needed someone who reads the contract. | minChapter 7 · `pledge.union` | c7 |
| `ambience.charter-ring.pledge-helix` | overheard | charter-ring | | Helix aide: The Director has a new captain on the board. / Helix aide: She said acceptable. Twice. I wrote it down. | minChapter 7 · `pledge.helix` | c7 |
| `ambience.charter-ring.pledge-red-wake` | overheard | charter-ring | | Klykk clerk: A captain pledged to the Wake, and filed it properly. / Klykk clerk: The Wake has never filed anything properly. The ledger is in shock. | minChapter 7 · `pledge.red-wake` | c7 |
| `ambience.charter-ring.pledge-charter` | overheard | charter-ring | | free captain: The harbourmaster stamped a pledge so hard the desk moved. / free captain: That's one of ours, then. | minChapter 7 · `pledge.charter` | c7 |
| `ambience.charter-ring.meal-service` | overheard | charter-ring | | resident: Is the meal service still open? / Klykk server: For now. We're sharing supplies. | minChapter 7 · `relay.read` · not `unlock.terminus` | m7 |
| `ambience.charter-ring.log-read` | overheard | charter-ring | | Union deckhand: Did you read the relay's log? / Helix aide: Everyone read it. Nobody agrees what it says. | minChapter 7 · `relay.read` | m7 |
| `ambience.charter-ring.after-war` | overheard | charter-ring | | Klykk clerk: The war is over. The arguments are not. / Klykk clerk: The arguments are billed by the hour. | minChapter 7 · `unlock.terminus` | m7 |
| `ambience.charter-ring.sealed` | overheard | charter-ring | | Helix aide: They shut the control layer. / Union rigger: And kept the gates. I'll take it. | minChapter 7 · `ending.seal` | m7 |
| `ambience.charter-ring.radio.neutral-hall` | radio | siege-line | Charter Ring | Klykk control: Charter Ring to all fleets. The hall is neutral. Leave your guns outside the ring. | minChapter 7 | c7 |
| `ambience.charter-ring.radio.berth-six` | radio | siege-line | Charter Ring berths | berth control: Berth four clear. Berth five clear. / berth control: Berth six has a Union hauler and a Helix corvette who both say they were first. | minChapter 7 | c7 |
| `ambience.charter-ring.radio.confirmed-arrival` | radio | siege-line | Ring logistics | logistics staff: We need a confirmed arrival, not an estimate passed through three different channels. | minChapter 7 · `relay.read` · not `siege.civilians-safe` | m7 |
| `ambience.charter-ring.radio.row-arrivals` | radio | siege-line | Ring logistics | logistics staff: Lantern Row arrivals logged. Soup on the lower deck. / logistics staff: Somebody find the Hearth's cook a chair. | minChapter 7 · `siege.civilians-safe` · not `unlock.terminus` | m7 |
| `ambience.charter-ring.radio.coalition-desk` | radio | siege-line | Coalition desk | coalition desk: Lane licences are valid at every checkpoint. Keep yours where the inspector can see it. | minChapter 7 · `ending.license` | m7 |

### Siege Line `sector.red-meridian.siege-line` (radio only)

| id | kind | where | title / source | lines | gate | check |
|---|---|---|---|---|---|---|
| `ambience.siege-line.radio.distances` | radio | siege-line | Siege Line traffic | traffic control: Union line holding distance. Helix line holding distance. / traffic control: Both lines measuring each other's distance. | minChapter 7 · not `unlock.terminus` | c7 |
| `ambience.siege-line.radio.not-a-prize` | radio | siege-line | Red Wake channel | Wake boatswain: Crews, the relay is not a prize. Repeat, the relay is not a prize. / Wake boatswain: Stop measuring it. | minChapter 7 · `siege.begun` · not `relay.read` | c7 |
| `ambience.siege-line.radio.row-dark` | radio | siege-line | Lantern Row | Row warden: Lantern Row is dark and empty. Thank you, whoever you were. / Row warden: Leave the lights. We're coming back. | minChapter 7 · `siege.civilians-safe` | m7 |
| `ambience.siege-line.radio.salvors` | radio | siege-line | Salvage channel | salvor: Salvors to the standoff clearing. Bring cutters. / salvor: Mind the plates. Some are still hot. | minChapter 7 · `siege.by-fight` | m7 |
| `ambience.siege-line.radio.array-dark` | radio | siege-line | Siege Line traffic | traffic control: The flagship's command array went dark last shift. Nobody fired. Nobody admits anything. | minChapter 7 · `siege.by-sabotage` | m7 |
| `ambience.siege-line.radio.both-won` | radio | siege-line | Charter Ring | Klykk control: Both flagships stood down under the truce. Both fleets say they won. / Klykk control: The chair has entered both claims. | minChapter 7 · `siege.by-truce` | m7 |

### The Den `station.red-meridian.den` (radio in `sector.red-meridian.red-wake-den`)

| id | kind | where | title / source | lines | gate | check |
|---|---|---|---|---|---|---|
| `ambience.den.notice.house-rule` | notice | den | House rule | the house: No shooting in the house. The house is everything inside the clamp. Outside the clamp, see the other rule. | minChapter 7 | c7 |
| `ambience.den.notice.guest-book` | notice | den | Guest book | the house: Sign in, captain. Name, ship and what you are not here to steal. The last line is optional but noticed. | minChapter 7 | c7 |
| `ambience.den.notice.prize-row` | notice | den | Prize row | prize master: Hulls on the prize row are for sale, for show or for argument. Ask before boarding. Ask twice before boarding the Helix one. | minChapter 7 | c7 |
| `ambience.den.notice.the-plate` | notice | den | The plate | the house: This plate came off the Crownbreaker. The Captain keeps it to remember what the Crown cost. Do not lean on it. | minChapter 7 | c7 |
| `ambience.den.dice` | overheard | den | | prize crew: Double or nothing on the next prize. / gunner: You said that about the last prize. / prize crew: And now we have nothing. Consistent. | minChapter 7 | c7 |
| `ambience.den.outside` | overheard | den | | deckhand: Can I shoot him outside? / bosun: Outside the clamp. And not during dinner. The Captain hears everything at dinner. | minChapter 7 | c7 |
| `ambience.den.share` | overheard | den | | gunner: The Captain says we get a share nobody can tax. / deckhand: What's a share? / gunner: Less than you think. More than Helix would give you. | minChapter 7 | c7 |
| `ambience.den.pledged` | overheard | den | | prize crew: We've a pledged captain flying with us now. / bosun: Then nobody touches their hold. House rule, extended. | minChapter 7 · `pledge.red-wake` | c7 |
| `ambience.den.visitors` | overheard | den | | deckhand: There's a Helix corvette at berth two. / bosun: Sign it in the book. Under visitors, not prizes. Yet. | minChapter 7 | c7 |
| `ambience.den.soup` | overheard | den | | cook: The Choir's soup recipe. Took me a year to get it. / gunner: It's terrible. / cook: That's how you know it's the real one. | minChapter 7 | c7 |
| `ambience.den.never-over` | overheard | den | | gunner: War's over. / bosun: It never is. The prices just change. | minChapter 7 · `unlock.terminus` | m7 |
| `ambience.den.summary` | overheard | den | | deckhand: Read the Heart's record? / bosun: Read the summary. The summary was long enough. | minChapter 7 · `heart.provenance` | m8 |
| `ambience.den.radio.clamp` | radio | red-wake-den | Den clamp | clamp control: Clamp mouth open. Mind the teeth. They are decorative. Mostly. | minChapter 7 | c7 |
| `ambience.den.radio.prize-in` | radio | red-wake-den | Prize row | prize master: Prize coming in on tow. Clear the row and fetch the paint stripper. | minChapter 7 | c7 |
| `ambience.den.radio.scrap-burn` | radio | red-wake-den | Den traffic | clamp control: Scrap burn's hot to the south-east. If you're salvaging it, bring your second-best hull. | minChapter 7 | c7 |
| `ambience.den.radio.muster` | radio | red-wake-den | Red Wake channel | Wake boatswain: Prize crews to the Siege Line. Harpoons greased. Manners optional. | minChapter 7 · `siege.begun` · not `unlock.terminus` | c7 |

### Forge Graveyard `sector.red-meridian.forge-graveyard` (radio only)

| id | kind | where | title / source | lines | gate | check |
|---|---|---|---|---|---|---|
| `ambience.forge-graveyard.radio.range` | radio | forge-graveyard | Old Union range | range machine: Range target nine. Ready. / range machine: Range target nine. Ready. | minChapter 7 | c7 |
| `ambience.forge-graveyard.radio.bloom` | radio | forge-graveyard | Salvage channel | salvor: Reactor bloom to the north-east. If your heat gauge moves, you're too close. | minChapter 7 | c7 |
| `ambience.forge-graveyard.radio.promise` | radio | forge-graveyard | Salvage channel | salvor: The Unfinished Promise is still drifting. / salvor: Somebody should finish it. Or at least tow it. | minChapter 7 | c7 |

### Gatewatch `station.terminus.gatewatch` (radio in `sector.terminus.broken-gate`)

| id | kind | where | title / source | lines | gate | check |
|---|---|---|---|---|---|---|
| `ambience.gatewatch.notice.camp-rules` | notice | gatewatch | Camp rules | Choir of Routes: Sing on the hour. Do not sing on the half hour; the ring is resting. Leave a lantern lit for the next camp. | minChapter 8 | c8 |
| `ambience.gatewatch.notice.survey-crews` | notice | gatewatch | Survey crews wanted | Choir of Routes: Survey crews wanted for the Heart's lanes. Open contracts, open records, open tea urn. Sign at the long tent. | minChapter 8 · `ending.open` | c8 |
| `ambience.gatewatch.notice.checkpoint-forms` | notice | gatewatch | Checkpoint forms | coalition desk: Checkpoint forms, in triplicate. The Choir sings them in one copy. The coalition does not accept the song. | minChapter 8 · `ending.license` | c8 |
| `ambience.gatewatch.notice.research-rota` | notice | gatewatch | Research rota | Farwatch office: Heart survey rota. Farwatch on the odd watches, the Choir on the even, Dr. Quill on all of them. | minChapter 8 · `ending.seal` | c8 |
| `ambience.gatewatch.shy` | overheard | gatewatch | | Choir singer: It didn't answer again. / Choir elder: It will. Rings are shy. | minChapter 8 · not `unlock.heart-chamber` | c8 |
| `ambience.gatewatch.scarves` | overheard | gatewatch | | Choir singer: Auntie says to wear a scarf at the ring. / Choir elder: Auntie says that about everything. She is usually right about scarves. | minChapter 8 | c8 |
| `ambience.gatewatch.no-record` | overheard | gatewatch | | Choir singer: I asked the Archive what my name means. / Choir elder: And? / Choir singer: No record. It was very polite about it. | minChapter 8 | c8 |
| `ambience.gatewatch.singing-back` | overheard | gatewatch | | Choir singer: It's singing back! / Choir elder: It is singing. Whether it is singing back is a separate question. | minChapter 8 · `unlock.heart-chamber` | c8 |
| `ambience.gatewatch.first-camp` | overheard | gatewatch | | Choir elder: The first camp left in good order. / Choir singer: Where did they go? / Choir elder: Home, I hope. They left their lanterns. | minChapter 8 | c8 |
| `ambience.gatewatch.imported` | overheard | gatewatch | | trader: Phase matrices, relic cores, fuel cells. / pilot: At these prices? / trader: At the end of the map, everything is imported. Including me. | minChapter 8 | c8 |
| `ambience.gatewatch.radio.beacons` | radio | broken-gate | Choir beacon chain | beacon keeper: Beacon one to beacon six, to the ring. In tune. / beacon keeper: Rill says to say so. | minChapter 8 · `gate.beacons-lit` | c8 |
| `ambience.gatewatch.radio.lanterns` | radio | broken-gate | Gatewatch | Choir warden: Gatewatch to arriving ships. Berth by the lanterns. The ones that are lit. | minChapter 8 | c8 |
| `ambience.gatewatch.radio.sentry` | radio | broken-gate | Gatewatch | Choir warden: A sentry woke by the south mast. It went back to sleep. Please do not wake it again. | minChapter 8 | c8 |

### Broken Gate `sector.terminus.broken-gate` (radio only)

| id | kind | where | title / source | lines | gate | check |
|---|---|---|---|---|---|---|
| `ambience.broken-gate.radio.dark` | radio | broken-gate | Ring telemetry | ring telemetry: Ring: no power. Masts: three. Heading held. | minChapter 8 · not `unlock.heart-chamber` | c8 |
| `ambience.broken-gate.radio.lit` | radio | broken-gate | Ring telemetry | ring telemetry: Ring: power steady. Lane: open. Heading held, as before. | minChapter 8 · `unlock.heart-chamber` | c8 |

### Archive `sector.terminus.archive` (radio only)

| id | kind | where | title / source | lines | gate | check |
|---|---|---|---|---|---|---|
| `ambience.archive.radio.index` | radio | archive | Archive | archive lens: Archive index open. Readers welcome. State your request at the lens. | minChapter 8 | c8 |

### Epilogue (Reach-wide; every entry gated on `heart.provenance`, never on `minChapter` 8 alone)

| id | kind | where | title / source | lines | gate | check |
|---|---|---|---|---|---|---|
| `ambience.epilogue.new-report` | overheard | `station.anchor.dock-nine` | | dock worker: Did you read the new report? / dock worker: Half of it. I still have a shift. | minChapter 8 · `heart.provenance` | m8 |
| `ambience.epilogue.introduction` | overheard | `station.nacre.farwatch-lab` | | researcher: We'll need to change the introduction. / researcher: And preserve the old version. | minChapter 8 · `heart.provenance` | m8 |
| `ambience.epilogue.next-shipment` | overheard | `station.drift.freeport` | | port resident: Do you think it changes anything for us? / port resident: Ask me after the next shipment. | minChapter 8 · `heart.provenance` | m8 |
| `ambience.epilogue.open-reading` | overheard | `station.kepler.crown-watch` | | claims clerk: They're reading the Heart's record on the open channel again. / miner: The part about Earth? / claims clerk: All of it. Someone keeps asking for the old text. | minChapter 8 · `heart.provenance` · `ending.open` (tier `specialist`, reveal flag `heart.provenance`) | m8 |
| `ambience.epilogue.notice.price-board` | notice | `station.cinder.foundry-exchange` | Price board | Foundry Exchange: Buying prices down across the Reach since the Heart's lanes opened. The Exchange regrets nothing and is hiring. | minChapter 8 · `heart.provenance` · `ending.open` | m8 |
| `ambience.epilogue.radio.new-lanes` | radio | `sector.anchor.dock-nine` | Dock Nine traffic | traffic control: Twelve in the arrival queue, three off lanes nobody had flown before. Patience, captains. | minChapter 8 · `heart.provenance` · `ending.open` | m8 |
| `ambience.epilogue.charter-number` | overheard | `station.kepler.helix-gate` | | coalition inspector: Charter number? / captain: Same as yesterday. / coalition inspector: Then you won't mind me reading it again. | minChapter 8 · `heart.provenance` · `ending.license` | m8 |
| `ambience.epilogue.notice.licensed` | notice | `station.anchor.dock-nine` | Licensed lanes | coalition desk: The Heart's lanes are licensed under charter. Contract pay is up on every board. So is the paperwork. | minChapter 8 · `heart.provenance` · `ending.license` | m8 |
| `ambience.epilogue.counting` | overheard | `station.drift.freeport` | | Klykk clerk: The coalition wants every crossing counted. / harbour hand: Who's counting? / Klykk clerk: The arbiter. The arbiter is always counting. | minChapter 8 · `heart.provenance` · `ending.license` | m8 |
| `ambience.epilogue.odd-watches` | overheard | `station.nacre.farwatch-lab` | | researcher: The Heart survey's on the odd watches now. / researcher: Good. The reef's been quiet since they shut it. I can hear myself think. | minChapter 8 · `heart.provenance` · `ending.seal` | m8 |
| `ambience.epilogue.quiet-road` | overheard | `station.pale.procession-watch` | | hauler: Haven't seen an old machine wake up in weeks. / Choir singer: The road is quieter. We sing it anyway. | minChapter 8 · `heart.provenance` · `ending.seal` | m8 |
| `ambience.epilogue.notice.heart-archive` | notice | `station.nacre.farwatch-lab` | Heart archive | Farwatch office: The Heart's record is held at Farwatch and Gatewatch. Readers by appointment. Dr. Quill reviews every request herself. | minChapter 8 · `heart.provenance` · `ending.seal` | m8 |

### Sound pools and radio pace (one of each per sector; cues synthesized, two seconds at most)

| sector | cues (new cues marked new) | gapSeconds | level | radioPace quietShare |
|---|---|---|---|---|
| `sector.red-meridian.siege-line` | `ambient.far-guns` (new), `ambient.relay-pulse` (new), `ambient.berth-bell` (new), `ambient.gavel-tap` (new) | 12 to 36 | 0.5 | 2 (the Charter Ring shares it) |
| `sector.red-meridian.red-wake-den` | `ambient.clamp-groan` (new), `ambient.dice-rattle` (new), `ambient.chain-clank` | 10 to 30 | 0.5 | none (default 1) |
| `sector.red-meridian.forge-graveyard` | `ambient.hull-creak`, `ambient.range-ping` (new), `ambient.hull-tick` | 30 to 90 | 0.4 | 3 |
| `sector.terminus.broken-gate` | `ambient.held-tone` (new), `ambient.lantern-tick` (new), `ambient.static-wash` | 30 to 90 | 0.38 | 3 (Gatewatch shares it) |
| `sector.terminus.archive` | `ambient.page-tick` (new), `ambient.deep-hum` | 50 to 150 | 0.33 | 4 |
| `sector.terminus.heart-chamber` | `ambient.core-drone` (new), `ambient.arc-crackle` (new, unless T1's arc band brings one) | 20 to 60 | 0.4 | none (no radio lines) |

<!-- check: end -->

## Alternatives (skill pass 8: major concepts)

| Concept | Alternatives considered | Chosen, and why |
|---|---|---|
| How the four sides state their case (7.1) | (a) one long Zekk speech summarising all four; (b) four separate contact scenes only; (c) one chained "vote" scene, each speaker in their own voice, PIP closing | (c): the plan asks for "one dialogue, four speakers in turn" (§2.1); each speaker gets one box and one joke, and PIP's close ties them to M4 (three plans for one ring) without a recap. The contact scenes then hold the pledge itself, so nobody repeats the case twice in a row. |
| The affinity choice (7.3) | (a) a yes/no before the relay fight; (b) a choice after the log opens, about whether to tell anyone; (c) the lock reaches for the core, and the player lets it read the ship or makes PIP go by hand | (c): it is the plan's "how to use the affinity" (Creative Directions §8), it costs nothing in play, both answers open the log, and each answer earns a different small line later (Mara's retrospective). It never says why the relay knows the ship. |
| Telling M8 (8.2) | (a) one Archivist speech; (b) PIP alone; (c) four numbered sources, three voices (the Archivist for the records, PIP and Quill for the comparison) | (c): "no single convenient hologram" (World Bible §1.2). Numbering is the Archivist's habit, so the structure is in character; Quill speaks the plain sentence ("The Meridian were ancient humans") because she is the one who revised her catalogue in M6, and PIP keeps MH-02 for the close. |
| The decision layout (8.3) | (a) PIP explains the choices; (b) the council speakers' last words before each button; (c) the Archivist lays out effects without ranking, PIP gives MH-03 | (c): the plan's (§4.1). The Archivist cannot advise by card, so the layout is neutral by construction; PIP's line says he will not choose either. |
| Mara's retrospective shape | (a) 5 to 7 fixed lines; (b) one line per slot, first match; (c) the plan's slots with the two combined slots split | (c): one flag per line makes the plan's combined slots impossible without 16 variants; splitting keeps every variant short and specific. |

## Diagnosis (skill pass 3)

### Jokes in the batch (owner: the comedy must survive)

| # | Where | Joke | Mode (speaker's card) |
|---|---|---|---|
| 1 | `zekk.vote-call/call` | "on every open channel in the Reach, and several that are closed" | Zekk's ritual over-statement |
| 2 | `zekk.vote-call/call` | "I chair it, because nobody trusts anyone else to count." | Klykk arithmetic |
| 3 | `zekk.vote-call/why` | a captain with no flag "the most beautiful thing at any vote. Every side wants to owe you first." | debt as affection |
| 4 | `zekk.charter-ring/open` | every side has also filed a claim against every other side | bureaucratic escalation |
| 5 | `zekk.charter-ring/rules` | "The Mutual does not do refunds. It does not know the word." | Klykk deadpan |
| 6 | `vote-rook` | "Dependable is less romantic than rights. It also works." | Rook's euphemism turned blunt |
| 7 | `vote-kade` | "The chest stays at the Den. Of course it does." | Kade, self-aware pirate |
| 8 | `vote-sorrel` | "Mine included, and I collect them." | Sorrel caught by her own job |
| 9 | `zekk.charter-ring/filed` | filed "between a berth dispute and a debt of honour older than this Ring" | ledger texture |
| 10 | `zekk.charter-ring/terminus` | arbiter of a finished war: "a very good chair in an empty hall" | Zekk's melancholy comic |
| 11 | `zekk.charter-ring/council-done` | "I counted the words. Director Rook wins on number." | arithmetic |
| 12 | Ivo `meet` / Rook `meet` / Long Slip notice | the kettle: Ivo's berth is "the only one with a kettle"; Rook's table has "a kettle Ivo has not yet noticed is missing"; the notice: "Questions to the Helix war table." | running gag across three places (new) |
| 13 | Ivo `pledge-union` | Zekk "will want it in triplicate. He'll accept it once." | Ivo's bureaucracy jokes |
| 14 | Ivo `after-war` | "I'll give you the Union rate. It's the same rate. I'll say it nicer." | Ivo |
| 15 | Rook `pledged-now` | "The Consortium's welcome pack is a form. I have filled it in for you." | Rook |
| 16 | Rook `siege-read` | WC-05, then "I have written that down. I may need it later, against myself." | Rook self-aware |
| 17 | Rook `after-war` | "The board would like to hire you. I told them you would invoice." | Rook |
| 18 | Sorrel `toll` | "Harbour dues. Different word, same stamp." | Sorrel |
| 19 | Sorrel `pledged-now` | free captains "complain the whole way, which is how you know they're loyal" | Sorrel |
| 20 | Kade `share` | "I will build a dock and charge for parking… I will explain it when you are older." | Kade (callback to "charges the dead for parking") |
| 21 | Kade `after-war` | the house rule held; a plate for it "next to the Crownbreaker's" | callback |
| 22 | Brrk `shares-*` | each share is one deck; "I checked twice, on two arms. The third arm is for the sandwich." | Brrk (third arm, sandwich) |
| 23 | Brrk `wait` | "I will sell you most of one! Most is the best part." | Brrk |
| 24 | Vess `which` | ships named for what they meant to do, "still meaning it" | Vess, dry |
| 25 | Vess `garden` | the moss "took longer to grow than your ship took to build" | Vess's garden |
| 26 | Mara `brief` | "Big. Expensive. Very you." | Mara understatement |
| 27 | Mara `siege` | "If you want a second opinion: Dory Kask's on the Row." | Mara pun |
| 28 | Varga `wait` | "asked for a customs officer every side would trust, and settled for one every side has been audited by" | Varga deadpan about her job |
| 29 | Varga `wait` | the coffee machine "came with me. It still does not work." | callback |
| 30 | Varga `filed` | "For once, a file of mine is not pending. I may frame the stamp." | callback (pending file) |
| 31 | Dory `meet` | "I came out here for some quiet. I picked a habitat between two fleets." | Dory gallows understatement |
| 32 | Dory `convoy` / `again` | the Hearth has the soup; "Not going anywhere, literally." | callback |
| 33 | Dory `pods` | lifepods: "They're light. They complain a lot." | Dory |
| 34 | PIP `chapter-seven-one/good` | four speeches without leaving: "the hardest part of any vote" | PIP statistics |
| 35 | PIP `chapter-seven-two/note` | "I have opened a page. It is a large page." | callback |
| 36 | PIP `relay-log/opened` | "I do not like that sentence either." | callback (M3 "I dislike the implications of that sentence") |
| 37 | PIP `relay-log/who` | "The shelf is getting crowded." | PIP filing |
| 38 | PIP `chapter-seven` | "Nobody won it. Everybody signed something." | PIP |
| 39 | Kade `standoff-brief/red-wake` | "the Klykk's truce, if you are feeling expensive" | Kade |
| 40 | Auntie `gatewatch-call` | "We are watching the gate. …We are not good at names." / "Bring a scarf." | Auntie |
| 41 | Auntie `gatewatch-call/why` | the Archive "declined, beautifully" | Auntie |
| 42 | Auntie `opinions` | "Never rent a relay from a choir. That one is right." | her wrong-proverb pattern, inverted |
| 43 | Auntie `after` | "Prism always goes ahead to listen." | Auntie |
| 44 | Rill `meet` | "You ended a war and you're still not famous. I checked." | callback |
| 45 | Rill `meet` | "Choir prices, which are normal prices, sung." | Rill |
| 46 | Rill `lit-now` | the ring "didn't answer, but it heard. That's more than most audiences." | Rill |
| 47 | Archivist `what` | "You are catalogued provisionally, under visitors." | archival scruple (new card) |
| 48 | Archivist `after` | "a new index for the arguments it has caused… Both from Dr. Quill." | archival scruple |
| 49 | Quill `meet` | borrowed "a desk… a lamp, and most of their patience" | Quill's one dry turn |
| 50 | Prism `meet` | "I am a coward with excellent hearing." | Prism |
| 51 | Prism `heart-call` | "It sleeps loudly." | Prism |
| 52 | PIP `heart-record/pip` | "I will need a new shelf. Possibly a new archive." | PIP filing |
| 53 | PIP `chapter-eight-two` | the sides "would like to tell you what to decide. All of them. Separately." | PIP |
| 54 | Rook `council` | "I would like ours signed by people who can be sued." | Rook |
| 55 | Zekk `council/close` | "the chair has no vote. The chair has never been happier." | Zekk |
| 56 | PIP `ending-license` | "There will be forms. I have filled in the first ones." | PIP |
| 57 | Mara retrospective | Kade "Two of them were Kade"; "Mostly stubbornness"; "From her, that's a letter"; "That's a lot of whoevers"; "Slowly. On principle." | Mara |
| 58 | ambience | the chair counted you coming in; nothing Mutual is free; the ledger is in shock; the arguments are billed by the hour; the Den's guest book; "Ask twice before boarding the Helix one"; dice "Consistent."; rings are shy; "Including me."; range target nine | per role |

### Read-back against the watchlist (first draft, before revision)

| Code | Where | Finding |
|---|---|---|
| T23 (one tic for everyone) | PIP `choose-*`, PIP `ending-open`, Brrk `shares-*`, Helix aide line | "Twice." closed four lines by three speakers. |
| T29 (recap) | PIP `chapter-seven/note` | repeated Zekk's "from the relay's last entries" two screens later. |
| T23 | Mara retrospective `end-sabotage` | "Very you." used twice by Mara in one chapter span (`brief` and the retrospective). |
| A40-adjacent (state fit) | Ivo `pledged` | "Whoever you're with" read oddly to a Union pledger, who also opens this node. |
| Box | `zekk.vote-call/why`, `pip.ending-open/note`, `pip.ending-seal/note` | pages of 54, 54 and 52 words (script). |
| Spoiler (test reading) | ambience entries gated on flags only | the test reads an ambience entry at its `minChapter` (default 1); the epilogue's Earth line would read as chapter 1. |
| T17 (aphorism) | Varga `evidence-drive` ("The best evidence is the kind that fell off the thing it describes"), Vess `which`, Auntie `why` ("A route that ends is the saddest song there is") | checked: each is concrete and in that speaker's humour mode (Varga's deadpan, Vess's brevity, the Choir's song talk). Kept on purpose. |
| Soft flag "quietly" | Prism `guardian` ("One way, it ends quietly.") | literal (Prism hears everything) and the punchline. Kept. |
| T26 | Vess `which` | Vess names hulls, not positions (positions are T2's). Clean. |
| T04, T06, T07, T12, T14, T19, T28 | whole batch | none found. |

## Surgical revision (skill pass 4)

Only the lines diagnosed above changed; every other line is the first draft, word for word.

| Where | Before | After | Fixes |
|---|---|---|---|
| PIP `choose-*` (4 nodes) | I have run the numbers. All of them. Twice. | I have run the numbers. All of them. | T23 |
| PIP `ending-open/note` | Director Rook has said so. On the record. Twice. | Director Rook has said so, on the record. | T23, page length |
| PIP `ending-open/note` | Station prices are already coming down. More traffic on the lanes, more calls for help, more salvage. | Station prices are coming down. More traffic, more calls for help, more salvage. | page length (54 → 46) |
| PIP `chapter-seven/note` | the final gate's coordinates, from the relay's last entries. | the final gate's coordinates. | T29 |
| Mara retrospective `end-sabotage` | Quiet. Very you. | I'd have paid to see their faces. | T23 |
| Ivo `pledged` | Whoever you're with, | Union or not, | state fit |
| `zekk.vote-call/why` | Every side wants to be the first to owe you. / The lane to Red Meridian is on the east side of Ore Crown. | Every side wants to owe you first. / Red Meridian's lane is on the east side of Ore Crown. | page length (54 → 48) |
| `pip.ending-seal/note` | one page with the record and the sign-off | the record sentence and the sign-off on their own page; "stopped pulling" → "stopped"; "a new index" → "an index" | page length (52 → 2 pages) |
| Ambience (45 rows) | flag-only gates | each gate also carries `minChapter` 7 or 8 | spoiler test reading |

**Jokes:** 58 listed, all kept. Added in revision: none. Cut: none ("Twice." was a tic, not a joke; Brrk's "checked
twice, on two arms" and the Helix aide's "She said acceptable. Twice." keep theirs, because there the count is the
joke).

## Departures from the plan, and slots not filled

**Departures** (each recorded in DECISIONS; the owner can overrule any):
1. **Two new flags**, `war.pledged` (set by every pledge choice) and `siege.standoff-over` (set by 7.3's `standoff`
   stage). Without them Zekk's dialogue needs 14 entries and Ivo's 10, and the loader allows 8. The plan (§5.1) allows a
   ticket to add an id if it records it and tells the lead; T6 must add them to the pledge choices and the stage.
2. **Mara's retrospective has 10 slots, not 5 to 7** (two combined slots split; see that section).
3. **One more PIP news line**, `GUARDIAN_NEWS` (`pipnews.heart-guardian`), for the plan's "same words from PIP on both
   routes" (§2.5), which had no constant; and one finale clip, `finale.pip-first-asteroid`, for PIP's line, which had
   none.
4. **"Arc coils", not "shield coils"**: `resource.shield-coil` is named Arc coil on screen (`content/resources.json`).
5. **The council and the decision dialogue name no history term.** The plan allows M8 words in 8.3, but the spoiler
   test reads both as chapter 1 (no mission names them), so they argue about the Heart's control only. The history is in
   the M8 transmission, HEART_CLUE, the ending transmissions and the epilogue.
6. **Clue lines are held to 50 words** (the built clues M3 and M6 run to about 80); the plan asked only for 30 s.
7. **The relay boss's phase ids** (`pulse`, `second-pulse`) and the objective ids are proposals; T2 and T6 own ids.
8. **The decision dialogue has 4 layout and 4 choose nodes with identical text**, because the license choice's +10 goes
   to the pledged side and a requirement cannot be negated; the plan described one node.

**Not filled:** nothing in the ticket's list is missing. Outside the list and left to their tickets: the
Worldbreaker's and Meridian One's hull texts (T6, plan §3.5), the wing names (T2; suggestions "Union claim guard",
"Helix lance", "Red Wake prize crews", "Charter free captains"), the voice cast entry for Archivist-7 (T6, after the
owner keeps the card), the Homecoming choice in `dialogue.mara.homecoming` (T7), and the side contracts' words (T6).

## Release check (skill pass 5)

**Script output** (the one-off check, run on this file as committed):

```text
Checked: 34 dialogues, 153 nodes, 217 pages, 243 choices, 245 unique voice ids;
         4 clue/news lines, 132 mission cells, 48 boss cells, 18 finale cells, 23 retrospective lines, 74 ambience entries.
Failures: none.
Review hits (OPEN items and writers' rules; read by a person, not failures): 2
  review L1685 dialogue.archivist.heart-record/provenance [why only one] gate m8: "took root"
  review L2159 [a date or year count] gate c7: "500"
```

What the script checks: every `line` block through the game's own `lintNarrativeText` and `wordCount`
(`src/application/text-layout.ts`: balanced capital `[[ ]]`, no em dash, no empty page or line, 50 words a page) and
600 characters a node; pages against voice ids (one clip a page, ids `<file stem>.<node>[.pN]`, unique across the
batch); speakers and expressions against `content/portraits.json` (plus Archivist-7's two); choice text 120 and
requirement text 120; mission limits (title 40, summary 320 and 50 words, stage 120, objective and route 90, shorts 24
and 12 with the HUD's rules, reward 160, lock 160, run label 40, no markup); boss limits (telegraph 70, banner 28 in
capitals with no colon, title 40, pacify 140); ambience limits per kind, roles present and never a named speaker; em
and en dashes everywhere; and each text against the test's spoiler patterns at its gate (c1/c7 none; m7 allows the
total-control words; arc allows the seeding words; m8 allows the history words; "hydra", "manuscript" and prophecy
never). Review hits are OPEN items for a person to read. A negative run (Earth, an em dash, "total control", "seeded
worlds" and "manuscript" planted in a chapter 7 line; a 49-character title; a named speaker as an ambience role) failed
on each.

**Review hits, read:** "took root" in `archivist.heart-record/provenance` is the plan's sentence; it says the home world
is the one settlement that took root and gives no reason, so "why only one" stays open. "500" is "about 1,500 out", a
distance.

**Ids and links:** every `next` names a node in the same dialogue; every entry names a node that exists; flags are
those of plan §5.1 plus the two above. Effects are written in the plan's shapes; T6 types them exactly.

**For T6 when wiring:**
- Register the new texts in `tests/unit/spoiler-gates.test.ts` at their reveal points (plan §1.5): HEART_CLUE and the
  epilogue line at M8 (`heart.provenance`), ARCHIVE_CLUE at chapter 8 after `archive.authenticated` ("seeded"). The
  test today reads clue constants it lists by hand, some at chapter 1.
- Tell RELAY_CLUE after `dialogue.pip.relay-log` closes, and HEART_CLUE after `dialogue.archivist.heart-record` closes.
- Check each direction word against the built sectors (east side of Ore Crown; south-east for the Forge Graveyard lane;
  the relay east of the Charter Ring and the standoff east of the relay; the command array south-east; Lantern Row and
  its pods south; masts north, east and south of the ring; the Archive gate north; the reactor bloom north-east; the
  scrap burn south-east). They are the plan's coordinates; T2 and T3 may move things.
- Render every clip after the owner reads the lines and keeps the Archivist card (voices are on hold until then).

## Rubric (bible §15; 0 to 4, one line of evidence each)

| Scene | Attention | Momentum | Voice | Human truth | Economy | Interactivity | Clarity | Continuity | Delivery | Distinct | Mean |
|---|---|---|---|---|---|---|---|---|---|---|---|
| The vote (`zekk.charter-ring` open → close) | 3: one box a speaker | 3: ends on "pledge where you like" | 4: five voices, five modes | 3: each side's want is a real want | 3: 4 short boxes and a close | 3: rules and advice optional | 4: port and chest in each box | 4: M4's three plans paid | 3 | 4 | 3.4 |
| Pledge contacts (Ivo, Rook, Sorrel, Kade) | 3 | 3 | 4: kettle, form, stamp, parking | 3 | 3: 3 pages max | 3: pledge, ask, leave | 4: chest and port every time | 4: callbacks | 3 | 4 | 3.4 |
| Capital (Ivo offer/promise, Brrk, Vess, Mara) | 3 | 3: two-step pick, then four ways | 4 | 3 | 3: promise text duplicated by hull | 3 | 4: four ways in one node | 3 | 3 | 3 | 3.2 |
| The relay log and affinity | 4: the M7 turn | 4 | 4: PIP's two answers | 4: "signed by people who were sure" | 3: three short pages | 4: a real choice, no cost | 4 | 4: M1, M3, M5 paid | 3 | 4 | 3.8 |
| Siege contacts (Varga, Dory, standoff brief) | 3 | 4 | 4 | 3 | 3 | 3 | 4: every route named | 3 | 3 | 3 | 3.3 |
| Gatewatch and the Archive (8.1) | 3 | 3 | 4: the Archivist's new voice | 3 | 3 | 3 | 4 | 4: M6's register | 3 | 4 | 3.4 |
| The Heart (Prism, Guardian, M8) | 4 | 3: five boxes before control returns, all optional except the first | 4 | 4: "Before home." | 3 | 3: one question at the end | 4: four sources numbered | 4: M3, M5, M6 paid | 3 | 4 | 3.6 |
| Council and decision | 3 | 3 | 4 | 4: three defensible positions | 3: layout is long but required | 4: the decision | 4: effects in plain words | 4: M4's plans return | 3 | 3 | 3.5 |
| Endings, finale, retrospective | 3 | 3 | 4: Mara | 4: no verdict | 4 | 3: retrospective optional | 4 | 4: the first rock | 3 | 4 | 3.6 |
| Ambience (74 entries) | 4: 4 to 25 words | N/A | 3: roles distinct | 3 | 4 | N/A | 3 | 4: state variants | 3 | 3 | 3.4 |

Delivery is scored 3 throughout because no clip is rendered yet (voices on hold); it is not verified in the real box.
No hard failure found: essential information is in each scene's objective text and one box of its giver; no path is
broken by these words; no spoiler term appears before its gate; no truncation by the limits.

## Pass checklist (skill)

| Item | Result |
|---|---|
| Load cards (new cards to the owner first) | Done. All speakers' cards read; the Archivist-7 card written in `character-voices.md` and marked "TO THE OWNER"; its lines are drafted here only so the owner can judge the card, and nothing in its voice is wired before the owner keeps it. |
| Scene packet and context verified | Done: resource and hull names, the module locker, box limits, the spoiler test's reading of dialogues and ambience, cast continuity (see Architecture). Directions are the plan's coordinates (T6 rechecks against the built sectors). |
| Purpose and layer A per scene | Done (Architecture; layer A is in objective texts and one giver box per scene). |
| Jokes listed | Done: 58. |
| Diagnosis with codes | Done. |
| Surgical revision with kept lines | Done: 9 revisions; every other line kept as drafted; jokes kept 58, added 0, cut 0. |
| Automated release check | Done: the script above (tokens, em and en dashes, `[[` closed, 50 words a page, pages against clips, limits, spoiler terms by gate). Failures: none. |
| Ids and links untouched | Done for this pass (new content: ids follow plan §5.1; two new flags recorded). |
| Per-scene rubric with evidence | Done; mean 3.2 to 3.8, nothing under 3. |
| Fit in the real box | Not possible yet: nothing is wired or rendered (T6, T5). Character and page limits are checked against the loader's numbers. |
| Owner review | Not done: these words, the Archivist card and the departures go to the owner before T6 wires them. |
