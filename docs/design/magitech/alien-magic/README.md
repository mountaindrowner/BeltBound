# Alien magic: a design proposal

Status: **proposal with concept pictures, candidate.** Nothing in `src/`, `content/`, `art/recipes`, saves or the game atlas changed. All art here is candidate until the owner approves it in `docs/production/ART_REVIEW.md`.

The owner, 2026-12-07:
> "Alien magic is very different. Very strange. Maybe slightly eldritch, or just totally out of left field. Completely irregular to what humans do."

## The idea in one paragraph

Humans **cut** humstone. They shape it to one pitch, clamp it in metal, and read it with gauges: a closed, symmetric job shape (cube, tetrahedron, hexagon, split circle), violet light, a prism glint, a number and a unit. The aliens never cut the stone. Each people works with humstone the way its own body and culture work: the Klykk **owe** it, the Glubbi **remember** it, the Varkuun **earn** it, the Ool **wait** for it, the Nimbri **sing** it, the Thrum **vote** on it, the Quor **ring** it whole, the Tessel **trade** it, the Morrow **subtract** it, the Pelagi **say** it, the Eidu **disagree** about it. So none of them draw crystals in clasps, hexagons or symmetry, and none of them look like each other.

**How it meets measured magic.** Human science has charted alien magic too, and what it has charted is that the gauges go wrong in the same way every time. A Klykk ship always reads zero. A Glubbi reading always arrives early. That is still a measurement, which keeps the setting's measured, technical voice, but it is a measurement of something humans do not understand. Only the deepest things (the Quor's oldest stones, the Meridian Heart, the vaults) go truly off the charts. Call it **charted strangeness**.

## The pictures

Made by `alien_magic.py` (Python 3 with Pillow, offline, deterministic; run `npm run art:compile` first, then `python3 -I docs/design/magitech/alien-magic/alien_magic.py . docs/design/magitech/alien-magic`). Every pixel is a palette tone (`art/style/palette.json`), hard alpha, whole pixels, light from the upper left; rings, filaments and loops pass behind the hull on their far side and are a tone darker there (`art/style/depth-and-shapes.md`). The hulls are today's compiled candidate sprites, read only.

| File | What it shows |
|---|---|
| `alien-magic-1-klykk-glubbi-varkuun-ool.png` | Per people: the still pose (what Reduce motion holds), four frames of the loop, and the pose scanned by human instruments. 1x strip on top, 3x below. |
| `alien-magic-2-nimbri-thrum-quor-tessel.png` | The same for Nimbri, Thrum, Quor and Tessel (the Tessel have no landmark, so they are shown on the Osprey). |
| `alien-magic-3-morrow-pelagi-eidu.png` | The same for Morrow, Pelagi and Eidu. |
| `alien-magic-vs-human.png` | Human measured magic (the Union Kestrel with a cut stone and a clean readout) beside every alien people under the same instruments, with a short table of the differences. |
| `alien-magic-1x.png` | All eleven stills at 1x and 2x on the game's space colour. |
| `alien-magic-yards.png` | The alien-built hulls humans fly (Atlas, Hearth, Manta, Osprey): today's R2 human stones beside the proposed change. |

Instrument marks are in the HUD's own teal and white, as `depth-and-shapes.md` §7 asks (tech looking at magic). Ochre text is the reading that misbehaves. The readouts use only pitch (Hz) and tuning (%), the two units the canon allows, plus plain counts, time and price.

## The eleven peoples

Each section: what the magic **is**, how it **looks** in flat pixels, how it **moves**, what **human instruments** read, and what it means for their **ships and landmarks**.

### Klykk: the ledger (Vow)

- **Is.** Power is owed, never owned. A Klykk ship moves because something owes it motion, and every push is a debt booked somewhere else on the hull. They count in threes, and the whole ship always balances to zero. It fits the card: a debt is a relationship.
- **Looks.** Beside each of the three members (fork, left arm, right arm) a dotted brass rod carries up to three beads. A lit bead is a small brass diamond; an owed bead is the same diamond, hollow and dark. The lit and owed beads always cancel out.
- **Moves.** Debts move between rods along a crooked three-legged route, never a straight line, and a bead lights where it lands. The core lamp beats in thirds.
- **Instruments.** Every member reads a tuning (+20%, -40%, +20%), and the sum always reads `TUNING SUM 0%`, with `OWED 2` underneath. The ship is powered and reads as nothing.
- **Ships.** The Vow is a debt made into a ship, so its ledger is the landmark. Klykk hulls should always show three counters, uneven, never all lit at once.

