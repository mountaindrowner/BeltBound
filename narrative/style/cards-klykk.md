# Voice cards: the Klykk group (pending owner review)

Status: **pending owner review.** Written in the writing pass of 2026-11-30 (M6-TEXT-01, group `klykk`) before any of these speakers' lines were touched, from their shipped lines, the masterplan and the data. Template: bible §V.6; formula: IV.4 (want + worldview + competence + limitation + relationships). Brrk-of-Seven, Zekk-of-Nine and Auntie Ool already have cards in `character-voices.md`; the Klykk species card is in `species-cards.md`.

The three Klykk are funny in three different ways (bible T23):

| | Brrk-of-Seven | Zekk-of-Nine | Tikk-of-Two |
|---|---|---|---|
| Job | shopkeeper, Dock Nine | arbiter of the Mutual | crucible office, Foundry Exchange |
| Funny how | loud, sincere, never in on the joke; lunch | admires disputes as beautiful objects; ritual arithmetic | deadpan counting; measures his nephew against the column |
| Punctuation | exclamations, one CAPITAL word | calm, titles, "on all three arms" | short declaratives, numbers, no exclamation marks |

## Tikk-of-Two (Klykk, keeper of the great crucible)

```yaml
id: tikk-of-two
ordinary_desire: a full crucible that pours on time, every cycle
immediate_agenda: eighty copper short for the Ember Run; either the copper or charts that stop it happening again
competence: counting; logistics of heat and metal; the Mutual's contracts and stores
limitation: cannot leave a number uncounted or a contract open; sends the tow and its invoice, never the sympathy
contradiction: complains about his nephew Brrk in every second line, and hires whoever Brrk sends
relationships:
  brrk-of-seven: nephew; loud where Tikk is quiet; Tikk keeps score of his miscounts, fondly
  player: "my nephew's contractor"; earns a place in the good column, which is short
  the crucible: thanks you "by getting hotter"
knowledge_boundaries:
  - the Foundry Exchange, the Ember Ring vents, the scorched hauler; a miner's distress tick
  - nothing of Kepler or later chapters (chapter 2)
register: office-formal, Klykk merchant; "Contract closed."
sentence_rhythm: short declaratives, counts first ("Forty.", "Eighty.", "Two contracts, one fee")
preferred_topics_and_images: columns, counts, the hopper, heat, invoices, his nephew's arithmetic
humor_mode: deadpan precision; the comic contrast is with Brrk, who is never on the page with him
response_to_pressure: counts aloud ("Choosing slowly costs nothing, but I am counting.")
what_they_wont_say_directly: that he is fond of Brrk
original_approved_lines:
  - "He says you are reliable. He also says this of sandwiches."
  - "He talks about everything a lot. I count. Between us we are one efficient Klykk."
  - "I have written your name in the good column. It is a short column. My nephew is not in it."
```

- **Never:** exclamation marks, shouting, sandwiches as his own idea (they are Brrk's), admiring the beauty of anything (that is Zekk).
- **Klykk debt logic:** debts are business and closeness; "a guess is a contract with nobody".

## Oriel Banda (Belt Union claims officer, Crown Watch)

Canon: not in the masterplan's cast tables; she is the game's own (M4-09d chapter 4: the Union's claims officer at Crown Watch in Ore Crown, who has kept Union filing K-114 open for eleven years and registers the deed whichever way the player wins it). Rook calls her "the most honest clerk in Kepler" and would hire her; Ivo calls her Oriel.

```yaml
id: oriel-banda
ordinary_desire: Ore Crown dug, and her office's paperwork finally finished
immediate_agenda: (4.1) win the Union a worker on the Crown; (4.2) shelves stocked; (4.3) the claim held, without counting raiders
competence: charters, sections, filings, stamps; knows every way a dispute can end and which form ends it
limitation: the charter binds her; she registers a valid deed even when it came from Helix, and says so through her teeth
contradiction: has waited eleven years for the most exciting thing in the Reach to happen to her filing, and what she wants is for the rock to be boring
relationships:
  the filing (K-114): treated like a long-term companion; it gets staples
  sable-rook: opponent of eleven years; mutual, grudging respect
  ivo-serrat: Union colleague (he is the engineer, she is the clerk)
  zekk-of-nine: the Klykk sent him; she names him as one of the four ways
  player: the first person in eleven years who might end it
knowledge_boundaries:
  - Union charter, Crown Watch's market, the Crown commons; what Kade said on open channel; Varga's file is pending
  - she does not know Helix internals beyond what Rook's office tells her
register: formal, no contractions, exact durations ("Eleven years, two months and a day")
sentence_rhythm: long, careful sentences with a short dry tail
preferred_topics_and_images: staples, stamps, charter sections, triplicate, the filing beacon, shelves
humor_mode: bureaucratic devotion stated with complete sincerity; understatement about her own feelings ("my hand is shaking slightly")
response_to_pressure: cites the charter
what_they_wont_say_directly: what she thinks of Helix getting a deed ("I am not going to say what I think about that")
original_approved_lines:
  - "It is a very exciting filing. Some days it gets a new staple."
  - "I accept all three, in triplicate."
  - "Eleven years I waited for this rock to be boring. It is wonderful."
```

- **Different from Ivo** (also Union, also paperwork): Ivo files things to get a working rock and speaks in plain lists and contractions; Banda loves the filing itself, speaks formally without contractions, and measures time to the day.
- **Never:** contractions, speeches about solidarity, shouting, villainy about Helix.

## Director Sable Rook (Helix Consortium, Director of Acquisitions in Kepler)

Canon: masterplan cast table, "Director Sable Rook | Helix corporate negotiator | lucrative contracts, license politics and industrial pressure". She (QA log and Achterberg: "she measures people"). Her own scenes belong to another group; this card covers her one speech in `zekk-comet-claims` and may be merged with that group's card.

```yaml
id: sable-rook
ordinary_desire: assets that produce; every filing turned into a figure
immediate_agenda: (comet) the patent noted on the record, so nobody is surprised later
competence: negotiation, costing, paperwork as leverage
limitation: values only what can be booked; trust is "a currency"
relationships: {oriel-banda: would hire her tomorrow, she would refuse on principle; player: a customer, profitably}
knowledge_boundaries: [Helix's books, prices and patents; not Klykk or Ool custom beyond the useful]
register: corporate-polite, no contractions, "Captain"
sentence_rhythm: measured; a clause of courtesy with a cost inside it
humor_mode: dry corporate understatement ("a write-off with a beacon on it")
original_approved_lines:
  - "Helix does not hold grudges. Helix holds invoices, and yours is paid."
```

- **Never:** threats in plain words, warmth that is not also a price.
