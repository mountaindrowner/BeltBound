# Writing pass: the station stamp's words, 2026-12-12 (candidate)

Ticket M7-PHYS-03-STAMP, branch `m7-phys-stamp`. The words on the rubber stamp that the station terminal presses onto a
sold good or a taken job (`docs/design/interactive-physicality-2026-12.md` §5 proposal 3). All in
`src/application/stamp-words.ts` (`STAMP_WORDS`, `stampClock`, `stampWords`). No other player-facing words were added:
the Undock lever keeps the button's label "Undock", and every button keeps its old label and accessible name.

## Architecture

- **Purpose:** a glance at the manifest says what went through: this good was sold, this job is yours. Layer A is
  already given by the credits, the hold count and the YOURS list; the stamp is the felt confirmation (layer B) and, at
  two ports, a little of the house (layer C).
- **Voice:** not a speaker. The stamp is the port's own rubber stamp, so it is the port's institutional voice in one
  word, in capitals as a stamp is cut. House voice: plain, concrete, no exclamation marks, no em dashes.
- **Context checked in data and code:** the docked station's `faction` in `content/sectors.json` (Dock Nine and Crown
  Watch: `faction.belt-union`; Foundry Exchange: `faction.klykk-mutual`; the rest use the plain stamp); the commands it
  marks (`Sell`, `SellAll`, `AcceptContract` in `src/domain/commands.ts`); the box: 60 px wide on every screen size, so
  a word is 7 letters at most (`tests/integration/stamp-lever.test.ts` checks it).
- **Cards read:** `narrative/style/house-voice.md`; `narrative/style/cards-factions.md` (Oriel Banda: "stamps and
  staples", the claims office; Sorrel Vane's stamps; Varga's stamp and coffee machine); `narrative/style/cards-klykk.md`
  and `narrative/style/species-cards.md` (Klykk: a debt is a relationship, owing and being owed is how Klykk are close).

## Lines

| Port | Sold | Job taken | Date line |
|---|---|---|---|
| Any port (the plain stamp) | SOLD | SIGNED | the ship's clock, `hh:mm` of play ("04:12") |
| Belt Union (Dock Nine, Crown Watch) | SOLD | FILED | the same |
| Klykk Mutual (Foundry Exchange) | SETTLED | OWED | the same |

"Dated" (the brief): there is no calendar in the game, so the stamp is dated by the ship's clock, hours and minutes of
play, read from `state.tick`. It reads like a time stamp on a receipt and needs no invented date system.

## Alternatives considered (bible V.0 item 8)

- **Job taken, plain stamp:** ACCEPTED (8 letters, too wide for the phone row; also just echoes the button), TAKEN (reads
  as "already taken by someone"), SIGNED (chosen: a contract is signed; the player did something, the port agrees).
- **Union:** FILED (chosen: the Union treats work like a claim with a charter section; Oriel's office stamps and files),
  LOGGED (Varga's customs word, Helix register; T23 risk of every clerk sounding the same), APPROVED (a judgement the
  Union did not make).
- **Klykk sale:** SETTLED (chosen: the ledger balances, which is what a Klykk sale is), PAID (true of any port), EVEN
  (too cryptic in one word).
- **Klykk job:** OWED (chosen: taking a Klykk job puts you in their debt, which to a Klykk is the start of being close; a
  custom touching an ordinary thing, not a named custom), BOUND (sounds like a curse), PLEDGED (8 letters).

## Diagnosis

- **Jokes:** OWED on a job you just took is the one joke: the Klykk stamp tells you what you are now (in their book),
  said straight. SETTLED is the same logic from the other side, not a joke on its own. FILED is a small, dry nod to the
  Union's paperwork. The plain stamp has none on purpose (T23).
- **Watchlist:** no em dashes (T01), no "not X, but Y" (T04), no flagged words, no recaps (T29). Each word is one
  concrete state of the row it sits on. No proper nouns invented (T33).
- **Risk:** OWED could read as "you owe money". The job's row shows the reward beside the ink and the job sits under
  YOURS, so the meaning is clear in place; if playtesters misread it, SIGNED is the fallback.

## Rubric (bible §15; one surface, so most items are short)

Attention fit 4 (one word where the eye already is, never in the way of the next tap); momentum 4 (no wait, no box to
close); voice 3 (the port's own stamp; two of nine ports have a house word); human truth N/A; economy 4 (one word and a
time); interactivity 4 (it answers the player's own press); clarity 3 (OWED needs its row to be read right); continuity
4 (factions as in the data and cards); delivery 3 (ink in the screen's gold, legible at phone size; no voice);
distinctiveness 3. Mean 3.6, nothing under 3.

## Release check

- Ids, tokens, choices: none touched (no content JSON; the words are code constants used only by the stamp).
- Fit: 7 letters at most, checked by test; seen at 844x390 and at 1280x720 and 1920x1080
  (`docs/testing/evidence/m7-phys-stamp/`).
- Screen readers: the ink is decoration (`aria-hidden`); nothing a screen reader says changed.

## Pass checklist

- Load cards: done (house voice, faction contacts, Klykk group, species cards).
- Scene packet and context verified: done (factions per station in `content/sectors.json`, the commands, the box size).
- Purpose and layer A: done.
- Jokes listed: done (one: OWED).
- Diagnosis with codes: done.
- Surgical revision with kept lines: done (ACCEPTED and LOGGED dropped in drafting, reasons above).
- Automated release check: done by `tests/integration/stamp-lever.test.ts` (capitals only, 2 to 7 letters, no dash).
- Fit in the real box: done (browser captures).
- Owner review: pending. Candidate words until the owner says otherwise.
