# Arcshell and the opening, as applied (M7-WORDS-02)

The owner's answers of 2026-12-07 (`docs/production/DECISIONS.md`, "Arcshell, the first slide, sigil sanctums, high-strangeness aliens that play"): **Arcshell** replaces Shield on screen (option 4 of `shield-word-options.md`); the first intro slide is "Nine hundred pages" with the owner's turn ("then somebody really smart decided to measure it and gauge it and attached some screens to it"); the opening's after-intro beats go in where they need no new world content; the Chantry keep the old poetic words in ceremony only. Canon: `../2026-12-06-magitech-words/bible-addendum.md` §2b and §3.

**Candidate.** Applied to content, code and voice; the owner has not yet seen it in the game. Ids, code names, icon ids and save fields are unchanged (ADR 0003). Follow-up M7-WORDS-03 (§4): Arc chain is now Chain bolt on screen, the held lines are re-recorded, slide 01 scoffs in four lines.

## 1. Arcshell on screen

75 player-facing strings changed: 34 in `content/` (7 of them voiced dialogue pages) and 41 in `src/` and `index.html` (3 of them voiced PIP barks).

| Where | Before | After |
|---|---|---|
| Ship page, Workshop stat bar | `Shield 60/60` | `Arcshell 60/60` |
| HUD vitals (screen readers; the bar itself is the violet hexagon icon) | `hull 130/130 · shield 60/60` | `· arcshell 60/60` |
| Target card | `Shields resist NRG 15%` / `Plain shields` / `No shields`; `· Shield 40/40` | `Arcshells resist NRG 15%` / `Plain arcshells` / `No arcshell`; `· Arcshell 40/40` |
| Gear | Shield booster, Shield coil, Shield array, Shield wall (boss phase), Helix shield frigate | Arcshell booster, Arc coil, Arcshell array, Arcwall, Helix arcshell frigate |
| Boss banner | `SHIELD WALL: hits feed its generator (ion best)` | `ARCWALL: …` |
| Toasts | `Shield generator down: its hull is open…`, `Its shield wall is back up…`, `Shields burning…`, `it burns shields…` | `Arcwall generator down…`, `Its arcwall is back up…` (short `Arcwall back up`), `Arcshell burning…`, `it burns arcshells…` |
| Outage row | `SHIELD GENERATOR DOWN 7s` | `ARCSHELL GENERATOR DOWN 7s` |
| Sigils | `Costs 20% of the Shield.`, `the shield's own pitch`; spell button `Costs 22 Shield`; Workshop `20% of the Shield a cast`; ship page `Q Arc chain, 22 Shield, 7 s` | `Arcshell` in each |
| Spell refusal (src/domain/sigils.ts) | `Shield too low: needs 22` | `Arcshell too low: needs 22` |
| Boarding (src/domain/boarding.ts) | `Knock its shields down first`; `knock its shields down, then disable it…` | `Knock its arcshell down first`; `knock its arcshell down, then…` |
| Stats rows and deltas | `Shield`, `Shield recovery`, `No shield`, `+40 shield`, `shield +40`, `vs shields ×0.6`, `Shield damage taken` (sim), hull lines `· shield 60` | `Arcshell` in each |
| Save import refusals | `hull or shield above maximum`, `a shield generator meter…` | `hull or arcshell above maximum`, `an arcwall generator meter…` |
| Content descriptions | damage types, autocannon, pulse laser, ion cannon, booster, Bastion, Crownbreaker, Helix frigate, Arcshell array, assembler, tail-ice band, Crown Watch defence, mission 4.2 reward | `arcshell(s)`, `arcwall`, `arc coils` |
| PIP's raider lesson "Why?" | `Shields come back by themselves;` | `Your arcshell comes back by itself;` |

Kept as English, not gear: "the core is shielded" (Glassmother limb), "limbs shield its core" (codex), "an unshielded hull" (Cinder vents). Developer messages in `src/content/load.ts`, code comments and the combat note in `content/combat.json` are unchanged.

