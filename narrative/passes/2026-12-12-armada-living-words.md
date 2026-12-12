# Writing pass: the Broken Armada's living words, 2026-12-12 (candidate)

Ticket M7-WORLD-04, branch `m7-world-armada`. The words of the third living-world pilot
(`docs/design/living-world/pilots/broken-armada.md`): five sparse expedition radio captions, three evidence wrecks'
names and descriptions, and PIP's line when the Ninth Hour wakes (clue M3). Where they live: `content/ambience.json`
(radio), `content/sectors.json` (`landmark.armada.recurring-decimal`, `landmark.armada.carry-the-one`,
`landmark.armada.partial-sum`), `src/application/event-news.ts` (`ARMADA_CLUE`).

## Architecture

- **Purpose:** the Armada's identity is absence (Pass 1.1 §9.1 and §11.3: "silence is central"). Words are few and
  most minutes have none. What there is says two things: other people are here because the gate keys are (salvors,
  Kade's picket, an old Union marker), and the fleet stopped in an orderly way that a battle does not explain
  (Narrative Revision 0.2 Ch3: a route log asking for a destination that should not exist, correct readings beside an
  impossible navigation result, an orderly list that stops).
- **Layers:** radio and wrecks are C and D (place, history), optional, never required. M3 is layer B now (a thread):
  "the tender answered before it was asked; PIP's archive holds a partial match in a manuscript filed as mythology".
  Nothing here is layer A: the gate keys, objectives, rewards and Kade's three routes are untouched, and the mission's
  own messages still say what to do.
- **Required fact and where it lands:** M3, said once by PIP at the player's own act (the deep scan that wakes the Ninth
  Hour), on every route, voiced, kept in Journal > Messages. Not in the radio, not in a wreck (optional ambience never
  carries a required clue; CANON_LEDGER §3 rules).
- **Voices:** unnamed roles (salvager, salvage boss, Red Wake picket, Red Wake officer, recording) and PIP. No named
  character speaks in ambient text (the loader refuses one); no new voice card needed. Kade is referred to, not heard
  ("the captain wants the count"), true to his card ("keeps score of everything").
