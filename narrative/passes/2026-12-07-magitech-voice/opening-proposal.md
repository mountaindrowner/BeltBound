# The opening, with magic in it: two options (draft for the owner)

Ticket Magitech R4, 2026-12-07. **Candidate, pending owner choice.** Nothing is applied to content, code or voice.

The owner (2026-12-07): "we have to change the story in the beginning, which might be cooler too. Let's introduce the player to this increasingly interesting magic world."

Both options keep the plot as it is: Calloway folds, the Kestrel is yours, PIP wakes, Dock Nine, Mara and the Tallow, Hollow-17 and Ivo, then the Drift. Only what the player **sees and hears** along the way changes. The words follow whichever vocabulary styling you pick (the samples here use D, the recommended one).

## What the opening is today

| Beat | Where | Words | Voiced? |
|---|---|---|---|
| Intro slides 01 to 05: the Reach, the Combine and the failed gates, the open rim, Calloway, "The ship is yours." | `src/render/intro-script.ts` | 5 slides | no (cards with music cues) |
| Slide 06: "Emergency power. Hello. I am PIP." | same | 1 | yes, `pipboot.hello` |
| PIP's boot: self-check, pilot record, name, "What does PIP stand for?" | `content/pilot.json` lines | 6 | yes, `pipboot.*` |
| Tutorial: fly, select, mine, dock, sell, fit, answer the signal (Brrk and the sandwich) | `content/tutorial.json`, `brrk-first-contact.json` | 8 steps | yes, `pipcard.*` and the Brrk nodes |
| Calibration buoys 1 to 3 (optional objectives, no other words) | `content/missions.json`, Broken Contract | 3 objective lines | no |
| Mara, the Tallow, the silicate and a Red Wake scout | `mara-empty-rock.json`, Empty Rock | | yes |
| Hollow-17: claim the rock, solar array, refinery, Ivo | `ivo-hollow-17.json`, Hollow-17 | | yes |
| Glass Shoal (chapter 3): the Quor bell-ship wrecks Tuning Fork and Overtone, which "still hum" | `content/sectors.json` landmarks | 2 descriptions | no |
| First Quor in person: Prism-Under-Rain at the Silent Vault (chapter 6) | `prism-under-rain-vault.json` | | yes |

Today the magic first shows up in words in chapter 3, as two humming wrecks. Before that the player has no sign that this is a magic world.

## Option A: The hum underneath (recommended)

*The world looks like sci-fi at first, and every hour shows a little more of the magic under it. Each new sight answers a small question the last one raised.*

The intro tells one true thing about the magic (the stone), and then the game shows the rest instead of telling it.