### Glubbi: the tank remembers (Bloom)

- **Is.** One memory shared between many. Glubbi magic is remembering: an effect does not happen, it is recalled. The tank fluid holds what the ship did, and it can do it again.
- **Looks.** Round bubbles bud off the tanks (teal ring, dark inside, a highlight pixel at the upper left), each holding a tiny picture of a ship. Behind the ship, a broken teal outline of the hull as it was a few seconds ago: an echo.
- **Moves.** A bubble swells out of the tank skin, drifts off, grows, and bursts into droplets. The moment it bursts, the echo is brightest; then it fades.
- **Instruments.** The reading is correct and early: `PITCH 220HZ`, `READ AT -4S`. The gauge logs the value before it was measured.
- **Ships.** Bloom and other Glubbi hulls trail a faint echo when they act. For a landmark, the echo can even be where the ship was years ago.

### Varkuun: the record (Palisade)

- **Is.** Power is earned. Varkuun plating carries humstone that grows in where the plate was hurt and survived; every scar is a deed, and the ship is as strong as its record. A new Varkuun ship is weak. Armour is a résumé.
- **Looks.** Carved scars across the slabs: a dark lip on the upper left, an ochre glow inside, a lit lip on the lower right. Unlit scars stay as dark cuts.
- **Moves.** The scars light one after another in the order they were earned, the newest hottest, older ones cooling to rust. The newest sheds small flakes of plate that hang off the hull.
- **Instruments.** Human mining scanners bracket the hull as ore: `READS AS ORE`, `HUMSTONE 40CR`. This is the same joke the species card already makes ("do not mistake it for ore"), now with a reason.
- **Ships.** The Palisade's record should be its story: a few scars lit means a young yard; many, a veteran. Never repaired, never symmetric.

### Ool: the held breath (Jellyjar)

- **Is.** Patience made physical. Ool magic is slowness: near an Ool ship, time thickens, and things take as long as they should. Hurrying is rude, so the magic refuses to hurry.
- **Looks.** Passing drift motes are long streaks far away; nearer the ship they shorten, cool from mist to ice, and stop as single frozen dots. Frost ferns (lopsided, branching, never hexagonal) grow from the ribbon tips. A thin mist shell rides the big sac.
- **Moves.** Barely. The shell breathes out one pixel and back; the ferns grow a little each frame; at the end some break off and hang where they were, because the ship has moved and the frost has not.
- **Instruments.** The gauge reads, then waits: `PITCH 0.002HZ`, `PERIOD 3 DAYS`. One breath takes three days. A long silence on the channel is politeness, not a fault.
- **Ships.** Ool hulls leave frost behind them; an Ool landmark sits in a pocket of stopped dust. They keep ice to look at.

### Nimbri: the unfinished song (Rookery)

- **Is.** A song that someone else has to finish. A Nimbri ship sings a tune with one note left out, and the magic works when the answer comes back from somewhere else (a beacon, another ship, the dark). An unanswered song is a small disgrace.
- **Looks.** A flock of cream notes, each with a feather tail, flying round the ship on the line of the tune: the ring rises and falls with the melody instead of staying round. The far side of the ring passes behind the wings, darker. One place in the ring is empty, marked by two dark ends.
- **Moves.** The flock flies round slowly. A single pale note comes in from far away toward the gap, and never quite arrives inside the loop.
- **Instruments.** `PITCH 11 NOTES`, `NOTE 12: NO READ`. The scanner can hear every note but the one that is not there.
- **Ships.** Every Nimbri hull carries a tune of its own. Two Nimbri ships near each other could answer each other's gaps (a nice later moment, not proposed for now).

### Thrum: the vote (Verdant Sporelight)

