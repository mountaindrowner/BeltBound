# Finishing the campaign: chapters 7 and 8 and the three endings (build plan)

Ticket M8-CAMPAIGN-PAPER, 2026-12-23. Owner, 2026-12-23: "keep going, finish it". Paper only: no game code or content
changed by this ticket. Everything here is PROPOSED and candidate until the owner reads it; numbers are drafts for a
balance run. Part 5 splits the build into tickets that several agents can run at the same time. §5.1 is the one id table
every ticket uses exactly.

**Sources** (the authority order is CLAUDE.md's: masterplan Parts I/II first):
- masterplan §10, chapters 7 and 8; §11 side quests; §12 endgame; §3 map; the boss roster; the resource, recipe, building and hull tables;
- `docs/design/living-world/package-2026-12/` (Creative Directions 0.3 §5, §7, §8, §9, §13; World Bible Deep Pass §1.2, §2.1, §5.3, §7.2, lines WC/MH/EP; Narrative Revision 0.2 §§7–10);
- `docs/design/living-world/CANON_LEDGER.md` and `AUTHOR_ONLY` reveal gates; `CAMPAIGN_MAP.md`;
- the clues as built (`src/application/event-news.ts`) and the spoiler test (`tests/unit/spoiler-gates.test.ts`);
- DECISIONS 2026-12-10 (the Worldbreaker is the fourth capital choice in chapter 7);
- the content formats as loaded and validated in `src/content/load.ts` (every id below was checked against them; §5.2).

**What already exists and is reused:**
- `system.red-meridian` (chapter 7) and `system.terminus` (chapter 8) are on the map with no sectors; the lanes Kepler–Red Meridian, Nacre–Terminus and Red Meridian–Terminus are already in `content/systems.json`.
- Chapter 6 ends with the flags `unlock.red-meridian` and `unlock.capital-projects`.
- `content/fleet.json` already gives 28 command points at chapter 8.
- The paused chapter 7 work (branches `m4-23b-chapter7-mechanics` and the Red Meridian world worktree) supplies ideas only. Nothing is merged from it, and its ids (`sector.meridian.*`, `content/war.json`) are not used.

---

## 1. The story in brief

### 1.1 What the player has been told by the end of chapter 6

| Clue | Where it was planted | What it says |
|---|---|---|
| M1 | first claim, Hollow-17 | the humstone rings a semitone sharp, a second before the tool, at the captain's claim |
| M2 | Tikk's gauge, Cinder | the Foundry's own instruments logged the same early reading, and it follows the ship |
| M3 | the Ninth Hour, Broken Armada | the old machine answers the captain before the seals are shown; PIP finds a partial match in an old digitised manuscript filed as mythology |
| M4 | the survey camp, Ore Crown | three plans for one Meridian ring: the Union's public works, Helix's licensed network, a salvage company's tonnage. None carried out. Helix asks for the Ninth Hour's timestamps |
| M5 | the comet core, Pale | the core rings before each jet, for a reason (pressure); PIP moves the old text out of mythology and into "unexplained" |
| M6 | Nacre | the Glassmother stopped and rang one note at the ship's pitch; the vault's settlement register ends on "candidate world…" with no name; Quill revises her theory to "unknown" |

### 1.2 Chapter 7, The War of Claims (18–22 h)

The Silent Vault's chart is out. Helix had asked for the Ninth Hour timestamps (M4), and every faction with a ship now
knows that a working Meridian gate waits past Red Meridian. The Union, Helix, the Red Wake and the Freeport's charter
captains all mass at the **Siege Line**: an old Meridian relay ring that controls the last lane. They are the same three
plans for one ring (M4), now with guns. The Klykk Mutual hosts a vote of captains at the neutral **Charter Ring**.
Zekk-of-Nine chairs it, because nobody trusts anybody else to count.

- **7.1 The Vote of Captains.** The player pledges to one side and pays into its war chest. Each pledge has the same
  reward and a different delivery port, allies and dialogue. The player earns the third claim (a tungsten shelf in the
  Forge Graveyard) and the command center plan. Why each side wants the Heart, in their own words (Narrative Revision §7):
  - Helix: dependable infrastructure;
  - the Union: rights for the people who reopened the frontier;
  - the Red Wake: a share nobody can tax;
  - the Freeport charter: commerce that does not stop at a toll.
- **7.2 Shipwright's Promise.** Ivo Serrat runs the Long Slip at the Charter Ring. Every side wants capitals, and the
  player is offered one. Choose the Forge Ark, Leviathan, Mothership or Worldbreaker, then get it one of four ways:
  - build it at your own shipyard with a project voucher;
  - haul capital sections from Helix Gate;
  - tow and restore a derelict from the Forge Graveyard;
  - buy shares in a contracted ship from Brrk-of-Seven.
  
  The chapter introduces capital commands and the command center.
- **7.3 The Siege Line.** Three phases, each with combat and non-combat routes:
  1. **Disable the relay.** Every route opens the relay's log, and the log is **clue M7**. The relay is a piece of
     the Heart's control network. Its log is a list of control revisions: a constraint, behaviour outside the model,
     another constraint, wider behaviour, more constraints. The last entries are gate failures. PIP reads it plainly:
     the Heart was built to hold all of it still, and every tightening made the outside larger. The sides at the Siege
     Line want to own that machine.
     
     The relay reacts to the ship's core as the Ninth Hour did (M1, M3). The player chooses whether to let it read the
     ship, or to have PIP take the long way round. Both open the log. The choice only colours later lines (Creative
     Directions §8: "a choice about how to use the affinity in Ch7").
  2. **Protect Lantern Row**, a habitat caught between the fleets: escort its convoy out, or fly its lifepods to the
     Charter Ring.
  3. **The flagship standoff:**
     - Fight the opposing flagship with your side's wing. It is the Red Wake's Siege Ark or Helix's Aegis, depending on
       your pledge.
     - Or sabotage its command array on a stealth run.
     - Or broker a truce. Inspector Varga enters the relay log as evidence, and the player supplies Lantern Row.
     
     WC-05 (Rook): "If we cannot explain how it failed, we cannot promise it will be safe."
  
  Reward: the final gate coordinates. Terminus opens.

**The stakes are history repeating, not losing your stuff** (Creative Directions §8). Every side believes it can run the
Heart safely. The relay log shows the Meridian believed it too.

### 1.3 Chapter 8, The Meridian Heart (22–25 h)

- **8.1 The Broken Gate.** Terminus has a dead gate ring, a Choir camp (Gatewatch, Auntie Ool and Rill), the
  **Archive**, and behind the ring, the Heart Chamber. The player:
  - surveys the ring's three masts;
  - relights Rill's beacon chain;
  - carries relic cores and phase matrices, bought, made or found in the Archive's caches;
  - powers the ring with a gate relay, built on an owned claim or rented from the Choir.
  
  At the Archive, **Archivist-7** (a Meridian record-keeper, the one new speaker) authenticates the settlement register
  from M6: the Meridian ran a settlement programme and established worlds. MH-01: "I can authenticate the record. I
  cannot authenticate your interpretation of it." This is the seeding, told on its own (Creative Directions §9: "avoid
  telegraphing both simultaneously"). It does not yet say who the Meridian were.
- **8.2 The Heart Chamber.** Three phases, a checkpoint at each:
  1. Restore power to the stabiliser consoles while arcs sweep the chamber.
  2. Meet the Guardian:
     - **hunt:** break its vanes and beat it;
     - **calm:** silence the emitters that agitate it and ring its nodules at your pitch, the Glassmother's lesson carried
       forward (Narrative Revision §9). The Guardian stops when the ship enters, as the Glassmother did (M6). What it
       recognises stays open.
  3. Stabilise the Heart with phase matrices. **Clue M8** is delivered at this stabilise stage, from four corroborating
     sources (World Bible §1.2; "no single convenient hologram"):
     - the Heart's **founding records** name the Meridian's origin world and their own people;
     - the **settlement provenance** fills M6's blank line: the candidate world is the player's home world, settled
       from outside;
     - an **independent comparison** by PIP and Quill against modern archives matches the founders to the human record,
       including the old manuscript (M3, M5);
     - **Archivist-7's testimony** confirms the record is whole up to where its instruments stop. Narrative Revision §8:
       "The records are complete up to the point at which our instruments ceased to describe the event."
     
     MH-02 (PIP): "The records are consistent. Our previous chronology is not."
     
     The Meridian were ancient humans. The home world the opening showed was never the original Earth; it is the one
     settlement where the programme took root. Where the original Earth is, and what happened to it, stays open. So do:
     - why only one settlement lived;
     - the cause of the captain's affinity;
     - the manuscript's nature.
- **8.3 The Future of the Reach.** The sides meet again at the Charter Ring, around the same table as the vote:
  - Ivo argues to open it;
  - Rook to license it;
  - Quill to seal the dangerous parts.
  
  The player decides at the Heart, with PIP beside them. MH-03: "I cannot calculate the correct decision. I can remain
  with you while you make it." Then the final scene: the first asteroid, the fleet and the numbers, and Mara's
  retrospective if the player wants it. The player is back in the world at once.

### 1.4 The three endings

All three are defensible, all keep every place, ship and plan earned, and none is "right" (Narrative Revision §10: no
morality score). Each is a flag (`ending.open`, `ending.license`, `ending.seal`) that small pure rules read (§4.2).

| Ending | What the player chooses | Benefit | Cost | How the world shows it |
|---|---|---|---|---|
| **Open the Reach** | The Heart's lanes and records are public | buying is cheaper everywhere (lower trade spread); more neutral traffic, distress calls and salvage | no one is answerable for what the Heart does next; Rook's warning stands | EP-01/03 talk at ports; Gatewatch fills with survey crews; the record is read aloud on public channels |
| **License to a coalition** | A coalition of the sides runs the Heart under charter | contracts pay more on every board; coalition patrols keep order | coalition checkpoints hail you and inspect; the frontier gets paperwork | checkpoint hails; notices of licensed lanes; Zekk counts everything |
| **Seal the sensitive systems** | The Heart's control layer is shut; the gates stay open | fewer creature and machine raids; research survey work at Farwatch and Gatewatch | the Heart's record is kept by a few, not read by all | quieter Nacre and Terminus; EP-02 at Farwatch ("We'll need to change the introduction." / "And preserve the old version.") |

**What sealing does, exactly** (Creative Directions §8 asks for this): it shuts the Heart's control layer, which stops
the agitation that drew creatures and machines in. It closes no gate, sector, station, mission, plan or ship. The Heart
Chamber stays visitable and its rocks stay minable. The historical discovery is public in every ending; only who keeps
the Heart's controls differs.

### 1.5 Spoiler gates (which words stay forbidden until when)

The test `tests/unit/spoiler-gates.test.ts` keeps its patterns and earliest chapters. Ticket T6 makes it **finer** inside
chapters 7 and 8 by adding reveal points. It never weakens a pattern.

| Words (existing SPOILER_TERMS) | Earliest today | New rule from T6 |
|---|---|---|
| "seeded worlds" | chapter 6 | unchanged; the seeding is said plainly only from 8.1's archive stage (`archive.authenticated`), by choice of the writers, not the test |
| "total control", "control magic completely", "hydra" | chapter 7 | allowed only in text at or after **reveal point M7**, flag `relay.read`: 7.3's stages after `relay`, dialogues first named by an effect at or after that stage, ambience gated on `relay.read` or `minChapter` 8. Not allowed in 7.1, 7.2 or 7.3's `muster` stage. Writers also avoid "hydra" in chapters 7 and 8 (the mechanism stays open, Creative Directions §13) |
| Earth, ancestry, "second humanity", original/true/lost/human homeworld, "Meridian…human" | chapter 8 | allowed only at or after **reveal point M8**, flag `heart.provenance`: 8.2's reveal dialogue (named by the `stabilize` stage's effects), 8.3, the finale, and ambience gated on `heart.provenance`. **Not** allowed anywhere in 8.1, in 8.2's earlier stages, or in ambience gated only by `minChapter` 8 |
| prophecy | never (OPEN) | unchanged: never |
| "ancient humans", "manuscript" | chapter 3 | unchanged |

Two more rules for writers, held by review rather than the test:
- No exact dates, no name for the second home world, no name for magic. Earth's fate and location are not stated.
- The Guardian's and Glassmother's recognition is not explained. The finale's operation is described by what the
  player does (power, calm, stabilise), not by how magic works.

### 1.6 Payoff ledger (Creative Directions §9)

| Promise | Paid in | How |
|---|---|---|
| Earth-like opening | 8.2 | the settlement provenance: the home world was settled, it was never the original Earth |
| Humstone answers the captain (M1, M2) | 7.3, 8.2 | the relay reads the ship (the affinity choice); the Guardian stops for it; the affinity matters, but its cause stays open |
| The old manuscript (M3, M5) | 8.2 | the independent comparison: the founders' record matches it; how the writer knew stays open |
| Three plans for one ring (M4) | 7.1, 8.3 | the same three positions return as the war's sides and then as the three endings (public works = open, licensed network = license, the third way = seal). The salvage plan becomes the Red Wake's claim |
| The core rings for a reason (M5) | 7.3 | the relay log: the Meridian machines answer to the Heart's control layer |
| One note at the ship's pitch; candidate world (M6) | 8.1, 8.2 | Archivist-7 authenticates the register (8.1); the Guardian's stop and the blank line filled (8.2) |
| Gate failures, the Armada | 7.3 | the relay log's last entries are gate failures |
| Independent claim | finale | the first asteroid opens the final scene; the numbers are the player's own |

---

## 2. Missions, stage by stage

Format notes for T6:
- Every objective `text` is at most 90 characters and `short` at most 24. A route `short` is at most 12.
- Stages have at most 8 objectives across all their routes. Each stage is a checkpoint: progress is saved per stage, and
  a finished stage never reopens.
- Words in this part are direction, not final lines. T4 writes the lines with the narrative-writing skill.

