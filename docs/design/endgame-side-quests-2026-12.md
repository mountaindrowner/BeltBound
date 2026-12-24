# Side quests and the endgame (build plan)

Ticket M8-ENDGAME-PLAN, 2026-12-24. Paper only: no game code, content, art or save change is made by this ticket.
Everything here is PROPOSED and candidate until the owner reads it. Numbers are drafts for a balance run. This is
ticket T7 of `docs/design/campaign-ch7-8-2026-12.md` (§5.3, "T7 M8-ENDGAME (later, its own paper)"), written to the
same pattern: one shared id and contract table (§9) that every ticket uses exactly, and tickets in waves (§10).

## 0. What the owner gets (plain words)

- **Sixteen side quests**, one or two in every system, 15 to 40 minutes each. Four are the late ones the chapter 7
  and 8 plan named: **Broken Oath** and **Fleet of One** in Red Meridian, **Ghost in the Gate** in Terminus and
  **Homecoming** after the finale, where Dock Nine throws you a party at the rock you started on. The other twelve are
  the masterplan's earlier quests (a missing miner on her last shift, a Klykk "fortune", a wreck with three names
  painted on it, frozen cargo before the comet passes, and so on). Most have a way through without a fight.
- **An endgame that opens with the charter** you get at the end of 8.3:
  - **Elective events:** eight replayable challenges (the Comet Maw again, a flagship range trial, a two-claim
    defence, an Armada run and more). You pick the difficulty, 1 to 5, before you start, and can add challenge
    conditions (fixed loadout, escort-only, pacifist, low-cost) for extra pay. One of the eight depends on your ending.
  - **Legacy blueprints:** six Meridian plans (a power core, a fast cutter, plating, a shield lattice, the Reliquary
    hull, a recipe that makes exotic matter). Archivist-7 restores five of them for relic materials; Ghost in the Gate
    gives the sixth. Each plan can be built as often as you like at your own yard. They are the endgame's big sinks.
  - **Five mastery goals** (Industrial, Collector, Fleet, Explorer, Commerce), three parts each, shown on a new
    Charter page in the Journal. They pay titles, a hull decal, a standing discount and a small monument at your home
    claim. No extra combat power.
- **Nothing is locked.** Every side quest stays open once it unlocks, every ending gets the same number of electives,
  and mastery counts from the day this update loads.
- **No paid art is needed.** Liveries are colour swaps, decals and monuments are drawn by code, and every new place
  reuses existing sprites. **No new speakers**: every line is spoken by someone who already has a voice card and a
  face, with the same free local voice tool.