- **Is.** Consent. Thrum magic does nothing until the colony agrees. Filaments grow out toward what the colony wants done, and each tip votes. When most agree, it acts.
- **Looks.** Thin green filaments with gold seam pixels, wandering out from the branches toward a spot off the hull. Those that start on the far side pass behind the trunk, darker. Each tip is a vote: lit gold means yes, a dark knot means not yet.
- **Moves.** The filaments grow; tips light one by one; at the majority, a burst of spores goes off at the target. Then it starts again.
- **Instruments.** `PITCH: PENDING`, `VOTE 4 OF 7`. The minutes follow later.
- **Ships.** The Sporelight's filaments reach toward whatever it is doing. A Thrum hull that is arguing with itself is visibly slower to act.

### Quor: the chord (Bell)

- **Is.** The Quor taught humans to tune humstone, and what they taught was a simplification: one stone, one pitch. A Quor stone rings many pitches at once, and their ships are bells. Where the rings from different stones meet, light stays. Most Quor find human tuning slightly flat.
- **Looks.** Each spire and the tail ring their own open rings (each one has a gap that turns), tilted ellipses with the far half darker and broken behind the hull. Where rings from two spires cross, a bright node is left. The light inside the crystal body moves down through it in bands.
- **Moves.** Rings from four places at four rates, so they never line up. Nodes flicker where they meet.
- **Instruments.** The scale ring's ticks stop part way round. `PITCH: OFF SCALE`, `7 PITCHES AT ONCE`. This is the one people whose oldest stones are truly past the charts.
- **Ships.** The Bell is the clearest landmark of the lot. A Quor hull should ring back at the player's ship in its own rings (canon: a Quor greets you by how your hull rings).

### Tessel: the swap (shown on the Osprey)

- **Is.** Repair or replacement? Tessel magic trades space a cube at a time: a part here for an equal part there. Whether the ship is the same afterwards is a question the Tessel are still discussing.
- **Looks.** Two cyan wireframe cubes (near edges light, far edges dark and broken): one on a module, one out in empty space, joined by a dotted line.
- **Moves.** Marked, then swapped: the module sits out in space and the stars show through the hole in the hull. Then a new pair is marked, and once in a while the swap goes wrong and makes a copy instead.
- **Instruments.** `SAME PART: YES` and `SAME PART: NO`, both from one scan.
- **Ships.** No Tessel landmark yet. The Tessel cubes are frames for a swap, not the human cube job shape (flight); they are cyan, never violet (see question 9).

### Morrow: the burrow (Murmur)

- **Is.** Subtraction. Morrow magic takes things away: starlight, outline, sound, being noticed, the ship itself. Privacy as a force. They are burrowers, so it moves like a tunnel.
- **Looks.** A winding burrow through the starfield, empty of stars and dust, its far wall catching a little light on the lower right like a hole cut in space. Where it passes over the hull, the hull is gone. The two eye lights always stay.
- **Moves.** The burrow digs on at its head and closes behind; the ship goes missing in patches and comes back.
- **Instruments.** The bracket closes on empty space: `TUNING -40%`, `SIZE: 0`. A reading below zero, about something that is not there.
- **Ships.** The Murmur should be the hardest landmark to see, and only its eyes should be certain. Readability matters: the player must always be able to find a Morrow ship they need to dock with (see weak spots).

### Pelagi: the said thing (Cuttle)

- **Is.** Colour is speech, and Pelagi magic is speech said strongly enough to become a thing. A pattern on the mantle leaves the hull and hangs in space as a cloud, still saying it. It only works when it is true, so a bluff seldom survives.
- **Looks.** The mantle's chromatophore spots change pattern (stripes, rings, split, flash) in green, cream and blue. Off to the side, a cloud of the same colours repeats what the hull said a moment ago.
- **Moves.** Each frame a new pattern on the hull; the cloud shows the one before and drifts off, thinning. When the hull speaks, a thin stream of colour runs out to the cloud.
- **Instruments.** The number fields come back as colours: `TUNING:` a swatch, `PITCH:` a swatch. The instrument read it correctly; the answer is a colour.
- **Ships.** Pelagi hulls leave clouds of what they meant. A cloud could outlast the ship (a landmark that is only a sentence hanging in space is a nice later idea).

### Eidu: the two answers (Thread)

