# music.keplers-ledger.combat

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.keplers-ledger.combat/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.keplers-ledger.combat` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/music.keplers-ledger.combat/3.mp3`; every request, including refused or silent attempts, has its sidecar `<n>.json`; takes no cleaned file comes from (1.mp3, 2.mp3, 4.mp3) are kept unmodified outside git to keep the repository small (their sidecars say where, and each stays in the PixelLab library under its id)
- Chosen: `audio/pixellab/raw/music.keplers-ledger.combat/3.mp3`
- Cleaned: `audio/pixellab/clean/music.keplers-ledger.combat.mp3` → served as `public/assets/audio/music.keplers-ledger.combat.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `215aba37-8b96-4eaa-8368-3158ed836c85`; 2026-11-28T16:48:51.350364+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null). Note: Kepler's Ledger combat, restyle of calm take 2 (raw music.keplers-ledger.calm/2.mp3)
  - `style`: "The same melody as corporate security response: hard precise electronic drums, a fast gated synth arpeggio, a punchy mid-register synth bass ostinato, the melody on a sharp bright lead synth with stabbing orchestral hits. Cold, efficient and urgent, steady tempo, keeps driving with no ending."
  - `instrumental`: true
  - `bpm`: 104
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Kepler's Ledger (combat)"
  - `restyle_song_id`: "4ff7b7d9-a7b6-4c0b-81b2-10a73bfc39a7"
  - result 1: id `46bb0294-f54f-487e-98b6-0ab23c7ac891`, status completed, 99560 ms
  - result 2: id `100d2bbd-288d-4271-a436-c0f795bee4db`, status completed, 100000 ms
- /v2/music/46bb0294-f54f-487e-98b6-0ab23c7ac891/loop → 3.mp3, 4.mp3; background job `6c81c929-1c94-45b6-b66f-0aef0c107b5d`; 2026-11-28T16:52:39.808543+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null). Note: loop of Kepler's Ledger combat take 1 (raw 1.mp3)
  - loop of song `46bb0294-f54f-487e-98b6-0ab23c7ac891`
  - result 3: id `6686e381-accb-4168-b604-37c217c7161c`, status completed, 167256 ms, loop 53.9631746031746–121.629791666667 s
  - result 4: id `27f7113c-0701-4d6c-a7cd-e8e951866159`, status completed, 168376 ms, loop 53.9631746031746–122.749770833333 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Restyle of the calm base take 2: take 1 of 2 (raw 1.mp3), less sub-60 Hz energy and wider dynamics. Loop: raw 3.mp3, body 67.7 s (raw 4.mp3: 68.8 s).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -2.48 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 68.667 s, 824738 bytes, peak -4.37 dBFS, RMS -18.51 dBFS, -16.4 LUFS, true peak -4.34 dBTP, loop 0.5–68.1666 s, seam correlation 0.9871, jump 1.47× a typical step; sha256 `80ea03113c9c93e6708fac6fe414667df16ff2b95c0de509630ef95464bdc5a6`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/music.keplers-ledger.combat.png` (seam: `audio/review/music.keplers-ledger.combat.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
