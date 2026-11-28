# music.driftwood-stars.combat

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.driftwood-stars.combat/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.driftwood-stars.combat` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/music.driftwood-stars.combat/3.mp3`; every request, including refused or silent attempts, has its sidecar `<n>.json`; takes no cleaned file comes from (1.mp3, 2.mp3, 4.mp3) are kept unmodified outside git to keep the repository small (their sidecars say where, and each stays in the PixelLab library under its id)
- Chosen: `audio/pixellab/raw/music.driftwood-stars.combat/3.mp3`
- Cleaned: `audio/pixellab/clean/music.driftwood-stars.combat.mp3` → served as `public/assets/audio/music.driftwood-stars.combat.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `12ac7dd1-7908-466d-9f10-03dee4324aa5`; 2026-11-28T16:46:14.943075+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null). Note: Driftwood Stars combat, restyle of calm take 2 (raw music.driftwood-stars.calm/2.mp3)
  - `style`: "The same melody as a smugglers' chase: fast swinging jazz-funk drums, a driving walking bass in the mid register, stabbing electric piano chords, the melody on a bold saxophone-like synth lead and bright brass hits. Tense and daring, steady tempo, keeps driving with no ending."
  - `instrumental`: true
  - `bpm`: 76
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Driftwood Stars (combat)"
  - `restyle_song_id`: "f6f39f25-109c-416f-8122-b990bea3880f"
  - result 1: id `f8431403-c65c-41ae-9c35-9d7559c1b9c0`, status completed, 99920 ms
  - result 2: id `ca3fab40-f675-46ee-ae27-eba17ce58029`, status completed, 98760 ms
- /v2/music/ca3fab40-f675-46ee-ae27-eba17ce58029/loop → 3.mp3, 4.mp3; background job `7156f57e-171b-4ca0-8ac9-351172279876`; 2026-11-28T16:50:26.149763+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null). Note: loop of Driftwood Stars combat take 2 (raw 2.mp3)
  - loop of song `ca3fab40-f675-46ee-ae27-eba17ce58029`
  - result 3: id `db2d10f0-3daf-42f2-b12e-c76b53030c41`, status completed, 187596 ms, loop 50.8981405895692–139.721145833333 s
  - result 4: id `01008b1b-2323-4989-aba7-26fbe7b4f415`, status completed, 195836 ms, loop 50.8981405895692–147.961145833333 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Restyle of the calm base take 2: take 2 of 2 (raw 2.mp3), less sub-60 Hz energy (6.5% against 11.4%). Loop: raw 3.mp3, body 88.8 s (raw 4.mp3: 97.1 s).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -1.89 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 89.823 s, 1078648 bytes, peak -3.14 dBFS, RMS -19.22 dBFS, -16.41 LUFS, true peak -3.12 dBTP, loop 0.5–89.323 s, seam correlation 0.9827, jump 0.28× a typical step; sha256 `f11eac46e1ed5a24a9c218695d2640f44a52fc826d72cc94c91bc492d296e56e`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/music.driftwood-stars.combat.png` (seam: `audio/review/music.driftwood-stars.combat.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
