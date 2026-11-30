# M5-VOICE-02 listening page: species voices, chapter 1 re-rendered

**Nobody has listened to any of this.** No person has heard these clips: the authoring session cannot listen. Every clip here was made, measured and machine-transcribed. Whether the pitch movement sounds alive or seasick, whether the Klykk voice reads as neither male nor female, and whether the stims are charming or annoying are all still open until the owner listens. All of it is candidate audio until the owner approves it in `docs/production/ART_REVIEW.md`.

What the owner asked for (2026-11-30): more distortion, pitch that moves in the voice itself (not only fuzz on top), keep the repeats and stutters, a vocal profile per species, and the Klykk androgynous and mid-pitched with little vocal stims.

## Where to start

1. **Before and after** (4 Brrk lines, v01 then v02, both at -18 LUFS):

| Line | v01 (M5-VOICE-01) | v02 (this batch) | Whisper WER v01 → v02 | Words lost, v02 |
|---|---|---|---|---|
| Booting, after the smack | [v01](before-after/brrk-first-contact.booting.v01.mp3) | [v02](before-after/brrk-first-contact.booting.v02.mp3) | 0.29 → 0.42 | 5/23: the deliberate "con, con, con… contraption" glitch (lost in v01 too) and "distress" heard as "stress" |
| Hail, translator working | [v01](before-after/brrk-first-contact.hail.v01.mp3) | [v02](before-after/brrk-first-contact.hail.v02.mp3) | 0.00 → 0.05 | 0/41 (one extra word heard) |
| Freed, no charge (with clicks) | [v01](before-after/brrk-first-contact.freed-gift.v01.mp3) | [v02](before-after/brrk-first-contact.freed-gift.v02.mp3) | 0.12 → 0.08 | 2/57: "Klykk" → "click", "favour" → "paper" |
| The Clicktrade lesson | [v01](before-after/brrk-first-contact.lesson.v01.mp3) | [v02](before-after/brrk-first-contact.lesson.v02.mp3) | 0.17 → 0.31 | 8/35: mostly the Clicktrade words (vek-tak, tsk-ri; v01 lost 6), plus "loan" and "follows always" |

2. **Chapter 1 as shipped**: the 11 clips below (also in `audio/voice/clean/`, which the game plays).
3. **The other peoples**: 20 sample lines, two per people, below. Not wired to any dialogue.

## What changed in the chain

The voice now moves before the translator's fuzz is put on it. New stages, in order, per spoken segment (`tools/voice/motion.ts`, our own TypeScript, no new dependency; seeded from the line id, so a re-render is byte-identical: a full render, then `hail` and `booting` again, left all 11 SHA-256s unchanged):

| Stage | What it does | Settings (Klykk, at the `working` preset) |
|---|---|---|
| Word repeats with a pitch step | at a syllable onset, the first 110-200 ms of the word is played once per step, each a step higher, with a short gap, then the word ("con- con- contraption") | 0.12 per second; steps +3 and +6 semitones (one or both); gap 35 ms |
| Pitch and formant motion (TD-PSOLA) | pitch-synchronous overlap-add: f0 tracked per 5 ms (YIN), two-period Hann grains placed at the new pitch spacing (formants kept), each grain resampled by the formant ratio (formants moved on their own) | base +0.4 semitone, formant ×0.97 |
| — slow drift | cosine-eased random pitch targets | ±1.6 semitones, a new target every 1.3 s |
| — wobble | an LFO whose rate wanders | ±0.45 semitone at 5.5 Hz |
| — sudden jumps | at stressed syllable onsets, a 10 ms step, held, then a 30 ms return | 0.45 per second, 2-5 semitones, 90-220 ms, 75% upward |
| — formant wobble | the formant ratio swings slowly | ±3% at 0.7 Hz |
| — flatten / quantize | pulls toward one pitch / snaps to a step grid (Tessel, Nimbri, Quor) | off for Klykk |
| Chorus / double voice | extra PSOLA copies at small offsets (Glubbi, Thrum, Pelagi) or a second voice at an interval, late (Eidu) | off for Klykk |
| Tape slow-down | a word read at a speed sagging from 1 to the depth (pitch and speed drop together), then snapping back | 0.05 per second, 220-380 ms, down to ×0.62 |
| Granular stretch | a word re-read by 35 ms grains at 1/factor speed with ±3 ms jitter (drawn out, pitch kept, smeared) | 0.05 per second, 120-220 ms, ×1.8-2.6 |

