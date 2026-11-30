# M5-AUDIO-02 redo listening sheet: grit-folk against the cyber-folk pilot

Ticket M5-AUDIO-02 part 2 (the redo; M6-MUSIC-01), 2026-11-30. The owner's verdict on the cyber-folk pilot (`docs/testing/evidence/m5-audio-02/listening.md`): "a little too whimsical still. I'd like it if it was a little more gritty and folk. And probably mid-speed. Not so happy." The owner added 60 generations to batch M5-AUDIO-02 (86 available). Manifest: `audio/pixellab/manifest-m5-audio-02.json`, section `redo` (prompts, cap and stop line committed before the first call; every reroll committed before its call). One provenance record per file in `audio/provenance/`.

**Nobody has listened to any of this.** No one in this session can hear audio. Every number below is a measurement: levels, spectra, loop seams, an onset-tempo proxy, a crude key proxy and a "same melody" proxy. None of it says whether a take sounds gritty, folk, wistful or good, whether the instruments asked for are there, whether there are vocals in it, or whether it resembles an existing song. That needs the owner's ears.

## What was made, and what was not

| Theme, mood | Active before | Active now |
|---|---|---|
| Anchor of Home calm | `music.anchor-of-home.cyberfolk.calm` | **`music.anchor-of-home.gritfolk.calm`** |
| Anchor of Home tension | `music.anchor-of-home.cyberfolk.tension` | **`music.anchor-of-home.gritfolk.tension`** |
| Anchor of Home combat | `music.anchor-of-home.cyberfolk.combat` | **`music.anchor-of-home.gritfolk.combat`** |
| Title calm | `music.beltborn-title.cyberfolk.calm` | **`music.beltborn-title.gritfolk.calm`** |
| Title tension | `music.beltborn-title.cyberfolk.tension` | unchanged: **no grit-folk title tension was made** |

The title tension did not fit in the cap. The Anchor of Home calm took 36 generations instead of 14 (see "Anchor of Home calm" below), leaving 8 after the title calm, and a restyle plus its loop costs 14. So the title screen now plays the grit-folk calm (E aeolian, 98 BPM) and, when it moves to its tension mood, crossfades to the pilot's cyber-folk tension, which is a restyle of a different tune in a different key. To finish it: 14 more generations (a restyle of song `1a7c50ac` with the committed title tension prompt, then its loop).

## The style per theme

Common to every request: `instrumental: true`, `style_weight` 0.7, no artist, real-person or song names. Folk at the core; the cyber is in the texture only (low analogue synth bass, a filtered arpeggio under the folk, tape saturation, a little bit-crush, distant radio static). Dropped from the pilot: toy-synth blips, chiptune leads, tin whistle, banjo bounce and the major-key writing. The full prompts are in the manifest and in each provenance record.

| Theme | Flavour | Key, tempo asked |
|---|---|---|
| Anchor of Home | **Worn, homely, a little lonely.** Fingerpicked steel-string guitar carries a plain wistful tune, resonator slide answers with long bends, a low fiddle drone, a soft harmonium; upright bass and a low analogue synth bass; a brushed hand drum and a soft stomp at a walking pulse. "Like a kitchen light left on in an empty hangar." **Tension:** palm-muted guitar ostinato, a far-off moaning slide, a wavering low cello drone, a slow heavy stomp, a geiger-tick filtered arpeggio, tape hiss and radio crackle. **Combat:** driven frontier folk-rock: hard strums, an overdriven slide, a sawing low fiddle, upright and growling synth bass in eighths, heavy stomps, frame drum and toms; "driven but not frantic", at the same tempo. | D dorian, 92 BPM, all three moods |
| Title | **A gritty frontier anthem, sombre and resolute.** Strummed twelve-string and a stately resonator slide melody, a low fiddle doubling the hook an octave down, a reedy harmonica answering, harmonium drones; upright and deep analogue synth bass; heavy stomps and frame drum marching. "Like a mining crew heading out past the last beacon." **Tension (not made):** the hook slowly on a lone fingerpicked guitar, a distant harmonica and low fiddle drone over a dark filtered pulse, a muffled heartbeat stomp. | E aeolian, 98 BPM |

