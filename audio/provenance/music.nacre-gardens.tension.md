# music.nacre-gardens.tension

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.nacre-gardens.tension/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.nacre-gardens.tension` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Raw results (unmodified): `audio/pixellab/raw/music.nacre-gardens.tension/6.mp3` is in the repository; every request has its sidecar `<n>.json`; the takes no cleaned file comes from (1.mp3, 2.mp3, 3.mp3, 4.mp3, 5.mp3) are kept unmodified outside git under `artifacts/pixellab-audio-raw-unpicked/music.nacre-gardens.tension/` in the batch worktree to keep the repository small (each sidecar has the song id and its `audio_url`, and each stays in the PixelLab library)
- Chosen: `audio/pixellab/raw/music.nacre-gardens.tension/6.mp3`
- Cleaned: `audio/pixellab/clean/music.nacre-gardens.tension.mp3` → served as `public/assets/audio/music.nacre-gardens.tension.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `5dd5dbd5-45e1-4d68-bbd1-fe63ba30c9c7`; 2026-11-28T22:43:45.470781+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6698.7 → 6688.7 around the call. Note: M5-ART-04 sub-batch M2: Nacre Gardens tension, restyle of calm take 1 (song 623780c1)
  - `style`: "The same melody, darker and watchful: the melody on a thin glassy bowed synth, slow pulsing low synth heartbeats in the mid register, creaking organic textures like shells and chitin, sparse ticking percussion and a soft low drum, uneasy clustered chords on a dark shimmering pad. Something moves in the dark reef; restrained suspense, steady tempo, no big drum fills, keeps flowing with no ending."
  - `instrumental`: true
  - `bpm`: 66
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Nacre Gardens (tension)"
  - `restyle_song_id`: "623780c1-6a20-43d7-8f98-465f97dfe1cb"
  - result 1.mp3: id `1566b515-a79f-4e1d-8429-443aace6a56a`, status completed, 99600 ms
  - result 2.mp3: id `52068234-6435-4091-bbdf-f4cc2dd59e6f`, status completed, 99600 ms
- /v2/music → 3.mp3, 4.mp3; background job `2ce8e245-c0d8-4c45-995a-e0d64249e533`; 2026-11-28T22:48:44.016587+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6674.7 → 6664.7 around the call. Note: M5-ART-04 sub-batch M4: Nacre Gardens tension reroll (manifest reroll prompt: light low end), restyle of calm take 1 (song 623780c1)
  - `style`: "The same melody, darker and watchful, with a light low end: the melody on a thin glassy bowed synth, a soft muted mid-register synth pulse like a slow distant heartbeat, creaking organic textures like shells and chitin, sparse ticking wooden percussion, uneasy clustered chords on a dark shimmering pad, no deep bass drones. Something moves in the dark reef; restrained suspense, steady tempo, no big drum fills, keeps flowing with no ending."
  - `instrumental`: true
  - `bpm`: 66
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, deep bass drone, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Nacre Gardens (tension)"
  - `restyle_song_id`: "623780c1-6a20-43d7-8f98-465f97dfe1cb"
  - result 3.mp3: id `2c419847-71c0-4eb8-9319-a555569343b9`, status completed, 99800 ms
  - result 4.mp3: id `bb938af2-96c5-4489-8634-83df64206d9b`, status completed, 99920 ms
- /v2/music/bb938af2-96c5-4489-8634-83df64206d9b/loop → 5.mp3, 6.mp3; background job `c50d74a9-3083-45da-9865-f5744c0893fc`; 2026-11-28T22:51:24.450024+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6664.7 → 6660.7 around the call. Note: M5-ART-04 sub-batch M5: loop of Nacre Gardens tension reroll take 2 (raw 4.mp3)
  - loop of song `bb938af2-96c5-4489-8634-83df64206d9b` (raw 4.mp3)
  - result 5.mp3: id `233df684-d48a-4f91-ad3b-6541b4493766`, status completed, 201774 ms, loop 47.0436281179138–148.868291666667 s
  - result 6.mp3: id `4d8ead65-d95d-49af-931b-32a663dd2a15`, status completed, 190846 ms, loop 47.5080272108844–138.405479166667 s

Generations used for this asset: 24 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Restyle of the chosen calm take (song 623780c1). The first request's two takes (raw 1.mp3, 2.mp3) put 45% of their energy under 60 Hz, so a reroll asking for a light low end was written into the manifest (`music[1].reroll`) and committed before its call. Its take 2 (raw 4.mp3) is the pick: the least sub of the four tension takes (36.3%, against 42.5% for its sibling and 45% for the first pair), the steadiest level (LRA 4.2 against 5.3) and no dropout in the spectrogram. Loop: raw 6.mp3, body 90.9 s (raw 5.mp3: 101.8 s; raw seams r 0.9997 and 1.0000); the shorter body was kept for size. After cleaning: r 0.9928, jump 4.92x. Still the heaviest low end of the recorded music (the restyle keeps the calm song's bass line): a point for the owner's listening.

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -1.41 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 91.897 s, 1103412 bytes, peak -3.32 dBFS, RMS -17.46 dBFS, -16.44 LUFS, true peak -3.31 dBTP, loop 0.5–91.3975 s, seam correlation 0.9928, jump 4.92× a typical step; sha256 `d40f270d1129e0eacee9566f7772084f10bf8776a80acbd4985698ccc6b4f663`.
- In the game: theme `music.nacre-gardens` (region `system.nacre`), take `tension`, sample gain 1.052 in the music group, so the predicted in-mix RMS (file RMS + gain + music group 0.3 + 3.4 dB limiter makeup) is -24.08 dBFS, where every other recorded take sits (about -25 dBFS measured in the browser for those).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, seam checks and the spectrogram `audio/review/music.nacre-gardens.tension.png` (seam: `audio/review/music.nacre-gardens.tension.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist or real-person names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session; its `info` has a title, a description and version "dev" only) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