### 2.1 Mission 7.1 The Vote of Captains (`mission.ch7.vote-of-captains`)

- **Code** 7.1, chapter 7, primary, `start: auto`, requires mission `mission.ch6.silent-vault` and flag `unlock.red-meridian`. Giver: Zekk-of-Nine. Minutes [25, 40].
- **Start effects:** flag `meridian.charter` (the Charter Ring contacts appear); transmission `dialogue.zekk.vote-call`.

| Stage | Objectives (kind) | Notes |
|---|---|---|
| `arrive` "Reach the Charter Ring" | `dock` `station.red-meridian.charter-ring` | Red Meridian's lane opens from Ore Crown (`gate.crown.meridian-lane`) |
| `vote` "Hear the vote of captains" | `flag` `war.vote-heard` at `contact.zekk-charter` | one dialogue, four speakers in turn, each says why their side wants the Heart (§1.2); PIP closes it |
| `pledge` "Pledge to a side" | 4 routes, each 2 objectives (8 total) | see below |
| `charter` "File your pledge" | `flag` `war.pledge-filed` at `contact.zekk-charter` | Zekk registers the pledge and the deed |

**Routes of `pledge`.** Each route has two objectives: the pledge flag, set in its speaker's dialogue, and one `sell` of 40 `resource.alloy-plates` (the war chest) at that side's port, `via: any`. The war chest's other part, 8 `resource.shield-coil`, is taken by the pledge choice itself (a cargo requirement), which keeps the stage at 8 objectives:

| Route id | Short | Pledge objective | War chest delivered at | Speaker |
|---|---|---|---|---|
| `union` | Union | `flag` `pledge.union` at `contact.ivo-slip` | `station.kepler.crown-watch` | Ivo Serrat |
| `helix` | Helix | `flag` `pledge.helix` at `contact.rook-war-table` | `station.kepler.helix-gate` | Director Sable Rook |
| `red-wake` | Red Wake | `flag` `pledge.red-wake` at `contact.kade-den` | `station.red-meridian.den` | Captain Kade |
| `charter` | Charter | `flag` `pledge.charter` at `contact.sorrel-charter` | `station.red-meridian.charter-ring` | Sorrel Vane |

- Each pledge choice requires cargo `resource.shield-coil` 8 and takes it (`takeCargo`). Its effects set `pledge.<side>`
  and the reputation +15 with that side's faction (`faction.belt-union`, `faction.helix-consortium`, `faction.red-wake`,
  `faction.freeport-compact`). It costs no standing elsewhere (decision D4).
- Once any pledge flag is set, every speaker's dialogue opens on an "already pledged" node through `entries`, so only one
  pledge can be made.
- **Red Wake pledge access:** the Den needs Red Wake standing to dock. The pledge choice requires standing
  `faction.red-wake` min -20, with text "Kade will not hear a captain who shot his crews this week". Players below that
  pick another side. Nobody is stuck: three pledges need no standing.
- **Rewards:** credits 20,000; blueprint `plan.building.command-center`; `claimSlots` 3; flag `deed.forge-shelf`;
  transmission `dialogue.pip.chapter-seven-one`. Reward text: "20,000 Cr, the command center plan and a third claim:
  the tungsten shelf in the Forge Graveyard".
- **Fail-safes:** shield coils are sold at the Charter Ring and made by players since chapter 4. The war chest can be
  delivered from the hold, a docked ship or the fleet (`via: any`).

### 2.2 Mission 7.2 Shipwright's Promise (`mission.ch7.shipwrights-promise`)

- **Code** 7.2, primary, auto, requires `mission.ch7.vote-of-captains`. Giver: Ivo Serrat. Minutes [40, 70].
- **Start effects:** flag `capital.offered`.

| Stage | Objectives | Notes |
|---|---|---|
| `choose` "Choose your capital" | `flag` `capital.chosen` at `contact.ivo-slip` | Ivo's dialogue offers 4 choices; each sets `capital.<hull>` and `capital.chosen`, gives the blueprint for that hull's plan, and grants the voucher (below) |
| `promise` "Get the hull" | 4 routes, 6 objectives | see below |
| `commission` "Take command" | `fleetJob` order null count 1; `build` `building.industry.command-center` count 1 *(optional)* | the first fleet order to any ship (the capital is recommended in the text, not required); Mara appears (`contact.mara-meridian`, WC-03, optional talk) |

**The four capital choices** (`choose`). The flags are `capital.forge-ark`, `capital.leviathan`, `capital.mothership`
and `capital.worldbreaker`, with plans `plan.hull.union.forge-ark`, `plan.hull.helix.leviathan`,
`plan.hull.tessel.mothership` and `plan.hull.union.worldbreaker`. Each choice's effects:
- blueprint (the matching plan);
- voucher `voucher.capital-promise`, hullClass `C`, partsPermille 600, assemblyPermille 1000, text "Long Slip capital
  promise: 60% of the parts and all the assembly";
- flags `capital.<hull>` and `capital.chosen`.

**Routes of `promise`:**

| Route id | Short | Objectives | How it plays |
|---|---|---|---|
| `build` | Build | `manufacture` hullClass C via `build` count 1 | the capital bill (`content/shipyard.json` class C, new) at your own shipyard, on any claim; the voucher pays 60% of the parts and all the assembly |
| `sections` | Sections | `buy` `resource.capital-section` 30 at `station.kepler.helix-gate`; `flag` `capital.sections-landed` at `contact.ivo-slip` | haul 30 sections to the Long Slip. Ivo's choice requires cargo 30 sections, takes them, and runs `contractHull` for the chosen plan, fee 0, at `station.red-meridian.charter-ring` (the voucher is spent). *As built (M8-CAMPAIGN-CH7): `giveHull` at the Charter Ring, price 0, plus the new `spendVoucher` effect, because `contractHull` would also charge the class C bill from the hold* |
| `shares` | Shares | `flag` `capital.shares-bought` at `contact.brrk-shares` | Brrk sells 12 shares at 1,200 Cr (`pay` 14,400). The choice runs `contractHull` for the chosen plan at the Charter Ring, fee 0 (voucher spent). A Klykk joke about who owns which deck. *As built: `pay` 14,400, `giveHull` price 0 and `spendVoucher`, as for sections* |
| `derelict` | Derelict | `acquire` via `recover` count 1; `manufacture` hullClass C via `restore` count 1 | tow one of the four capital wrecks in the Forge Graveyard (one of each hull; tow fee 4,000 Cr, condition 450‰) to the Charter Ring, then restore it at a shipyard. Vess Nine tells which wreck is which |

- **Not both** (masterplan): `contractHull` and `build` spend the voucher. The derelict route leaves it unspent, and it
  stays usable for a later capital build. That is the "equivalent restricted shipyard credit".