**"Arcshell down."** There was no shield-break toast in the game. The break line is PIP's first arcshell-down bark, shown on screen and voiced: "Arcshell down, hull next." (one sentence, inside the six-word bark rule). A separate toast was not added; see question 3.

## 2. Voice

17 clips, offline with the repo's tools (Kokoro-82M, the existing cast voices), no paid calls, nothing downloaded. One pronunciation added to `audio/voice/cast.json`: `Arcshell`: `ˈɑɹkʃˌɛl`, so it is said as one word. Record: `audio/provenance/voice.m5-voice-03.md`, "Arcshell and the opening".

- **Re-rendered (12):** `banda-crown-watch.plan`, `banda-crown-watch.hold-warn`, `ivo-ore-crown.work`, `ivo-ore-crown.kade.p2`, `ivo-pale-call.licence`, `ivo-pale-call.else`, `pip-farwatch.note`, `pipbark.shields-down-1/2/3`, `pipcard.lesson-raider-why`, `pipboot.self-check`.
- **New (5):** `pipcard.lesson-humstone`, `pipcard.lesson-humstone-why`, `pipbark.arcshell-hit-1/2`, `pipnews.calibration-done`.
- **Held, as recorded (8 lines that say "shields" or "shield wall" in passing; seven re-recorded in M7-WORDS-03, §4, Tikk's kept):**
  - `mara-no-captain.ways`: "Knock its shields down, put its engines out and board it."
  - `mara-no-captain.loaner`: "It strips shields and puts out engines and guns without breaking the hull…"
  - `mara-no-captain.terms`: "A crew takes [[TERMS]] when its shields are down and its engines are out…"
  - `mara-no-captain.waiting`: "Shields first, then engines."
  - `tikk-ember-run.heat`: "Hot enough to strip your shields, then your hull."
  - `kade-crownbreaker.fight-warn.p2`: "…hides behind a shield wall when she is hurt…"
  - `rook-helix-gate.ship`: "Its generator throws a shield wall when it is hurt…"
  - `ivo-ore-crown.kade-options`: "…it hides behind a shield wall when it's hurt; ion fire breaks the wall fastest."

Whisper base.en, word error per clip, counting "arc shell" heard with a gap as the word: 0 to 18% on the seven dialogue pages (old clips 3 to 26%), 4% on the raider lesson (old 18%), 0% on the new humstone lesson, the self-check (old 30%) and the third arcshell-down bark; the two-second barks are weak (`pipbark.shields-down-1` 75%, old 100%; `-2` and `arcshell-hit-2` 33%). Full figures in the provenance record. Nobody has listened.

## 3. The opening

### Slides (`src/render/intro-script.ts`)

The plate holds three lines on a phone: the intro test caps a slide at 160 characters, and the drafts were 230 and 240. Both were cut to fit rather than loosening the cap.

> **01 · The Vesper Reach**
> The Weave of all magic: nine hundred pages of ancient manuscript.
> Then someone really smart measured it, gauged it, attached screens.
> Magic is engineering now.

> **02 · The Meridian Combine**
> The Meridian Combine ran eight systems' gates on humstone, tuned to the percent.
> Then the gates failed, and the Combine with them.
> Nobody has a table for that.

Slides 03 to 06 unchanged. Lines break where the text has `\n` (`.intro-text` now `white-space: pre-line`). The gate-failure cue (`GATE_FAILS_MS`, which the Meridian scene's gate also fails on) moved from 3.2 s to 3.8 s: "Then the gates failed" finishes typing at about 2.85 s, so the gate goes dark about a second later, as before (a test holds it between 0.5 and 1.5 s after the words, and before the line has typed out).

### After the intro

| Beat | Where | Words | Clip |
|---|---|---|---|
| PIP's self-check | `content/pilot.json` `lines.selfCheck` | "Core: humming. Tuning: in range." added after "Hull: in one piece." | `pipboot.self-check` |
| First humstone in the hold | `content/tutorial.json` `lesson.humstone`; new lesson test `carrying-humstone` (`src/domain/tutorial.ts`); points at the nearest station, then the Trade tab and its sell button; dismissed by the player | "[[HUMSTONE]] in the hold.\nIt hums when power runs through it. So does the stone in our core." Why?: "Dock Nine buys it. Everybody buys it." | `pipcard.lesson-humstone`, `-why` |
| Third calibration buoy | `src/application/event-news.ts` `CALIBRATION`: the last of the first mission's three optional buoys, whichever it is | "Calibration: done.\nCore tuned to local space. Pitch: steady.\nIt was a semitone flat in transit. I did not mention it at the time." | `pipnews.calibration-done` |
| First arcshell hit | `src/application/combat-barks.ts` moment `arcshell-hit`: the first hit your arcshell takes in a session, said once (after the bark gap) while it still holds; a load starts over | "Arcshell holding; the violet is ours." / "Arcshell holding; the red is theirs." | `pipbark.arcshell-hit-1/2` |

Left as proposal: the Quor tone in the Shoal and the Prism node (`opening-proposal.md`, beats 7 and 8). No alien canon lines added (owner: high strangeness is being re-researched).

## Pass checklist

- Load cards: done (house voice; PIP's card; the narrative-writing skill). No new speaker.
- Context verified: Dock Nine's market trades humstone (`content/sectors.json`, and the lesson test checks it); the buoys are `buoy-1` to `buoy-3`, optional, in mission 1.1 (the news test checks it); the bark rules (six words, one sentence) by `tests/unit/combat-barks.test.ts`; the slides' length and cue timing by `tests/unit/intro.test.ts`.
- Purpose and layer A: the on-screen word for the protection the player reads off the bar (A); the opening tells one thing about magic and stops (D, T27 watched).
- Jokes: kept: the dash light, "The ship is yours", the semitone ("I did not mention it at the time"), "Arcshell recharges once the shooting stops"; added: "Nine hundred pages", "attached screens" (the owner's), "Nobody has a table for that", "Everybody buys it", "the violet is ours / the red is theirs"; cut to fit the plate: "…it goes on like that" and "wiser than kings".
- Diagnosis: T05 (triplet) watched on "measured it, gauged it, attached screens": the owner's own list, kept; T06 across the two hit barks: they are variants, never said together; T17 on "Magic is engineering now": a plain statement of the premise, kept.
- Automated release check: no em dashes in any changed line (script); `[[ ]]` balanced; pages under 50 words; the narrative lint and voice tests pass.
- Ids and links: untouched (ids, bark ids, icon ids, save fields, `shields` subsystem and reason codes).
- Fit: captured on a phone and a PC (`docs/testing/evidence/m7-words-02/`): the bar, the target details, the Workshop booster, the spell refusal toast and slides 01 and 02.
- Owner review: pending.

## 4. Follow-up: M7-WORDS-03 (owner, 2026-12-07)

DECISIONS 2026-12-07, "fewer questions; passing lines, slide 1, Chain bolt, alien v2 answers, voices".

### The passing lines, re-recorded

| Clip | Before | After |
|---|---|---|
| `mara-no-captain.ways` | Knock its shields down | Knock its arcshell down |
| `mara-no-captain.loaner` | It strips shields | It strips arcshells |
| `mara-no-captain.terms` | when its shields are down | when its arcshell is down |
| `mara-no-captain.waiting` | Shields first, then engines. | Arcshell first, then engines. |
| `kade-crownbreaker.fight-warn.p2` | hides behind a shield wall | hides behind an arcwall |
| `rook-helix-gate.ship` | throws a shield wall | throws an arcwall |
| `ivo-ore-crown.kade-options` | hides behind a shield wall; ion fire breaks the wall fastest | hides behind an arcwall; ion fire breaks the wall fastest |

Tikk keeps "Hot enough to strip your shields, then your hull." (`tikk-ember-run.heat`): spacers' slang, not re-rendered. Two pronunciations added (`Arcshells`, `Arcwall`). Whisper base.en word error, "arc shell" and "arc wall" heard as one word, new clip against new text and old clip against old text:

| Clip | New | Old |
|---|---|---|
| `mara-no-captain.ways` | 5.1% | 5.1% |
| `mara-no-captain.loaner` | 11.1% | 11.1% |
| `mara-no-captain.terms` | 3.2% | 3.2% |
| `mara-no-captain.waiting` | 22.5% | 17.5% |
| `kade-crownbreaker.fight-warn.p2` | 5.3% | 5.0% |
| `rook-helix-gate.ship` | 3.6% | 3.4% |
| `ivo-ore-crown.kade-options` | 9.4% | 9.1% |

The one new miss: "Arcshell first" opening Mara's waiting line is heard as "Arxell"; the rest is the recogniser's old habits (digits for "fifteen hundred", "iron" for "ion"). Nobody has listened.

### Slide 01, four lines

The owner allowed a fourth line so the opening can scoff properly. The intro test lets slide 01 run to 240 characters (the others stay at 160), with a comment citing the owner.

> **01 · The Vesper Reach**
> The manuscripts say the Weave of all magic is older than the stars, wiser than kings, and… it goes on like that. Nine hundred pages.
> Then someone really smart measured it, gauged it, attached screens.
> Magic is engineering now.

39 words, 226 characters: the first line wraps to two on the plate, so four lines show (measured on both captures). A first try kept "ancient" ("The ancient manuscripts say…") and left "pages." alone on a fifth line on the phone, so "ancient" went; "Nine hundred pages" already says how old and how long. Read time stays inside the test's bounds (15 s per beat, 40 to 75 s in all). Captured on a phone (844x390) and a PC: `docs/testing/evidence/m7-words-03/`.

### Chain bolt

The spell sigil `module.sigil.arc-chain` is **Chain bolt** on screen (`content/sigils.json` name; its description now opens "A bolt of ion lightning…"). Everything else reads the module name: the Workshop row, the spell button's label and tooltip, the ship page's spells line (`Q Chain bolt, 22 Arcshell, 7 s`) and the one-per-ship refusal. Id, icon id, spell kind `arc-chain`, events and code names are unchanged. Not player-facing and left: code comments, the balance tool's row labels and design notes under `docs/design/magitech/`.

### Alien canon lines

The seven lines from `docs/design/magitech/alien-magic/v2/README.md` are in the bible addendum as §7b, word for word. No player-facing line says them yet.

### The first-arcshell-hit bark after a load

Small and save-free, so done: a session that starts on a save where the raider lesson (`lesson.raider`) is already learned or dismissed counts the bark as said (`FIRST_FIGHT_LESSON` in `src/application/combat-barks.ts`; test in `tests/unit/combat-barks.test.ts`). A new pilot still hears it once in the first fight. Edge: a pilot who skipped the onboarding and never met the raider lesson still hears it once per session.

### Jokes

Kept: "Nine hundred pages", "attached screens", "Magic is engineering now", "the ram is not decorative", "which is not in the design specification. I would know. …I signed it.", "Fit it in place of something you love less. It's a loan." Restored: "…it goes on like that" and "wiser than kings" (cut in M7-WORDS-02 to fit the plate). Cut: none.

### Pass checklist (M7-WORDS-03)

- Load cards: done (narrative-writing skill; Mara, Kade, Rook and Ivo cards unchanged; no new speaker).
- Context verified: the Crownbreaker's phase is named Arcwall on screen (`content/enemies.json`), so the spoken word matches the HUD; the spell's numbers in its description are unchanged.
- Purpose and layer A: the same facts as before (how to beat the Jackal, the Crownbreaker's mechanic) in the on-screen words.
- Diagnosis: only the shield words changed; grammar fixed with them (singular "arcshell is down" for one ship, plural "arcshells" for any ship). T05 on "older than the stars, wiser than kings, and…": the owner's own list, broken off on purpose.
- Automated release check: no em dashes; `[[ ]]` balanced; pages under 50 words; narrative lint and voice tests pass.
- Ids and links: untouched.
- Fit: slide 01 and the Chain bolt button and Workshop line captured.
- Owner review: pending.
