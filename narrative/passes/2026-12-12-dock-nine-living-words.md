# Writing pass: Dock Nine's living words, 2026-12-12 (candidate)

Ticket M7-WORLD-02, branch `m7-world-core`. The words of the first living-world pilot
(`docs/design/living-world/pilots/dock-nine.md`): the port board's notices and overheard talk, the in-flight radio
captions, the four berth hails, the old cargo cradle's description, the board's own labels, and PIP's Hollow-17 line
(clue M1). Where they live: `content/ambience.json` (talk, notices, radio), `content/sectors.json` (hails on
`berth.dock-nine.*`, `landmark.dock-nine.first-cradle`), `src/application/ambience.ts` (`PORT_BOARD_WORDS`),
`src/application/event-news.ts` (`HOLLOW_CLUE`), `src/ui/settings.ts` (`CHATTER_ROW`, the row's words).

## Architecture

- **Purpose:** Dock Nine was alive before the player came: people with shifts, kettles, favours and a tug to stay clear
  of. Almost all of it is layer C (character) and D (place history); nothing here is layer A. No mission, price,
  direction or warning lives in ambient text, so Ambient chatter Off loses nothing required.
- **The one required fact:** none, except M1's: "a reading came early; PIP thinks it is calibration" (layer B now, a
  thread for later chapters). Said once, by PIP, at the moment of the player's own act (the claim beacon).
