# music.driftwood-stars.calm

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.driftwood-stars.calm/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.driftwood-stars.calm` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/music.driftwood-stars.calm/3.mp3`; every request, including refused or silent attempts, has its sidecar `<n>.json`; takes no cleaned file comes from (1.mp3, 2.mp3, 4.mp3) are kept unmodified outside git to keep the repository small (their sidecars say where, and each stays in the PixelLab library under its id)
- Chosen: `audio/pixellab/raw/music.driftwood-stars.calm/3.mp3`
- Cleaned: `audio/pixellab/clean/music.driftwood-stars.calm.mp3` → served as `public/assets/audio/music.driftwood-stars.calm.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `4e29c26d-509a-4784-9c4e-dddb5e3eabc3`; 2026-11-28T16:43:05.691915+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null). Note: Driftwood Stars calm base song
  - `style`: "Moody midnight theme for a lavender-lit graveyard of drifting starships, in B dorian, smugglers at midnight. A soft jazzy electric piano plays the melody, an upright bass walks slowly, brushed snare and a soft ride cymbal swing gently, a hazy reverb synth pad glows underneath, faint creaking hull metal far away. Mysterious, smoky and quiet; keeps flowing with no big ending."
  - `instrumental`: true
  - `bpm`: 76
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Driftwood Stars (calm)"
  - `length_s`: 100
  - result 1: id `947f1e15-566f-4349-9ef0-ce18e0e04432`, status completed, 99880 ms
  - result 2: id `f6f39f25-109c-416f-8122-b990bea3880f`, status completed, 99920 ms
- /v2/music/f6f39f25-109c-416f-8122-b990bea3880f/loop → 3.mp3, 4.mp3; background job `4e7f8b38-826f-4010-9c54-4f62d9cfb4a8`; 2026-11-28T16:45:44.880748+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null). Note: loop of Driftwood Stars calm take 2 (raw 2.mp3)
  - loop of song `f6f39f25-109c-416f-8122-b990bea3880f`
  - result 3: id `497a50d1-968a-4cc9-b30e-b0b386e39139`, status completed, 185018 ms, loop 49.9229024943311–134.991416666667 s
  - result 4: id `9bb15fa7-4d89-47a2-b1ed-c5d2efe5e72a`, status completed, 195096 ms, loop 50.7820408163265–145.929166666667 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Base song: take 2 of 2 (raw 2.mp3), less sub-60 Hz energy. Loop: raw 3.mp3, body 85.1 s (raw 4.mp3: 95.1 s).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -1.8 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 86.069 s, 1033508 bytes, peak -3.05 dBFS, RMS -17.92 dBFS, -16.45 LUFS, true peak -3.05 dBTP, loop 0.5–85.5685 s, seam correlation 0.9993, jump 0.54× a typical step; sha256 `a438dc23a0d1cd9d260a46dbb751e7ff6d51dd7a049627d964c9ee50bf9f4f22`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/music.driftwood-stars.calm.png` (seam: `audio/review/music.driftwood-stars.calm.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