- **Is.** Two persons to a pair. Each partner's magic is its own ring, wound round its own hull at its own count, and they move in opposite directions. Where the two rings cross, the thing happens. When they disagree, both are right.
- **Looks.** A pale ring with two bulges round the big hull and a warm ring with three bulges round the small one, far halves darker and behind the hulls. Where they cross, a bright knot with a small flash. The magic rings are light, not the sprite's green ribbons.
- **Moves.** One ring slides down its hull while the other slides up its own; they cross in the gap between the hulls, flash, and pass.
- **Instruments.** Two readings, both marked good: `PITCH 300HZ OK`, `PITCH 410HZ OK`, `BOTH VALID`.
- **Ships.** Every Eidu craft has two of everything magical, never the same, never in step.

## The alien-built hulls humans fly (Atlas, Hearth, Manta, Osprey, Mothership)

R2 and R2b gave these five fairly human pieces: violet cut stones on the Atlas's joints, round stones in the Hearth's tanks, violet chromatophore spots on the Manta, square stones in the Osprey's and Mothership's sockets, and R2b pieces in the same style (joint stones, a round stone, a bead ring).

**Proposal** (`alien-magic-yards.png`):
- **Keep the shield stone human standard** (violet, in its collar). Every ship the player flies then shows the same shield colour on the HUD and the hull, and it reads as a licensed part fitted for the Reach market.
- **Take off the other human-style stones** and put on a small, tamed version of the yard's own magic as the one signature piece (the owner: one piece is enough). Atlas: three ledger rods instead of three joint stones. Hearth: memory bubbles from the side tanks instead of the floating stones. Manta: the spots go back to Pelagi colours and speak, with an occasional small cloud; the wave from R2b already fits and stays. Osprey and Mothership: an occasional module swap instead of the bead ring and square stones.
- **Built the R2b way**: drawn at render time as overlays, so sprite hashes, arcs and gun seats stay as they are; the stones that come off are a recipe edit (`magitech` block) and a hash update in that ticket.
- In the picture the removed stones are repainted in each yard's colours as a mock-up; the real change goes through the recipes and the style gate. The "today" column shows the R2 sprite; the R2b pieces are drawn at render time and are not in it. The Mothership is not drawn.

## Rules that hold all of it together

1. **Never the human look.** No cut crystals in clasps, no hexagons, no closed symmetric job shapes, no `magic-violet`, no prism glint, no `magic-red` or `magic-green` on alien magic. Each people uses its own ramp (the Quor their own `quor-violet`, which is pinker than ours).
2. **Each people unlike the others.** One idea each, one way of moving each: counting, recalling, earning, waiting, singing, voting, ringing, swapping, subtracting, saying, disagreeing.
3. **Depth as for everything else.** Rings, filaments and loops go behind the hull on their far side, darker and broken; light from the upper left; whole pixels; palette tones only.
4. **Charted strangeness on the gauges.** Every people's reading goes wrong the same way every time. Only the Quor's oldest stones are truly off the charts.
5. **One effect per hull, readable at 1x**, and a still pose that holds under Reduce motion.
6. **Presentation only.** No new rules, numbers or saves. Landmark hulls are wrecks and landmarks, not flown ships.

## Canon: what this needs and what it touches

Nothing here contradicts the species cards; each idea comes from a card. These are new canon lines that would need the owner's yes and a bible addendum entry later (through the narrative skill):

