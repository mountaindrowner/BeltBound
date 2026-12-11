# Writing pass: Procession Watch and Farwatch Lab words, 2026-12-10 (draft, candidate)

Ticket M7-STATION-05, branch `m7-station-05`. Procession Watch and Farwatch Lab became ports (`docs/design/stations/station-looks-2026-12.md` §4.8 and §4.9). The words are: the berth names in content (UI), the words painted on the stations (art), and the hails. The hails are **drafts for the owner and are not in the game**: the owner signs off text before anything is wired, and a spoken line means a voice render later. All words here are candidate.

## Architecture

- **Berth names** (layer A): the card line and the DOCK reason say "Cleared for {berth}" (`stationCard`, `dockingWords` in `src/application/selectors.ts`), so the name is where the ship is going. Each port names its berths in its own register: the Watch's piers by number and its heavy places by the queue they keep; the Lab's cradles by number and its two odd berths by what they are.
- **Painted words** (layer B): 3x5 stencils in the art (`tools/art/procession-watch-port.ts`, `tools/art/farwatch-lab-port.ts`). Each station says its name once; the Watch numbers its piers at their roots and marks each pier with the Choir's flight sigil (a square stood on its point, a shape, not a word); the Lab paints QUIET APPROACH down its arm and the cradle numbers beside each cradle.
- **Hails** (layer C): one line when a berth is offered, 4 to 25 words. The player needs nothing from them to proceed (the card already names the berth). Their job: Rill sings the heading, Quill asks for quiet.
- **Cards loaded:** Rill and Dr. Lian Quill (`narrative/style/cards-reach.md`), the Nimbri species card (same file). Auntie Ool's card (`character-voices.md`) was read to keep the Watch's hail out of her mouth: Rill keeps the beacons, Ool reads routes.
- **Checked in content and code** (`content/sectors.json`, `src/render/ports/procession-watch.ts`, `src/render/ports/farwatch-lab.ts`):
  - the Watch's piers: 1 to 3 on the east side (north to south), 4 to 6 on the west (south to north); a ship berths nose to the pier's tip, where the clamp holds it;
  - First in Line and Second in Line lie down the south (procession) pier, one behind the other, heavies only; the procession's Choir craft come up from the south past them;
  - the Long Line is north-east, nose down to the north-east sac, on a tether from the bollard on its crown; capitals only;
  - the Lab's cradles: 1 and 2 west of the arm, 3 and 4 east; soft green pads close on the hull, no steel;
  - the Padded Bay is on the ring's south-east, a green padded strip where the heavy rests its nose;
  - the Standoff is south of the arm past the buoy, a capital broadside on the tether, nose west, so its engines point east, away from the hydrophones (west);
  - docking costs nothing (no fee in `src/domain/docking.ts`).

## Lines

### Berth names (content, shipped as candidate)

| Berth | Names | Why |
| --- | --- | --- |
| six short piers (S, M) | Pier 1 to Pier 6 | the paper's pier numbers, painted at each root |
| two heavy places on the procession pier (H) | First in Line, Second in Line | the Watch keeps a queue: a procession is a line of ships, and the name says where you stand in it |
| the capital tether (C) | The Long Line | from the paper; a line in both senses, the tether and the queue's end |
| four cradles on the arm (S, M) | Cradle 1 to Cradle 4 | from the paper; painted beside each cradle |
| the heavy berth on the ring (H) | Padded Bay | from the paper; what it is |
| the capital tether south of the arm (C) | The Standoff | from the paper; a quiet distance off |

### Painted words (art, candidate)

| Words | Where |
| --- | --- |
| PROCESSION / WATCH | the lantern hall's roof, two lines |
| 1, 2, 3 / 4, 5, 6 | each pier's root, beside the ring |
| (the flight sigil, no words) | a plate beside each pier's tip, and beside First in Line and Second in Line |
| FARWATCH | the habitat ring's north face |
| QUIET APPROACH | down the docking arm's spine, one letter under the next |
| 1, 2 / 3, 4 | beside each cradle on the arm |

### Hails (draft, not in the game)

