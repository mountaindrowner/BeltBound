# music.beltborn-title.tension

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.beltborn-title.tension/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.beltborn-title.tension` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/music.beltborn-title.tension/4.mp3`; every request, including refused or silent attempts, has its sidecar `<n>.json`; takes no cleaned file comes from (1.mp3, 2.mp3, 3.mp3) are kept unmodified outside git to keep the repository small (their sidecars say where, and each stays in the PixelLab library under its id)
- Chosen: `audio/pixellab/raw/music.beltborn-title.tension/4.mp3`
- Cleaned: `audio/pixellab/clean/music.beltborn-title.tension.mp3` → served as `public/assets/audio/music.beltborn-title.tension.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `912c6540-c2d6-4686-96ab-a696b11b25ee`; 2026-11-28T16:52:47.818409+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null). Note: Beltborn Title tension, restyle of calm take 1 (raw music.beltborn-title.calm/1.mp3)
  - `style`: "The same melody, expectant: the lead is played softly on a distant synth horn, a pulsing low string ostinato builds anticipation, ticking arpeggios and soft rolling toms, held suspended chords. Adventurous and expectant, steady tempo, keeps flowing with no ending."
  - `instrumental`: true
  - `bpm`: 72
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Beltborn Title (tension)"
  - `restyle_song_id`: "6164429d-1431-473e-83d7-b6172d944145"
  - result 1: id `d1128139-3223-44f0-9b32-c6386d3c78ee`, status completed, 102720 ms
  - result 2: id `15871bdd-0b4b-4602-a7d7-7411184128cc`, status completed, 99600 ms
- /v2/music/d1128139-3223-44f0-9b32-c6386d3c78ee/loop → 3.mp3, 4.mp3; background job `9c152f90-3446-42c8-91b2-9d8051f4380e`; 2026-11-28T16:57:18.353916+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null). Note: loop of Beltborn Title tension take 1 (raw 1.mp3)
  - loop of song `d1128139-3223-44f0-9b32-c6386d3c78ee`
  - result 3: id `bf91c8dd-e239-49a9-ade5-8c08ed8df4bb`, status completed, 199970 ms, loop 45.7200907029478–142.956604166667 s
  - result 4: id `b6550c47-ad75-4830-af4d-c1b35067dbc9`, status completed, 189412 ms, loop 45.7200907029478–132.3995 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Restyle of the calm base take 1: take 1 of 2 (raw 1.mp3), wider dynamics and less sub energy. Loop: raw 4.mp3, body 86.7 s (raw 3.mp3: 97.2 s).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -1.75 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 87.679 s, 1052943 bytes, peak -2.9 dBFS, RMS -18.85 dBFS, -16.43 LUFS, true peak -2.89 dBTP, loop 0.5–87.1794 s, seam correlation 0.9927, jump 0.62× a typical step; sha256 `3421addd5fa915f5beb6c7202cc2f32a92376c0aaa199e2c52faecf78596abb3`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/music.beltborn-title.tension.png` (seam: `audio/review/music.beltborn-title.tension.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.

## Previous take (M5-AUDIO-02, 2026-11-30)

- Not active in the game since the neon cyber-folk pilot (M5-AUDIO-02, ticket M6-MUSIC-01): the owner found the music "a little too classical, symphonic, orchestra type", and theme `music.beltborn-title` now plays `music.beltborn-title.cyberfolk.tension` as its `tension` take (record `audio/provenance/music.beltborn-title.cyberfolk.tension.md`).
- Kept unchanged for comparison and rollback: the raw take, the recipe in `audio/pixellab/clean-recipes.json`, the cleaned file `audio/pixellab/clean/music.beltborn-title.tension.mp3` and its clean index entry (sha256 `3421addd5fa915f5beb6c7202cc2f32a92376c0aaa199e2c52faecf78596abb3`). It is no longer shipped by `npm run art:compile`, which copies only the files content names.
- To roll back: set `music.beltborn-title` → `samples.tension` in `content/audio.json` to `{ "file": "music.beltborn-title.tension.mp3", "gain": 1.233, "loopStart": 0.5, "loopEnd": 87.1794 }` (the values it had).
- Side by side with its replacement: `docs/testing/evidence/m5-audio-02/listening.md`.