| # | Beat | What the player sees and hears | Words | Voiced? |
|---|---|---|---|---|
| 1 | Intro slide 02 | One sentence names humstone. The gate-failure cue at 3.2 s needs a check against the longer text. | rewrite 1 slide | no |
| 2 | PIP's self-check | The first word about the ship's magic, in PIP's flat reading voice. The dash light pulses violet. | 1 line added to 1 page | yes: re-record `pipboot.self-check` |
| 3 | First mining | The cutter beam opens with a split-circle sigil flash on the hull (art, no words). | none | |
| 4 | First humstone in the hold (Dock Nine's market lists it; the first rocks that carry it are in the Drift, chapter 2) | A short PIP lesson, if lessons can fire on a first pickup; otherwise a codex entry only. | 1 new lesson (2 pages) | yes: 2 new `pipcard` clips |
| 5 | Calibration buoys | Each buoy rings as you pass. The third tunes the core: a square sigil flashes over the ship, and PIP reads it out. The objective text stays "calibration buoy". | 1 new PIP news line | yes: 1 new clip |
| 6 | Mara's Red Wake scout | Your shield shows as a violet hexagon shell when hit, and breaks with its own sound (your ask). The scout's shots are red. Optional: one PIP bark the first time your shield takes a hit. | 0 or 1 line | yes if added: 1 new bark |
| 7 | Hollow-17 | Solar array and refinery descriptions get their flair (tuned mirrors, humstone spark). | about 3 descriptions | no |
| 8 | Glass Shoal (chapter 3) | The bell-ship wrecks ring as you pass. Optional: a random tone from a living Quor ship far off, which PIP logs (the Quor card: a pilot is greeted by how their hull rings). PIP only, so no new speaker card. | 0 or 2 lines | yes if added: 2 new clips |
| 9 | Prism-Under-Rain (chapter 6) | Optional new node: the Quor taught the Combine to tune the stones (this is the canon you approved). | 0 or 1 node | yes if added: 1 new clip |

**Size:** 1 unvoiced slide, 1 re-recorded clip, 3 new voiced clips (core path), up to 4 more optional, about 3 descriptions. This is in addition to the renames from the vocabulary choice.

Draft lines (D wording; final wording goes through the full pass):

> **Slide 02 · The Meridian Combine**
> The Meridian Combine ran the mines, the shipyards and the gates on humstone, a crystal that hums when power runs through it.
> Then the gates failed, and the Combine went with them.

> **PIP, self-check** (one line added; the dash-light joke kept word for word)
> Self-check.
> Hull: in one piece.
> Core: humming. Quietly.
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

> **PIP bark, first shield hit** (optional)
> Shield: holding. The violet is us. The red is them.

> **PIP, a Quor tone in the Shoal** (optional)
> Signal from far off. No words. One note, held for nine seconds.
> Translator: still dark. Logged as a greeting, or a tuning fork.

Why A: it teaches as the player plays, never stops the game to explain, and keeps the opening short. The plot and every recorded joke stay. Each step is small enough to change or drop alone.

## Option B: Wonder first

*The intro itself is about the singing gates and the stones, so the player starts the game knowing this is a magic world.*

| # | Beat | Change | Words | Voiced? |
|---|---|---|---|---|
| 1 | Intro slides 01, 02 and 04 rewritten; 03 and 05 kept | The gates "sang ships across the dark"; humstone named; the Kestrel has "a tired humstone core" | 3 slides | no |
| 2 | Slide 06 | PIP wakes with the core | 1 line | yes: re-record `pipboot.hello` |
| 3 | PIP's self-check | as A | 1 line added | yes: re-record `pipboot.self-check` |
| 4 onward | as A, beats 3 to 9 | | | |

**Size:** 3 unvoiced slides, 2 re-recorded clips, then everything in A.

Draft slides:

> **01 · The Vesper Reach**
> Eight systems, strung on a ring of gates that once sang ships across the dark.
> The gates went quiet a long time ago.

> **02 · The Meridian Combine**
> The Combine ran the mines, the yards and the gates, all on humstone: a crystal that hums when power runs through it.
> Then the gates failed. The Combine went with them.

> **04 · Calloway Survey & Freight**
> You signed with Calloway Survey & Freight. They gave you a worn Kestrel survey-miner with a tired humstone core, a dormant claim transponder and a navigation assistant called PIP.

> **06 · Dock Nine · exterior** (PIP)
> Emergency power. The core is humming.
> Hello. I am PIP.

Risk: the player hears about singing gates and humming stones before seeing anything, which is the "lore before play" trap the house rules warn about (T27). The slides are also the one part of the opening a player can skip.

## Recommendation

**Option A.** One sentence in the intro, then the magic grows hour by hour: the core hums, the buoys tune it, the shield shows, the wrecks ring, and by chapter 6 the player meets the people who taught it. If you want a stronger first impression, take A plus B's slide 01 ("gates that once sang ships across the dark"): one more unvoiced slide, no extra recording.

## What this does not change

The plot, the chapters, every mission objective, Brrk's sandwich, Mara's lines, Ivo's lines and the order of the tutorial. The new races (see `magical-races.md`) do not enter in the opening.

## Pass checklist

- Cards loaded: PIP (cards-reach), Prism-Under-Rain (cards-reach, Quor; no line written yet). New PIP lines follow his card: readings and numbers, no feelings; the "I did not mention it" line is his dry humour, on card.
- Context verified: intro slides in `src/render/intro-script.ts` lines 32 to 37 (gate cue at 3,200 ms, line 11); boot lines in `content/pilot.json` line 48; clip ids `pipboot.hello` and `pipboot.self-check` in `audio/voice/pip/lines.json`; Dock Nine's market (the only humstone in the Anchor start area; no rocks there carry it), Broken Contract buoys and Empty Rock's Red Wake scout in `content/missions.json` and `mara-empty-rock.json`; Tuning Fork and Overtone are wrecks in the Glass Shoal (`content/sectors.json` line 2326 onward).
- Not checked: whether a lesson can fire on a first pickup (beat 4), and whether the buoys can trigger a news line (beat 5). Both are small code questions for the build ticket.
- Pages: every draft page is under 50 words; no em dashes (checked by script).
- Jokes: kept (dash light, "The ship is yours"); added (the flat semitone, "a greeting, or a tuning fork", "Everybody buys it"); cut: none.
- Owner review: pending.
