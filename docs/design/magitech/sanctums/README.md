# Sigil sanctums (design proposal, candidate)

Status: **proposal with concept pictures, candidate.** Nothing in `src/`, `content/`, `art/recipes`, saves or the game atlas changed. Sigils are still sold at the Drift Freeport until the owner picks from this page. All art here is candidate until the owner approves it in `docs/production/ART_REVIEW.md`. Names are working names.

The owner, 2026-12-07:
> "I think sigils are bought in special sections. Maybe not even space stations, but maybe like bubbled meteoroids with technologically advanced integrated meteorites, but with like old wizard houses on it, or like a castle, and it's just space spinning. There's only one per sector or one per galaxy or whatever, something like that."

## In one paragraph

A **sanctum** is a small rock spinning slowly inside a bubble. On the rock stands an old wizard's building: a stone tower, a little castle, a crooked house. The wizards were the poets of the old days, the ones who wrote nine hundred pages about the song of the rock. Their reasons were nonsense. Some of their rocks turned out to be right anyway: they hold a pitch so steady that modern tuners use them as reference standards, the way a workshop keeps a standard metre. So the tuners took the houses over and bolted their instruments in: a steel gimbal ring round the rock with a scale on it, screens on the old stone, cables into the seams, and a bubble (an Arcshell the size of a house) to keep the dust out. A sigil can only be tuned true next to a reference, so sigils are sold here and nowhere else. Nobody can build a new reference, so there are only as many sanctums as the poets happened to get right.

## The pictures

Drawn by `sanctums.py` (Python 3 with Pillow, offline, deterministic; run `npm run art:compile` first, then `python3 -I docs/design/magitech/sanctums/sanctums.py . docs/design/magitech/sanctums`). Every pixel is a palette tone from `art/style/palette.json` (the script refuses to save anything else), hard alpha, whole pixels, light from the upper left. The Kestrel, the Freeport and the Glass Shoal sky layers are today's compiled candidate art, read only.

| File | What it shows |
|---|---|
| `sanctum-tower.png` | **The Ninth** (Glass Shoal, Drift): still and four spin frames at 1x beside the Kestrel, the still at 3x, the four frames at 2x. |
| `sanctum-castle.png` | **The Keep** (Ore Crown, Kepler): the same layout. |
| `sanctum-house.png` | **The Leaner** (Tail Field, Pale): the same layout. |
| `sanctum-{tower,castle,house}-1x.png`, `-frames-1x.png` | The still pose and the strip of frames at true size, transparent, for anyone who wants to drop them into a capture. |
| `sanctum-scale.png` | All three at 1x beside the Kestrel (40 x 48) and the Freeport as the game draws it (2x, 208 px), then all three at 2x. |
| `sanctum-docking-mock.png` | A phone frame (844 x 390, captured at 2x like `docs/testing/evidence`): the Kestrel easing into the Ninth's dock collar in the real Glass Shoal sky, the flight HUD, the lock brackets with an instrument readout, the keeper's hail and the DOCK button. |
| `sanctum-shop-mock.png` | Docked at the Ninth: the tuning room (drawn at 1x, shown at 2x), the four sigils with today's prices and text, Buy & fit, and three tabs: Sigils, Keeper, Undock. |

How the spin is drawn (and how the game could do it): the rock and its building are authored upright, like a ship facing north, as a small picture with a surface normal on every pixel. Each frame turns that picture in the screen plane and lights the turned normals from the upper left, so the house goes round while the light stays put. That is what the game's sprite-light pipeline already does for ships (`src/render/sprite-light.ts`, normals laid out by `tools/art/lib/sprite-light.ts`). The ring and the bubble are real 3D, drawn the `art/style/depth-and-shapes.md` way: projected with a slight perspective, the far half first, darker and broken, behind the rock, the near half on top, one prism glint on the bubble (ours).

## What a sanctum is made of

From the inside out, all of it inside one circle 176 px across (the bubble), about four Kestrels wide:

