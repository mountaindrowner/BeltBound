# Writing pass: Cinder's living words, 2026-12-12 (candidate)

Ticket M7-WORLD-03, branch `m7-world-cinder`. The words of the second living-world pilot
(`docs/design/living-world/pilots/cinder.md`): the Foundry Exchange's port board (notices and overheard talk), radio
captions in the Foundry Exchange, the Ember Ring and the Slag Fields, two new landmark descriptions, and clue M2 (Tikk-of-
Two's line and PIP's answer). Where they live: `content/ambience.json` (`ambience.cinder.*`), `content/sectors.json`
(`landmark.foundry.old-grade-board`, `landmark.foundry.assay-mast`), `src/application/event-news.ts` (`CINDER_CLUE`).

## Architecture

- **Purpose:** Cinder is where things get made. The pilot shows a working port with shifts, grades, a mixed crew, old
  tools kept beside new ones, and two Klykk who disagree about favours, without any of it being about the player. Layer
  C (character) and D (place history) throughout; nothing is layer A. No mission, price, direction or warning lives in
  ambient text, so Ambient chatter Off loses nothing required.
- **The one required fact:** M2 (CANON_LEDGER §3), layer B now and a thread for chapter 3: "the Foundry's own gauges,
  calibrated by Klykk, saw the same early humstone reading as Hollow-17, and only with your ship there". Delivered
  once, directly (not by ambience): Tikk-of-Two says it at the close of the Ember Run; PIP connects it.
