# music.anchor-of-home.combat

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.anchor-of-home.combat/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.anchor-of-home.combat` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/music.anchor-of-home.combat/4.mp3`; every request, including refused or silent attempts, has its sidecar `<n>.json`; takes no cleaned file comes from (1.mp3, 2.mp3, 3.mp3) are kept unmodified outside git to keep the repository small (their sidecars say where, and each stays in the PixelLab library under its id)
- Chosen: `audio/pixellab/raw/music.anchor-of-home.combat/4.mp3`
- Cleaned: `audio/pixellab/clean/music.anchor-of-home.combat.mp3` → served as `public/assets/audio/music.anchor-of-home.combat.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `c6183266-dd00-46e5-87fd-b1b346c6934f`; 2026-11-28T16:39:19.136408+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null). Note: Anchor combat, restyle of calm take 1 (raw music.anchor-of-home.calm/1.mp3)
  - `style`: "The same melody as frontier action: tight punchy drums with a driving backbeat, a fast arpeggiated analog synth, the melody on a bright overdriven lead guitar, a pumping mid-register bass and stabbing brass-like synth chords. Urgent and heroic, steady tempo, keeps driving with no ending."
  - `instrumental`: true
  - `bpm`: 84
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Anchor of Home (combat)"
  - `restyle_song_id`: "43d782c8-f30d-43e9-8d6f-87144fbac496"
  - result 1: id `5906d8a3-c2de-4efd-8068-a2df994b5014`, status completed, 99600 ms
  - result 2: id `486c4897-dd60-4129-ab3d-3a509d554b3a`, status completed, 99000 ms
- /v2/music/5906d8a3-c2de-4efd-8068-a2df994b5014/loop → 3.mp3, 4.mp3; background job `10452914-a47c-46d3-9abc-440bebcb9c9d`; 2026-11-28T16:41:27.590243+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null). Note: loop of Anchor combat take 1 (raw 1.mp3)
  - loop of song `5906d8a3-c2de-4efd-8068-a2df994b5014`
  - result 3: id `5fe7f01e-b339-449c-a121-8daffabab9de`, status completed, 218115 ms, loop 49.435283446712–167.937020833333 s
  - result 4: id `97d083fa-183d-4f80-a425-4840ab2a0c73`, status completed, 198838 ms, loop 49.435283446712–148.659958333333 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Restyle of the calm base take 1: take 1 of 2 (raw 1.mp3), the one with less sub-60 Hz energy and the longer length. Loop: raw 4.mp3 (body 99.2 s) over raw 3.mp3 (body 118.5 s), the shorter body to keep the file small.

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -1.74 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 100.225 s, 1203409 bytes, peak -4.39 dBFS, RMS -19.38 dBFS, -16.36 LUFS, true peak -4.31 dBTP, loop 0.5–99.7247 s, seam correlation 0.896, jump 1.66× a typical step; sha256 `af32841358d5cef1a773f97beeb962a4eb2f8d372d0db0d446e66233e49b3420`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/music.anchor-of-home.combat.png` (seam: `audio/review/music.anchor-of-home.combat.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.

## Previous take (M5-AUDIO-02, 2026-11-30)

- Not active in the game since the neon cyber-folk pilot (M5-AUDIO-02, ticket M6-MUSIC-01): the owner found the music "a little too classical, symphonic, orchestra type", and theme `music.anchor-of-home` now plays `music.anchor-of-home.cyberfolk.combat` as its `combat` take (record `audio/provenance/music.anchor-of-home.cyberfolk.combat.md`).
- Kept unchanged for comparison and rollback: the raw take, the recipe in `audio/pixellab/clean-recipes.json`, the cleaned file `audio/pixellab/clean/music.anchor-of-home.combat.mp3` and its clean index entry (sha256 `af32841358d5cef1a773f97beeb962a4eb2f8d372d0db0d446e66233e49b3420`). It is no longer shipped by `npm run art:compile`, which copies only the files content names.
- To roll back: set `music.anchor-of-home` → `samples.combat` in `content/audio.json` to `{ "file": "music.anchor-of-home.combat.mp3", "gain": 1.311, "loopStart": 0.5, "loopEnd": 99.7247 }` (the values it had).
- Side by side with its replacement: `docs/testing/evidence/m5-audio-02/listening.md`.
- Since the M5-AUDIO-02 redo (2026-11-30) the `combat` take of `music.anchor-of-home` is `music.anchor-of-home.gritfolk.combat`, not the cyber-folk pilot take named above; this take's rollback values are unchanged.
