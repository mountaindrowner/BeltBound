# music.pale-procession.calm

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.pale-procession.calm/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.pale-procession.calm` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Raw results (unmodified): `audio/pixellab/raw/music.pale-procession.calm/3.mp3` is in the repository; every request has its sidecar `<n>.json`; the takes no cleaned file comes from (1.mp3, 2.mp3, 4.mp3) are kept unmodified outside git to keep the repository small (each sidecar has the song id and its `audio_url`, and each stays in the PixelLab library)
- Chosen: `audio/pixellab/raw/music.pale-procession.calm/3.mp3`
- Cleaned: `audio/pixellab/clean/music.pale-procession.calm.mp3` → served as `public/assets/audio/music.pale-procession.calm.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `edccf558-e457-4269-ac02-08c57d37b3bf`; 2026-11-28T18:46:33.606803+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6948.7 → 6938.7 around the call. Note: M5-ART-03 pilot: Pale Procession calm base song
  - `style`: "Slow, stately and luminous space exploration theme for a long comet tail of ice and pale blue dust, in E dorian. A glassy bell synth carries a calm processional melody, a celesta plays slow rising arpeggios like drifting ice fragments, a soft fretless bass moves under it, an airy shimmering synth pad holds cold opalescent chords, and a low frame drum with soft mallet toms keeps a steady unhurried procession pulse. Cold, wondrous and serene; it keeps flowing steadily with no big ending."
  - `instrumental`: true
  - `bpm`: 72
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Pale Procession (calm)"
  - `length_s`: 100
  - result 1.mp3: id `3903956f-9bee-4df0-9032-0dc9498b8230`, status completed, 99480 ms
  - result 2.mp3: id `e9c5b48f-daa3-4c50-8f04-6779003aa663`, status completed, 99400 ms
- /v2/music/3903956f-9bee-4df0-9032-0dc9498b8230/loop → 3.mp3, 4.mp3; background job `f96d6aa0-c4d5-4620-a3b8-07ed9ea851b4`; 2026-11-28T18:51:07.688820+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6923.7 → 6919.7 around the call. Note: M5-ART-03 pilot: loop of Pale Procession calm take 1 (raw 1.mp3)
  - loop of song `3903956f-9bee-4df0-9032-0dc9498b8230` (raw 1.mp3)
  - result 3.mp3: id `b3d2f8ea-a416-4ce8-9294-324e7fa19f2e`, status completed, 181100 ms, loop 48.8083446712018–130.415416666667 s
  - result 4.mp3: id `617735f1-f6fd-4f1b-b417-3a2c89a72f0a`, status completed, 181059 ms, loop 48.8083446712018–130.373979166667 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Base song: take 1 of 2 (raw 1.mp3). Take 1 has less energy under 60 Hz (12.4% against 20.0%), a calmer level (-14.9 against -13.3 LUFS, true peak -1.6 against -0.5 dBTP) and two quiet passages that suit a calm take; take 2 is louder and heavier in the sub. Loop: raw 3.mp3, body 81.6 s, the higher seam correlation of the two loop takes (0.9974 against 0.9922 over the 0.5 s after the seam in the raw take). After cleaning the seam measures r 0.970, jump 4.1x a typical step (the other loop take, cleaned for comparison, measured r 0.983 but jump 7.5x).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -1.08 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 82.607 s, 992130 bytes, peak -4.04 dBFS, RMS -18.49 dBFS, -16.45 LUFS, true peak -4.04 dBTP, loop 0.5–82.1071 s, seam correlation 0.9699, jump 4.08× a typical step; sha256 `d96a507dfc9d83a4a40d9907d8faab0173f2142149a869039900642f8144dedc`.
- In the game: theme `music.pale-procession`, take `calm`, sample gain 1.184 in the music group, so the predicted in-mix RMS (file RMS + gain + music group 0.3 + 3.4 dB limiter makeup) is -24.08 dBFS, where every other recorded take sits (about -25 dBFS measured in the browser for those).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, seam checks and the spectrogram `audio/review/music.pale-procession.calm.png` (seam: `audio/review/music.pale-procession.calm.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
