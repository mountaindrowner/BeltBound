# PixelLab batch M5-AUDIO-01 (music and sound effects)

Batch-level record. Each cleaned file has its own record, `audio/provenance/<asset-id>.md`; this page sums them up and records the method. Audio provenance lives in `audio/provenance/` (not `art/provenance/`, whose records the art compiler reads for images); `npm run art:compile` refuses a sample without a record here.

## Approval, cap and spend

- Owner approval: 2026-11-28, "use PixelLab's music and sound-effect tools as soon as possible"; hard cap **800 subscription generations** (`subscription.generations` in `GET /v2/balance`).
- Manifest: `audio/pixellab/manifest-m5-audio-01.json`, committed before the first call (expected 303 generations).
- **Used: 305 subscription generations in 103 calls** (100 charged): 16 `POST /v2/music` (160), 17 `POST /v2/music/{id}/loop` (16 charged, 64; one refused, not charged), 70 `POST /v2/sound-effects` (68 charged, 81; two came back silent, not charged). Counted from each response's `quoted_generations` (the responses' `usage` field was `null`; charged only when the result was made). The balance read 7266.7 before the first call and 6961.7 after the last: the same 305.
- **Addendum for M4-13 combat depth** (written into the manifest before its sub-batch, after main merged the new combat events): 13 `POST /v2/sound-effects` calls, one take each, **13 generations** (balance 6961.7 → 6948.7): missile launch and hit, point defence, railgun, plasma lance, shield resistance, armour deflection, overheat and cool-down, subsystem down and restored, phase screen on and off. Cleaned and wired by the coordinator after the audio session stopped at a usage limit (same tools, recipes and gain method; targets per cue because the synthesised versions have no measured level yet).
- **Batch total: 318 subscription generations in 116 calls** (113 charged), of the 800 cap.
- Not used in the game, though paid: the story theme's tension restyle and its loop (14 generations; the loop body came back 151 s, too long to keep decoded for one intro beat), the unpicked takes of every request (each music request makes two takes), and the alternative effect takes.
- Calls ran from throwaway scratch scripts in small sub-batches (a pilot, then three to six requests at a time; the music service allows three songs in progress), never from repo scripts or CI. Auth was injected by the environment; no key was sent, printed or stored.

## What was made

- Music: the four open regions (Anchor of Home, Cinderlight, Driftwood Stars, Kepler's Ledger) each have a calm, a tension and a combat take; tension and combat are `restyle_song_id` versions of the calm base song (the same melody in a new style), so a mood change crossfades between versions of one tune. The title (Beltborn Title) has calm and tension; the story intro (Small Kindnesses) has calm only. Every take was made into a seamless loop with `POST /v2/music/{id}/loop` and cut at the loop points PixelLab returned. Styles follow the masterplan's regional identities (Anchor warm amber frontier; Cinder red heat with invented insect-like click percussion; Drift lavender ship graveyard, smugglers at midnight; Kepler corporate and precise; title wide and hopeful; story intimate) and the keys and tempos of the existing synthesised themes; `instrumental: true`, with vocals, choir, heavy sub-bass, 808 and long fade-outs excluded.
- Effects: 42 one-shot cues and 8 loops (plus the 13 combat-depth cues of the addendum, 55 one-shots in all) (five mining beam textures by ore, engine, heat vent, deep scan). Kept synthesised: `title.sting`, `title.start`, the five `intro.*` cues (timed to the authored intro beats, heard once a session) and `alien.phrase` (tied to the synthesised language prototype).
- One request was refused by the music service: both loop takes of the Anchor tension restyle's first take "matched a recording in its catalog" (nothing charged). That take is rejected and not used anywhere; the second take was looped instead.

## Method (listening proxy; nobody has listened)

- Takes were chosen by measurement: duration, integrated loudness and loudness range (ffmpeg `loudnorm`), the share of energy under 60 Hz (less is preferred, so music clashes less with low effects), envelopes in 20 ms frames, and spectrograms (ffmpeg `showspectrumpic`), which were looked at. Each record says why its take was picked.
- Loop seams: in every raw loop take the audio after the loop end matches the audio after the loop start (correlation 0.999-1.0 over 0.5 s), i.e. PixelLab's loops are seamless as made. After cleaning, the decoded MP3 is checked again (50 ms before the loop end against 50 ms before the loop start; and the jump at the seam against a typical sample step); every loop passes (correlation 0.896-1.0, jump at most 3.6× the mean step). The browser run repeats the check on the browser-decoded buffers (`docs/testing/evidence/audio-levels.md`).

## Cleaning targets (`node tools/audio/clean.ts`, recipe `audio/pixellab/clean-recipes.json`)

- Music: the loop body plus 0.5 s of the take's own periodic audio either side (so a decoder that adds or trims encoder delay still loops cleanly), 30 Hz high-pass, **one linear gain to -16 LUFS integrated** (measured -16.3 to -16.5 after encoding), true peak at most -1.5 dBTP (measured -2.1 to -4.7), stereo MP3 96 kbps 44.1 kHz. No dynamic processing: it would break the loop's periodicity. Loop bodies 67.7-110.0 s; files 0.8-1.3 MB.
- Effects: trimmed (start and end per recipe), 2 ms fade-in, a short fade-out, a 10 ms silent lead-in (the first browser render showed Chromium's MP3 decoder losing part of a transient in a file's first milliseconds: `ui.select` came out 7.7 dB low), 30 Hz high-pass, mono, peak-normalised to -1.5 dBFS (measured -1.15 dBFS loudest after encoding), mono MP3 96 kbps. Effect loops: a steady stretch made periodic with an equal-power crossfade, padded 0.25 s each side. The level in the game is each cue's `sample.gain` in `content/audio.json`, set so a sample sits at the in-mix RMS of the synthesised cue it replaces (from the previous measured mix, allowing for the +3.4 dB makeup gain the browser's compressor-limiter adds, found in the first browser render), with three UI cues (`ui.invalid`, `ui.reward`, `ui.confirm`) taken 2-4 dB lower; music takes sit about 1.5 dB under the sequencer (in-mix RMS about -25 dBFS).
- Sizes: 15 music files 15.5 MB; 50 effect and loop files 0.72 MB.
- Review images: `audio/review/<id>.png` for every file and `<id>.seam.png` (the two seconds either side of each loop seam joined as playback joins them).

## Storage

- Cleaned files: `audio/pixellab/clean/` with `index.json` (measurements and hashes). `npm run art:compile` checks the hashes, loop points and provenance and copies them to `public/assets/audio/`; it never calls PixelLab and needs no ffmpeg.
- Raw: the take each cleaned file comes from, every effect take and every sidecar are in `audio/pixellab/raw/` unmodified (about 100 MB). The 49 other raw music takes (181.5 MB: base songs, restyle originals, alternative loop takes) are not in git; they were kept unmodified under `artifacts/pixellab-audio-raw-unpicked/` in the batch worktree and stay in the PixelLab library (each sidecar has the song id and its `audio_url`).

## Terms

- The OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28) has no `termsOfService` or `license` field, and no response of this batch carried licence or terms text. The terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise. The music endpoint's catalog-match refusal shows the service screens its output against recorded music; that is not a licence.

## Approval

- Everything is **candidate** until the owner decides in `docs/production/ART_REVIEW.md`. Nobody has listened to any of it with ears.