1. **The rock** (about 56 px): a lumpy meteoroid in its own system's rock (grey Shoal silicate, brown Ore Crown nickel, a chip of comet ice in the Tail Field), cratered, with **humstone veins** glowing violet in the seams. It turns once a minute, clockwise.
2. **The relic**: the old building, standing out of the rock and seen from the side. The game's camera looks straight down the spin axis, so a building standing out sideways from the rock really is seen side-on, and it sweeps round like a clock hand. It turns with the rock. Every relic is sunk into a heap of its rock so it sits in the stone, not on it.
3. **The refit**: what the tuners bolted on. Screens on scaffolds, brass gauges, a mast with a lamp, cables running down into the veins. The refit is always the UI's teal and steel, so it reads as tech looking at magic (`depth-and-shapes.md` §7).
4. **The gimbal ring** (156 px): a steel ring tilted most of the way out of the screen, with teal scale ticks on its near half and two bearings with violet emitter stones where it crosses the rock's plane. **It does not turn.** It is what holds the spin to its period. The relic's tip stays inside it at every angle.
5. **The bubble** (176 px): an Arcshell the size of a house. Lit rim at the upper left, a darker broken rim at the lower right, two faint seams on tilted great circles that drift slowly, the far seam broken and behind the rock. Ours, so it is violet with one prism glint. It is the one human-standard part every sanctum shares, whoever keeps it.
6. **The dock collar**: a steel arch set through the bottom of the bubble with two ochre lamps and a teal guide light. It does not turn either, so the player always docks at the same place.
7. **Life inside**: a few violet motes and loose stones from the old house on tilted orbits; on the far side they are a tone darker and pass behind the rock.

Under Reduce motion the rock holds its upright pose (the still), the seams and orbits stop, and the collar lamps stay lit.

## Why they exist and why they are rare: three framings

All three fit the 2026-12-07 tone: magic is measured engineering, old poetic talk is held in disdain, and the Chantry still use the poetic words in ceremony.

- **A. Reference rocks (recommended).** The old wizards chose their rocks by poetry ("the song of the stone", "the ninth resonance"). Most choices were wrong. A few rocks hold a pitch so steady that every tuning table in the Reach is set against them. A sigil is a stone tuned to a spell's exact pitch, and that can only be done next to a reference, like cutting a ruler next to the standard metre. The tuners kept the houses because taking one off changes the rock's mass, its spin and its pitch: the house is load-bearing for the measurement. Rarity is physics: nobody can make a reference, and the poets got only a handful right. This makes the disdain joke land: the poets were right by accident and wrong about why. It also explains two existing landmarks: the Quor bell-ships in the Glass Shoal (Tuning Fork, Overtone) "came looking for the same note", and the note is the Ninth's.
- **B. Licensed workshops.** The houses are relics bought at auction by tuning firms. Union and Helix licence rules allow one sigil works per system, and an old wizard's house already has a bubble, which saves the firm a building permit. Rarity is paperwork. Very Reach, and funny at Ore Crown, but it makes the sanctums ordinary.
- **C. Spin cutting.** A sigil is tuned on a rock that turns at an exact period. The old wizards spun their rocks "to hear the spheres"; the spin turned out to be the only useful part. The tuners added the gimbal ring to hold the period to the millisecond. Rarity is time: a rock with a house on it takes a century to settle to a steady spin. It gives the spin a job, which the owner's picture has ("it's just space spinning").

**Suggested:** A, with the spin from C as the visible part (the reference pitch is read at a fixed spin, so the ring holds the period). The instrument readout on the docking mock shows both: `PERIOD 61 s`, `PITCH 432 Hz`, `TUNING 100.0 %` (a reference reads 100 by definition).

## Who keeps them

One keeper per sanctum, each from a different people, so every visit feels different. Working names; no voice cards written yet (a card per keeper goes to the owner before lines are written in that voice).

| Sanctum | Keeper | Quirk | How they sell |
|---|---|---|---|
| **The Ninth** (tower) | **Held-Chord**, a Quor tuner | Greets every pilot by how their hull rings, and is usually right. Keeps the previous owner's nine hundred pages as a doorstop. | The basic stones, the first four. Quor sell the basics (owner, 2026-12-07). |
| **The Keep** (castle) | **Pell** (Belt Union) and **Dray** (Helix), on alternate shifts | The Keep stands on the line both companies filed on, so both keep it. They work alternate days and leave each other notes. Same prices, different forms. | Each company stocks its own sigils (optional rotation, below). |
| **The Leaner** (crooked house) | An **Ool** who moved in to watch the comet's ice go by | Long pauses are politeness; the advice is wrong, the routes are exact (species card). The house leans downwind. | Slow, patient sigils: Stillfield, Mend. |
| **Seventh Bell** (a chapel, not drawn yet) | A **Chantry** cantor | Chants the old poetic words before every sale, then the instruments read true to the percent, which annoys everyone. | Familiars and Ember, once the Chantry are in the game (their own ticket). |
| **The First House** (not drawn yet) | **Nobody** | The oldest. The till still takes credits; nobody knows who empties it. Its gauges run off the scale (the unknowable edge, kept for deep things). | One-of-a-kind sigils, one each, never restocked. |