- The Ivo and Brrk dialogues open on the chosen hull's node through `entries` keyed on `capital.<hull>` (4 entries).
- **Rewards:** credits 22,000; `giveStorage` `resource.alloy-plates` 40 and `resource.power-core` 6 (the command
  center's materials, "the parts grant"); transmission `dialogue.pip.chapter-seven-two`. Reward text: "22,000 Cr and the
  command center's materials; your capital is yours".
- **Fail-safes:**
  - The derelict route is the cheapest. Sections and parts are always on sale.
  - Choices that put a hull in the hangar require `berth`.
  - If the player sells the capital later, nothing in 7.3 or chapter 8 needs it (the allies provide the strength).

### 2.3 Mission 7.3 The Siege Line (`mission.ch7.siege-line`)

- **Code** 7.3, primary, auto, requires `mission.ch7.shipwrights-promise`. Giver: Zekk-of-Nine. Minutes [45, 75].
- **Start effects:**
  - flag `siege.begun`;
  - vault `vault.red-meridian.line-relay` arm;
  - encounter `encounter.line-relay` (enemy `enemy.red-wake.line-relay`, sector `sector.red-meridian.siege-line`, at the relay, radius 600);
  - transmission `dialogue.zekk.siege-call`.

| Stage | Objectives | Notes |
|---|---|---|
| `muster` "Muster with your side" | `flag` `siege.mustered`, `at` null | one objective, set by the muster choice in whichever pledge contact's dialogue applies (Ivo, Rook, Kade or Sorrel; their `entries` open on the muster node for their own pledge). The same choice runs `wing` join with the pledge's wing (§2.7) |
| `relay` "Disable the line relay" | 3 routes (below) | **clue M7** on completion (RELAY_CLUE); effects: flag `relay.read`, transmission `dialogue.pip.relay-log` (the affinity choice) |
| `civilians` "Get Lantern Row clear" | 2 routes (below) | effects: flag `siege.civilians-safe` |
| `standoff` "End the flagship standoff" | 3 routes (below) | first a transmission `dialogue.war.standoff-brief` arms the right flagship (below) |
| `debrief` "Report to the Charter Ring" | `flag` `siege.debrief` at `contact.zekk-charter` | |

**`relay` routes:**

| Route | Short | Objectives | Combat? |
|---|---|---|---|
| `strike` | Strike | `encounter` `encounter.line-relay` outcome `destroyed` | yes: a static relay construct with Red Wake pickets as phase escorts |
| `sabotage` | Sabotage | `vault` `vault.red-meridian.line-relay` (two junction buoys about 1,500 out from the relay, woken in order, read by scan) | no: pickets patrol; the relay construct does not fire |
| `log` | Log | `salvage` `landmark.siege-line.relay-log` (the relay's log drive, blown loose and drifting near Lantern Row) | no |

- Route effects stop the others:
  - `strike` stops the vault;
  - `sabotage` and `log` stand down `encounter.line-relay` and stop the vault where needed;
  - each sets `siege.relay-by-strike`, `siege.relay-by-sabotage` or `siege.relay-by-log`.
- Every route ends the stage, so M7 is told once on every path.

**`civilians` routes:**

| Route | Short | Objectives | Combat? |
|---|---|---|---|
| `convoy` | Convoy | `convoy` `convoy.red-meridian.lantern-convoy` outcome `arrived`, minSurvivors 2 | defend against ambushes |
| `evacuate` | Evacuate | `rescue` `landmark.lantern-row.pod-a`, `rescue` `landmark.lantern-row.pod-b`, `rescue` `landmark.lantern-row.pod-c` | no: fly each lifepod (`resource.lantern-pod`) to the Charter Ring |

- The `convoy` route effect stops nothing (lifepods stay as optional salvage). The convoy is started by Dory Kask's
  dialogue (`contact.dory-lantern`, choice effect `convoy start`). A lost convoy can be restarted from the same dialogue
  (fail-safe). Dory left Cinder in chapter 2; she lives on Lantern Row now.

**`standoff`:** `dialogue.war.standoff-brief` is a transmission sent by the `civilians` stage's effects. Its `entries`
open on a node per pledge, and the node's single choice "Understood" runs the encounter effect with the **same encounter
id** and a different enemy:

| Pledge | Opposing flagship | Effect |
|---|---|---|
| `pledge.helix`, `pledge.charter` | the Red Wake's **Siege Ark** | `encounter` `encounter.siege-flagship`, enemy `enemy.red-wake.siege-ark` |
| `pledge.union`, `pledge.red-wake` | Helix's **Aegis** | `encounter` `encounter.siege-flagship`, enemy `enemy.helix.aegis` |

Both are placed at the `clearing.siege.standoff` centre, radius 1,400, hullPermille 1000.

| Route | Short | Objectives | Route effects |
|---|---|---|---|
| `fight` | Fight | `encounter` `encounter.siege-flagship` outcome `won` | flag `siege.by-fight`; wing leave |
| `sabotage` | Sabotage | `evade` `run.red-meridian.array-run` outcome `escaped` | standDown `encounter.siege-flagship`; flag `siege.by-sabotage`; wing leave |
| `truce` | Truce | `sell` `resource.power-core` 6 at `station.red-meridian.charter-ring` via any ("secured supplies for Lantern Row"); `flag` `siege.evidence-filed` at `contact.varga-truce` | standDown `encounter.siege-flagship`; evasion stop; flag `siege.by-truce`; wing leave |

- Varga's evidence choice requires flag `relay.read`. Every save has it by then, because the log is read in every
  `relay` route. The text varies by `siege.relay-by-*` (entries): the drive, the buoys' copy, or the wreckage.
- The array run has `requires` flag `relay.read` (label "the relay's log").
- **Rewards:** credits 30,000; flags `unlock.terminus` and `unlock.late-manufacturers`; transmission
  `dialogue.pip.chapter-seven`. Reward text: "30,000 Cr, the final gate's coordinates (Terminus) and the late shipyards'
  capitals at the Charter Ring".
- **Fail-safes:**
  - Every encounter keeps its phase checkpoint, and a defeat tows the ship home with the encounter waiting.
  - Runs keep their waypoints, the convoy restarts from Dory, and a lost wing rejoins from the pledge contact.
  - No route needs a capital: the wing supplies the strength on the fight route (§2.7).

### 2.4 Mission 8.1 The Broken Gate (`mission.ch8.broken-gate`)

- **Code** 8.1, chapter 8, primary, auto, requires `mission.ch7.siege-line`. Giver: Auntie Ool. Minutes [35, 55].
- **Start effects:**
  - blueprint `plan.building.gate-relay`;
  - blueprint `plan.recipe.phase-matrix`;
  - transmission `dialogue.auntie-ool.gatewatch-call`.

| Stage | Objectives | Notes |
|---|---|---|
| `arrive` "Reach Gatewatch" | `dock` `station.terminus.gatewatch` | from the Siege Line (`gate.siege.terminus-lane`) or the Silent Vault (`gate.vault.terminus-lane`) |
| `survey` "Survey the dead ring" (the three short objectives) | `flag` `scanned.landmark.broken-gate.mast-north`; `flag` `scanned.landmark.broken-gate.mast-east`; `flag` `scanned.landmark.broken-gate.mast-south`; `flag` `gate.beacons-lit` at `contact.rill-gate` | deep scans of three masts. Rill's choice requires cargo `resource.circuit` 6 and relights the beacon chain |
| `archive` "Ask the Archive" | `flag` `archive.authenticated` at `contact.archivist-7` | Archivist-7 authenticates the settlement register (MH-01). **ARCHIVE_CLUE** (PIP, voiced) on completion. Text only says "settlement programme" and "established worlds"; no ancestry words |
| `supplies` "Gather the ring's power" | `carry` `resource.relic-core` 3; `carry` `resource.phase-matrix` 2; `salvage` `landmark.archive.cache-east` *(optional)*; `salvage` `landmark.archive.cache-west` *(optional)* | caches hold 2 relic cores and 1 phase matrix each; Gatewatch sells both at a premium; the advanced lab makes both |
| `relay` "Power the ring" | 2 routes (below) | |
| `gate` "Open the Broken Gate" | `reach` `sector.terminus.broken-gate` at the ring centre, radius 300 | effects: flag `unlock.heart-chamber`, transmission `dialogue.pip.ring-alive` |

**`relay` routes:**
- `build` (Build): `build` `building.industry.gate-relay` count 1 (on any owned claim; costs 3 relic cores and 2 phase
  matrices from that colony's storage).
- `rent` (Rent): `flag` `relay.rented` at `contact.auntie-ool-gate`. The choice requires cargo 3 relic cores and 2 phase
  matrices and credits 12,000, takes them, and pays. "The Choir has a relay. The Choir also has opinions about it."

- **Rewards:** credits 25,000; `giveModule` `module.mining.exotic-cutter`; transmission `dialogue.pip.chapter-eight-one`.
  Reward text: "25,000 Cr and an exotic cutter, made for the Heart's rock".
- **Fail-safes:** supplies are on sale and craftable. The caches are optional. Masts can be re-scanned. Rill's circuits
  are on sale at Gatewatch.

### 2.5 Mission 8.2 The Heart Chamber (`mission.ch8.heart-chamber`)

- **Code** 8.2, primary, auto, requires `mission.ch8.broken-gate`. Giver: Prism-Under-Rain. Minutes [30, 50].
- **Start effects:**
  - vault `vault.terminus.heart` arm;
  - encounter `encounter.heart-guardian` (enemy `enemy.meridian.guardian`, sector `sector.terminus.heart-chamber`, x 0, y 0, radius 1,400);
  - flag `terminus.prism` (Prism appears);
  - transmission `dialogue.prism-under-rain.heart-call`.
- The arc band `band.terminus.heart-arcs` runs in the chamber from the start, through the existing band system.

| Stage | Objectives | Notes |
|---|---|---|
| `power` "Restore power to the Heart" (phase 1) | `vault` `vault.terminus.heart` | three stabiliser consoles round the chamber, woken in the glyph order (scan reads them), while arcs sweep; the Guardian sleeps until the third console. Effects: flag `heart.powered` |
| `guardian` "Meet the Guardian" (phase 2) | 2 routes (below) | effects: flag `guardian.over`; the same words from PIP on both routes ("it stopped when we came in") |
| `stabilize` "Stabilise the Heart" (phase 3) | `carry` `resource.phase-matrix` 2; `reach` the Heart core (0, 0), radius 160 | effects: flag `heart.provenance`; takeCargo phase matrix 2; transmission `dialogue.archivist.heart-record` (**M8**, four sources); **HEART_CLUE** news line (PIP, MH-02) |

**`guardian` routes** (one arena, different subsystem priorities; the Glassmother pattern):

| Route | Short | Objectives | Route effects |
|---|---|---|---|
| `hunt` | Hunt | `limbs` `encounter.heart-guardian` count 4; `encounter` `encounter.heart-guardian` outcome `won` | flag `guardian.hunted` |
| `calm` | Calm | `beacons` `encounter.heart-guardian` count 3; `nodules` `encounter.heart-guardian` count 4; `encounter` `encounter.heart-guardian` outcome `pacified` | flag `guardian.calmed` |

- **Rewards:** credits 35,000; flag `heart.recovery-plan`; transmission `dialogue.pip.chapter-eight-two`. Reward text:
  "35,000 Cr and the Heart's recovery plan: what happens to it is yours to decide".
- **Fail-safes:**
  - Each stage is a checkpoint, and the Guardian's phases are checkpoints.
  - A defeat tows the ship to Gatewatch with consoles, vanes and emitters as they were.
  - Phase matrices are on sale. The arcs warn (`warnSeconds`) and lanes are wide enough for capitals (the loader checks).

### 2.6 Mission 8.3 The Future of the Reach (`mission.ch8.future-of-the-reach`)

- **Code** 8.3, primary, auto, requires `mission.ch8.heart-chamber`. Giver: Zekk-of-Nine. Minutes [10, 20].

| Stage | Objectives | Notes |
|---|---|---|
| `council` "Hear the council" | `flag` `reach.council-heard` at `contact.zekk-charter` | Ivo (open), Rook (license), Quill (seal) say their piece in one dialogue; WC-04 (Ivo) fits here |
| `decide` "Decide at the Heart" | 3 routes, each one `flag` objective set by `dialogue.pip.heart-decision` at `contact.archivist-7-heart` | the decision dialogue at the Heart: PIP (MH-03), three choices; each sets `ending.<x>` and `reach.decided` |
| `return` "Go home" | `dock` `station.anchor.dock-nine` | the final scene plays on completion (§4.3) |

- **`decide` routes:** `open` (flag `ending.open`), `license` (flag `ending.license`), `seal` (flag `ending.seal`). Route
  effects send that ending's transmission: `dialogue.pip.ending-open`, `dialogue.pip.ending-license` or
  `dialogue.pip.ending-seal`. On `license` the effects also add reputation +10 with the pledged side, through the
  pledge's entry node in the decision dialogue.
- **Rewards:**
  - credits 20,000;
  - blueprint `plan.hull.union.worldbreaker` (idempotent if it was the 7.2 choice);
  - blueprint `plan.hull.meridian.meridian-one`;
  - flag `charter.endgame`;
  - `claimSlots` 3.
  
  Reward text: "20,000 Cr, the Worldbreaker and Meridian One plans and the endgame charter".
- The choice cannot be undone (the decision dialogue opens on a "decided" node). Nothing it gates is lost (§4.2).

### 2.7 The allied wing

Masterplan 7.3: "Allies provide the minimum required strength; owning a dreadnought is not mandatory."

- The pledge contact's muster choice runs a new effect, `wing`: action `join`, wing id per pledge.
- The wing flies with the player like a hired escort: formation, cover share and losses. It reuses the expedition
  escort's ship model (`EscortShipState`) but with no escrow.
- It leaves on `wing` action `leave` (the standoff routes' effects), on completing 7.3, or when the player leaves Red
  Meridian. A lost wing rejoins from the same contact (the choice reappears while `siege.begun` is set and no wing flies).
- The wings, in `content/expeditions.json`'s escort format, under a new `wings` list owned by T2:

| Wing id | Pledge | Ships | Sprite | Faction |
|---|---|---|---|---|
| `wing.union.claim-guard` | union | 4 | `hull.union.hammerhead` | `faction.belt-union` |
| `wing.helix.lance` | helix | 3 | `hull.helix.bastion` | `faction.helix-consortium` |
| `wing.red-wake.prize-crews` | red-wake | 4 | `hull.ragline.chimera` | `faction.red-wake` |
| `wing.charter.free-captains` | charter | 4 | `hull.vela.nomad` | `faction.freeport-compact` |

- Strength: each wing's damage per second and cover share are tuned so that a chapter 7 medium-hull player with the wing
  wins the flagship fight in 5–8 minutes (T6 runs a scripted fight test).
- State: `GameState.alliedWing: AlliedWingState | null` (save schema 38, §5.4).

### 2.8 Bosses and set pieces

**Siege Ark** (`enemy.red-wake.siege-ark`): a stolen Union Forge Ark refitted as a siege platform.
- Faction `faction.red-wake`, sprite `hull.union.forge-ark`. Hull about 1.4× the Crownbreaker's, 3 phases. Target 5–8
  minutes with the wing.

| Phase id | Name | Below ‰ | Mechanic | Telegraph (≤70) |
|---|---|---|---|---|
| `ram-line` | Ram line | 1000 | `ram` charges down the clearing | "ENGINES FLARE: it rams next; side-step\|RAM · SIDE-STEP" |
| `forge-broadside` | Forge broadside | 650 | plates feed on bands; broadside volleys | "FORGE GLOW: broadside next; get behind it\|BROADSIDE · GET BEHIND" |
| `scuttle-crews` | Scuttle crews | 300 | escorts 3 × `enemy.red-wake.breaker`, then 2 × `enemy.red-wake.missile-raider`; regroup 4 s | "HATCHES OPEN: boarding crews next; break the escorts\|CREWS · BREAK ESCORTS" |

**Aegis** (`enemy.helix.aegis`): a Helix dreadnought.
- Faction `faction.helix-consortium`, sprite `hull.helix.dominion`. 3 phases, same encounter system.

| Phase id | Name | Below ‰ | Mechanic | Telegraph |
|---|---|---|---|---|
| `shield-wall` | Shield wall | 1000 | `shieldWall` (generator meter; knock it out to open the hull) | "WALL CHARGING: hit the generator\|WALL · HIT GENERATOR" |
| `battle-hulls` | Battle hulls out | 650 | escorts 2 × `enemy.helix.shield-frigate` and 2 × `enemy.helix.patrol-corvette` | "HULLS UNDOCK: escorts next; split them\|ESCORTS · SPLIT THEM" |
| `citadel-lance` | Citadel lance | 300 | long charge then a heavy shot down one line | "CITADEL LOCKS: lance next; leave its line\|LANCE · LEAVE LINE" |

**Line relay** (`enemy.red-wake.line-relay`): a construct.
- Faction `faction.red-wake`, sprite `station.siege-relay`. Static, no gun. 2 phases, with escorts 2 ×
  `enemy.red-wake.skirmisher` per phase. Telegraph "RELAY PULSES: pickets launch\|PICKETS · CLEAR THEM".

**The Heart Guardian** (`enemy.meridian.guardian`): masterplan "final three-phase encounter, nonlethal resolution supported".
- Faction `faction.meridian-legacy`, creature-style. Art (recipe-built, §3.4): `creature.heart-guardian` plus
  `.damaged`, `.telegraph` and `.pacified`. Target 6–8 minutes.
- **parts:** 4 limbs `enemy.meridian.guardian-vane`; `corePassPermille` 400 (the hunt).
- **pacify:** 4 nodules; beacon enemy `enemy.meridian.emitter`; 3 beacons within ±1,500; agitationPermille 600;
  resonanceSeconds 4. Text (≤140): "It goes still at your pitch. Then one note back, and the chamber is quiet."

| Phase id | Name | Below ‰ | Mechanic | Telegraph |
|---|---|---|---|---|
| `warden` | Warden | 1000 | arc lance from the vanes | "RING RISING: arc lance next; break its line\|LANCE · BREAK LINE" |
| `ward` | Ward | 650 | `shieldWall` round the core; escorts 2 × `enemy.meridian.sentry` | "THREE TONES: ward pulse next; leave the ring\|PULSE · LEAVE RING" |
| `unbound` | Unbound | 300 | faster, `ram` | "LIGHT DROPS: it charges next; side-step\|CHARGE · SIDE-STEP" |

- The calm route's emitters are machines (shooting them is not lethal to a creature), as the Glassmother's beacons were.
  An ion EMP keeps one dark, as with the vault's sentries.
- **As tuned (M8-POLISH-01, 2026-12-24; DECISIONS):** the owner's goal replaced "6–8 minutes": a reasonably fitted medium
  hull hunts and calms it in roughly 5–9 minutes, a heavy or capital faster, a small ship not at all. Hull 10,000 (was
  18,000), shield 800, arc lance 2/3/5 dps by phase, agitation 300 per emitter, the ward's wall 250 (down 20 s, 30%
  through) and **one** sentry escort (the table's two re-launched on every return and drove a medium off for good); vanes
  1,000, emitters 3,600. Measured in the real chamber by `tests/integration/guardian-balance.test.ts`.

**Scenarios** (existing formats):

| Id | File | Where | What |
|---|---|---|---|
| `convoy.red-meridian.lantern-convoy` | `content/scenarios.json` convoys | Siege Line, Lantern Row → Charter Ring | 3 ships (`hull.union.mule` ×2, `hull.glubbi.hearth`), 2 ambushes (Red Wake skirmishers, runner) |
| `run.red-meridian.array-run` | scenarios runs | Siege Line, flank of the standoff clearing | 4 waypoints to the command array; requires flag `relay.read`; interceptors are the flagship's pickets |
| `vault.red-meridian.line-relay` | `content/vaults.json` | Siege Line relay | 2 consoles (the junction buoys), a sequence of 2, `sentries: []` (vault sentries are Meridian machines; the Red Wake pickets come from the sector threat) |
| `vault.terminus.heart` | vaults | Heart Chamber | 3 stabiliser consoles, sequence of 3, 2 sentries `enemy.meridian.sentry`, surgeDamage 50 |
| `band.terminus.heart-arcs` | `content/expeditions.json` bands, kind `arc` (new, T1) | Heart Chamber | heading rotates; warnSeconds 3; lanes wide enough for the largest hull (the loader checks) |

---

## 3. The world: Red Meridian and Terminus

Sector ids follow the built systems' pattern (`sector.<system without "system.">.<name>`). The loader accepts both the
long and the short form; the long form matches every other system (decision D1). All six sectors are doubled-scale
(M6-WORLD-SCALE), mining range 70, an `edge` band of depth 400, `opensWith: null`.

### 3.1 Systems and lanes

`content/systems.json` (T2 for Red Meridian, T3 for Terminus): fill `sectors` and add a sealed `core`:

| System | Sectors (orbit, angle) | Core |
|---|---|---|
| `system.red-meridian` | `sector.red-meridian.siege-line` (0.44, 2.6), `sector.red-meridian.red-wake-den` (0.66, -2.2), `sector.red-meridian.forge-graveyard` (0.86, 0.4) | `resource.tungsten-ore` 4–8 |
| `system.terminus` | `sector.terminus.broken-gate` (0.42, 3.0), `sector.terminus.archive` (0.64, -1.9), `sector.terminus.heart-chamber` (0.84, 0.2) | `resource.exotic-matter` 2–4 |

**Gates** (lanes cost 1 fuel cell; local gates 0; the loader checks fuel against system):

| Gate id | In sector | x, y | To (sector, gate) | Requires flag | Locked text (≤160) |
|---|---|---|---|---|---|
| `gate.crown.meridian-lane` | `sector.kepler.ore-crown` | 5300, -1500 | siege-line, `gate.siege.kepler-lane` | `unlock.red-meridian` | "Red Meridian's lane is sealed by Union and Helix order. The Silent Vault's findings open it (chapter 6)." |
| `gate.siege.kepler-lane` | siege-line | -6000, 600 | ore-crown, `gate.crown.meridian-lane` | none | |
| `gate.siege.den` | siege-line | 3000, -3600 | red-wake-den, `gate.den.siege` | none | |
| `gate.siege.graveyard` | siege-line | 3400, 3500 | forge-graveyard, `gate.graveyard.siege` | none | |
| `gate.siege.terminus-lane` | siege-line | 6000, -400 (as built at the T2 and T3 merge: 6000, -300, clear of a rock) | broken-gate, `gate.broken.meridian-lane` | `unlock.terminus` | "The last lane. Its coordinates are behind the Siege Line (chapter 7)." |
| `gate.den.siege` | red-wake-den | -5000, 2800 | siege-line, `gate.siege.den` | none | |
| `gate.graveyard.siege` | forge-graveyard | -6400, -3000 | siege-line, `gate.siege.graveyard` | none | |
| `gate.vault.terminus-lane` | `sector.nacre.silent-vault` | 5600, 600 | broken-gate, `gate.broken.nacre-lane` | `unlock.terminus` | "A lane the vault's chart names but no one has flown. Its coordinates are behind the Siege Line (chapter 7)." |
| `gate.broken.meridian-lane` | broken-gate | -5600, -1200 | siege-line, `gate.siege.terminus-lane` | none | |
| `gate.broken.nacre-lane` | broken-gate | -5600, 1800 | silent-vault, `gate.vault.terminus-lane` | none | |
| `gate.broken.archive` | broken-gate | 2400, -3600 | archive, `gate.archive.broken` | none | |
| `gate.broken.heart` | broken-gate | 5200, 0 (the ring) | heart-chamber, `gate.heart.broken` | `unlock.heart-chamber` | "The ring is dark. Power it with a gate relay (chapter 8.1)." |
| `gate.archive.broken` | archive | -4800, 2000 | broken-gate, `gate.broken.archive` | none | |
| `gate.heart.broken` | heart-chamber | -4400, 0 | broken-gate, `gate.broken.heart` | none | |

Endings never close a gate: no gate's `requires` names an `ending.*` flag (a test in T6).

### 3.2 Red Meridian (chapter 7; T2)

Red sun (`hazard-red` star), tungsten and weapons salvage, heavy fleets, piracy. The music `music.red-meridian` is a
sequencer theme in `content/audio.json` (no samples: the sequencer plays it). Tempo 92, a minor pentatonic, war drums
paced like a muster.

**`sector.red-meridian.siege-line`: The Siege Line** (6400 × 4000; background `background.red-meridian.siege-line`)
- **Layout:**
  - the Charter Ring at the centre-west (-1800, 400);
  - the line relay "Line Relay Ninety" at the centre (1400, -300), with its two junction buoys 1,500 out;
  - Lantern Row habitat at (-600, 2600), with three lifepods scattered south;
  - the standoff clearing `clearing.siege.standoff` (3800, 800, radius 1,600);
  - the command array flank (5000, 2400);
  - a flare shoal hazard `hazard.siege.flare-shoal` (heat, radius 900, 6 dps) at (-4000, -2600).
- **Station:** `station.red-meridian.charter-ring`, a Klykk Mutual hall ring, `faction.klykk-mutual`.
  - Market: tungsten, armour tiles, shield coils, power cores, fuel cells (capital sections are sold at Helix Gate only).
  - Module shop and contracts.
  - Hangar: `hull.union.titan`, `hull.klykk.atlas`, `hull.helix.bastion`, `hull.union.forge-ark`, `hull.tessel.mothership`, `hull.helix.leviathan`, `hull.helix.dominion`.
  - Restricted: permit `unlock.late-manufacturers`, hulls Leviathan, Forge Ark, Mothership, Dominion.
  - Berths cover S/M/H/C.
  - A port (§3.4).
- **Landmarks:**
  - `landmark.siege-line.relay-log` (wreck, sprite `station.siege-relay-drive`, salvage 0 Cr, no cargo; the 7.3 log route);
  - `landmark.lantern-row.pod-a`, `-pod-b`, `-pod-c` (wreck, sprite `station.lantern-pod`, rescue item `resource.lantern-pod`, station Charter Ring);
  - `landmark.siege-line.picket-wreck` (wreck, `hull.helix.wasp`, salvage armour tiles 4);
  - `landmark.siege-line.old-claim-post` (ruin, a Union claim post from the first rush).
- **Threat:** `enemy.red-wake.skirmisher`, `enemy.red-wake.missile-raider`, `enemy.helix.patrol-corvette` (patrol: hails, warns, engages only at low standing). First 300 s, interval 420 s.
- **Contacts** (all existing portraits):
  - `contact.zekk-charter`;
  - `contact.ivo-slip`;
  - `contact.rook-war-table`;
  - `contact.sorrel-charter`;
  - `contact.brrk-shares` (appears with `capital.offered`);
  - `contact.varga-truce` (appears with `siege.begun`);
  - `contact.dory-lantern` (appears with `siege.begun`, leaves with `siege.civilians-safe`);
  - `contact.mara-meridian` (appears with `capital.chosen`, leaves with `unlock.terminus`).
- **Field:** ferrite, nickel, tungsten (clusters `cluster.siege.slag-ring` at the line, `cluster.siege.lantern-ice` near the habitat).

**`sector.red-meridian.red-wake-den`: The Den** (5600 × 3800; `background.red-meridian.red-wake-den`)
- **Layout:**
  - the Den station in a hollowed rock at (1200, -400);
  - the "prize row" of captured hulls along the north;
  - the Hammer scree field `cluster.den.hammer-scree` (tungsten-rich);
  - a scrap-burn hazard `hazard.den.scrap-burn` (heat, radius 700, 5 dps) at (3400, 2200).
- **Station:** `station.red-meridian.den`, `faction.red-wake`.
  - Market: buys weapons salvage at a premium and sells boarding charges; tungsten.
  - Module shop (guns); hangar `hull.ragline.chimera`, `hull.ragline.shade`, `hull.ragline.jackal`.
  - Berths S/M/H/C (one clamp C). A port.
- **Landmarks:**
  - `landmark.den.prize-row` (wreck, `hull.helix.tern`, salvage);
  - `landmark.den.crownbreaker-plate` (ruin: a plate from Kade's lost Leviathan, a chapter 4 callback, text only).
- **Threat:** scavenger gnats only, inside the Den's peace (Kade's rule: "no shooting in the house").
- **Contacts:** `contact.kade-den` (appears with `meridian.charter`).
- **Field:** tungsten, ferrite, carbon.

**`sector.red-meridian.forge-graveyard`: The Forge Graveyard** (7200 × 4400; `background.red-meridian.forge-graveyard`)
- **Layout:** four derelict capitals spread across the sector, an old Union range with target hulks, the tungsten shelf
  claim site, and a reactor bloom hazard `hazard.graveyard.reactor-bloom` (heat, radius 1,100, 8 dps) at (2600, -2200).
- **Landmarks** (the 7.2 derelict route; each `recover` to `station.red-meridian.charter-ring`, conditionPermille 450,
  credits 4,000; names from the paused WIP):
  - `landmark.graveyard.unfinished-promise` (`hull.union.forge-ark`);
  - `landmark.graveyard.final-word` (`hull.helix.leviathan`);
  - `landmark.graveyard.long-memory` (`hull.tessel.mothership`);
  - `landmark.graveyard.open-hand` (`hull.union.worldbreaker`).
  
  Plus `landmark.graveyard.range-hulk` (wreck, `hull.union.titan`, salvage armour tiles and tungsten).
- **Claim site:** `site.red-meridian.forge-shelf` "Tungsten shelf", 8 sockets, requires `deed.forge-shelf`, locked text
  "The Charter Ring holds this shelf for a pledged captain (chapter 7.1)".
- **Threat:** `enemy.scavenger.gnat`, `enemy.red-wake.breaker`, `enemy.red-wake.runner`. First 240 s, interval 420 s.
- **Contacts:** `contact.vess-graveyard` (appears with `capital.offered`).
- **Field:** tungsten (heavy), ferrite, copper; `cluster.graveyard.tungsten-shelf` round the claim site.

### 3.3 Terminus (chapter 8; T3)

The seam star (`meridian-seam`), exotic matter, ancient machinery. The music `music.terminus` is a sequencer theme:
tempo 66, sparse, a held drone with a struck tone on the bar. Terminus is quiet on the radio, like the Silent Vault.

**`sector.terminus.broken-gate`: The Broken Gate** (6000 × 4000; `background.terminus.broken-gate`)
- **Layout:**
  - the dead ring at the east (5200, 0), its three masts at north (4200, -2200), east (5800, 1000) and south (3800, 2400);
  - the Choir's camp Gatewatch at (-1600, -600);
  - Rill's beacon chain of buoys along the lane;
  - an arc-scorched debris field.
- **Station:** `station.terminus.gatewatch`, a Choir of Routes camp, `faction.choir-of-routes`.
  - Market: relic cores and phase matrices at a premium, circuits, fuel cells, coolant, exotic matter (buys).
  - Repair; contracts; no hangar. Berths S/M/H/C. A port (§3.4).
- **Landmarks:**
  - `landmark.broken-gate.mast-north`, `-mast-east`, `-mast-south` (ruins, sprite `station.meridian.vault-pylon`, the existing pylon's id; deep-scan targets);
  - `landmark.broken-gate.ring` (ruin, sprite `station.jump-gate-broken`, the ring itself);
  - `landmark.broken-gate.first-camp` (wreck, `hull.vela.lantern`: an earlier expedition's camp, abandoned in order).
- **Threat:** `enemy.meridian.sentry` only, rare (first 420 s, interval 600 s).
- **Contacts:**
  - `contact.auntie-ool-gate` and `contact.rill-gate` (appear with `unlock.terminus`);
  - `contact.quill-gate` (appears with `archive.authenticated`; Quill's field desk for 8.2's comparison and the council).
- **Field:** silicate, quartz, relic fragments, a little exotic matter.

**`sector.terminus.archive`: The Archive** (5200 × 3600; `background.terminus.archive`)
- **Layout:** a long Meridian stack, a ruin of shelved vaults, round a lit lens where Archivist-7 answers. Two caches at
  east and west. No station.
- **Landmarks:**
  - `landmark.archive.stacks` (ruin, sprite `station.archive-stacks`, the stack itself);
  - `landmark.archive.cache-east` and `landmark.archive.cache-west` (ruins, salvage: 2 relic cores and 1 phase matrix each);
  - `landmark.archive.reading-room` (ruin; inspectable history: index plates with numbers and no words).
- **Threat:** none (the Archive is quiet; its machines are its sentries and they sleep).
- **Contacts:** `contact.archivist-7` (sprite `station.meridian-archivist`, species `species.ship-ai`, appears with
  `unlock.terminus`).
- **Field:** sparse relic rock, quartz.

**`sector.terminus.heart-chamber`: The Heart Chamber** (4800 × 4800; `background.terminus.heart-chamber`)
- **Layout:**
  - a round arena; the Heart core at the centre (0, 0);
  - three stabiliser consoles at radius 1,200 (vault `vault.terminus.heart`);
  - the arcs crossing it (band `band.terminus.heart-arcs`, kind `arc`);
  - a heat hazard `hazard.heart.core-heat` at the core (radius 260, 4 dps).
  
  The Guardian rests at the core until phase 2.
- **Landmarks:**
  - `landmark.heart.core` (ruin, sprite `station.heart-core`);
  - `landmark.heart.first-console` (ruin: an older console beside the new, "kept beside", a quiet echo of Quill's struck-through line).
- **Threat:** none outside the set piece.
- **Contacts:**
  - `contact.prism-heart` (appears with `terminus.prism`);
  - `contact.archivist-7-heart` (the Archivist's voice in the Heart, sprite `station.meridian-archivist`, appears with
    `heart.provenance`; the 8.3 decision dialogue is here).
- **Field:** exotic matter (heavy, hardness 300 permille: slow without the exotic cutter), quartz.

### 3.4 Art: what each place needs and how it is made without PixelLab

Every item is code- or recipe-built through `npm run art:compile`, with a provenance record, candidate until the owner
approves it.

| Asset | Id | How | Ticket |
|---|---|---|---|
| 6 backgrounds | `background.red-meridian.{siege-line,red-wake-den,forge-graveyard}`, `background.terminus.{broken-gate,archive,heart-chamber}` | recipes in `art/recipes/backgrounds/` with existing generators: `sun` + `derelicts` + `dust` (Red Meridian), `stars` + `monoliths` + `static` / `sanctum` (Terminus) | T2 / T3 |
| Charter Ring port | `station.red-meridian.charter-ring` sprite | port generator `tools/art/charter-ring-port.ts` on the shared painter `tools/art/lib/port-paint.ts`; kit `src/render/ports/charter-ring.ts` (stations README §7) | T2 |
| The Den port | `station.red-meridian.den` | port generator `tools/art/den-port.ts` (a hollowed rock with a clamp mouth); kit `src/render/ports/den.ts` | T2 |
| Gatewatch port | `station.terminus.gatewatch` | port generator `tools/art/gatewatch-port.ts` (tents of plate on a truss, Choir lanterns); kit `src/render/ports/gatewatch.ts` | T3 |
| Line relay, its drive, lifepod | `station.siege-relay`, `station.siege-relay-drive`, `station.lantern-pod` | station recipes (`art/recipes/stations/*.json`) | T2 |
| Broken ring, archive stack, archivist lens, heart core | `station.jump-gate-broken`, `station.archive-stacks`, `station.meridian-archivist`, `station.heart-core` | recipes; the ring derived from `jump-gate.json`, the core from `vault-heart.json` | T3 |
| Emitter | `station.meridian-emitter` | recipe derived from `meridian-beacon.json` (a new shape, not a recolour only) | T3 |
| Guardian and vane | `creature.heart-guardian` (+ `.damaged`, `.telegraph`, `.pacified`), `creature.heart-guardian-vane` | recipes in `art/recipes/creatures/` with a generator `tools/art/creature-guardian.ts` on the Glassmother's method | T3 |
| Asteroids | `asteroid.tungsten`, `asteroid.exotic` | entries in `art/recipes/asteroids.json` through the rock sheet | T2 / T3 |
| Buildings | `building.union.command-center`, `building.union.gate-relay` | recipes in `art/recipes/buildings/` | T2 / T3 |
| Archivist-7 portrait | `portrait.ship-ai.archivist-7.*` (neutral and answering) and talk frames | a deterministic code drawing (a machine panel with a lit lens; 96×112, ≤32 colours) by `tools/art/lib/machine-portrait.ts`, which the art build runs itself (`SCRIPT_PORTRAITS` in `tools/art/lib/build.ts`; `tools/art/machine-portrait.ts` writes the review sheet), on the talk-frame precedent ("no generator, no PixelLab quota"), provenance records | T3 |
| Bosses | Siege Ark, Aegis | reuse `hull.union.forge-ark` and `hull.helix.dominion` sprites | none |
| Wing ships, contacts | existing hull sprites | reuse | none |
| Finale card | the first asteroid | drawn at run time from the claim's own rock and building sprites (§4.3) | T5 |

**Optional owner-budget items** (none is needed; each has a working fallback):

| Item | Count | Fallback |
|---|---|---|
| Archivist-7 painted portrait (PixelLab) | 3 images | the code-drawn machine face |
| Dock backdrops for the Charter Ring, the Den, Gatewatch | 3 scenes | no backdrop, as at stations without one today |
| Item art for tungsten, armour tile, exotic matter, phase matrix, capital section | 5 images | the item list's plain icon |
| Region music for Red Meridian and Terminus (calm, tension, combat) | 6 tracks | the sequencer themes |
| A painted finale still of the first asteroid | 1 image | the run-time card |

That makes 18 generations at most, and only if the owner sets a budget.

### 3.5 New resources, recipes, buildings, module

| Id | Kind | Numbers (drafts) | Ticket |
|---|---|---|---|
| `resource.tungsten-ore` | raw | ref 70, hardness 550, `asteroid.tungsten` | T2 |
| `resource.armour-tile` | processed | ref 145 | T2 |
| `resource.capital-section` | processed | ref 1,100, sold at Helix Gate only | T2 |
| `resource.lantern-pod` | processed, protected | ref 1 (a lifepod; rescue item) | T2 |
| `resource.exotic-matter` | raw | ref 180, hardness 300, `asteroid.exotic` | T3 |
| `resource.phase-matrix` | processed | ref 1,700 | T3 |
| `recipe.armour-tile` | smelter | 2 tungsten + 2 alloy plates → 2 armour tiles, 35 s | T2 |
| `recipe.phase-matrix` | lab | 2 exotic matter + 1 relic core + 1 shield coil → 1, 75 s; requires `blueprint.plan.recipe.phase-matrix` | T3 |
| `building.industry.command-center` | building | 15,000 Cr, 40 alloy plates + 6 power cores, power -15; requires `blueprint.plan.building.command-center`; `commandPoints` +6 (new field, T1) | T2 |
| `building.industry.gate-relay` | building | relic core 3 + phase matrix 2, power -20; requires `blueprint.plan.building.gate-relay`; `travelPerk` (new field, T1): lane jumps cost no fuel cell while one stands | T3 |
| `module.mining.exotic-cutter` | mining module | rate 4000 milli, heat 9/s, power 24, price 6,000 (sold at Gatewatch after 8.1) | T3 |
| shipyard class `C` bill | `content/shipyard.json` | 220 alloy plates, 70 carbon composite, 50 circuits, 20 power cores, 16 shield coils, 40 armour tiles; 35,000 Cr; 360 s | T2 |
| capital plans | shipyard plans | `plan.hull.union.forge-ark`, `plan.hull.helix.leviathan`, `plan.hull.tessel.mothership`, `plan.hull.union.worldbreaker`, `plan.hull.meridian.meridian-one` (extra: exotic matter 40, phase matrix 6, relic core 10); each requires `blueprint.<plan id>` | T2 |

The hull text for the Worldbreaker and Meridian One changes from "(not in this build)" to how they are obtained (T6).

### 3.6 Ambience in the living-world format

One worksheet per place (Living World Template §5), written in `docs/design/living-world/places/<place>.md` by T4. The
lines go in `narrative/passes/2026-12-xx-campaign-ch7-8-words.md`, and are appended as one block per system to
`content/ambience.json` by T6. The ids are `ambience.<place>.<name>`. Every line is text only (CANON_LEDGER C8).

| Place | Identity in one sentence | Operators / visitors | Radio pace | Lines (notice / overheard / radio) | Gates | Sound (synthesized) |
|---|---|---|---|---|---|---|
| Charter Ring | a hall where four fleets agree only on who counts the votes | Klykk Mutual; captains of every side | busy, quietShare 1 | 6 / 10 / 5 | `minChapter` 7; variants on `pledge.*`, `siege.begun`, `relay.read` (WC-01, WC-02), `ending.*` | hall murmur, a gavel tap, berth bells |
| Siege Line | two fleets an arm's length apart, both waiting for the other to blink | Union, Helix, Red Wake pickets | tense, quietShare 2 | 0 / 0 / 6 | variants on `siege.civilians-safe`, `siege.by-*` | far guns, a relay pulse |
| The Den | a pirate hall with house rules and a guest book | Red Wake crews | rowdy, quietShare 1 | 4 / 8 / 4 | `minChapter` 7; `pledge.red-wake` variant | dice, a clamp groan |
| Forge Graveyard | where capitals go when their makers stop paying | salvors, scavengers | quiet, quietShare 3 | 0 / 0 / 3 | none | hull creak, a range target's ping |
| Gatewatch | a camp of route-readers singing at a ring that does not answer | Choir of Routes | sparse, quietShare 3 | 4 / 6 / 3 | `minChapter` 8; `ending.*` variants (survey crews on open, checkpoint forms on license, research rotas on seal) | a held tone, a lantern tick |
| Broken Gate | a dead ring with its lights still pointing home | none | silent, quietShare 4 | 0 / 0 / 2 | `unlock.heart-chamber` variant: the ring lit | wind-like static |
| Archive | shelves without words, and a lens that answers | Archivist-7 | silent, quietShare 4 | 0 / 0 / 1 | none | a page-turn tick |
| Heart Chamber | the room that tried to hold everything still | none | silent | 0 / 0 / 0 | none | the drone of the core, the arcs' crackle |
| Epilogue (Reach-wide) | everyday life after the record is public | everyone | as each place | EP-01..04 and 3 per ending | **`heart.provenance`** and `ending.*` (never `minChapter` 8 alone) | none |

---

## 4. Endings and finale

### 4.1 The decision

8.3's `decide` stage. `dialogue.pip.heart-decision` at `contact.archivist-7-heart`: Archivist-7 lays out what each
choice does in plain words (the table in §1.4). PIP gives MH-03, and then three choices:
- "Open it. Everyone reads it." (`ending.open`)
- "Give it to the coalition, under charter." (`ending.license`)
- "Shut the control layer. Keep the gates." (`ending.seal`)

Each choice sets its flag and `reach.decided`. The dialogue's `entries` open on "decided" ever after.

### 4.2 What each choice changes mechanically

All of it lives in one pure module, `src/domain/endings.ts` (T1). It reads only flags, and is called where the rule
already lives. Nothing is stored except the flag.

| Rule | Open | License | Seal | Where it applies |
|---|---|---|---|---|
| Buy markup (station sells to you) | 1,080 instead of 1,120 (about 3.6% cheaper) | 1,120 | 1,120 | `unitBuyPrice` takes a markup; `quoteBuy` callers pass `buyMarkupPermille(state)` (selectors and commands share it) |
| Contract pay | ×1,000 | ×1,150 | ×1,000 | `makeTerms` in `src/domain/contracts.ts` multiplies a new offer's reward by `contractPayPermille(state)` (old offers keep their terms) |
| Random encounter weights | distress ×2, salvage ×1.5 | adds `encounter.random.coalition-checkpoint` (kind `checkpoint`, requires `ending.license`) | creature and machine ×0.5 | `entryFor` in `src/domain/random-encounters.ts` uses `encounterWeightPermille(state, entry)` |
| Sector raids in Nacre and Terminus | same | same | `intervalSeconds` ×1.5 | the threat timer reads `raidIntervalPermille(state, system)` |
| Contract templates | | | Farwatch and Gatewatch add `contract.template.farwatch-heart-survey` and `contract.template.gatewatch-research` (requires `ending.seal`) | templates gain an optional `requires` flag |
| Standing | | +10 with the pledged side | | the decision's effects |

- **What none of them change:** no gate, sector, station, hangar, plan, recipe, claim, colony or mission is closed or
  removed. Hull collection and endgame regions stay open (masterplan 8.3).
- The Heart Chamber stays visitable in every ending. In seal, its arcs stop (the band is gated on `ending.seal` being
  unset, through a band `quietWith` flag; T1).

### 4.3 The final scene

When 8.3 completes (event `MissionCompleted` for `mission.ch8.future-of-the-reach`), a full-screen overlay plays
(`src/ui/finale.ts`, T5). It is presentation only: it reads state through selectors and changes nothing.

1. **The first asteroid.** The claim rock at `site.anchor.first-claim`, drawn from its own sprite with the player's
   buildings round it, under the Anchor sky. One line from PIP: "This is where you started. It is still yours."
2. **The fleet.** The player's ships drawn small in a row, the flown ship first, capitals first after it, with names.
3. **The numbers.** All derived from state, nothing new saved:
   - credits;
   - ships owned (and capitals);
   - claims staked and colonies;
   - buildings standing;
   - missions completed;
   - places charted (`seen.*` landmarks);
   - codex entries;
   - the ending chosen, in a sentence.
4. **Mara's retrospective** (optional; button "Hear Mara", default focus "Back to the Reach"). 5–7 lines in Mara's
   voice, picked from `content/finale.json` by flags (below). Voiced with Kokoro, clip ids `finale.mara-<line id>`.
5. **Back to the Reach.** The overlay closes onto the player docked at Dock Nine, with the game running.
   - Skip is always available (masterplan: credits can be skipped).
   - No reset, no new game plus.
   - The overlay can be replayed from Journal > Story ("The future of the Reach").

**Mara's retrospective** (`content/finale.json`, `retrospective` list; each line has an id, an optional flag condition,
text and a voice clip). Lines picked in order, first match per slot:

| Slot | Flag conditions → line direction |
|---|---|
| opening | always: "When we first met, you were trying to register a rock." (Narrative Revision §10) |
| the Crown | `crown.by-fight` / `crown.by-hold` / `crown.by-ceasefire`: how she heard about Ore Crown |
| the first ship | `yard.first-kept` / `yard.first-sold` |
| the Glassmother | `glass.calmed` / `glass.hunted` |
| the war | `pledge.*` and `siege.by-*`: one line on the side and the way the line ended |
| the Heart | `guardian.calmed` / `guardian.hunted`, and `affinity.opened` / `affinity.withheld` |
| the ending | `ending.*`: what she will do with it (no verdict) |
| closing | always: EP-04, "Remember when all you wanted was a decent mining claim?" |

Mara also waits at Dock Nine afterwards as `contact.mara-homecoming` (appears with `reach.decided`). Her short
dialogue `dialogue.mara.homecoming` points at the Homecoming side quest when it exists (§5.3, T7).

### 4.4 Postgame state

- The campaign's eight chapters are complete. `campaignChapter` stays 8, so the command points are 28 (`content/fleet.json`).
- Claim slots are 3. All gates are open. The gate relay's free lane jumps apply if one stands.
- `charter.endgame` is set: the hook for §12's endgame (legacy blueprints, harder elective events, mastery goals;
  ticket T7).
- The Worldbreaker and Meridian One plans are known. Meridian One is built at the player's shipyard from the capital
  bill plus its extra.
- Every ending's modifiers run from then on (§4.2). Ambience shows the epilogue lines.
- Old saves: a save from before this build that finished chapter 6 starts 7.1 on load (auto start). A save in chapter 6
  plays on as before.

---

## 5. Tickets

### 5.1 The shared contract table

Every ticket uses these ids exactly. A ticket that needs a new id not listed here records it in its own DECISIONS
entry and tells the lead before merging.

**Missions**

| Id | Code | Owner ticket |
|---|---|---|
| `mission.ch7.vote-of-captains` | 7.1 | T6 |
| `mission.ch7.shipwrights-promise` | 7.2 | T6 |
| `mission.ch7.siege-line` | 7.3 | T6 |
| `mission.ch8.broken-gate` | 8.1 | T6 |
| `mission.ch8.heart-chamber` | 8.2 | T6 |
| `mission.ch8.future-of-the-reach` | 8.3 | T6 |

**Flags** (set by → read by)

| Flag | Set by | Read by |
|---|---|---|
| `unlock.red-meridian` | 6.3 (exists) | `gate.crown.meridian-lane`; 7.1 requires |
| `meridian.charter` | 7.1 start | Red Meridian contacts' `appearsWith` |
| `war.vote-heard`, `war.pledge-filed` | 7.1 dialogues | 7.1 objectives |
| `pledge.union`, `pledge.helix`, `pledge.red-wake`, `pledge.charter` (exactly one) | 7.1 pledge choices | dialogue entries; standoff brief; wing; finale; ambience |
| `deed.forge-shelf` | 7.1 reward | `site.red-meridian.forge-shelf` |
| `capital.offered`, `capital.chosen` | 7.2 start / choose | contacts; 7.2 |
| `capital.forge-ark`, `capital.leviathan`, `capital.mothership`, `capital.worldbreaker` (one) | 7.2 choose | Ivo and Brrk entries |
| `capital.sections-landed`, `capital.shares-bought` | 7.2 dialogues | 7.2 objectives |
| `siege.begun` | 7.3 start | contacts |
| `siege.mustered` | pledge contacts' muster choice | 7.3 |
| `siege.relay-by-strike`, `siege.relay-by-sabotage`, `siege.relay-by-log` | 7.3 relay routes | Varga entries; finale |
| `relay.read` | 7.3 relay stage effects | **reveal point M7**; truce; array run; ambience |
| `affinity.opened`, `affinity.withheld` | `dialogue.pip.relay-log` choice | Guardian lines; finale |
| `siege.civilians-safe` | 7.3 civilians stage effects | Dory leaves; ambience |
| `siege.evidence-filed` | Varga's choice | 7.3 truce |
| `siege.by-fight`, `siege.by-sabotage`, `siege.by-truce` | 7.3 standoff routes | finale; ambience |
| `siege.debrief` | Zekk | 7.3 |
| `unlock.terminus` | 7.3 reward | Terminus lanes; contacts |
| `unlock.late-manufacturers` | 7.3 reward | Charter Ring restricted hangar |
| `gate.beacons-lit` | Rill | 8.1 |
| `archive.authenticated` | Archivist-7 | 8.1; Quill appears |
| `relay.rented` | Auntie Ool | 8.1 rent route |
| `unlock.heart-chamber` | 8.1 gate stage | `gate.broken.heart` |
| `terminus.prism` | 8.2 start | Prism appears |
| `heart.powered` | 8.2 power stage | lines |
| `guardian.hunted`, `guardian.calmed`, `guardian.over` | 8.2 routes / stage | finale; lines |
| `heart.provenance` | 8.2 stabilize stage effects | **reveal point M8**; ambience epilogue; `contact.archivist-7-heart` |
| `heart.recovery-plan` | 8.2 reward | lines |
| `reach.council-heard` | Zekk | 8.3 |
| `ending.open`, `ending.license`, `ending.seal` (one) | `dialogue.pip.heart-decision` | `src/domain/endings.ts`; ambience; finale |
| `reach.decided` | the same choice | Mara at home; decision entries |
| `charter.endgame` | 8.3 reward | T7 |
| blueprint flags (automatic `blueprint.<plan>`) | blueprint effects | buildings, recipes, plans: `blueprint.plan.building.command-center`, `blueprint.plan.building.gate-relay`, `blueprint.plan.recipe.phase-matrix`, `blueprint.plan.hull.union.forge-ark`, `blueprint.plan.hull.helix.leviathan`, `blueprint.plan.hull.tessel.mothership`, `blueprint.plan.hull.union.worldbreaker`, `blueprint.plan.hull.meridian.meridian-one` |

**World**

| Kind | Ids | Ticket |
|---|---|---|
| Sectors | `sector.red-meridian.siege-line`, `sector.red-meridian.red-wake-den`, `sector.red-meridian.forge-graveyard`, `sector.terminus.broken-gate`, `sector.terminus.archive`, `sector.terminus.heart-chamber` | T2, T3 |
| Stations | `station.red-meridian.charter-ring`, `station.red-meridian.den`, `station.terminus.gatewatch` | T2, T3 |
| Gates | the 14 in §3.1 | T2 (Red Meridian's 7 and `gate.crown.meridian-lane`), T3 (Terminus's 6 and `gate.vault.terminus-lane`). T3 built 5 of Terminus's 6: `gate.broken.meridian-lane` must lead back to T2's `gate.siege.terminus-lane`, so it is added at the merge after T2 (its place is kept clear by `clearing.broken-gate.meridian-lane`; DECISIONS 2026-12-23, M8-WORLD-TERMINUS) |
| Claim site | `site.red-meridian.forge-shelf` | T2 |
| Landmarks | §3.2 and §3.3 (all `landmark.*` named there) | T2, T3 |
| Clearings, clusters, hazards | `clearing.siege.standoff`; `cluster.siege.slag-ring`, `cluster.siege.lantern-ice`, `cluster.den.hammer-scree`, `cluster.graveyard.tungsten-shelf`; `hazard.siege.flare-shoal`, `hazard.den.scrap-burn`, `hazard.graveyard.reactor-bloom`, `hazard.heart.core-heat` | T2, T3 |
| Backgrounds | the 6 in §3.4 | T2, T3 |
| Music | `music.red-meridian`, `music.terminus` | T2, T3 |

**Contacts and dialogues** (contacts placed by T6 in the sectors T2 and T3 create; all speakers have portraits except Archivist-7, T3)

| Contact | Speaker | Sector | Dialogue |
|---|---|---|---|
| `contact.zekk-charter` | Zekk-of-Nine | siege-line | `dialogue.zekk.charter-ring` |
| `contact.ivo-slip` | Ivo Serrat | siege-line | `dialogue.ivo.long-slip` |
| `contact.rook-war-table` | Director Sable Rook | siege-line | `dialogue.rook.war-table` |
| `contact.sorrel-charter` | Sorrel Vane | siege-line | `dialogue.sorrel.charter` |
| `contact.kade-den` | Captain Kade | red-wake-den | `dialogue.kade.den` |
| `contact.brrk-shares` | Brrk-of-Seven | siege-line | `dialogue.brrk.capital-shares` |
| `contact.vess-graveyard` | Vess Nine | forge-graveyard | `dialogue.vess.graveyard` |
| `contact.varga-truce` | Inspector Ilse Varga | siege-line | `dialogue.varga.truce-table` |
| `contact.dory-lantern` | Dory Kask | siege-line | `dialogue.dory.lantern-row` |
| `contact.mara-meridian` | Mara Venn | siege-line | `dialogue.mara.war-of-claims` |
| `contact.auntie-ool-gate` | Auntie Ool | broken-gate | `dialogue.auntie-ool.gatewatch` |
| `contact.rill-gate` | Rill | broken-gate | `dialogue.rill.gate-beacons` |
| `contact.quill-gate` | Dr. Lian Quill | broken-gate | `dialogue.quill.field-desk` |
| `contact.archivist-7` | Archivist-7 | archive | `dialogue.archivist.archive` |
| `contact.prism-heart` | Prism-Under-Rain | heart-chamber | `dialogue.prism-under-rain.heart` |
| `contact.archivist-7-heart` | Archivist-7 | heart-chamber | `dialogue.pip.heart-decision` |
| `contact.mara-homecoming` | Mara Venn | `sector.anchor.dock-nine` | `dialogue.mara.homecoming` |

The transmissions are:
- `dialogue.zekk.vote-call`, `dialogue.zekk.siege-call`;
- `dialogue.pip.chapter-seven-one`, `dialogue.pip.chapter-seven-two`, `dialogue.pip.chapter-seven`;
- `dialogue.pip.relay-log` (the affinity choice), `dialogue.war.standoff-brief`;
- `dialogue.auntie-ool.gatewatch-call`, `dialogue.pip.ring-alive`, `dialogue.pip.chapter-eight-one`;
- `dialogue.prism-under-rain.heart-call`, `dialogue.archivist.heart-record` (M8), `dialogue.pip.chapter-eight-two`;
- `dialogue.reach.council` (opened by Zekk's council choice), `dialogue.pip.ending-open`, `dialogue.pip.ending-license`, `dialogue.pip.ending-seal`.

**Clue constants** (`src/application/event-news.ts`, T6; the clue pattern as built: derived from state, no new flag
for telling, once per save, Journal > Messages, PIP voiced with Kokoro ≤30 s):

| Constant | Mission / stage | Voice id |
|---|---|---|
| `RELAY_CLUE` (M7) | `mission.ch7.siege-line` / `relay` | `pipnews.relay-log` |
| `ARCHIVE_CLUE` (seeding, authenticated) | `mission.ch8.broken-gate` / `archive` | `pipnews.archive-register` |
| `HEART_CLUE` (M8, MH-02) | `mission.ch8.heart-chamber` / `stabilize` | `pipnews.heart-record` |

**Enemies, encounters, scenarios**

| Id | Ticket |
|---|---|
| `enemy.red-wake.siege-ark`, `enemy.helix.aegis`, `enemy.red-wake.line-relay` | T2 |
| `enemy.meridian.guardian`, `enemy.meridian.guardian-vane`, `enemy.meridian.emitter` | T3 |
| `encounter.line-relay`, `encounter.siege-flagship`, `encounter.heart-guardian` (encounter ids live in mission effects) | T6 |
| `convoy.red-meridian.lantern-convoy`, `run.red-meridian.array-run`, `vault.red-meridian.line-relay` | T2 |
| `vault.terminus.heart` | T3 |
| `band.terminus.heart-arcs` (needs T1's `arc` kind) | T6 |
| `wing.union.claim-guard`, `wing.helix.lance`, `wing.red-wake.prize-crews`, `wing.charter.free-captains` (needs T1's `wings` list) | T6 |
| `encounter.random.terminus-machine` (kind `machine`), `encounter.random.coalition-checkpoint` (kind `checkpoint`, requires `ending.license`); `system.red-meridian` added to the raiders, distress and salvage entries | T6 |
| `contract.template.charter-war-supply`, `contract.template.den-salvage`, `contract.template.gatewatch-relic`, `contract.template.farwatch-heart-survey`, `contract.template.gatewatch-research` (the last two require `ending.seal`) | T6 |

**Economy:** §3.5 (resources, recipes, buildings, module, the C bill, the five plans). The voucher id is
`voucher.capital-promise`.

**Art and audio:** §3.4. Portrait speaker name "Archivist-7"; portrait ids `portrait.ship-ai.archivist-7.neutral` and
`portrait.ship-ai.archivist-7.answering` (M8-WORLD-TERMINUS: the loader's portrait ids are
`portrait.<species>.<name>`, so `portrait.archivist-7.*` could not load; the species part is `ship-ai`, as for PIP);
voice cast entry "Archivist-7" (T6, with the voice card approved first).

**Code contracts (T1)**:

| Contract | Exact shape |
|---|---|
| Effect `wing` | `{ type: 'wing', wing: id('wing'), action: 'join' \| 'leave' }` |
| Content `wings` | in `content/expeditions.json`: `wings: [{ id: id('wing'), name ≤40, faction, sprite, system: id('system'), mission: id('mission') \| null, ships 1–4, dps 1–100, range 60–800, damageType (default kinetic), coverPermille 0–300, hull 1–5000, shield 0–5000, collisionRadius ≤80, mount (arcs, not omni) }]` (as built in T1: `range` and `damageType` because the guns fire through the escort code, which needs both; `system` and `mission` so the engine knows when the wing leaves for `'sector'` and for `'mission'`; at most 16 wings) |
| State | `GameState.alliedWing: { wing: string; ships: readonly EscortShipState[]; lost: number; joinedTick: number } \| null` |
| Save | schema 38; migration v37 → v38 adds `alliedWing: null`; fixture `tests/fixtures/save-v37-chapter-six-done-at-farwatch.json` |
| Events | `WingJoined { wing }`, `WingLeft { wing, reason: 'effect' \| 'sector' \| 'mission' }`, `WingShipLost { wing, ship }` (as built: the wing leaves for `'sector'` on the first step outside its `system`, for `'mission'` when its `mission` completes; a `leave` naming a wing that is not flying does nothing; joining another wing sends the first off with `'effect'`; a wing wiped out is simply gone, no `WingLeft`; wing ship ids are `<wing>.ship-<n>`) |
| Band kind | `'arc'` beside `'ice'` and `'debris'` (an arc is drawn as a crackling line; same sweep rules); optional `quietWith: flagKey \| null` on any band (as built in T1: a band keeps one fixed heading, so "heading rotates" in §2.8 is authored by T6 as two or three arc bands with different headings and offsets; while `quietWith` is set the band gives no warning, sweep, burn or slow) |
| Random encounter kinds | add `'machine'` (HUD "Old machine waking", icon `warn`) and `'checkpoint'` (HUD "Coalition checkpoint", icon `comms`); optional `requires: flagKey \| null` on entries (as built: a machine entry is hostile and sends only constructs, and may pay 0; a checkpoint has no lineups, no find and `done: null`, and only announces at the ship; an entry with `requires` does not count toward a system's coverage) |
| Contract templates | optional `requires: flagKey \| null` (a template is offered only while its flag is set) |
| Buildings | optional `commandPoints: int 0–12` (added to the command point cap while built) and `travelPerk: boolean` (lane jumps cost no fuel cell while one stands; as built, the jump still emits `LaneJumped` with `fuel: 0`) |
| Endings module | `src/domain/endings.ts`: `endingOf(state): 'open' \| 'license' \| 'seal' \| null`; `buyMarkupPermille(state)`; `contractPayPermille(state)`; `encounterWeightPermille(state, entry)`; `raidIntervalPermille(state, system)` (numbers in §4.2) |
| Market | `unitBuyPrice(resource, target, stock, markupPermille = 1120)`; `quoteBuy(resource, entry, units, markupPermille = 1120)`; all callers through `src/application/selectors.ts` and the buy command pass `buyMarkupPermille(state)` (as built: the one shared buy path, `src/domain/trade.ts` `tradeBuyQuote`, passes it, so selectors, the Buy command, trade docks and fleet orders agree; `src/domain/fleet.ts` passes it to its own `unitBuyPrice` calls) |

**What T2 changed or added when it was built (M8-WORLD-RED, 2026-12-23; DECISIONS 2026-12-23 "M8-WORLD-RED"):**

- `gate.siege.terminus-lane` is **not built yet**: the loader refuses a gate whose far gate does not exist, and
  `gate.broken.meridian-lane` is T3's. Whoever merges T3 adds both halves (Siege Line 6000, -400, fuel 1, requires
  `unlock.terminus`, the locked text above).
- `plan.hull.meridian.meridian-one` carries `extra: { resource.relic-core: 7 }` (6,650 of the class's 6,854 cap).
  Exotic matter and phase matrices are T3's resources; after T3 merges, a fairer mix is relic core 3, phase matrix 1,
  exotic matter 12 (6,710).
- Siege Ark: `forge-broadside` has no plates (the loader keeps plates for creatures): a heavy broadside phase.
  `scuttle-crews` launches 2 `enemy.red-wake.missile-raider` (one escort entry a phase, and a breaker is a boss, which
  the loader refuses as an escort).
- Aegis: `battle-hulls` has no escorts (every Helix ship is a patrol, which the loader refuses as an escort): a heavy
  energy broadside, telegraph "BATTERIES RUN OUT: broadside next; get off its beam", banner "BROADSIDE · OFF ITS BEAM".
- Vaults gain an optional `look: { seal, sealOpen, console }` (default the Meridian sprites). The relay vault draws
  `station.siege-relay` as its seal and `station.farwatch.buoy` as its junction buoys.
- New ids: `asteroid.tungsten` (family, page 1), `asteroid.forge.claim` (the shelf's rock), `station.red-meridian.den.jaw`
  (the Den's clamp), `icon.res.tungsten-ore.16`, `icon.res.armour-tile.16`, `icon.res.capital-section.16`,
  `icon.res.lantern-pod.16`; clearings `clearing.siege.charter-waters`, `clearing.siege.relay-ground`,
  `clearing.den.harbour`; berths `berth.charter-ring.berth-1` to `-4`, `berth.charter-ring.muster-bay`,
  `berth.charter-ring.long-slip`, `berth.den.berth-1` to `-4`, `berth.den.lookout`, `berth.den.jaws`.
- Added filler clusters for the beacon-net coverage rule: `cluster.siege.north-scree`, `cluster.siege.south-drift`,
  `cluster.den.south-tailings`, `cluster.den.scrap-drift`, `cluster.graveyard.keel-scrap`, `cluster.graveyard.far-cradles`,
  `cluster.graveyard.range-spoil`, `cluster.graveyard.copper-tail`, `cluster.graveyard.west-slag`, `cluster.graveyard.east-slag`.
- `system.red-meridian` is already on `encounter.random.salvage` (the loader needs every built system covered); T6
  adds it to the raiders and distress entries as planned.

**What the T2 and T3 merge did (2026-12-23; DECISIONS 2026-12-23 "M8-WORLD merge"):**

- The lane between the systems, both halves: `gate.siege.terminus-lane` (Siege Line, **6000, -300**, fuel 1, requires
  `unlock.terminus`, the locked text in §3.1) and `gate.broken.meridian-lane` (Broken Gate, -5600, -1200, fuel 1, no
  lock, in the place `clearing.broken-gate.meridian-lane` kept). The Siege Line's half is 100 north of §3.1's spot:
  T2 kept no clearing there and a large ferrite rock (`asteroid.512`) lay on it, so the plan's spot would have moved
  that rock and re-rolled every later one in the Siege Line. At -300 no rock moves in either sector (a test).
- `encounter.random.salvage` lists both `system.red-meridian` and `system.terminus`.
- `plan.hull.meridian.meridian-one` carries `extra: { resource.exotic-matter: 12, resource.phase-matrix: 1,
  resource.relic-core: 3 }` (6,710 of the class's 6,854 cap), the mix T2 named above; §3.5's 40/6/10 is over the
  20% cap.
- With both systems built no system is left without sectors, so the dormant-band test in
  `tests/integration/chapter5-mechanics.test.ts` adds a made-up unbuilt system of its own.

**What the T6a and T6b merge did (M8-CAMPAIGN merge, 2026-12-23; DECISIONS 2026-12-23 "M8-CAMPAIGN merge"):** both
halves of T6 are in, as built (T6a: chapter 7, DECISIONS "M8-CAMPAIGN-CH7"; T6b: chapter 8, the endings and the
finale's words, DECISIONS "M8-CAMPAIGN T6b" C1-C21), and the seams between them are closed:

- `mission.ch8.broken-gate` requires `mission.ch7.siege-line` and `unlock.terminus` (T6b's stand-in, the Silent Vault,
  is gone); 8.3's council objective is `at: contact.zekk-charter`.
- `dialogue.zekk.charter-ring`: `council/hear` and `council-done/again` send `transmission dialogue.reach.council`;
  `again` is `repeatable`. The loader's rule for repeatable choices now also allows `transmission` (it only queues a
  conversation, never twice at once), beside flags, wings and convoys.
- Spoiler gates: one reveal-point table, `{ M7: relay.read, 7.3 relay, 7.5 }` and `{ M8: heart.provenance, 8.2
  stabilize, 8.5 }`; Earth, ancestry, "second humanity", "original homeworld" and "Meridian were human" are M8 terms;
  `pipnews.heart-record` reads at 8.5; a mission that starts after a point (8.3) reads at it; a mission's reward text
  reads at its start (it shows in the Journal from there).
- Content counts are the true combined values (ambience after Nacre: 41 chapter 7 + 33 chapter 8 entries; contract
  templates with `requires`: two Red Meridian boards and two seal surveys; buildings: the command centre's 6 points and
  the gate relay's travel perk; PIP news lines: M7 and chapter 8's three).
- `tests/integration/whole-story.test.ts` plays the v37 chapter six save (schema 38 on load) through 7.1-8.3 to the
  licence and the open Reach and home to the finale by commands; `tests/integration/campaign-helpers.ts` holds the
  drivers it shares with `chapter7.test.ts` and `chapter8.test.ts`.

### 5.2 How the ids were checked against the real formats

- **Id patterns** (`id(prefix)` = `^prefix\.[a-z0-9]+([.-][a-z0-9]+)*$`) hold for every id above, including the new
  prefixes `wing.` and `voucher.`. `voucher.` already exists in the loader.
- **Flag keys** (`^[a-z0-9.-]+$`) hold for every flag.
- **Limits:**
  - mission codes match `^\d\.\d$` and titles are 40 characters or fewer;
  - stages have 8 objectives or fewer, counting every route (7.1 `pledge` has 8; 7.2 `promise` has 6; 8.1 `survey` has 4);
  - routes are 4 or fewer per stage, and never exactly one;
  - credits effects are 100,000 or less;
  - `claimSlots` is 3 or less (`MAX_CLAIM_SLOTS`);
  - encounter radius is between 150 and 2000;
  - gate locked texts are 160 characters or fewer;
  - sector `description` lengths are left to T2 and T3 (300 max).
- **Objective kinds used** all exist: dock, flag, sell, buy, manufacture (build, restore, contract), acquire (recover),
  fleetJob, build, encounter, vault, salvage, convoy, rescue, evade, carry, reach, limbs, beacons, nodules.
- **Effect kinds used** all exist except `wing` (T1): flag, credits, reputation, blueprint, claimSlots, giveStorage,
  giveModule, transmission, vault, encounter, standDown, convoy, evasion, voucher, contractHull, pay, takeCargo.
- **Choice requirements used** all exist: cargo, credits, standing, berth, flag, contract.
- **Dialogue branching** uses only `entries` (at most 8; the most here is 4 per dialogue), as the loader allows.
- **Sector** fields used all exist: gates with `requires`, heat hazards, landmarks (`wreck` or `ruin`, `recover`,
  `rescue`, `salvage`), stations with `restricted`, claim sites, clusters, clearings and contacts.
- **Not checked by running the loader:** this ticket writes no content. T2, T3 and T6 run the loader on the real data.

### 5.3 The tickets

**Wave A (run at the same time):** T1, T2, T3, T4, T5. **Wave B (after wave A merges):** T6. **Later, its own paper:** T7.

Shared JSON files: T2 and T3 both append to `content/sectors.json`, `systems.json`, `resources.json`, `recipes.json`,
`buildings.json`, `enemies.json`, `vaults.json`, `audio.json` and `art/recipes/asteroids.json`. Each appends one
contiguous block at the end of each list (Red Meridian's block, then Terminus's). The lead merges T2 first; T3's
conflicts are then pure appends, resolved by keeping both blocks in order. T1 touches no content JSON. T4 touches only
`narrative/`, `docs/design/living-world/places/` and `narrative/style/character-voices.md`. T5 owns only new files plus
one hook.

---

**T1 M8-ENGINE: the rules chapters 7 and 8 need** (code and schema only)
- **Scope:** everything in "Code contracts (T1)" (§5.1). That is:
  - the allied wing (effect, state, formation and cover through the escort code, events, save schema 38 with migration and fixture);
  - band kind `arc` and `quietWith`;
  - random encounter kinds `machine` and `checkpoint` and `requires`;
  - contract template `requires`;
  - building `commandPoints` and `travelPerk`;
  - `src/domain/endings.ts` and its four call sites (market buy markup, contract pay, encounter weights, raid interval).
- **Owned files:**
  - `src/domain/{endings.ts (new), market.ts, contracts.ts, random-encounters.ts, bands.ts, fleet.ts, expeditions.ts, missions.ts, state.ts, content-types.ts, world-step.ts}`, plus where the lane fuel cost is charged (`src/domain/world.ts` or `commands.ts`);
  - `src/content/load.ts` (schemas only);
  - `src/application/{save-codec.ts, selectors.ts}`;
  - the HUD words for the two encounter kinds in `src/application/event-news.ts` (`RANDOM_SHORT`, `RANDOM_ICON` only);
  - `src/render/` drawing for an arc band (one small change);
  - `tests/fixtures/save-v37-chapter-six-done-at-farwatch.json`;
  - new unit tests.
- **Must use exactly:** the shapes in §5.1. No content ids are needed. Tests build their own small content.
- **Tests:**
  - `tests/unit/allied-wing.test.ts`: join, formation, cover share, a ship lost, leave on effect, sector and mission; replay determinism; invalid wing id refused by the loader;
  - `tests/unit/endings.test.ts`: each rule per ending and with no ending; old contract offers unchanged; buy quotes equal command charges under each ending;
  - `tests/unit/save-migration-v38.test.ts`: the v37 fixture loads, gains `alliedWing: null`, and plays a tick; v38 round trip;
  - band `arc` validation (lane width, sweep fits period) and `quietWith`;
  - random encounter `requires` and the new kinds;
  - building `commandPoints` raising the cap; `travelPerk` making a lane jump free.
- **Acceptance:**
  - `npm run check` and `npm run build` green;
  - no content change;
  - no behaviour change for a save with no `ending.*` flag, no wing and no new building (an existing determinism test still passes with the same hash);
  - the domain stays pure (lint).

**T2 M8-WORLD-RED: Red Meridian, the world and its art**
- **Scope:**
  - the three Red Meridian sectors, `systems.json` sectors and core, the 7 Red Meridian gates and `gate.crown.meridian-lane`;
  - the Charter Ring and the Den as ports;
  - landmarks, the four derelicts, the claim site, clusters, the clearing, hazards and threats;
  - the resources tungsten-ore, armour-tile, capital-section and lantern-pod; `recipe.armour-tile`; the command center (without `commandPoints` until T1 merges; T6 adds it);
  - the shipyard C bill and the five capital plans;
  - the enemies Siege Ark, Aegis and line relay; the convoy, the run and the relay vault;
  - Helix Gate's market selling capital sections;
  - `music.red-meridian` (sequencer);
  - the art in §3.4 marked T2.
  
  No missions, no contacts, no dialogue, no ambience lines.
- **Owned files:**
  - the Red Meridian block in each shared JSON;
  - `content/shipyard.json`, `content/scenarios.json`;
  - `tools/art/{charter-ring-port,den-port}.ts`, `src/render/ports/{charter-ring,den}.ts`;
  - `art/recipes/{backgrounds,stations,buildings}/` (new Red Meridian files), `art/provenance/` records, the expected-hash file (its Red Meridian lines);
  - `tests/integration/red-meridian-world.test.ts`;
  - per-port docking tests.
- **Must use exactly:** every T2 id in §5.1 and §3.5, and the numbers in §3.2 and §3.5 (drafts; any change recorded).
- **Tests:**
  - the world loads;
  - every gate pair links both ways with the right fuel; locked texts show;
  - the four derelicts can be recovered to the Charter Ring;
  - the claim site needs `deed.forge-shelf`;
  - the C bill quotes with the voucher (60% parts, 0 assembly);
  - the ports pass `tests/integration/{docking,stations}.test.ts` for S, M, H and C;
  - the convoy path stays inside the sector; the run's waypoints are reachable;
  - asteroids of tungsten can be mined with the starter laser;
  - `npm run art:review` sheet inspected at 1x and 4x.
- **Acceptance:**
  - the player can fly to Red Meridian with `unlock.red-meridian` (a dev save) and dock at both ports in each class;
  - nothing in the first six systems changes except Ore Crown's new gate and Helix Gate's market line;
  - check, build and `npm run qa:capture` screenshots of each sector and port.

**T3 M8-WORLD-TERMINUS: Terminus, the world, its art and Archivist-7's face**
- **Scope:**
  - the three Terminus sectors, `systems.json` sectors and core, the 6 Terminus gates and `gate.vault.terminus-lane`;
  - Gatewatch as a port;
  - landmarks, caches and masts, the ring, the archive stack, the heart core, hazards;
  - the resources exotic-matter and phase-matrix; `recipe.phase-matrix`; the gate relay (without `travelPerk` until T1; T6 adds it); `module.mining.exotic-cutter`;
  - the Guardian (phases, parts, pacify), the vane and the emitter; the heart vault;
  - `music.terminus`;
  - the art in §3.4 marked T3, including the code-drawn Archivist-7 portrait and its talk frames, with a `content/portraits.json` entry.
  
  No missions, contacts, dialogue, ambience lines or voice.
- **Owned files:**
  - the Terminus block in each shared JSON;
  - `content/portraits.json` (one entry);
  - `tools/art/{gatewatch-port,creature-guardian,machine-portrait}.ts`, `src/render/ports/gatewatch.ts`;
  - new Terminus recipes and provenance records;
  - `tests/integration/terminus-world.test.ts`.
- **Must use exactly:** every T3 id in §5.1 and §3.5.
- **Tests:**
  - the world loads; gates link; `gate.broken.heart` is locked by `unlock.heart-chamber`;
  - the Guardian's loader checks pass (limb, nodule and beacon counts, beacons within ±1,500);
  - a scripted Guardian fight in `tests/unit` resolves by hunt and by calm in 5–8 simulated minutes with a chapter 8 hull;
  - the heart vault opens in glyph order;
  - the exotic cutter mines exotic matter faster than the Mk II;
  - the Archivist portrait passes the portrait checks (96×112, ≤32 colours) and the style gate;
  - the port docking tests pass.
- **Acceptance:**
  - fly in with `unlock.terminus` (a dev save), dock at Gatewatch in each class, fight and calm the Guardian from a dev command in a test;
  - check, build and capture screenshots.

**T4 M8-WORDS: every line for chapters 7 and 8 and the finale** (writing only; narrative-writing skill)
- **Scope:**
  - the voice card for Archivist-7, to the owner before its lines;
  - all dialogues and transmissions in §5.1 (nodes, choices, entries, voice clip ids);
  - mission summaries, stage, objective and route texts, reward texts;
  - the three clue lines (M7, seeding, M8);
  - the Siege Ark, Aegis, relay and Guardian banners and telegraph words;
  - Mara's retrospective table (all variants);
  - the place worksheets and ambience lines for the eight places in §3.6, and the epilogue lines;
  - the endings' transmissions.
- **Owned files:**
  - `narrative/passes/2026-12-xx-campaign-ch7-8-words.md` (new) and `narrative/style/character-voices.md` (the Archivist-7 card);
  - `docs/design/living-world/places/{charter-ring,siege-line,den,forge-graveyard,gatewatch,broken-gate,archive,heart-chamber}.md` (new);
  - `docs/design/living-world/CANON_LEDGER.md`: proposed rows for M7 and M8, marked PROPOSED.
- **Must use exactly:** the dialogue, node-choice, flag and clip ids in §5.1. Speaker names exactly as in
  `content/portraits.json`. The spoiler rules in §1.5. Budgets and the watchlist from the skill.
- **Tests:** none in code. The pass checklist (skill) reported item by item. An automated check by script in the pass:
  no em dashes, `[[` closed, ≤50 words a page, each line against the §1.5 term list with its reveal point.
- **Acceptance:**
  - every text slot T6 needs has words, with each joke listed;
  - the Archivist-7 card is marked "to the owner";
  - nothing written in a voice without a card;
  - no line states an OPEN item (§1.5).

**T5 M8-FINALE-UI: the final scene and the ending's presentation**
- **Scope:**
  - the overlay in §4.3 (the first asteroid card drawn from sprites, the fleet row, the numbers, Mara's retrospective player with skip, Back to the Reach, replay from Journal > Story);
  - `content/finale.json` and its loader (structure, flag conditions and slots; T4's words go in when T6 wires them, so T5 ships placeholder-free test content in its tests and an empty-but-valid real file);
  - selectors `finaleStats(state)` and `retrospectiveLines(content, state)`.
  
  Mobile first, through the existing menu and HUD styles.
- **Owned files:**
  - `src/ui/finale.ts` (new), `src/application/finale.ts` (new), `src/content/finale.ts` (new);
  - `content/finale.json` (new);
  - one hook in `src/ui/panels.ts` or the journal (the replay entry) and one in the event handler that opens the overlay on `MissionCompleted` for `mission.ch8.future-of-the-reach`;
  - `tests/unit/finale.test.ts`, `tests/e2e` or `tools/qa` capture of the overlay.
- **Must use exactly:** the mission id; the flags in the retrospective table; clip ids `finale.mara-<line id>`.
- **Tests:**
  - stats derived from a fixture state;
  - retrospective picks the right line per slot for several flag sets;
  - the overlay changes no state (a state hash before and after);
  - skip works; Reduce motion shows stills;
  - the replay entry appears only after 8.3.
- **Acceptance:**
  - a dev save with 8.3 complete shows the overlay at phone and PC sizes (`npm run qa:capture`);
  - Back to the Reach returns to play;
  - no state change.

---

**T6 M8-CAMPAIGN-BUILD: the six missions, wired** (wave B: after T1 to T5 merge, and after the owner reads T4's words and
the Archivist-7 card)
- **Scope:**
  - the six missions in §2 in `content/missions.json`;
  - every dialogue and transmission from T4 in `content/dialogues.json`;
  - the contacts in §5.1 placed in the sectors;
  - the wings, the arc band, the random encounter and contract template additions;
  - `commandPoints` on the command center and `travelPerk` on the gate relay;
  - the three clue constants;
  - the spoiler test refinement (§1.5);
  - the ambience blocks for both systems and the epilogue;
  - the retrospective words in `content/finale.json`;
  - the hull text for the Worldbreaker and Meridian One;
  - Archivist-7's voice cast entry;
  - Kokoro renders for every new voiced node (PIP, the cast, Archivist-7, Mara's retrospective), clips ≤30 s each page, Whisper check as before.
- **Owned files:**
  - `content/{missions,dialogues,ambience,random-encounters,contracts,finale,hulls}.json`, the contact entries in `content/sectors.json`, the `wings` and band entries in `content/expeditions.json`, `content/buildings.json` (two fields);
  - `src/application/event-news.ts` (the clue constants and their readers);
  - `audio/voice/cast.json` and the voice outputs;
  - `tests/unit/spoiler-gates.test.ts`;
  - `tests/integration/{chapter7,chapter8,endings}.test.ts` (new).
- **Must use exactly:** everything in §5.1.
- **Tests:**
  - `chapter7.test.ts` drives 7.1 to 7.3 by commands on each route combination that matters: every pledge (the right flagship is armed); every 7.2 route; the relay routes; the civilians routes; the standoff routes, including a run with **no combat at all** (the shares route, then the log, evacuate and truce routes) and one with the wing lost and rejoined;
  - `chapter8.test.ts` drives 8.1 to 8.3: build and rent relay; hunt and calm; a defeat at each phase resumes from its checkpoint; the merchant path (all supplies bought);
  - `endings.test.ts`: each ending sets one flag; no gate, station, plan or mission becomes unavailable; the Heart Chamber stays reachable; modifiers apply;
  - spoiler test with the reveal points (it must fail on a planted Earth line in 8.1 and pass on the real content);
  - clue tests (each told once per save, on every route, in Journal > Messages);
  - voice tests (cast, clip length);
  - an old-save test: the v37 fixture starts 7.1 on load.
- **Acceptance:**
  - the whole story completes from a chapter 6 save on the industrial, merchant and combat routes, with no softlock (ROADMAP phase E gate);
  - check and build green;
  - `npm run qa:capture` screenshots of each stage's key moment and the finale;
  - STATUS and NEXT updated; owner play pending.

**T7 M8-ENDGAME (later, its own paper)**
- Masterplan §11's side quests: Broken Oath and Fleet of One (Red Meridian), Ghost in the Gate (Terminus), Homecoming
  (after the finale).
- §12's endgame: repeatable legacy blueprints, harder elective events, the five mastery goals.
- They hang on `charter.endgame`, the sectors and the contacts above.
- They are not built in this batch: this keeps chapters 7 and 8 the size the masterplan gives them. They are listed so
  the scope is not quietly reduced.

### 5.4 Save safety

- **One schema bump:** 37 → 38, for `alliedWing` (T1), with a migration and the fixture. Everything else is flags,
  which the save already holds, or content.
- **Old saves:**
  - a finished chapter 6 starts 7.1 on load;
  - a save mid chapter 6 plays on;
  - no field is removed or renamed;
  - the old chapter 7 WIP was never merged, so no save has its fields.
- A save made mid 7.3 with a wing keeps it. A save loaded outside Red Meridian has the wing leave cleanly (event
  `WingLeft`, reason `sector`).

---

## 6. Decisions and questions

### 6.1 Decisions made where the sources were silent or in conflict (the owner can overrule any)

| # | Decision | Alternative |
|---|---|---|
| D1 | Sector ids `sector.red-meridian.*` and `sector.terminus.*`, the long form every built system uses | the paused WIP's `sector.meridian.*` |
| D2 | No new `content/war.json`: pledges are flags set in dialogue; per-pledge branching goes through dialogue `entries`; one encounter id is armed with the opposing flagship | the WIP's war file and a pledge effect (more code, one more format) |
| D3 | Opposing flagship by pledge: Helix and charter face the Siege Ark; Union and Red Wake face the Aegis | let the player pick the opponent |
| D4 | A pledge gives +15 standing with that side and costs nothing elsewhere | the WIP's +20 / -10 / -10, which could lock a player out of a port |
| D5 | The allied wing is new state (save schema 38) reusing the escort ship model | a zero-escrow expedition escort (no save bump, but escorts are "a choice, never required" and carry escrow rules that do not fit) |
| D6 | The relay log is clue M7 and doubles as the truce evidence; every relay route reads it, so the clue is told once on every path | the clue on the truce route only (optional content would carry a required clue, against the pattern) |
| D7 | The affinity choice at the relay is flavour only (same outcome, a flag for later lines) | a mechanical difference (would make one route better) |
| D8 | The reveal is split: the seeding authenticated in 8.1 (Archivist-7), the human ancestry proved in 8.2 with four sources | everything at once at the Heart (Creative Directions §9 warns against telegraphing both together) |
| D9 | The spoiler test gains reveal points (flags `relay.read`, `heart.provenance`) inside chapters 7 and 8; no pattern weakened | keep chapter-level gates (would allow Earth words in 8.1) |
| D10 | The Guardian reuses the Glassmother system (parts for the hunt, pacify with emitters for the calm) | a new boss mechanic |
| D11 | The capital voucher is for any capital (class C, 60% parts, all assembly); the choice decides the plan, and the derelict route lets the player pick by the wreck towed; the voucher stays unspent on the derelict route as the "restricted shipyard credit" | a voucher locked to the chosen hull (the derelict route could not honour it) |
| D12 | The Worldbreaker plan is given in 8.3 in every ending, as well as being a 7.2 choice | only on the 7.2 choice |
| D13 | Meridian One is built at the player's shipyard from its plan (capital bill plus 40 exotic matter, 6 phase matrices, 10 relic cores) | a recovery landmark in the Heart Chamber (needs a new landmark lock) |
| D14 | The command center adds 6 command points (one capital) while built; the gate relay makes lane jumps free while one stands | other perks; numbers are drafts |
| D15 | The endings' sizes: open, buy prices about 3.6% lower plus more friendly encounters; license, contracts +15% plus coalition checkpoints; seal, half the creature and machine encounters and slower raids in Nacre and Terminus, plus research contracts. Nothing closes | larger effects |
| D16 | Sealing shuts the Heart's control layer only; its arcs stop; the chamber stays open | sealing the chamber (masterplan: choices must not lock endgame regions) |
| D17 | The finale's numbers come from state that already exists; no lifetime counters are added | add lifetime ore and credit counters (another save bump) |
| D18 | Mara's retrospective is a flag-picked line list in a new `content/finale.json`, voiced | a dialogue with entries (only 8 entries; cannot combine several flags) |
| D19 | Archivist-7 uses the existing species `species.ship-ai` and faction-free contact | a new species entry (would settle what it is, which is open) |
| D20 | Terminus has one station, the Choir's Gatewatch camp; the Archive and the Heart have none | a station in each sector |
| D21 | Dory Kask lives on Lantern Row now (the evacuation's face); Zekk chairs the vote; Ivo runs the Long Slip; Brrk sells the shares; Vess knows the derelicts; Varga files the truce; Prism guides the calm; Quill does the comparison | other existing cast |
| D22 | Region music is a sequencer theme for both systems; recorded themes wait for an owner budget | ask for a PixelLab music batch now |
| D23 | Side quests and the endgame (§11, §12) are a later ticket with its own paper | build them in this batch |

### 6.2 Questions for the owner (the build uses the suggested answer until the owner says otherwise)

1. **May chapter 7 say plainly that the Meridian collapse came from trying to control everything completely, and may
   chapter 8 prove, with four pieces of evidence at the Heart, that the Meridian were ancient humans and that the home
   world was never the original Earth? Earth's fate, the reason only one settlement lived, and the captain's gift stay
   open.**
   
   The canon ledger says the owner sees these first. *Suggested answer: yes, as written in §1.*
2. **Archivist-7 is the one new speaker. Should its face be drawn in code (a machine panel with a lit lens, no
   PixelLab) and its voice made with the same free local voice tool, with a voice card shown to you before any of its
   lines are recorded?**
   
   *Suggested answer: yes. A painted portrait can replace it later if you approve a budget of 3 images.*
3. **The three endings change the game a little after the finale:**
   - opening the Reach makes buying about 4% cheaper everywhere and brings more friendly traffic;
   - licensing it pays 15% more on contracts and adds coalition checkpoints;
   - sealing it halves creature and machine attacks and adds research work.
   
   **None closes a place, a ship or a plan. Is that the right size?** *Suggested answer: yes; tune the numbers after a
   play.*