- **Voices:** unnamed roles (smelter hand, furnace operator, assay clerk, apprentice, Quor tuner, Klykk weigher, Klykk
  pod hand, Klykk tally clerk, hauler pilot, hauler crew, intake clerk, traffic, Hopper crew, furnace deck, tally clerk,
  miner, salvage crew), the port's institutional voices (crucible office, assay office, Klykk Mutual, a smelter hand's
  note), Tikk-of-Two (his card in `narrative/style/cards-klykk.md`) and PIP (his card). No new named speaker, so no new
  card. Klykk roles speak plainly: the translator has rendered Klykk speech as plain text since Brrk's first contact
  (Tikk's own dialogue does the same), and the translator's bracketed capitals stay where they already are (the
  Foundry's berth hails), so the translator stays a character with one job (skill: "one bracketed line at a time").
- **Context checked in data and code:** the Foundry Exchange is a Klykk Mutual port with a great crucible that pours on
  its own art every 14 s, a tally board that counts in threes on the core's south face, an ore conveyor on the east
  arm and the Hopper at its tip (`src/render/ports/foundry-exchange.ts`, `FOUNDRY_KIT`); the Hopper's hail weighs a
  rock "three times, once per arm" (`berth.foundry.hopper`); berths Pod 2-1 to 2-9 ("the pods"); the stores and
  contracts (`content/sectors.json`); Tikk keeps the crucible office (`dialogue.tikk.ember-run`); Tikk counts, never
  exclaims, measures Brrk against "the good column" (card); the Quor "first taught the Reach to tune humstone" and
  "believe the ring over anything you say" (`content/species.json`); the Ember Ring is "rich copper beside vents that
  will cook an unshielded hull" and the Slag Fields hold half-buried wrecks and a welded strongbox
  (`landmark.pyre`); drones are More Hands (`mission.ch2.more-hands`), the second captain Second Seat
  (`mission.ch2.second-seat`); M1's words (`HOLLOW_CLUE`: "the core's [[HUMSTONE]] went a semitone sharp about a second
  before the beacon came on … Calibration still settling, probably").
- **Box:** board cards wrap in the list column (phone and PC captures); radio lines 90 characters at most; landmark
  descriptions 200 characters at most (loader); the clue's toasts show their short form on the chip and the full
  words in the log.

## Lines

### Overheard (Foundry Exchange port board, one a visit)

| Id | Lines | Gate |
|---|---|---|
| extra-shift | Smelter hand: Are you taking the extra shift? / Furnace operator: Not this week. My sister's coming in. / Smelter hand: Then it's mine. Put it on the board. | public (Pass 1.1 bank, CI-01) |
| batch-label | Assay clerk: Batch four came back a grade under. / Furnace operator: Batch four is fine. It's the sample label that's wrong. / Assay clerk: Says who? / Furnace operator: The label on batch five. It has batch four's number on it. | public (Pass 1.1, CI-03) |
| meal-outside | Smelter hand: I'm taking my meal outside. / Klykk weigher: Outside is vacuum. / Smelter hand: The other room. You know what I mean. / Klykk weigher: I do. I wanted it on the record. | public (CI-04) |
| older-furnace | Furnace operator: I trained on the older furnace. / Apprentice: So did the newer furnace, apparently. | public (Pass 1.1, word for word) |
| reading-first | Apprentice: The gauge is wrong again. / Quor tuner: Show me the reading first. Then tell me what you think it means. / Apprentice: It means the gauge is wrong. / Quor tuner: That is what you think. I asked for the reading. | public (CI-07) |
| old-manual | Furnace operator: The old manual's in the drawer. / Apprentice: I used the new one. / Furnace operator: Good. Then leave the old one in the drawer. | public (CI-05) |
| bring-it-back | Klykk pod hand: Keep the pry bar until next shift. Bring it back yourself. / Hauler pilot: I can leave it at the stores desk. / Klykk pod hand: You can. Then it is a pry bar. Bring it back yourself, and it is a pry bar and a visit. | public (Klykk pair A) |
| half-a-shift | Smelter hand: Forget it. You'd cover for me too. / Klykk tally clerk: I would invoice you. Here is yours. Half a shift, at the posted rate. / Smelter hand: …You're serious. / Klykk tally clerk: I like you. That is why I want it settled. | public (Klykk pair B) |
| drones-somewhere | Hauler pilot: Some claim in Anchor has drones hauling for it now. No pilots. / Smelter hand: Do they eat? / Hauler pilot: No. / Smelter hand: Then they'll never want my shift. | after More Hands, chapter 2+ |
| second-line | Klykk tally clerk: Two hulls under one contractor's mark today. Two captains. / Furnace operator: Same contractor? / Klykk tally clerk: Same mark. The ledger needed a second line. I gave it one. | after Second Seat |

The Klykk pair is varied from Dock Nine's, not repeated. At Dock Nine a favour turns into friendship ("Now we know each
other") and a trader likes a settled account ("lunch without a ledger at the table"). At Cinder a loan is the start
of a relationship only if you bring it back yourself (the return is the point), and the strict Klykk settles because
the clerk likes the human: a settled account as respect, and a refusal of the idea that kindness always carries a debt
(World Bible 4.1's second Klykk). Neither is "the Klykk view".

### Notices (port board, two a visit)

| Id | Title | Text | Posted by |
|---|---|---|---|
| maintenance | Shift notice | Routine maintenance follows the current shift. Gloves at the stores desk: sets of three on the top shelf, pairs on the bottom. | Crucible office |
| grade-chart | Assay wall | The old grade chart stays up beside the new one. Its third column was wrong for years. Read both before you argue with a clerk. | Assay office |
| two-signs | Safety | Stand clear of the pour. Under it, the older sign still shows: Stand clear of the pour, the ladle, and the shift lead when the pour is late. | Klykk Mutual |
| shift-swap | Shift swap | My early for your late, any day this cycle. Ask at the tally board. Under it, in another hand: Taken. You owe me a late. I counted. | A smelter hand |
| calibration | Assay office | Our gauges are calibrated here, by hand, every third shift, against our own weights. Please do not help. | Assay office |

### Radio (in flight)

| Id | Sector | Source | Lines |
|---|---|---|---|
| batch-received | Foundry Exchange | Exchange intake | Intake clerk: Batch received. We'll have a grade for you after the test. / Hauler crew: After the test. Copy. |
| hopper | Foundry Exchange | Exchange traffic | Traffic: Hopper, rock on the claw. / Hopper crew: Weighing it. Once per arm. |
| tally | Foundry Exchange | Furnace deck | Furnace deck: Pour's down. Mark it. / Tally clerk: Marked. That makes a three. |
| kitchen | Foundry Exchange | Open channel | Hauler crew: Tell the kitchen we're on the lane. …Nicely. Tell them nicely. |
| second-hull | Foundry Exchange | Exchange traffic | Traffic: Second hull out of Anchor, same mark as the first. Cleared for the pods. / Tally clerk: Two hulls, one mark. Second line opened. (after Second Seat) |
| ember-heat | Ember Ring | Open channel | Miner: Copper's good out here. So's the heat. I'm leaving before either gets better. |
| strongboxes | Slag Fields | Open channel | Salvage crew: Every strongbox out here is welded shut. / Salvage crew: Then why do we keep finding them? / Salvage crew: Because they're welded shut. |

No radio line promises a time ("after the test", "on the lane"): Pass 1.1's "avoid false actual timers".

### Landmarks (descriptions, read on the target card and the map once charted)

- **Old grade board** (`landmark.foundry.old-grade-board`): "The exchange's first grade board, unbolted when the tally
  board went up. One column was painted wrong and corrected in red, the old marks left showing. Apprentices are still
  sent out to read it." Old (the first board), transitional (the correction kept), current (the tally board; still a
  teaching piece). World Bible 5.3's retired quality diagram.
- **Old assay mast** (`landmark.foundry.assay-mast`): "An assay mast from before the gauges: a Quor tuning fork that
  graded ore by its ring. A digital gauge was bolted on beside it later. Both still read every passing hauler, and the
  clerks log both." World Bible 5.3's old tuning tool beside a digital instrument. Quor craft, not Meridian.

### Clue M2 (toasts, then the saved message log; once a save)

When the player says "Klik-klik." to close the Ember Run (Tikk's `bye` node, reached once a save on either route):

1. 1.2 s later, text (comms toast; chip "Tikk: the gauge read early · filed"):
   Tikk-of-Two: "One more count.
   Three pours this cycle, my crucible's [[HUMSTONE]] gauge read a second before the metal moved. All three times, your
   ship was in my lane. The other pours: on time.
   I have filed it under favours. The stone owes me an explanation."
2. 5.6 s later, PIP, voiced (`pipnews.cinder-clue`; chip "PIP: second entry · logged"):
   "Hollow-17 did that too. Our core's [[HUMSTONE]] went sharp a second before the claim beacon came on. I called it
   calibration.
   Tikk's gauge is Klykk, calibrated by hand. Nothing to do with ours… and it saw the same second. Near us.
   Nothing is broken. I checked. Second entry, logged."

What it does: answers M1's question a little (it is not PIP's calibration: another people's instruments, calibrated
their own way, saw it) and sharpens it (it is near the player's ship). It stands alone for a save that never heard M1:
PIP says what happened at Hollow-17. No danger, no failure ("Nothing is broken"), no mechanic, no reward, no flag. It
never says magic, affinity, captain, Meridian or anything older (spoiler test). Tikk treats it as a curiosity filed in
his own system (a favour owed by the stone): a Klykk shrug in Tikk's counting voice.

## Alternatives considered (bible V.0 item 8)

- **Where the clue sits:** selling at the Foundry or delivering a rock to the Hopper (repeats; Pass 1.1: no ordinary
  activity needs to be a clue), Tikk's first meeting (too early: the gauges have seen nothing yet, and the conversation
  is busy with the contract), the Ember Run's completion toast (crowded: "Mission complete" and Mara's call land in the
  same seconds), Tikk's farewell as the conversation closes (chosen: both routes end there, once a save, at the
  crucible office, with the conversation over so the toasts and PIP's voice do not talk over Tikk).
- **Who says the Klykk half:** an unnamed assay clerk (a stranger knowing the player's ship is odd), the translator
  in capitals (its pomposity would make the moment a joke about the translator), Tikk (chosen: the ledger names him;
  he counts the crucible's pours; "the stone owes me an explanation" is his debt logic on a strange thing).
- **A new dialogue node for Tikk instead of a toast:** changes a mission conversation's flow and needs a new Tikk clip;
  the saved log would not keep it. Kept for the owner (question in the pilot card).
- **PIP's tone:** alarmed (wrong: no danger), dismissive (closes the thread), dry with one hesitation before "and it
  saw the same second" (chosen: house voice 4a; the pause is the only place PIP lets it matter).

## Diagnosis

**Jokes (listed before revising):**

1. extra-shift: none (plain on purpose).
2. batch-label: "It has batch four's number on it." (the label was wrong, proved by another label)
3. meal-outside: "Outside is vacuum." / "I wanted it on the record."
4. older-furnace: "So did the newer furnace, apparently."
5. reading-first: "That is what you think. I asked for the reading."
6. old-manual: "Then leave the old one in the drawer."
7. bring-it-back: "a pry bar and a visit"
8. half-a-shift: "I would invoice you." / "I like you. That is why I want it settled."
9. drones-somewhere: "Then they'll never want my shift."
10. second-line: "The ledger needed a second line. I gave it one."
11. maintenance: "sets of three on the top shelf, pairs on the bottom"
12. grade-chart: "Read both before you argue with a clerk."
13. two-signs: "and the shift lead when the pour is late"
14. shift-swap: "You owe me a late. I counted."
15. calibration: "Please do not help."
16. radio hopper: "Once per arm." (callback to the Hopper's hail)
17. radio tally: "That makes a three."
18. radio kitchen: "…Nicely. Tell them nicely."
19. radio ember-heat: "I'm leaving before either gets better."
20. radio strongboxes: "Because they're welded shut."
21. Clue, Tikk: "The stone owes me an explanation."
22. Clue, PIP: "Nothing is broken. I checked." (reassurance as a reading)

**Watchlist, with codes:**

- T23 (everyone wry the same way): the biggest risk in a batch this size. Held by plain lines with no joke (extra-
  shift, batch-received), and by distinct modes: Klykk exactness taken seriously (weigher, tally clerk, pod hand, Tikk),
  the Quor's insistence on the reading, the humans' short practical replies, the institutions' dry officialese, PIP's
  measurement.
- T22 (every question answered): "Says who?" is answered sideways (another label); "Same contractor?" answered with
  "Same mark"; "Then why do we keep finding them?" with the same fact again. Good.
- T17 (fake aphorism): "I like you. That is why I want it settled." Kept: it is a character's reason, in a concrete
  exchange about half a shift, and it is the point of the variation.
- T04 ("not X, but Y"): first draft of PIP had "Klykk calibration, not mine." Cut (below). None left.
- T26 (knowing what only the author knows): Tikk reports a count and files it; PIP reports two readings. Nobody
  explains why. Good.
- T30 (inflated stakes): none; "Nothing is broken" keeps the clue small.
- T01/T02: no em dashes (the loader refuses them in ambient text; the clue is checked by the narrative lint). Pauses
  (house voice 4a): "…You're serious", "…Nicely", PIP's "ours… and it saw". The PIP clip renders the pause.

## Surgical revision

- PIP, draft: "These are the Foundry's gauges. Klykk calibration, not mine… and they only did it with us docked."
  Fixed T04 and a false claim (the player is not always docked when the crucible pours): now "Tikk's gauge is Klykk,
  calibrated by hand. Nothing to do with ours… and it saw the same second. Near us."
- Tikk, draft: "Three pours, my crucible's gauge read a second early." The reading named no stone and "early" said
  nothing about what it read before; now "my crucible's [[HUMSTONE]] gauge read a second before the metal moved", the
  same shape as M1 (a reading before what it reads).
- Shift swap, draft: "Taken. Bring the sandwich." Sandwiches are Brrk's (Tikk's card) and Dock Nine's swap already has
  one; now "Taken. You owe me a late. I counted." (a human picking up Klykk counting at work).
- Every other line kept as drafted. Jokes kept: all 22; added: all are new text; cut: the sandwich (replaced).

## Rubric (bible §15)

Attention fit 4 (board only docked, radio waits for a free moment, the clue after the conversation closes); momentum 4
(nothing to dismiss; the clue's toasts are short chips); voice 3 (Tikk and PIP in card; unnamed roles carry less);
human truth 4 (a sister visiting, a meal, a borrowed pry bar, half a shift invoiced with affection); economy 4 (2-4
lines each; the clue under 50 words a speaker); interactivity 3 (ambient by design; two landmarks found by flying);
clarity 4 (each line stands alone; M2 stands alone without M1); continuity 4 (every claim checked against the port's
art, data and Tikk's card); delivery 3 (text first; PIP voiced, Whisper 8%; nobody has listened); distinctiveness 4
(counting in threes, the Hopper's arms, a Quor at the gauges: none of it would fit Dock Nine). Mean 3.7, nothing under
3. Hard failures: none found (no missing information, no broken path, no spoiler, no wrong speaker, no truncated text
in the captures).

## Release check

- Ids, gates, mission references validated by the loader; no `{tokens}`; `[[HUMSTONE]]` twice in the clue, closed.
- Em dashes: none. Pages: no paged text (cards, captions, toasts; each clue half under 50 words).
- Spoiler scan over every shipped text, Tikk's line included: `tests/unit/spoiler-gates.test.ts` passes, with a check
  of its own for M2.
- Fit: phone 844x390 and PC 1280x720 captures in `docs/testing/evidence/m7-world-cinder/`.

## Pass checklist

- Load cards: done (PIP, Tikk-of-Two, the translator, Klykk species card, Quor species text; house voice). No new named
  speaker, so no new card.
- Scene packet and context verified: done (list above).
- Purpose and layer A per scene: done (nothing required is ambient; M2's single fact delivered directly).
- Jokes listed: done (22). Diagnosis with codes: done. Surgical revision with kept lines: done.
- Automated release check: done (loader, spoiler test, `tests/integration/cinder-life.test.ts`, narrative lint).
- Ids and links untouched: done (only new ids; no dialogue, mission or berth changed).
- Per-scene rubric: done (as one batch).
- Fit in the real box: done (captures). Owner review: not yet (candidate).