Rill sings from the pier beacon. Sung lines are one musical line per text line (her card).

| When | Speaker | Line | Words |
| --- | --- | --- | --- |
| a pier (S, M) | Rill (sung) | (Sung, on the pier beacon.) / {berth}, slow, and nose to the tip, / the clamp does the holding, you just fly the ship. | 18 + berth |
| First in Line or Second in Line (H) | Rill (sung) | (Sung, on the pier beacon.) / South pier, slow, and keep to the line, / the ship in front, then you, and you're fine. | 22 |
| The Long Line (C) | Rill (sung) | (Sung, on the mast.) / Long Line, north-east, nose down to the sac, / we tie you on there, and we'll sing you back. | 21 |
| after any of them | Rill | That one's free. The catchy ones cost. | 7 |
| a cradle (S, M) | Dr. Lian Quill | Farwatch Lab. {berth}. Engines to idle, please. The hydrophones are listening, and so is the reef. | 15 + berth |
| Padded Bay (H) | Dr. Lian Quill | Farwatch Lab. Padded Bay, on the ring. Nose to the green strip, please. It is padded for the samples. You may also benefit. | 22 |
| The Standoff (C) | Dr. Lian Quill | Farwatch Lab. The Standoff, past the buoy. Broadside, please, engines away from the hydrophones. Capitals are loud. We have measured. | 20 |

Alternatives considered:
- Rill's pier line: "come in on the hum, the clamp's where you're from". Rhymes, says nothing the player can act on (T16). Rebuilt on the two facts that matter: nose to the tip, and the clamp holds you.
- The heavies: the paper's line is kept word for word for both places. "The ship in front" is the procession: Choir craft come up the south pier ahead of you, so it is true for First in Line as well.
- The Long Line: "Big ships get the slow verse" as the after line. Funny, but it is a second joke in one visit (her card: one hook per song). Kept the paper's "The catchy ones cost" as the one after line for every berth.
- Quill's bay line: "Padded for your sake and the samples'." Flat. "You may also benefit" is her understatement attached to an exact statement (card), and puts the samples first, which is her order.
- Quill's standoff line, first draft: "The reef has opinions about capitals." Cut: personification (T08), and it claims a reading she has not taken (T26). "We have measured" is exact and still dry.

## Diagnosis

- **Jokes:**
  - "The catchy ones cost" (Rill sells jingles; the paper's line). Kept word for word.
  - "you just fly the ship" (a beacon keeper telling a pilot the job is smaller than they think; showbusiness deflation). Added.
  - "and you're fine" (the paper's). Kept.
  - "and so is the reef" (Quill's "it has been studying us"; the paper's). Kept, with `{berth}` in place of "Cradle two".
  - "You may also benefit" (understatement). Added.
  - "Capitals are loud. We have measured." (exact, dry). Added.
- T04 (no "not X, but Y"), T06 (Rill's couplets rhyme by design, her sung register; Quill's lines do not mirror them), T08 (cut, above), T16 (cut, above), T23 (two humour modes: Rill deflates, Quill understates; one joke per line), T26 (cut, above), T33 (each name has a job, above).
- Rill's lines are short and contracted; Quill's are complete sentences with "please" and no contractions. Neither gushes.
- No em dashes. No soft-flag words.

## Checklist

- Cards loaded: done (Rill, Quill, Nimbri; Auntie Ool read).
- Scene packet and context checked against content and code: done (above).
- Purpose and layer per line: done.
- Jokes listed: done; kept 3 (the paper's), added 3, cut 2 (first drafts).
- Diagnosis with codes: done.
- Surgical revision: the paper's heavy and cradle lines kept word for word (`{berth}` for "Cradle two"); the rest are new.
- Release check: no `[[` references; `{berth}` is the only token; no em dashes; every line within 25 words. The hails are not in content, so no ids change.
- Fit in the real box: berth names on the station card in the evidence (`docs/testing/evidence/m7-station-05/`). The hails: not possible yet (not wired).
- Voice: not rendered (on hold until the owner signs off the text).
- Owner review: pending.
