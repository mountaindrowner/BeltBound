# music.cinderlight.calm

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.cinderlight.calm/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.cinderlight.calm` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/music.cinderlight.calm/3.mp3`; every request, including refused or silent attempts, has its sidecar `<n>.json`; takes no cleaned file comes from (1.mp3, 2.mp3, 4.mp3) are kept unmodified outside git to keep the repository small (their sidecars say where, and each stays in the PixelLab library under its id)
- Chosen: `audio/pixellab/raw/music.cinderlight.calm/3.mp3`
- Cleaned: `audio/pixellab/clean/music.cinderlight.calm.mp3` → served as `public/assets/audio/music.cinderlight.calm.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `b76a3084-a0ff-4f74-9597-ab90a22afd42`; 2026-11-28T16:39:19.083668+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null). Note: Cinderlight calm base song
  - `style`: "Smouldering foundry-world exploration theme in A phrygian, red heat and furnace glow. An invented insect-like alien percussion ensemble of dry wooden clicks and clacking shakers plays steady counting rhythms, a plucked metallic kalimba carries the melody, a low bowed drone synth hums like a furnace, and a warm hazy tape-saturated pad shimmers like heat haze. Curious, hot and steady; keeps flowing with no big ending."
  - `instrumental`: true
  - `bpm`: 96
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Cinderlight (calm)"
  - `length_s`: 100
  - result 1: id `151b4f5f-c1ec-4142-b7ce-1372cbb8491a`, status completed, 99600 ms
  - result 2: id `a475d7ce-1c3c-46b7-b1cc-981b25bafd83`, status completed, 99560 ms
- /v2/music/151b4f5f-c1ec-4142-b7ce-1372cbb8491a/loop → 3.mp3, 4.mp3; background job `1b0ad3d0-9b54-4430-992d-c341cd485588`; 2026-11-28T16:41:27.558305+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null). Note: loop of Cinderlight calm take 1 (raw 1.mp3)
  - loop of song `151b4f5f-c1ec-4142-b7ce-1372cbb8491a`
  - result 3: id `a2d89063-def4-4235-9e3e-859f9af8b38c`, status completed, 184649 ms, loop 46.9971882086168–132.033375 s
  - result 4: id `8298927d-d4f6-4351-9650-857fab96f29d`, status completed, 186209 ms, loop 47.624126984127–134.2203125 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Base song: take 1 of 2 (raw 1.mp3), less sub-60 Hz energy (28.8% against 35.9%) so it clashes less with low effects. Loop: raw 3.mp3, body 85.0 s (raw 4.mp3: 86.6 s).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -1.56 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 86.036 s, 1033195 bytes, peak -2.41 dBFS, RMS -17.59 dBFS, -16.44 LUFS, true peak -2.4 dBTP, loop 0.5–85.5362 s, seam correlation 0.9981, jump 2.47× a typical step; sha256 `159ff5378a6f4ac464ee143d5233cd3aa536218295144e2ef66fc0da1309c41f`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/music.cinderlight.calm.png` (seam: `audio/review/music.cinderlight.calm.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
