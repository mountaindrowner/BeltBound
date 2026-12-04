# The owner's round-3 voice picks, cast (M5-VOICE-07)

The owner picked one option per group on the review page (2026-12-04, about 15:05Z; `owner-picks-round3.json`, no notes). This ticket makes those picks the real cast and re-renders every clip they touch. No line's wording changed. The author cannot listen: every number comes from a measurement or a speech recogniser, and **every changed voice is a candidate until the owner listens.**

## What changed

| Who | Pick | Done |
|---|---|---|
| PIP | pip-b "B: talkbox robot" | Profile = option B exactly (am_puck 60% + am_michael 40%, speed 1.02, +4 st held near 220 Hz, 60% through a 24-band saw vocoder locked to that note); intercom preset crush 10 bits / 16 kHz / 20%. All 55 clips re-rendered. |
| Translator | translator-c "C: bored mainframe" | Profile = option C exactly (bf_emma + bm_lewis, gb, 0.84, flat 145 Hz, 5 st fall over 450 ms, drawl, ring, comb); system preset crush 6 bits / 9 kHz. Phrasing (0.45 s at commas, 0.7 s at full stops) is a profile setting, so it applies wherever the translator speaks (its parts in Brrk's three garble lines and one PIP line). The data chirps under alien lines come from the working/booting presets, not the translator's voice, so they are unchanged. |
| Klykk | jm_kumo 45% | Templates, NPCs, Brrk, Tikk, Zekk |
| Glubbi | eSpeak Caribbean | Templates, NPCs |
| Varkuun | pm_alex 45% | Templates, NPCs; Vess Nine left out |
| Ool | hm_omega 45% | Templates, NPCs, Auntie Ool |
| Nimbri | im_nicola 45% | Templates, NPCs, Sorrel, Rill |
| Thrum | eSpeak West Midlands | Templates, NPCs, Tuesday |
| Quor | ff_siwis 45% | Templates, NPCs, Prism (on top of M5-VOICE-06) |
| Tessel | eSpeak Lancashire | Templates, NPCs (on top of M5-VOICE-06) |
| Morrow | hm_omega 45% | Templates, NPCs |
| Pelagi | zm_yunjian 45% | Templates, NPCs (on top of M5-VOICE-06); Ink-in-a-Cup left out, deep-water byte-identical |
| Eidu | hm_omega 45% | Templates, NPCs, Nim, Tave (Tave also 0.8 st lower) |
| Humans | eSpeak Scottish | Lead decision, owner can overturn: about a third of generic NPCs (seeded; 88/300), alongside their existing readings; templates and the nine named humans unchanged. Audition npc-1 and npc-2 are Scottish. |

The accent is added the way the option adds it to template A: a 45% colour voice with the other weights scaled to 55%, or eSpeak regional phonemes. Named characters keep their own blend, pitch, formant, speed and effects. A test checks that each alien template A with its accent equals the option heard.

## How it is recorded

- `cast.json`: `generic[people].accent` (option id, mix or phonemes, NPC share, templates, named); speaker `peopleAccent: { off: true }` (Ink, Vess); PIP and translator blends; reviews. `profiles.json`: pip and translator from the options (translator gains `phrasing`); `recipes.json`: intercom and system crush.
- `tools/voice/cast.ts`: `withAccent`, `templateVoice`, `speakerVoice`, `hasAccent`; NPC accent from its own seeded draw. `recipes.ts`: `REGIONAL`, `accentSchema`, `phrased`. `render.ts`: renders voices with their accents, splits translator lines into phrases, `--list-stale`.
- `options.json`: the options not picked carry their M5-VOICE-06 crush, comb and stretch written out; all 58 options checked to resolve exactly as before; option clips byte-identical.
- `--list-stale`: exactly the 297 expected clips before, 0 after.

## Byte-identical check (`changed-clips.txt`)

297 dialogue clips changed (PIP 55, Sorrel 52, Brrk 42, Zekk 37, Auntie Ool 32, Rill 18, Tikk 16, Tave 14, Nim 11, Prism 11, Tuesday 9); 457 unchanged, including all of Ink's, Vess's and every human's. 91 auditions changed, 26 unchanged; 59 option files unchanged; nothing added or removed. A second audition render was byte-identical except Tave's two clips.

## Intelligibility (`asr.json`, Whisper base.en)

| Set | Clips | Before median / mean | After median / mean |
|---|---|---|---|
| Changed dialogue | 297 | 13.0% / 16.1% | 13.5% / 16.3% |
| Changed auditions | 91 | 12.5% / 15.7% | 21.4% / 24.3% |
| All | 388 | 12.5% / 16.0% | 14.8% / 18.2% |

Per speaker (mean): PIP 6.8→8.5, Brrk 13.9→16.7, Brrk translator lines 42.7→45.3, Tikk 11.9→19.0, Zekk 22.1→19.1, Sorrel 19.2→11.4, Rill 15.2→11.9, Nim 15.5→18.9, Tave 17.1→19.7, Auntie Ool 23.3→26.3, Tuesday 20.6→29.8, Prism 12.1→15.1. No named character rose more than 15 points, so none was adjusted or excluded for intelligibility. Worst after: the two Auntie Ool "Wear a scarf" clips (100%); zekk-shares.closed (100%, recogniser artefact "*BEEP*", trimmed clip heard correctly); generic.glubbi.npc-2 (92%); generic.quor.npc-2 (88%). Concern: Caribbean Glubbi template A 8%, but template B and NPCs lose "communal" (69-92%); no Glubbi has dialogue yet.

## Distinctness (`distinctness.md`)

41 same-people pairs, 0 too close after Tave -1.2 → -2 st (the first render flagged Nim/Tave: 0.7 st, 6.4%, 0.9 st); the pair now passes only on pitch range (2.04 st against 2.0). PIP vs translator: 217 vs 144 Hz (7.1 st), brightness 18% apart.

## Reviews

PIP and translator candidate (owner-picked, pending listen in context); accented peoples and named characters candidate "Accent applied, pending listen" (previous verdict kept in the note); human templates stay approved; Ink and Vess unchanged pending re-review; the species audition of an accented people shows the people's review.

## Checks

`npm run check` exit 0 (81 files, 1080 tests); `npm run build` exit 0; `qa:capture` not run.

## Not verified

Nobody has listened (PIP and translator in context, the accents on voices other than template A, Klykk androgyny with a man's colour voice at 45%). The human pool decision is the lead's. Glubbi's Caribbean B/NPC garble; Tuesday +9 points; Nim/Tave thin margin; Whisper is only a stand-in for a listener; no clip played in game.
