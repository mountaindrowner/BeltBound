# music.keplers-ledger.calm

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.keplers-ledger.calm/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.keplers-ledger.calm` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/music.keplers-ledger.calm/3.mp3`; every request, including refused or silent attempts, has its sidecar `<n>.json`; takes no cleaned file comes from (1.mp3, 2.mp3, 4.mp3) are kept unmodified outside git to keep the repository small (their sidecars say where, and each stays in the PixelLab library under its id)
- Chosen: `audio/pixellab/raw/music.keplers-ledger.calm/3.mp3`
- Cleaned: `audio/pixellab/clean/music.keplers-ledger.calm.mp3` → served as `public/assets/audio/music.keplers-ledger.calm.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `d405e8d1-c74b-4d76-aacb-25a4d4f7c1af`; 2026-11-28T16:43:05.738309+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null). Note: Kepler's Ledger calm base song
  - `style`: "Polished, precise corporate space-station theme in C lydian. A crisp sequenced synth arpeggio ticks in exact sixteenth notes, a clean marimba plays a counter-melody, a glassy bell synth carries the main melody, tight minimal electronic percussion keeps perfect time, and a cool airy pad sits underneath. Bright, orderly and confident, like a perfectly balanced ledger; keeps flowing with no big ending."
  - `instrumental`: true
  - `bpm`: 104
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Kepler's Ledger (calm)"
  - `length_s`: 100
  - result 1: id `7aae1fc0-42d2-4f9b-a14a-dcb42696f45c`, status completed, 99560 ms
  - result 2: id `4ff7b7d9-a7b6-4c0b-81b2-10a73bfc39a7`, status completed, 99480 ms
- /v2/music/4ff7b7d9-a7b6-4c0b-81b2-10a73bfc39a7/loop → 3.mp3, 4.mp3; background job `b8993adc-9354-4f8b-8180-5990ac339a12`; 2026-11-28T16:46:15.030101+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null). Note: loop of Kepler's Ledger calm take 2 (raw 2.mp3)
  - loop of song `4ff7b7d9-a7b6-4c0b-81b2-10a73bfc39a7`
  - result 3: id `718985f8-2451-4b8d-81b9-bf86c91e4502`, status completed, 190950 ms, loop 48.1349659863946–139.591916666667 s
  - result 4: id `2d7989fa-b282-44c4-ab5d-00f8bde4347e`, status completed, 190958 ms, loop 48.6922448979592–140.157458333333 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Base song: take 2 of 2 (raw 2.mp3), the two takes measured alike; take 2 has more mid-range (38% against 28% at 60-250 Hz) under the same sub share. Loop: raw 3.mp3, body 91.5 s (raw 4.mp3: 91.5 s).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -2.51 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 92.457 s, 1110308 bytes, peak -3.88 dBFS, RMS -17.63 dBFS, -16.44 LUFS, true peak -3.86 dBTP, loop 0.5–91.957 s, seam correlation 0.9904, jump 0.65× a typical step; sha256 `d4c9b7597ebc97aaa63d269f343ceb49573ba1b9de19097beb7ccbfcf5960501`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/music.keplers-ledger.calm.png` (seam: `audio/review/music.keplers-ledger.calm.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
