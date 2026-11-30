# music.anchor-of-home.tension

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.anchor-of-home.tension/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.anchor-of-home.tension` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/music.anchor-of-home.tension/5.mp3`; every request, including refused or silent attempts, has its sidecar `<n>.json`; takes no cleaned file comes from (1.mp3, 2.mp3, 6.mp3) are kept unmodified outside git to keep the repository small (their sidecars say where, and each stays in the PixelLab library under its id)
- Chosen: `audio/pixellab/raw/music.anchor-of-home.tension/5.mp3`
- Cleaned: `audio/pixellab/clean/music.anchor-of-home.tension.mp3` → served as `public/assets/audio/music.anchor-of-home.tension.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `99e3345f-c537-4521-86d6-87dbeaff62e0`; 2026-11-28T16:08:13.609803+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null). Note: pilot: Anchor tension, restyle of calm take 1 (raw music.anchor-of-home.calm/1.mp3)
  - `style`: "The same melody, uneasy: a muted palm-picked guitar ostinato carries the melody, a low pulsing analog synth throbs underneath, ticking hi-hats and a taut floor tom pattern build quiet suspense, thin metallic scrapes in the distance. Wary and restrained, steady tempo, no big drum fills, keeps flowing with no ending."
  - `instrumental`: true
  - `bpm`: 84
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Anchor of Home (tension)"
  - `restyle_song_id`: "43d782c8-f30d-43e9-8d6f-87144fbac496"
  - result 1: id `0f025547-2d20-4e8e-b4d6-4fca6ef24dd9`, status completed, 99600 ms
  - result 2: id `512293b9-2d6e-4c88-9af8-57a528d18d04`, status completed, 99560 ms
- /v2/music/0f025547-2d20-4e8e-b4d6-4fca6ef24dd9/loop → 3 (no file), 4 (no file); background job `5ee53aed-10e3-4408-b6f1-2756feaeeb40`; 2026-11-28T16:39:19.108881+00:00; charged 0 generations (quoted 4.0; `usage` in the response: null). Note: loop of Anchor tension take 1 (raw 1.mp3)
  - loop of song `0f025547-2d20-4e8e-b4d6-4fca6ef24dd9`
  - result 3: id `328b015a-e700-4f5c-815e-0cf5bbf61fae`, status failed, None ms, error: “The music service refused this audio: it says it matches a recording in its catalog. Nothing was charged. Try again, or use another take.”
  - result 4: id `020ee1b4-da05-4cf6-8633-cdd90e1eaabd`, status failed, None ms, error: “The music service refused this audio: it says it matches a recording in its catalog. Nothing was charged. Try again, or use another take.”
- /v2/music/512293b9-2d6e-4c88-9af8-57a528d18d04/loop → 5.mp3, 6.mp3; background job `9c38408d-43ac-4db1-a29f-e72f45d6436e`; 2026-11-28T16:40:57.501479+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null). Note: loop of Anchor tension take 2 (raw 2.mp3); take 1's loop was refused by the music service as matching a catalog recording, so take 1 is rejected
  - loop of song `512293b9-2d6e-4c88-9af8-57a528d18d04`
  - result 5: id `cbb79e79-47f2-41f4-b57c-80695a5a0e70`, status completed, 179480 ms, loop 54.3811337868481–134.271875 s
  - result 6: id `748f4b9e-3443-42c1-9482-ff8ab2eb00f8`, status completed, 179480 ms, loop 54.3811337868481–134.271875 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Restyle of the calm base take 1: take 2 of 2 (raw 2.mp3). Take 1 was picked first (less sub-60 Hz energy), but both loop takes made from it were refused by the music service as matching a recording in its catalog (nothing charged), so take 1 is rejected and not used anywhere. Loop of take 2: raw 5.mp3 (both loop takes had the same points), body 79.9 s.

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -2.18 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 80.891 s, 971441 bytes, peak -3.87 dBFS, RMS -17.87 dBFS, -16.44 LUFS, true peak -3.87 dBTP, loop 0.5–80.3907 s, seam correlation 0.9959, jump 2.19× a typical step; sha256 `d7ddce45a03ad4d40be55f16c94a34fd01375dc92636ed1b8b4f91577624ffde`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/music.anchor-of-home.tension.png` (seam: `audio/review/music.anchor-of-home.tension.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.

## Previous take (M5-AUDIO-02, 2026-11-30)

- Not active in the game since the neon cyber-folk pilot (M5-AUDIO-02, ticket M6-MUSIC-01): the owner found the music "a little too classical, symphonic, orchestra type", and theme `music.anchor-of-home` now plays `music.anchor-of-home.cyberfolk.tension` as its `tension` take (record `audio/provenance/music.anchor-of-home.cyberfolk.tension.md`).
- Kept unchanged for comparison and rollback: the raw take, the recipe in `audio/pixellab/clean-recipes.json`, the cleaned file `audio/pixellab/clean/music.anchor-of-home.tension.mp3` and its clean index entry (sha256 `d7ddce45a03ad4d40be55f16c94a34fd01375dc92636ed1b8b4f91577624ffde`). It is no longer shipped by `npm run art:compile`, which copies only the files content names.
- To roll back: set `music.anchor-of-home` → `samples.tension` in `content/audio.json` to `{ "file": "music.anchor-of-home.tension.mp3", "gain": 1.102, "loopStart": 0.5, "loopEnd": 80.3907 }` (the values it had).
- Side by side with its replacement: `docs/testing/evidence/m5-audio-02/listening.md`.
- Since the M5-AUDIO-02 redo (2026-11-30) the `tension` take of `music.anchor-of-home` is `music.anchor-of-home.gritfolk.tension`, not the cyber-folk pilot take named above; this take's rollback values are unchanged.
