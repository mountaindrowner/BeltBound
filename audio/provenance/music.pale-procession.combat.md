# music.pale-procession.combat

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.pale-procession.combat/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.pale-procession.combat` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Raw results (unmodified): `audio/pixellab/raw/music.pale-procession.combat/4.mp3` is in the repository; every request has its sidecar `<n>.json`; the takes no cleaned file comes from (1.mp3, 2.mp3, 3.mp3) are kept unmodified outside git to keep the repository small (each sidecar has the song id and its `audio_url`, and each stays in the PixelLab library)
- Chosen: `audio/pixellab/raw/music.pale-procession.combat/4.mp3`
- Cleaned: `audio/pixellab/clean/music.pale-procession.combat.mp3` → served as `public/assets/audio/music.pale-procession.combat.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `eb79c7db-b487-4b53-a50e-0932bd471c87`; 2026-11-28T18:53:32.705210+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6909.7 → 6899.7 around the call. Note: M5-ART-03 sub-batch M1: Pale Procession combat, restyle of calm take 1 (song 3903956f)
  - `style`: "The same melody as a fight in the comet's tail: driving deep ensemble drums and tight electronic percussion in half time, a fast staccato string ostinato, a punchy mid-register synth bass, the melody on a bright cold lead synth with glassy stabs and crashing ice-like cymbals. Urgent and huge but clear, steady tempo, keeps driving with no ending."
  - `instrumental`: true
  - `bpm`: 72
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Pale Procession (combat)"
  - `restyle_song_id`: "3903956f-9bee-4df0-9032-0dc9498b8230"
  - result 1.mp3: id `cbf039ca-05bc-49ec-829b-5a312058eb26`, status completed, 99480 ms
  - result 2.mp3: id `64c0f9a6-433b-4841-b862-9509270c6893`, status completed, 98520 ms
- /v2/music/64c0f9a6-433b-4841-b862-9509270c6893/loop → 3.mp3, 4.mp3; background job `5a5f1baa-84cf-4bda-a37b-377cc3e61cc3`; 2026-11-28T18:58:32.230741+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6895.7 → 6891.7 around the call. Note: M5-ART-03 sub-batch M2: loop of Pale Procession combat take 2 (raw 2.mp3)
  - loop of song `64c0f9a6-433b-4841-b862-9509270c6893` (raw 2.mp3)
  - result 3.mp3: id `1e5b0e42-0c13-4460-ba72-eec53eb4bc66`, status completed, 201968 ms, loop 46.78820861678–150.222854166667 s
  - result 4.mp3: id `11e26457-2772-4657-8f7f-ee728df49ca6`, status completed, 195208 ms, loop 46.78820861678–143.462854166667 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Restyle of the chosen calm take (song 3903956f). Take 2 of 2 (raw 2.mp3): half the sub of take 1 (8.3% against 16.3%), a steadier level (LRA 3.5 against 5.5) and no dropouts (take 1 thins out around 40-50% in the spectrogram). Loop: raw 4.mp3, body 96.7 s (raw 3.mp3: 103.4 s, same seam quality in the raw, r 0.997 either way). After cleaning both measured alike at the 50 ms seam window (r 0.830 and 0.836, jump 3.7x), the drum-heavy take is the lowest seam correlation of the recorded music (the earlier batch measured 0.896-1.0); its seam spectrogram shows no broadband click. The shorter body was kept (1.15 MB).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -1.92 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 97.675 s, 1173002 bytes, peak -4.54 dBFS, RMS -19.32 dBFS, -16.39 LUFS, true peak -4.41 dBTP, loop 0.5–97.1746 s, seam correlation 0.8296, jump 3.69× a typical step; sha256 `8b66127f77d65c7acc72b6bc6aa9f9b7529adfc307610b9a9ea377ec34783cd4`.
- In the game: theme `music.pale-procession`, take `combat`, sample gain 1.303 in the music group, so the predicted in-mix RMS (file RMS + gain + music group 0.3 + 3.4 dB limiter makeup) is -24.08 dBFS, where every other recorded take sits (about -25 dBFS measured in the browser for those).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, seam checks and the spectrogram `audio/review/music.pale-procession.combat.png` (seam: `audio/review/music.pale-procession.combat.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