| Where | Today | This proposal | Change needed? |
|---|---|---|---|
| Bible addendum §1 ("magic is humstone doing a job") | Humstone is the source of magic | Humstone stays the source for everyone; aliens work it without cutting | **No**, if the owner agrees humstone is universal (question 1). **Yes**, if some peoples should use something else |
| `depth-and-shapes.md` §7 and addendum §2 (the unknowable edge is for deep things only) | Instruments fail only at the deep limits | Alien readings misbehave consistently, as a charted effect; true failure stays for the deep things | **Yes, small**: add "charted strangeness" to §7 (question 2) |
| Addendum §7 ("colour is pitch"; off-pitch stones lose the glint) | Any non-violet stone reads as badly tuned | Alien colours are not off-pitch: they are not tuned the human way at all | **Yes, one line**: the colour rule is about cut stones |
| Addendum §6 (the Quor's teaching) | The Quor taught crystal tuning | Human tuning is a simplification: one pitch per stone, where a Quor stone rings many | **Yes, one line**; fits "most Quor find the result slightly flat" |
| Varkuun card ("do not mistake it for ore") | A joke | Varkuun plates carry humstone grown in where they were hurt | **Yes, one line** of biology |
| R2 and R2b art for the Atlas, Hearth, Manta, Osprey, Mothership | Human-style stones | Shield stone kept; other stones replaced | Art ticket, if approved (question 4) |
| Human enemy rule ("enemy shapes leave one edge out") | Broken shapes mean enemy | Quor rings and the Nimbri ring have gaps | **No**, colour and context separate them; watch it (weak spots) |

No plot, character, rule, number or id changes.

## Words

The only words that would ever reach the player are the mock readouts on the sheets (short HUD chips: 1 to 4 words, readings only, pitch and tuning as the units, no em dashes). They are drafts for the owner, not content. If any go into the game they get the full narrative pass (cards, budgets, the translator's voice where a scan names a people) before content JSON changes.

## Weak spots

- **At 1x some read weakly:** the Morrow burrow (by design, but it must still be findable), the Pelagi cloud and spot patterns, the Klykk owed beads (hollow diamonds are faint), and the Ool slowing field (it can read as rain at a glance).
- **Gaps and broken rings** (Quor, Nimbri) sit close to the human rule that a missing edge means an enemy. Colour separates them today; keep an eye on it.
- **The Tessel cubes** are cubes, the human flight job shape, in a different colour and job.
- **The Ool's slowness and the Glubbi's echo** both play with time; they look different (frost and frozen motes against bubbles and an outline), but the ideas sit close together.
- **Mock-ups, not sprites.** Effects are drawn by a script over compiled sprites, not built in `src/render` or the recipe pipeline, and not put through `npm run art:review`. The removed stones on the yards sheet are a repaint, not a recipe change. The Mothership is not drawn.
- **Not seen in the running game**, and not on a phone.

## Questions for the owner

1. **Do all the alien peoples still draw their magic from humstone, just working it in their own way, or should some use something else entirely?** Suggested answer: humstone for everyone. The strangeness is in the method, which keeps the canon simple and keeps humstone the thing the economy runs on.
2. **Should human instruments go wrong on alien magic in a consistent, charted way ("always reads zero", "always arrives early"), keeping the truly unmeasurable for the Quor's oldest stones and the other deep things?** Suggested answer: yes. It keeps the world's measured voice and still makes the aliens feel beyond it.
3. **Which of the eleven do you like, and which should change?** Suggested answer: keep all eleven as the direction, and build the Quor Bell and the Morrow Murmur first: the Bell ties straight into the humstone story, and the Murmur is the most out of left field.
4. **For the alien-built ships you can fly (Atlas, Hearth, Manta, Osprey, Mothership), should the shield stone stay human violet while the other human-style stones come off and the yard's own magic becomes their one signature piece?** Suggested answer: yes. The shield reads the same on every ship you fly, and each yard still looks like its own people.
5. **Should alien magic always use each people's own colours, never our violet or the prism glint, with the Quor keeping their own lilac?** Suggested answer: yes.
6. **How strange should it get: slightly eldritch, or out of left field?** Suggested answer: mostly out of left field, with the eldritch kept for three: the Quor's oldest stones, the Morrow burrow and the Glubbi echo.
7. **May I add the new canon lines in the table above (humstone worked without cutting; charted strangeness; alien colours are not bad tuning; human tuning is a simplified Quor method; Varkuun scars carry humstone) to the bible addendum, through the narrative pass?** Suggested answer: yes, as one short section, shown to you before it is final.
8. **How strong should a landmark's magic be?** Suggested answer: one effect per landmark, as in the sheets, always moving (they are set pieces you fly past), with the still pose under Reduce motion.
9. **Are the Tessel cubes all right, given that the cube is our flight shape?** Suggested answer: yes. They are cyan frames for a swap, not a flight sign, and the Tessel are the grid people.
10. **Should alien magic do anything in play (for example a Pelagi cloud as a decoy, or a Varkuun hull fooling your mining scanner), or stay looks only?** Suggested answer: looks only for now. Gameplay would be new scope with its own design paper.
