# Ambient content format (`content/ambience.json`)

Ticket M7-WORLD-02. The format every location shares for ambient life: overheard talk and notices at a station, radio
traffic in a sector, and a sector's signature sound. Presentation only: the simulation never reads it, nothing in it
changes the economy, missions, rewards or the save (schema 35 unchanged). Loaded and validated by
`src/content/ambience.ts` (through `src/content/load.ts`); picked by the pure selector `src/application/ambience.ts`.

## An entry

```json
{
  "id": "ambience.dock-nine.drone-sales",
  "kind": "overheard",
  "location": "station.anchor.dock-nine",
  "lines": [
    { "role": "dock worker", "text": "Whose drone keeps selling on the market board?" },
    { "role": "traffic clerk", "text": "The claim out north-east. The one nobody wanted." },
    { "role": "dock worker", "text": "Somebody wants it now." }
  ],
  "gate": { "missions": ["mission.ch2.more-hands"], "minChapter": 2 },
  "weight": 2,
  "note": "State variant, chapter 2+: the regulars notice the player's operation in passing."
}
```

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | `ambience.<place>.<name>`, unique, never reused. |
| `kind` | yes | `overheard` (1-4 lines, 120 characters each), `notice` (1 line, 200), `radio` (1-3 lines, 90). |
| `location` | yes | A station id for `overheard` and `notice` (heard docked); a sector id for `radio` (heard in flight). |
| `title` | notices only | The notice's heading ("Port notice", "Shift swap"), up to 30 characters. |
| `source` | radio only | The caption's source label ("Dock Nine traffic", "Open channel"), up to 30 characters. |
| `lines[].role` | yes | Who speaks, as a role in words ("dock worker", "Klykk clerk"). Never a name: the loader refuses any named speaker from the dialogues. For a notice, who posted it. |
| `lines[].text` | yes | One plain line: no em or en dashes, no `[[REFERENCE]]` marks, no line breaks. |
| `gate` | no | `missions` and `flags` all required; `notMissions` and `notFlags` all forbidden; `minChapter` (default 1) and `maxChapter` (default none). |
| `spoiler` | no | `public` (default), `specialist`, `contested`, `rumour` or `author-only`. |
| `reveal` | above public | `{ "chapter": n }`, `{ "mission": id }` or `{ "flag": key }`: what reveals it. The entry's own gate must hold it (a chapter reveal needs `minChapter` at least that; a mission or flag reveal needs it in the gate). `public` entries name none. |
| `weight` | no | 1-10 (default 1): its share in a pick. |
| `cooldownSeconds` | no | 0-7200 (default 600): game seconds before it may come back. 0: it may repeat at any time and stays out of the recent ring (a notice that stays posted). |
| `oncePerVisit` | no | Default true for talk and notices (a dock visit), false for radio (a sector stay is long; cooldowns space it). |
| `note` | no | Authoring note: where the line comes from, what it checks. Never shown. |

## A sector's signature sound

```json
{ "sector": "sector.anchor.dock-nine", "cues": ["ambient.latch", "ambient.cargo-motor", "ambient.vent-sigh"], "gapSeconds": [14, 40], "level": 0.55 }
```

One pool per sector: 1-8 cues named `ambient.<name>` that exist in `content/audio.json` in the `ambience` volume group
(two seconds at most; `tests/unit/ambience.test.ts` checks), a random gap of `gapSeconds` between them (4-600), and a
level within the Ambience volume. One cue at a time, only in open flight: never docked, paused, in a conversation or
near a fight (`AudioDirector.onFrame`). A sector without a pool is silent.

## A sector's radio pace (M7-WORLD-04)

```json
{ "sector": "sector.drift.broken-armada", "quietShare": 3 }
```

Optional, top-level `radioPace`: silence's share at each radio opportunity in that sector, against the eligible lines'
weights summed (1-9; default 1, quiet about half the time). The Broken Armada sets 3 (three quarters quiet): a quiet
place keeps its silence without fewer opportunities or different timers. The loader refuses an unknown sector, a sector
paced twice, or a sector with no radio lines to pace.

## Validation (the loader refuses, naming the entry)

