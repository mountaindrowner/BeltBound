# The opening: magic, measured (draft for the owner)

Magitech words, second pass of 2026-12-07 (replaces the first draft of the same day). **The owner chose version 1 with his own turn ("then somebody really smart decided to measure it and gauge it and attached some screens to it"); applied in M7-WORDS-02 with beats 1, 3 and 4 and a first-arcshell-hit bark. Both slides were cut to the plate's 160 characters; the applied words are in `arcshell-applied.md`.** Beats 7 and 8 stay proposals. The drafts below are kept as written.

The owner (2026-12-07): "anything that's poetic should be referred to with disdain. You know, the ancient manuscripts said that the weave that controlled the magics were blah, blah, blah. All of that poetic nonsense gave way to hard understanding of the arcane." Also: the opening scenes should show the ships' signature pieces, and the "gates that once sang" slide is dropped.

The plan is the same as before in shape: one true thing about magic in the intro, then the game shows the rest as you play. What changes is the voice. The intro brushes off the old mystic talk in a sentence and presents magic as what it is in the Reach: measured, rated and sold. The plot is unchanged: Calloway folds, the Kestrel is yours, PIP wakes at Dock Nine, then Mara, the Tallow, Hollow-17 and Ivo.

## The first slide: two versions

**Version 1, "Nine hundred pages"** (the owner's own shape; suggested)

> **01 · The Vesper Reach**
> The ancient manuscripts said the Weave that governs all magic was older than the stars, wiser than kings, and… it goes on like that. Nine hundred pages.
> Then somebody measured it.
> Ten thousand years later, magic is engineering.

**Version 2, "Tables"** (shorter and drier)

> **01 · The Vesper Reach**
> Magic used to be poetry: weaves, omens, the music of the spheres.
> It is tables now. Pitch, tuning, load.
> The poets took it badly.

Both are under 50 words, unvoiced (intro slides are cards with music cues), and end on a dry line. Version 1 lets the old talk trail off into an ellipsis and cuts it dead, which is the disdain the owner described; version 2 is quicker to read on a phone.

## The full slide run

| # | Kicker | Text | Change | Voiced? |
|---|---|---|---|---|
| 01 | The Vesper Reach | (version 1 or 2 above) | new | no |
| 02 | The Meridian Combine | Eight systems, strung on a transit network the Meridian Combine ran on humstone: a crystal that hums when power runs through it, rated by pitch and tuned to the percent.\nThen the gates failed, and the Combine went with them.\nNobody has a table for that. | rewritten (was slides 01 and 02) | no |
| 03 | The rim | Now the rim is open again: claims for the taking, salvage crews, factions with plans, and things that drift in from deep space. | unchanged | no |
| 04 | Calloway Survey & Freight | You signed with Calloway Survey & Freight. They gave you a worn Kestrel survey-miner, a dormant claim transponder and a navigation assistant called PIP. | unchanged | no |
| 05 | In transit | Calloway folded while you were in transit. The contract is void. The ship is yours. | unchanged | no |
| 06 | Dock Nine · exterior (PIP) | Emergency power. Hello. I am PIP. | unchanged; the Kestrel's signature piece is in view as he wakes (art, owner: "the opening scenes should" show them) | yes, `pipboot.hello`, kept |

Six slides as today, so the music cues keep their places; slide 02's gate-failure cue (3.2 s, `GATE_FAILS_MS`) needs a timing check against the longer text. "Nobody has a table for that" is the only mystery in the intro, and it sits where the canon puts it: at the deep limit (the gates), not in everyday gear.

## After the intro: shown, not told

| # | Beat | What the player sees and hears | Words | Voiced? |
|---|---|---|---|---|
| 1 | PIP's self-check | One reading added; the dash-light joke kept word for word. | 1 line added | yes: re-record `pipboot.self-check` |
| 2 | The Kestrel in flight | Its signature piece (R2b) and the split-circle sigil when the cutter opens. | none | |
| 3 | First humstone in the hold (Dock Nine's market lists it; the first rocks that carry it are in the Drift) | A short PIP lesson if lessons can fire on a first pickup; otherwise a codex line. | 1 lesson (2 pages) | yes: 2 new clips |
| 4 | Calibration buoys | Each buoy pings the core; the third tunes it, a square sigil flashes, PIP reads it out. | 1 news line | yes: 1 new clip |
| 5 | Mara's Red Wake scout | Your shield as a violet hexagon shell when hit, and its power-down sound when it goes; the scout's red, sputtering fire. | none | |
| 6 | Hollow-17 | The solar array and fusion descriptions already carry the measured flair (M7-WORDS-01). | none | |
| 7 | Glass Shoal (chapter 3), optional | A far Quor tone that PIP logs. | 2 lines | yes: 2 new clips |
| 8 | Prism-Under-Rain (chapter 6), optional | The Quor taught the Combine to tune the stones; one pitch at the Vault even Prism will not name. | 1 node | yes: 1 new clip |

Draft lines (final wording through the full pass once the shield word is chosen):

> **PIP, self-check** (one line added)
> Self-check.
> Hull: in one piece.
> Core: humming. Tuning: in range.
> Navigation: working.
> Translator: dark. Not my department.
> Lights on the dash: one. That one is me.

> **PIP lesson, first humstone**
> [[HUMSTONE]] in the hold.
> It hums when power runs through it. So does the stone in our core.
>
> Dock Nine buys it. Everybody buys it.

> **PIP news, third buoy**
> Calibration: done.
> Core tuned to local space. Pitch: steady.
> It was a semitone flat in transit. I did not mention it at the time.

> **PIP, a Quor tone in the Shoal** (optional)
> Signal from far off. No words. One note, held for nine seconds.
> Translator: still dark. Logged as a greeting, or a tuning fork.

**Size:** 2 slides rewritten (unvoiced); 1 clip re-recorded; 3 new clips on the main path, up to 3 more optional. The "first shield hit" bark of the earlier draft is dropped: the shell and its sound do that job, and its words wait for the shield word.

## Why this version

It takes the owner's tone literally: the first thing the game says about magic is that the poetry was nonsense and the measurements won. It is short, it is a joke, and it tells the player the one rule that matters (magic here is engineering). Everything after the intro is shown in play, a little at a time, so the world still gets more interesting by the hour.

## What this does not change

The plot, the chapters, every mission objective, Brrk's sandwich, Mara's and Ivo's lines, and the order of the tutorial.

## Pass checklist

- Cards: PIP (readings, no feelings; the semitone line is his dry humour), Prism-Under-Rain (no line written yet). The narrator of the slides is the game's own dry voice (house voice).
- Context verified: slides in `src/render/intro-script.ts` lines 32 to 37, cue at 3,200 ms (line 11); boot lines in `content/pilot.json`; clip ids in `audio/voice/pip/lines.json`; Dock Nine's market is the only humstone in the Anchor start area.
- Not checked: whether a lesson can fire on a first pickup (beat 3), and whether a buoy can trigger a news line (beat 4).
- Pages under 50 words; no em dashes (checked by script). Watched T27 (the intro says one thing about magic, then stops) and T17 (the dry closing lines are jokes, not aphorisms).
- Jokes: new (nine hundred pages, "The poets took it badly", "Nobody has a table for that"); kept (dash light, "The ship is yours", the semitone, the tuning fork); cut: "gates that once sang" (owner).
- Owner review: pending.
