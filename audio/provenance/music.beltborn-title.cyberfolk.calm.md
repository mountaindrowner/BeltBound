# music.beltborn-title.cyberfolk.calm

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.beltborn-title.cyberfolk.calm/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.beltborn-title.cyberfolk.calm` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-02 (ticket M6-MUSIC-01), the neon cyber-folk music pilot; manifest `audio/pixellab/manifest-m5-audio-02.json` (written and committed before the first call; owner approval 2026-11-30, batch cap 100 subscription generations)
- Raw results (unmodified): `audio/pixellab/raw/music.beltborn-title.cyberfolk.calm/6.mp3` is in the repository; every request has its sidecar `<n>.json`; the takes no cleaned file comes from (1.mp3, 2.mp3, 3.mp3, 4.mp3, 5.mp3) are kept unmodified outside git under `artifacts/pixellab-audio-raw-unpicked/music.beltborn-title.cyberfolk.calm/` in the batch worktree to keep the repository small (each sidecar has the song id and its `audio_url`, and each stays in the PixelLab library)
- Chosen: `audio/pixellab/raw/music.beltborn-title.cyberfolk.calm/6.mp3`
- Cleaned: `audio/pixellab/clean/music.beltborn-title.cyberfolk.calm.mp3` → served as `public/assets/audio/music.beltborn-title.cyberfolk.calm.mp3` by `npm run art:compile` (generated output, not committed)
- Replaces in the game: `music.beltborn-title.calm` (the orchestral M5-AUDIO-01 take), which stays in the repository unchanged for comparison and rollback; see its provenance record
- Recorded by: M5-AUDIO-02 music pilot session, 2026-11-30

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `7ff5fdac-f037-4456-a2db-c2243c9cd847`; 2026-11-30T02:34:15.736047+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6317.7 → 6307.7 around the call. Note: M5-AUDIO-02 sub-batch C: title cyber-folk calm base song
  - `style`: "Anthemic neon cyber-folk title theme for a space mining adventure, in A major. A big singable hook on a bright fiddle doubled by a tin whistle, a ringing strummed twelve-string acoustic guitar, shimmering arpeggiated analogue synths and wide detuned neon pads, a stomping floor-tom and handclap groove with big gated-reverb drums, and a sparkly chiptune lead answering the hook an octave up. Hopeful and wide like neon signs over an asteroid belt at dawn; indie, a little quirky, keeps flowing with no big ending."
  - `instrumental`: true
  - `bpm`: 100
  - `exclude`: "vocals, singing, choir, spoken word, orchestra, orchestral strings, string section, symphonic, cinematic trailer, timpani, brass section, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.65
  - `name`: "BELTBORN Title cyber-folk (calm)"
  - `length_s`: 100
  - result 1.mp3: id `eed79499-1743-4820-b72b-388300ced1e6`, status completed, 99200 ms
  - result 2.mp3: id `c3d3837e-1dcf-44dd-92c6-6e4ad768ad06`, status completed, 98960 ms
- /v2/music/c3d3837e-1dcf-44dd-92c6-6e4ad768ad06/loop → 3.mp3, 4.mp3; background job `fee589ff-9ddc-47e7-aa5f-2ff3c3e1f473`; 2026-11-30T02:36:47.908741+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6307.7 → 6303.7 around the call. Note: M5-AUDIO-02 sub-batch C: loop of title cyber-folk calm take 2 (raw 2.mp3)
  - loop of song `c3d3837e-1dcf-44dd-92c6-6e4ad768ad06` (raw 2.mp3)
  - result 3.mp3: id `25fc6e66-3b93-4feb-b9b7-1cb017aa05e4`, status completed, 222176 ms, loop 47.8563265306122–171.0434375 s
  - result 4.mp3: id `e8b9be45-0b71-453c-a099-6750bb71b17a`, status completed, 226578 ms, loop 47.8563265306122–175.444854166667 s
- /v2/music/c3d3837e-1dcf-44dd-92c6-6e4ad768ad06/loop → 5.mp3, 6.mp3; background job `ec3f661e-7bcf-4a61-9ed9-71bce54cd21f`; 2026-11-30T02:40:01.098196+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6303.7 → 6299.7 around the call. Note: M5-AUDIO-02 re-loop (manifest rerolls[0]): title cyber-folk calm take 2 (raw 2.mp3) looped again; the first loop bodies were 123.2 and 127.6 s
  - loop of song `c3d3837e-1dcf-44dd-92c6-6e4ad768ad06` (raw 2.mp3)
  - result 5.mp3: id `72368d26-8f68-44c5-b9e9-2c1f15daa36b`, status completed, 212818 ms, loop 47.8563265306122–161.684854166667 s
  - result 6.mp3: id `a66cd711-6549-4f56-a7e1-1eef9e20880e`, status completed, 201380 ms, loop 47.8563265306122–150.2478125 s

Generations used for this asset: 18 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Base song of the new title theme (anthemic neon cyber-folk, A major, 100 BPM). Of the two takes, raw 2.mp3 (song c3d3837e) was picked: less energy under 60 Hz (23.4% against 29.4%; the stomp-and-clap drums carry more low end than the orchestral title's 4.7%), more in the 250 Hz–2 kHz melody band (44.2% against 38.5%) and visible builds and breakdowns in the spectrogram where take 1 is flatter. Its first loop call (raw 3.mp3, 4.mp3) came back with bodies of 123.2 s and 127.6 s, over the 120 s ceiling for a music take; no shorter seamless loop was found inside them (best 0.5 s seam r 0.20), so a re-loop was written into the manifest (`rerolls[0]`) and committed before its call. Re-loop: raw 6.mp3, body 102.39 s (raw seam r 0.9873 over 0.5 s), over raw 5.mp3 (113.83 s, r 0.9722) for the better seam and the smaller file. After cleaning: seam r 0.9700, jump 0.05×.

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -1.93 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz (`node tools/audio/clean.ts music.beltborn-title.cyberfolk.calm`).
- Measured (clean index): 103.391 s, 1241338 bytes, peak -4.03 dBFS, RMS -19.09 dBFS, -16.4 LUFS, true peak -3.92 dBTP, loop 0.5–102.8915 s, seam correlation 0.97, jump 0.05× a typical step; sha256 `591c7f8d016fff8521f59dfc7781036c9bd6c90093417bdf5aad34e22e92a910`.
- In the game: theme `music.beltborn-title` (the title screen), take `calm`, sample gain 1.269 in the music group, so the predicted in-mix RMS (file RMS + gain + music group 0.3 + 3.4 dB limiter makeup) is -24.08 dBFS, where every other recorded take sits.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, a chroma "same melody" proxy, seam checks and the spectrogram `audio/review/music.beltborn-title.cyberfolk.calm.png` (seam: `audio/review/music.beltborn-title.cyberfolk.calm.seam.png`); side by side with the take it replaces in `docs/testing/evidence/m5-audio-02/listening.md`. **Nobody has listened to it.** The measurements show levels and seams, not taste or whether it sounds like neon cyber-folk.
- No vocals or speech requested (`instrumental: true` plus an exclude list that also keeps out orchestra, string sections, choir, timpani and brass). No artist names, real-person names or named songs in any prompt. No take was refused by the music service in this asset's calls.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-30 by this session; its `info` has a title, a description and version "dev" only, no `termsOfService` or `license`) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.

## Previous take (M5-AUDIO-02 redo, 2026-11-30)

- Not active in the game since the M5-AUDIO-02 redo: the owner found the pilot "a little too whimsical still" and asked for "a little more gritty and folk … probably mid-speed … not so happy". Theme `music.beltborn-title` now plays `music.beltborn-title.gritfolk.calm` as its `calm` take (record `audio/provenance/music.beltborn-title.gritfolk.calm.md`).
- Kept unchanged for comparison and rollback: the raw take, the recipe in `audio/pixellab/clean-recipes.json`, the cleaned file `audio/pixellab/clean/music.beltborn-title.cyberfolk.calm.mp3` and its clean index entry (sha256 `591c7f8d016fff8521f59dfc7781036c9bd6c90093417bdf5aad34e22e92a910`). It is no longer shipped by `npm run art:compile`, which copies only the files content names.
- To roll back to this take: set `music.beltborn-title` → `samples.calm` in `content/audio.json` to `{ "file": "music.beltborn-title.cyberfolk.calm.mp3", "gain": 1.269, "loopStart": 0.5, "loopEnd": 102.8915 }` (the values it had).
- Side by side with its replacement: `docs/testing/evidence/m5-audio-03/listening.md`.
