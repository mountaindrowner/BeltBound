# music.nacre-gardens.combat

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.nacre-gardens.combat/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.nacre-gardens.combat` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Raw results (unmodified): `audio/pixellab/raw/music.nacre-gardens.combat/4.mp3` is in the repository; every request has its sidecar `<n>.json`; the takes no cleaned file comes from (1.mp3, 2.mp3, 3.mp3) are kept unmodified outside git under `artifacts/pixellab-audio-raw-unpicked/music.nacre-gardens.combat/` in the batch worktree to keep the repository small (each sidecar has the song id and its `audio_url`, and each stays in the PixelLab library)
- Chosen: `audio/pixellab/raw/music.nacre-gardens.combat/4.mp3`
- Cleaned: `audio/pixellab/clean/music.nacre-gardens.combat.mp3` → served as `public/assets/audio/music.nacre-gardens.combat.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `d084c1db-3d6c-4f5a-aae3-91aafc9d4068`; 2026-11-28T22:44:55.208732+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6688.7 → 6678.7 around the call. Note: M5-ART-04 sub-batch M2: Nacre Gardens combat, restyle of calm take 1 (song 623780c1)
  - `style`: "The same melody as a fight with a giant crystal creature in a glowing reef: driving deep ensemble drums and tight organic percussion in half time, a fast staccato string ostinato, a punchy mid-register synth bass, the melody on a bright resonant glass lead synth with crystalline stabs and shattering-glass cymbal swells. Urgent and huge but clear, steady tempo, keeps driving with no ending."
  - `instrumental`: true
  - `bpm`: 66
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Nacre Gardens (combat)"
  - `restyle_song_id`: "623780c1-6a20-43d7-8f98-465f97dfe1cb"
  - result 1.mp3: id `fdef3d46-d2f5-42c7-a638-aeea4346c95d`, status completed, 99600 ms
  - result 2.mp3: id `00539540-1ed7-4a7a-9234-1353014466d6`, status completed, 99560 ms
- /v2/music/fdef3d46-d2f5-42c7-a638-aeea4346c95d/loop → 3.mp3, 4.mp3; background job `1134110e-86a8-4121-b72f-c0c4cce6dd2e`; 2026-11-28T22:47:34.257910+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6678.7 → 6674.7 around the call. Note: M5-ART-04 sub-batch M3: loop of Nacre Gardens combat take 1 (raw 1.mp3)
  - loop of song `fdef3d46-d2f5-42c7-a638-aeea4346c95d` (raw 1.mp3)
  - result 3.mp3: id `456278af-35f3-4c7b-ab31-53eb7587b967`, status completed, 170769 ms, loop 51.2928798185941–122.448479166667 s
  - result 4.mp3: id `bd3da9e7-b788-4663-8bca-00a0357639ed`, status completed, 170799 ms, loop 50.4105215419501–121.596416666667 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Restyle of the chosen calm take (song 623780c1). Take 1 of 2 (raw 1.mp3): louder and steadier than take 2 (-14.1 against -15.4 LUFS, LRA 4.8 against 6.6), with the same light low end (6.4% under 60 Hz, the lightest of the theme). Loop: raw 4.mp3, body 71.2 s, the better seam (r 0.9993 against 0.9709 in the raw). After cleaning: r 0.9827, jump 4.63x.

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -2.12 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 72.186 s, 867056 bytes, peak -5.24 dBFS, RMS -19.32 dBFS, -16.41 LUFS, true peak -5.21 dBTP, loop 0.5–71.6859 s, seam correlation 0.9827, jump 4.63× a typical step; sha256 `96bc20a54da5009894dac73b15b3f59a80e67c813083dd597a81b609323bed83`.
- In the game: theme `music.nacre-gardens` (region `system.nacre`), take `combat`, sample gain 1.303 in the music group, so the predicted in-mix RMS (file RMS + gain + music group 0.3 + 3.4 dB limiter makeup) is -24.08 dBFS, where every other recorded take sits (about -25 dBFS measured in the browser for those).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, seam checks and the spectrogram `audio/review/music.nacre-gardens.combat.png` (seam: `audio/review/music.nacre-gardens.combat.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist or real-person names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session; its `info` has a title, a description and version "dev" only) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