The translator state scales all of this (`motion` in each preset of `audio/voice/recipes.json`): `system` (the translator's own lines) pitch ×0.5, jumps ×0.6, no glitches; `working` ×1; `heavy` 1.4 / 1.8 / 1.8; `booting` 1.8 / 3 / 3.2; `dead` 2 / 2.5 / 2. Jump size grows with the square root of the jump scale (at most ×2). Measured on a Klykk sentence (the motion stages alone, glitches off so frames line up): at `working` the imposed pitch moves with a standard deviation of 1.45 semitones (5th to 95th percentile -1.3 to +2.8, peak +3.6); at `booting` 4.6 semitones (-9.5 to +7.3, peak +8.4).

After the motion, the translator fuzz as before, stronger at `working` than v01's "medium": warble 0.55 ms (was 0.4), ring-mod 0.16 (0.12), flanger 0.26 (0.22), band 300-3800 Hz (280-4000), 8-bit crush at 11 kHz mixed 0.45 (9-bit, 0.40), stutters 0.12/s (0.07), dropouts 0.3/s (0.25), chirps 0.06/s (0.04), crackle 4/s (3). Then the species colour (its own ring-mod and a tuned comb) and the species stims in the pauses, before the crush.

## The Klykk voice and stims

- **Voice**: Kokoro `af_heart` (American female, grade A) and `am_puck` (American male, C+), their style vectors averaged half and half (`tools/voice/kokoro.py` now takes a blend). On the test sentence the blend's median f0 is 158 Hz, between `af_heart`'s 203 Hz and `am_puck`'s 117 Hz (the usual male and female ranges meet around 145-175 Hz); the profile lifts it 0.4 semitone and pulls the formants 3% darker, toward the middle; with the motion on, the median is 174 Hz. Speed 1.04, US lexicon.
- **Stims** (`tools/voice/stims.ts`, all synthesised; nothing sampled from any recording): mandible **clicks** (a resonant noise burst at 3.2 kHz with a low knock, as before), **tics** (two quick higher clicks 12-22 ms apart), **chirps** (45-90 ms rising squeaks from 1.8-2.6 kHz, pulsed at 90-160 Hz like stridulation), **hums** (140-260 ms closed-mouth "mm" near the voice's pitch, six harmonics through a 900 Hz low-pass, a slight glide) and **trills** (160-280 ms rolled "brrr": a buzzy tone at about twice the voice's pitch, amplitude-modulated at 22-32 Hz). Weights 0.35 / 0.25 / 0.15 / 0.12 / 0.13; level 0.32 of the speech's peak; a stim in half the pauses inside a phrase and between 60% of phrase pairs. The chapter 1 recipes also place them by hand: a trill after Brrk's opening clicks and a chirp before the translator gives up (`static`), a tic between the wave's clicks, a trill and a hum among Brrk's pointed clicks outside the diagnostic, a chirp as Brrk's voice comes through the reboot.
- The translator's own status lines ("No language detected", "Translator rebooting", the diagnostic) stay in its own voice (`bf_emma`, profile `translator`), barely moving, so the player still hears which is the machine and which is Brrk.

## A vocal profile per people

`audio/voice/profiles.json`, validated by `readProfiles` in `tools/voice/recipes.ts` against `content/species.json` (every people except PIP's ship-AI kind has exactly one profile under its own name; unknown species, untracked voices, unknown stim kinds and an untranslated profile with a voice are refused; tests in `tests/unit/voice.test.ts`). Each profile also carries a `brief` from the masterplan's species table (v1.1 §3) and a `note` saying what it reaches for.


What each is reaching for (the masterplan's description, then the sound):

- **Klykk** (insectoid, three arms, folding mandibles; Clicktrade's paired consonants): androgynous and mid-pitched, quick and twitchy pitch, rising jumps, repeats a third and a tritone up, a faint 31 Hz buzz and a chitin comb; clicks, tics, chirps, hums, trills.
- **Glubbi** (gelatinous people in tanks, communal memory, leak thoughts): an ensemble speaking as one: a two-voice chorus, a liquid quiver (fast wobble and wobbling formants), repeats a step and a fifth up as others chime in; bubbles and gurgles.
- **Varkuun** (mineral-plated, six-eyed; prestige; Vark's emphatic stress): big and low (-3.5 semitones, formants ×0.9), frequent upward jumps on stressed words, repeats stepping down, a plated comb; rumbles and plate clacks.
- **Ool** (floating gas-sacs; long pauses are respect): slow (speed 0.9), wide slow pitch contours, the most tape sags and stretches, pauses written into the lines; breaths.
- **Nimbri** (small avian gliders, choirs and couriers; Harmonic's contour and pitch): small and high (+3 semitones, formants ×1.08), wide contours, pulled toward one high note so speech leans into a chant, repeats a fourth and a fifth up; whistles and chirps.
- **Thrum** (colonial fungi, one mind or several): a three-voice chorus spread under a semitone (several members saying the line) and repeats a fourth down (another member agreeing late); spore pops and a filament hum.
- **Quor** (crystalline, resonance is speech): no wobble; pitch snapped to whole tones and jumps of a fourth or fifth, so lines ring in steps; a high-feedback comb at 880 Hz rings through the vowels; struck-crystal chimes.
- **Tessel** (modular synthetic people): pulled 85% of the way to a 135 Hz monotone, broken by sudden glitch steps; repeats at the same pitch (a buffer replaying); a 60 Hz ring; data beeps.
- **Morrow** (nocturnal burrowers; privacy and silence): hushed, a soft close voice, little movement and few glitches, the quietest stims (sniffs, breaths). Some Morrow are loud performers (Mox): a character override would be a later addition.
- **Pelagi** (cephalopods in exosuits; colour patterns carry intent): formants that waver like a colour shift (±8% at 1.8 Hz), one chorus voice for the suit speaker; burbles and bubbles.
- **Eidu** (ribbon symbionts around hosts; the two may disagree): a second voice a fifth up and 45 ms late (the symbiont saying it too), repeats that jump a fifth; two-tone duet chirps.
- **Humans**: speak Trade Basic; no translator, no voice (unchanged).

Every setting:

| Profile | Voice (blend @ speed) | Pitch / formant | Drift / wobble | Jumps | Repeats (steps) / tape / stretch per s | Colour | Stims |
|---|---|---|---|---|---|---|---|
| translator | bf_emma @ 1 (gb) | +0 st / ×1 | 0.3 st per 1.5 s / 0.08 st @ 3 Hz | 0.15/s, 1–2 st, 80–140 ms, 50% up | 0 (—) / 0 (to ×0.6) / 0 (×1.8–2.5) | — | — |
| human | — (Trade Basic, not translated) | — | — | — | — | — | — |
| klykk | af_heart 0.5 + am_puck 0.5 @ 1.04 (us) | +0.4 st / ×0.97; formant wobble 3% @ 0.7 Hz | 1.6 st per 1.3 s / 0.45 st @ 5.5 Hz | 0.45/s, 2–5 st, 90–220 ms, 75% up | 0.12 (3, 6) / 0.05 (to ×0.62) / 0.05 (×1.8–2.6) | ring 31 Hz 0.08; comb 1250 Hz fb 0.35 mix 0.12 | click 0.35, tic 0.25, chirp 0.15, hum 0.12, trill 0.13 (level 0.32, pauses 0.5, between 0.6) |
| glubbi | af_bella 0.6 + am_fenrir 0.4 @ 1 (us) | +1.5 st / ×1.05; formant wobble 6% @ 2.5 Hz | 1.5 st per 1 s / 0.6 st @ 7 Hz | 0.25/s, 2–4 st, 100–200 ms, 60% up | 0.15 (2, 7) / 0.06 (to ×0.65) / 0.06 (×1.8–2.4) | chorus 2× ±0.35 st 0.45 | bubble 0.8, burble 0.2 (level 0.3, pauses 0.5, between 0.5) |
| varkuun | am_fenrir 0.7 + bm_george 0.3 @ 0.96 (us) | -3.5 st / ×0.9; formant wobble 2% @ 0.5 Hz | 0.8 st per 2 s / 0.2 st @ 3 Hz | 0.5/s, 3–6 st, 120–260 ms, 90% up | 0.08 (-2, -4) / 0.06 (to ×0.55) / 0.03 (×1.6–2.2) | ring 22 Hz 0.1; comb 180 Hz fb 0.4 mix 0.1 | rumble 0.7, click 0.3 (level 0.34, pauses 0.45, between 0.5) |
| ool | bf_isabella 0.6 + bm_fable 0.4 @ 0.9 (gb) | -1.5 st / ×0.94; formant wobble 4% @ 0.4 Hz | 1.8 st per 2.5 s / 0.3 st @ 1.8 Hz | 0.12/s, 1–3 st, 150–300 ms, 50% up | 0.04 (-3) / 0.07 (to ×0.7) / 0.07 (×1.8–2.4) | comb 90 Hz fb 0.3 mix 0.08 | breath 1 (level 0.3, pauses 0.6, between 0.7) |
| nimbri | af_nicole 0.5 + af_bella 0.5 @ 1.1 (us) | +3 st / ×1.08; flatten 0.35 → 330 Hz; formant wobble 2% @ 1 Hz | 2 st per 0.8 s / 0.4 st @ 6.5 Hz | 0.4/s, 3–7 st, 90–200 ms, 60% up | 0.14 (5, 7) / 0.03 (to ×0.7) / 0.05 (×1.8–2.4) | comb 2400 Hz fb 0.25 mix 0.08 | whistle 0.8, chirp 0.2 (level 0.28, pauses 0.5, between 0.6) |
| thrum | bm_fable 0.5 + af_nicole 0.5 @ 0.92 (gb) | -1 st / ×0.96; formant wobble 3% @ 0.6 Hz | 1 st per 1.8 s / 0.2 st @ 2 Hz | 0.2/s, 2–4 st, 120–240 ms, 50% up | 0.1 (-5) / 0.04 (to ×0.6) / 0.06 (×1.8–2.6) | chorus 3× ±0.8 st 0.55 | spore 0.7, hum 0.3 (level 0.3, pauses 0.5, between 0.6) |
| quor | bf_emma 0.5 + bm_george 0.5 @ 0.98 (gb) | +0 st / ×1.02; quantize 2 st | 0.5 st per 2 s / 0 st @ 0 Hz | 0.4/s, 5–7 st, 120–240 ms, 50% up | 0.08 (7, 12) / 0 (to ×0.7) / 0.08 (×2–3) | comb 880 Hz fb 0.6 mix 0.3 | chime 1 (level 0.3, pauses 0.45, between 0.55) |
| tessel | am_michael 0.6 + bf_emma 0.4 @ 1 (us) | +0 st / ×1; flatten 0.85 → 135 Hz | 0.2 st per 2 s / 0 st @ 0 Hz | 0.3/s, 4–7 st, 80–180 ms, 60% up | 0.1 (0, 0) / 0.03 (to ×0.6) / 0.05 (×2–3) | ring 60 Hz 0.15; comb 400 Hz fb 0.3 mix 0.1 | beep 1 (level 0.26, pauses 0.45, between 0.6) |
| morrow | af_nicole 0.7 + bm_fable 0.3 @ 0.95 (us) | -1.5 st / ×0.93; formant wobble 2% @ 0.3 Hz | 0.6 st per 2 s / 0.15 st @ 2 Hz | 0.15/s, 2–3 st, 100–200 ms, 50% up | 0.05 (-2) / 0.04 (to ×0.65) / 0.03 (×1.6–2) | — | sniff 0.6, breath 0.4 (level 0.22, pauses 0.45, between 0.5) |
| pelagi | af_heart 0.6 + am_michael 0.4 @ 1 (us) | +0.5 st / ×1; formant wobble 8% @ 1.8 Hz | 1.2 st per 1.2 s / 0.4 st @ 4 Hz | 0.3/s, 2–5 st, 100–220 ms, 60% up | 0.08 (3) / 0.05 (to ×0.65) / 0.05 (×1.8–2.4) | comb 700 Hz fb 0.2 mix 0.08; chorus 1× ±0.25 st 0.3 | burble 0.7, bubble 0.3 (level 0.28, pauses 0.5, between 0.55) |
| eidu | am_puck 0.5 + af_bella 0.5 @ 1.02 (us) | +1 st / ×1.02; formant wobble 3% @ 0.6 Hz | 1 st per 1.4 s / 0.3 st @ 4.5 Hz | 0.35/s, 2–5 st, 100–200 ms, 65% up | 0.1 (7) / 0.04 (to ×0.65) / 0.04 (×1.8–2.4) | double +7 st 45 ms 0.4 | duet 1 (level 0.28, pauses 0.45, between 0.6) |

## Whisper, the machine stand-in for a listener

Whisper base.en (ONNX, `tools/voice/asr-check.py`) transcribed every clip, the v01 clips again for comparison. "WER" is its word error rate against what the translator was asked to say (insertions from repeats count against it). "Words lost" counts only the asked-for words Whisper did not hear (deleted or substituted), after normalising number words against digits, British against American spelling and hyphen splits, which a listener would not count against the voice. Raw transcripts and the alignment: [`asr.json`](asr.json).

The rule for this batch: working lines lose at most about 25% of their words. Every working line holds it: 0 to 23% lost, the most on `lesson` (its Clicktrade words, which v01 lost too, plus "loan" and "follows always"), then `lesson-2` (16%: "Tak-tak-sandvik" heard as "Tax tax sandwich", lost in v01 too). Two Whisper slips worth knowing: in `freed-sandwich` it heard "belt-lichen on rye" as "felt like an unripe" (v01: "belt like an on rye"), and in `freed-paid` "credits" as "quidets". A first render of `leads` made Whisper write a swear word for "ferrite" (a repeat landing on its first syllable); the line now carries `"seed": 2`, which re-rolls where its glitches fall, and Whisper hears "ferrite" plainly. A person may still hear something different from a recogniser.

## Chapter 1, every clip (the Klykk profile)

All mono MP3, 48 kbps, 24 kHz, -18.1 to -18.3 LUFS integrated, true peak -2.0 to -3.0 dBTP (ceiling -2.0), measured with ffmpeg `loudnorm` on the encoded files. 944 KB in all (v01: 892 KB). In the game the Voices group plays them as before.

| # | Clip | Preset | v01 → v02 length | LUFS / true peak | Whisper heard (v02) | WER v01 → v02 | Words lost (v02) |
|---|---|---|---|---|---|---|---|
| 1 | [`static`](clips/brrk-first-contact.static.mp3) | dead | 9.7 → 10.6 s | -18.2 / -2.2 | No language detected. | 0.00 → 0.00 | 0/3 (0%) |
| 2 | [`static-wave`](clips/brrk-first-contact.static-wave.mp3) | dead | 7.4 → 7.8 s | -18.2 / -2.0 | Still no language detected. Waving is not a language. | 0.00 → 0.00 | 0/9 (0%) |
| 3 | [`diagnostic`](clips/brrk-first-contact.diagnostic.mp3) | system | 7.2 → 8.5 s | -18.2 / -2.9 | Diagnostic running. Time remaining 3 hours 59 minutes. Please enjoy this silence. | 0.23 → 0.23 | 0/12 (0%) |
| 4 | [`booting`](clips/brrk-first-contact.booting.mp3) | booting | 17.1 → 18.4 s | -18.3 / -3.0 | Translator rebooting, click trade 31%. Contractor, this is a sandwich correction and the stress call, repeat distress. Also slightly sandwich. | 0.29 → 0.42 | 5/23 (22%): con→∅, con→∅, con→∅, contraption→∅, distress→stress |
| 5 | [`hail`](clips/brrk-first-contact.hail.mp3) | working | 13.9 → 15.6 s | -18.2 / -2.7 | As I was saying, contractor, you have arrived at the precise moment of my embarrassment. My sandwich press has welded itself to the favor ledger, and the ledger error is bolted to the engine. I cannot move, and worse, I cannot eat. | 0.00 → 0.05 | 0/41 (0%) |
| 6 | [`freed-gift`](clips/brrk-first-contact.freed-gift.mp3) | working | 19.5 → 20.3 s | -18.2 / -2.8 | No charge, then I am in your debt and a click in debt is a dangerous friend. Take one on 150 credits. This is not payment. It is a deposit against the paper which remains outstanding and enormous. I have written it down three times one per arm. That means hello and that my ledger is open to you. | 0.12 → 0.08 | 2/57 (4%): klykk→click, favor→paper |
| 7 | [`freed-paid`](clips/brrk-first-contact.freed-paid.mp3) | working | 11.5 → 11.6 s | -18.1 / -2.6 | A clean transaction, 250 quidets, letter balanced, nobody owes anybody. How restful, how slightly deeply disappointing. As we say, hello, ledger open. | 0.17 → 0.29 | 2/21 (10%): credits→quidets, ledger→letter |
| 8 | [`freed-sandwich`](clips/brrk-first-contact.freed-sandwich.mp3) | working | 14.1 → 14.1 s | -18.3 / -2.4 | Half you drive a devastating bargain. It is fermented felt like an unripe. Here is your hair, your half, and a hundred credits because I cannot have the ledger say I paid a contractor in lunch. Hello, and the ledger is open. | 0.10 → 0.15 | 4/39 (10%): belt→felt, lichen→like, on→an, rye→unripe |
| 9 | [`leads`](clips/brrk-first-contact.leads.mp3) | working | 22.2 → 24.6 s | -18.2 / -3.0 | Three things pay in the reach. Rock Dock 9 is short of ferrite, so prices are good until you fill them up. Trade, my where thing is common, sell where it is not. Tools, a rack or a hotter laser pays for itself in a few runs. Pick one. And that transponder blinking on your dash, it is a claimed key. The big big rock north east of the dock is nobody. I shall be here eating. | 0.09 → 0.08 | 6/76 (8%): nine→9, buy→my, a→∅, claim→claimed, northeast→east, nobodys→nobody |
| 10 | [`lesson`](clips/brrk-first-contact.lesson.mp3) | working | 11.0 → 12.8 s | -18.2 / -2.9 | A student, two phrases, is that then more would be alone. Vectack, I propose, and an offer for all those always. Tiskry, I owe you a small one. Use it when you bump into somebody's ship. | 0.17 → 0.31 | 8/35 (23%): a→∅, loan→∅, vek→alone, tak→vectack, follows→all, always→those, tsk→always, ri→tiskry |
| 11 | [`lesson-2`](clips/brrk-first-contact.lesson-2.mp3) | working | 14.3 → 15.8 s | -18.2 / -2.3 | And one for free because you ask so politely. Tax tax sandwich. It means a split nobody can complain about. The rest you must earn. Primers at the Foundry Exchange in Cinder. The chatter on their radios and paying your debt. | 0.04 → 0.16 | 7/44 (16%): asked→ask, tak→∅, tak→∅, sandvik→∅, half→tax, a→tax, debts→debt |

## The other peoples: sample lines (not wired to dialogue)

Two lines per people, each in the `working` preset with its profile; original lines for the recurring cast in the masterplan (v1.1 §3). Rendered with `node tools/voice/render.ts --no-lines --samples <dir>`; [`samples/samples.json`](samples/samples.json) has each one's engines, measurements and SHA-256. All -17.8 to -18.3 LUFS, true peak -2.1 to -5.5 dBTP. Every sample keeps at least 75% of its words for Whisper.

| Sample | People | Kind | Length | LUFS / true peak | Whisper heard | WER | Words lost |
|---|---|---|---|---|---|---|---|
| [glubbi.broker](samples/glubbi.broker.mp3) | glubbi | Gloop-Adjacent, broker | 5.8 s | -18.2 / -2.5 | We are delighted to broker this. We are also thinking about lunch. Ignore that. | 0.00 | 0/14 |
| [glubbi.memory](samples/glubbi.memory.mp3) | glubbi | communal memory | 6.5 s | -18.3 / -2.9 | Our communal memory says you do owe us nothing. One of us to disagree is loudly. | 0.31 | 1/13: disagrees→is |
| [varkuun.salvage](samples/varkuun.salvage.mp3) | varkuun | salvage duel | 4.6 s | -18.3 / -2.5 | You salvaged this alone, impressive. Tell no one I said so. | 0.00 | 0/11 |
| [varkuun.garden](samples/varkuun.garden.mp3) | varkuun | Vess Nine, scrap merchant | 5.8 s | -18.2 / -2.7 | Bring me seed capsule's contractor, my little garden demand-a-man's tribute. | 0.40 | 2/10: capsules→capsule's, demands→man's |
| [ool.route](samples/ool.route.mp3) | ool | Auntie Ool, navigator | 8.2 s | -18.1 / -2.6 | Little Captain The hazard route is safe. Mostly. | 0.00 | 0/8 |
| [ool.hurry](samples/ool.hurry.mp3) | ool | a long pause is respect | 6.3 s | -18.2 / -2.9 | Do not hurry dear. Harrod Trady is confusing. | 0.25 | 2/8: hurried→harrod, trade→trady |
| [nimbri.jingle](samples/nimbri.jingle.mp3) | nimbri | Rill, singer | 6.1 s | -17.8 / -5.4 | This jingle is for your corporations. Please hold your applause. I'm in sync. | 0.33 | 3/12: corporation→corporations, i→in, insist→sync |
| [nimbri.courier](samples/nimbri.courier.mp3) | nimbri | signal courier | 5.4 s | -18.0 / -5.5 | Signal Courier Rail, carrying in one song and two complaints. | 0.22 | 1/9: rill→rail |
| [thrum.tuesday](samples/thrum.tuesday.mp3) | thrum | The Thrum Called Tuesday | 7.6 s | -18.2 / -2.9 | We are Chew Tuesday. Some of us would like to cook for you. Some of us suspect they're Chew. | 0.18 | 1/17: you→chew |
| [thrum.soup](samples/thrum.soup.mp3) | thrum | a vote of the colony | 4.8 s | -18.3 / -3.2 | The colony has voted. The suit is evidence. | 0.13 | 1/8: soup→suit |
| [quor.deposit](samples/quor.deposit.mp3) | quor | Prism-Under-Rain, miner | 4.6 s | -18.2 / -3.1 | This deposit sings in a minor key. Mine it gently. | 0.00 | 0/10 |
| [quor.resonance](samples/quor.resonance.mp3) | quor | resonance as evidence | 5.0 s | -18.2 / -2.7 | Resonance confirmed. The rock is telling the truth. | 0.00 | 0/8 |
| [tessel.unit](samples/tessel.unit.mp3) | tessel | Unit 04 (formerly 03), repair technician | 7.1 s | -18.0 / -3.2 | Unit 04, formerly 03. I was repaired, not replaced. Probably. | 0.33 | 0/10 |
| [tessel.diagnostic](samples/tessel.diagnostic.mp3) | tessel | a diagnostic log | 6.0 s | -17.9 / -3.3 | Diagnostic complete. Your reactor is fine. I am less certain about myself. | 0.00 | 0/12 |
| [morrow.warranty](samples/morrow.warranty.mp3) | morrow | Mox, auctioneer (quietly) | 9.0 s | -18.2 / -2.1 | Quietly now. This hole has a warranty. It covers Tuesdays and only in the dark. | 0.07 | 1/15: hull→hole |
| [morrow.sold](samples/morrow.sold.mp3) | morrow | a concealed market | 5.0 s | -18.3 / -2.3 | Plot 9 sold to the captain who did not blink. | 0.20 | 1/10: lot→plot |
| [pelagi.colours](samples/pelagi.colours.mp3) | pelagi | Ink-in-a-Cup, diplomat | 4.8 s | -18.2 / -2.8 | My colors say I am comfortable. Please do not read them too closely. | 0.08 | 0/13 |
| [pelagi.water](samples/pelagi.water.mp3) | pelagi | diplomacy | 4.7 s | -18.2 / -3.0 | Diplomacy is like water captain. If you find the cracks. | 0.33 | 2/9: it→you, finds→find |
| [eidu.explore](samples/eidu.explore.mp3) | eidu | Nim and Tave | 5.4 s | -18.1 / -3.3 | We should explore the far side. We should ensure the far side first. | 0.08 | 1/13: insure→ensure |
| [eidu.signature](samples/eidu.signature.mp3) | eidu | host and symbiont | 5.6 s | -18.0 / -3.2 | Nim wants adventure. Tabe wants a signature. Both of us want you. | 0.08 | 1/12: tave→tabe |

Tuning made before the final render, on Whisper's word: Nimbri first snapped its pitch to semitones at +5 (Whisper lost 67% of "Signal courier Rill…"), now a partial flatten toward 330 Hz at +3; Ool first spoke at 0.84 speed with more stretches (50% of "Hurried trade is… confusing" lost), now 0.9; Varkuun first sat at -4 semitones with formants ×0.86 (40% lost), now -3.5 and ×0.9.

## Owner questions

1. Is the `working` strength right now, or should it go further or back? The motion scale is one number per preset (`motion` in `audio/voice/recipes.json`), so either is a quick re-render.
2. Does the Klykk blend sound neither male nor female to you? If it leans one way, the weights (`af_heart` 0.5 / `am_puck` 0.5) and the formant (×0.97) are the dials.
3. Stims: right amount (level 0.32, half the pauses, 60% between phrases), or fewer and quieter?
4. Should named characters get their own variation of the species profile (Mox the loud Morrow auctioneer, Rill the singer, Brrk himself), or is one voice per people enough for now?
5. The translator's own status lines stay in `bf_emma`, nearly still. Keep, or give the machine more glitch too?

## Not verified

- **Nobody has listened.** Everything above is measurement and machine transcription. How the pitch movement, the blended voice and the stims actually sound, on a phone speaker or in headphones, is unknown until the owner listens.
- The androgyny claim rests on the measured f0 (158 Hz before the motion, 174 Hz with it) and the formant setting, not on anyone's ear; formant placement was not measured.
- The species sample lines are not in the game and have no subtitles or dialogue nodes; only chapter 1's Brrk clips ship.
- `npm run qa:capture` was not run (owner rule); the clips were not measured in the browser through the game's limiter.
- The before/after v01 clips are copies of the M5-VOICE-01 files as they were before this batch overwrote them.