**Sources** (authority order per CLAUDE.md; Parts I and II first):
- masterplan Part II §12.4 (mission grammar; "16 original side quests ... Author actual text, triggers, objectives,
  reward values and complete branches before marking content done"), §15 (M5 "final choices, endgame");
- Part III v1.1 §7 ("Preserve all 24 main missions and 16 original optional quests"), §10 (the celebration at the
  original colony, the radio montage and the ship exhibition), §12;
- Part IV v1.0 §11 (the 16 side quests, repeatable contracts, dynamic events), §12 (endgame and completion goals),
  §2 and §3 (time budget, map, unique sites);
- `docs/design/campaign-ch7-8-2026-12.md` (§4.4 postgame state, the T7 block, D23), DECISIONS 2026-12-23 (M8-*);
- `narrative/doctrine/` and the narrative-writing skill (layers, budgets, cards before lines), `narrative/style/`
  cards, `docs/design/living-world/CANON_LEDGER.md` (OPEN items), the place cards in `docs/design/living-world/places/`;
- the engine as built: `src/domain/{missions,endings,random-encounters,contracts,expeditions,scenarios,shipyard,fleet,
  fauna,scanner,trade}.ts`, `src/content/load.ts`, `src/domain/state.ts` (schema 38).

**What already exists and is reused:**
- side missions: `primary: false` missions already work (6.4 "The Moon That Moves" is one); `start: 'auto'`,
  stages, routes, checkpoints, effects and choice requirements as in the chapter 7 and 8 plan's §5.2;
- `charter.endgame`, `reach.decided` and `ending.*` (8.3); `contact.mara-homecoming` with `dialogue.mara.homecoming`
  (one node, no entries) at Dock Nine;
- scenario pieces: scripted encounters (one id armed with different enemies), convoys, defences, evasion runs, vaults
  (with the optional `look`), expeditions with timed events, allied wings, random encounter kinds;
- `src/domain/endings.ts` (`endingOf` and the permille rules); station brokerage reductions by flag;
- `hullKnown` (Codex ships), `catalogueCount` (Farwatch catalogue), `scanned.*`, `seen.*`, `salvaged.*`,
  `recovered.*` and `rescued.*` flags; `marketMemory`; the yard jobs (`QueueHull`, `QueueRestore`);
- the finale overlay's fleet card (`src/ui/finale.ts`) and the Journal > Story tab.

---

## 1. Scope reading and conflicts

| # | Conflict | Reading chosen (Part I/II first) |
|---|---|---|
| S1 | The chapter 7 and 8 plan's T7 block names four side quests; v1.0 §11 lists sixteen; Part II §12.4 and v1.1 §7 require all sixteen authored | **All sixteen are in scope.** The four T7 names are planned at full depth and built first (waves A and B); the other twelve are planned here at card depth and built in wave C. Owner question 1 confirms the order. No quest is dropped or added |
| S2 | §12 "discover all 30 hulls, acquire 15, then acquire all 30"; the catalogue has 34 hulls today (Part I: earlier counts are superseded) | counted from content: every hull in `content/hulls.json`, half of them rounded up (17 of 34 today) |
| S3 | §12 "discover all six relic sites"; no list exists | six existing Meridian ruins off the main path (§6.3, X2). Discovery is a deep scan (`scanned.<landmark>`) |
| S4 | §12 "complete Farwatch specimen catalog of six creature variants"; the catalogue has eight entries | the six that are not bosses (shardling, spore ray, armoured crawler, lurker, pebble mite, false moon). The Glassmother and the Comet Maw are bosses |
| S5 | §12 "Optional challenge contracts feature maximum threat, fixed loadout, escort-only, pacifist and low-cost runs" | made **conditions on elective events** (§6.2), not a second contract system. Maximum threat is tier 5 |
| S6 | §12 "third claim if not already licensed", "max CP 28", "all travel gates" | already built by 8.3 (`claimSlots` 3, command points 28 at chapter 8, every gate open). Nothing to add |
| S7 | v1.1 §10 "one celebration at the player's original colony, featuring contacts based on flags. Return to base unlocks a personalized radio montage and optional ship exhibition"; the finale built only Mara's retrospective | folded into **Homecoming** (§2.4): it is masterplan scope that was not built, not an expansion |
| S8 | v1.0 §11 "Broken Oath ... Ragline livery and pod" | the pod is the boarding pod (`module.utility.boarding-pod`) |
| S9 | v1.0 §2 also has **mastery tracks** (four tracks of five nodes; NEXT M4-03 "first three mastery nodes") | a different system. This paper's "mastery goals" are §12's five goals only. The tracks stay deferred under M4-03 (§13) |
| S10 | v1.0 §3 "unique sites are one-time until explicitly reset in endgame" | only an elective's own sites reset (each run). A general reset of every unique site is out of scope (§13) |

---

## 2. The four late side quests (full depth)

How every side quest is offered (all sixteen):
- `start: 'auto'`, `primary: false`. It starts as soon as its requirements are met, including on an old save at load.
- Its start effects set `side.<key>.lead`, which brings its giver's contact onto the map.
- **Stage 0 is a lead stage** (new stage field `lead: true`): one `flag side.<key>.accepted` objective at the giver's
  contact. While a side mission is in its lead stage the Journal lists it under **Leads** (at most three shown by
  default, earliest chapter first, "Show all" for the rest), not under active jobs. It is never auto-pinned. Saying
  "not now" keeps the lead. There are no timers on leads.
- **Givers:** each quest has its own giver contact, appearing with `side.<key>.lead` and leaving with
  `side.<key>.done`, so no existing dialogue (several are at the 8-entry cap) or clip changes. Where the speaker's
  usual contact stands in the same sector, the quest contact sits beside it with a job label ("Brrk-of-Seven ·
  fortunes desk"), as Ivo's two desks do. Homecoming is the one exception: it extends `dialogue.mara.homecoming`.
- Completion sets `side.<key>.done`. Route flags are `side.<key>.by-<route>`.

Format notes: objective `text` ≤ 90, `short` ≤ 24, route `short` ≤ 12; at most 8 objectives a stage across routes,
at most 4 routes and never exactly one; titles ≤ 40; mission codes `^\d\.\d$`. Words here are direction; tickets W1,
W2a and W2b write the lines with the narrative-writing skill.

### 2.1 Broken Oath, 7.4 (`mission.ch7.broken-oath`)

- **Premise.** At the vote Captain Kade swore on the Den's ledger that no Red Wake crew would touch Lantern Row.
  Since the siege, one of his prize crews, the *Fair Share*, has taken a Lantern Row water hauler: Dory Kask's
  *Good Enough*. To Kade a broken oath is a loss on his own books, and he keeps his losses low. He will not shoot his
  own crew in the house. He would like someone else to settle it, one way or the other.
- **Unlock.** Requires `mission.ch7.siege-line` (Lantern Row is safe and Dory has left the Siege Line). Chapter 7,
  giver Dory Kask, minutes [20, 35]. Start effects: flag `side.broken-oath.lead`; transmission
  `dialogue.dory.broken-oath-call`.
- **Contacts.** `contact.dory-oath` (Dory, Charter Ring waters, "Dory Kask · Lantern Row desk"); Kade's own
  `contact.kade-den` is not touched: the Kade half of the quest is `contact.kade-oath` ("Captain Kade · the ledger",
  the Den, beside his usual contact).

| Stage | Objectives | Notes |
|---|---|---|
| `offer` (lead) "Hear Dory out" | `flag side.broken-oath.accepted` at `contact.dory-oath` | |
| `find` "Find the Good Enough" | 2 routes (below) | effects: encounter `encounter.oath-escort` (enemy `enemy.red-wake.oath-escort`, sector `sector.red-meridian.red-wake-den`, at the Fair Share's anchorage clear of the Den's peace, radius 600) |
| `settle` "Settle the broken oath" | 2 routes (below) | |
| `return` "Bring the Good Enough home" | `flag side.broken-oath.returned` at `contact.dory-oath` | entries vary Dory's last line by ending |

`find` routes: `ask` (Ask Kade): `flag side.broken-oath.told` at `contact.kade-oath`; `track` (Track): `reach` the
anchorage, radius 500. Kade's choice uses the same standing rule as his pledge (`faction.red-wake` at least -20:
"Kade will not hear a captain who shot his crews this week"), so a player below it uses `track`. Nobody is stuck.

`settle` routes:

| Route | Short | Objectives | Combat? | Route effects |
|---|---|---|---|---|
| `ledger` | Ledger | `sell resource.coolant 60` at `station.red-meridian.charter-ring` via any ("water for Lantern Row"); `flag side.broken-oath.ledger-closed` at `contact.kade-oath` | no | standDown `encounter.oath-escort`; reputation `faction.red-wake` +10; flag `side.broken-oath.by-ledger` |
| `capture` | Capture | `encounter encounter.oath-escort` outcome `captured` | yes | flag `side.broken-oath.by-capture` |

- Kade disowns the crew the moment the player takes the job ("They are not my crew. They are an entry I have not
  closed."), so the capture costs no Red Wake standing. The escort is a Ragline Shade with surrender terms, so it can
  be taken by boarding or by surrender. B1 checks which outcome a surrender records; if it records `surrendered`
  rather than `captured`, the `capture` route uses outcome `surrendered` and the boarding path is reached through
  the surrender terms (the Ragline Shade's existing surrender rules), so both ways finish the same route.
- **Rewards:** credits 12,000; `giveModule module.utility.boarding-pod`; reputation `faction.belt-union` +5; flag
  `side.broken-oath.done` (unlocks `livery.ragline`). Reward text: "12,000 Cr, a Ragline boarding pod and the Ragline
  livery".
- **Endings** (Dory's `return` node, three entries): license, a coalition checkpoint logged the hauler home; open, the
  public channel names the crew; seal, no change. Before the decision, no ending line.
- **Fail-safes:** the escort keeps its phase checkpoint; a defeat tows you to the Charter Ring with the escort waiting;
  coolant is sold at the Charter Ring and refined from ice since chapter 1.
- **Cast and voice:** Dory, Kade (cards exist). About 22 pages.
- **Art:** none new. The escort uses `hull.ragline.shade`; the hauler is told, not drawn.
- **Spoiler gates:** none needed (no M7 or M8 terms).

### 2.2 Fleet of One, 7.5 (`mission.ch7.fleet-of-one`)

- **Premise.** The "range hulk" on the old Union gun range in the Forge Graveyard is not a target. It is the
  *Iron Vigil*, the Titan that held the Siege Line alone in the first rush: the "fleet of one" of Union drinking songs.
  A Union clerk parked it on the range and wrote it off. Ivo wants it home. Vess Nine wants the commission. The Red
  Wake's breakers want its armour.
- **Unlock.** Requires `mission.ch7.siege-line`. Chapter 7, giver Vess Nine, minutes [25, 40]. Start effects: flag
  `side.fleet-of-one.lead`; transmission `dialogue.ivo.fleet-of-one-call`.
- **Contacts.** `contact.vess-vigil` ("Vess Nine · the Vigil job", Forge Graveyard, beside the range).
- **Place:** `landmark.graveyard.range-hulk` (exists, `hull.union.titan`, "more hole than hull") gains
  `hideWith: side.fleet-of-one.towed` (new landmark field, §8.2) so it is gone from the range once towed.

| Stage | Objectives | Notes |
|---|---|---|
| `offer` (lead) | `flag side.fleet-of-one.accepted` at `contact.vess-vigil` | |
| `survey` "Read the range hulk" | `flag scanned.landmark.graveyard.range-hulk` | a deep scan (already done counts) |
| `patch` "Make it fit to tow" | `carry resource.armour-tile 12`; `carry resource.power-core 4`; `flag side.fleet-of-one.patched` at `contact.vess-vigil` | Vess's choice takes the goods |
| `tow` "Bring the Iron Vigil out" | 2 routes (below) | |
| `restore` "Restore the Iron Vigil" | `manufacture hull.union.titan` via `restore` count 1 | at any of your yards, as 7.2's derelict route |

`tow` routes. Vess's `patched` node offers three choices: "Tow it now, I'll fly cover" (convoy
`convoy.red-meridian.vigil-tow` start), "Pay the Den's salvage writ" (requires credits 8,000; `pay` 8,000; convoy
`convoy.red-meridian.vigil-tow-quiet` start), "Kade owes me one" (requires flag `side.broken-oath.done`; convoy
`...-quiet` start).

| Route | Short | Objectives | Combat? |
|---|---|---|---|
| `escort` | Escort | `convoy convoy.red-meridian.vigil-tow` outcome `arrived`, minSurvivors 1 | yes: two ambushes (Red Wake skirmishers and runners, scavenger gnats) |
| `quiet` | Writ | `convoy convoy.red-meridian.vigil-tow-quiet` outcome `arrived` | no: the same path with no ambushes |

- Route effects (both): `giveHull hull.union.titan` at `station.red-meridian.charter-ring`, price 0,
  **conditionPermille 400** (new optional field, §8.2); flag `side.fleet-of-one.towed`; flag `side.fleet-of-one.by-<route>`.
- Convoys: one ship each, the Vigil under Vess's tugs (`hull.union.titan`, hull 9,000, slow), path from the range to
  `gate.graveyard.siege`. A lost convoy restarts from Vess (the patched node's choices reappear while
  `side.fleet-of-one.patched` is set and `towed` is not; choices marked `repeatable`).
- **Rewards:** credits 18,000; flag `side.fleet-of-one.done` (unlocks `specialist.vigil-yard-crew`: heavy hulls tow
  for half the fee and restore with 25% fewer parts and 25% less time, §6.4). Reward text: "18,000 Cr, the Iron Vigil
  and Vess's yard crew for heavy recoveries". The Titan itself is the big reward: a 125,000 Cr heavy with no plan.
- **Endings** (transmission `dialogue.ivo.fleet-of-one-home`, sent by the `restore` stage's effects, three entries):
  open, "it'll be on the public channel by supper"; license, the coalition wants it in a parade; seal, nobody asked,
  it is just home.
- **Fail-safes:** armour tiles and power cores on sale at the Charter Ring and made since chapters 4 and 7; the
  convoy restarts; the yard route is the one 7.2 already proved.
- **Cast and voice:** Vess, Ivo. About 20 pages.
- **Art:** none new.
- **Spoiler gates:** none.

### 2.3 Ghost in the Gate, 8.4 (`mission.ch8.ghost-in-the-gate`)

- **Premise.** Since the ring lit, Rill's beacon chain has picked up a handshake from the ring's dead side every few
  minutes: a gate asking for a ship. The Choir call it the ghost. Archivist-7 says the Archive's record of the Broken
  Gate has one entry missing: its last operating cycle. Answer the ghost, find the pieces, rebuild the entry.
- **What the entry says** (canon, owner question 2): the gate's keeper held it open past its tolerance for one late
  inbound ship. The ship did not arrive. The gate failed while holding. Nothing about where the ship came from, why
  only one settlement lived, Earth, dates, or what the keeper was. What the late ship was stays OPEN.
- **Unlock.** Requires `mission.ch8.broken-gate` (the ring is powered and the Heart Chamber is open). It can be played
  before or after 8.2 and 8.3. Chapter 8, giver Rill, minutes [20, 35]. Start effects: flag `side.ghost-gate.lead`.
- **Contacts.** `contact.rill-ghost` ("Rill · the ghost watch", Broken Gate, by the beacon chain);
  `contact.archivist-7-ghost` ("Archivist-7 · the missing entry", the Archive, at `landmark.archive.reading-room`, a
  second lens of the same Archive; sprite `station.meridian-archivist`).

| Stage | Objectives | Notes |
|---|---|---|
| `offer` (lead) | `flag side.ghost-gate.accepted` at `contact.rill-ghost` | effects: vault `vault.terminus.ring-echo` arm |
| `answer` "Answer the ghost" | `vault vault.terminus.ring-echo` | the three masts' feet as consoles, in the order the handshake gives (deep scan reads it); a wrong console surges and wakes 2 `enemy.meridian.sentry`. Effects: flag `side.ghost-gate.answered`; transmission `dialogue.pip.ghost-answer` |
| `pieces` "Find the missing pieces" | `flag scanned.landmark.broken-gate.first-camp`; `flag scanned.landmark.archive.reading-room`; `flag scanned.landmark.heart.first-console` | deep scans: the camp whose log was wiped, the index plates, the console "kept beside". Already scanned counts |
| `assemble` "Rebuild the entry" | `flag side.ghost-gate.assembled` at `contact.archivist-7-ghost` | two choices, same mechanics: "Enter it in the record" (`side.ghost-gate.entered`) or "Keep it beside the record" (`side.ghost-gate.beside`). Effects: transmission `dialogue.archivist.ghost-log` |
| `hear` "Hear the last cycle" | `flag side.ghost-gate.heard` | set by the log's closing choice |

- There is no fight on the main path; the sentries are the vault's penalty, as in the Silent Vault. No route split is
  forced where it does not fit.
- **Rewards:** credits 15,000; blueprint `plan.module.legacy-core`; flag `side.ghost-gate.done`. Reward text: "15,000
  Cr and the legacy core plan". The ghost stops: Gatewatch radio switches to a "the ring's quiet now" line.
- **Endings** (the log's closing node, three entries, only once a decision exists): open, read on public channels;
  license, filed under the charter; seal, kept with the sealed controls, still readable.
- **Spoiler gates:** the mission requires 8.1, so its text reads at chapter 8, before reveal point M8. The spoiler test
  today reads contact dialogues as chapter 1; B1 extends it so a contact that appears with a flag set only by a
  mission's start effects reads at that mission's point (§11.3). No Earth, ancestry, "second humanity", origin-world
  or "Meridian were human" words; no "hydra", no "manuscript". Writers keep the keeper's nature and the ship's origin
  open (CANON_LEDGER M8 OPEN list).
- **Cast and voice:** Rill, Archivist-7, PIP. About 24 pages.
- **Art:** none new: the vault's `look` uses `station.meridian.vault-console` at the masts' feet.

### 2.4 Homecoming, 8.5 (`mission.ch8.homecoming`)

- **Premise.** Mara: Dock Nine wants to throw you a party. She told them you would hate it. They are doing it anyway.
  Go back to Hollow-17, the first rock that rang, show the Reach what you built, come home to Dock Nine, and let Mara
  make the founder's toast. This is v1.1 §10's celebration with contacts based on flags, the radio montage and the ship
  exhibition (S7).
- **Unlock.** Requires `mission.ch8.future-of-the-reach`. Chapter 8, giver Mara Venn, minutes [20, 40]. Start
  effects: flag `side.homecoming.lead`. Uses `contact.mara-homecoming`; `dialogue.mara.homecoming` gains entries
  (lead → offer, accepted → in progress, `side.homecoming.party` → toast, done → after) beside its existing node.

| Stage | Objectives | Notes |
|---|---|---|
| `offer` (lead) | `flag side.homecoming.accepted` at `contact.mara-homecoming` | |
| `hollow` "Go back to Hollow-17" | `reach sector.anchor.hollow-17` at `landmark.hollow-17`, radius 400 | effects: transmission `dialogue.pip.homecoming-hollow` (the rock still rings sharp; no explanation: the affinity's cause is OPEN) |
| `showcase` "Show the Reach what you built" | 4 routes (below) | Dock Nine "puts it on the board" |
| `party` "Come home to Dock Nine" | `dock station.anchor.dock-nine` | effects: flag `side.homecoming.party` (guests appear; party lights; radio montage) |
| `toast` "The founder's toast" | `flag side.homecoming.toast` at `contact.mara-homecoming`; optional `flag side.homecoming.met-<guest>` × 6 (Brrk, Ivo, Dory, Tikk, Sorrel, Quill) | 7 objectives |

`showcase` routes (the "colony goal"; 5 objectives in all):

| Route | Short | Objectives |
|---|---|---|
| `works` | Works | `produce resource.alloy-plates 100` (any claim) |
| `fleet` | Fleet | `ships` count 5; `fleetJob` order null count 2 |
| `trade` | Trade | `trade` resource null, profit 25,000 |
| `home` | Home | `drones` role null count 6 at `site.anchor.first-claim` |

- **Guests** (contacts at Dock Nine appearing with `side.homecoming.party`, leaving with `side.homecoming.done`; one
  dialogue each, 1 to 3 pages, entries on the player's real flags, masterplan "recurring NPCs reference actual
  flags"): `contact.brrk-party` (shares bought, sandwich favour), `contact.ivo-party` (capital chosen, the Vigil home),
  `contact.dory-party` (Ember rescue, Lantern Row, the Good Enough), `contact.tikk-party` (the beam, the debt),
  `contact.sorrel-party` (pledge, registry), `contact.quill-party` (Glassmother and Guardian calmed or hunted). Each
  guest's talk sets its `met-<guest>` flag. Kade comes only if `side.broken-oath.by-ledger` or `pledge.red-wake`
  (`contact.kade-party`, no objective).
- **The exhibition:** when the mission completes, the UI opens an exhibition overlay (new `src/ui/exhibition.ts`,
  reusing the finale's fleet card: every owned ship in a row, at one scale, with names and the livery each wears). It
  changes no state. It can be watched again from Journal > Story ("The homecoming").
- **The radio montage:** Anchor radio lines gated on `side.homecoming.party`, chosen by the player's flags (a line per
  chapter milestone), text only (CANON_LEDGER C8). Three ending variants.
- **Rewards:** credits 10,000; flag `side.homecoming.done` (unlocks `livery.founder`, `title.founder` and
  `monument.founder-trophy`). Reward text: "The founder's livery, a title and a trophy at your first claim".
- **Endings:** Mara's toast (three entries); one guest line each where it fits; montage variants.
- **Fail-safes:** four showcase routes covering industry, fleet, trade and home; no fight.
- **Cast and voice:** Mara, PIP, Brrk, Ivo, Dory, Tikk, Sorrel, Quill, Kade. About 40 pages.
- **Art:** party lights at Dock Nine (render-only, the port's existing lamps on a festive pattern while
  `side.homecoming.party` is set); the founder trophy monument and founder livery (§7).
- **Spoiler gates:** reads at 8.5 (after M8). Writers stay restrained: the party is about the player's work, not the
  history.

---

## 3. The twelve earlier side quests (card depth)

Same offer pattern as §2. Ending variants: none (they are stories of their own chapters). Spoilers: none of these
touch the mystery thread; writers keep all spoiler terms out (their contact dialogues read at their mission's point
once B1's test extension lands, chapter 1 before it). Each card gives what a build ticket needs; exact coordinates are
the build ticket's, in open water and checked by the sector's "no rock moved" test (§11.3).

### 3.1 Last Shift, 1.4 (`mission.ch1.last-shift`), Anchor

- **Premise.** First Shift / Last Shift (World Bible custom): a Dock Nine miner flew her last shift before retiring
  and did not come back. Her beacon went quiet in the Shale Belt.
- **Unlock:** requires `mission.ch1.hollow-17`. Giver Mara (`contact.mara-last-shift`, Dock Nine). Minutes [15, 25].
- **Stages:** `offer` (lead); `search` "Find her beacon": `flag scanned.landmark.shale.last-shift-pod`; `rescue`
  "Bring her home": `rescue landmark.shale.last-shift-pod` (new lifepod landmark, item `resource.miner-pod`, delivered
  to `station.anchor.dock-nine`); `logs` "Her last shift's logs", 2 routes at `contact.mara-last-shift`: `return`
  (Return: logs to the Union, reputation `faction.belt-union` +10), `sell` (Sell: the rich coordinates to Brrk,
  credits 6,000, Union -5).
- **Rewards:** credits 3,000; flag `side.last-shift.done` (unlocks `specialist.last-shift-foreman`: fleet mining
  orders bring 15% more). The specialist joins on both routes (masterplan: alternatives do not lock rewards).
- **Cast:** Mara. Pages ≈ 14. **Art:** lifepod reuses `station.lantern-pod`; a 16 px icon for `resource.miner-pod`
  copied from the lantern pod's recipe.

### 3.2 Tiny Fortune, 1.5 (`mission.ch1.tiny-fortune`), Anchor

- **Premise.** Brrk sells you a fortune. A Klykk fortune is a debt the universe owes the bearer, collectable in
  ferrite. The signal hops through three survey nodes in the Shale Belt.
- **Unlock:** requires `mission.ch2.more-hands`. Giver Brrk (`contact.brrk-fortune`, "fortunes desk"). Minutes [15, 25].
- **Stages:** `offer` (lead; the accept choice `pay` 200, "the fortune's fee"); `trace` "Trace the signal": three
  `reach` objectives in the Shale Belt (radius 200); `collect` "Collect the fortune": `reach` the ferrite-rich cluster
  and `mine resource.ferrite-ore 60`. No fight.
- **Rewards:** `giveModule module.utility.cargo-rack-mk2` (new, §5.3); flag `side.tiny-fortune.done`.
- **Cast:** Brrk (and the translator). Pages ≈ 12. **Art:** none (the Mk II rack reuses the rack's kit).

### 3.3 A Better Beam, 2.4 (`mission.ch2.better-beam`), Cinder

- **Premise.** Tikk built two beam heads for the Ember Ring's heat: one cool and slow, one hot and fast. The
  Foundry's two gauges disagree, which is a dispute, which is sacred. Field-test both in the vents.
- **Unlock:** requires `mission.ch2.ember-run`. Giver Tikk (`contact.tikk-beam`). Minutes [15, 25].
- **Stages:** `offer` (lead); `cool` "Test the cool head": `reach` vent A, `mine resource.copper-ore 20`; `hot` "Test
  the hot head": `reach` vent B (inside a heat hazard), `mine resource.copper-ore 20`; `verdict` "Give Tikk your
  verdict": `flag side.better-beam.verdict` (two choices, cool or hot; flavour and a different joke).
- **Rewards:** credits 2,500; `giveModule module.mining.foundry-beam` (new, the "efficient beam"); flag done.
- **Cast:** Tikk. Pages ≈ 14. **Art:** none (reuses the mining laser's kit).

### 3.4 Debt of Steel, 2.5 (`mission.ch2.debt-of-steel`), Cinder

- **Premise.** The Foundry owes the Belt Union machinery for its Cinder pour line. Klykk debt can only be paid in
  kind. When a third party pays it, Tikk owes the third party, which pleases everyone.
- **Unlock:** requires `mission.ch2.second-seat`. Giver Tikk (`contact.tikk-steel`). Minutes [15, 30].
- **Stages:** `offer` (lead); `source` "Source the machinery", 2 routes: `make` (Make: `produce resource.circuit 12`
  at a claim), `buy` (Buy: `buy resource.circuit 12` at `station.anchor.dock-nine`); `deliver`: `sell
  resource.circuit 12` at `station.cinder.foundry-exchange` via any, `flag side.debt-of-steel.settled` at the desk.
- **Rewards:** credits 3,000; reputation `faction.belt-union` +5; `grantBuilding building.industry.refinery` (the
  "refinery upgrade credit": a second refinery at your first claim); flag done.
- **Cast:** Tikk (and the translator); Ivo by one transmission (`dialogue.ivo.debt-of-steel-thanks`). Pages ≈ 14.

### 3.5 A Name on the Hull, 3.4 (`mission.ch3.name-on-hull`), Drift

- **Premise.** On Impound Row one hull carries a name painted over three times. The registry cannot release it until
  someone proves whose it is.
- **Unlock:** requires `mission.ch3.freeport-passage`. Giver Sorrel (`contact.sorrel-registry`). Minutes [15, 30].
- **Stages:** `offer` (lead); `read` "Read the names": `flag scanned.landmark.impound-row`; `claim` 2 routes:
  `reunite` (Reunite: `flag scanned.landmark.odd-socks` in the Armada, the sister ship's matching name, then `flag
  side.name-on-hull.claimant` at the desk; the claimant answers by a board notice, text only; reputation
  `faction.freeport-compact` +10), `buy` (Buy: `flag side.name-on-hull.bought` at the desk, requires and pays 9,000;
  `giveHull` the impounded hull at the Freeport, conditionPermille 350, for a restore).
- **Rewards:** credits 4,000; flag done (unlocks `livery.registry`, the hull's first owner's colours, and
  `specialist.registry-tow-desk`: tow fees half price).
- **Cast:** Sorrel. Pages ≈ 16. **Art:** none (the hull is an existing medium sprite chosen by C1).

### 3.6 A Quiet Crossing, 3.5 (`mission.ch3.quiet-crossing`), Drift and Kepler

- **Premise.** A Freeport client's four crates of Quor bells sit under a Helix restriction notice ("resonance
  equipment"). They must reach the far side of Narrow Crossing. Smuggle them, or reroute them legally through
  Varga's paperwork.
- **Unlock:** requires `mission.ch4.ore-crown-dispute` (Kepler and Varga are there). Giver Vess (`contact.vess-crossing`,
  the Freeport). Minutes [15, 30].
- **Stages:** `offer` (lead; accept choice requires `space` 4 and gives cargo `resource.bell-crate` 4, protected);
  `cross` 2 routes: `quiet` (Smuggle: `evade run.kepler.quiet-crossing` outcome `escaped`, interceptors Helix patrol
  corvettes; reputation Freeport +5, Helix -5), `legal` (Legal: `flag side.quiet-crossing.cleared` at
  `contact.varga-crossing`, requires and pays a duty of 3,000; reputation Helix +5); `deliver`: `sell
  resource.bell-crate 4` at `station.kepler.crossing-customs` via hold.
- **Rewards:** credits 6,000; `giveModule module.utility.quiet-drive` (new: a little speed and steady cooling, so
  heat-drawn creatures notice you later); flag done.
- **Cast:** Vess, Varga. Pages ≈ 18. **Art:** an icon for `resource.bell-crate`.

### 3.7 The Empty Convoy, 4.4 (`mission.ch4.empty-convoy`), Kepler

- **Premise.** A survey supply convoy drifts in Narrow Crossing, holds empty, manifests intact. Someone bought
  everything it carried before it left. Follow the records.
- **Unlock:** requires `mission.ch4.supply-line`. Giver Pell Achterberg (`contact.achterberg-convoy`). Minutes [15, 25].
- **Stages:** `offer` (lead); `inspect`: `salvage landmark.crossing.empty-convoy` (new wreck, `hull.union.mule`, no
  cargo: the manifests); `records` 2 routes: `ledgers` (Ledgers: `buy resource.alloy-plates 10` at
  `station.kepler.helix-gate`, a test purchase that names the seller, then `flag side.empty-convoy.traced` at the
  desk; no fight), `chase` (Chase: `encounter encounter.empty-convoy-buyers` outcome `won`, a scavenger crew with the
  goods); `report`: `flag side.empty-convoy.reported` at the desk.
- **Rewards:** credits 7,000; reputation `faction.helix-consortium` +5; flag done (unlocks the **Market history**
  tool: the Market tab shows the last prices you saw at every station, from `marketMemory`; UI only).
- **Cast:** Achterberg, Rook by one transmission. Pages ≈ 16.

### 3.8 One Rock, Two Flags, 4.5 (`mission.ch4.two-flags`), Kepler

- **Premise.** Banda and Achterberg have both planted claim flags on a rock no bigger than a Mule. Zekk is
  delighted: a dispute of exactly two parties, each certain.
- **Unlock:** requires `mission.ch4.crownbreaker`. Giver Zekk (`contact.zekk-two-flags`, Ore Crown). Minutes [15, 25].
- **Stages:** `offer` (lead); `measure`: `flag scanned.landmark.third-filing`; `settle` 2 routes at the desk:
  `mediate` (Mediate: `flag side.two-flags.mediated`; reputation Union +5 and Helix +5), `stake` (Stake: `flag
  side.two-flags.staked`, requires and pays 12,000, buying both filings; the rock is too small to build on and Zekk
  says so with admiration).
- **Rewards:** `giveStorage resource.alloy-plates 40`, `resource.circuit 20`, `resource.shield-coil 4` (claim upgrade
  materials); flag done.
- **Cast:** Zekk. Pages ≈ 14.

### 3.9 Cold Storage, 5.4 (`mission.ch5.cold-storage`), Pale

- **Premise.** The Procession's ice tender dropped three pods of the Choir's winter stock in the Tail Field. The
  comet's next pass will sweep the field. Bring them in first.
- **Unlock:** requires `mission.ch5.tail-of-the-giant`. Giver Auntie Ool (`contact.auntie-ool-cold`). Minutes [15, 25].
- **Clock:** an expedition `expedition.pale.cold-storage` (offered by the accept choice, launched at Procession
  Watch; its clock counts only while undocked in the Tail Field). Timed event at 600 active seconds: flag
  `side.cold-storage.late`. Masterplan: a clear in-game clock and a failure that is not a disaster.
- **Stages:** `offer` (lead); `pods` 2 routes: `in-time` (In time: `rescue` × 3 pod landmarks, item
  `resource.winter-stock`, delivered at Procession Watch; route effects credits 8,000), `late` (Late: `flag
  side.cold-storage.late`, then `flag side.cold-storage.debrief` at the desk; the tender fetched the rest; route
  effects credits 3,000).
- **Rewards:** `giveModule module.defence.thermal-sink`; reputation `faction.choir-of-routes` +5; flag done.
- **Cast:** Auntie Ool. Pages ≈ 14. **Art:** pods reuse `station.lantern-pod`; an icon for `resource.winter-stock`.

### 3.10 The Long Tail, 5.5 (`mission.ch5.long-tail`), Pale

- **Premise.** Rill keeps a song-list of fragments that broke off the Procession, each named for the verse it fell
  in. Three rare ones in the Tail Field were never tagged.
- **Unlock:** requires `mission.ch5.thousand-tons`. Giver Rill (`contact.rill-long-tail`). Minutes [15, 25].
- **Stages:** `offer` (lead); `tag` "Tag three fragments": `flag scanned.landmark.tail.fragment-a`, `-b`, `-c` (three
  new ruins drawn with the existing volatile ice rock sprite, collision 0); `sing`: `flag side.long-tail.sung` at the
  desk. No fight.
- **Rewards:** credits 2,000; `giveStorage resource.xenon-gas 30` (the xenon cache); reputation Choir +5; flag done.
- **Cast:** Rill. Pages ≈ 12.

### 3.11 Song of the Nursery, 6.5 (`mission.ch6.nursery-song`), Nacre

- **Premise.** The Verdant Accord wants to know where the shardling schools go to spawn, without anyone shooting one
  to find out.
- **Unlock:** requires `mission.ch6.farwatch-distress`. Giver Ink-in-a-Cup (`contact.ink-nursery-song`). Minutes [15, 25].
- **Stages:** `offer` (lead); `follow` "Follow the school" (**pacifist stage**, new stage field `forbid: 'kills'`: a
  creature killed in the Nursery while this stage runs resets its counts, §8.2): `scanOrganism enemy.fauna.shardling`
  count 3, `scanOrganism enemy.fauna.spore-ray` count 1, `reach` the spawning reef (radius 300); `report`: flag at the
  desk.
- **Rewards:** credits 5,000; `giveModule module.defence.adaptive-plating`; reputation `faction.verdant-accord` +10;
  flag done.
- **Cast:** Ink-in-a-Cup (and the translator if her card uses it). Pages ≈ 14.

### 3.12 The Collector's Eye, 6.6 (`mission.ch6.collectors-eye`), Nacre

- **Premise.** Relic hunters stripped the Silent Vault's causeway of its specimen cases. Prism wants the catalogue
  whole again: not to sell, to hear it whole.
- **Unlock:** requires `mission.ch6.silent-vault`. Giver Prism-Under-Rain (`contact.prism-collector`). Minutes [15, 30].
- **Stages:** `offer` (lead); `specimens`: `carry resource.relic-specimen 3`, with optional `salvage
  landmark.vault.specimen-case-a`, `-b`, `-c` (three new ruins reusing `station.archive-cache`, one specimen each, in
  the hunters' patrol area) and optional `flag scanned.landmark.toppled-pylon`. Farwatch Lab sells 3 specimens at a
  premium (the no-fight way); `catalogue`: `flag side.collectors-eye.whole` at the desk (takes the three).
- **Rewards:** credits 6,000; `giveModule module.utility.relic-scanner` (new, unique: long scan range); flag done.
- **Cast:** Prism. Pages ≈ 14. **Art:** an icon for `resource.relic-specimen`.

---

## 4. The endgame and the charter

### 4.1 What the charter opens (and what it does not lock)

`charter.endgame` is set by 8.3 in every ending. From then on:
- **Journal > Charter** (new tab): the five mastery goals with progress, the legacy blueprints (restored, where to
  build), the electives' records (best tier per elective).
- **Station > Charter** (new tab at the stations an elective lists, and at Dock Nine for all of them): the elective
  board.
- **Archivist-7 restores legacy blueprints** (`dialogue.archivist.archive` gains the restore nodes).
- **Mastery toasts and PIP's lines** start (progress before the charter is counted silently, then summarised once).

Not locked, by rule and by test (§11):
- no side quest needs the charter (Homecoming needs 8.3, the same mission);
- mastery counts from the moment this update loads, in any chapter;
- each ending gets exactly eight electives: seven shared and one of its own (§5.2, slot 8);
- no elective, blueprint or goal can be missed or lost; every elective repeats; a failed run costs only repairs;
- no gate, station, plan, sector or mission closes (the chapter 7 and 8 rule stands).

### 4.2 Legacy blueprints (§12 "repeatable legacy blueprints")

A legacy blueprint is a Meridian plan the player can **build as often as they like** at their own claim. Each build
spends late materials (exotic matter, phase matrices, relic cores and fragments) and credits: that is the endgame's
main sink. The items are sidegrades and utility, never a clean upgrade (masterplan: "not necessary combat stat power").

| # | Plan id | Makes | How it is obtained | Build bill (draft) |
|---|---|---|---|---|
| L1 | `plan.module.legacy-core` | `module.utility.legacy-core`: utility S, unique, **power budget +25** (new effect `powerBonus`), cooling 2 | Ghost in the Gate reward | relic core 2, phase matrix 1, power core 2; 4,000 Cr; 120 s |
| L2 | `plan.module.resonance-cutter` | `module.mining.resonance-cutter`: mining M, rate 4,500 milli, heat 6/s, power 30 (faster and cooler than the exotic cutter, hungrier) | Archive restore 1 | exotic matter 6, relic core 1, optical lattice 4; 6,000 Cr; 150 s |
| L3 | `plan.module.meridian-plating` | `module.defence.meridian-plating`: armour, strong against energy, weak against kinetic | Archive restore 2 | armour tile 8, phase matrix 1, adaptive plate 2; 5,000 Cr; 150 s |
| L4 | `plan.module.lattice-booster` | `module.defence.lattice-booster`: shield booster, lower capacity, much faster recharge | Archive restore 3 | shield coil 4, phase matrix 1, optical lattice 2; 5,000 Cr; 120 s |
| L5 | `plan.recipe.exotic-condenser` | `recipe.exotic-condenser` (lab): 6 relic fragments + 2 coolant + 1 power core → 1 exotic matter, 90 s | Archive restore 4 | (a recipe: runs in any advanced lab) |
| L6 | `plan.hull.meridian.reliquary` | the Reliquary heavy hull (today buy-only, 110,000 Cr) built at your yard | Archive restore 5 | class H bill + exotic matter 8, relic core 4 (inside the 20% extra cap; B2 checks with the loader) |

**Restoring at the Archive** (`dialogue.archivist.archive`, requires `charter.endgame`; entries show the next plan in
order, five entries beside the existing two = seven of eight):

| Restore | Relic fragments | Relic cores | Credits |
|---|---|---|---|
| 1 (L2) | 20 | 2 | 10,000 |
| 2 (L3) | 25 | 3 | 15,000 |
| 3 (L4) | 30 | 4 | 20,000 |
| 4 (L5) | 35 | 5 | 25,000 |
| 5 (L6) | 40 | 6 | 30,000 |

- Each choice requires the cargo and credits, takes them (`takeCargo`, `pay`) and grants the blueprint (idempotent).
- **Building a module plan** is a yard job at a claim with a shipyard (`QueueModule`, §8.1): materials from that
  claim's storage, credits, time; the module lands in your locker. Hull and recipe plans use the existing paths.
- **Sinks in numbers:** the five restores take 150 fragments, 20 cores and 100,000 Cr; one of each module build about
  20,000 Cr and a rich mix of late goods; a Reliquary about the class H bill plus extras. Target (§12): the five
  restores together cost about six to eight tier 3 elective clears.

### 4.3 Harder elective events (§12 "harder elective events"; §11 "comet and boss content can recur in postgame")

An **elective** is a replayable challenge the player picks at a board. It reuses the mission machinery (stages,
objectives, routes, effects) with its own progress record, so a run can repeat without touching story flags.

**How it is chosen** (the Charter tab at a station):
- the list shows each elective with its place, what it is, the time it takes, the danger, the reward and a
  recommended fit (hull class and a sustained damage figure from the balance harness) for each tier (masterplan
  "clear reward, danger, time and required fit; no mystery cash sinks");
- the player picks a **tier, 1 to 5**, an **option** where the elective has one (which claim, which flagship), and any
  **conditions**; the preview shows the exact pay with every choice;
- one elective runs at a time; it can be abandoned at any time with nothing lost; a defeat tows the ship home as
  anywhere else, ends the run and keeps everything earned before;
- a run survives saving and suspending (its pieces are ordinary armed scenarios).

**Tiers** (drafts; one table for every elective):

| Tier | Enemy hull | Enemy damage | Extra escorts per armed encounter / extra enemies per wave | Haul target | Credits | Goods |
|---|---|---|---|---|---|---|
| 1 | ×1.00 | ×1.00 | 0 | ×1.0 | 8,000 | exotic matter 2, relic core 1 |
| 2 | ×1.25 | ×1.10 | 1 | ×1.5 | 14,000 | exotic 4, relic core 2 |
| 3 | ×1.50 | ×1.25 | 1 | ×2.0 | 22,000 | exotic 6, relic core 3, phase matrix 1 |
| 4 | ×2.00 | ×1.50 | 2 | ×2.5 | 32,000 | exotic 9, relic core 4, phase matrix 1 |
| 5 | ×2.50 | ×1.80 | 3 | ×3.0 | 45,000 | exotic 12, relic core 6, phase matrix 2 |

- Each elective has a `payPermille` for its length (800 to 1,200). The **first clear of each tier** of each elective
  pays its credits ×1.5 once.
- Scaling applies only to hostiles spawned by the active elective's own scenario pieces (its ids are listed in its
  definition), never to story fights or ordinary raids.

**Conditions** (§12's challenge runs; each adds to the credits):

| Condition | Rule while the run is active | Bonus | Where offered |
|---|---|---|---|
| Maximum threat | tier 5 | (the tier's own pay) | every elective |
| Fixed loadout | fitting, switching ship and buying modules are refused | +15% | every elective |
| Escort-only | your own guns do not fire; the elective's allied wing joins at the start | +20% | electives with a wing |
| Pacifist | no hostile in the run's sectors is destroyed by anyone; the run must end by a non-combat outcome | +25% | electives with a non-combat route |
| Low-cost | credits spent during the run (repairs, purchases, supplies, fees) stay at or under 1,000 × tier | +15% | every elective |

A broken condition does not fail the run: it drops that condition's bonus, and the HUD says so once.

**The eight electives** (§9 has the ids of every piece):

| Slot | Id | Name | Place | What happens | Routes | Tags |
|---|---|---|---|---|---|---|
| 1 | `elective.pale.maw-return` | The Maw Returns | Pale, Deep Core | the Comet Maw comes back with the comet | fight (`won`) or decoy (`decoyed`, the 5.2 mechanic) | battle, pacifist-ok |
| 2 | `elective.pale.procession-haul` | The Procession Haul | Pale | the Great Haul again (masterplan 5.2: "the event repeats in postgame"): sell 200 × haul factor volatile ice at Procession Watch, via any, while raids come (`raid` effects) | haul by hold, fleet or trade dock | haul, pacifist-ok |
| 3 | `elective.anchor.two-fronts` | Two Fronts | your claims | defend your first claim, then your second, one after the other (never at once) | option: the second claim (Ore Crown or the forge shelf); requires two claims | battle, defence |
| 4 | `elective.red-meridian.range-trial` | Range Trial | Forge Graveyard, the Union range | a live-fire trial against a flagship | option: Siege Ark or Aegis; wing `wing.charter.range-crew` for escort-only | battle |
| 5 | `elective.drift.armada-run` | The Armada Run | Drift, Broken Armada | an evasion run through the wreck lanes with Red Wake interceptors | run (`escaped`) | run, pacifist-ok |
| 6 | `elective.nacre.nursery-watch` | Nursery Watch | Nacre, the Nursery | escort Farwatch's sample sled through a migration | convoy (`arrived`) | escort, pacifist-ok |
| 7 | `elective.cinder.slag-blockade` | Slag Blockade | Cinder, Slag Fields | a Red Wake toll blockade on Tikk's crucible shipment | break it (`encounter` won) or slip it (convoy `arrived` on the slag-hugging path) | battle, escort, pacifist-ok |
| 8 | ending's own (below) | | Terminus | | | |

Slot 8, one per ending (`requires` its ending flag; same tiers, pay and length):

| Ending | Id | Name | What happens | Tags |
|---|---|---|---|---|
| open | `elective.terminus.survey-rescue` | Survey Rescue | survey crews flooded in; get three pods out of the arc-scorched field while old machines wake | rescue, pacifist-ok |
| license | `elective.terminus.licensed-lane` | The Licensed Lane | escort a coalition convoy from the Broken Gate to the Archive; machines ambush | escort |
| seal | `elective.terminus.quiet-survey` | Quiet Survey | deep-scan three dark consoles in the sealed Heart Chamber while sentries patrol | run, pacifist-ok |

**How endings shape electives:** slot 8 above, and one reward stream each through `src/domain/endings.ts`
(`electiveRewardPermille`): open, goods ×1.25 (salvage everywhere); license, credits ×1.15 (the same 1,150 as
contracts); seal, relic cores ×1.5 (research). Seal's halved creature and machine raids do not change elective spawns.

### 4.4 The five mastery goals (§12)

Every part's progress is shown; the goal completes when all three parts are done. Derived parts are computed from
state that exists; event parts latch a flag (`mastery.<goal>.<part>`) the first time they happen. Goal flags are
`mastery.<goal>`. Thresholds live in `content/mastery.json`, so they can be tuned without code.

| Goal | Part | Exact definition | How it is tracked |
|---|---|---|---|
| **Industrial** | `throughput` | at least 100 units of processed goods (resources of kind `processed`) come out of finished batches across all your claims in each of 5 consecutive **active** minutes (1,800 online ticks each; offline catch-up does not count) | new `legacy.throughput` (minute start, units this minute, streak) fed by `BatchFinished`; latches |
| | `capital` | a class C hull finishes as a `build` job at your own yard with **no voucher** spent on it | `HullManufactured` gains `voucher`; latches |
| | `chain` | at one moment, claims in three different systems each have a standing haul fleet order or a running trade-dock route | checked each step; latches |
| **Collector** | `known` | every hull in the catalogue is known (`hullKnown`) | derived |
| | `half` | you have owned at least half the catalogue (17 of 34 today), counting each hull once, ever | new `legacy.hulls` (first acquisition and its source); derived |
| | `all` | you have owned every hull in the catalogue | derived from `legacy.hulls` |
| **Fleet** | `tier-five` | win an elective tagged `battle` at tier 5 | latches on `ElectiveCompleted` |
| | `capital-recovered` | a class C wreck recovered (`recovered.<landmark>` for a landmark whose `recover.hull` is class C) | derived (7.2's derelict counts) |
| | `two-fronts` | complete Two Fronts at any tier | latches |
| **Explorer** | `systems` | every sector of all eight systems has at least one deep-scanned landmark (`scanned.<landmark>`): 24 sectors | derived |
| | `relic-sites` | deep scans of the six relic sites: `landmark.ninth-hour` (Drift), `landmark.toll-pylon` (Kepler), `landmark.ice-tender` (Pale), `landmark.toppled-pylon` (Nacre), `landmark.archive.reading-room` and `landmark.heart.first-console` (Terminus) | derived |
| | `catalogue` | the six non-boss Farwatch entries: `codex.shardling`, `codex.spore-ray`, `codex.armored-crawler`, `codex.lurker`, `codex.pebble-mite`, `codex.false-moon` | derived (`catalogueCount` among them) |
| **Commerce** | `bulk` | complete a contract from a template marked `volume: 'high'` | latches on `ContractCompleted` |
| | `routes` | three fleet trade routes standing at once, each having made a profit since it was assigned | `FleetJob.profit`; checked each step; latches |
| | `turnover` | 1,000,000 Cr of turnover: credits received for goods (hold, fleet, trade docks, whole rocks) and contract pay. Not mission or elective rewards, not ship sales | new `legacy.turnover`; derived |

**Rewards** (no combat stat power; every one unlocked by the goal flag):

| Goal | Title | Decal | Standing discount (specialist) | Home monument |
|---|---|---|---|---|
| Industrial | `title.industrial` | `decal.industrial` | `specialist.industrial-yard`: yard assembly −10% | `monument.industrial` (a small crucible tower) |
| Collector | `title.collector` | `decal.collector` | `specialist.collector-broker`: hulls −5% at every hangar | `monument.collector` (a plinth with your rarest owned hull at 1x) |
| Fleet | `title.fleet` | `decal.fleet` | `specialist.fleet-repair`: repairs −15% | `monument.fleet` (a mast with an ensign) |
| Explorer | `title.explorer` | `decal.explorer` | `specialist.explorer-fuel`: fuel cells −20% | `monument.explorer` (a chart beacon) |
| Commerce | `title.commerce` | `decal.commerce` | `specialist.commerce-broker`: brokerage fees −50% | `monument.commerce` (a Klykk ledger bell) |

**UI surface:**
- Journal > Charter: five cards, three rows each, with true numbers ("Hulls owned 12 / 17", "Turnover 412,300 /
  1,000,000", "Throughput: 2 of 5 minutes; last minute 64 of 100"), the reward under each card, and done marks.
- A toast and a voiced PIP line when a goal completes (`pipnews.mastery-<goal>`, five lines); parts toast only.
- The Pilot panel: pick a title (shown on the pilot card, the save summary and the finale's numbers) and a decal (drawn
  on the ship you fly), or none.
- Monuments appear by the first claim's rock (`site.anchor.first-claim`), drawn beside it, taking no socket. The
  finale's first-asteroid card shows them when replayed.

### 4.5 Specialists and cosmetics

- **Specialists** (`content/specialists.json`): passive, unlocked by a flag, listed in Fleet > Specialists, each
  effect applied where the rule already lives through one function (`specialistPermille`, §8.1). Eight: the three from
  side quests (§2, §3) and the five from mastery (§4.4).
- **Cosmetics** (`content/cosmetics.json`): liveries, titles, decals and monuments, each with `unlockedBy` (a flag).
  - **Liveries:** `livery.standard` (every ship's own), `livery.founder` (Homecoming), `livery.ragline` (Broken
    Oath), `livery.registry` (A Name on the Hull). A livery is a mapping from palette ramps to palette ramps, applied by
    the renderer to the hull and its ship-life parts. Set per ship (`SetLivery`), at any dock.
  - **Titles:** five mastery titles and `title.founder`.
  - **Decals:** five small emblems (at most 9 × 9 at 1x), one shown on the flown ship.
  - **Monuments:** five mastery monuments and `monument.founder-trophy`.
- **Collection view** (Codex > Ships): each hull's first source ("bought at Helix Gate", "restored", "captured") and
  its livery; duplicates are grouped into one row with a count, so a big fleet does not fill the hangar list
  (masterplan "archive duplicates without filling hangar UI").

---

## 5. Content lists

### 5.1 Missions

| Code | Id | Title | Giver | Requires | Minutes |
|---|---|---|---|---|---|
| 1.4 | `mission.ch1.last-shift` | Last Shift | Mara Venn | `mission.ch1.hollow-17` | 15–25 |
| 1.5 | `mission.ch1.tiny-fortune` | Tiny Fortune | Brrk-of-Seven | `mission.ch2.more-hands` | 15–25 |
| 2.4 | `mission.ch2.better-beam` | A Better Beam | Tikk-of-Two | `mission.ch2.ember-run` | 15–25 |
| 2.5 | `mission.ch2.debt-of-steel` | Debt of Steel | Tikk-of-Two | `mission.ch2.second-seat` | 15–30 |
| 3.4 | `mission.ch3.name-on-hull` | A Name on the Hull | Sorrel Vane | `mission.ch3.freeport-passage` | 15–30 |
| 3.5 | `mission.ch3.quiet-crossing` | A Quiet Crossing | Vess Nine | `mission.ch4.ore-crown-dispute` | 15–30 |
| 4.4 | `mission.ch4.empty-convoy` | The Empty Convoy | Pell Achterberg | `mission.ch4.supply-line` | 15–25 |
| 4.5 | `mission.ch4.two-flags` | One Rock, Two Flags | Zekk-of-Nine | `mission.ch4.crownbreaker` | 15–25 |
| 5.4 | `mission.ch5.cold-storage` | Cold Storage | Auntie Ool | `mission.ch5.tail-of-the-giant` | 15–25 |
| 5.5 | `mission.ch5.long-tail` | The Long Tail | Rill | `mission.ch5.thousand-tons` | 15–25 |
| 6.5 | `mission.ch6.nursery-song` | Song of the Nursery | Ink-in-a-Cup | `mission.ch6.farwatch-distress` | 15–25 |
| 6.6 | `mission.ch6.collectors-eye` | The Collector's Eye | Prism-Under-Rain | `mission.ch6.silent-vault` | 15–30 |
| 7.4 | `mission.ch7.broken-oath` | Broken Oath | Dory Kask | `mission.ch7.siege-line` | 20–35 |
| 7.5 | `mission.ch7.fleet-of-one` | Fleet of One | Vess Nine | `mission.ch7.siege-line` | 25–40 |
| 8.4 | `mission.ch8.ghost-in-the-gate` | Ghost in the Gate | Rill | `mission.ch8.broken-gate` | 20–35 |
| 8.5 | `mission.ch8.homecoming` | Homecoming | Mara Venn | `mission.ch8.future-of-the-reach` | 20–40 |

Every side mission has `primary: false`, so none changes `campaignChapter` or command points. Codes are labels; 6.4
is taken by The Moon That Moves, so Nacre's are 6.5 and 6.6.

### 5.2 New content records

| Kind | Ids | Ticket |
|---|---|---|
| Resources (protected quest items unless noted) | `resource.miner-pod`, `resource.bell-crate`, `resource.winter-stock`, `resource.relic-specimen` (not protected; Farwatch Lab sells 3) | C1, C2 |
| Modules (side quests) | `module.utility.cargo-rack-mk2` (cargo +, S), `module.mining.foundry-beam` (lower heat than the Mk II), `module.utility.quiet-drive` (speed +6%, cooling 4), `module.utility.relic-scanner` (unique, scan range +) | C1, C2 |
| Modules (legacy) | `module.utility.legacy-core`, `module.mining.resonance-cutter`, `module.defence.meridian-plating`, `module.defence.lattice-booster` | B2 |
| Plans | `plan.module.legacy-core`, `plan.module.resonance-cutter`, `plan.module.meridian-plating`, `plan.module.lattice-booster` (yard `modules` list), `plan.recipe.exotic-condenser`, `plan.hull.meridian.reliquary` | B2 |
| Recipe | `recipe.exotic-condenser` (lab) | B2 |
| Landmarks (new) | `landmark.shale.last-shift-pod`, `landmark.crossing.empty-convoy`, `landmark.tail.fragment-a/-b/-c`, `landmark.tail.cold-pod-a/-b/-c`, `landmark.vault.specimen-case-a/-b/-c`, `landmark.broken-gate.survey-pod-a/-b/-c` (shown only during Survey Rescue) | C1, C2, B2 |
| Landmark changes | `landmark.graveyard.range-hulk` gains `hideWith: side.fleet-of-one.towed` | B1 |
| Enemies | `enemy.red-wake.oath-escort` (Ragline Shade, surrender terms); scavenger lead for `encounter.empty-convoy-buyers` reuses existing defs | B1, C2 |
| Scenarios | convoys `convoy.red-meridian.vigil-tow`, `convoy.red-meridian.vigil-tow-quiet`; run `run.kepler.quiet-crossing`; vault `vault.terminus.ring-echo`; expedition `expedition.pale.cold-storage` | B1, C1, C2 |
| Elective pieces | encounters `encounter.elective.maw`, `.range-trial`, `.slag-toll`, `.terminus-wake`; defences `defence.elective.first-claim`, `.crown-claim`, `.forge-shelf`; runs `run.elective.armada-run`, `run.elective.quiet-survey`; convoys `convoy.elective.sample-sled`, `.crucible-run`, `.licensed-lane`; vault `vault.elective.quiet-survey`; wing `wing.charter.range-crew` | B2 |
| Contract templates | `contract.template.bulk-ore`, `contract.template.bulk-refined` (`volume: 'high'`, units 200–400, at Helix Gate, the Freeport, the Foundry Exchange and the Charter Ring; no `requires`) | B2 |
| Files | `content/electives.json`, `content/mastery.json`, `content/specialists.json`, `content/cosmetics.json` (new); `content/shipyard.json` gains `modules` | E1a, E1b, B2 |

### 5.3 Ambience (text only, CANON_LEDGER C8; ids `ambience.<place>.<name>`)

| Place | Lines | Gates |
|---|---|---|
| Gatewatch / Broken Gate | 2 radio (the ghost), 1 radio (the quiet after) | `side.ghost-gate.lead`; `side.ghost-gate.done` |
| Charter Ring | 1 notice (the Good Enough), 1 notice (elective board, "live-fire trials") | `side.broken-oath.lead`; `charter.endgame` |
| Forge Graveyard | 1 radio (the Vigil) | `side.fleet-of-one.lead` |
| Dock Nine and Anchor | 6 radio (the montage), 3 ending variants, 2 notices (the party, the founder's board) | `side.homecoming.party`, `ending.*` |
| Dock Nine | 1 notice (Last Shift: she's back) | `side.last-shift.done` |
| Freeport | 1 notice (the claimant's thanks) | `side.name-on-hull.by-reunite` |

---

## 6. Art and voice needs

### 6.1 Art (everything code- or recipe-built through `npm run art:compile`, provenance records, candidate)

| Asset | How | Ticket |
|---|---|---|
| Liveries (3 new) | ramp-to-ramp mappings in `content/cosmetics.json`; a render pass (`src/render/livery.ts`) recolours the hull frames and ship-life part textures once per (hull, livery) and caches them; palette colours only | A1 |
| Decals (5) | deterministic code drawings (≤ 9 × 9, palette only) written by the art build (`SCRIPT_` pattern of the machine portrait); a seat per hull computed by `tools/art/decal-seats.ts` from the hull mask (largest flat interior area, kept off kit anchors), written to a tracked file | A1 |
| Monuments (6) | recipes in `art/recipes/monuments/` (≤ 48 px, light from the upper-left, depth rules), drawn beside the home rock by `src/render/monuments.ts` | A1 |
| Quest item icons (4) | 16 px icon recipes copied and changed from existing ones | A1 |
| Party lights | the Dock Nine port's existing lamps on a festive pattern while `side.homecoming.party` is set (`src/render/station-life.ts` hook) | A1 |
| New landmarks | existing sprites: `station.lantern-pod`, `station.archive-cache`, `hull.union.mule`, the volatile ice rock | C1, C2, B2 |
| Everything else | existing hulls, enemies and stations | none |

**PixelLab: none needed.** Optional owner-budget items, each with a working fallback (owner question 3):

| Item | Count | Fallback |
|---|---|---|
| Painted home monuments | 6 images | the code-drawn monuments |
| A painted homecoming party still (for the exhibition overlay) | 1 image | the fleet card alone |
| A painted charter title card (for Journal > Charter) | 1 image | the plain heading |

That is 8 generations at most, and only if the owner sets a budget.

### 6.2 Voice

- **No new speakers.** Every speaker already has a card in `narrative/style/` and a portrait: Mara, PIP, Brrk (and the
  translator), Tikk, Dory, Sorrel, Vess, Varga, Achterberg, Rook, Zekk, Auntie Ool, Rill, Ink-in-a-Cup, Prism, Quill,
  Kade, Ivo, Archivist-7. No new voice card goes to the owner.
- **Renders:** local Kokoro, as before, one clip per page, ≤ 30 s, a Whisper check. Estimate: the four late quests
  about 110 pages; the party guests about 25; the twelve earlier quests about 175; the Archivist's restore nodes about
  12; PIP news lines 6 (`pipnews.charter-open` and five mastery lines). About **330 clips**. No paid service.

---

## 7. Balance targets (drafts for the balance pass)

- **Side quests:** 15–30 minutes each (the four late ones up to 40); pay in line with their chapter's primary
  missions at a third to a half (chapter 1: 3–6k; chapter 4: 7–12k; chapter 7: 12–18k). Only a few are expected
  before the finale (masterplan); the campaign never needs one.
- **Electives:** tier 1 is 8–12 minutes for a chapter 8 Specter-class fit; tier 3 needs a good heavy fit or a capital;
  tier 5 needs a capital or the wing and the best editions, 15–25 minutes. Earning rate at tier 5 about 2,000–2,500 Cr
  per active minute plus goods, comparable to a good trade route, not above it.
- **Legacy:** the five restores ≈ six to eight tier 3 clears; one Reliquary build ≈ two tier 4 clears of goods.
- **Mastery:** Industrial throughput needs two well-built claims (the balance harness checks a 100-a-minute build is
  reachable with three claims' sockets); Commerce turnover ≈ 8–12 hours of trade and contracts after the campaign;
  Collector's "all" is a completionist goal (tens of hours), as the masterplan intends.
- **Known wall to respect** (STATUS 2026-12-23): a medium hull cannot calm the Guardian; Terminus electives at tier 1
  are tuned for a Specter-class fit, and the recommended fit says so.

---

## 8. Engine additions (only what is genuinely new)

### 8.1 New systems

| System | Where | What |
|---|---|---|
| **Electives** | `src/domain/electives.ts` (new), `commands.ts`, `world-step.ts`, `missions.ts` (the stage evaluator takes a progress slot) | `StartElective`, `AbandonElective`; a run evaluates its stages with the mission evaluator against its own progress; on start it stands down its leftovers and clears its own latched flags (only `elective.*` keys, its own `encounter.elective.*` outcome flags and its listed landmarks' `salvaged.`, `rescued.`, `scanned.` flags: the loader refuses a reset list naming anything a mission uses); tier scaling on its own spawns; conditions; rewards with the first-clear bonus and `electiveRewardPermille`; events |
| **Mastery and legacy record** | `src/domain/mastery.ts` (new) | derived progress from content and state; latches for event parts; `legacy.turnover`, `legacy.throughput`, `legacy.hulls` updated from events in commands and steps; events `MasteryPartDone`, `MasteryGoalDone` (only after `charter.endgame`; before it, latched silently, then one summary event when the charter is set) |
| **Specialists** | `src/domain/specialists.ts` (new) | `specialistPermille(content, state, kind, hullClass?)`: the product of active specialists' effects of that kind, floor 500; read at nine sites: fleet mining yield (`fleet.ts`), tow fee (`commands.ts` RecoverWreck), restore parts and time (`shipyard.ts`), yard assembly (`shipyard.ts`), hull price (`commands.ts` BuyHull and its selector), repair (`commands.ts` Repair and its selector), fuel cell price (`trade.ts`), brokerage (`trade.ts brokerage`). Previews and charges use the same function |
| **Module manufacture** | `src/domain/shipyard.ts`, `content/shipyard.json` `modules` | `QueueModule { building, plan }` at a claim's shipyard; materials from that claim's storage, credits, seconds; on completion the module joins the locker (`modules`, `nextInstance`); `CancelYardJob` returns unconsumed materials as hull jobs do |
| **Cosmetics** | `src/domain/cosmetics.ts` (new) | `SetLivery { ship, livery }` (docked; refused if not unlocked), `SetTitle { title \| null }`, `SetDecal { decal \| null }`; unlocks derived from `unlockedBy` flags |

### 8.2 Small changes to existing rules

| Change | Shape |
|---|---|
| Lead stage | mission stage `lead: boolean` (default false); the loader allows it only on stage 0 of a `primary: false` mission whose stage has exactly one `flag` objective with `at` |
| Pacifist stage | mission stage `forbid: 'kills' \| null`; a hostile destroyed in the mission's sector while the stage is current clears that stage's counts and latches (event `StageReset { mission, stage }`) |
| `giveHull` condition | optional `conditionPermille: 100–1000` (default 1000), so a hull can arrive damaged for a restore |
| Landmark visibility | optional `showWith: flagKey \| null`, `hideWith: flagKey \| null`; a hidden landmark is not drawn, scanned, salvaged, rescued, targeted or counted by Explorer |
| `HullManufactured` | gains `voucher: string \| null` (the voucher the job spent) |
| Contract templates | optional `volume: 'normal' \| 'high'` (default normal) |
| Module effect | `powerBonus: int 1–40` (adds to the hull's power budget) |
| Fleet jobs | `FleetJob.profit: int` (trade routes: sales minus purchases since assigned) |
| Endings | `electiveRewardPermille(state, stream: 'credits' \| 'goods' \| 'relic')` in `src/domain/endings.ts` |
| Choice `repeatable` | allows `convoy` start (already allowed) for the Vigil's restarts; no change |

### 8.3 Save schema 39 (one bump, ticket E1a)

| Field | Shape | Migration v38 → v39 |
|---|---|---|
| `GameState.legacy` | `{ turnover: number; throughput: { minuteStartTick: number; units: number; streak: number }; hulls: Readonly<Record<string, HullSource>> }`, `HullSource` = `'start' \| 'bought' \| 'built' \| 'restored' \| 'contracted' \| 'captured' \| 'recovered' \| 'granted' \| 'given' \| 'before-v39'` | turnover 0; throughput `{ minuteStartTick: tick, units: 0, streak: 0 }`; hulls seeded from the flown hull and the hangar as `'before-v39'` |
| `GameState.electives` | `{ active: ElectiveRun \| null; record: Readonly<Record<string, { runs: number; wins: number; bestTier: number; firstClears: readonly number[] }>> }`; `ElectiveRun = { id; tier: 1–5; option: string \| null; conditions: readonly Condition[]; broken: readonly Condition[]; progress: MissionProgress; startedTick; spent: number }` | `{ active: null, record: {} }` |
| `PilotState` | gains `title: string \| null`, `decal: string \| null` | both null |
| Flown ship and `StoredShip` | gain `livery: string` (moves with the ship like `openedSpots`) | `'livery.standard'` |
| `FleetJob` | gains `profit: number` | 0 |
| Yard job | gains kind `'module'` with `plan` | none to migrate |

- Fixture: `tests/fixtures/save-v38-finale-done-at-dock-nine.json`, written by `tools/qa/fixture-finale-done-v38.ts`
  from the whole-story route (as the v37 fixture was). The migration test loads it, checks every new field, plays a
  tick, round-trips v39, and checks that Homecoming's lead appears on load.
- Nothing else needs saving: side quests are missions and flags; mastery's derived parts read existing state.
- **Old saves:** a v38 save past 8.3 gets Homecoming's lead and the Charter tab on load; a save mid-campaign gets the
  leads whose requirements it meets (auto start); a save mid-run of nothing changes nothing.

---

## 9. The shared id and contract table

Every ticket uses these ids exactly. A ticket that needs a new id records it in its own DECISIONS entry and tells the
lead before merging (the chapter 7 and 8 rule).

**Missions:** §5.1 (owner: B1 for 7.4, 7.5, 8.4, 8.5; C1 for 1.4–3.5; C2 for 4.4–6.6).

**Flags** (set by → read by)

| Flag | Set by | Read by |
|---|---|---|
| `side.<key>.lead` (16 keys: `last-shift`, `tiny-fortune`, `better-beam`, `debt-of-steel`, `name-on-hull`, `quiet-crossing`, `empty-convoy`, `two-flags`, `cold-storage`, `long-tail`, `nursery-song`, `collectors-eye`, `broken-oath`, `fleet-of-one`, `ghost-gate`, `homecoming`) | the mission's start effects | its giver contact's `appearsWith` |
| `side.<key>.accepted` | the giver's accept choice | the lead stage |
| `side.<key>.done` | the mission's rewards | giver `leavesWith`; specialists, cosmetics; Homecoming guests' entries; ambience |
| `side.<key>.by-<route>` | route effects | entries, guests, finale-style lines |
| `side.broken-oath.told`, `.ledger-closed`, `.returned` | Kade and Dory dialogues | 7.4 objectives |
| `side.fleet-of-one.patched`, `.towed` | Vess's dialogue; `tow` route effects | 7.5; `landmark.graveyard.range-hulk` `hideWith` |
| `side.ghost-gate.answered`, `.assembled`, `.entered`, `.beside`, `.heard` | 8.4 stage effects and dialogues | 8.4; Archivist lines |
| `side.homecoming.party`, `.toast`, `.met-brrk`, `.met-ivo`, `.met-dory`, `.met-tikk`, `.met-sorrel`, `.met-quill` | 8.5 stage effects and guest dialogues | guests' `appearsWith`; montage; 8.5 |
| `side.cold-storage.late`, `.debrief` | the expedition's timed event; Auntie's dialogue | 5.4 routes |
| per-quest dialogue flags in §3 (`side.<key>.<word>`) | their dialogues | their objectives |
| `mastery.<goal>.<part>` (15) and `mastery.<goal>` (5) | `src/domain/mastery.ts` | rewards (`unlockedBy`), Charter tab |
| `charter.endgame` | 8.3 (exists) | electives `requires`, Archive restores, Charter tabs |
| `ending.open`, `ending.license`, `ending.seal` | 8.3 (exist) | slot 8 electives; `electiveRewardPermille`; ending entries |
| `tool.market-history` | 4.4 rewards | the Market tab's history view |

**Contacts and dialogues** (giver contacts appear with their lead flag and leave with done; party guests appear with
`side.homecoming.party` and leave with `side.homecoming.done`)

| Contact | Speaker | Sector | Dialogue | Ticket |
|---|---|---|---|---|
| `contact.mara-last-shift` | Mara Venn | `sector.anchor.dock-nine` | `dialogue.mara.last-shift` | C1 |
| `contact.brrk-fortune` | Brrk-of-Seven | `sector.anchor.dock-nine` | `dialogue.brrk.tiny-fortune` | C1 |
| `contact.tikk-beam` | Tikk-of-Two | `sector.cinder.foundry-exchange` | `dialogue.tikk.better-beam` | C1 |
| `contact.tikk-steel` | Tikk-of-Two | `sector.cinder.foundry-exchange` | `dialogue.tikk.debt-of-steel` | C1 |
| `contact.sorrel-registry` | Sorrel Vane | `sector.drift.freeport` | `dialogue.sorrel.name-on-hull` | C1 |
| `contact.vess-crossing` | Vess Nine | `sector.drift.freeport` | `dialogue.vess.quiet-crossing` | C1 |
| `contact.varga-crossing` | Inspector Ilse Varga | `sector.kepler.narrow-crossing` | `dialogue.varga.quiet-crossing` | C1 |
| `contact.achterberg-convoy` | Pell Achterberg | `sector.kepler.narrow-crossing` | `dialogue.achterberg.empty-convoy` | C2 |
| `contact.zekk-two-flags` | Zekk-of-Nine | `sector.kepler.ore-crown` | `dialogue.zekk.two-flags` | C2 |
| `contact.auntie-ool-cold` | Auntie Ool | `sector.pale.comet-approach` | `dialogue.auntie-ool.cold-storage` | C2 |
| `contact.rill-long-tail` | Rill | `sector.pale.comet-approach` | `dialogue.rill.long-tail` | C2 |
| `contact.ink-nursery-song` | Ink-in-a-Cup | `sector.nacre.nursery` | `dialogue.ink-in-a-cup.nursery-song` | C2 |
| `contact.prism-collector` | Prism-Under-Rain | `sector.nacre.silent-vault` | `dialogue.prism-under-rain.collectors-eye` | C2 |
| `contact.dory-oath` | Dory Kask | `sector.red-meridian.siege-line` | `dialogue.dory.broken-oath` | B1 |
| `contact.kade-oath` | Captain Kade | `sector.red-meridian.red-wake-den` | `dialogue.kade.broken-oath` | B1 |
| `contact.vess-vigil` | Vess Nine | `sector.red-meridian.forge-graveyard` | `dialogue.vess.fleet-of-one` | B1 |
| `contact.rill-ghost` | Rill | `sector.terminus.broken-gate` | `dialogue.rill.ghost-watch` | B1 |
| `contact.archivist-7-ghost` | Archivist-7 | `sector.terminus.archive` | `dialogue.archivist.missing-entry` | B1 |
| `contact.mara-homecoming` (exists) | Mara Venn | `sector.anchor.dock-nine` | `dialogue.mara.homecoming` (extended) | B1 |
| `contact.brrk-party`, `contact.ivo-party`, `contact.dory-party`, `contact.tikk-party`, `contact.sorrel-party`, `contact.quill-party`, `contact.kade-party` | as named | `sector.anchor.dock-nine` | `dialogue.<speaker>.homecoming-party` | B1 |
| `contact.archivist-7` (exists) | Archivist-7 | `sector.terminus.archive` | `dialogue.archivist.archive` (gains the restore nodes) | B2 |
| `contact.mara-home` | Mara Venn (back at `contact.mara-homecoming`'s spot after the toast; `contact.mara-party` now leaves with `side.homecoming.done` like the guests; `contact.brrk-fortune` moved to (−620, 300), clear of the party) | `sector.anchor.dock-nine` | `dialogue.mara.homecoming-party` (its `after` node) | M8-ENDGAME-POLISH-01 |

Transmissions: `dialogue.dory.broken-oath-call`, `dialogue.ivo.fleet-of-one-call`, `dialogue.ivo.fleet-of-one-home`,
`dialogue.pip.ghost-answer`, `dialogue.archivist.ghost-log`, `dialogue.pip.homecoming-hollow` (B1);
`dialogue.ivo.debt-of-steel-thanks` (C1); `dialogue.rook.empty-convoy-records` (C2). PIP news ids:
`pipnews.charter-open`, `pipnews.mastery-industrial`, `-collector`, `-fleet`, `-explorer`, `-commerce` (B2).

**Endgame ids**

| Kind | Ids | Ticket |
|---|---|---|
| Electives | `elective.pale.maw-return`, `elective.pale.procession-haul`, `elective.anchor.two-fronts`, `elective.red-meridian.range-trial`, `elective.drift.armada-run`, `elective.nacre.nursery-watch`, `elective.cinder.slag-blockade`, `elective.terminus.survey-rescue`, `elective.terminus.licensed-lane`, `elective.terminus.quiet-survey` | B2 |
| Elective options | `two-fronts`: `crown`, `shelf`; `range-trial`: `ark`, `aegis` | B2 |
| Conditions | `max-threat`, `fixed-loadout`, `escort-only`, `pacifist`, `low-cost` | E1b |
| Mastery goals | `mastery.industrial`, `mastery.collector`, `mastery.fleet`, `mastery.explorer`, `mastery.commerce`; parts as in §4.4 | E1a (rules), B2 (content) |
| Specialists | `specialist.last-shift-foreman`, `specialist.registry-tow-desk`, `specialist.vigil-yard-crew`, `specialist.industrial-yard`, `specialist.collector-broker`, `specialist.fleet-repair`, `specialist.explorer-fuel`, `specialist.commerce-broker` | B2 (content; the side-quest three are added by their quest ticket only if B2 has not) |
| Specialist kinds | `fleetMining`, `towFee`, `restoreParts`, `restoreTime`, `assembly`, `hullPrice`, `repair`, `fuelPrice`, `brokerage` | E1a |
| Liveries | `livery.standard`, `livery.founder`, `livery.ragline`, `livery.registry` | A1 (art), B2 (content) |
| Titles | `title.industrial`, `title.collector`, `title.fleet`, `title.explorer`, `title.commerce`, `title.founder` | B2 |
| Decals | `decal.industrial`, `decal.collector`, `decal.fleet`, `decal.explorer`, `decal.commerce` | A1, B2 |
| Monuments | `monument.industrial`, `monument.collector`, `monument.fleet`, `monument.explorer`, `monument.commerce`, `monument.founder-trophy` | A1, B2 |
| Legacy | §4.2 plans, modules and recipe | B2 |

**Code contracts (E1a and E1b)**

| Contract | Exact shape |
|---|---|
| Content `electives` | `content/electives.json`: `{ note, electives: [{ id: id('elective'), name ≤ 40, summary ≤ 240, boards: id('station')[] (1–3), sectors: id('sector')[] (1–3), tags: ('battle' \| 'haul' \| 'defence' \| 'escort' \| 'run' \| 'rescue' \| 'pacifist-ok')[], requires: { flags: flagKey[], claims: 0–3 }, minutes: [min, max], payPermille: 800–1200, recommended: { hullClass: S \| M \| H \| C, dps: int }[5], options: [{ id, label ≤ 40, requires: { site: id('site') \| null }, effects: Record<stageId, Effect[]> }] (0–3), wing: id('wing') \| null, pieces: { encounters, convoys, defences, runs, vaults, landmarks }: id[] (what scaling and resets may touch), stages: MissionStage[] (the mission stage schema, 1–6) }] }` |
| Elective tiers | `content/electives.json` `tiers`: five rows of `{ hullPermille, damagePermille, escorts 0–3, haulPermille, credits, goods: Record<resource, int> }`; `firstClearPermille` 1500; condition bonuses (permille) |
| Commands | `StartElective { elective, tier 1–5, option: string \| null, conditions: Condition[] }`; `AbandonElective {}`; `QueueModule { building, plan }`; `SetLivery { ship, livery }`; `SetTitle { title: string \| null }`; `SetDecal { decal: string \| null }` (each with `id`; replays are no-ops) |
| Events | `ElectiveStarted { elective, tier, option, conditions }`, `ElectiveConditionBroken { elective, condition }`, `ElectiveCompleted { elective, tier, credits, goods, firstClear }`, `ElectiveEnded { elective, reason: 'abandoned' \| 'defeated' }`, `MasteryPartDone { goal, part }`, `MasteryGoalDone { goal }`, `MasterySummary { parts: string[] }`, `StageReset { mission, stage }`, `ModuleManufactured { site, job, module, instance }`, `LiverySet { ship, livery }`, `TitleSet { title }`, `DecalSet { decal }` |
| Refusal reasons | `elective-busy`, `elective-locked` (requirements), `elective-tier`, `elective-option`, `elective-condition` (not offered here), `fit-locked` (fixed loadout), `guns-locked` (escort-only), `livery-locked`, `title-locked`, `decal-locked`, `plan-unknown`, `yard-missing` |
| Content `mastery` | `content/mastery.json`: `{ goals: [{ id: id('mastery'), name ≤ 30, parts: [{ id, kind: 'throughput' \| 'capitalBuilt' \| 'supplyChain' \| 'hullsKnown' \| 'hullsOwned' \| 'tierWin' \| 'capitalRecovered' \| 'electiveWon' \| 'sectorsSurveyed' \| 'landmarksScanned' \| 'catalogue' \| 'highVolumeContract' \| 'profitableRoutes' \| 'turnover', params }] (3) }] (5) }`, plus `relicSites` (6 landmark ids) and `specimens` (6 codex ids) |
| Content `specialists` | `{ specialists: [{ id: id('specialist'), name ≤ 40, unlockedBy: flagKey, effects: [{ kind, permille 500–1500, hullClass: S \| M \| H \| C \| null }] (1–3), description ≤ 160 }] (≤ 16) }` |
| Content `cosmetics` | `{ liveries: [{ id, name, unlockedBy: flagKey \| null, swaps: Record<rampId, rampId> }], titles: [{ id, name ≤ 30, unlockedBy }], decals: [{ id, name, sprite, unlockedBy }], monuments: [{ id, name, sprite, unlockedBy, slot 0–5 }] }` |
| Selectors | `src/application/charter-views.ts`: `masteryView(content, state)`, `legacyView(content, state)`, `electiveBoard(content, state, station)` (with `electiveQuote` shared with the command), `leadsView(content, state)`, `specialistsView`, `collectionView`, `cosmeticsView` |
| Save | schema 39 as §8.3; migration v38 → v39; fixture `tests/fixtures/save-v38-finale-done-at-dock-nine.json` |

**As built (E1a, 2026-12-24; details in DECISIONS "M8-ENDGAME E1a"):** schema 39 and every row of §8.2 are in. Where
it differs from the tables above: `QueueModule` refuses `plan-unknown` and `yard-missing` as listed, and any other reason
as `yard-blocked` with the quote's sentence; a module job keeps its module id in the job's `hull` field; a
restoration-time specialist gives a restoration a head start (its progress starts at the time saved) rather than a
shorter length; every mastery part latches its flag, and the one summary after the charter is marked by a new flag
`mastery.summary`; turnover includes drone sales; `brokerage(content, state, station)` takes content first. For E1b:
`ElectiveRun`, `ElectivesState`, the four elective events and `electiveRewardPermille(state, stream)` exist; mastery's
`tierWin` reads `content.electives` tags structurally until E1b adds the typed map; `stepMastery` already runs after
every command and world tick. For U1/U2: read progress with `partStatus(content, state, goal, part)` and
`hullsKnown`, look blockers with `liveryBlocker`, `titleBlocker`, `decalBlocker`, a module plan's bill with
`moduleQuote`, standing discounts with `activeSpecialists` and `specialistPermille`, monuments with
`standingMonuments`. Deferred to B1: the migration test's check that Homecoming's lead appears on load.
**A1 as built (2026-12-24, branch `m8-endgame-art`; what E1a, B2, U1 and Z1 rely on):**

- **State read (render only, `src/render/livery.ts` `CosmeticsState`, `src/render/monuments.ts` `MonumentState`):** `state.livery` (the flown ship's livery id; missing reads as `livery.standard`), `state.pilot.decal` (a decal id or null; missing reads as null), `state.flags[unlockedBy]` for monuments, and `state.legacy.hulls` keys for the Collector's hull (missing: the flown hull and the hangar's). E1a needs no change in A1 to land: the fields are read structurally.
- **Content read:** `content.cosmetics.liveries[].swaps`, `.decals[].sprite`, `.monuments[]` (`sprite`, `unlockedBy`, `slot`), as an array or a Map. Until B2 lands, the art's own tables stand in: `LIVERIES` / `LIVERY_SWAPS` in `src/render/livery.ts`, `DECALS` in `src/render/decals.ts`, `MONUMENTS` in `src/render/monuments.ts`. B2 copies those tables (ids, `unlockedBy`, `swaps`, `sprite`, `slot`) into `content/cosmetics.json` and adds the names.
- **Liveries:** `livery.founder` (pale bodies, gold trim), `livery.ragline` (rust bodies, dark gunmetal trim), `livery.registry` (eidu sea-green bodies, pale trim); each swaps the 15 body ramps the hulls use and keeps the outline, glass, lamps, engines and magic (`KEPT_RAMPS`); a swap maps only between ramps of the same length. The loader should check B2's `swaps` with `liveryProblems` (or the same rules).
- **Decal sprites:** `decal.<goal>` (9 px), `decal.<goal>.small` (7 px), `decal.<goal>.tiny` (5 px), atlas page 1. The seat per hull is `art/recipes/decals/seats.json` (generated by `node tools/art/decal-seats.ts`, never hand-edited): 28 hulls take the 9 px cut, 3 the 7 px and 3 the 5 px. A decal `sprite` in content names the 9 px id; the renderer picks the cut.
- **Monuments:** sprites `monument.<id part>` (atlas page 1, lit like stations); slots 0 and 2 to 5 on an arc below the home rock, slot 1 (the Collector) on a pad east of it sized to the hull it carries (`collectorPad`), the hull at 1x resting on the plinth's `stand` anchor.
- **Icons:** `icon.res.miner-pod.16`, `icon.res.bell-crate.16`, `icon.res.winter-stock.16`, `icon.res.relic-specimen.16` (atlas page 1); C1/C2 name them as the resources' icons.
- **Party lights:** Dock Nine's kit lamps with `when: side.homecoming.party`, `unless: side.homecoming.done` (`PARTY_MARK`, `PARTY_OVER` in `src/render/station-life.ts`); B1 sets and clears the flags.
- **QA preview:** `?e2e=1&livery=<id>&decal=<id>` shows a livery and a decal without a save (render only), for captures until schema 39.

**As built (E1b, 2026-12-24; details in DECISIONS "M8-ENDGAME E1b"):** the elective runtime is `src/domain/electives.ts`.
For U2 (stable contract; wrap these in `src/application/charter-views.ts`, never re-derive a rule):
- Commands: `StartElective { id, elective, tier, option: string | null, conditions: ElectiveCondition[] }` (docked at one
  of the elective's `boards` or at Dock Nine) and `AbandonElective { id }` (anywhere). Refusals: `elective-locked`
  (unknown, not at a board, flags or claims), `elective-busy`, `elective-tier`, `elective-option`, `elective-condition`,
  and new `elective-none` (abandon with no run); under a run, `fit-locked` (`BuyModule`, `Install`, `Uninstall`,
  `OpenExtraSpot`, `SwitchShip`) and `guns-locked` (`SetFiring` to start firing, `LaunchMissiles`, `StartCharge`,
  `ReleaseCharge`). Each refusal's detail is a plain sentence (`FIT_LOCKED_TEXT`, `GUNS_LOCKED_TEXT`; W1's words can
  replace them).
- Board: `boardElectives(content, state, station)` (Dock Nine lists all whose flags are set);
  `conditionsOffered(def)`; `electiveQuote(content, state, elective, tier, option, conditions)` returns
  `{ credits, goods, firstClear, bonusPermille, elective, tier, tierRow, recommended, minutes, offered, blocker }` or
  null for an unknown elective or a tier outside 1-5; `blocker` is `{ code, text }` or null, the same check the
  command makes (`electiveBlocker`); `credits` is exactly what a win with every chosen condition kept pays now.
- Run HUD: `electiveRunView(content, state)` returns `{ def, run, stage, next, kept, broken, spendLimit, pay }` or null
  (`stage` is the current stage with haul targets scaled, `next` the objective to show, `spendLimit` the low-cost
  allowance or null, `pay` what a win pays now). `activeElective`, `fitLocked(state)`, `gunsLocked(state)` for buttons.
- Events: `ElectiveStarted`, `ElectiveConditionBroken` (once per condition), `ElectiveCompleted` (credits include goods
  paid at reference price when storage and hold were full), `ElectiveEnded { reason: 'abandoned' | 'defeated' }`; a
  run's objectives, routes and stages say `ObjectiveCompleted`, `MissionRouteTaken`, `MissionStageCompleted` and
  `StageReset` with the elective's id in `mission` (event news already tells "Done: ..." for them).

For B2 (`content/electives.json`): the file is `{ note?, tiers: [5 × { hullPermille 1000-4000, damagePermille
1000-4000, escorts 0-3, haulPermille 1000-5000, credits, goods: Record<resource, 1-100> }], firstClearPermille
1000-3000, conditions: { max-threat, fixed-loadout, escort-only, pacifist, low-cost }: permille 0-1000,
lowCostPerTier, electives: [] (≤ 16) }`. Each elective is §9's row plus `escort: id('enemy') | null` (the enemy the
tier's extra escorts fly; default the phase's escorts, else the encounter's own enemy when it is no boss) and
`startEffects: Effect[]` (what arms its pieces at the start); an option's `effects[stageId]` apply when that stage
begins (stage 0's at the start). The loader refuses: no `charter.endgame` in `requires.flags`; a board that is not a
station; a lead stage; a single option; option effects for an unknown stage; effects other than flag, encounter,
standDown, convoy, defence, evasion, vault, wing (its own), raid, transmission; a flag effect outside
`<elective id>.*`; any piece an effect or objective names that is not in `pieces`; any piece a mission, dialogue or
expedition uses (make an elective's own copies of encounters, convoys, defences, runs and vaults with their own ids);
a landmark that is a mastery relic site; a boss as `escort`. Objectives may read any flag. A `raid` effect's raiders
are scaled while they are in the elective's sectors.

**As built (C1, 2026-12-24; details in DECISIONS "M8-ENDGAME C1"):** quests 1.4 to 3.5 use the ids of the table above,
with W2a's plan changes (24 copper wire, Crown Watch delivery, `hull.union.mule`, the seven dialogue flags). Additions
to the table: resources `resource.miner-pod` and `resource.bell-crate` (protected quest cargo); enemy
`enemy.helix.crossing-corvette` (the Helix patrol corvette without its patrol, because a run may send only ordinary
raiders); landmark `landmark.shale.last-shift-pod`
(`showWith` the lead); market listings copper wire at Dock Nine and the Foundry Exchange, bell crates at Crown Watch.
A Better Beam's objectives are `cool-vent`, `cool-mine`, `hot-vent`, `hot-mine`; Debt of Steel's refinery is a build
grant (`grantBuilding`); the Mule rides on Sorrel's `buy` choices (`giveHull` is dialogue-only); the run's start ring
stands for "Drift Lane mouth" and "Pylon gap" is not used.

**As built (C2, 2026-12-24; details in DECISIONS "M8-ENDGAME C2"):** §3.7 to §3.12 are wired with W2b's words and ids.
Where it differs from the tables above: 4.4's buyers are one `enemy.scavenger.gnat`; Cold Storage's pods show with
`side.cold-storage.out` (the clock's first event), not the lead, and hide with `side.cold-storage.late`; the clock's
480 s warning sets `side.cold-storage.warned` (an event needs an effect); a rescue handed over at a haul station now
counts as the expedition's haul, so the third pod stops the clock; the Nursery's spore ray is its own nest,
`nest.nacre.nursery-ray`, at the grazing floor (a nest holds at most six); the reef is a `reach` at (-910, 1650);
`StageReset` has a toast, "A kill in the <sector>: count restarts"; the Collector's eye has `scanRange` 1200 and the
passive scanner charts ruins out to a fitted scan range over 600. No specialists, cosmetics, ambience or enemies.

**As built (B1, 2026-12-24; details in DECISIONS "M8-ENDGAME B1"):** §2.1 to §2.4 are wired with W1's words and ids,
every route by commands (`tests/integration/side-quests-late.test.ts`), Ghost in the Gate and Homecoming in
`whole-story.test.ts`. Where it differs from the tables above: a new encounter outcome `taken` (captured or
surrendered) is Broken Oath's capture route, so a wreck does not finish it and the ledger stays open; that route gives
back +10 Red Wake standing, which offsets what boarding (-10) or terms (-4) cost, so taking a disowned crew's Shade costs
nothing; a defeat at the escort and the prize go to the Den (the sector's home port), not the Charter Ring. A vault can
wake its sentries only on a surge (`wake: 'surge'`, new): the ring's last handshake, so Ghost in the Gate has no fight
when the consoles are woken in order. Fleet of One: the parts are taken by the patch stage (a carry stage must not lose
its cargo inside its own choice); the tow choices set `side.fleet-of-one.under-tow`, which hides the range hulk (not
`towed`, so no second Titan sits beside the moving one); the writ is not repeatable (it pays), the escort and Kade's
word are, and a lost tow forms again by itself; the Iron Vigil is handed over by Vess's `towed` node (a `giveHull`
choice, berth needed, with a "Not yet, Vess." exit) behind a new restore-stage objective `handover`; the tow path runs
(-1700,-700) (-2720,-920) (-3680,-1400) (-4920,-2440) (-5760,-2760) (-6000,-2880) clear of the rocks. Specialist
`specialist.vigil-yard-crew`, liveries `livery.ragline` and `livery.founder`, title `title.founder` and
`monument.founder-trophy` (the mastery monuments wait for B2 and the mastery goals) are in clearly marked B1 blocks of
`content/specialists.json` and `content/cosmetics.json`; B2 may move them. Kade's giver flies a Jackal
(`hull.ragline.jackal`), and Brrk stands twice at the party (his own contact has no `leavesWith`).

**As built (B2, 2026-12-24; details in DECISIONS "M8-ENDGAME B2"):** the ids of the tables above, with these changes:
the elective row adds `board` (W1's one line for the list) and `lockedText` (optional); the ten electives' pieces are
their own copies (convoys `convoy.elective.{sample-sled,crucible-run,licensed-lane}`, defences
`defence.elective.{first-claim,crown-claim,forge-shelf}`, runs `run.elective.{armada-run,quiet-survey}`,
`vault.elective.quiet-survey`, `wing.charter.range-crew`, landmarks `landmark.broken-gate.survey-pod-{a,b,c}`); the
tier table is tuned (tier 4 1750/1350, tier 5 2000/1500 hull/damage permille) and each `minutes` window's low end is the
balance pilot's fastest clear (`tools/balance/electives.ts`); the Procession Haul sells 600 volatile ice at tier 1 with
one objective; the Reliquary's extra is exotic matter 8 and relic core 1; the shipyard's `modules` list holds the four
module plans; `legacy.restore-1` to `-5` are set by the Archive's `restore-<n>` nodes. B1's specialist, liveries, title
and founder trophy are kept as B1 defined them (B2 filled the rest); Brrk's own Dock Nine contact now leaves with
`side.homecoming.party` and is back once `side.homecoming.done` is set, so he stands once at the party.

**As built (Z1, 2026-12-24; details in DECISIONS "M8-ENDGAME Z1"):** no new ids in the tables above. Added: the haul
rule (`haulCounts`, `src/domain/electives.ts`: goods bought during a run never count toward its `sell` objective; the
balance owed is kept in the stage's counts as `<objective>.bought`, no schema change); `SaveSummary.pilot.title` and
`pilotTitleName` (`src/application/save-summary.ts`), the finale's numbers lead with a `title` row when one is worn;
`ExhibitionShip.liveryId` and the board painted in each livery (`liveryPass`, `src/ui/electives.ts`); the party's eight
contacts moved into a horseshoe below Dock Nine's bays (`content/sectors.json`, same ids) and a render-only gathering
view (`StationKit.gathering`, `gatheringViewTarget`) that frames the lights and the guests while the party is on;
`tools/balance/endgame.ts` (the endgame scenario of `npm run balance`, `docs/balance/endgame.md`).

---

## 10. Tickets

**Wave A (at the same time):** E1a, W1, W2a, W2b, A1. **Wave A2 (after E1a merges):** E1b, U1, U2. **Wave B (after
E1b, U1, U2, A1 and W1 merge):** B1, B2. **Wave C (after W2a, W2b and E1a; may run beside wave B):** C1, C2.
**Wave D (after B and C):** Z1.

Shared JSON files: B1, B2, C1 and C2 each append one contiguous block at the end of each shared list
(`content/missions.json`, `resources.json`, `modules.json`, `scenarios.json`, `enemies.json`, `vaults.json`,
`expeditions.json`, `ambience.json`, `audio/voice/clean/index.json`, `audio/voice/pip/lines.json`) and edit only the
sector objects they name in `content/sectors.json`. Merge order B1, B2, C1, C2; later conflicts are pure appends kept
in order (the chapter 7 and 8 practice). The words tickets touch only `narrative/` and place cards. E1a and E1b touch
no content except test content. A1 owns new art folders and render files only.

---

**E1a M8-ENDGAME-STATE: save schema 39, mastery, specialists, cosmetics, small rule changes** (code only)
- **Scope:** §8.3 entirely (with `electives` as an empty record E1b fills); `src/domain/mastery.ts`,
  `specialists.ts`, `cosmetics.ts` and their nine call sites; module manufacture (`QueueModule`, yard job kind
  `module`); every row of §8.2; `content/mastery.json`, `specialists.json` and `cosmetics.json` schemas in the loader
  (with an empty-but-valid real file each); the fixture tool and fixture.
- **Owned files:** `src/domain/{state,mastery,specialists,cosmetics,shipyard,fleet,trade,missions,content-types}.ts`,
  `src/domain/commands.ts` (new commands and the call sites), `src/content/load.ts` (schemas), `src/application/{save-codec,selectors}.ts`
  (shared quotes only), `tools/qa/fixture-finale-done-v38.ts`, `tests/fixtures/save-v38-finale-done-at-dock-nine.json`,
  new unit tests, `src/audio/routing.ts` (silent cases for the new events).
- **Tests:** `tests/unit/save-migration-v39.test.ts`; `mastery.test.ts` (each part true and false, latching,
  before-and-after charter events, throughput across minutes, offline catch-up not counted, the turnover sources and
  exclusions); `specialists.test.ts` (each kind at its site; quotes equal charges); `module-yard.test.ts` (queue,
  cancel, complete, refusals); `cosmetics.test.ts` (refusals when locked; livery moves with the ship);
  `stage-rules.test.ts` (lead stage loader rules, pacifist reset, `giveHull` condition, landmark visibility,
  `HullManufactured.voucher`, `volume`, `powerBonus`, `FleetJob.profit`); invalid inputs refused at the loader and at
  commands.
- **Acceptance:** check and build green; no content behaviour change (the determinism hash test unchanged for a save
  with none of the new things); domain stays pure.

**E1b M8-ENDGAME-ELECTIVES: the elective runtime** (code only; after E1a)
- **Scope:** §4.3's rules: `src/domain/electives.ts`; `StartElective`, `AbandonElective`; the stage evaluator taking a
  progress slot; resets; tier scaling on the run's own spawns (encounters, convoy ambushes, defence waves, run
  interceptors, `raid` effects); conditions; rewards, first-clear and `electiveRewardPermille`; defeat ends the run; the
  `electives` loader schema with an empty-but-valid real file.
- **Owned files:** `src/domain/{electives,endings,encounters,scenarios,world-step}.ts`, the elective parts of
  `commands.ts` and `missions.ts`, `src/content/load.ts` (the `electives` schema only), `tests/unit/electives*.test.ts`.
- **Tests:** start, abandon, defeat and complete on a test elective of each kind; scaling only on the run's pieces
  (a story encounter in the same sector unscaled); each condition kept and broken; a reset never touches a story flag
  (loader refusal test); first clear pays once per tier; replayed command ids; save mid-run round-trips and resumes;
  the same seed and commands give the same state.
- **Acceptance:** check and build green; no behaviour change without an active run.

**W1 M8-ENDGAME-WORDS: the late quests and the endgame's words** (narrative-writing skill; writing only)
- **Scope:** every line for §2 (dialogues, transmissions, mission, stage, objective, route and reward texts, ending
  entries, party guests, the radio montage); the Archivist's restore nodes; electives' names, summaries and board
  lines; mastery names, part texts, titles, decal and monument names; specialist names and descriptions; the four
  legacy modules' and the Reliquary plan's item copy; PIP's six news lines; ambience in §5.3 for the late places; the
  Ghost in the Gate log (within §2.3's canon limits).
- **Owned files:** `narrative/passes/2026-12-xx-endgame-late-words.md` (new); proposed CANON_LEDGER row for the Broken
  Gate's last cycle, marked PROPOSED.
- **Must use exactly:** §9's ids; speaker names as in `content/portraits.json`; the spoiler rules (§2.3).
- **Acceptance:** every text slot B1 and B2 need has words; jokes listed per scene; the pass checklist reported item by
  item; automated checks (no em dashes, `[[` closed, ≤ 50 words a page, the spoiler term list).

**W2a M8-SIDE-WORDS-1** and **W2b M8-SIDE-WORDS-2** (writing only, at the same time)
- **Scope:** every line for §3.1–3.6 (W2a: Anchor, Cinder, Drift) and §3.7–3.12 (W2b: Kepler, Pale, Nacre), with
  their ambience lines and item copy.
- **Owned files:** `narrative/passes/2026-12-xx-side-quests-1-words.md` and `...-2-words.md`.
- **Acceptance:** as W1.

**A1 M8-ENDGAME-ART: liveries, decals, monuments, icons, party lights** (art and render only)
- **Scope:** §6.1's A1 rows; the art review sheet at 1x and 4x; liveries seen on three hulls of each class and their
  ship-life parts; decal seats for every hull; monuments beside the home rock.
- **Owned files:** `art/recipes/{monuments,decals}/`, the four icon recipes, `tools/art/{decals,decal-seats}.ts`,
  `src/render/{livery,decals,monuments}.ts`, one hook each in `src/render/flight-scene.ts` and
  `src/render/station-life.ts`, `art/provenance/` records, the expected-hash lines.
- **Tests:** livery mapping covers every ramp a hull uses and stays inside the palette; decal seats are inside the hull
  mask and off kit anchors for all 34 hulls; the style gate on every new sprite; render-only (a state hash before and
  after drawing).
- **Acceptance:** `npm run art:review` sheets inspected at 1x and 4x; check, build and a capture of a liveried ship, a
  decal and the monuments.

**U1 M8-ENDGAME-UI-JOURNAL: Charter, Leads, Story, exhibition, pilot, specialists, collection**
- **Scope:** Journal > Charter (§4.4); Journal > Missions Leads (§2); Journal > Story's homecoming entry and the
  exhibition overlay; Pilot panel title and decal pickers; Fleet > Specialists; Codex > Ships collection with sources,
  liveries and grouped duplicates; mastery toasts. Mobile first, existing menu styles.
- **Owned files:** `src/ui/{charter,exhibition}.ts` (new), `src/application/charter-views.ts` (new; the view half),
  the hooks in `src/ui/hub.ts` and `src/ui/pilot.ts`, `tests/unit/charter-views.test.ts`, a capture tool.
- **Tests:** views from fixture states; Leads cap and order; nothing in the UI changes state (hash); the exhibition
  opens on Homecoming's completion only.

**U2 M8-ENDGAME-UI-BOARD: the elective board, run HUD, hangar liveries, market history, module yard**
- **Scope:** Station > Charter (tier picker, options, conditions, preview through `electiveQuote`); the run's HUD box
  (objective, tier, conditions kept or broken, Abandon); Hangar livery picker; Market history view; the yard panel's
  module plans.
- **Owned files:** `src/ui/electives.ts` (new), `src/application/elective-views.ts` (new), the hooks in
  `src/ui/station.ts` and `src/ui/hud.ts`, `tests/unit/elective-views.test.ts`.
- **Tests:** preview equals the command's pay for every tier and condition; refusals worded; no state change from the
  UI.

---

**B1 M8-SIDE-LATE: the four late quests, wired** (after wave A2, W1 and A1)
- **Scope:** §2 entirely: missions 7.4, 7.5, 8.4, 8.5; their contacts, dialogues and transmissions from W1; the
  party guests; `enemy.red-wake.oath-escort`; the two Vigil convoys; `vault.terminus.ring-echo`; the range hulk's
  `hideWith`; ambience lines for the late places; Kokoro renders for every new page; the **spoiler test extension**
  (a contact appearing with a flag set only by a mission's start effects reads at that mission's point).
- **Owned files:** the B1 block in shared JSON; the named dialogue files; `content/dialogues/mara-homecoming.json`;
  `tests/unit/spoiler-gates.test.ts`; `tests/integration/side-quests-late.test.ts` (new);
  `tests/integration/whole-story.test.ts` and `tests/integration/campaign-helpers.ts` (the late quests' drivers);
  voice outputs.
- **Tests:** each quest by commands on every route, including no-combat routes (Broken Oath by the ledger; Fleet of
  One by the writ; Ghost in the Gate with no surge); a defeat at the escort and a lost Vigil convoy resume; Leads show
  on the v38 fixture and the v37 fixture played to 7.3; endings change only their lines; whole-story: Ghost in the Gate
  between 8.1 and 8.2 and Homecoming after the finale on the licence route; the spoiler test fails on a planted Earth
  line in Ghost in the Gate's contact dialogue and passes on the real content.
- **Acceptance:** check and build green; `npm run qa:capture` (or a focused capture tool) of each quest's key moment,
  the party and the exhibition; STATUS and NEXT updated; owner play pending.

**B2 M8-ENDGAME-CONTENT: electives, legacy, mastery content, specialists, cosmetics** (after wave A2, W1 and A1)
- **Scope:** `content/electives.json` with the ten defs and the tier table; every elective piece (§5.2); the wing;
  `content/mastery.json`, `specialists.json`, `cosmetics.json` filled; the legacy modules, plans, recipe and the yard
  `modules` list; the Archive's restore nodes; the two high-volume contract templates; PIP's six news lines voiced;
  the Charter Ring elective notice; a balance run of every elective at tiers 1 and 5.
- **Owned files:** the B2 block in shared JSON; the four new content files; `content/shipyard.json` (`modules`, the
  Reliquary plan); `content/contracts.json` (two templates); `content/dialogues/archivist-archive.json`;
  `tests/integration/endgame.test.ts` and `tests/integration/endgame-helpers.ts` (new); `tools/balance/electives.ts`.
- **Tests:** every elective completes at tier 1 with a reference chapter 8 fit and at tier 5 with a reference capital
  fit inside its minute window; pacifist-ok electives complete with no kill; slot 8 exists exactly once per ending;
  each restore grants its plan and each plan builds twice; every mastery goal reaches done on a scripted state; every
  hull has an acquisition path (Collector is possible); no elective or quest becomes unavailable for any ending.
- **Acceptance:** check and build green; capture of the board, a run, a result, a restore and a module job.

**C1 M8-SIDE-EARLY-1** and **C2 M8-SIDE-EARLY-2: the twelve earlier quests, wired** (after W2a/W2b and E1a; C1
merges before C2)
- **Scope:** C1: §3.1–3.6 (Anchor, Cinder, Drift); C2: §3.7–3.12 (Kepler, Pale, Nacre): missions, contacts,
  dialogues, landmarks, resources, modules, scenarios, ambience, voice renders.
- **Owned files:** each one's block in shared JSON and its named dialogue files; `tests/integration/side-quests-early-1.test.ts`
  and `-2.test.ts`; per-sector "no rock moved" checks for every sector that gains a landmark or contact.
- **Tests:** each quest by commands on every route; Cold Storage on time and late; Song of the Nursery resets on a
  kill and completes without one; old-save leads appear for each chapter's fixture.
- **Acceptance:** check and build green; a capture of each quest's key moment.

**Z1 M8-ENDGAME-INTEGRATION** (after waves B and C)
- **Scope:** extend `tests/integration/whole-story.test.ts` past Homecoming: start and finish a tier 1 elective,
  restore one blueprint and build it, read the Charter view; `npm run balance` with an endgame scenario; one full
  `npm run qa:capture` pass of the endgame at 844 × 390 and 1280 × 720; STATUS, NEXT and REPOSITORY_MAP.
- **Acceptance:** the whole story plus the endgame runs from the v37 save by commands with no softlock; every evidence
  picture looked at.

---

## 11. Tests and QA evidence

### 11.1 New and extended tests (summary)

| Test | Ticket |
|---|---|
| `tests/unit/save-migration-v39.test.ts`, `mastery.test.ts`, `specialists.test.ts`, `module-yard.test.ts`, `cosmetics.test.ts`, `stage-rules.test.ts` | E1a |
| `tests/unit/electives.test.ts` (and per-kind files if long) | E1b |
| `tests/unit/charter-views.test.ts`, `elective-views.test.ts` | U1, U2 |
| `tests/integration/side-quests-late.test.ts`; `spoiler-gates.test.ts` extension; `whole-story.test.ts` and `campaign-helpers.ts` (Ghost in the Gate, Homecoming) | B1 |
| `tests/integration/endgame.test.ts`, `endgame-helpers.ts`; acquisition-path test | B2 |
| `tests/integration/side-quests-early-1.test.ts`, `-2.test.ts`; no-rock-moved checks | C1, C2 |
| `whole-story.test.ts` to the endgame | Z1 |

### 11.2 QA evidence plan

- Focused capture tools (`tools/qa/m8-side-late-capture.ts`, `m8-endgame-capture.ts`, `m8-side-early-{1,2}-capture.ts`)
  at 844 × 390 (touch) and 1280 × 720, into `docs/testing/evidence/<ticket>/`, every picture looked at:
  - Leads in the Journal; each quest's offer, key moment and turn-in;
  - the Iron Vigil under tow; the ring-echo vault; the Ghost log in Journal > Messages;
  - the party at Dock Nine with guests and lights; the exhibition overlay;
  - the Charter tab before and after a goal; the board with a tier, an option and conditions; a run's HUD with a broken
    condition; a result card; a restore at the Archive; a module job; a livery switch; a decal on the flown ship; the
    monuments at the first claim.
- Art: `npm run art:review` sheets at 1x and 4x for liveries, decals, monuments and icons (A1).
- Voice: the clip-length test and a Whisper pass per ticket, as before.

### 11.3 Rules every build ticket checks

- **No rock moved:** any sector that gains a landmark or contact keeps every asteroid in place (the T2 and T3 merge
  found a gate that would have re-rolled rocks); place in open water or a kept clearing.
- **Spoilers:** contact dialogues read at their mission's point once B1's extension lands; before it, they are read as
  chapter 1 and must carry no term from the list.
- **Loader limits:** §9 shapes; 8 entries a dialogue (quest contacts keep giver dialogues small); 8 objectives a stage.

---

## 12. Owner questions (the build uses the suggested answer until the owner says otherwise)

1. **The masterplan lists sixteen side quests, and the chapter 7 and 8 plan only named the four late ones (Broken
   Oath, Fleet of One, Ghost in the Gate, Homecoming). This plan designs all sixteen and builds them in this order:
   the four late ones, Homecoming's party and the endgame first, then the twelve earlier ones in two batches. Is that
   the order you want?**
   *Suggested answer: yes.*
2. **May Ghost in the Gate tell what happened inside the Broken Gate when it failed: its keeper held the gate open past
   safety for one late ship that never arrived, and the gate failed while holding? It would say nothing about where
   that ship came from, why only one settlement lived, or Earth.**
   *Suggested answer: yes, with those limits.*
3. **Everything new in this plan is drawn by code: ship liveries are colour swaps, and the decals, home monuments and
   new places reuse or extend existing art. Do you want a small painted batch on top (at most 8 images: six home
   monuments, a homecoming party picture and a charter title card), or keep it all code-drawn for now?**
   *Suggested answer: keep it code-drawn for now; a painted batch can replace any of it later.*

---

## 13. Risks and what is out of scope

### 13.1 Risks

| Risk | Mitigation |
|---|---|
| The largest batch so far (16 quests, a new endgame, ~330 clips) | waves with clear file ownership; the four late quests and the endgame first; each quest testable alone |
| An elective reset or scaling leaks into story state | resets limited to `elective.*` keys and listed pieces; the loader refuses a piece any mission uses; a test fights a story encounter during a run |
| Save 39 touches many shapes | one bump, one fixture from the real whole-story route, round-trip tests at several points; mid-run saves tested |
| Livery recolouring costs memory on phones (hull frames and ship-life parts) | recolour once per (hull, livery) on first use and cache; only liveries in use are built; measured in the busiest scene (performance evidence file) |
| New landmarks or contacts move asteroids | per-sector no-rock-moved checks (§11.3) |
| Spoiler words in side-quest contact dialogues read as chapter 1 | the spoiler test extension in B1; writers keep the term list out regardless |
| Turnover can be inflated by buying and reselling | every loop loses the market spread and brokerage, so inflating it costs money (B2's balance run confirms this on the cheapest loop); accepted and recorded |
| Mastery's throughput ignores offline production | stated in the Charter card's text; offline is capped and passive by design (masterplan "passive systems") |
| Side quests distract from the story | leads, not active jobs; at most three shown; never pinned automatically |
| The Guardian-style wall for medium hulls repeats in Terminus electives | tier 1 tuned and labelled for a Specter-class fit (§7) |
| "Mastery" name clash with v1.0's mastery tracks | the UI and code say "mastery goals"; the tracks stay under M4-03 |

### 13.2 Out of scope (named so the scope is not quietly changed)

- v1.1 §7's 30 faction episodes, 30 frontier encounters and 12 repeatable event patterns (a separate paper; 6.4 is
  already frontier encounter 29, "Not a Moon").
- The four repeatable contract templates still missing (convoy escort, trade arbitrage, creature research, colony
  emergency supply): carried follow-ups in NEXT; only the high-volume template is added here, for Commerce.
- v1.0 §2's mastery tracks (NEXT M4-03).
- A general endgame reset of every unique site (S10).
- New game plus, online features of any kind, seasons or rankings (masterplan: none).
- New species, factions, speakers, voice cards, hulls (the Reliquary plan makes an existing hull buildable), or
  recorded music.
- Any PixelLab or other paid generation without an owner budget.

---

## 14. Decisions made in this plan (the owner can overrule any)

| # | Decision | Alternative |
|---|---|---|
| E1 | All sixteen side quests planned; the four late ones and the endgame built first (S1) | only the four (would quietly shrink Part II §12.4) |
| E2 | Side quests auto-start into a **lead** stage shown under Leads; every giver has its own quest contact | effect-started quests offered from existing dialogues (several are at the 8-entry cap; old saves would need fallbacks) |
| E3 | No new speakers; every quest uses carded, voiced cast | new minor speakers (cards, faces and voices to approve) |
| E4 | Electives reuse the mission stage machinery with their own progress, tiers 1–5 chosen before entry, and §12's challenge runs as conditions | a separate challenge-contract system |
| E5 | Eight electives a save: seven shared and one per ending | the same eight for every ending (endings would not shape them) |
| E6 | Endings shape elective rewards through `src/domain/endings.ts` (open goods ×1.25, license credits ×1.15, seal relic cores ×1.5) | no reward change |
| E7 | Legacy blueprints are six buildable-forever plans: five restored at the Archive in order for rising relic costs, the sixth from Ghost in the Gate | one-shot rewards (not "repeatable"); a shop (no material sink) |
| E8 | Module plans are built at your yard (`QueueModule`) | modules bought at a shop behind a blueprint flag |
| E9 | Mastery counts from the update in any chapter; toasts start with the charter | count only after the finale (punishes players who did the work earlier) |
| E10 | Collector counts every hull in content (34) and half of it (17); Explorer's six relic sites and six specimens as §4.4 | the masterplan's 30 and 15 (superseded counts) |
| E11 | Mastery rewards are titles, decals, discounts through specialists and monuments; no combat power | stat rewards (against §12) |
| E12 | Liveries are runtime ramp swaps of compiled sprites; decals and monuments are code-drawn | per-livery compiled sheets (atlas growth); painted art (needs a budget) |
| E13 | Homecoming carries v1.1 §10's party, radio montage and exhibition | a separate celebration ticket |
| E14 | Ghost in the Gate's log tells the gate's last cycle within the OPEN limits (owner question 2) | a log with no story (a "renamed fetch quest", T32) |
| E15 | Fleet of One's "heavy hull recovery discount" is a specialist: half tow fees and 25% off restoration parts and time for heavies | a one-use voucher (not a standing discount) |
| E16 | One save bump, 38 → 39, for the legacy record, electives, pilot title and decal, ship liveries, trade-route profit | several bumps |
