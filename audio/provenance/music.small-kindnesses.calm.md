# music.small-kindnesses.calm

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.small-kindnesses.calm/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.small-kindnesses.calm` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/music.small-kindnesses.calm/4.mp3`; every request, including refused or silent attempts, has its sidecar `<n>.json`; takes no cleaned file comes from (1.mp3, 2.mp3, 3.mp3) are kept unmodified outside git to keep the repository small (their sidecars say where, and each stays in the PixelLab library under its id)
- Chosen: `audio/pixellab/raw/music.small-kindnesses.calm/4.mp3`
- Cleaned: `audio/pixellab/clean/music.small-kindnesses.calm.mp3` → served as `public/assets/audio/music.small-kindnesses.calm.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `42c2cfd9-343e-45e8-938d-f346fa0f5df9`; 2026-11-28T16:49:01.333737+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null). Note: Small Kindnesses calm base song
  - `style`: "Intimate, tender story theme in A minor. A solo felt piano plays a gentle, simple melody, a soft cello-like synth answers it, and a quiet warm pad breathes underneath; no drums. Small, kind, a little sad and hopeful; keeps flowing softly with no big ending."
  - `instrumental`: true
  - `bpm`: 60
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Small Kindnesses (calm)"
  - `length_s`: 100
  - result 1: id `843dd6c1-7e2a-4321-a979-fd887a1358a9`, status completed, 99680 ms
  - result 2: id `7dbb1f10-d3af-49a4-93d3-a21c692c2614`, status completed, 99600 ms
- /v2/music/843dd6c1-7e2a-4321-a979-fd887a1358a9/loop → 3.mp3, 4.mp3; background job `62bf2266-a36e-4e2f-85ff-7203f39466ce`; 2026-11-28T16:52:51.823973+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null). Note: loop of Small Kindnesses calm take 1 (raw 1.mp3)
  - loop of song `843dd6c1-7e2a-4321-a979-fd887a1358a9`
  - result 3: id `17f66c4c-bb76-4552-8434-4b9882c9cda1`, status completed, 209362 ms, loop 52.4538775510204–162.107395833333 s
  - result 4: id `5e9d1f96-fa45-455b-9460-572e81fa2607`, status completed, 209715 ms, loop 50.0622222222222–160.0685 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Base song: take 1 of 2 (raw 1.mp3), lower true peak; both almost free of sub-60 Hz energy (solo piano). Loop: raw 4.mp3, body 110.0 s (raw 3.mp3: 109.7 s).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -1.34 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 111.006 s, 1332871 bytes, peak -2.92 dBFS, RMS -18.64 dBFS, -16.44 LUFS, true peak -2.92 dBTP, loop 0.5–110.5063 s, seam correlation 0.9974, jump 0.65× a typical step; sha256 `8f89f3cadb511e68d618d0d04fef520a064dbadad172ddf11002a9b184b6fa50`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/music.small-kindnesses.calm.png` (seam: `audio/review/music.small-kindnesses.calm.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
