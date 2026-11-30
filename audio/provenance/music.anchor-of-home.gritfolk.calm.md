# music.anchor-of-home.gritfolk.calm

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.anchor-of-home.gritfolk.calm/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.anchor-of-home.gritfolk.calm` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-02 redo (ticket M5-AUDIO-02 part 2, M6-MUSIC-01), the grit-folk take after the owner found the cyber-folk pilot "a little too whimsical still"; manifest `audio/pixellab/manifest-m5-audio-02.json`, section `redo` (written and committed before the first redo call; owner added 60 generations, 86 available, hard cap)
- Raw results (unmodified): `audio/pixellab/raw/music.anchor-of-home.gritfolk.calm/13.mp3` is in the repository; every request has its sidecar `<n>.json`; the takes no cleaned file comes from (1.mp3, 2.mp3, 5.mp3, 6.mp3, 7.mp3, 8.mp3, 9.mp3, 10.mp3, 11.mp3, 12.mp3, 14.mp3) are kept unmodified outside git under `artifacts/pixellab-audio-raw-unpicked/music.anchor-of-home.gritfolk.calm/` in the batch worktree to keep the repository small (each sidecar has the song id and its `audio_url`, and each stays in the PixelLab library); sidecars with no audio (3.json, 4.json) record refused or failed takes
- Chosen: `audio/pixellab/raw/music.anchor-of-home.gritfolk.calm/13.mp3`
- Cleaned: `audio/pixellab/clean/music.anchor-of-home.gritfolk.calm.mp3` → served as `public/assets/audio/music.anchor-of-home.gritfolk.calm.mp3` by `npm run art:compile` (generated output, not committed)
- Replaces in the game: `music.anchor-of-home.cyberfolk.calm` (the cyber-folk pilot take), which stays in the repository unchanged for comparison and rollback, as does the orchestral M5-AUDIO-01 take before it; see their provenance records
- Recorded by: M5-AUDIO-02 redo session, 2026-11-30

## Requests (from the sidecars)

- /v2/music → raw 1, 2; background job `8cbd1afb-6171-4ea5-afa9-c4fcac19e736`; 2026-11-30T05:36:41.551807+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6285.7 → 6275.7 around the call. Note: M5-AUDIO-02 redo sub-batch A: Anchor of Home grit-folk calm base song
  - `style`: "Gritty, weathered dark folk for a worn little space dock at the edge of a mining belt, in D dorian, mid-tempo. A fingerpicked steel-string acoustic guitar carries a plain, wistful melody, a resonator slide guitar answers it with long bluesy bends, a low fiddle holds a dusty drone, and a soft harmonium breathes the chords. Upright bass and a low analogue synth bass hold the bottom; a muted filtered synth arpeggio pulses quietly underneath, with tape saturation, a little bit-crushed grit and faint distant radio static. A brushed hand drum and a soft foot stomp keep an unhurried walking pulse. Homely but lonely, like a kitchen light left on in an empty hangar; not happy, it keeps flowing with no big ending."
  - `instrumental`: true
  - `bpm`: 92
  - `exclude`: "vocals, singing, humming, choir, spoken word, orchestra, orchestral strings, string section, symphonic, cinematic trailer, timpani, brass, horns, trumpet, toy piano, glockenspiel, music box, kazoo, ukulele, whistling, chiptune lead, bright synth lead, cheerful, happy, upbeat pop, bouncy, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.7
  - `name`: "BELTBORN Anchor of Home grit-folk (calm)"
  - `length_s`: 105
  - result 1: id `96901582-3557-4e87-97f6-d4c8b6a4a6c0`, status completed, 104800 ms
  - result 2: id `a4bcbc21-880b-4a6b-8f2d-c8806e5a88d2`, status completed, 104800 ms
- /v2/music/96901582-3557-4e87-97f6-d4c8b6a4a6c0/loop → raw 3, 4; background job `1872d70a-fc61-4569-a866-405cc9363202`; 2026-11-30T05:38:29.412754+00:00; charged 0.0 generations (quoted 4.0; `usage` in the response: null); balance 6275.7 → 6275.7 around the call. Note: M5-AUDIO-02 redo sub-batch A: loop of Anchor grit-folk calm take 1 (raw 1.mp3)
  - loop of song `96901582-3557-4e87-97f6-d4c8b6a4a6c0` (raw 1.mp3)
  - result 3: id `6dcf43bf-f938-4bfd-9e75-ffa971f0da06`, status failed, None ms, error: "The music service refused this audio: it says it matches a recording in its catalog. Nothing was charged. Try again, or use another take."
  - result 4: id `9c7091aa-c79e-4220-a0ee-96e4be6e35af`, status failed, None ms, error: "The music service refused this audio: it says it matches a recording in its catalog. Nothing was charged. Try again, or use another take."
- /v2/music/a4bcbc21-880b-4a6b-8f2d-c8806e5a88d2/loop → raw 5, 6; background job `e4059338-ebc2-4cb3-b2f0-f92c0f9c5b88`; 2026-11-30T05:40:39.213731+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6275.7 → 6271.7 around the call. Note: M5-AUDIO-02 redo sub-batch A: loop of Anchor grit-folk calm take 2 (raw 2.mp3), after take 1's loops were refused (redo.rerolls[0])
  - loop of song `a4bcbc21-880b-4a6b-8f2d-c8806e5a88d2` (raw 2.mp3)
  - result 5: id `04b725d0-72c0-4ebb-a02a-24665f64e486`, status completed, 164678 ms, loop 57.910566893424–117.7680625 s (body 59.86 s)
  - result 6: id `46937666-239a-49e5-9775-173c782083c0`, status completed, 164677 ms, loop 57.2371882086168–117.09325 s (body 59.86 s)
- /v2/music/a4bcbc21-880b-4a6b-8f2d-c8806e5a88d2/loop → raw 7, 8; background job `11f7ed50-3fec-4d58-864b-0a588b7d6150`; 2026-11-30T05:43:54.836340+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6271.7 → 6267.7 around the call. Note: M5-AUDIO-02 redo sub-batch A: re-loop of Anchor grit-folk calm take 2 (raw 2.mp3); the first loop's body was 59.86 s (redo.rerolls[1])
  - loop of song `a4bcbc21-880b-4a6b-8f2d-c8806e5a88d2` (raw 2.mp3)
  - result 7: id `20b50cf0-efc4-4dcb-a068-475e4bc62868`, status completed, 164684 ms, loop 58.5839455782313–118.446791666667 s (body 59.86 s)
  - result 8: id `ec74e307-1843-4976-8464-3330076ba1a7`, status completed, 164716 ms, loop 57.2371882086168–117.131791666667 s (body 59.89 s)
- /v2/music → raw 9, 10; background job `9ead3b8b-84e7-4cf9-b42c-8acf8566ccec`; 2026-11-30T05:56:31.138969+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6239.7 → 6229.7 around the call. Note: M5-AUDIO-02 redo: Anchor grit-folk calm restyle of calm take 2 (song a4bcbc21), because take 2's loops were 59.86 s (redo.rerolls[4])
  - `style`: "Gritty, weathered dark folk for a worn little space dock at the edge of a mining belt, in D dorian, mid-tempo. A fingerpicked steel-string acoustic guitar carries a plain, wistful melody, a resonator slide guitar answers it with long bluesy bends, a low fiddle holds a dusty drone, and a soft harmonium breathes the chords. Upright bass and a low analogue synth bass hold the bottom; a muted filtered synth arpeggio pulses quietly underneath, with tape saturation, a little bit-crushed grit and faint distant radio static. A brushed hand drum and a soft foot stomp keep an unhurried walking pulse. Homely but lonely, like a kitchen light left on in an empty hangar; not happy, it keeps flowing with no big ending."
  - `instrumental`: true
  - `bpm`: 92
  - `exclude`: "vocals, singing, choir, orchestra, string section, timpani, brass, toy piano, glockenspiel, chiptune lead, whistling, ukulele, cheerful, happy, upbeat pop, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.7
  - `name`: "BELTBORN Anchor of Home grit-folk (calm restyle)"
  - `restyle_song_id`: "a4bcbc21-880b-4a6b-8f2d-c8806e5a88d2"
  - result 9: id `67df314f-2c0c-4ff8-81fe-ed757b9acd0f`, status completed, 104520 ms
  - result 10: id `f8aa4e32-9b21-4a14-b427-e397a3d05972`, status completed, 104680 ms
- /v2/music/67df314f-2c0c-4ff8-81fe-ed757b9acd0f/loop → raw 11, 12; background job `e97b7d39-b736-4ad0-bd92-a0fffbf179b6`; 2026-11-30T05:59:04.028632+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6229.7 → 6225.7 around the call. Note: M5-AUDIO-02 redo: loop of the Anchor grit-folk calm restyle take 1 (raw 9.mp3) (redo.rerolls[4])
  - loop of song `67df314f-2c0c-4ff8-81fe-ed757b9acd0f` (raw 9.mp3)
  - result 11: id `66860af1-1252-4872-bc4d-dbd0e2778bed`, status completed, 164318 ms, loop 57.2139682539683–116.998854166667 s (body 59.78 s)
  - result 12: id `9b67d624-6bc0-4f7c-a982-1df19427a67e`, status completed, 164318 ms, loop 57.2139682539683–116.998854166667 s (body 59.78 s)
- /v2/music/f8aa4e32-9b21-4a14-b427-e397a3d05972/loop → raw 13, 14; background job `579b599f-0bd7-40be-bbf9-5e74a7fcda57`; 2026-11-30T06:01:46.053650+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6225.7 → 6221.7 around the call. Note: M5-AUDIO-02 redo: loop of the Anchor grit-folk calm restyle take 2 (raw 10.mp3) (redo.rerolls[5])
  - loop of song `f8aa4e32-9b21-4a14-b427-e397a3d05972` (raw 10.mp3)
  - result 13: id `0274aac7-51dc-441c-bbfd-a20f089122d0`, status completed, 175480 ms, loop 60.0003628117914–130.779229166667 s (body 70.78 s)
  - result 14: id `310c3d59-6a37-4c53-89eb-44766b5a177c`, status completed, 175440 ms, loop 60.0003628117914–130.739166666667 s (body 70.74 s)

Generations used for this asset: 36 (sum of the per-call charges in the sidecars; refused and failed calls were not charged).

## Selection

Base of the new Anchor of Home (worn, homely, a little lonely grit-folk, D dorian, 92 BPM). The calm took four calls to get a usable loop:

1. Base song (raw 1.mp3, 2.mp3). Take 1 (song 96901582) was the first pick (sub-60 Hz share 35.2% against 36.2%, LRA 3.8 against 4.3, onset tempo ~91 BPM). **Its loop call was refused**: both loop takes (raw 3, 4) came back 'refused this audio: it says it matches a recording in its catalog' (nothing charged). Take 1 is rejected as the base because of that catalog match, and no audio from it ships. Take 2 (song a4bcbc21; chroma frame-by-frame 0.828 against take 1, so a different tune) became the base, and the tension and combat restyles are of take 2.
2. Loop of take 2 (raw 5, 6): both bodies 59.86 s (raw seams r 1.0000), under the 60 s floor; no longer seamless loop exists inside them (searched: best r 0.43). Re-loop (raw 7, 8): 59.86 s and 59.89 s again.
3. Calm restyle of take 2 with the same calm prompt (raw 9, 10; same melody, chroma 0.974 and 0.978 against take 2). Loop of restyle take 1 (raw 11, 12): 59.79 s again.
4. Loop of restyle take 2 (raw 10.mp3, song f8aa4e32): raw 13.mp3 and 14.mp3, bodies 70.78 s and 70.74 s. **Raw 13.mp3 is the pick** (raw seam r 1.0000 after, 0.9998 before, against 0.9999 / 0.9994).

Each step was written into the manifest's `redo.rerolls` and committed before its call. After cleaning: seam r 0.9955, jump 1.39×. The body is 70.8 s: above the 60 s floor and longer than the pilot's 64.2 s, but under the 75 s aimed for. The calm is a restyle of the base take that the tension and combat restyle too, so all three moods carry take 2's tune.

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -2.08 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz (`node tools/audio/clean.ts music.anchor-of-home.gritfolk.calm`).
- Measured (clean index): 71.779 s, 862040 bytes, peak -2.51 dBFS, RMS -17.39 dBFS, -16.44 LUFS, true peak -2.51 dBTP, loop 0.5–71.2789 s, seam correlation 0.9955, jump 1.39× a typical step; sha256 `b26fdaac0af2bc4d77895ba9be692d894d2b3bc070e1093cea77f19d89d45420`.
- In the game: theme `music.anchor-of-home` (region `system.anchor`), take `calm`, sample gain 1.043 in the music group, so the predicted in-mix RMS (file RMS + gain + music group 0.3 + 3.4 dB limiter makeup) is -24.08 dBFS, where every other recorded take sits.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, a chroma "same melody" proxy, a crude key proxy, seam checks and the spectrogram `audio/review/music.anchor-of-home.gritfolk.calm.png` (seam: `audio/review/music.anchor-of-home.gritfolk.calm.seam.png`); side by side with the pilot take it replaces in `docs/testing/evidence/m5-audio-03/listening.md`. **Nobody has listened to it.** The measurements show levels, seams and darkness, not taste, not whether it sounds gritty or folk, and not whether it resembles an existing song.
- No vocals or speech requested (`instrumental: true` plus an exclude list that also keeps out choir, orchestra, string sections, timpani, brass, toy-like and cheerful sounds). No artist names, real-person names or named songs in any prompt.
- Refused takes in this asset's calls: two (raw 3, 4: the loop of the first calm base take, refused as matching a recording in the service's catalog; that base take is not used anywhere).
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (read 2026-11-30) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
