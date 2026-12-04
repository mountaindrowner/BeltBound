# Voice re-casts from the owner's review (M5-VOICE-05)

The owner's verdicts from the Voice Casting review page are in `owner-verdicts.json` (notes verbatim). This ticket re-casts the five **redo** voices, adjusts the four **approved with notes** voices that asked for a sound change, and records every verdict in `audio/voice/cast.json` and `audio/voice/profiles.json`. No line's wording changed (the three writing notes, on Rook, Quill and Varga, are handled separately). Nobody but the author has looked at the numbers, and the author cannot listen: **every changed voice is a candidate until the owner listens.**

## What changed in the tools

- `tools/voice/timbre.ts` (new): optional profile colour stages. Before the comms band: `vocoder` (a channel vocoder on a saw or square carrier that follows the voice's pitch or holds a note, mixed with the dry voice), `fry` (vocal fry and rasp: an irregular glottal pulse train), `wet` (a resonance sweeping quickly through the voice). After the band: `body` (low-pass muffle, resonant peaks, a short tuned comb, early reflections), `sub` (the fundamental and the octave below rebuilt from the pitch, with a slow growl), `shine` (the upper band rung through a high comb and shimmering). A profile without these keys draws no extra random numbers and renders byte-identically.
- `tools/voice/stims.ts`: new stims `servo`, `blip` (PIP), `glug` (Ool), `splash` (Glubbi), `plate`, `growl` (Varkuun). All procedural.
- `tools/voice/render.ts`: PIP may have stims between phrases (any profile with stims, not only peoples'); a stim is heard through the speaker's `body` (an Ool's bubbles are in the jar too). The recipe hash now leaves out a profile's words (note, brief, review, samples), so recording a verdict never re-renders a clip; the index was re-keyed once (754 entries, all of whose old hashes still matched) before any sound changed.
- `tools/voice/cast.ts`: a people's generic entry may carry its own `variation`, including a pool of extra Kokoro voices (one woman's and one man's voice join each NPC's blend). Only Klykk uses it.
- `recipes.json` `intercom` preset (PIP only): crush 10 → 8 bits at 12 kHz, mix 0.18 → 0.33; jumps 0 → 1 so PIP's pitch lifts come through.

## Per change: before and after

Measurements (`measurements.txt`) on the audition clips with the distinctness tool's tracker: median f0, 10th–90th percentile pitch range, spectral centroid (brightness), share of energy below 200 Hz and above 3 kHz. The Quor f0 reads high in both versions because the tuned comb dominates the tracker; it is not the voice's pitch (the PSOLA shift is three semitones down).

| # | Voice | Owner | What was done | Before | After |
|---|---|---|---|---|---|
| 1 | **PIP** (redo) | "Way too British and boring, make quirky and more robotic and buzzy and higher pitched" | `bm_daniel`/`am_echo` (gb) → `am_puck` 0.6 + `af_sky` 0.4 (us), speed 1.06; +6 st, formants ×1.12 (a small head); pitch pulled 40% toward 290 Hz and snapped to semitone steps; playful upward jumps (0.55/s, 2-5 st, 85% up); about 40% of the voice through an 18-band vocoder on a saw carrier that follows his stepped pitch (the buzz); intercom bit-crush; servo whirrs and two-or-three-note bleeps between phrases (65%) and in pauses (30%). No word-start repeats (they cost intelligibility in a test). Broad direction only; no real character's voice or sounds imitated. | f0 121 Hz, range 6.0 st, centroid 1580 Hz | f0 230 Hz, range 7.8 st, centroid 1737 Hz |
| 2 | **Translator** (redo) | "a more sarcastic monotone robotic gender neutral voice" | `bf_emma` (gb) → `am_echo` 0.5 + `af_nicole` 0.5 (us): neither a man nor a woman; speed 0.9 (slow, dry); pulled 95% of the way to a 165 Hz monotone, no jumps; ring modulator at 95 Hz (0.18) and a metallic comb at 450 Hz; the `system` preset's crush unchanged. Re-rendered everywhere it speaks (its own diagnostic line inside PIP's clip, Brrk's three garble lines). | f0 186 Hz, range 8.1 st | f0 163 Hz, range 0.4 st (a monotone) |
| 3 | **Ool**, Auntie Ool (redo) | "the brushing or washing sounds don't really convey ... Slow and bubbly almost like they're speaking in a jar" | Breath stims removed; bubbles (55%) and big rising glugs with trailing fizz (45%), more often (75% between phrases); a slow liquid sway in the voice (`wet` 3 Hz, 0.15); the jar (`body`): 3.2 kHz muffle at 24 dB/oct, a hollow cavity peak at 650 Hz and a glassy one at 1.9 kHz, a short tuned body at 310 Hz, early reflections at 6/11/17/26 ms; the stims inside the same jar. Speeds kept (already the slowest people). A first, heavier jar (2.4-2.8 kHz) lost short lines and was eased back. | centroid 2301 Hz (generic), 2207 Hz (Auntie); 4-7% of energy over 3 kHz | centroid 1426 / 1412 Hz; 0.1-0.2% over 3 kHz |
| 4 | **Pelagi**, Ink-in-a-Cup (redo) | "close, but should be more muffled" | `body`: a 2.8 kHz muffle at 24 dB/oct on top of the translator band and a boomy lift at 350 Hz. A first try (1.7 kHz, then 2 and 2.6 kHz, with an underwater sway) cost too many words (Ink's median WER 15-20%) and was eased back. | centroid 1686 / 1703 Hz | centroid 1383 / 1454 Hz |
| 5 | **Quor**, Prism-under-Rain (redo) | "lower and slower and more gravel to it and more of a high pitch or mid high shine" | -3 st, formants ×0.95; cast speeds 0.98 → 0.88 (generic), 0.96 → 0.86 (Prism); gravel: `fry` at 32 Hz with 45% jitter and a little rasp; the tuned comb moved 880 → 1320 Hz; a crystal `shine`: the voice above 1.8 kHz rung through a 2640 Hz comb (feedback 0.75) shimmering at 7 Hz; whole-tone quantise and the fourth/fifth jumps kept; chimes kept. | generic set 12.5 s, centroid 2016 Hz, 1.9% over 3 kHz | 13.5 s (8% longer), centroid 2239 Hz, 6.0% over 3 kHz |
| 6 | **Glubbi** (approved, notes) | "more childlike and fun and silly maybe splashes and a wetness to the voice" | +1.5 → +5 st, formants ×1.05 → ×1.12; generic speeds 1.0/0.98 → 1.06/1.04; bouncier jumps (0.45/s, 3-6 st, mostly up); `wet` (6 Hz sweep around 1.1 kHz, 0.4); splashes (a slosh and droplets) with the bubbles and burbles. | f0 215 Hz | f0 242 Hz |
| 7 | **Tessel** (approved, notes) | "I like the beeps ... but more robotic" | Beeps kept and a little louder; flatten 0.85 → 0.92 toward 130 Hz; 45% of the voice through a 16-band vocoder on a **square** carrier held mostly at 130 Hz (follow 0.3); ring 0.15 → 0.2. | f0 140 Hz | f0 134 Hz (the range reads wide because the tracker catches the beeps) |
| 8 | **Varkuun**, Vess Nine (approved, notes) | "add more low end, a nice bass rumble"; Vess: "some of the chips ... sound like others, more bass and rumble" | `sub` after the band: the fundamental (0.35) and the octave below (0.25), low-passed at 220 Hz, with a slow growl; stims now rumble, chest growl and heavy plate (the mandible clicks, which sounded like the Klykk's, are gone). | under 200 Hz: 8.7% (Vess), 26.7% (generic set, starts on a rumble) | 42.4% (Vess), 65.8% (generic set) |
| 9 | **Klykk generic NPCs** (Brrk approved, note) | "I'd like more variants for different characters" | Klykk's own variation: ±3.5 st (was 2), formant ±8% (was 4%), speed ±10% (was 6%), blend shift 0.15-0.45, and one woman's and one man's voice from af_bella, af_nicole, af_sky, am_michael, am_echo, am_fenrir join each NPC's blend at 15-35% (still androgynous: the test holds every NPC at least 25% each way); effect pool + wobble, chorus-light, comb. Brrk, Tikk and Zekk unchanged. | 60 seeded NPCs within ±2 st on the templates' voices | 60 seeded NPCs span more than 5 st and use all six extra voices (test) |

## Intelligibility (Whisper base.en)

`asr.json`: every re-rendered dialogue clip (133) and the re-cast peoples' species and generic auditions (42), before (the M5-VOICE-04 clips) and after. WER with numbers spelled out (as M5-VOICE-03); median / mean.

**Dialogue clips (133)**

| Speaker | Clips | Before | After | Worst before | Worst after |
|---|---|---|---|---|---|
| pip | 55 | 4.3% / 5.1% | 4.7% / 6.8% | 23% | 36% |
| auntie-ool | 32 | 25.3% / 41.1% | 20.4% / 23.1% | 347% (a decoder loop) | 57% |
| vess-nine | 19 | 11.1% / 11.9% | 10.3% / 11.7% | 40% | 47% |
| ink-in-a-cup | 13 | 4.7% / 7.6% | 10.0% / 10.4% | 27% | 27% |
| prism-under-rain | 11 | 10.0% / 13.3% | 13.8% / 15.2% | 50% | 39% |
| brrk-of-seven (garble lines with the translator) | 3 | 30.8% / 45.3% | 25.0% / 42.7% | 80% | 80% |
| **all** | 133 | 10.0% / 16.5% | 9.7% / 13.3% | | |

The garble lines score against the whole subtitle (the alien garble is never words); the translator's own words ("No language detected.", "Translator rebooting. Clicktrade thirty-one percent...") were heard in full. Worst clips after: `auntie-ool-route-call.route.p4` and `auntie-ool-procession-watch.routes.p4` (57%: "Wear a scarf. Comets can smell fear." heard as "Whereas our comments can smell fear"; 29-43% before); `vess-salvage-broker.cut` (47%: "Six in the hundred" read as numerals, "Sorrel's captains" as a name; 40% before); `pip-second-claim.note` (36%: "Ore Crown dispute: closed" heard "Or Crown Dispute Closed", the words there but the grammar lost; 14% before).

**Generic and species auditions (42; one short line each, so one word is 8-11%)**

| People | Before | After |
|---|---|---|
| glubbi | 7.7% / 69.0% (one decoder loop) | 19.2% / 18.0% |
| klykk (seeded NPCs among them) | 18.2% / 17.7% | 0.0% / 8.6% |
| ool | 37.5% / 35.4% | 12.5% / 16.7% |
| pelagi | 11.1% / 8.7% | 27.8% / 25.3% |
| quor | 12.5% / 9.6% | 6.2% / 12.5% |
| tessel | 12.5% / 13.9% | 12.5% / 19.4% |
| varkuun | 15.0% / 14.4% | 30.0% / 27.7% |

Pelagi's generic line ("Diplomacy is like water, captain. It finds the cracks.") loses "Diplomacy" to "The Plomacy" and sometimes "captain": the muffle the owner asked for costs consonants. Varkuun's generic line loses "seed" ("Bring me Steve capsules"). Both are for the owner's ear; Ink-in-a-Cup's and Vess Nine's real lines measure 10% median.

## Distinctness

- `node tools/voice/distinct.ts` (`distinctness.md`): **41 same-people pairs, 0 too close** (Ool, Pelagi, Quor and Varkuun each have one named speaker).
- The three machine voices, compared with the same rule on their audition clips (Tessel: species sample and templates A and B):

| Pair | Δ median f0 (st) | Δ centroid | Δ range (st) | Verdict |
|---|---|---|---|---|
| PIP / Translator | 5.96 | 20.4% | 7.36 | distinct |
| PIP / Tessel | 9.42 | 16.7% | 24.65 | distinct |
| Translator / Tessel | 3.47 | 4.7% | 32.01 | distinct |

PIP is high (230 Hz), stepped and buzzy with a saw vocoder; the translator is mid (163 Hz), flat (0.4 st of range), slow, ring-modulated; Tessel is low (134 Hz), square-vocoded and beeping.

## Byte-identical check

SHA-256 of every clip and audition before and after: **183 files changed** (`changed-clips.txt`): exactly the 133 dialogue clips of PIP (55), Auntie Ool (32), Ink-in-a-Cup (13), Prism-under-Rain (11), Vess Nine (19) and Brrk's three garble lines with the translator, plus 50 auditions (11 character clips of PIP, the translator, Auntie Ool, Ink, Prism and Vess; species and generic clips of Glubbi, Ool, Pelagi, Quor, Tessel and Varkuun; the three seeded Klykk NPCs). Every other clip (621 dialogue clips, 67 auditions) is byte-identical, including every approved voice.

## Not verified

- Nobody has listened. The author cannot hear; the choices are by measurement and a speech recogniser. The owner's ear decides every candidate.
- Whisper base.en is a stand-in for a listener; it is weak on names and numbers.
- `npm run qa:capture` not run (not asked); the clips were not played in the game.
