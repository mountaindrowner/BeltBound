# music.keplers-ledger.tension

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.keplers-ledger.tension/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.keplers-ledger.tension` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/music.keplers-ledger.tension/3.mp3`; every request, including refused or silent attempts, has its sidecar `<n>.json`; takes no cleaned file comes from (1.mp3, 2.mp3, 4.mp3) are kept unmodified outside git to keep the repository small (their sidecars say where, and each stays in the PixelLab library under its id)
- Chosen: `audio/pixellab/raw/music.keplers-ledger.tension/3.mp3`
- Cleaned: `audio/pixellab/clean/music.keplers-ledger.tension.mp3` → served as `public/assets/audio/music.keplers-ledger.tension.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `d5348c68-0b9d-4dce-a6a4-6c4b05f5cca3`; 2026-11-28T16:48:46.318172+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null). Note: Kepler's Ledger tension, restyle of calm take 2 (raw music.keplers-ledger.calm/2.mp3)
  - `style`: "The same melody, audited: the sequenced arpeggio turns cold and clipped, a ticking clock-like percussion pattern, a low pulsing synth in the mid register, the bell melody played on a thin cold synth with uneasy suspended chords. Clinical suspense, steady tempo, keeps flowing with no ending."
  - `instrumental`: true
  - `bpm`: 104
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Kepler's Ledger (tension)"
  - `restyle_song_id`: "4ff7b7d9-a7b6-4c0b-81b2-10a73bfc39a7"
  - result 1: id `262b0f4f-39b4-45f5-88a5-31e02aa84450`, status completed, 98880 ms
  - result 2: id `3ecea736-3f28-4213-8fe4-108105041d2d`, status completed, 99400 ms
- /v2/music/3ecea736-3f28-4213-8fe4-108105041d2d/loop → 3.mp3, 4.mp3; background job `f110e2af-8fb8-4c20-9b12-44ca2b52c38f`; 2026-11-28T16:52:35.794183+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null). Note: loop of Kepler's Ledger tension take 2 (raw 2.mp3)
  - loop of song `3ecea736-3f28-4213-8fe4-108105041d2d`
  - result 3: id `8c64b7f0-ffa8-4834-a484-b5b2e6464ee7`, status completed, 172568 ms, loop 53.2665759637188–126.413166666667 s
  - result 4: id `cbad2225-1bd4-43bf-b4c5-58edf47b9279`, status completed, 172568 ms, loop 53.2665759637188–126.413166666667 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Restyle of the calm base take 2: take 2 of 2 (raw 2.mp3), wider dynamics (LRA 4.7 against 3.5). Loop: raw 3.mp3, body 73.1 s (both loop takes the same).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -1.67 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 74.147 s, 890566 bytes, peak -3.64 dBFS, RMS -17.82 dBFS, -16.45 LUFS, true peak -3.6 dBTP, loop 0.5–73.6466 s, seam correlation 0.9972, jump 0.03× a typical step; sha256 `5c01cca94edca50ea536f4f691080280ef0e1465b6f8561ef878bec936a14896`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/music.keplers-ledger.tension.png` (seam: `audio/review/music.keplers-ledger.tension.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
