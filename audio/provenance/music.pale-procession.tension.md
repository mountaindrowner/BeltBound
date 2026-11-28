# music.pale-procession.tension

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.pale-procession.tension/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.pale-procession.tension` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Raw results (unmodified): `audio/pixellab/raw/music.pale-procession.tension/3.mp3` is in the repository; every request has its sidecar `<n>.json`; the takes no cleaned file comes from (1.mp3, 2.mp3, 4.mp3) are kept unmodified outside git to keep the repository small (each sidecar has the song id and its `audio_url`, and each stays in the PixelLab library)
- Chosen: `audio/pixellab/raw/music.pale-procession.tension/3.mp3`
- Cleaned: `audio/pixellab/clean/music.pale-procession.tension.mp3` → served as `public/assets/audio/music.pale-procession.tension.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `8da72452-6193-4514-b790-96a358b5e60e`; 2026-11-28T18:52:39.871176+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6919.7 → 6909.7 around the call. Note: M5-ART-03 sub-batch M1: Pale Procession tension, restyle of calm take 1 (song 3903956f)
  - `style`: "The same melody, colder and wary: thin icy tremolo strings carry the melody, a low pulsing analog synth throbs in the mid register, ticking percussion like cracking ice and a taut low tom keep the procession pulse, uneasy suspended chords on a dark glassy pad. Restrained suspense in a field of drifting ice, steady tempo, no big drum fills, keeps flowing with no ending."
  - `instrumental`: true
  - `bpm`: 72
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Pale Procession (tension)"
  - `restyle_song_id`: "3903956f-9bee-4df0-9032-0dc9498b8230"
  - result 1.mp3: id `9624c6ba-a533-4f23-a4b0-6260c7c42178`, status completed, 99600 ms
  - result 2.mp3: id `b59d2dbc-28f4-40cc-8d91-2c21fbb14870`, status completed, 99600 ms
- /v2/music/b59d2dbc-28f4-40cc-8d91-2c21fbb14870/loop → 3.mp3, 4.mp3; background job `aac28c3d-4a87-4d16-b129-e717d9b3273a`; 2026-11-28T18:56:07.668935+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6899.7 → 6895.7 around the call. Note: M5-ART-03 sub-batch M2: loop of Pale Procession tension take 2 (raw 2.mp3)
  - loop of song `b59d2dbc-28f4-40cc-8d91-2c21fbb14870` (raw 2.mp3)
  - result 3.mp3: id `d71a2555-9e81-4e76-972d-b10a360db66e`, status completed, 170646 ms, loop 44.2107936507937–115.2435 s
  - result 4.mp3: id `a5253c67-21e8-47f7-8d5e-6eddb0f1d7e2`, status completed, 180403 ms, loop 45.0467120181406–125.8366875 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Restyle of the chosen calm take (song 3903956f). Take 2 of 2 (raw 2.mp3): less sub (13.3% against 14.9%), true peak -1.2 against -0.4 dBTP, and no dropout (take 1 has a dip about a quarter of the way in, seen in the spectrogram). Loop: raw 3.mp3, body 71.0 s (raw 4.mp3: 80.8 s), the better seam (r 0.9994 against 0.9979) and the smaller file.

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -2.23 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 72.033 s, 865175 bytes, peak -3.79 dBFS, RMS -18.37 dBFS, -16.44 LUFS, true peak -3.78 dBTP, loop 0.5–71.5327 s, seam correlation 0.9948, jump 0.33× a typical step; sha256 `ee66995dfdb078da4fec8a8e3da6126594e095bb429b33e9f412591f2fedef92`.
- In the game: theme `music.pale-procession`, take `tension`, sample gain 1.168 in the music group, so the predicted in-mix RMS (file RMS + gain + music group 0.3 + 3.4 dB limiter makeup) is -24.08 dBFS, where every other recorded take sits (about -25 dBFS measured in the browser for those).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, seam checks and the spectrogram `audio/review/music.pale-procession.tension.png` (seam: `audio/review/music.pale-procession.tension.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