- **Voices:** unnamed roles (dock worker, crane hand, repair tech, hauler pilot, traffic clerk, claims clerk, Klykk clerk,
  Klykk dock hand, Klykk trader, traffic control, tug, shuttle, hauler crew), the port's institutional voices (harbour
  office, claims office, Mutual desk, Belt Union, "Dock Nine traffic" for the hails), the approach buoy, and PIP. No named
  character speaks in ambient text (the loader refuses a named speaker); no new voice card was needed (roles are not
  characters; CANON_LEDGER C8: ambient channels are text). Brrk-of-Seven is mentioned once, true to his card ("a
  balanced ledger, and lunch"; "can't let a debt go unrecorded").
- **Context checked in data and code:** the tug really runs between The Long Arm and Breakwater Pier, shuttles between
  the bays and the gates (`src/render/station-traffic.ts`); berth names (`content/sectors.json`); the approach buoy's
  description ("counts every ship that passes, out loud, to nobody"); Ivo's drone loads on the market board
  (`dialogue.ivo.drone-bay`, `mission.ch2.more-hands`); the Hollow-17 crew fled into the deep belt (mission summary);
  Cinder Lane from the Shale Belt, one fuel cell, flag `unlock.cinder` (`gate.shale.cinder-lane`); the claim is
  north-east of the dock (site at 660, -500); the home claim's beacon is drawn on `Claimed`
  (`src/render/flight-scene.ts`); the core has humstone (`content/modules.json`: "the core's humstone"); PIP's calibration
  line at the buoys ("a semitone flat in transit") is the line M1 answers.
- **Box:** board cards wrap in the list column (phone and PC captures, Largest text too); radio lines 90 characters at
  most, one caption at a time; hails 120 characters, short form 34 (the chip).

## Lines

### Overheard (port board, one a visit)

| Id | Lines | Gate |
|---|---|---|
| late-shift | Dock worker: You on the late shift again? / Dock worker: Only until her exams are over. | public (World Bible DN-01, kept) |
| still-fits | Repair tech: I can replace it. There's a new one in the crate. / Hauler pilot: Fix it. The old one still fits. / Repair tech: Everything here still fits something. That's how the dock got built. | public (DN-02, made history) |
| kettle | Dock worker: Is the kettle working? / Crane hand: The one by the other counter is. / Dock worker: Which counter? / Crane hand: The one with the queue. | public (DN-03, extended) |
| buoy-counts | Traffic clerk: That approach buoy's counting out loud again. / Dock worker: Somebody should tell it nobody's listening. / Traffic clerk: It knows. It's counting for whoever switched it on. | public |
| ledger-open | Klykk clerk: Brrk-of-Seven is at lunch. Leave the ledger open, please. / Hauler pilot: Open? Anyone could write in it. / Klykk clerk: Yes. That is how he finds out who his friends are. | public |
| off-shift | Hauler pilot: Thanks for the hand. What do I owe you? / Klykk dock hand: Nothing. I am off shift. That was a favour. / Hauler pilot: Then I owe you a favour. / Klykk dock hand: …Good. Now we know each other. | public (Klykk pair A) |
| settled | Klykk trader: Paid in full. Stamped. We owe each other nothing. / Hauler pilot: Doesn't that bother a Klykk? / Klykk trader: Not this one. Some of us like our lunch without a ledger at the table. | public (Klykk pair B) |
| filing-went-through | Claims clerk: The old Hollow-17 filing finally went through. / Dock worker: The crew came back? / Claims clerk: No. Somebody else did the work. The crew's still running. | after Hollow-17, chapters 1-2 |
| drone-sales | Dock worker: Whose drone keeps selling on the market board? / Traffic clerk: The claim out north-east. The one nobody wanted. / Dock worker: Somebody wants it now. | after More Hands, chapter 2+ |
| made-a-hull | Hauler pilot: One of the new claims made its own hull. / Crane hand: Made it? Out of what? / Hauler pilot: Rock, mostly. And paperwork. | after Rock to Ship |

The Klykk pair (World Bible 4.1, one people, two people): the dock hand turns help into the start of a relationship; the
trader settles an account in full and likes it that way. Neither is "the Klykk view"; both are ordinary.

### Notices (port board, two a visit)

| Id | Title | Text | Posted by |
|---|---|---|---|
| service-lane | Port notice | Keep the service lane between the Long Arm and Breakwater Pier clear. The tug does not stop for opinions. | Harbour office |
| shift-swap | Shift swap | Two late shifts for one early. Sandwich included. Ask at Bay Two. | A dock worker |
| lost-token | Lost | A small brass favour token on a cord, near the market counter. Worth nothing to anyone else. Please hand it in at the Mutual desk. | Mutual desk |
| old-charts | Claims office | Charts dated before the rim reopened are kept for reference only. Ask the claims office for the current sheet. | Belt Union |
| cinder-lane | Lane office | Cinder Lane open to registered pilots, from the Shale Belt. One fuel cell a jump. Buy it before you queue. | Belt Union (after `unlock.cinder`) |

### Radio (in flight, Dock Nine sector)

| Id | Source | Lines |
|---|---|---|
| hold-short | Dock Nine traffic | Traffic control: Tug, hold short of the Long Arm. / Tug: Holding short. |
| cleared-bay-one | Dock Nine traffic | Traffic control: Shuttle off the Shale Gate, cleared for Bay One. / Shuttle: Bay One. Thanks, Nine. |
| nothing-wrong | Open channel | Hauler crew: I'll call when we're tied up. No, nothing's wrong. …I'll call. |
| buoy | Approach buoy | Approach buoy: Ship. Counted. Ship. Counted. |
| drone-inbound | Dock Nine traffic | Traffic control: Cargo drone off the north-east claim, cleared in. Somebody's rock is paying. (after More Hands, chapter 2+) |

### Berth hails (toast and log, once a visit)

| Berth | Text | Short |
|---|---|---|
| Bay One | Dock Nine traffic: “Bay One, door's up. The lamps on the left are the ones that work.” | Traffic: Bay One. Left lamps work. |
| Bay Two | Dock Nine traffic: “Bay Two. Mind the pallet on the apron. It has been there longer than I have.” | Traffic: Bay Two. Mind the pallet. |
| The Long Arm | Dock Nine traffic: “Long Arm, heavy berth. Take it slow. The arm is older than the dock, and it knows it.” | Traffic: Long Arm. Take it slow. |
| Breakwater Pier | Dock Nine traffic: “Breakwater Pier. The tug comes to you. Please do not help the tug.” | Traffic: Do not help the tug. |

### The old cargo cradle (landmark description)

"Dock Nine's first cargo cradle, towed clear when the dock outgrew it. Three adapters on its jaws, one per refit; the
newest is stamped Union Works. Haulers still leave pallets in it between shifts."

Old (the first cradle), transitional (the refits' adapters), current (Union Works; still used). No Meridian, no date.

### The board's words

PORT BOARD; OVERHEARD; "Overheard on the dock. Nothing you need to act on."; "Nothing posted today." Settings row:
"Ambient chatter" with Off / Fewer / Normal.

### PIP: clue M1 (voiced, `pipnews.hollow-clue`)

"Beacon is up.\nOne thing: the core's [[HUMSTONE]] went a semitone sharp about a second before the beacon came on.
Readings usually wait for what they read.\nCalibration still settling, probably… Logged."

Short (the toast chip): "PIP: an early reading · logged". Shown 3.2 s after "Claim registered. This rock is yours.",
once a save (the home claim is claimed once). It answers his own buoy line ("a semitone flat in transit"): a reading,
measured, put down to the calibration, logged. It never says magic, affinity, the captain, Meridian, Earth or anything
older; the spoiler test checks.

## Alternatives considered (bible V.0 item 8)

- **Where the clue sits:** the first mining cut at Hollow-17 (repeats; ties to a verb used a thousand times, and the
  Pass 1.1 rule "no ordinary activity needs to be a clue"), the survey stage's third face (no tool activates there), the
  claim beacon (chosen: one act, once, the player's own, and the World Bible's Hollow-17 card: "humstone anomaly
  precedes activation"; the beacon is drawn as it activates).
- **PIP's attribution:** "sensor fault" (closes the thread; AUTHOR_ONLY says the affinity is not a sensor fault), "no
  idea" (out of character: PIP always has a reading), "calibration still settling" (chosen: his own earlier line,
  honest, and leaves room).
- **Hail voice:** Mara (she reads the traffic board but is not traffic control; a named voice needs a voice render),
  each berth's own clerk (four new roles for four lines), one "Dock Nine traffic" controller (chosen).

## Diagnosis

**Jokes (listed before revising):**

1. still-fits: "Everything here still fits something. That's how the dock got built."
2. kettle: "The one with the queue."
3. ledger-open: "That is how he finds out who his friends are."
4. off-shift: "…Good. Now we know each other."
5. settled: "Some of us like our lunch without a ledger at the table."
6. made-a-hull: "Rock, mostly. And paperwork."
7. drone-sales: "Somebody wants it now." (warm, not a gag)
8. service-lane: "The tug does not stop for opinions."
9. shift-swap: "Sandwich included."
10. lost-token: "Worth nothing to anyone else."
11. radio buoy: "Ship. Counted. Ship. Counted."
12. nothing-wrong: "No, nothing's wrong. …I'll call."
13. drone-inbound: "Somebody's rock is paying."
14. Hails: the lamps that work; the pallet older than the controller's job; the arm that knows it; "Please do not help the tug."
15. Clue: "Readings usually wait for what they read." (PIP's mode: a reading where a feeling would go)

**Watchlist, with codes:**

- T23 (everyone wry the same way): risk across hails and notices. Held by plain lines with no joke at all
  (late-shift, hold-short, cleared-bay-one, old-charts, cinder-lane, filing-went-through) and by different humour
  modes: Klykk earnest declaratives (never in on the joke, per the species card), the harbour office's dry
  officialese, the dock workers' short practical replies, PIP's measurement.
- T17 (fake aphorism): still-fits's last line and PIP's "Readings usually wait for what they read." Kept: each is said
  by a character in a concrete situation and is about that thing (the dock's parts; a reading's timing), not about life.
- T08 (personification): the buoy that "knows" and the arm that "knows it". Kept: workers' idiom about machines, two
  in twenty-odd lines, both about objects the player can see.
- T22 (every question answered): kettle ("Which counter?" answered with a non-answer, the queue) and nothing-wrong
  (the other side of the call is never heard). Good as is.
- T01/T02: no em dashes (the loader refuses them in ambient text; the hails test checks). T04, T06, T29: none found.
- Tension from pauses (house voice 4a): ellipses only where someone hesitates (off-shift's "…Good", nothing-wrong's
  "…I'll call", PIP's "probably… Logged"). The PIP clip renders the pause.

## Surgical revision

- Clue: "the core went a semitone sharp" became "the core's [[HUMSTONE]] went a semitone sharp": CANON_LEDGER's M1 is
  a humstone reading, and the reference marks an item the player knows. Re-rendered.
- DN-02 ("I'd rather you fix it. It still fits.") was split between two speakers and given the history line that makes
  it Dock Nine's. DN-04 ("Please leave the marked service lane clear for maintenance") was made true to the traffic the
  player sees (the tug's lane between the Long Arm and Breakwater Pier). DN-05 named the tug and the Long Arm.
- Every other line kept as drafted. Jokes kept: all fifteen; added: all are new text; cut: none.

## Rubric (bible §15)

Attention fit 4 (never over play: board only docked, radio waits for a free moment, the clue after the claim toast);
momentum 4 (no box to close; the board is read or skipped); voice 3 (roles stay distinct, Klykk earnest, PIP measured;
unnamed roles cannot carry a full voice); human truth 4 (exams, kettles, a call home, a favour turned friendship);
economy 4 (2-4 short lines each); interactivity 3 (ambient by design; the cradle is found by flying); clarity 4 (each
line stands alone; OVERHEARD says it asks nothing); continuity 4 (every claim checked against data and code); delivery 3
(text first; PIP voiced; nobody has listened); distinctiveness 3 (the Klykk pair and the buoy are Dock Nine's own).
Mean 3.6, nothing under 3. Hard failures: none found (no missing information, no broken path, no spoiler, no wrong
speaker, no truncated text in the captures).

## Release check

- Ids, gates, mission and flag references validated by the loader; no `{tokens}`; one `[[HUMSTONE]]`, closed.
- Em dashes: none (loader and `tests/integration/dock-nine-life.test.ts`). Pages: no paged text (cards and captions).
- Spoiler scan over every shipped text: `tests/unit/spoiler-gates.test.ts` passes.
- Fit: phone 844x390 (Normal and Largest text) and PC 1280x720 captures in `docs/testing/evidence/m7-world-dock-nine/`.

## Pass checklist

- Load cards: done (PIP, Brrk-of-Seven, Klykk species notes via Brrk's card; house voice). No new named speaker, so no
  new card; ambient roles are unnamed (owner may still want role cards for recurring roles).
- Scene packet and context verified: done (list above).
- Purpose and layer A per scene: done (nothing required is ambient; M1's single fact).
- Jokes listed: done (15). Diagnosis with codes: done. Surgical revision with kept lines: done.
- Automated release check: done (loader, spoiler test, hails test, narrative content test).
- Ids and links untouched: done (only new ids; existing berths gained a `hail`).
- Per-scene rubric: done (as one batch; the lines are too small to score one by one).
- Fit in the real box: done (captures). Owner review: not yet (candidate).
