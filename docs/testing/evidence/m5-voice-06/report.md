# Voice review round 2 and option sets (M5-VOICE-06)

The owner's second round of verdicts is in `owner-verdicts-round2.json` (notes verbatim). This ticket does two things:

1. **Options for the owner to pick from** (nothing cast): four PIP voices, three translator voices and accent candidates for every people, in `audio/voice/auditions/options/` with `index.json`, from the recipe `audio/voice/options.json`.
2. **The approved-with-notes fixes**, applied to the cast: Prism-Under-Rain and Quor ring less and chime less often, Quor gets female generic variants, Pelagi loses the broad muffle for a mid-high dip and gets male generic variants, Tessel's beeps and chirps are quieter and its generic NPCs vary much more. Review statuses recorded.

No line's wording changed. The author cannot listen: every number here is a measurement or a speech recogniser, and **every changed voice and every option is a candidate until the owner listens.**

## What changed in the tools

- `tools/voice/options.ts` (new): the options recipe (`audio/voice/options.json`): groups, options, clips. An option is a cast voice written out, or a people's generic template with other Kokoro voices mixed into its blend; it can overlay its profile (motion, glitch, colour, stims) and preset, and ask for phrasing (each comma and sentence end its own phrase with a pause after it). Validated against the cast, profiles and recipes (every voice tracked, every value in range).
- `tools/voice/render.ts --options [--wer <asr.json>]`: renders every option into `audio/voice/auditions/options/` and writes `index.json`; `--wer` folds the recogniser's word error rate into the index (per option, the mean over its clips). Rendering twice gave byte-identical clips. The audio build reads only `audio/voice/clean/`, so options are never shipped (test).
- `tools/voice/kokoro.py`: an accent may be `espeak:<variant>`, one of eSpeak NG's regional English voices (Scottish, Lancashire, West Midlands, RP, Caribbean, New York City; never MBROLA). The words are then phonemised by that variant, phrase by phrase, and only diphthongs and affricates are mapped to Kokoro's symbols, so the variant's own vowels, r and th reach the model. Used by options only; the cast still allows `us` and `gb`.
- `tools/voice/motion.ts`: optional `fall` (each phrase's last N ms glides down by N semitones, after flattening): the translator options' falling, deadpan line ends. Uses no random numbers.
- `tools/voice/timbre.ts` / `recipes.ts`: a body peak may have a negative gain (a dip: Pelagi's mid-high cut).
- `tools/voice/chain.ts` / `recipes.ts`: optional colour `chirps` scales the translator's data chirps under one voice (Tessel: 0.5).
- `tools/voice/cast.ts`: a people's variation may carry a `lean`: a share of the NPCs take one voice from a list at 50-70% of the blend, with its own pitch and formant offset (a profile pitched for one sex needs that to sound like the other). Absent, nothing changes and no random numbers are drawn.
- `audio/voice/recipes.json`: SHA-256 records for the nine Kokoro voices the options use for the first time (em_alex, ff_siwis, hm_omega, im_nicola, if_sara, jm_kumo, pm_alex, zm_yunjian, am_adam); the files were already on disk from the pinned download and their sums were checked equal to the Hub's in M5-VOICE-03 (not re-checked here: no network). Recipe hashes do not include the engine list, so no clip re-rendered for this.

## Per change (applied to the cast)

| Voice | Owner | What was done | Measured |
|---|---|---|---|
| **Prism-Under-Rain**, Quor profile | "Too much ringing too frequently"; Quor "Solid style" | Chimes about half as often (in pauses 0.45 → 0.2, between phrases 0.55 → 0.25) and quieter (level 0.3 → 0.22); the comb's feedback 0.55 → 0.4; the crystal shine's feedback 0.75 → 0.5 and mix 0.5 → 0.4. Pitch, gravel, slowness and the shine itself kept. | The pitch tracker no longer locks onto the ring: Prism's "median f0" read 360 Hz in M5-VOICE-05 (the comb, not her voice) and reads 159 Hz now; centroid 2241 → 2166 Hz. Prism's 11 dialogue clips: WER median 12.5% → 11.8%, mean 14.9% → 12.1%. |
| **Quor** generic | "add some female variants" | Quor's own variation with a lean: 60% of generic NPCs take a woman's voice (bf_isabella, bf_emma, af_nicole, af_bella or af_sky) at 50-70% of the blend, pitched 2.5 st up with formants ×1.05 (the Quor profile sits 3 st down, so without that she would still sound like a man). Templates A and B unchanged. | 60 seeded NPCs: 20 or more lean female (test); seed npc-1 in the audition is one of them (af_nicole 64%, +2.5 st). Generic auditions WER median 6.2% → 6.2%. |
| **Pelagi** | "Still muffled so maybe just lower the mid-high frequencies and add some male variants" | The 2.8 kHz low-pass is gone. In its place a broad dip centred on 2.4 kHz (Q 0.75, about 1.5-4 kHz) and a lift at 5.2 kHz that gives back the top air the translator band leaves, for consonants; the 350 Hz boom kept. Pelagi's own variation: half the generic NPCs lean to a man's voice (am_michael, am_onyx, am_fenrir, bm_george, bm_lewis) at 50-70%, 2 st down, formants ×0.96. | Pelagi generic and species auditions: WER median 27.8% → 9.4%, mean 25.3% → 6.8% ("Diplomacy" now heard). Two of the three audition NPCs lean male (npc-2 am_michael 87%, npc-3 am_fenrir 56%). |
| **Ink-in-a-Cup** | not re-reviewed | Left exactly as M5-VOICE-05 made her: a new cast effect `deep-water` carries the old muffle onto her, so her clips are byte-identical. Moving her to the new Pelagi sound is one line (drop the effect) once the owner has listened. | 13 clips unchanged (SHA-256). |
| **Tessel** | "great stuff just lower the volume of the beeps and chirps and add more variants" | Beeps at half the level (0.3 → 0.15, -6 dB); the translator's data chirps under a Tessel at half their level (`chirps` 0.5). Tessel's own variation, like Klykk's: ±3.5 st, ±8% formant, ±10% speed, every NPC takes one extra voice (four women, four men) at 30-45%, and the pool gains three machine notes (the monotone and its square carrier held at 108, 158 or 185 Hz instead of 130; the monotone flattens 92% of any pitch offset, so the note is what actually changes a Tessel's pitch) and chorus-light. | 60 seeded NPCs use all three notes and 8+ voices; every NPC profile validates (test). Generic auditions WER median 12.5% → 0.0%, mean 19.4% → 6.9%. |
| Ool, Auntie Ool, Glubbi, Klykk, Varkuun | approved | Review statuses set to approved; no sound change. | Byte-identical. |
| Vess Nine, Ink-in-a-Cup | not re-reviewed | Statuses left as candidate; no sound change. | Byte-identical. |
| PIP, translator | redo | Left as M5-VOICE-05 made them, statuses candidate with notes pointing at the options. | Byte-identical. |

## Options (`audio/voice/auditions/options/index.json`)

WER is Whisper base.en against the words (numbers spelled out), the mean over the option's clips. PIP's first line begins with the name "Brrk's", which the recogniser never gets ("Burks", "Berg's", "Birk's"): one word of eleven, so **4.6% is the floor for PIP**.

### PIP (4 options; lines `brrk-first-contact.diagnostic.p2`, `pip-farwatch.plates.p2`)

Every option: only men's voices in the blend (M5-VOICE-05 had af_sky at 40%, the likely cause of "too feminine"), pitched up 3.5-6 semitones and pulled toward a high note (190-270 Hz, a different one each), formants at or below 1.0 (M5-VOICE-05: ×1.12, a smaller and more feminine head), the intercom preset.

| Option | What it does | Median f0 | Range | Centroid | WER |
|---|---|---|---|---|---|
| A: boyish robot | am_puck, am_echo, am_michael; +5 st pulled toward 240 Hz, formants ×0.97; semitone-stepped pitch with playful lifts; a third through a saw vocoder (the buzz); crush; servo whirrs and bleeps | 201 Hz | 12.2 st | 2094 Hz | 4.6% |
| B: talkbox robot | am_puck, am_michael; +4 st held almost on one note (220 Hz); 60% through a 24-band vocoder on a saw carrier locked to that note; a little dry voice under it for consonants | 217 Hz | 1.0 st | 1789 Hz | 9.1% |
| C: chiptune bot | am_puck, am_echo; +6 st pulled toward 270 Hz (the highest), snapped to whole-tone steps with frequent leaps; 40% through a square-wave vocoder following the steps; 6-bit crush at 8 kHz; chirpy bleeps only | 221 Hz | 11.7 st | 2137 Hz | 4.6% |
| D: tin-can servo | am_michael, am_puck; +3.5 st pulled toward 190 Hz (the lowest), formants left at 1.0 (higher, not smaller); ring modulator at 150 Hz (a motor's buzz); no vocoder; inside a small tin body (metal resonances at 1.15 and 2.7 kHz, a short ringing comb, tight reflections); servo whirrs | 173 Hz | 6.3 st | 2056 Hz | 4.6% |
| (PIP now, M5-VOICE-05) | am_puck + af_sky, +6 st, formants ×1.12 | 230 Hz | 7.8 st | 1737 Hz | |

No real character's voice or sounds imitated; broad direction only (a small, eager robot).

### Translator (3 options; line `brrk-first-contact.diagnostic`)

Every option: a woman's and a man's voice averaged half and half, a monotone at 144-155 Hz (below every PIP option), slow (0.84-0.88), the `system` preset, and the delivery the tools can give to "sarcastic": every comma and full stop its own phrase with a bored pause after it, and each phrase sagging down at its end (`fall`).

| Option | What it does | Median f0 | Range | WER |
|---|---|---|---|---|
| A: deadpan clerk | af_nicole + am_michael; flat at 155 Hz; 4 st fall over the last 380 ms of each phrase; the odd stressed word drawn out (×1.25-1.45); pauses 0.35 s (comma), 0.6 s (sentence); ring modulator | 155 Hz | 21.4 st (the tracker counts the falls and stretches) | 0.0% |
| B: vocoded monotone | am_echo + af_nicole; locked to 150 Hz, half through a square-wave vocoder on that note (an old terminal humming the words); 3 st falls; pauses | 150 Hz | 1.6 st | 7.7% |
| C: bored mainframe | bf_emma + bm_lewis (British); flat at 145 Hz, long 5 st falls, stronger drawl, long pauses; heavier ring and crush | 144 Hz | 2.8 st | 0.0% |

Every PIP option against every translator option: 1.9-7.4 semitones apart in median pitch and distinct by the distinctness rule (`options-measurements.md`; 0 of 12 pairs too close). PIP options against each other: 0 of 6 too close (a first set had A, C and D within a semitone of each other, flagged by the rule, so each was moved to its own note).

### Accents (12 groups, one per people with generic templates)

The 13th people in the content, the ship intelligence, is PIP (the PIP group above), so it has no accent group. Each group: template A saying the people's generic line as cast now (option 0, for reference), then two or three candidates. Nothing applied to the cast.

| People | 0: as cast | Candidates (WER) |
|---|---|---|
| Humans | 8.3% | A: Scottish 16.7%; B: Caribbean 16.7%; C: Lancashire 8.3% |
| Klykk | 0% | A: Scottish 9.1%; B: Spanish colour 0%; C: Japanese colour 0% |
| Glubbi | 30.8% | A: Caribbean 7.7%; B: New York 7.7%; C: Spanish colour 7.7% |
| Varkuun | 20% | A: Caribbean 20%; B: Brazilian Portuguese colour 20%; C: Mandarin colour 20% |
| Ool | 12.5% | A: Lancashire 12.5%; B: Hindi colour 12.5%; C: Spanish colour 12.5% |
| Nimbri | 44.4% | A: Spanish colour 11.1%; B: Italian colour 11.1%; C: Brazilian Portuguese colour 11.1% |
| Thrum | 0% | A: West Midlands 12.5%; B: Scottish 12.5%; C: Italian colour 0% |
| Quor | 25% | A: West Midlands 0%; B: Scottish 12.5%; C: French colour 12.5% |
| Tessel | 0% | A: Lancashire 16.7%; B: French colour 0%; C: Hindi colour 0% |
| Morrow | 0% | A: Spanish colour 0%; B: Hindi colour 10% (only two survived) |
| Pelagi | 0% | A: Caribbean 11.1%; B: French colour 0%; C: Mandarin colour 0% |
| Eidu | 25% | A: New York 8.3%; B: Hindi colour 8.3%; C: West Midlands 16.7% |

The lines are short (8-12 words), so one misheard word is 8-12%; every kept candidate is at most two words off and no worse than its people's own reference by more than one word. Varkuun's line loses "seed" in every version, the reference included. Candidates were chosen from 13 tried per people (156 clips; all results in `accent-exploration-asr.json`), mixing phoneme accents and voice colours and spreading different accents across peoples.

## The accent finding, in plain words

- **A real accent is possible: from the phonemes.** Kokoro speaks whatever phonemes it is given. Feeding it eSpeak NG's regional English pronunciations changes the vowels, the r and the th: Scottish "berth" becomes /beθ/, West Midlands "mind" becomes /mɔɪnd/, Caribbean "the" becomes /də/ and "berth" /bɜːt/, New York "berth" /bəɪθ/. The speech recogniser's mistakes on these clips are exactly those features ("Beth six", "Moin the drones they buoy", "Burt six", "Both sixes"), which is good evidence that the accent comes through. eSpeak's regional rules are rough, though: on some lines they broke words (Klykk's "half a" became "hoff at"; West Midlands and Lancashire broke Glubbi's and Klykk's lines; Scottish broke Nimbri's and Tessel's), and those were dropped. Whether each one sounds like a convincing Glaswegian or Trinidadian rather than a caricature is for the owner's ear.
- **British against American is a real accent too**, and already in the cast: misaki has separate British and American dictionaries (non-rhotic "yours" /jɔːz/, "drones" with /əʊ/). Swapping it alone moved the human line about half as far (by an MFCC distance) as swapping to a different speaker. Received Pronunciation from eSpeak was tried as a candidate and is mostly the same thing.
- **A non-English voice mixed into the blend is a colour, not an accent.** Kokoro's Spanish, French, Hindi, Italian, Japanese, Portuguese and Mandarin voices mixed in at 35-55% leave the phonemes English (the words are read by the English dictionaries either way). They clearly change the voice, its timbre and rhythm (the Spanish, Portuguese and Italian voices speak 9-14% faster; the measured distance from the base voice is 0.7-1.45, against 1.52 for a different English speaker), and they rarely cost words. But because no vowel or consonant changes, they will most likely read as "a different voice" or "a slight foreign lilt", not as a recognisable Spanish or Indian English accent. They are labelled "colour" in the options so the owner knows what they are.
- No people was skipped outright, but Morrow kept only two candidates (every phoneme accent broke its short auction line), and Nimbri's candidates are all colours (every phoneme accent kept at least one break around the name "Rill").

## Intelligibility of the re-rendered clips (`asr.json`)

| Set | Clips | Before (M5-VOICE-05) median / mean | After median / mean |
|---|---|---|---|
| Prism-Under-Rain dialogue | 11 | 12.5% / 14.9% | 11.8% / 12.1% |
| Pelagi species + generic auditions | 6 | 27.8% / 25.3% | 9.4% / 6.8% |
| Quor species + generic auditions | 6 | 6.2% / 12.5% | 6.2% / 8.3% |
| Tessel species + generic auditions | 6 | 12.5% / 19.4% | 0.0% / 6.9% |
| All 31 changed files (incl. Prism's two character auditions) | 31 | 12.5% / 17.4% | 9.4% / 9.1% |

Worst after: `prism-under-rain-vault.order.p2` (30%: "I am poised to keep one quiet" heard as "I am Paul to keep one quiet", "Meridian's" lost; 15% before) and `species.tessel` (33%, unchanged: "Unit zero four, formerly zero three" read as numerals).

## Distinctness (`distinctness.md`)

`node tools/voice/distinct.ts`: **41 same-people pairs, 0 too close.**

## Byte-identical check

SHA-256 of every clip and audition before and after: **31 files changed** (`changed-clips.txt`): Prism-Under-Rain's 11 dialogue clips and 20 auditions (her two character clips; species, generic A/B and three seeded NPCs for Pelagi, Quor and Tessel). Every other dialogue clip (including all of Ink-in-a-Cup's) and every other audition is byte-identical. 58 option clips added under `audio/voice/auditions/options/` (2.0 MB; not shipped).

## Not verified

- Nobody has listened. The author cannot hear; every choice is by measurement and a speech recogniser. Above all: whether the PIP options sound young, male and fun rather than feminine, whether the translator options sound sarcastic (the tools can only give slowness, pauses, falls and drawl), and whether any accent candidate sounds like the accent it is named after.
- Whisper base.en is a stand-in for a listener; it is weak on names and numbers, and on one short line one word is 8-12%.
- The nine newly recorded Kokoro voice sums were checked against the Hub in M5-VOICE-03, not again in this ticket (no network). jm_kumo's training source is not confirmed (noted in recipes.json).
- `npm run qa:capture` not run (not asked); no clip was played in the game.
