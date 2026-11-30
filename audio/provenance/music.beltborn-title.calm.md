# music.beltborn-title.calm

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.beltborn-title.calm/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.beltborn-title.calm` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/music.beltborn-title.calm/3.mp3`; every request, including refused or silent attempts, has its sidecar `<n>.json`; takes no cleaned file comes from (1.mp3, 2.mp3, 4.mp3) are kept unmodified outside git to keep the repository small (their sidecars say where, and each stays in the PixelLab library under its id)
- Chosen: `audio/pixellab/raw/music.beltborn-title.calm/3.mp3`
- Cleaned: `audio/pixellab/clean/music.beltborn-title.calm.mp3` → served as `public/assets/audio/music.beltborn-title.calm.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `b9023612-6944-4e6a-812a-9c56a1ea205c`; 2026-11-28T16:48:56.355549+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null). Note: Beltborn Title calm base song
  - `style`: "Wide, hopeful space-adventure title theme in D major pentatonic. A soaring warm analog synth lead carries a simple heroic melody, broad lush string-like synth pads swell underneath, a gentle arpeggiated synth harp sparkles, a soft acoustic guitar strums, and soft timpani swells mark the phrases. Open and hopeful like a sunrise over an asteroid belt; keeps flowing with no big ending."
  - `instrumental`: true
  - `bpm`: 72
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Beltborn Title (calm)"
  - `length_s`: 100
  - result 1: id `6164429d-1431-473e-83d7-b6172d944145`, status completed, 99160 ms
  - result 2: id `b7fecb7c-6109-443f-8629-d7f1e905647b`, status completed, 99440 ms
- /v2/music/6164429d-1431-473e-83d7-b6172d944145/loop → 3.mp3, 4.mp3; background job `f5ad7959-3ed2-4d4d-9085-02cf271966cf`; 2026-11-28T16:52:43.811450+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null). Note: loop of Beltborn Title calm take 1 (raw 1.mp3)
  - loop of song `6164429d-1431-473e-83d7-b6172d944145`
  - result 3: id `16f64325-6c4f-4735-a551-97910324ae27`, status completed, 182591 ms, loop 44.0250340136054–127.4354375 s
  - result 4: id `c5f6a4b1-a8d5-4beb-b799-d0def03dfce2`, status completed, 191306 ms, loop 44.4662131519274–136.590729166667 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Base song: take 1 of 2 (raw 1.mp3), wider dynamics (LRA 5.4 against 3.7) and lower true peak. Loop: raw 3.mp3, body 83.4 s (raw 4.mp3: 92.1 s).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -1.89 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 84.41 s, 1013760 bytes, peak -4.65 dBFS, RMS -19.08 dBFS, -16.43 LUFS, true peak -4.65 dBTP, loop 0.5–83.9104 s, seam correlation 0.9945, jump 0.17× a typical step; sha256 `4f4e57eb9e8e4251a11267ed661cc3578a779dfa7e589e2a32aac9b2fa4bd5d5`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/music.beltborn-title.calm.png` (seam: `audio/review/music.beltborn-title.calm.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.

## Previous take (M5-AUDIO-02, 2026-11-30)

- Not active in the game since the neon cyber-folk pilot (M5-AUDIO-02, ticket M6-MUSIC-01): the owner found the music "a little too classical, symphonic, orchestra type", and theme `music.beltborn-title` now plays `music.beltborn-title.cyberfolk.calm` as its `calm` take (record `audio/provenance/music.beltborn-title.cyberfolk.calm.md`).
- Kept unchanged for comparison and rollback: the raw take, the recipe in `audio/pixellab/clean-recipes.json`, the cleaned file `audio/pixellab/clean/music.beltborn-title.calm.mp3` and its clean index entry (sha256 `4f4e57eb9e8e4251a11267ed661cc3578a779dfa7e589e2a32aac9b2fa4bd5d5`). It is no longer shipped by `npm run art:compile`, which copies only the files content names.
- To roll back: set `music.beltborn-title` → `samples.calm` in `content/audio.json` to `{ "file": "music.beltborn-title.calm.mp3", "gain": 1.267, "loopStart": 0.5, "loopEnd": 83.9104 }` (the values it had).
- Side by side with its replacement: `docs/testing/evidence/m5-audio-02/listening.md`.
- Since the M5-AUDIO-02 redo (2026-11-30) the `calm` take of `music.beltborn-title` is `music.beltborn-title.gritfolk.calm`, not the cyber-folk pilot take named above; this take's rollback values are unchanged.