## How many, and where

**Suggested: five working sanctums, at most one per system, none in the first two systems, plus one wreck.** One per sector (eighteen today) would make them ordinary; one per galaxy would make sigils a single trip. One per system at most keeps them a destination and spreads the sigils along the campaign. Anchor and Cinder have none: the player is still learning to mine and the cheapest sigil is 2,000 Cr.

| System (chapter) | Sector | Place (world units) | First found | Why here |
|---|---|---|---|---|
| Anchor (1) | none | | | Too early. |
| Cinder (2) | none | | | Too early; the Klykk could keep a ch2 sanctum if the owner wants sigils sooner (question 1). |
| **Drift (3)** | **Glass Shoal** | **(-700, -2200)** | Chapter 3, mission 3.2 ("A Ship Without a Captain") | The richest humstone in the Reach, and the Quor bell-ships already there came for its note. It sits about 180 from the straight line between the Shoal's only gate (-5200, -3400) and the Dazzle (4100, -1300), so a player towing the Dazzle passes right by it; 900 from the Dredger Clearwater, 2,500 from the Jackal's ambush (-3000, -1200). The Shoal is a dead end off the Freeport, so going there is a small pilgrimage. **The first sanctum the player finds.** |
| **Kepler (4)** | **Ore Crown** | **(1410, -1965)** | Chapter 4 | Exactly as far from the Union stake (500, -1440) as from the Helix stake (2040, -1120), about 1,050 each, and 1,380 north of the crown's claim site (1200, -600). The Keep was there before either filing, which is why both companies keep it. |
| **Pale (5)** | **Tail Field** | **(2400, 400)** | Chapter 5 | In the middle of the river of ice, away from every landmark; an Ool would choose the best seat for watching the tail go past. |
| **Nacre (6)** | **Nursery** | **(-1800, -1600)** | Chapter 6, once the Chantry are in | On the reef's edge, well away from the Cradle and the buoys. The Chantry's craft is real and their poetry is ceremony; the living reef is a fitting congregation. |
| Red Meridian (7) | Forge Graveyard (not built) | | Chapter 7 | **The Cracked One**: a sanctum the Red Wake burst open for its stones. A wreck landmark (salvage, a codex line, red overdriven veins), no shop. Shows what happens when a reference is forced off its pitch. |
| **Terminus (8)** | Archive (not built) | | Chapter 8 | **The First House**, the oldest, past the charts. |

How the player learns where one is: the sanctum gets an edge marker like a station (a square, or a hexagon for the ward job shape) once seen, and the 3.2 start effect can set a signal flag for it the way it already sets `seen.landmark.dazzle`, so it shows on the map and the edge of the screen from the first visit.

## Docking and buying (existing mechanics)

Nothing new is needed in the rules to dock or buy. A sanctum is a station entry in `content/sectors.json`.

- **Approach.** Fly to the dock collar at the bottom of the bubble. The bubble is solid (collision radius 88, the bubble's radius). Inside the dock radius (suggested 130: the bubble plus the collar plus a ship length) and slow, the context button turns to **DOCK**, exactly as at a station (`Dock` command, `src/domain/commands.ts`; the ship's dock pose from `src/render/flight-scene.ts`). The keeper's greeting arrives as the station's existing `hail` line. On docking, a ripple runs across the bubble where the ship passes through (the ward ripple, `src/render/ward-ripple.ts`, presentation only).
- **Docked screen.** Three tabs instead of the station's six: **Sigils** (the Workshop, showing only the ship's sigil sockets; Buy & fit and Install are today's commands), **Keeper** (the People tab, the keeper's conversation) and **Undock**. No Market, Hangar, Jobs or repairs: a sanctum is not a station.
- **What it sells.** `content/sigils.json` already has `shops: [{ station, sigils }]`; each sanctum is one entry. Moving the first four from the Freeport to the Ninth is one line.
- **Selling a sigil back** stays as it is for modules.
- **Saves.** Docked-at is a station id, so a sanctum needs no new save field and no schema bump. A save docked at the Freeport loads as before.

## Stock by sanctum

Prices stay as in `content/sigils.json`. Only the first four exist today, so the later sanctums open when their sigils are built; until then they would be empty.