Duplicate ids; a place that does not exist or does not fit the kind; line counts and lengths per kind; em or en dashes,
reference marks or line breaks in text; a named speaker as a role; a notice without its title, radio without its
source, or either field on another kind; unknown missions; flags no content or game rule sets (content effects,
requirements and place gates, the domain's own `did.*` flags, `seen.|scanned.|salvaged.|recovered.|signal.<landmark>`
for real landmarks, `visited.<sector>`, `dialogue.done.<dialogue>`); `maxChapter` before `minChapter`; a gate that both
requires and forbids the same thing; a spoiler tier without a reveal, a reveal its gate does not hold, or a public entry
naming one. Sound pools: unknown sector, two pools for one sector, a cue named twice, `gapSeconds` out of order.

## How it is picked (`src/application/ambience.ts`)

- **Eligible:** the gate holds and, above `public`, the reveal holds too (a spoiler-tier line is never picked early,
  whatever its weight); not heard this visit (when once-per-visit); not within its cooldown; not among the last few heard
  of its place and kind (`RECENT_SIZE` 6, and at most half that pool, so a small pool still rotates).
- **A pick** is weighted, and silence competes as one more weight: quiet is a real outcome, so a place is not always
  talking. One exchange is one pick; its lines are shown together, in order, never mixed with another's.
- **Port board (docked):** chosen once when the ship docks and kept while it stays: up to two notices (no quiet share)
  and one overheard exchange (none on Ambient chatter Off; on Fewer, quiet about half the time). People tab, under the
  contacts; labelled OVERHEARD with "Overheard on the dock. Nothing you need to act on."
- **Radio (in flight):** the first opportunity 25-60 s after arriving in a sector, then every 45-120 s (90-240 s on
  Fewer; none on Off). At each opportunity silence has the eligible lines' summed weight, so about half are quiet. If
  something else has the player's attention (a fight, a conversation, the dock, any screen, PIP's coaching or bark, a
  toast, a boss telegraph) the opportunity waits 12 s and tries again; a caption on screen goes at once. A sector
  change cancels the caption and starts a fresh schedule. One caption at a time, shown 5-9 s.
- **Memory:** session presentation memory only (what was heard, when, this visit). Never saved; a load or new game
  starts it over.
- **Not logged:** radio captions and overheard talk are not written to the saved message log. They repeat by design and
  the log is the player's organised history of what happened to them (missions, trade, discovery); a log full of tug
  clearances would bury it. Berth hails stay in the log, as before (they are once per visit and name where you docked).

## Ambient chatter setting

Settings > Ambient chatter: Off / Fewer / Normal, device setting `beltborn.settings.chatter`, default Normal. It
controls overheard talk and radio captions only. Notices always show (they are part of the board), and nothing
required is ever ambient: missions, prices, directions and warnings never live here.

## Spoiler terms (`tests/unit/spoiler-gates.test.ts`)

Every shipped text the player can read (all content JSON strings, PIP's lines, the intro, the board's words) is scanned
for the author-only history (`AUTHOR_ONLY.md`), each term with the earliest chapter it may appear in. A text's chapter:
a mission's own; an ambient entry's `minChapter`; a dialogue's earliest mission; everything else chapter 1.

| Term | Pattern catches | Earliest |
|---|---|---|
| Earth | "Earth", "Earth's", "earthling", "Earthbound", "earthborn"... (not "hearth", "earthen", "unearthed") | 8 |
| Ancestry | "ancestor(s)", "ancestral", "ancestry" | 8 |
| Second humanity | "second human(s/ity)" | 8 |
| The original homeworld | "second / original / first / true / real / lost / old / human homeworld" (an alien people's own homeworld is fine) | 8 |
| Meridian were human | "Meridian" and "human(s/ity)" in one sentence | 8 |
| Ancient humans | "ancient human(s/ity/kind)" | 3 (the partial manuscript match) |
| Seeded worlds | "seeded worlds / settlements / planets / colonies / peoples", "worlds ... seeded" (seed trays and capsules are fine) | 6 |
| Total control | "total control", "control(led) magic completely" | 7 |
| The Hydra principle | "hydra" | 7 |
| Manuscript | "manuscript(s)" (the intro's owner-approved general line is a reviewed exception) | 3, and then only in the Armada clue M3 (`ARMADA_CLUE`; a test holds every other text to it) |
| Prophecy | "prophecy", "prophet", "prophesied"... | never until the owner settles it (OPEN) |

A reviewed false positive goes into the test's `ALLOWED` list with the reason; a pattern is never weakened to get green.
