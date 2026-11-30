# music.anchor-of-home.gritfolk.combat

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.anchor-of-home.gritfolk.combat/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.anchor-of-home.gritfolk.combat` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-02 redo (ticket M5-AUDIO-02 part 2, M6-MUSIC-01), the grit-folk take after the owner found the cyber-folk pilot "a little too whimsical still"; manifest `audio/pixellab/manifest-m5-audio-02.json`, section `redo` (written and committed before the first redo call; owner added 60 generations, 86 available, hard cap)
- Raw results (unmodified): `audio/pixellab/raw/music.anchor-of-home.gritfolk.combat/8.mp3` is in the repository; every request has its sidecar `<n>.json`; the takes no cleaned file comes from (5.mp3, 6.mp3, 7.mp3) are kept unmodified outside git under `artifacts/pixellab-audio-raw-unpicked/music.anchor-of-home.gritfolk.combat/` in the batch worktree to keep the repository small (each sidecar has the song id and its `audio_url`, and each stays in the PixelLab library); sidecars with no audio (1.json, 2.json, 3.json, 4.json) record refused or failed takes
- Chosen: `audio/pixellab/raw/music.anchor-of-home.gritfolk.combat/8.mp3`
- Cleaned: `audio/pixellab/clean/music.anchor-of-home.gritfolk.combat.mp3` → served as `public/assets/audio/music.anchor-of-home.gritfolk.combat.mp3` by `npm run art:compile` (generated output, not committed)
- Replaces in the game: `music.anchor-of-home.cyberfolk.combat` (the cyber-folk pilot take), which stays in the repository unchanged for comparison and rollback, as does the orchestral M5-AUDIO-01 take before it; see their provenance records
- Recorded by: M5-AUDIO-02 redo session, 2026-11-30

## Requests (from the sidecars)

- /v2/music → raw 1, 2; background job `99a1768c-2cdf-4509-bfc3-294b5742c547`; 2026-11-30T05:46:18.470369+00:00; charged 0.0 generations (quoted 10.0; `usage` in the response: null); balance 6267.7 → 6267.7 around the call. Note: M5-AUDIO-02 redo sub-batch B: Anchor grit-folk combat, restyle of calm take 2 (song a4bcbc21)
  - `style`: "The same melody as driven, gritty frontier folk-rock in D dorian at the same tempo: a hard-strummed acoustic guitar and a snarling overdriven resonator slide guitar carry the tune, a low fiddle saws a driving rhythm, upright bass and a growling analogue synth bass push steady eighth notes, heavy stomps, a frame drum and a dry tom groove drive it on, with a gritty filtered synth arpeggio and bit-crushed tape saturation underneath. Tense and determined, driven but not frantic; steady tempo, keeps driving with no ending."
  - `instrumental`: true
  - `bpm`: 92
  - `exclude`: "vocals, singing, humming, choir, spoken word, orchestra, orchestral strings, string section, symphonic, cinematic trailer, timpani, brass, horns, trumpet, toy piano, glockenspiel, music box, kazoo, ukulele, whistling, chiptune lead, bright synth lead, cheerful, happy, upbeat pop, bouncy, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.7
  - `name`: "BELTBORN Anchor of Home grit-folk (combat)"
  - `restyle_song_id`: "a4bcbc21-880b-4a6b-8f2d-c8806e5a88d2"
  - result 1: id `fa25fe7f-bbfa-45a2-bd81-1541c779bf5b`, status failed, None ms, error: "422: The length of music negativeTags cannot exceed 200 characters"
  - result 2: id `98ac5571-7b11-42dc-9e92-ff1fca1a5a34`, status failed, None ms, error: "422: The length of music negativeTags cannot exceed 200 characters"
- /v2/music → raw 3, 4; background job `56dcb437-f0cb-4175-bbfe-54d029e99c87`; 2026-11-30T05:47:16.296651+00:00; charged 0.0 generations (quoted 10.0; `usage` in the response: null); balance 6267.7 → 6267.7 around the call. Note: M5-AUDIO-02 redo sub-batch B: Anchor grit-folk combat, restyle of calm take 2 (song a4bcbc21), resent with the 200-character exclude
  - `style`: "The same melody as driven, gritty frontier folk-rock in D dorian at the same tempo: a hard-strummed acoustic guitar and a snarling overdriven resonator slide guitar carry the tune, a low fiddle saws a driving rhythm, upright bass and a growling analogue synth bass push steady eighth notes, heavy stomps, a frame drum and a dry tom groove drive it on, with a gritty filtered synth arpeggio and bit-crushed tape saturation underneath. Tense and determined, driven but not frantic; steady tempo, keeps driving with no ending."
  - `instrumental`: true
  - `bpm`: 92
  - `exclude`: "vocals, choir, orchestra, string section, symphonic, timpani, brass, toy piano, glockenspiel, chiptune lead, whistling, ukulele, cheerful, happy, upbeat pop, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.7
  - `name`: "BELTBORN Anchor of Home grit-folk (combat)"
  - `restyle_song_id`: "a4bcbc21-880b-4a6b-8f2d-c8806e5a88d2"
  - result 3: id `513fde3a-4db3-4650-9558-3f81b3fd130d`, status failed, None ms, error: "422: The length of music negativeTags cannot exceed 200 characters"
  - result 4: id `3de42124-a758-4575-ab98-71669f15e9ef`, status failed, None ms, error: "422: The length of music negativeTags cannot exceed 200 characters"
- /v2/music → raw 5, 6; background job `b4b7e62f-9cf0-403d-b2a4-872d180186a5`; 2026-11-30T05:50:06.669326+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6257.7 → 6247.7 around the call. Note: M5-AUDIO-02 redo sub-batch B: Anchor grit-folk combat, restyle of calm take 2 (song a4bcbc21), with the 200-character exclude
  - `style`: "The same melody as driven, gritty frontier folk-rock in D dorian at the same tempo: a hard-strummed acoustic guitar and a snarling overdriven resonator slide guitar carry the tune, a low fiddle saws a driving rhythm, upright bass and a growling analogue synth bass push steady eighth notes, heavy stomps, a frame drum and a dry tom groove drive it on, with a gritty filtered synth arpeggio and bit-crushed tape saturation underneath. Tense and determined, driven but not frantic; steady tempo, keeps driving with no ending."
  - `instrumental`: true
  - `bpm`: 92
  - `exclude`: "vocals, singing, choir, orchestra, string section, timpani, brass, toy piano, glockenspiel, chiptune lead, whistling, ukulele, cheerful, happy, upbeat pop, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.7
  - `name`: "BELTBORN Anchor of Home grit-folk (combat)"
  - `restyle_song_id`: "a4bcbc21-880b-4a6b-8f2d-c8806e5a88d2"
  - result 5: id `b6370fc7-a821-4ec8-8535-85b93f11cf7f`, status completed, 104520 ms
  - result 6: id `d95d1b93-de51-4174-a024-2cac95ca9bdb`, status completed, 104360 ms
- /v2/music/d95d1b93-de51-4174-a024-2cac95ca9bdb/loop → raw 7, 8; background job `3911e25a-4651-4e9c-96cb-ebafe1a5ffa8`; 2026-11-30T05:55:03.223622+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6243.7 → 6239.7 around the call. Note: M5-AUDIO-02 redo sub-batch B: loop of Anchor grit-folk combat take 2 (raw 6.mp3)
  - loop of song `d95d1b93-de51-4174-a024-2cac95ca9bdb` (raw 6.mp3)
  - result 7: id `4691a525-61b3-4a38-8160-54a6c4bc0b39`, status completed, 184414 ms, loop 50.7356009070295–130.76025 s (body 80.02 s)
  - result 8: id `1d7a174b-0e9b-4ccd-bfde-c10dc729edea`, status completed, 184414 ms, loop 50.7356009070295–130.760229166667 s (body 80.02 s)

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; refused and failed calls were not charged).

## Selection

Restyle of the calm base take 2 (song a4bcbc21). The first two calls failed with a 422 on the exclude list length (raw 1–4, no audio, nothing charged). Take 2 (raw 6.mp3, song d95d1b93) was picked: brighter (centroid 475 Hz against 391 Hz), steadier (LRA 2.7 against 3.0), less sub (28.0% against 28.8%) and closer to the calm tune by the chroma proxy (frame-by-frame 0.911 against 0.895). Onset tempo ~91 BPM, the same as the calm: it is driven by its arrangement, not a faster tempo. Loop: raw 8.mp3, body 80.02 s (raw seams r 0.9998 / 0.9996), over raw 7.mp3 (80.02 s, r 0.9994 / 0.9992) for the better seam. After cleaning: seam r 0.9601, jump 2.45× (inside the r > 0.8, jump < 8× rule; the weakest of the four new seams).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -2.68 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz (`node tools/audio/clean.ts music.anchor-of-home.gritfolk.combat`).
- Measured (clean index): 81.025 s, 973009 bytes, peak -4.07 dBFS, RMS -18.06 dBFS, -16.41 LUFS, true peak -4.1 dBTP, loop 0.5–80.5246 s, seam correlation 0.9601, jump 2.45× a typical step; sha256 `55e62d86a8efc12c388c2afecacf56fdf083e9790e21b1252b49011d1fb78205`.
- In the game: theme `music.anchor-of-home` (region `system.anchor`), take `combat`, sample gain 1.127 in the music group, so the predicted in-mix RMS (file RMS + gain + music group 0.3 + 3.4 dB limiter makeup) is -24.08 dBFS, where every other recorded take sits.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, a chroma "same melody" proxy, a crude key proxy, seam checks and the spectrogram `audio/review/music.anchor-of-home.gritfolk.combat.png` (seam: `audio/review/music.anchor-of-home.gritfolk.combat.seam.png`); side by side with the pilot take it replaces in `docs/testing/evidence/m5-audio-03/listening.md`. **Nobody has listened to it.** The measurements show levels, seams and darkness, not taste, not whether it sounds gritty or folk, and not whether it resembles an existing song.
- No vocals or speech requested (`instrumental: true` plus an exclude list that also keeps out choir, orchestra, string sections, timpani, brass, toy-like and cheerful sounds). No artist names, real-person names or named songs in any prompt.
- Refused takes in this asset's calls: none (the failed calls of this asset were 422s on the exclude length, not refusals).
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (read 2026-11-30) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