| Sanctum | Stock (suggested) |
|---|---|
| The Ninth | Ripple ward 2,600, Arc chain 2,400, Sunseed 3,200, Fold 2,000 (the first four, moved from the Freeport) |
| The Keep | Union shift: Lode (aura), Grip (spell). Helix shift: Swift (aura), Arc chain. Both shifts: Fold. |
| The Leaner | Stillfield (spell), Mend (aura), Ripple ward |
| Seventh Bell | Ember (aura), the familiars (ward, gun, miner; `runes-and-spells.md` §3b) |
| The First House | One-of-a-kind sigils from the story, one each, never restocked |

**Optional rotation (the Keep only).** Which company's keeper is on shift could follow the game clock (for example, the shift changes every ten minutes of play, like the contract boards' refresh, `BOARD_REFRESH_TICKS` in `src/domain/contracts.ts`). It needs no saved state (it is worked out from the tick), but the shop check and the Workshop list would have to read it, which is a small `src/domain` change with tests. Suggested for later; the first build stocks both shifts every day.

## Words (candidate, through the narrative-writing skill)

Drafts for the owner, nothing applied. No em dashes. One reading per sentence at most (bible addendum §2).

| Where | Line | Words |
|---|---|---|
| The Ninth, hail (Held-Chord) | "Your hull rings low, a little flat at the stern. Come in. Mind the step." | 15 |
| The Ninth, at the bench | "All four stones are at pitch. The arc stone sits a clean fourth above your hull. Most humans cannot hear that. Most buy it anyway." | 25 |
| The Ninth, codex | "A poet built it, named it the Spire of the Ninth Resonance and wrote nine hundred pages on the song of the rock. The rock's pitch is on page one, in a margin, in someone else's hand. The tuners kept the rock, the house and one word of the name." | 49 |
| The Keep, hail (Pell, Union shift) | "Union shift. Helix sells the same stones tomorrow, same price, more forms." | 12 |
| The Keep, codex | "The house predates both filings by four centuries. Union and Helix each station a keeper here. They work alternate days and leave each other notes." | 25 |
| The Leaner, hail (the Ool) | "Ah… a visitor. Sit, dear. Watch the ice go by for a while… the stones will keep." | 17 |
| The Leaner, codex | "The poet who built it wrote that the house leans toward truth. It leans downwind." | 15 |

Pass checklist: cards loaded (Quor, Ool, Klykk species cards; house voice; bible addendum §2 and §2b); **keeper voice cards not written yet** (to the owner first, so these lines are samples, not final). Jokes listed and kept: "Mind the step" (the floor is a spinning rock), "Most buy it anyway", the pitch in a margin of page one, "one word of the name", "same price, more forms", the alternate-day notes, "It leans downwind". Diagnosis: watched T04 (the first bench draft ended "That is a reading, not advice", a not-X-but-Y; rebuilt), T06, T17, T27, T33 (each name has a job: the Ninth is its old name cut down, the Keep is what both companies agree to call it). Automated check: no em dashes in this folder. Budgets: hails 4-25 words, the bench line a routine exchange (10-40), codex pages 50 words or fewer. The Keep's codex does not repeat the sector's own eleven-years joke. Not done: voicing (voices are on hold), fit in the real boxes, owner review.

## Build cost and what it touches

**The first slice: the Ninth only, selling the four existing sigils.** About the size of a mid ticket (smaller than M7-SIGILS-01, which built the sigils themselves).