- **Context checked in data and code:**
  - The Armada has no station (no board, no overheard talk). Its contacts: Captain Kade only, present from
    `armada.kade` (3.3's start) until `kade.fight` (he takes out the Breaker); the picket line uses exactly those flags.
  - `credentials.offered` is set when 3.3 starts (Sorrel offers the credentials job) and never cleared: the expedition
    context the salvor lines wait for. Before it the Armada's radio is silent (tested).
  - The Graveyard marker's text: "It reads, in full: "Do not."" The radio plays the same two words once it is charted.
  - The threat note: "scavengers strip whatever they leave"; the description: "Everything is salvage to somebody".
    Other salvors on an open channel fit both.
  - Sprites: Combine hulls are drawn on Helix Forge frames (Sovereign Margin a dominion, Rounding Error a wasp), so the
    courier is a tern; the service tender is the Tessel drone tender (osprey), and says it is Tessel-built, like the
    carrier Quiet Arithmetic; the ore ark is a Union Works excavator frame (titan), as the factory ark is a forge-ark.
  - Vess Nine's manifest charts "every hull out there worth the fuel": the three evidence wrecks hold no salvage, so
    her deal does not chart them; they are found by flying (tested).
  - PIP's handshake card (fight and pay routes): "Meridian systems answer questions with questions. A deep scan is a
    very long question. The seals provide the answer." M3 uses his own model: the answer came before the question.
  - M1 (`HOLLOW_CLUE`): the core's humstone went sharp before the home claim's beacon came on. M3 links to it as "our
    core at the home rock" (the home claim's claimed name is "Home rock"), without repeating "calibration", which an
    old save past the claim never heard.
  - The bypass route completes the share stage and the handshake stage with one scan (`scan-dark`, then `handshake`);
    the fight and pay routes scan after the share. The handshake stage completes once on all three (tested).
- **Box:** radio captions 90 characters a line, one caption at a time; landmark descriptions 200 characters (the
  loader's limit); the clue's toast shows its short form ("PIP: the tender answered first · logged"), and the full
  text (495 characters, under the log's 600) in Journal > Messages and the voice.

## Lines

### Radio (in flight, Broken Armada; mostly quiet)

| Id | Source | Lines | Gate |
|---|---|---|---|
| still-counting | Open channel | Salvager: There's another hull behind that one. / Salvage boss: How many? / Salvager: Still counting. | `credentials.offered`, ch3+ (Pass 1.1 starter bank, kept word for word) |
| gap | Open channel | Salvager: There's a gap between those two hulls. / Salvage boss: Confirmed. I'm not going through it yet. | `credentials.offered`, ch3+ (BA-02, adapted) |
| tool-racks | Open channel | Salvager: Tool racks still full on this one. Someone went to work here once. | `credentials.offered`, ch3+ (BA-04, moved to a salvor) |
| picket | Red Wake channel | Red Wake picket: North picket. Nothing moving. / Red Wake officer: Log it anyway. The captain wants the count. | `armada.kade`, not `kade.fight`, ch3+ |
| marker | Union marker | Recording: Do not. | `seen.landmark.graveyard-marker`, ch3+ |

Cooldowns 45-60 minutes; three quarters of radio opportunities are quiet in this sector (`radioPace`); one caption in
five or six minutes at most on Normal, then silence once the cooldowns hold the pool.

### Evidence wrecks (charted by the passive scanner; target card and map)

| Name | Description |
|---|---|
| Courier Recurring Decimal | A Combine courier, whole and cold. Its route log asks the gate for one destination every eleven minutes, until the power ran out. No chart aboard lists that destination. Neither does yours. |
| Service tender Carry the One | A Tessel-built service tender, panel still lit. Drive, power, seals: every reading green, every one matching your scan. Beside them, the navigation fix reads "Arrived". It has not moved. |
| Ore ark Partial Sum | A Combine ore ark. Its berth list is ticked off at the lock, berth by berth, in order, two thirds of the way down. Then the ticks stop. The bunks below the last tick are still made. |

The names follow the Combine hulls' arithmetic (Sovereign Margin, Bountiful Remainder, Quiet Arithmetic, Long
Division, Rounding Error). No destination, place or person is named; no gun, battle or date; nothing says why.

### PIP: clue M3 (voiced, `pipnews.armada-clue`)

"Handshake logged. The Ninth Hour is awake.\nOne thing. Its answer is stamped before our scan reached it. Before it had
read a single seal. The answer first, then the question… like our core at the home rock.\nI compared its signal with my
archive. I have found a partial textual match. I would prefer a better explanation.\nA digitised manuscript, filed under
mythology. Older than the archive's dates for spaceflight.\nThe part that matches is accurate. I dislike the
implications of that sentence."

Short (toast chip): "PIP: the tender answered first · logged". Told 4.2 s after the batch's own news ("Incoming
transmission: Sorrel Vane. Tap COMMS." on the fight and pay routes; Kade's call first on the bypass), once a save.
It never quotes the manuscript, names who wrote it, gives an age in years or says human, magic, chosen or prophecy
(`tests/unit/spoiler-gates.test.ts` checks, and holds "manuscript" from chapter 3 to this line alone).

## Alternatives considered (bible V.0 item 8)

- **Where M3 sits:** PIP's handshake call (fight and pay routes only, so the bypass would miss it); Sorrel's handshake
  call (on every route, but it is her voice and her excitement, and a PIP page in her call changes an existing
  dialogue); a new transmission in the mission's stage effects (changes mission data); a news line on the handshake
  stage completing (chosen: every route, once by construction, the M1 pattern, no mission data touched, logged).
- **What the tender does:** reacts after the seals (no anomaly); refuses until the captain is aboard (a mechanic);
  answers before the scan reaches it and before it reads a seal (chosen: the same impossible order as M1, measurable,
  and ambiguous about why: the ship or its pilot).
- **The manuscript's line:** quote a phrase (OPEN, refused), describe its content ("it describes a tender") (too much),
  "the part that matches is accurate" (chosen: the owner's 0.3 sample, cut to the partial match, so nothing of the text
  is given).
- **Evidence form:** extend existing wreck descriptions (changes shipped text) or new non-salvage wrecks (chosen:
  nothing existing changes, nothing to strip, no cargo detour).

## Diagnosis

**Jokes (listed before revising):**

1. still-counting: "Still counting." (scale)
2. gap: "I'm not going through it yet." (caution)
3. picket: "Log it anyway. The captain wants the count." (Kade's ledger)
4. marker: "Do not." (callback to the marker)
5. Names: Recurring Decimal, Carry the One, Partial Sum (each is its own story's joke)
6. Courier: "Neither does yours."
7. M3: "I have found a partial textual match. I would prefer a better explanation." (World Bible BA-03, kept word for word)
8. M3: "I dislike the implications of that sentence." (Creative Directions 0.3 sample, kept word for word)

**Watchlist, with codes:**

- T23 (everyone wry the same way): the salvors are plain and practical, the picket is officious, the marker is two
  words, the wrecks are deadpan narration, PIP measures. tool-racks has no joke at all, on purpose.
- T16 (atmosphere without information): each wreck carries one concrete, checkable thing (a log entry, readings and a
  fix, a list) and stops; "whole and cold", "panel still lit" place it without mood words.
- T17 (fake aphorism): tool-racks' "Someone went to work here once." Kept: said about the racks in front of the salvor.
- T29 (recap): M3's "The answer first, then the question" restates the stamp in PIP's own model; kept, because it is
  the link to M1 that follows, and it is the line players will remember. Nothing else repeats.
- T26 (characters knowing what only the author knows): PIP says only what he measured and what his archive files;
  he does not say why. The wrecks say nothing about who crewed them.
- PIP's card, "Never: emotion words about himself": "I would prefer" and "I dislike" are preferences in his
  measurement register (his card's own sample: "I would like it to stop going down"), and both are the owner's words.
- T01/T02: no em dashes (loader; tests). T04, T06: none found ("answer first, then the question" is one clause, not a
  contrast). Soft-flag words: none.
- Tension from pauses (4a): one ellipsis, where PIP connects M3 to M1; short fragments after it. The clip renders the pause.
- Length (rules: "Not terse", pages of 50 words or fewer): the clue is a single news message, not paged; 84 words laid
  out with a new line per change of thought. Its toast is eight words.

## Surgical revision

- Wrecks: the first drafts ran past the loader's 200 characters; cut to the one checkable fact each, the joke kept
  ("Neither does yours"; "It has not moved"; "The bunks below the last tick are still made").
- Picket: "Nothing moving on the dark side" became "Nothing moving": the dark lane is the bypass route, and a picket
  watching it would suggest the route is watched (an untrue gameplay hint).
- M3: "I compared the handshake with my archive" became "its signal" (the word "handshake" three times in a row);
  "I said calibration then" was cut (an old save never heard M1 say so).
- Every other line kept as drafted. Jokes kept: all eight; added: all are new text; cut: none.

## Rubric (bible §15)

Attention fit 4 (radio rare and never over play; the clue after the mission's own news); momentum 4 (nothing to close;
the clue is a toast); voice 3 (roles distinct but thin by design; PIP in his register); human truth 3 (salvors counting,
a picket logging for a boss, tool racks); economy 4 (one to three short lines; wrecks one fact each); interactivity 3
(the wrecks are found by flying and read on the card); clarity 4 (each line stands alone; the clue says what was
measured); continuity 4 (every claim checked against data and code, listed above); delivery 3 (PIP voiced, 4.8% word
error by Whisper; nobody has listened); distinctiveness 4 (the quietest place in the game, with its own words).
Mean 3.6, nothing under 3. Hard failures: none found (no missing information, no broken path, no spoiler, no wrong
speaker, no truncated text in the captures).

## Release check

- Ids, gates and flags validated by the loader; no `{tokens}`; no `[[ ]]` marks.
- Em dashes: none. No paged text.
- Spoiler scan over every shipped text: `tests/unit/spoiler-gates.test.ts` passes, with "manuscript" held to the clue.
- Fit: phone 844x390 and PC 1280x720 captures in `docs/testing/evidence/m7-world-armada/`.

## Pass checklist

- Load cards: done (PIP, Captain Kade, house voice). No new named speaker, so no new card.
- Scene packet and context verified: done (list above).
- Purpose and layer A per scene: done (nothing required is ambient; M3's single fact, said directly).
- Jokes listed: done (8). Diagnosis with codes: done. Surgical revision with kept lines: done.
- Automated release check: done (loader, spoiler test, `tests/integration/armada-life.test.ts`, chapter 3 routes).
- Ids and links untouched: done (only new ids; no existing line, mission, objective or reward changed).
- Per-scene rubric: done (as one batch).
- Fit in the real box: done (captures). Owner review: not yet (candidate).
