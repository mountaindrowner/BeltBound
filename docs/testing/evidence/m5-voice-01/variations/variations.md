# Translator voice variations (owner listening set)

Three short lines from the introduction, each in six Kokoro-82M voices, each at three translator strengths: 54 clips, 3.0-6.0 s, all at -18.0 to -18.6 LUFS with true peak at or under -2.2 dBTP, so loudness does not decide the comparison. Not shipped; rendered with `node tools/voice/render.ts --no-lines --variations <dir>` from `audio/voice/recipes.json` (`variations`). **Nobody has listened to them.**

- Lines: **booting** ("Translator rebooting. Con, con, con… contraption!"), **working** (one mandible click, then "Contractor! You have arrived at the precise moment of my embarrassment."), **correction** ("This is a sandwich… correction: distress call! Also, slightly, sandwich."). Klykk clicks fall in the pauses at every strength.
- Strengths: **light** (a hint of digital: slight wobble, 12-bit crush mixed in, wide band, rare pops), **medium** = the `working` preset the game uses (warble, a touch of ring-mod and flange, comms band 280-4000 Hz, 9-bit crush, the odd stutter, dropout and pop), **heavy** (crunchy and stuttering: 6-bit crush at 7.5 kHz, more ring-mod and flange, frequent stutters, dropouts and chirps). Preset numbers: `audio/voice/recipes.json`.
- Voices (VOICES.md grades from the model card): `bf_emma` British female (B-, most-trained British voice), `af_heart` American female (A, Kokoro's best), `am_michael` American male (C+), `bm_george` British male (C) at 0.95 speed, `am_puck` American male (C+) at 1.08 speed, and the odd one, `jf_alpha`, a Japanese voice reading English phonemes at 1.12 speed.

## Machine intelligibility (Whisper base.en word error rate, mean over the three lines; lower is clearer)

| Voice | light | medium (working) | heavy |
|---|---|---|---|
| `bf_emma` | 0.00 | 0.00 | 0.78 |
| `af_heart` | 0.17 | 0.03 | 0.53 |
| `am_michael` | 0.00 | 0.00 | 0.76 |
| `bm_george` | 0.00 | 0.18 | 0.32 |
| `am_puck` | 0.00 | 0.00 | 0.72 |
| `jf_alpha` | 0.16 | 0.20 | 1.08 |

A speech recogniser is not an ear: it measures whether the words survive, not charm. Light and medium cost almost nothing; heavy costs a lot for every voice, which is right for the booting moment and wrong for a whole conversation. `jf_alpha` is the funniest-sounding on paper and the least reliable even at medium (for its heavy correction line Whisper heard "This is a Santa's collection with a dead car").

## Recommendation

**`bf_emma` at medium (the `working` preset), speed 1.0**: the default for chapter 1, and what the shipped clips use.

- At light and medium Whisper heard every one of its three lines word for word (WER 0.00); only `am_michael` and `am_puck` matched that, and both are lower-graded voices (C+) with less training data than `bf_emma` (B-, "HH hours").
- A crisp British register reads as a ship's instrument, a different voice from PIP (who stays a text-and-chirp character) and from the human cast, so the player always knows the translator is the one talking.
- Medium is clearly digital (warble, ring-mod, crush) without costing words; heavy is kept for the booting moment, light for a later better translator module if the owner wants translator upgrades to be heard.
- Alternatives worth an ear: `af_heart` (the most natural voice; warmer, less machine-like) and `am_puck` (more characterful, a touch faster). If the owner wants the translator funnier and odder, `jf_alpha` at light is the one to try.

## Every clip

| File | Line | Voice | Speed | Strength | Length | Whisper heard (WER) | Note |
|---|---|---|---|---|---|---|---|
| [booting.bf_emma.light.mp3](booting.bf_emma.light.mp3) | booting glitch | `bf_emma` (gb) | 1 | light | 4.2 s | Translator rebooting. Con, con, con contraption. (0) | British female, the most-trained British voice (B-): crisp, a ship's-computer register |
| [booting.bf_emma.working.mp3](booting.bf_emma.working.mp3) | booting glitch | `bf_emma` (gb) | 1 | medium (working) | 4.2 s | Translator rebooting. Con-con-con contraption. (0) |  |
| [booting.bf_emma.heavy.mp3](booting.bf_emma.heavy.mp3) | booting glitch | `bf_emma` (gb) | 1 | heavy | 4.6 s | Translate the reboot, it's calling the copy of the calling contraption. (1.667) |  |
| [booting.af_heart.light.mp3](booting.af_heart.light.mp3) | booting glitch | `af_heart` (us) | 1 | light | 4.2 s | Translator rebooting. Khan-Khan contraption. (0.5) | American female, Kokoro's best-graded voice (A): warm, natural, the least machine-like |
| [booting.af_heart.working.mp3](booting.af_heart.working.mp3) | booting glitch | `af_heart` (us) | 1 | medium (working) | 4.2 s | Translator rebooting. Con, con, con contraption. (0) |  |
| [booting.af_heart.heavy.mp3](booting.af_heart.heavy.mp3) | booting glitch | `af_heart` (us) | 1 | heavy | 4.3 s | Random plate of the foodings. Conconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconconcon (1) |  |
| [booting.am_michael.light.mp3](booting.am_michael.light.mp3) | booting glitch | `am_michael` (us) | 1 | light | 4.6 s | Translator rebooting. Con-con-con contraption. (0) | American male (C+): plain announcer |
| [booting.am_michael.working.mp3](booting.am_michael.working.mp3) | booting glitch | `am_michael` (us) | 1 | medium (working) | 4.6 s | Translator rebooting. Con-con-con contraption. (0) |  |
| [booting.am_michael.heavy.mp3](booting.am_michael.heavy.mp3) | booting glitch | `am_michael` (us) | 1 | heavy | 4.7 s | Translator, Cog, Cog, Cog, Contraction (0.833) |  |
| [booting.bm_george.light.mp3](booting.bm_george.light.mp3) | booting glitch | `bm_george` (gb) | 0.95 | light | 4.7 s | Translator rebooting. Con, con, con contraption. (0) | British male (C), a shade slower: butler-like |
| [booting.bm_george.working.mp3](booting.bm_george.working.mp3) | booting glitch | `bm_george` (gb) | 0.95 | medium (working) | 4.8 s | Translate a rebooting. Con, con, con contraption. (0.333) |  |
| [booting.bm_george.heavy.mp3](booting.bm_george.heavy.mp3) | booting glitch | `bm_george` (gb) | 0.95 | heavy | 5.0 s | Translator rebooting, con con contraption (0.167) |  |
| [booting.am_puck.light.mp3](booting.am_puck.light.mp3) | booting glitch | `am_puck` (us) | 1.08 | light | 3.7 s | Translator rebooting, con con con contraption. (0) | American male (C+), a shade faster: brighter and more characterful |
| [booting.am_puck.working.mp3](booting.am_puck.working.mp3) | booting glitch | `am_puck` (us) | 1.08 | medium (working) | 3.7 s | Translator rebooting, con con con contraption. (0) |  |
| [booting.am_puck.heavy.mp3](booting.am_puck.heavy.mp3) | booting glitch | `am_puck` (us) | 1.08 | heavy | 3.8 s | Transfer repeating, "Conconcon" contraction. (1) |  |
| [booting.jf_alpha.light.mp3](booting.jf_alpha.light.mp3) | booting glitch | `jf_alpha` (us) | 1.12 | light | 4.3 s | Translator rebooting. Con-con-con contraption. (0) | the odd one: a Japanese voice reading English phonemes, quick, so the machine's accent is from nowhere |
| [booting.jf_alpha.working.mp3](booting.jf_alpha.working.mp3) | booting glitch | `jf_alpha` (us) | 1.12 | medium (working) | 4.3 s | Translator Rebooting. Con Con Con contraption (0) |  |
| [booting.jf_alpha.heavy.mp3](booting.jf_alpha.heavy.mp3) | booting glitch | `jf_alpha` (us) | 1.12 | heavy | 4.5 s | "And later be booty. On call on contact." (1.333) |  |
| [working.bf_emma.light.mp3](working.bf_emma.light.mp3) | Brrk, translator working | `bf_emma` (gb) | 1 | light | 4.9 s | Contractor, you have arrived at the precise moment of my embarrassment. (0) | British female, the most-trained British voice (B-): crisp, a ship's-computer register |
| [working.bf_emma.working.mp3](working.bf_emma.working.mp3) | Brrk, translator working | `bf_emma` (gb) | 1 | medium (working) | 4.9 s | Contractor, you have arrived at the precise moment of my embarrassment. (0) |  |
| [working.bf_emma.heavy.mp3](working.bf_emma.heavy.mp3) | Brrk, translator working | `bf_emma` (gb) | 1 | heavy | 5.4 s | Contractor, you'd arrive at the precise moment of my embarrassment. (0.273) |  |
| [working.af_heart.light.mp3](working.af_heart.light.mp3) | Brrk, translator working | `af_heart` (us) | 1 | light | 4.7 s | Contractor, you have arrived at the precise moment of my embarrassment. (0) | American female, Kokoro's best-graded voice (A): warm, natural, the least machine-like |
| [working.af_heart.working.mp3](working.af_heart.working.mp3) | Brrk, translator working | `af_heart` (us) | 1 | medium (working) | 4.8 s | Contractor, you have arrived at the precise moment of my embarrassment. (0) |  |
| [working.af_heart.heavy.mp3](working.af_heart.heavy.mp3) | Brrk, translator working | `af_heart` (us) | 1 | heavy | 4.8 s | Contractor, you have arrived at the precise moment of my invavica. (0.091) |  |
| [working.am_michael.light.mp3](working.am_michael.light.mp3) | Brrk, translator working | `am_michael` (us) | 1 | light | 5.4 s | Contractor, you have arrived at the precise moment of my embarrassment. (0) | American male (C+): plain announcer |
| [working.am_michael.working.mp3](working.am_michael.working.mp3) | Brrk, translator working | `am_michael` (us) | 1 | medium (working) | 5.4 s | Contractor, you have arrived at the precise moment of my embarrassment. (0) |  |
| [working.am_michael.heavy.mp3](working.am_michael.heavy.mp3) | Brrk, translator working | `am_michael` (us) | 1 | heavy | 5.7 s | Caw-hon tractor! You will ever lie to the precise moment of my embarrassment! (0.636) |  |
| [working.bm_george.light.mp3](working.bm_george.light.mp3) | Brrk, translator working | `bm_george` (gb) | 0.95 | light | 5.6 s | Contractor, you have arrived at the precise moment of my embarrassment. (0) | British male (C), a shade slower: butler-like |
| [working.bm_george.working.mp3](working.bm_george.working.mp3) | Brrk, translator working | `bm_george` (gb) | 0.95 | medium (working) | 5.6 s | Contractor, you have arrived at the precise moment of my embarrassment. (0) |  |
| [working.bm_george.heavy.mp3](working.bm_george.heavy.mp3) | Brrk, translator working | `bm_george` (gb) | 0.95 | heavy | 5.7 s | Contractor arrived at the precise moment of my embarrassment. (0.182) |  |
| [working.am_puck.light.mp3](working.am_puck.light.mp3) | Brrk, translator working | `am_puck` (us) | 1.08 | light | 4.5 s | Contractor, you have arrived at the precise moment of my embarrassment. (0) | American male (C+), a shade faster: brighter and more characterful |
| [working.am_puck.working.mp3](working.am_puck.working.mp3) | Brrk, translator working | `am_puck` (us) | 1.08 | medium (working) | 4.5 s | Contractor, you have arrived at the precise moment of my embarrassment. (0) |  |
| [working.am_puck.heavy.mp3](working.am_puck.heavy.mp3) | Brrk, translator working | `am_puck` (us) | 1.08 | heavy | 4.5 s | Contractor will arrive at the precise moment of my embarrassing. (0.364) |  |
| [working.jf_alpha.light.mp3](working.jf_alpha.light.mp3) | Brrk, translator working | `jf_alpha` (us) | 1.12 | light | 4.9 s | Contractive, you have arrived at the precise moment of my embarrassment. (0.091) | the odd one: a Japanese voice reading English phonemes, quick, so the machine's accent is from nowhere |
| [working.jf_alpha.working.mp3](working.jf_alpha.working.mp3) | Brrk, translator working | `jf_alpha` (us) | 1.12 | medium (working) | 4.9 s | Contractor, you have arrived at the precise moment of my endorsement. (0.091) |  |
| [working.jf_alpha.heavy.mp3](working.jf_alpha.heavy.mp3) | Brrk, translator working | `jf_alpha` (us) | 1.12 | heavy | 5.2 s | *Pew pew pew* (1) |  |
| [correction.bf_emma.light.mp3](correction.bf_emma.light.mp3) | mistranslation corrected | `bf_emma` (gb) | 1 | light | 5.2 s | This is a sandwich correction, distress call, also slightly sandwich. (0) | British female, the most-trained British voice (B-): crisp, a ship's-computer register |
| [correction.bf_emma.working.mp3](correction.bf_emma.working.mp3) | mistranslation corrected | `bf_emma` (gb) | 1 | medium (working) | 5.3 s | This is a sandwich correction distress call also slightly sandwich. (0) |  |
| [correction.bf_emma.heavy.mp3](correction.bf_emma.heavy.mp3) | mistranslation corrected | `bf_emma` (gb) | 1 | heavy | 5.6 s | This is the sandwich correction to press call, although slightly sandwich. (0.4) |  |
| [correction.af_heart.light.mp3](correction.af_heart.light.mp3) | mistranslation corrected | `af_heart` (us) | 1 | light | 5.0 s | This is a sandwich correction, distress call, also slightly sandwich. (0) | American female, Kokoro's best-graded voice (A): warm, natural, the least machine-like |
| [correction.af_heart.working.mp3](correction.af_heart.working.mp3) | mistranslation corrected | `af_heart` (us) | 1 | medium (working) | 5.2 s | This is a sandwich correction, distress-ass call. Also, slightly sandwich. (0.1) |  |
| [correction.af_heart.heavy.mp3](correction.af_heart.heavy.mp3) | mistranslation corrected | `af_heart` (us) | 1 | heavy | 5.4 s | This is a sandwich correction. (0.5) |  |
| [correction.am_michael.light.mp3](correction.am_michael.light.mp3) | mistranslation corrected | `am_michael` (us) | 1 | light | 5.5 s | This is a sandwich correction. Distress call. Also slightly sandwich. (0) | American male (C+): plain announcer |
| [correction.am_michael.working.mp3](correction.am_michael.working.mp3) | mistranslation corrected | `am_michael` (us) | 1 | medium (working) | 5.5 s | This is a sandwich correction. Distress call. Also slightly sandwich. (0) |  |
| [correction.am_michael.heavy.mp3](correction.am_michael.heavy.mp3) | mistranslation corrected | `am_michael` (us) | 1 | heavy | 5.7 s | This is a fan with the correct system's car, also slight standard. (0.8) |  |
| [correction.bm_george.light.mp3](correction.bm_george.light.mp3) | mistranslation corrected | `bm_george` (gb) | 0.95 | light | 5.8 s | This is a sandwich correction distress call also slightly sandwich. (0) | British male (C), a shade slower: butler-like |
| [correction.bm_george.working.mp3](correction.bm_george.working.mp3) | mistranslation corrected | `bm_george` (gb) | 0.95 | medium (working) | 5.8 s | This is a sandwich correction. Your stressed call. Also slightly sandwich. (0.2) |  |
| [correction.bm_george.heavy.mp3](correction.bm_george.heavy.mp3) | mistranslation corrected | `bm_george` (gb) | 0.95 | heavy | 6.0 s | This is a sandwich correction. Discret cold. All those lightly the sandwich. (0.6) |  |
| [correction.am_puck.light.mp3](correction.am_puck.light.mp3) | mistranslation corrected | `am_puck` (us) | 1.08 | light | 4.6 s | This is a sandwich correction distress call, also slightly sandwich. (0) | American male (C+), a shade faster: brighter and more characterful |
| [correction.am_puck.working.mp3](correction.am_puck.working.mp3) | mistranslation corrected | `am_puck` (us) | 1.08 | medium (working) | 4.7 s | This is a sandwich correction distress call also slightly sandwich. (0) |  |
| [correction.am_puck.heavy.mp3](correction.am_puck.heavy.mp3) | mistranslation corrected | `am_puck` (us) | 1.08 | heavy | 4.7 s | This is a sandwich correction to dress off or for the play-free sandwich. (0.8) |  |
| [correction.jf_alpha.light.mp3](correction.jf_alpha.light.mp3) | mistranslation corrected | `jf_alpha` (us) | 1.12 | light | 5.1 s | This is a sandwich collection, the stress curve. Also slightly sandwich. (0.4) | the odd one: a Japanese voice reading English phonemes, quick, so the machine's accent is from nowhere |
| [correction.jf_alpha.working.mp3](correction.jf_alpha.working.mp3) | mistranslation corrected | `jf_alpha` (us) | 1.12 | medium (working) | 5.1 s | This is a sandwich collection of the stethcove, also a slightly sandwich. (0.5) |  |
| [correction.jf_alpha.heavy.mp3](correction.jf_alpha.heavy.mp3) | mistranslation corrected | `jf_alpha` (us) | 1.12 | heavy | 5.3 s | This is a Santa's collection with a dead car. Also, fly with him. (0.9) |  |