| Area | What changes | Size |
|---|---|---|
| Content | One station entry in `sector.drift.glass-shoal` (`kind: "sanctum"`, position, collision 88, dock 130, sprite, hail, empty market and hangar, no contracts); `content/sigils.json` `shops` moves the four to the Ninth; a neutral faction for keepers (or reuse one); the 3.2 start effect sets the sanctum's signal flag. | S |
| Domain | `StationDef` gains an optional `kind` (`station` or `sanctum`), validated in `src/content/load.ts`. No new command, no save bump: `Dock`, `Undock`, Buy & fit and Install are unchanged. (The Keep's shift rotation, if wanted later: a pure `onShift(tick)` and the shop check reading it, with tests.) | S |
| Application and UI | The station tabs filtered by kind (`STATION_TABS` in `src/ui/panels.ts`): Sigils, Keeper, Undock; the Workshop shows only sigil sockets and no repair at a sanctum; the hail. | S |
| Render | The relic drawn rotating at fine steps (64 or 128, not the ships' 32 headings) with the sprite-light normals; the ring, bubble, collar and orbiters drawn each frame as pooled near and far layers (the projection and near/far split already exist in `src/render/ward-ripple.ts` and `magic-shapes.ts`); the docking ripple; an edge marker shape; one still pose under Reduce motion; nothing allocated per frame. | M |
| Art | A body recipe per sanctum (rock and relic, about 120 x 120) through the recipe pipeline and the style gate, with provenance and expected hashes; the bubble and ring are render-time, not sprites. The interior picture: script-drawn like the mock (free) or a PixelLab batch like the other dock scenes (paid, needs the owner's budget). | M |
| Words | Name, hail, keeper card and conversation, codex, the Freeport broker's pointer line, through the narrative skill; voicing waits for the voices sign-off. | S |
| Sound | Reuse the glass chime for the collar and a low hum near the bubble. | S |
| Tests and evidence | Content validation for `kind`; a unit test for the tab filter; a pure test for the bubble projection; an integration test that docks at the Ninth and buys a sigil; a focused Playwright capture (phone and PC, Reduce motion). | S |

**Each further sanctum:** a station entry, a body recipe, a keeper card and words. Small, once its sigils exist. The Seventh Bell waits for the Chantry ticket; the First House and the Cracked One wait for their systems' sectors, which are not built yet.

## Weak spots

- **A side-view house in a top-down world.** It is honest geometry (the camera looks down the spin axis, so anything standing out sideways from the rock is seen from the side), but no other object in flight is drawn side-on. The owner should judge it in the docking mock before any recipe work.
- **Turning pixel art shimmers.** Nearest-neighbour rotation makes one-pixel windows and slits flicker at some angles (visible in the 15 s and 45 s frames). Mitigations: 64 steps, fewer one-pixel details, or pre-drawn frames (more atlas space).
- **The bubble is busy at 1x.** Rim, two seams, ring and ticks are a lot of lines round a small house. The seams could go, leaving the rim and the ring.
- **Empty shells.** Only the first four sigils exist. Building more than the Ninth now would make sanctums with nothing to sell.
- **Players who take the Jackal's terms** in 3.2 may never fly toward the Dazzle and pass the Ninth. The signal flag and edge marker cover it; a pointer line from the Freeport broker would too.
- **The keepers have no voice cards.** The sample lines are guesses at Held-Chord, Pell and the Ool until the cards are approved.
- **Mock details are approximations.** The HUD is redrawn by hand, the text uses DejaVu (the game's monospace fallback on Linux), and the shop mock says Arcshell where today's content still says Shield. Nothing here was checked in the running game or by the style gate.

## Questions for the owner

1. **How many sanctums, and where?** Suggested: five, at most one per system: the Glass Shoal in the Drift (found in chapter 3), Ore Crown in Kepler, the Tail Field in Pale, the Nursery in Nacre, the Archive at Terminus. None in Anchor or Cinder. Plus a wrecked one in Red Meridian with no shop.
2. **Why do they exist?** Suggested: framing A, reference rocks the old poets got right by accident, with the spin from C (the ring holds the spin so the pitch can be read).
3. **Which looks do you like?** Suggested: all three, each for its own system: the tower (the Ninth) in the Shoal, the castle (the Keep) at Ore Crown, the crooked house (the Leaner) in the Tail Field. The Chantry chapel and the First House get drawn when their time comes.
4. **Build only the Ninth now, and move the four sigils there from the Freeport?** Suggested: yes. The other sanctums open when their sigils are built.
5. **Does the Freeport stop selling sigils once the Ninth is open?** Suggested: yes, and the Freeport's broker points you to the Ninth.
6. **Docking: like a station, through a collar at the bottom of the bubble, with a docked screen of three tabs (Sigils, Keeper, Undock)?** Suggested: yes.
7. **The spin: the house turns flat on the screen about once a minute, the light stays at the upper left, and it holds still under Reduce motion?** Suggested: yes. A true tumble on other axes would need pre-drawn frames and is not worth it yet.
8. **Keepers: a Quor at the Ninth, a Union keeper and a Helix keeper on alternate shifts at the Keep, an Ool at the Leaner, the Chantry at the Nursery, nobody at the First House?** Suggested: yes; voice cards come to you before any lines are final.
9. **Should the Keep's stock change with whichever company is on shift?** Suggested: yes, but later; the first build sells both companies' stock all the time.
10. **The inside of a sanctum: drawn by script like the mock (free), or a PixelLab picture like the other dock scenes (paid, needs a budget from you)?** Suggested: drawn by script first.
11. **Names: the Ninth, the Keep, the Leaner, Seventh Bell, the First House and the Cracked One, as working names?** Suggested: keep them as working names.
12. **Should the player glimpse a sanctum before reaching one, as a far bubble in the Freeport's sky?** Suggested: yes; it is a cheap background picture.
