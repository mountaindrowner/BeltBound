# Writing pass: the Falserocks, 2026-12-02 (M6-FAUNA-MIMIC)

Branch `m6-fauna-mimic`. New player-facing words for three new creatures (owner request 2026-12-02: organic creatures that pass for asteroids and wake when you come close), written with the narrative-writing skill in full. Everything here is **new** text; no shipped line was changed. All of it is pending owner review.

## Names proposed (owner to confirm)

The owner's working names were "Falserocks" (family), pebble mites, Lurker, false moon and "lure ore". Alternatives considered (bible V.0 rule 8: distinct options, say why):

| Working name | Proposed in game | Alternatives considered | Why the proposal |
|---|---|---|---|
| Falserocks (family) | **Falserocks** (pilots' word, in DECISIONS and the codex habitat lines only; no screen needs a family name yet) | crustgrazers, stillstones, mimic rock | Plain, says what a pilot needs to know, and nobody in the Reach would invent a Latin name for a nuisance. |
| Lurker | **Glintback** | ore lurker, lodeback, lure rock | Names the tell, not the threat: the bright lode on its back is the bait. "Lurker" is generic genre language (T33/T36) and reads as a monster; the bible wants animals following food. Ids stay `enemy.fauna.lurker`, `codex.lurker`. |
| Pebble mites | **Pebble mite** (kept) | grit tick, gravel louse | Already concrete and funny-small; matches what you see. |
| False moon | **False moon** (kept) | moonback, sleeper | It is what surveys called it; Quill's joke about renaming it depends on the name. |
| Lure ore | **Lure ore** (kept) | glint ore, gutglass | It is literally the lure the glintback grows; PIP files it "pending a better name", so the owner can still change it at no cost to the joke. |

## Scenes and surfaces written

| Surface | File | Speaker / voice | Budget check |
|---|---|---|---|
| PIP, first glintback (transmission) | `content/dialogues/pip-glintback.json` | PIP card | pages 36, 22, 36 words |
| PIP, first pebble mites | `content/dialogues/pip-pebble-mites.json` | PIP | 26, 24, 22 |
| PIP, first false moon | `content/dialogues/pip-false-moon.json` | PIP | 15, 28 |
| Quill's contract call (6.4 start) | `content/dialogues/quill-false-moon-call.json` | Dr. Lian Quill card | 28, 35, 46 |
| Quill's verdict (6.4 report) | `content/dialogues/quill-false-moon-report.json` | Quill | 29, 27 |
| Mission 6.4 "The Moon That Moves" (summary, stages, objectives) | `content/missions.json` | journal voice | summary 37 words |
| Codex Creatures entries (3) | `content/fauna.json` catalogue | codex voice (`cards-codex.md`) | within loader limits |
| Species descriptions and scan lines (3) | `content/species.json` | codex voice / scanner readout | ≤ 200 chars |
| Enemy descriptions (3) | `content/enemies.json` | codex voice | |
| Toasts, HUD alert, target-card lines | `src/application/falserock-views.ts` | plain UI | chips ≤ 34 chars |

Scene packet (bible III.3), per scene: the PIP lines arrive as waiting transmissions the first time each kind wakes (the player has just been surprised, possibly mid-fight, and opens comms when ready); layer A is the tell and the way out (deep scan reads life; mites drop off fed or at a dock; leave the moon's reach). Quill's call arrives when chapter 6 ends (mission 6.4 starts after 6.3); layer A is where (Ore Crown, north-east of Crown Watch), what (deep scan, wake gently, read it awake, let it settle) and how to wake it gently (two cuts or drones; not guns).

## Facts checked against data and code

- Crown Watch (-2600, 2000) to the moon (3400, -2400): east and north (negative y is north): "north-east of Crown Watch". Two cuts wake it (`moon.hits` 2); drones working it wake it (`stepFalserocks`); guard 420 from where it lay; focused scan reaches 600 (`FOCUS_RANGE`), so "read it from the edge of its reach" works.
- Mites: feed 8 s (`feedSeconds`), each costs 125 permille of speed and thrust ("about an eighth"), at most 500 together, hull 10 (one hit); a dock scrapes them off (`MitesDropped` 'docked').
- Glintback: heat 35 (`wildlife.heat.atHeat`); crust is ferrite ore, half the rock's yield (`crustPermille` 500); gut 2 lure ore (`spoils`); its crust resists energy 300 permille ("turns lasers").
- `[[DEEP SCAN]]` is the on-screen button label (`selectors.ts` `deepScanAction`); `[[FERRITE ORE]]`, `[[LURE ORE]]` are resource names; "COMMS" is the comms button as other objectives write it.
- Habitat: ferrite rocks in Anchor's Shale Belt and Hollow-17 onward (`fauna.json` sectors; none in Dock Nine).

## Jokes listed (before revision)

1. PIP: "I logged it as FERRITE ORE with a rich lode. / I was wrong about the ore part."
2. PIP: "I have filed it as LURE ORE, pending a better name."
3. PIP: "We have passengers."
4. PIP: "I would prefer we did not shoot at our own hull."
5. PIP: "Log entry: the moon moved. / Correction. The moon rolled over. It is not a moon."
6. Choice: "Hitchhikers. Lovely."
7. Quill: "The last three surveys put it in three different places. / Moons do not do that."
8. Quill: "Please do not make me revise that sentence."
9. Quill: "...went back to sleep on its own, which is the best thing a specimen can do."
10. Quill: "The survey bureau will want it renamed. The survey bureau also charted it as a moon."
11. Species: "A grazer that wears its dinner."
12. Species: "surveys have charted as a moon, more than once."

## Diagnosis (codes) and surgical revision

- PIP glintback draft "Farwatch calls these glintbacks": T26 (PIP cannot know Farwatch's catalogue before chapter 6). Revised to "Pilots call these glintbacks". 
- PIP mites draft "Engines down about an eighth per mite": a reading at the right level, but the HUD says SPEED; revised to "Each one costs about an eighth of our speed" (matches the HUD alert).
- PIP false moon draft "PIP log: the moon moved." Speaker already PIP: echo of the name (T29-like). Revised to "Log entry: the moon moved."
- Quill call draft "Please DEEP SCAN it first": fine; trimmed "Please" (she is formal, but the instruction reads better verb first).
- Quill "gently" page: 46 words, under the 50-word page limit; kept as one page because it is one thought (how to wake it safely) with the joke at the end.
- Toast chip draft "Pebble mites!": exclamation is for shouting voices (house voice); revised to "Pebble mites awake".
- Every codex, species and scan line says animal, not person (v1.1 §10; owner: animals following food); the working name Lurker is kept off screen for the same reason (see Names).
- Watchlist sweep: no em dashes (lint), no soft-flag words, no "not X but Y", no emotion labels; T23 checked: PIP's humour is literal readings, Quill's is dry exactness with a twist at the end, so the two do not joke alike.

Jokes: 12 listed, 12 kept, 0 cut; all 12 are new text (nothing shipped was edited).

## Rubric (0-4; one line of evidence each)

| Scene | Attention | Momentum | Voice | Human truth | Economy | Interactivity | Clarity | Continuity | Delivery | Distinct | Mean |
|---|---|---|---|---|---|---|---|---|---|---|---|
| PIP glintback | 3 (arrives after the surprise) | 3 | 4 (readings, self-correction) | 3 | 3 | 3 (optional "inside" branch) | 4 (tell stated) | 4 | 3 | 3 | 3.3 |
| PIP mites | 3 | 3 | 4 | 3 | 4 | 3 | 4 (time, cost, cure) | 4 | 3 | 3 | 3.4 |
| PIP false moon | 3 | 4 | 4 | 3 | 4 | 2 (one reply) | 4 | 4 | 3 | 4 | 3.5 |
| Quill call | 3 | 3 | 4 (exact, dry close) | 3 | 3 | 3 | 4 (where, what, how) | 4 | 3 | 3 | 3.3 |
| Quill report | 3 | 3 | 4 | 3 | 4 | 2 | 3 | 4 | 3 | 3 | 3.2 |

No hard failures found: the required facts are present, ids and links valid (`npm run validate:content`), speakers have cards (PIP, Quill: no new speaker), nothing spoils later chapters.

## Pass checklist

- Load cards: **done** (PIP, `character-voices.md`; Quill, `cards-reach.md`; codex voice, `cards-codex.md`). No new speaker, so no new card.
- Scene packet and context verified: **done** (above, against content and code).
- Purpose and layer A per scene: **done**.
- Jokes listed: **done** (12).
- Diagnosis with codes: **done**.
- Surgical revision with kept lines: **done** (only my own drafts; no shipped line touched).
- Automated release check: **done** (`tests/unit/narrative-content.test.ts` em dashes, `[[ ]]` balance, pages of 50 words or fewer; `npm run validate:content`).
- Ids and links untouched: **done** (new ids only).
- Per-scene rubric: **done**.
- Fit in the real box: **done in part**: the toasts, HUD alert and target card were seen in the built game (`docs/testing/evidence/m6-fauna-mimic/`); the transmissions' pages were not opened on screen in this run (their lengths are within the lint's page limit).
- Voiced: **done** (13 clips, `node tools/voice/render.ts --stale`; nobody has listened).
- Owner review: **not possible yet** (pending: names above, every new line).
