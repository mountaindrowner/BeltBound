# Alien magic v2: high strangeness that plays

Status: **design proposal with concept pictures, candidate.** Nothing in `src/`, `content/`, `art/recipes`, the expected hashes, saves or the game atlas changed. All art here is candidate until the owner approves it in `docs/production/ART_REVIEW.md`. Builds on v1 (`../README.md`), which stays as the record of the first pass.

The owner, 2026-12-07 (DECISIONS, "Arcshell, the first slide, sigil sanctums, high-strangeness aliens that play"):
> "No, something high strangeness." (on humstone for everyone)
> "Some are slightly eldritch, but then some are completely out of left field. Just like completely different. I want you to do some research for that and come up with some cool ideas."
> "Yes, something different. Let's play it out. Make it cool." (on alien magic doing something in play)

Already agreed and kept: Quor and Morrow first; alien-built hulls you fly keep the violet Arcshell stone and swap their human-style pieces for their yard's own magic, toned down; each people keeps its own colours, never our violet; one effect per landmark with a Reduce motion still; the Tessel cubes are fine; canon lines are revised and shown to the owner first.

Research: `research.md` (sources and the principles taken from them; no names, characters or designs copied).

## The idea in one paragraph

Humans cut humstone and measure it. Most of the Reach's peoples do not. **Five work humstone in ways that should not be possible** (struck once and never stopping, dissolved and remembering ahead, eaten and grown, grown into wounds, paired to disagree). **Six do not use humstone at all**: the Klykk run on debt, the Ool on cold, the Nimbri on replies, the Tessel on place, the Morrow on not being watched, the Pelagi on truth. Human instruments were built for humstone, so they read everything as humstone, which is why the readings go wrong the same way every time. That is still **charted strangeness**: humans have charted each rule and can use it. Nobody has charted why.

Each people's magic is **one rule the player can use**, and each rule plugs into a system the game already has (the Arcshell, Heat, LOCK, the scanner, mining, contracts, standing, sigils). The rule is plain. The reason stays withheld.

## The two kinds of strange

- **Slightly eldritch** (5): familiar stuff behaving as if it knows something. Old, patient, indifferent, a little wrong. Quor, Glubbi, Thrum, Eidu, Ool.
- **Out of left field** (6): a rule of the world nobody expected, perfectly sensible from the inside, often funny. Morrow, Klykk, Pelagi, Nimbri, Tessel, Varkuun.

## The spread at a glance

| People | Draws on | Kind | In play (one thing) | Main systems | Rough cost |
|---|---|---|---|---|---|
| **Quor** | Humstone, struck once, never stops | Eldritch | **The chord field**: sit where two bell rings cross to recharge the Arcshell and shed Heat; strike two bells to find a seam | Combat position, Arcshell, Heat, deep scan, mining | M |
| **Morrow** | Not humstone: not being watched | Left field | **Between looks**: their ships move only while you are not watching (no LOCK, outside the scan pulse) | LOCK, scan pulse, docking, contracts, standing | M |
| **Pelagi** | Not humstone: truth | Left field | **Clouds that are true**: colour sentences mark real things and fall apart the moment they stop being true | Scanner, languages, mining, encounters | S-M |
| **Glubbi** | Humstone dissolved in tank water | Eldritch | **Early echoes**: near a Glubbi tank, moving hazards show where they will be in 2 s | Hazard bands, loose rocks, missiles, escort contracts | S-M |
| **Klykk** | Not humstone: debt | Left field | **The favour**: Arcshell full and Heat zero now, booked as a debt the ledger calls in later | Arcshell, Heat, contracts, standing, market | S-M |
| **Varkuun** | Humstone grown into wounds | Left field | **Hit them where they have not been hurt**: scarred arcs shrug off guns; rematches get harder where you hit last | Combat arcs, mining scan, standing | M |
| **Tessel** | Not humstone: place | Left field | **Swap cubes**: marked cubes of space trade contents on a never-repeating schedule, you included | Flight, combat, the Fold move, salvage | M |
| **Nimbri** | Not humstone: the reply | Left field | **Finish the song**: carry the missing note between beacons to open a courier lane | Scan pings, navigation, contracts | M |
| **Thrum** | Humstone dust, eaten and grown | Eldritch | **Ask, then wait for the vote**: the colony votes on your mining in plain view | Mining, scan pings, standing, contracts | M |
| **Eidu** | Two humstones tuned to disagree | Eldritch | **Both places**: between a pair, one rock is in two places, both real, mined at either | Mining, deep scan | M |
| **Ool** | Not humstone: cold | Eldritch | **The cold pocket**: Heat drains fast; things that stopped there long ago are still stopped | Heat, salvage, hazards, contracts | S (Heat) / L (slow time) |