Exclude list (after the service's 200-character limit was found; see below): "vocals, singing, choir, orchestra, string section, timpani, brass, toy piano, glockenspiel, chiptune lead, whistling, ukulele, cheerful, happy, upbeat pop, 808 bass, dubstep wobble, long fade out". The Anchor calm base song went out with a longer, 344-character list ("… humming, spoken word, orchestral strings, symphonic, cinematic trailer, horns, trumpet, music box, kazoo, bright synth lead, bouncy, heavy sub-bass …"). The service accepted that one and stored it whole, but whether it used all of it is not recorded.

## Side by side

These are byte-identical copies of the cleaned files (−16 LUFS; in game, each take's sample gain puts it at the same predicted in-mix RMS, −24.08 dBFS):

| Theme, mood | Pilot (cyber-folk) | Redo (grit-folk) |
|---|---|---|
| Anchor calm | [`audio/pilot/music.anchor-of-home.cyberfolk.calm.mp3`](audio/pilot/music.anchor-of-home.cyberfolk.calm.mp3) | [`audio/gritfolk/music.anchor-of-home.gritfolk.calm.mp3`](audio/gritfolk/music.anchor-of-home.gritfolk.calm.mp3) |
| Anchor tension | [`audio/pilot/music.anchor-of-home.cyberfolk.tension.mp3`](audio/pilot/music.anchor-of-home.cyberfolk.tension.mp3) | [`audio/gritfolk/music.anchor-of-home.gritfolk.tension.mp3`](audio/gritfolk/music.anchor-of-home.gritfolk.tension.mp3) |
| Anchor combat | [`audio/pilot/music.anchor-of-home.cyberfolk.combat.mp3`](audio/pilot/music.anchor-of-home.cyberfolk.combat.mp3) | [`audio/gritfolk/music.anchor-of-home.gritfolk.combat.mp3`](audio/gritfolk/music.anchor-of-home.gritfolk.combat.mp3) |
| Title calm | [`audio/pilot/music.beltborn-title.cyberfolk.calm.mp3`](audio/pilot/music.beltborn-title.cyberfolk.calm.mp3) | [`audio/gritfolk/music.beltborn-title.gritfolk.calm.mp3`](audio/gritfolk/music.beltborn-title.gritfolk.calm.mp3) |
| Title tension | `docs/testing/evidence/m5-audio-02/audio/new/music.beltborn-title.cyberfolk.tension.mp3` (still active) | none made |

Each file is the loop body with 0.5 s of the take's own audio on either side. The game plays from 0.5 s to the loop end and jumps back; a plain player will not loop it seamlessly. Spectrograms: `audio/review/<id>.png`, and the seam as playback joins it in `audio/review/<id>.seam.png`.

## Measurements of the cleaned files

Loudness, true peak and LRA from ffmpeg `loudnorm`. Band shares: share of spectral energy over the whole file (mono, 22.05 kHz); **low** is under 60 Hz, with 60–250 Hz in brackets. Centroid: energy-weighted mean frequency, a rough brightness measure. Onsets: spectral-flux peaks per second, a rough busyness measure. **Onset tempo**: the strongest onset periodicity between 60 and 180 BPM; it can lock on to a half or double. **Key proxy**: the 110 Hz–2 kHz pitch-class profile correlated with major and minor key profiles; it cannot tell modes apart, so the strongest pitch classes are listed too. Seam: the clean index's correlation of the 50 ms before the loop end with the 50 ms before the loop start, and the jump at the seam against a typical sample step (test floor r > 0.8, jump < 8×).

| Theme, mood | Version | Loop body s | LUFS | TP dBTP | LRA | Seam r / jump | Low <60 Hz (60–250) | Centroid Hz | Onsets /s | Onset tempo | Key proxy (strongest pitch classes) | Sample gain |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Anchor calm | pilot | 64.19 | −16.44 | −2.08 | 3.1 | 0.9988 / 1.04× | 11.9% (31.7%) | 415 | 4.10 | ~82 | D major 0.92 (D B A F# E G) | 1.160 |
| Anchor calm | **grit-folk** | **70.78** | −16.44 | −2.51 | 2.3 | 0.9955 / 1.39× | 30.4% (45.8%) | 203 | 3.83 | ~88 | D major 0.82, D minor 0.73 (D A C E F F# G) | 1.043 |
| Anchor tension | pilot | 80.65 | −16.44 | −4.08 | 2.1 | 0.9954 / 0.79× | 16.7% (35.0%) | 383 | 4.49 | ~83 | D major 0.94 (D A F# B E C# G) | 1.135 |
| Anchor tension | **grit-folk** | **81.47** | −16.45 | −3.23 | 3.9 | 0.9992 / 0.31× | 29.3% (53.4%) | 164 | 4.39 | ~89 | D major 0.81, D minor 0.71 (D A C E F# G B) | 1.029 |
| Anchor combat | pilot | 97.07 | −16.40 | −4.10 | 1.0 | 0.9372 / 0.55× | 10.7% (42.8%) | 720 | 5.84 | ~85 | D major 0.92 (A D F# B G E Bb) | 1.220 |
| Anchor combat | **grit-folk** | **80.02** | −16.41 | −4.10 | 1.1 | 0.9601 / 2.45× | 29.1% (37.9%) | 581 | 4.13 | ~91 | D major 0.77, A minor 0.76 (A D C E G F# F) | 1.127 |
| Title calm | pilot | 102.39 | −16.40 | −3.92 | 3.0 | 0.9700 / 0.05× | 15.6% (23.8%) | 861 | 5.06 | ~103 | E major 0.87 (B E F# Ab A C# Eb) | 1.269 |
| Title calm | **grit-folk** | **68.56** | −16.43 | −4.09 | 2.5 | 0.9849 / 0.31× | 29.6% (34.6%) | 374 | 3.31 | ~98 | B minor 0.74, D major 0.65, E major 0.65 (B E D A F# G Eb) | 1.097 |
| Title tension | pilot (still active) | 79.88 | −16.44 | −2.96 | 6.0 | 0.9773 / 1.37× | 28.6% (39.0%) | 309 | 4.46 | ~99 | E major 0.87 (B E F# Ab A Eb C#) | 1.100 |

What the numbers show, and do not:

- **Levels and seams** meet the rules for all four new files: −16.4 LUFS, true peak ≤ −2.5 dBTP, loop bodies 68.6–81.5 s, seams r ≥ 0.960 with jumps ≤ 2.5×. The grit-folk combat seam (0.9601, 2.45×) is the weakest of the four; it is still well inside the rule, and better than the pilot's 0.9372 in correlation.
- **Darker and heavier.** Every grit-folk take has about 30% of its energy under 60 Hz (the pilot's Anchor takes 11–17%), and much lower centroids (Anchor calm 203 Hz against 415 Hz; title calm 374 Hz against 861 Hz). That is in the direction of "gritty", but it is also a lot of low end: under the 40% reroll line, and under the heaviest kept M5-AUDIO-01 take (36%), but on a phone speaker much of it will not be heard, and on headphones it may feel boomy. A point for the owner's ear.
- **Less busy and mid-tempo.** Onsets per second are lower than the pilot's in all four pairs (combat 4.13 against 5.84, title calm 3.31 against 5.06). The onset tempo reads ~88–91 BPM for the Anchor (92 asked) and ~98 BPM for the title (98 asked). The grit-folk combat reads the same tempo as the calm, as asked: it should feel driven by its arrangement, not faster. Whether it feels "driven but not frantic" needs listening.
- **Key.** The pilot's Anchor takes read plainly D major with C# present; the grit-folk Anchor takes keep D as the centre but bring in C natural and F, the flat seventh and flat third of D dorian/aeolian, so the major-key fit drops (0.92–0.94 to 0.77–0.82) and the minor fits rise. That is consistent with a modal, less happy sound, but the proxy cannot confirm "D dorian". The grit-folk title reads minor (B minor 0.74 best; strongest pitch classes B E D A F# G, which fit E aeolian without its sixth) where the pilot title read E/B major. So the title is in a different key from the Anchor, but whether it is E aeolian or B aeolian is not settled by the proxy.
- **Shorter title calm.** The grit-folk title calm loop is 68.6 s against the pilot's 102.4 s, so it repeats sooner on the title screen.
- **The Anchor calm is 70.8 s**: longer than the pilot's 64.2 s, but under the 75 s aimed for.
- **The grit-folk tension measures close to the calm.** Same centroid band (164 against 203 Hz), similar onsets, chroma 0.958 against the calm base take. It is quieter and more dynamic (LRA 3.9 against 2.3), but whether it sounds uneasy rather than just like the calm needs listening.

## Takes, picks and reasons

"Same melody" proxy: the frame-by-frame cosine of 1-second pitch-class frames against the base song at the best offset within ±4 s. As a reference, the two independent Anchor calm base takes score 0.828 against each other, and the two independent title calm takes 0.758. Raw-take band shares are over the whole raw take. "Out of git" takes are kept unmodified under `artifacts/pixellab-audio-raw-unpicked/<id>/` in the batch worktree (gitignored). Their sidecars stay in `audio/pixellab/raw/<id>/` with the song id and `audio_url`, and every take stays in the PixelLab library.

### Anchor of Home

| Take | Raw | Length s | LUFS | LRA | <60 Hz | Same-melody proxy | Picked |
|---|---|---|---|---|---|---|---|
| calm base 1 (song 96901582) | 1.mp3, out of git | 104.8 | −14.09 | 3.8 | 35.2% | — | first pick, then **rejected**: its loop was refused as a catalog match (below) |
| calm base 2 (song a4bcbc21) | 2.mp3, out of git | 104.8 | −14.34 | 4.3 | 36.2% | 0.828 against take 1 | **the base song**: the tension, combat and calm restyles are all of this take |
| loop of base 1 | 3, 4 (no audio) | — | | | | | **refused**: "it says it matches a recording in its catalog"; nothing charged |
| loop of base 2 | 5, 6, out of git | bodies 59.86, 59.86 | −14.31 | 3.8 | 37.5% | raw seam r 1.0000 | no: under the 60 s floor; no longer seamless loop inside (best r 0.43) |
| re-loop of base 2 | 7, 8, out of git | bodies 59.86, 59.89 | | | | | no: under 60 s again |
| calm restyle of base 2, take 1 (song 67df314f) | 9.mp3, out of git | 104.5 | −14.23 | 3.8 | 32.2% | 0.974 | looped, but its loop (11, 12) came back 59.79 s |
| calm restyle of base 2, take 2 (song f8aa4e32) | 10.mp3, out of git | 104.7 | −13.70 | 3.2 | 34.2% | 0.978 | looped |
| loop of restyle take 2 | `audio/pixellab/raw/music.anchor-of-home.gritfolk.calm/13.mp3` | body 70.78 (60.00–130.78) | −13.74 | 2.9 | 33.9% | raw seam r 1.0000 / 0.9998 | **yes**: first body over 60 s, better seam than 14 |
| loop of restyle take 2, B | 14.mp3, out of git | body 70.74 | −13.79 | 3.1 | 34.0% | 0.9999 / 0.9994 | |
| tension restyles, first two calls | 1–4 (no audio) | — | | | | | **failed** with a 422 on the exclude length; nothing charged |
| tension restyle 1 (song c17857c1) | 5.mp3, out of git | 106.0 | −14.23 | 4.0 | 33.2% | 0.968 | |
| tension restyle 2 (song 371541e0) | 6.mp3, out of git | 104.9 | −15.05 | 5.0 | 33.0% | 0.958 | **yes**: quieter and more dynamic, so more "wary and restrained", and less like the calm while on the same tune |
| tension loop A | `audio/pixellab/raw/music.anchor-of-home.gritfolk.tension/7.mp3` | body 81.47 (51.06–132.53) | −14.90 | 4.6 | 33.3% | raw seam r 0.9999 | **yes**: same seam as B; the first was kept |
| tension loop B | 8.mp3, out of git | body 81.43 | −14.85 | 4.4 | 33.4% | 0.9999 | |
| combat restyles, first two calls | 1–4 (no audio) | — | | | | | **failed** with a 422 on the exclude length; nothing charged |
| combat restyle 1 (song b6370fc7) | 5.mp3, out of git | 104.5 | −14.64 | 3.0 | 28.8% | 0.895 | |
| combat restyle 2 (song d95d1b93) | 6.mp3, out of git | 104.4 | −13.55 | 2.7 | 28.0% | 0.911 | **yes**: brighter (centroid 475 against 391 Hz), steadier, less sub, closer to the calm tune |
| combat loop A | 7.mp3, out of git | body 80.02 | −13.49 | 1.9 | 28.9% | raw seam r 0.9994 / 0.9992 | |
| combat loop B | `audio/pixellab/raw/music.anchor-of-home.gritfolk.combat/8.mp3` | body 80.02 (50.74–130.76) | −13.41 | 1.9 | 30.1% | 0.9998 / 0.9996 | **yes**: better seam |

The Anchor of Home calm is the most-heard track, and it was the hard one. Two loop calls on base take 2 and one on the calm restyle gave five loop takes, all with a body of about 59.8 s, just under the 60 s floor (`tests/unit/audio-samples.test.ts`). The tension and combat restyles of the same song looped to about 80 s, so the loop service evidently picks its section from the arrangement, not just the tune. The loop of the second calm restyle take gave 70.8 s. Each step was written into `redo.rerolls` in the manifest and committed before its call.

### Title

| Take | Raw | Length s | LUFS | LRA | <60 Hz | Same-melody proxy | Picked |
|---|---|---|---|---|---|---|---|
| calm base 1 (song 1a7c50ac) | 1.mp3, out of git | 104.8 | −12.76 | 5.1 | 35.2% | — | **yes**: take 2 is past the 40% low-end reroll line; take 1 builds from a quieter start; onset tempo ~98 BPM |
| calm base 2 (song ded1299a) | 2.mp3, out of git | 104.6 | −13.37 | 4.6 | 47.5% | 0.758 against take 1 | no: 47.5% under 60 Hz |
| calm loop A | 3.mp3, out of git | body 68.56 | −12.66 | 4.3 | 34.8% | raw seam r 0.9932 / 0.9885 | |
| calm loop B | `audio/pixellab/raw/music.beltborn-title.gritfolk.calm/4.mp3` | body 68.56 (47.90–116.46) | −12.64 | 4.1 | 34.8% | 0.9998 / 0.9998 | **yes**: better seam |
| tension restyle | — | | | | | | **not made**: no budget left (14 needed, 8 left) |

## Refused and failed takes

- **Refused (2 takes, 1 call):** the loop of Anchor calm base take 1 (song 96901582). Both takes came back "The music service refused this audio: it says it matches a recording in its catalog. Nothing was charged." That take is rejected as a base song, and nothing from it ships. Sidecars: `audio/pixellab/raw/music.anchor-of-home.gritfolk.calm/3.json`, `4.json`, with `1.json` marked rejected.
- **Failed (8 takes, 4 calls, no audio, nothing charged):** the first two restyle calls each for Anchor tension and combat. All failed with "422: The length of music negativeTags cannot exceed 200 characters". The service writes "singing" after "vocals" into the list itself, so a 197-character list became 206. The lists were cut to 195 characters, with the change committed in `redo.excludeLimit` before the next call. Sidecars: `…gritfolk.tension/1–4.json` and `…gritfolk.combat/1–4.json`.

## Spend

17 calls: 12 charged (6 music, 6 loop), 5 charged nothing (the refused loop and the four 422 restyles). The redo used **78 of the 86** generations, counted from each response (`quoted_generations`, charged only when takes are made; `usage` was null) and checked against the balance read around each call. The balance went from 6,285.7 to 6,207.7, falling by exactly 78. **8 generations are unused.** Together the pilot and the redo used 74 + 78 = 152 of the 160 approved for the batch.

Plan against outcome: the plan was 70 (5 × 14). The Anchor calm cost 36 (plan 14: a re-loop 4, a calm restyle 10, its loop 4, a sibling loop 4). The title tension (14) was not made. 70 + 22 − 14 = 78.

## Rollback

Nothing was deleted. The cyber-folk pilot takes and the orchestral M5-AUDIO-01 takes are unchanged in the repository under their own ids: raw take, recipe, cleaned file, clean index entry and provenance. Rollback instructions:

- Each replaced pilot record (`audio/provenance/music.*.cyberfolk.*.md`) has a `## Previous take (M5-AUDIO-02 redo …)` note with the exact `samples` values to restore in `content/audio.json`.
- The title cyber-folk tension record has a `## Still active after the M5-AUDIO-02 redo` note.
- The orchestral records keep their rollback values, with a line saying which take now plays.

`tests/unit/audio-samples.test.ts` checks which style each active take is, and that every replaced take stays indexed, byte-identical and recorded.

## Not verified

- **Taste and style.** Nobody has listened. It is unknown whether these sound gritty, folk, wistful or weathered. It is also unknown whether the resonator slide, fiddle, harmonium, harmonica and upright bass are there, whether the cyber stays in the texture, and whether the combat is "driven but not frantic".
- **Lookalikes.** The service refused one loop as matching a catalog recording. The other takes were not refused, but no one has checked by ear that they do not resemble an existing song.
- **Vocals.** None were requested and vocals were excluded, but no one has checked by ear that there are none.
- **Key and tempo** are proxies (pitch-class profile, onset periodicity), not transcriptions.
- **Title mood change.** The title's calm-to-tension crossfade now joins two different tunes in different keys. How that sounds is unchecked.
- **Browser level check.** `docs/testing/evidence/audio-levels.md` was not regenerated, because `npm run qa:capture` was not run for this ticket by instruction. The in-mix level of the new takes is predicted with the M5-AUDIO-01 method, not measured in Chromium.
- **Licence and terms.** The API returns no terms, and the OpenAPI document has none. The terms snapshot owed under masterplan §09.1 is still owed.
