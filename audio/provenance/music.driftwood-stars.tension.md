# music.driftwood-stars.tension

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.driftwood-stars.tension/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.driftwood-stars.tension` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/music.driftwood-stars.tension/4.mp3`; every request, including refused or silent attempts, has its sidecar `<n>.json`; takes no cleaned file comes from (1.mp3, 2.mp3, 3.mp3) are kept unmodified outside git to keep the repository small (their sidecars say where, and each stays in the PixelLab library under its id)
- Chosen: `audio/pixellab/raw/music.driftwood-stars.tension/4.mp3`
- Cleaned: `audio/pixellab/clean/music.driftwood-stars.tension.mp3` → served as `public/assets/audio/music.driftwood-stars.tension.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `f9210d44-046d-4950-a03f-826a1c0ba5f2`; 2026-11-28T16:46:14.985753+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null). Note: Driftwood Stars tension, restyle of calm take 2 (raw music.driftwood-stars.calm/2.mp3)
  - `style`: "The same melody, sneaking: a muted trumpet-like synth plays the melody, the upright bass plucks a tense repeating figure, rim clicks and a hushed shaker tick, dissonant electric piano chords and creaking metal in the dark. Suspicious and quiet, steady tempo, keeps flowing with no ending."
  - `instrumental`: true
  - `bpm`: 76
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Driftwood Stars (tension)"
  - `restyle_song_id`: "f6f39f25-109c-416f-8122-b990bea3880f"
  - result 1: id `4ed6e0ef-0345-40d6-8ef9-e184469cc603`, status completed, 99920 ms
  - result 2: id `d3e8162f-fa4a-4a58-872b-c33f064cf26d`, status completed, 99560 ms
- /v2/music/d3e8162f-fa4a-4a58-872b-c33f064cf26d/loop → 3.mp3, 4.mp3; background job `fd5e3d31-c5c4-4254-a1a4-e0c402c8f6f8`; 2026-11-28T16:50:19.130947+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null). Note: loop of Driftwood Stars tension take 2 (raw 2.mp3)
  - loop of song `d3e8162f-fa4a-4a58-872b-c33f064cf26d`
  - result 3: id `dbe04fb8-de6b-4fbe-a62b-31fbcbcd58f1`, status completed, 202664 ms, loop 53.5916553287982–156.666479166667 s
  - result 4: id `402fcb1b-e17d-42d7-aa52-32dd5b812046`, status completed, 183141 ms, loop 52.7557369614512–136.307604166667 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Restyle of the calm base take 2: take 2 of 2 (raw 2.mp3), lower true peak at the same low-end share. Loop: raw 4.mp3, body 83.6 s (raw 3.mp3: 103.1 s).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -1.12 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 84.552 s, 1015327 bytes, peak -2.07 dBFS, RMS -17.82 dBFS, -16.44 LUFS, true peak -2.06 dBTP, loop 0.5–84.0519 s, seam correlation 0.989, jump 2.16× a typical step; sha256 `93e5ff2aad2390b8fbb0a315114f51a342dc3b6eb03a56429b41d830ed050cb3`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/music.driftwood-stars.tension.png` (seam: `audio/review/music.driftwood-stars.tension.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