Cost key, rough, for planning only: **S** content and a small rule on existing systems (about one ticket); **M** one new pure module in `src/domain`, a render layer, a HUD mark and tests (one or two tickets); **L** touches the fixed 30 Hz flight and combat step for many things at once.

## The pictures

Made by `alien_magic_v2.py` (Python 3 with Pillow, offline, deterministic; it imports `../alien_magic.py` read-only). Run `npm run art:compile` first, then `python3 -I docs/design/magitech/alien-magic/v2/alien_magic_v2.py . docs/design/magitech/alien-magic/v2`. Every pixel is a palette tone, hard alpha, whole pixels, light from the upper left, far halves darker and behind (`art/style/depth-and-shapes.md`); checked by script (0 off-palette pixels) and run twice with identical hashes. Hulls are today's compiled candidate sprites, read only.

| File | What it shows |
|---|---|
| `alien-magic-v2-moment-quor.png` | **Gameplay moment, Quor.** A mock flight frame at 3x with HUD: the Kestrel parked on a chord node between the Tuning Fork and the Overtone, Arcshell recharging 3x, Heat bleeding, a locked raider's shots breaking on the Arcshell, the next node bracketed. Beside it, three beats at 1x: a lone ring crossing you (recharge held), on a node, both bells struck (a standing node over a seam). |
| `alien-magic-v2-moment-morrow.png` | **Gameplay moment, Morrow.** A mock flight frame at 3x with HUD: LOCK held on a Murmur trader, which cannot move while watched, a last-seen mark where it was, DOCK on the big button, a no-scan delivery. Beside it: look away and it burrows off; the scan pulse holds it mid-burrow; hold LOCK and dock. |
| `alien-magic-v2-quor-morrow.png` | Concept sheet (still, four frames, scanned) for the two first-slice peoples. Quor: small dotted strike rings, two for every big answer ring. Morrow: frames alternate watched (still) and not watched (it has moved; only the eyes show). |
| `alien-magic-v2-glubbi-pelagi-eidu.png` | Glubbi echoes now run ahead (the hull and a drifting rock); a Pelagi cloud sits over a rock it is right about, and falls apart in frame 4 when the ore is taken; an Eidu pair with one rock in two places. |
| `alien-magic-v2-klykk-ool.png` | Klykk (source now debt; owed beads redrawn a size up so they read at 1x, a v1 weak spot); Ool (source now cold; motes drift and stop from every direction so it no longer reads as rain, a v1 weak spot; a blast that went off long ago and has not finished, identical in every frame). |
| `alien-magic-v2-spread.png` | All eleven still poses at 2x, grouped slightly eldritch and out of left field, each with what it draws on. |

Unchanged from v1 and not redrawn: Varkuun, Nimbri, Thrum, Tessel (their looks already show the v2 rule; see `../alien-magic-*.png`). HUD marks in the moments are a pixel mock of the DOM HUD in its colours (teal hull bar, violet Arcshell bar with a pale crest, the heat ramp, FIRE as the big button, LOCK and SCAN as icons, two sigil buttons); the real HUD is not pixel text.

## The eleven

Each section: **draws on**, **kind**, what it **is**, what changed in the **look** (v1 holds the rest), a **human note** in the setting's voice (survey notes: dry, measured, baffled; the old poetry quoted only to be corrected), and **in play**: what it does, how the player reads it, how instruments chart it, how it fits, what it costs. The human notes are drafts: if any reach the player they get the full narrative pass first.

### Quor: the answer (Bell) · eldritch · first slice

- **Draws on:** humstone, worked whole. A Quor stone is never cut and never damped. Struck, it rings for ever, answering at **half the beat** of whatever struck it: hit it twice, it rings once, and goes on ringing once for every two. Where the answers of two stones cross, light stays. Human tuning (one stone, one pitch, clamped quiet) is the Quor method with the ringing stopped. The oldest stones answer a beat **before** they are struck.
- **Look:** v1's open rings and nodes, plus small dotted strike rings at the spires, two for each answer ring.
- **Human note:** "The old hymnals say Quor stones 'sing creation awake'. Survey struck one twice, as a test. It has answered once every four seconds since. The oldest stones answer a beat before they are struck; Survey files this as a timing error and does not reopen the file."
- **In play: the chord field.** Around a Quor bell-ship, rings sweep out from each bell on its own beat. Where two rings cross, a **node** holds for about 2 s.
  - Sit in a node: the Arcshell recharges 3x and Heat bleeds off.
  - Let a lone ring cross you outside a node: the Arcshell's recharge holds for a beat (the ring is tuning it to its own pitch).
  - Fights near a bell become movement between nodes. Spells spend the Arcshell, so a node is also where a caster refills.
  - **Strike the bell:** one shot sets a bell answering at half the beat (bigger, slower rings) for a while. Strike both bells in the Shoal and their rings meet over one fixed point: a **standing node**. Deep-scan it to find an uncharted humstone seam, then mine it.
  - The Tuning Fork and the Overtone already stand in the Shoal together, and Prism-Under-Rain flies a bell as a contact (`content/sectors.json`), so the place exists today.
