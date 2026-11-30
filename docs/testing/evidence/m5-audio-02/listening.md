# M5-AUDIO-02 listening sheet: neon cyber-folk pilot

Ticket M5-AUDIO-02 (M6-MUSIC-01), 2026-11-30. PixelLab music pilot in the owner's new direction ("a kind of neo, neon, cyber folk"; later "each should have unique vibes and styling and indie trendy quirky vibes"), replacing the orchestral M5-AUDIO-01 takes of **Anchor of Home** (calm, tension, combat) and the **title theme** (calm, tension). Manifest: `audio/pixellab/manifest-m5-audio-02.json`. One provenance record per file in `audio/provenance/`.

**Nobody has listened to any of this.** No one in this session can hear audio. Every number below is a measurement of levels, spectra, loop seams and a crude pitch-content proxy. None of it says whether a take sounds good, sounds like cyber-folk, has vocals hidden in it, or resembles an existing song. That needs the owner's ears.

## The style chosen for each theme

| Theme | Flavour | Key, tempo |
|---|---|---|
| Anchor of Home (`music.anchor-of-home`, Dock Nine, the worn Kestrel) | **Cosy lo-fi cyber-folk.** Fingerpicked acoustic guitar and banjo trade the tune, a wheezy accordion holds chords, a tin whistle answers, over a warm analogue pad, a slow bubbling arpeggiator, tape wobble and a dusty hand-percussion shuffle (cajon, shaker, soft drum machine). There is a detuned toy-synth blip for quirk. **Tension** strips it to a muted palm-picked banjo ostinato, a pulsing synth, ticking drum machine and glitchy bitcrushed echoes. **Combat** turns it into scrappy neon folk-punk: fast fiddle, chugging banjo, gated drums and handclaps, a sawtooth arpeggiator and a square-wave chiptune lead. | D major pentatonic, 84 BPM (as before) |
| Title (`music.beltborn-title`) | **Anthemic neon cyber-folk**, bigger and brighter than Home. A singable fiddle-and-whistle hook, ringing twelve-string strums, stomp-and-clap gated-reverb drums, shimmering arpeggiated synths and detuned neon pads, with a chiptune lead answering an octave up. **Tension** is the same hook played far away on a whistle over a pulsing filtered arpeggiator, muted guitar and a heartbeat kick. | A major, 100 BPM (was D major pentatonic, 72 BPM) |

Every request: `instrumental: true`; `style_weight` 0.65; exclude list "vocals, singing, choir, spoken word, orchestra, orchestral strings, string section, symphonic, cinematic trailer, timpani, brass section, heavy sub-bass, 808 bass, dubstep wobble, long fade out". The prompts name no artists, real people or songs. The full prompts are in the manifest and in each provenance record.

## Side by side

