# music.anchor-of-home.calm

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.anchor-of-home.calm/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.anchor-of-home.calm` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/music.anchor-of-home.calm/3.mp3`; every request, including refused or silent attempts, has its sidecar `<n>.json`; takes no cleaned file comes from (1.mp3, 2.mp3, 4.mp3) are kept unmodified outside git to keep the repository small (their sidecars say where, and each stays in the PixelLab library under its id)
- Chosen: `audio/pixellab/raw/music.anchor-of-home.calm/3.mp3`
- Cleaned: `audio/pixellab/clean/music.anchor-of-home.calm.mp3` → served as `public/assets/audio/music.anchor-of-home.calm.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `9a866ddd-769d-4e08-8194-c7776da0fa5b`; 2026-11-28T16:06:05.065739+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null). Note: pilot: Anchor calm base song
  - `style`: "Warm, hopeful frontier exploration theme for a working space dock at the edge of an asteroid belt, in D major pentatonic. A mellow fingerpicked acoustic guitar carries the main melody, a soft warm analog synth pad holds amber chords underneath, a round electric bass walks gently in the mid register, and brushed drums with a light shaker keep an unhurried pulse; faint metallic chimes like distant cranes. Calm, homely and wide; it keeps flowing steadily with no big ending."
  - `instrumental`: true
  - `bpm`: 84
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Anchor of Home (calm)"
  - `length_s`: 100
  - result 1: id `43d782c8-f30d-43e9-8d6f-87144fbac496`, status completed, 99600 ms
  - result 2: id `15488222-3014-4f27-b4ce-6c12a65f28c4`, status completed, 99360 ms
- /v2/music/43d782c8-f30d-43e9-8d6f-87144fbac496/loop → 3.mp3, 4.mp3; background job `faea5ef2-90e4-42a9-9ed5-c4471d194af9`; 2026-11-28T16:08:13.586387+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null). Note: pilot: loop of Anchor calm take 1 (raw 1.mp3)
  - loop of song `43d782c8-f30d-43e9-8d6f-87144fbac496`
  - result 3: id `86ab929b-4423-4136-abc8-9b0f365300b9`, status completed, 185605 ms, loop 54.5436734693878–140.5355 s
  - result 4: id `a17b39b6-60af-45e2-b689-92dc5eb25949`, status completed, 185605 ms, loop 54.5436734693878–140.535520833333 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Base song: take 1 of 2 (raw 1.mp3) picked for its wider dynamics (LRA 5.9 LU against 3.8) and a breakdown section that gives an 86 s loop some development; both takes measured about -14 LUFS. Loop: take 1 of 2 (raw 3.mp3); the two loop takes share the same loop points and were near-identical (envelope correlation 1.0). In the raw loop take the audio after the loop end matches the audio after the loop start (correlation 1.0 over 0.5 s), so the loop is seamless as made.

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -2.33 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 86.992 s, 1044793 bytes, peak -3.61 dBFS, RMS -18.05 dBFS, -16.44 LUFS, true peak -3.61 dBTP, loop 0.5–86.4918 s, seam correlation 0.9876, jump 3.59× a typical step; sha256 `6bdf5fa8473d8de99b2b71de4f83fe6b1823e48c52eda4d1b5315e81088ce9ab`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/music.anchor-of-home.calm.png` (seam: `audio/review/music.anchor-of-home.calm.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.

## Previous take (M5-AUDIO-02, 2026-11-30)

- Not active in the game since the neon cyber-folk pilot (M5-AUDIO-02, ticket M6-MUSIC-01): the owner found the music "a little too classical, symphonic, orchestra type", and theme `music.anchor-of-home` now plays `music.anchor-of-home.cyberfolk.calm` as its `calm` take (record `audio/provenance/music.anchor-of-home.cyberfolk.calm.md`).
- Kept unchanged for comparison and rollback: the raw take, the recipe in `audio/pixellab/clean-recipes.json`, the cleaned file `audio/pixellab/clean/music.anchor-of-home.calm.mp3` and its clean index entry (sha256 `6bdf5fa8473d8de99b2b71de4f83fe6b1823e48c52eda4d1b5315e81088ce9ab`). It is no longer shipped by `npm run art:compile`, which copies only the files content names.
- To roll back: set `music.anchor-of-home` → `samples.calm` in `content/audio.json` to `{ "file": "music.anchor-of-home.calm.mp3", "gain": 1.125, "loopStart": 0.5, "loopEnd": 86.4918 }` (the values it had).
- Side by side with its replacement: `docs/testing/evidence/m5-audio-02/listening.md`.
- Since the M5-AUDIO-02 redo (2026-11-30) the `calm` take of `music.anchor-of-home` is `music.anchor-of-home.gritfolk.calm`, not the cyber-folk pilot take named above; this take's rollback values are unchanged.