- **Reads as:** lilac rings with gaps, far halves dark and behind; bright nodes; the HUD brackets the next node with its countdown.
- **Instruments chart it:** the beat (`BEAT 2:1`) and the next node a couple of seconds ahead (`NODE 2S`); they give up on pitch (`PITCH: OFF SCALE`). On the oldest stones: `ANSWER -1 BEAT`.
- **Fits:** flight combat (position), Arcshell, Heat, sigils, deep scan, mining; Quor standing (a Quor greets you by how your hull rings, so a hull rung in a node is a hull that greets well: the contact's hail can notice).
- **Cost: M.** A pure `chord` module in `src/domain` in the manner of `bands.ts` (ring radii are a function of the tick, nodes are geometry); a struck tick per bell (a tiny saved field); a recharge multiplier, a Heat bleed and a recharge hold in the systems step; a render layer and a HUD node mark; content fields on the bell landmarks. New system: **chord fields**.
- **Took from research:** time crystals (answering at twice the period); restraint in cosmic horror (one unexplained thing, the early answer).

### Morrow: between looks (Murmur) · left field · first slice

- **Draws on:** not humstone. **Not being watched.** Morrow magic runs on privacy. A Morrow thing can act only while nothing observes it. Watched, it holds perfectly still. Unwatched, it burrows through space and takes things away: starlight, outline, the ship itself. The eyes always stay.
- **Look:** v1's burrow (a hole cut in the starfield, its far wall lit), now with the rule: frames alternate watched (the ship holds) and not watched (it has moved on; only the eyes show).
- **Human note:** "Morrow ships are the only craft in the Reach that are faster when you are not looking at them. This has been confirmed many times, by people who were not looking. Survey's one photograph of a Morrow ship in motion shows a Morrow ship, holding still."
- **In play: between looks.** A Morrow ship moves only between looks. **Watching** means your LOCK is on it, or it is inside your active scan pulse while the pulse is live.
  - **Meeting a Morrow trader:** it is never where the map said. Hold LOCK and fly in; let the lock go and it burrows off, leaving a last-seen mark. DOCK while locked.
  - **Morrow wardens (later):** they close in only while unwatched. You can lock one at a time, and you fire on the one you lock, which is the one that holds still. With two or more, you choose who to watch.
  - **Discretion contracts:** Morrow pay extra for deliveries made without an active scan pulse in their sector. Deep-scanning a Morrow ship is rude and costs Morrow standing.
  - **Never lost:** the eyes always show, it burrows a bounded distance, and it always comes back within scanner range. A Morrow ship the player needs cannot be lost for good.
- **Reads as:** two lit eyes, always; a dark burrow with a lit far wall; a teal last-seen mark with a timer.
- **Instruments chart it:** the lock closes on almost nothing (`SIZE: 0`) and holds it (`LOCK: HELD STILL`); lost, it is `LAST SEEN 6S`. The pulse holds it for as long as the pulse lasts (`HELD 1S`).
- **Fits:** LOCK, FIRE (firing needs a lock), the scan pulse and deep scan, docking, contracts, Morrow standing.
- **Cost: M.** An `observed` rule (locked, or inside a live pulse); a burrow move for Morrow ships between looks; a last-seen marker on the HUD and map; a no-scan flag on a contract template; a standing hook. Content: a Morrow contact or trader to place (none is placed today). New system: **observation-gated movement**.
- **Took from research:** a puzzle built on observation, where a recorded look counts (games); silence as strategy (the dark-forest idea).

### Pelagi: the true thing (Cuttle) · left field

- **Draws on:** not humstone. **Truth.** Colour is speech, and a Pelagi sentence said strongly enough stays where it was said, as a cloud. It holds for as long as it is true and falls apart the moment it is not. Bluffs never survive (species card).
- **Look:** the cloud now sits over what it is about (in the sheet, a rock with ore in it) and falls apart when the ore is taken.
- **Human note:** "Pelagi colour clouds are the most reliable charts in the Reach and the hardest to read. Survey once paid a Pelagi to mark a field safe. The cloud came apart before the Pelagi had finished saying it."
- **In play: clouds that are true.** Pelagi leave clouds where something is so: ore here, danger here, a ship went down here.
  - Scan a cloud and the translator reads it; fluency adds detail (unfamiliar: something is here; fluent: what, where, how much).
  - A cloud falls apart the moment its sentence stops being true, so when one you are watching breaks up, something just changed: the ore was taken, the ambush moved, the wreck was towed.
  - Pelagi patrols ask in colour; a misdeclared hold is always caught (bluffs fail).
- **Reads as:** a patterned green, cream and blue cloud; scattering means false.
- **Instruments chart it:** the number fields come back as colours (v1), and the one thing the scanner can say is `CLOUD: TRUE`.
- **Fits:** scanner, languages (fluency ranks already exist), mining, encounters (an ambush tell), trade declarations, Pelagi standing.
- **Cost: S-M.** Clouds are markers tied to the state of something that already exists (a rock's ore, an encounter's position, a wreck); translations per fluency rank in content; a render layer. No new simulation.
- **Took from research:** environmental storytelling (lore in the world, read by scanning).

### Glubbi: the tank remembers ahead (Bloom) · eldritch

- **Draws on:** humstone dissolved in tank water. One memory shared between many, and the water remembers both ways: a Glubbi tank recalls what is about to happen about as clearly as what just did. The Glubbi do not see why this is worth mentioning.
- **Look:** the echo now runs **ahead** of the hull, and anything drifting near the tank casts one (in the sheet, a loose rock).
- **Human note:** "Glubbi readings arrive early and are always right. The Union spent eleven years trying to catch one being wrong. The Glubbi remembered every attempt before it was made, and were polite about it."
- **In play: early echoes.** Near a Glubbi tank (a Bloom landmark, a Glubbi escort), moving hazards show a broken outline of where they will be in 2 s: hazard bands, loose rocks drifting home, missiles in flight. A band crossing becomes readable a beat early. Glubbi escort contracts take a tank barge through a band sector, and its echoes make the run fair.
  - Now and then the echo shows your own ship a little ahead along its path. (It is your speed, extrapolated. The Glubbi say otherwise.)
- **Reads as:** a teal broken outline ahead of the thing, a bubble swelling off the tank at each echo.
- **Instruments chart it:** `ECHO +2S`, `ALWAYS RIGHT`.
- **Fits:** hazard bands (masterplan 5.1), loose rocks, missiles, escort contracts, Glubbi standing.
- **Cost: S-M.** Bands and loose rocks are pure functions of the tick, so their futures cost nothing to compute; a draw-only layer and a range check. Missiles are M. Enemy ships react to the player and are not proposed (L).
- **Took from research:** a mind that perceives a sequence whole (fiction).

### Klykk: the ledger (Vow) · left field

- **Draws on:** not humstone. **Debt.** A Klykk ship moves because something owes it motion. Every push, every warmth, every light is borrowed from somewhere and booked, in threes, and the whole ship always balances to zero. A Klykk hull carries humstone the way a ledger carries ink.
- **Look:** v1's three ledger rods; the owed bead is redrawn a size up so it reads at 1x.
- **Human note:** "Early traders wrote that the Klykk 'bargain with the void'. They keep accounts, and the accounts move the ship. Union auditors have reproduced the effect with a Klykk, a ledger and a borrowed thruster, and would rather not discuss it."
- **In play: the favour.** Near any Klykk ship or Klykk dock, a favour is on offer: Arcshell to full and Heat to zero at once (clearing the Heat padlock), or a tow out of the wilds. The ledger books it (`OWED 1`).
  - One open favour at a time.
  - The debt is called in by a ledger-call contract at a Klykk board (a delivery or an escort worth about the same). It never grows and never expires; refusing costs Klykk standing, nothing else. Exact, not mean.
  - Klykk boards price goods in threes that sum to the market: one cheap, one dear, one fair.
- **Reads as:** brass beads on the rods; a small brass bead by your Arcshell bar while you owe.
- **Instruments chart it:** `TUNING SUM 0%`, `OWED 2` (v1). The favour lands on your ship as `TUNING +100%` with the matching `-100%` booked elsewhere.
- **Fits:** Arcshell, Heat, rescue and tow, contracts, the market, Klykk standing.
- **Cost: S-M.** A saved ledger entry, one command, one contract template, a price rule on Klykk boards, a HUD bead. No new simulation.
- **Took from research:** one biological or social fact followed through honestly (Le Guin).

### Varkuun: the record (Palisade) · left field

- **Draws on:** humstone, grown into wounds. Humstone grows into a Varkuun plate where it was hurt and survived. A scar is a deed, and a deed is armour: a plate cannot be hurt the same way twice. A new Varkuun ship is soft. An old one is a résumé.
- **Look:** unchanged from v1 (carved, lit scars).
- **Human note:** "The Varkuun word for armour is also their word for career history. Union mining scanners read a veteran Varkuun hull as a rich humstone seam. The Varkuun read anyone who tries to mine one as a short career history."
- **In play: hit them where they have not been hurt.** In a fight with a Varkuun ship (duels, Varkuun contracts, a Palisade's guard), lit scars on a hull arc make that arc proof against guns: the shot pings off. Unscarred arcs take full damage. After the fight, the arc you hurt most grows a new scar, so a rematch is harder exactly where you hit last time (capped: never all arcs proof). Varkuun accept duels only from ships with a record of fights survived.
  - Mining scanners read a dormant Varkuun hull as ore. Deep-scan before you cut; cutting one costs Varkuun standing.
- **Reads as:** lit ochre scars mean proof; plain slate means soft; a ping and a spark on a proof hit.
- **Instruments chart it:** `READS AS ORE`, `HUMSTONE 40CR` (v1); on the target card, `ARC PROOF`.
- **Fits:** combat (hull arcs already exist), deep scan, mining, Varkuun standing.
- **Cost: M.** A proof flag per arc on Varkuun enemies, a saved scar list per named Varkuun ship, one damage rule, a scar overlay. New system: **earned armour**.
- **Took from research:** the familiar made strange through one consistent rule (New Weird).

### Tessel: the swap (on the Osprey) · left field

- **Draws on:** not humstone. **Place.** To the Tessel, space comes in parts, and equal parts can be exchanged. Tessel magic swaps one cube of space for another, contents included. The order of swaps around a Tessel site is never random and never repeats. Whether a swapped thing is the same thing has been an open question in Tesscript since before the Union.
- **Look:** unchanged from v1 (cyan cube frames, a swap, sometimes a copy).
- **Human note:** "Tessel yards repair a ship by swapping its damaged part for an equal part from somewhere else. Union insurers file this as a replacement. The Tessel have filed the insurers as an open question."
- **In play: swap cubes.** Around Tessel sites, marked cube pairs swap their contents on a schedule. Fly into a marked cube as it swaps and you come out at its partner: shortcuts, puzzle runs to sealed salvage, an exit from a bad fight (shots and enemies are swapped too). The schedule can be charted a few swaps ahead, never further. Tessel docks repair for free, by swap; the part comes back equal, and its history is gone.
- **Reads as:** cyan cube frames, near edges light; the partner cube blinks before a swap; a dotted line joins a pair.
- **Instruments chart it:** `NEXT SWAP 3S`, `PATTERN: NO REPEAT`, and v1's `SAME PART: YES` / `SAME PART: NO`.
- **Fits:** flight, combat, the Fold sigil's move (reuse it), salvage, a repair service.
- **Cost: M.** Cube pairs in content, a never-repeating schedule computed from the tick (a Fibonacci-word sequence: ordered, aperiodic, no saved state), a move effect like Fold, a render layer. New system: **swap cubes**.
- **Took from research:** quasicrystals (order that never repeats); impossible space as ordinary pieces glued the wrong way, used in small doses.

### Nimbri: the unfinished song (Rookery) · left field

- **Draws on:** not humstone. **The reply.** A Nimbri song works only when someone else finishes it. Every Nimbri ship and beacon sings a tune with one note left out, and the power comes from the answer. A lone Nimbri has a tune and no magic. An unanswered beacon is a disgrace.
- **Look:** unchanged from v1 (a flock of notes on the line of the tune, one gap).
- **Human note:** "Nimbri couriers run on replies. Their beacons have broadcast the same unfinished tune for six hundred years. A Union crew once answered one with a test tone. Relations took a decade to recover."
- **In play: finish the song.** In Nimbri sectors, each beacon's tune has a gap, and the missing note is held by another beacon. The active scan pulse hears it and pings the way to the answering beacon, like any signal. Fly there, take the note (it rides your hull for a while), bring it back, and the song closes: a **courier lane** opens between the two beacons, a current that speeds you along. Retuning broken beacons is Nimbri contract work; a Nimbri courier you escort is fast only while you stay within answering range.
- **Reads as:** a ring of cream notes with a gap; the answering beacon's ring shows the same gap, lit.
- **Instruments chart it:** at the singer `NOTE 12: NO READ`, at the answerer `NOTE 12` and a distance.
- **Fits:** scan pulse and pings, navigation, contracts (repair, escort), Nimbri standing.
- **Cost: M.** Beacons in content, a small saved set of closed songs, a lane current (band geometry reused), the ring render.
- **Took from research:** stigmergy (a trail that only works while renewed); call and response.

### Thrum: the vote (Verdant Sporelight) · eldritch

- **Draws on:** humstone dust, eaten and grown. The Thrum digest humstone dust and grow it into filament. The colony does nothing until it agrees, and agreeing is growing: filaments reach toward what the colony wants, every tip votes, and the network that grows is always the shortest one between the things it wants. It grows a little along routes you fly often.
- **Look:** unchanged from v1 (filaments, tips voting, a spore burst at the majority).
- **Human note:** "The growers' almanacs claimed the Thrum 'dream the roads between the stars'. They grow them, slowly, toward ore. Survey crews now follow Thrum filaments to the ore and leave a thank-you note. The colony takes about a week to vote on whether it was sincere."
- **In play: ask, then wait for the vote.** In Thrum fields, the rich deposits belong to the colony. Hail the Sporelight to ask; filaments grow out and seven tips vote over about 20 s, in plain view. The result follows your standing and what you carry (organics help). Yes: filaments light a route to the deposits and the colony shares (marked like scan pings). No: the tips go dark and the deposits crust over for this visit. Mining without asking seals the deposits and costs Thrum standing: consent matters.
- **Reads as:** green filaments; gold tips are yes, dark knots are not yet.
- **Instruments chart it:** `PITCH: PENDING`, `VOTE 4 OF 7` (v1).
- **Fits:** mining, scan pings, Thrum standing, survey contracts.
- **Cost: M.** A deterministic vote (standing, cargo, a seed), a deposit flag on rocks, the filament render. Growing along your routes is L and later.
- **Took from research:** slime mould networks (growth as computation); the honest caveat on fungal networks (and a model of poetry outrunning measurement).

### Eidu: both places (Thread) · eldritch

- **Draws on:** humstone, paired. Each partner carries a stone tuned to disagree with the other's, wound in its own ring. Where the rings cross, the thing happens, and it happens both ways. Between an Eidu pair, a thing can be in two places, both real, until the pair agree. They do not.
- **Look:** v1's two rings, plus one rock in two places, joined by a faint line.
- **Human note:** "Eidu navigation logs give two positions for every fix, both marked correct. Pilots who fly with the Eidu learn to aim between them. The ones who learn to aim at both are asked to file two reports."
- **In play: both places.** In the reach between an Eidu pair's hulls, a drifting rock is in two places at once. Mine it at either and it yields for both, then both are gone. Later, possibly: a hostile caught there is in two places, both firing, one hull bar (not proposed now).
- **Reads as:** two identical copies, a pale line between them, the ring crossings flashing.
- **Instruments chart it:** `ROCK AT 2 PLACES`, `BOTH VALID`.
- **Fits:** mining, deep scan, Eidu standing.
- **Cost: M** for rocks (a pair-zone flag, a second drawn position, a yield rule). **L** for enemies.
- **Took from research:** a body with more than one point of view (octopus); colony and individual blurred (siphonophores).

### Ool: the cold pocket (Jellyjar) · eldritch

- **Draws on:** not humstone. **Cold.** The colder a thing is, the slower its time runs, and the Ool live where it is coldest. They are in no hurry: the universe is cooling, and everything will be cheaper later. A Jellyjar sits in a pocket where time has thickened. What stops there stays stopped.
- **Look:** motes now drift in from every direction and stop near the ship (it no longer reads as rain); a blast that went off in the pocket long ago is still going off, the same in every frame.
- **Human note:** "The first Union contact team waited four days for the Ool to finish saying hello. The report calls this cordial. The Ool found the visit brief and rather intense."
- **In play: the cold pocket.** Around a Jellyjar, Heat drains four times as fast: a place to shed the padlock mid-fight. Inside, a wreck stopped mid-explosion long ago hangs where it broke; its fragments are salvage you can mine before the blast finishes, which it will not while it stays inside. Ool contracts open their delivery window late: early is rude, so the board pays only inside the window. Later, possibly: everything inside moves at half speed, you, shots and enemies alike (L).
- **Reads as:** slowing, stopping motes; frost ferns; a still blast.
- **Instruments chart it:** `PITCH 0.002HZ`, `PERIOD 3 DAYS` (v1); on the blast, `STOPPED 112 YEARS`.
- **Fits:** Heat, salvage, hazard zones, contracts.
- **Cost: S** for the Heat drain and the stopped wreck (a zone and content). **L** for half speed (a time scale inside the fixed 30 Hz flight and combat step).
- **Took from research:** tardigrade dormancy; the aestivation idea (waiting for a colder universe).

## The alien-built hulls humans fly (Atlas, Hearth, Manta, Osprey, Mothership)

As agreed: the violet Arcshell stone stays (the same shield colour on every ship you fly), and the human-style pieces give way to the yard's own magic, toned down, drawn at render time the R2b way (see v1 and `../alien-magic-yards.png`). **Suggested: looks only.** Flying an Atlas does not give you Klykk favours; the ship's stats and the Arcshell stay the only things your own ship's magic does. That keeps balance in one place and the alien rules out in the world, where the player meets them. (Question 6.)

## The first slice, ranked

1. **Quor: the chord field.** The place exists (the Tuning Fork and the Overtone in the Shoal), it ties straight into the Arcshell and Heat, and it is the best single demonstration of eldritch made playable. Build the shared piece with it: an **alien field** helper (a zone round a landmark that switches an effect on), which most of the others reuse.
2. **Morrow: between looks.** The most out of left field, and it teaches LOCK and the scan pulse something new. Needs a Morrow contact or trader placed in content.
3. **Pelagi: clouds that are true.** The cheapest strong idea; uses the languages system that already exists.
4. **Glubbi: early echoes** on bands and loose rocks (cheap, since their futures are known from the tick).
5. **Klykk: the favour** (a rescue valve, and a contract source).
6. **Varkuun: earned armour** (a weak-point fight with a memory).
7. **Tessel: swap cubes** (reuses the Fold move).
8. **Nimbri: finish the song** (beacons and lanes).
9. **Thrum: the vote** (consent mining).
10. **Eidu: both places**, rocks only.
11. **Ool: the cold pocket**, Heat drain and the stopped wreck first; half speed last, if ever.

Each is its own ticket and branch, with its own design note, tests and a QA capture. Every one keeps the playable build working: an alien field is off until its landmark is in range, and none blocks required progress (as the languages system already promises, nothing required is gated: these are rewards, shortcuts, hazards and options).

## Rules that hold all of it together

1. **One rule each, usable by the player.** The rule is charted; the reason is not. Only the deepest things (the oldest Quor stones, the Meridian Heart, the vaults) go truly off the charts.
2. **Never the human look**, as v1: no cut crystals in clasps, no closed symmetric job shapes, no magic violet or prism glint on alien magic. Each people uses its own ramp.
3. **The human Arcshell is the only violet** in an alien scene (it is your stone).
4. **Depth as for everything else**: far halves darker and behind; whole pixels; palette tones; light from the upper left.
5. **One effect per landmark**, readable at 1x, with a still pose under Reduce motion (the Morrow's still pose is watched: it holds).
6. **Never required, never lost.** No alien rule gates required progress, and no needed thing can be lost for good to one (the Morrow eyes; the Tessel pair always swaps back).
7. **Commands, not rendering.** Every effect is a pure rule in `src/domain` reached through validated commands and the tick; render and UI only draw it.

## Canon: what changes

| Where | Today | v2 | Change |
|---|---|---|---|
| Bible addendum §1 ("magic is humstone doing a job") | Humstone is the source of magic | Humstone is the source of human magic and most magic in the Reach; six peoples draw on something else | **Yes**: a line that not all magic is humstone |
| Addendum §2 and `depth-and-shapes.md` §7 (the unknowable edge) | Instruments fail only at the deep limits | Alien readings misbehave the same way every time, because instruments built for humstone read everything as humstone (charted strangeness) | **Yes, small** |
| Addendum §7 ("colour is pitch") | Any non-violet stone reads as badly tuned | Colour is pitch for cut stones only; alien colours are not tuning | **Yes, one line** |
| Addendum §6 (the Quor's teaching) | The Quor taught crystal tuning | Human tuning is the Quor method with the ringing stopped; a Quor stone answers at half the beat, for ever; the oldest answer early | **Yes, two lines**; fits "most Quor find the result slightly flat" |
| Species cards (`content/species.json`, `narrative/style/species-cards.md`) | Values and biology | One line each on what their magic draws on; nothing on the cards contradicts it (Morrow privacy, Pelagi bluffs fail, Klykk ledger, Nimbri out-of-tune beacon, Thrum consent, Eidu both right, Ool patience, Varkuun "do not mistake it for ore", Tessel repair vs replace, Glubbi shared memory, Quor resonance) | **Yes, additions only** |
| `landmark.tuning-fork` and `landmark.overtone` descriptions | "It still hums, a little flat"; "found the same note" | Fit the chord field as they stand | **No** |
| Plot, characters, numbers, ids, saves | | | **No change** |

## Revised canon lines (for the bible addendum; not written into it)

Drafts for the owner to read first; they go into the addendum through the narrative pass, as one short section.

1. Humstone is the source of human magic and of most magic in the Reach. Not all of it. Some peoples work with something else entirely.
2. Human instruments were built for humstone and read everything as humstone. That is why alien readings go wrong, and why they go wrong the same way every time. Humans have charted each rule. Nobody has charted the reason.
3. Colour is pitch for cut stones. Alien colours are not bad tuning; most are not tuning at all.
4. The Quor taught humans to tune humstone. Human tuning is the Quor method with the ringing stopped. A Quor stone, struck, answers at half the beat of what struck it, for ever. The oldest answer a beat before they are struck.
5. What each people draws on: the Klykk, debt; the Glubbi, humstone in their tank water, which remembers both ways; the Varkuun, humstone grown where they were hurt; the Ool, cold; the Nimbri, the reply; the Thrum, humstone dust, eaten and grown; the Quor, whole humstone; the Tessel, place; the Morrow, not being watched; the Pelagi, truth; the Eidu, paired stones that disagree.
6. Human records describe alien magic the way they describe anything: what it did, and what the gauge said. The old manuscripts' talk of alien "mysteries" is quoted only to be corrected.
7. No alien magic resolves the plot, and none of it makes anyone chosen.

## Words

Player-facing words here are drafts: HUD chips (`NODE 2S`, `RECHARGE X3`, `RECHARGE HELD`, `LOCK: HELD STILL`, `LAST SEEN 6S`, `HELD 1S`, `NO LOCK`, `DOCK`), objectives (`STRIKE BOTH BELLS`, `DELIVER: NO SCANS`), scan readouts and the human notes. None is content. Before any goes in, it gets the narrative pass (cards, budgets, the translator's voice where a scan names a people, no em dashes). The HUD keeps its agreed words: `Arcshell 60/60`, Heat, LOCK, FIRE, and the padlock alone for the Heat lockout.

## Weak spots

- **The Morrow at 1x is still the hardest read** (by design). The eyes and the burrow's lit far wall carry it; it needs a phone test before it is trusted.
- **The chord field is busy.** In the main frame the rings fill the screen; in a real fight they may compete with shots. The ring tones step down with distance, but the game may need fewer rings or a quieter far half. Needs a playtest.
- **Glubbi echoes are coolant teal**, the HUD's own instrument colour, so an echo can read as a HUD prediction (which, in a way, it is). Watch it; a Glubbi-only tone may be needed.
- **Quor strike rings** are faint at 1x; the struck-twice, rings-once rule reads in the scan text more than in the picture.
- **Varkuun, Nimbri, Thrum and Tessel are not redrawn**; their v1 looks fit the v2 rules, but none of their gameplay is pictured.
- **Gameplay frames are mocks.** The HUD is pixel text over a pixel scene, not the DOM HUD; distances and sizes are approximate; the Murmur is placed for the picture (no Morrow ship is in content today).
- **Costs are rough guesses**, made from reading the domain modules' headers, not from a spike.
- **Not seen in the running game**, and not on a phone. Nothing here went through `npm run art:review`.

## Questions for the owner

1. **Are these the right sources?** Five peoples work humstone in impossible ways (Quor struck once and never stopping, Glubbi dissolved and remembering ahead, Thrum eating it, Eidu pairing stones that disagree, Varkuun growing it into wounds), and six use something else entirely (Klykk debt, Ool cold, Nimbri the reply, Tessel place, Morrow not being watched, Pelagi truth). Suggested answer: yes.
2. **Is the spread right: five slightly eldritch (Quor, Glubbi, Thrum, Eidu, Ool) and six out of left field (Morrow, Klykk, Pelagi, Nimbri, Tessel, Varkuun)?** Suggested answer: yes.
3. **Is the first slice right: the Quor chord field first, then the Morrow between looks, then the Pelagi true clouds, with the shared alien field helper built alongside the Quor?** Suggested answer: yes.
4. **For the Morrow, what counts as watching them: your LOCK and your active scan pulse only, or also simply pointing your ship at them?** Suggested answer: LOCK and the scan pulse only. It is clear, it is a choice, and it keeps the rule off the stick.
5. **For the Klykk favour (Arcshell full and Heat zero now, or a tow), is this right: one open favour at a time, called in later by a contract of about the same worth, never growing, never expiring, refusing only costing Klykk standing?** Suggested answer: yes.
6. **Should the toned-down yard magic on the alien-built ships you fly (Atlas, Hearth, Manta, Osprey, Mothership) do anything in play, or stay looks only?** Suggested answer: looks only. The Arcshell and the ship's stats stay the only things your own ship's magic does.
7. **May the seven canon lines above go into the bible addendum as one short section, through the narrative pass, after you have read them?** Suggested answer: yes.
8. **The Ool's half-speed pocket is the most expensive idea. Should the Ool start with the Heat drain and the stopped wreck only?** Suggested answer: yes, and keep half speed as a later maybe.
9. **For the Varkuun, should a rematch really be harder where you hit last time, with a cap so a Varkuun ship is never proof on every side?** Suggested answer: yes, capped at all but one arc.
10. **Is "the oldest Quor stones answer a beat before they are struck" the right single unexplained thing for the Quor, with no explanation ever given?** Suggested answer: yes. It is the one eldritch touch in the first slice, and it stays a timing error in the Union's files.