The files for the comparison page are byte-identical copies of the cleaned files (in-game level −16 LUFS; the game then applies each take's sample gain so every take sits at the same predicted in-mix RMS, −24.08 dBFS):

| Theme, mood | Old (orchestral, M5-AUDIO-01) | New (cyber-folk, M5-AUDIO-02) |
|---|---|---|
| Anchor calm | [`audio/old/music.anchor-of-home.calm.mp3`](audio/old/music.anchor-of-home.calm.mp3) | [`audio/new/music.anchor-of-home.cyberfolk.calm.mp3`](audio/new/music.anchor-of-home.cyberfolk.calm.mp3) |
| Anchor tension | [`audio/old/music.anchor-of-home.tension.mp3`](audio/old/music.anchor-of-home.tension.mp3) | [`audio/new/music.anchor-of-home.cyberfolk.tension.mp3`](audio/new/music.anchor-of-home.cyberfolk.tension.mp3) |
| Anchor combat | [`audio/old/music.anchor-of-home.combat.mp3`](audio/old/music.anchor-of-home.combat.mp3) | [`audio/new/music.anchor-of-home.cyberfolk.combat.mp3`](audio/new/music.anchor-of-home.cyberfolk.combat.mp3) |
| Title calm | [`audio/old/music.beltborn-title.calm.mp3`](audio/old/music.beltborn-title.calm.mp3) | [`audio/new/music.beltborn-title.cyberfolk.calm.mp3`](audio/new/music.beltborn-title.cyberfolk.calm.mp3) |
| Title tension | [`audio/old/music.beltborn-title.tension.mp3`](audio/old/music.beltborn-title.tension.mp3) | [`audio/new/music.beltborn-title.cyberfolk.tension.mp3`](audio/new/music.beltborn-title.cyberfolk.tension.mp3) |

Repository sources: `audio/pixellab/clean/<id>.mp3`. Spectrograms are in `audio/review/<id>.png`, with the seam joined as playback joins it in `audio/review/<id>.seam.png`. Each file is the loop body with 0.5 s of the take's own audio on either side, so the file plays from 0.5 s to the loop end and then jumps back to 0.5 s. A plain player will not loop it seamlessly; the game will.

## Measurements of the cleaned files

Loudness and true peak are from ffmpeg `loudnorm` on the file. Band shares are the share of spectral energy in each band over the whole file, mono at 22.05 kHz. **Low end** means the share under 60 Hz, with 60–250 Hz in brackets. The centroid is the energy-weighted mean frequency, a rough measure of brightness. Onsets are spectral-flux peaks per second, a rough measure of busyness. Side/mid is a rough measure of stereo width. The seam figures are the clean index's: the correlation of the 50 ms before the loop end with the 50 ms before the loop start, and the jump at the seam against a typical sample step. The test floor is r > 0.8 and a jump under 8×.

| Theme, mood | Version | Loop body s | LUFS | True peak dBTP | LRA LU | Seam r / jump | Low end <60 Hz (60–250) | Centroid Hz | Onsets /s | Side/mid | Sample gain |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Anchor calm | old | 85.99 | −16.44 | −3.61 | 4.5 | 0.9876 / 3.59× | 19.7% (37.7%) | 289 | 3.44 | 0.46 | 1.125 |
| Anchor calm | **new** | 64.19 | −16.44 | −2.08 | 3.1 | 0.9988 / 1.04× | 11.9% (31.7%) | 415 | 4.10 | 0.26 | 1.160 |
| Anchor tension | old | 79.89 | −16.44 | −3.87 | 2.3 | 0.9959 / 2.19× | 24.2% (39.0%) | 246 | 3.92 | 0.50 | 1.102 |
| Anchor tension | **new** | 80.65 | −16.44 | −4.08 | 2.1 | 0.9954 / 0.79× | 16.7% (35.0%) | 383 | 4.49 | 0.26 | 1.135 |
| Anchor combat | old | 99.22 | −16.36 | −4.31 | 2.7 | 0.8960 / 1.66× | 8.1% (43.4%) | 1045 | 5.07 | 0.46 | 1.311 |
| Anchor combat | **new** | 97.07 | −16.40 | −4.10 | 1.0 | 0.9372 / 0.55× | 10.7% (42.8%) | 720 | 5.84 | 0.24 | 1.220 |
| Title calm | old | 83.41 | −16.43 | −4.65 | 4.1 | 0.9945 / 0.17× | 4.3% (22.8%) | 639 | 3.66 | 0.67 | 1.267 |
| Title calm | **new** | 102.39 | −16.40 | −3.92 | 3.0 | 0.9700 / 0.05× | 15.6% (23.8%) | 861 | 5.06 | 0.42 | 1.269 |
| Title tension | old | 86.68 | −16.43 | −2.89 | 3.5 | 0.9927 / 0.62× | 4.3% (26.3%) | 557 | 3.50 | 0.75 | 1.233 |
| Title tension | **new** | 79.88 | −16.44 | −2.96 | 6.0 | 0.9773 / 1.37× | 28.6% (39.0%) | 309 | 4.46 | 0.28 | 1.100 |

What the numbers do show:

- All new takes meet the level and seam rules: −16.4 LUFS, true peak ≤ −2 dBTP, loop bodies of 60–120 s, and seams r ≥ 0.937 with jumps ≤ 1.4×. The Anchor calm and combat seams measure better than the orchestral takes they replace.
- The new takes are busier than the old ones (more onsets per second in every pair). That fits plucked and percussive instruments more than sustained pads and strings, but it is a proxy and does not prove the style.
- They are **narrower in stereo** (side/mid 0.24–0.42, against 0.46–0.75). The owner may hear this as more intimate, or as smaller.
- Low end: the Anchor takes have less energy under 60 Hz than before (calm 19.7% → 11.9%, tension 24.2% → 16.7%). The **title takes have much more** (calm 4.3% → 15.6%, tension 4.3% → 28.6%), from the stomp and floor-tom drums. The heaviest kept M5-AUDIO-01 take was 36%, so the title takes are within the range, but they are a change in character.
- The new **Anchor calm loop body is 64 s**, the shortest recorded music in the game (the old one was 86 s). It is the most-heard track, so repetition may show.
- The new **title tension** is not hushed by level. Its eighth-by-eighth RMS swings from −18.0 to −13.0 dB (LRA 6.0, the widest of the ten files), and it is darker and heavier than the title calm (centroid 309 Hz against 861 Hz).

## Takes, picks and reasons

"Same melody" proxy: the frame-by-frame cosine of 1-second pitch-class (chroma) frames against the base song, at the best offset within ±4 s. As a reference, the two independent base takes of Anchor calm score 0.842 against each other. Raw-take band shares are over the whole raw take.

### Anchor of Home

| Take | Raw file | Length s | LUFS | LRA | <60 Hz | Same-melody proxy | Picked |
|---|---|---|---|---|---|---|---|
| calm base 1 (song 4f1d9880) | `raw/…cyberfolk.calm/1.mp3` (out of git) | 99.5 | −13.76 | 4.1 | 14.8% | — | **yes**: less sub, steadier, brighter (centroid 401 Hz against 379 Hz) |
| calm base 2 (song 7c5f914b) | `…/2.mp3` (out of git) | 102.0 | −14.08 | 4.9 | 17.6% | 0.842 against take 1 | |
| calm loop A | `audio/pixellab/raw/music.anchor-of-home.cyberfolk.calm/3.mp3` | body 64.19 (41.82–106.01) | −13.80 | 3.8 | 14.1% | raw seam r 0.9992 | **yes**. Both loop takes share loop points and near-identical audio, so the first was used |
| calm loop B | `…/4.mp3` (out of git) | body 64.19 | −13.82 | 3.8 | 14.5% | raw seam r 0.9992 | |
| tension restyle 1 (song 69d624cf) | out of git | 99.2 | −14.14 | 5.7 | 15.7% | 0.919 | no: two quiet gaps in its spectrogram |
| tension restyle 2 (song 20a70b22) | out of git | 99.9 | −13.73 | 4.3 | 15.1% | 0.931 | **yes**: closer to the calm tune, steadier, no gap |
| tension loop A | out of git | body 69.13 | −13.58 | 3.7 | 17.0% | raw seam r 0.9983 | |
| tension loop B | `audio/pixellab/raw/music.anchor-of-home.cyberfolk.tension/4.mp3` | body 80.65 (56.35–137.00) | −13.59 | 3.6 | 16.8% | raw seam r 0.9995 | **yes**: longer body, better seam |
| combat restyle 1 (song 5fcfef43) | out of git | 98.8 | −13.49 | 3.0 | 10.2% | 0.897 | **yes**: closer to the calm tune, so a mood crossfade stays on the same melody |
| combat restyle 2 (song 83314333) | out of git | 98.9 | −13.74 | 1.7 | 8.0% | 0.871 | a fair alternative: brighter (centroid 740 Hz against 631 Hz) with less sub |
| combat loop A | out of git | body 114.95 | −13.41 | 1.3 | 11.1% | raw seam r 0.9970 | |
| combat loop B | `audio/pixellab/raw/music.anchor-of-home.cyberfolk.combat/4.mp3` | body 97.07 (51.73–148.81) | −13.40 | 1.3 | 10.9% | raw seam r 0.9994 | **yes**: better seam, smaller file |

### Title

| Take | Raw file | Length s | LUFS | LRA | <60 Hz | Same-melody proxy | Picked |
|---|---|---|---|---|---|---|---|
| calm base 1 (song eed79499) | out of git | 99.2 | −13.81 | 3.0 | 29.4% | — | no: more sub, flatter |
| calm base 2 (song c3d3837e) | out of git | 99.0 | −13.95 | 3.4 | 23.4% | 0.728 against take 1 | **yes**: less sub, more in the 250 Hz–2 kHz melody band (44.2% against 38.5%), visible builds and breakdowns |
| calm loop A, B (first call) | out of git (3.mp3, 4.mp3) | bodies 123.19, 127.59 | | | | raw seams r 0.9891, 0.9722 | **rejected**: over the 120 s ceiling for a music take. No shorter seamless loop exists inside them (best 0.5 s seam r 0.20), so one re-loop was written into the manifest and committed before the call |
| calm loop C (re-loop) | out of git (5.mp3) | body 113.83 | −14.11 | 3.2 | 20.5% | raw seam r 0.9722 | |
| calm loop D (re-loop) | `audio/pixellab/raw/music.beltborn-title.cyberfolk.calm/6.mp3` | body 102.39 (47.86–150.25) | −14.00 | 3.2 | 20.3% | raw seam r 0.9873 | **yes**: better seam, smaller file |
| tension restyle 1 (song 2d76855f) | out of git | 98.8 | −13.46 | 5.9 | 28.4% | 0.870 | **yes**: much less sub than take 2, steadier |
| tension restyle 2 (song 7447ad54) | out of git | 98.7 | −13.62 | 7.2 | 38.8% | 0.886 | no: sub close to the 40% reroll line |
| tension loop A | out of git | body 64.64 | −13.47 | 6.0 | 30.3% | raw seam r 0.9960 | |
| tension loop B | `audio/pixellab/raw/music.beltborn-title.cyberfolk.tension/4.mp3` | body 79.88 (56.47–136.35) | −13.52 | 5.9 | 29.6% | raw seam r 0.9960 | **yes**: same seam, longer body |

Takes marked "out of git" are kept unmodified under `artifacts/pixellab-audio-raw-unpicked/<id>/` in the batch worktree (gitignored). Each one's sidecar in `audio/pixellab/raw/<id>/` has its song id and `audio_url`, and every take stays in the PixelLab library.

## Refused takes

None. The music service refused no take or loop in this batch, and nothing came back with an error. (In M5-ART-04 it refused a Nacre loop as "matching a recording in its catalog". That did not happen here.)

## Spend

11 calls (5 music, 6 loop) and **74 subscription generations** of the 100 cap, counted from each response (`quoted_generations`; `usage` was null). The balance went from 6,359.7 to 6,285.7, falling by exactly the batch total. The one re-loop (4 generations) was recorded in the manifest's `rerolls` before its call. 26 generations are unused.

## Rollback

The orchestral takes are unchanged in the repository under their old ids: raw take, recipe, cleaned file, clean index entry and provenance. A `## Previous take` note in each provenance record gives the exact `samples` values to restore in `content/audio.json`. A test checks that they stay indexed, unchanged and recorded (`tests/unit/audio-samples.test.ts`).

## Not verified

- **Taste and style.** Nobody has listened. It is unknown whether the takes sound like neon cyber-folk or are still orchestral in feel, whether the instruments asked for are present, whether they are quirky or just busy, and whether anything sounds like an existing song.
- No vocals were requested and vocals were excluded, but no one has checked by ear that there are none.
- The browser-side measurement in `docs/testing/evidence/audio-levels.md` was not regenerated, because `npm run qa:capture` was not run for this ticket by instruction. That file still lists the old takes. The in-mix level of the new takes is predicted with the M5-AUDIO-01 method, not measured in Chromium.
- Licence and terms: the API returns no terms, and the OpenAPI document has none. The terms snapshot owed under masterplan §09.1 is still owed.
