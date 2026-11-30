# music.beltborn-title.cyberfolk.tension

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.beltborn-title.cyberfolk.tension/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.beltborn-title.cyberfolk.tension` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-02 (ticket M6-MUSIC-01), the neon cyber-folk music pilot; manifest `audio/pixellab/manifest-m5-audio-02.json` (written and committed before the first call; owner approval 2026-11-30, batch cap 100 subscription generations)
- Raw results (unmodified): `audio/pixellab/raw/music.beltborn-title.cyberfolk.tension/4.mp3` is in the repository; every request has its sidecar `<n>.json`; the takes no cleaned file comes from (1.mp3, 2.mp3, 3.mp3) are kept unmodified outside git under `artifacts/pixellab-audio-raw-unpicked/music.beltborn-title.cyberfolk.tension/` in the batch worktree to keep the repository small (each sidecar has the song id and its `audio_url`, and each stays in the PixelLab library)
- Chosen: `audio/pixellab/raw/music.beltborn-title.cyberfolk.tension/4.mp3`
- Cleaned: `audio/pixellab/clean/music.beltborn-title.cyberfolk.tension.mp3` → served as `public/assets/audio/music.beltborn-title.cyberfolk.tension.mp3` by `npm run art:compile` (generated output, not committed)
- Replaces in the game: `music.beltborn-title.tension` (the orchestral M5-AUDIO-01 take), which stays in the repository unchanged for comparison and rollback; see its provenance record
- Recorded by: M5-AUDIO-02 music pilot session, 2026-11-30

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `6fd0ad5f-e4bc-4943-9748-e144e1724211`; 2026-11-30T02:41:38.434267+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6299.7 → 6289.7 around the call. Note: M5-AUDIO-02 sub-batch D: title cyber-folk tension, restyle of calm take 2 (song c3d3837e)
  - `style`: "The same melody, hushed and expectant: a pulsing filtered analogue arpeggiator, a muted picked acoustic guitar, a soft heartbeat kick and ticking hi-hats, the hook played softly and far away on a tin whistle with tape echo, a warm detuned pad holding suspended chords, a glitchy chiptune shimmer in the background. Adventurous and expectant, steady tempo, no big drum fills, keeps flowing with no ending."
  - `instrumental`: true
  - `bpm`: 100
  - `exclude`: "vocals, singing, choir, spoken word, orchestra, orchestral strings, string section, symphonic, cinematic trailer, timpani, brass section, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.65
  - `name`: "BELTBORN Title cyber-folk (tension)"
  - `restyle_song_id`: "c3d3837e-1dcf-44dd-92c6-6e4ad768ad06"
  - result 1.mp3: id `2d76855f-a8c5-44a0-8ff2-6ab2066a7625`, status completed, 98800 ms
  - result 2.mp3: id `7447ad54-b721-47fd-a3a0-985fc7d802fc`, status completed, 98720 ms
- /v2/music/2d76855f-a8c5-44a0-8ff2-6ab2066a7625/loop → 3.mp3, 4.mp3; background job `b3f8be66-060a-4367-9398-68e2b43b55b5`; 2026-11-30T02:44:22.785413+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6289.7 → 6285.7 around the call. Note: M5-AUDIO-02 sub-batch D: loop of title cyber-folk tension take 1 (raw 1.mp3)
  - loop of song `2d76855f-a8c5-44a0-8ff2-6ab2066a7625` (raw 1.mp3)
  - result 3.mp3: id `68a09bd9-d80e-492f-ba3f-275445685b4b`, status completed, 163462 ms, loop 56.4709297052154–121.111479166667 s
  - result 4.mp3: id `82de2595-9a43-48d2-a75b-aa859bf8ba43`, status completed, 178702 ms, loop 56.4709297052154–136.351479166667 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Restyle of the chosen title calm take (song c3d3837e). Take 1 (raw 1.mp3, song 2d76855f) was picked: much less energy under 60 Hz (28.4% against 38.8%, which was near the 40% reroll line) and the steadier level (LRA 5.9 against 7.2 LU); take 2 is slightly closer to the calm melody by the chroma proxy (0.886 against 0.870). Loop: raw 4.mp3, body 79.88 s, over raw 3.mp3 (64.64 s); both raw seams r 0.9960, so the longer body was kept. After cleaning: seam r 0.9773, jump 1.37×. The take is louder through its middle than 'hushed' suggests (eighths up to −10.3 dB RMS against −14.4 at the start): a point for the owner's listening.

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -2.45 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz (`node tools/audio/clean.ts music.beltborn-title.cyberfolk.tension`).
- Measured (clean index): 80.881 s, 971441 bytes, peak -2.96 dBFS, RMS -17.85 dBFS, -16.44 LUFS, true peak -2.96 dBTP, loop 0.5–80.3805 s, seam correlation 0.9773, jump 1.37× a typical step; sha256 `38dc3cd028b9f7086520fef49743799831e5513c8e1313c37eccefee27666b0c`.
- In the game: theme `music.beltborn-title` (the title screen), take `tension`, sample gain 1.1 in the music group, so the predicted in-mix RMS (file RMS + gain + music group 0.3 + 3.4 dB limiter makeup) is -24.08 dBFS, where every other recorded take sits.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, a chroma "same melody" proxy, seam checks and the spectrogram `audio/review/music.beltborn-title.cyberfolk.tension.png` (seam: `audio/review/music.beltborn-title.cyberfolk.tension.seam.png`); side by side with the take it replaces in `docs/testing/evidence/m5-audio-02/listening.md`. **Nobody has listened to it.** The measurements show levels and seams, not taste or whether it sounds like neon cyber-folk.
- No vocals or speech requested (`instrumental: true` plus an exclude list that also keeps out orchestra, string sections, choir, timpani and brass). No artist names, real-person names or named songs in any prompt. No take was refused by the music service in this asset's calls.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-30 by this session; its `info` has a title, a description and version "dev" only, no `termsOfService` or `license`) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.

## Still active after the M5-AUDIO-02 redo (2026-11-30)

- The redo replaced the title calm with `music.beltborn-title.gritfolk.calm`, but no grit-folk title tension was made: the 86-generation redo cap ran out after the Anchor of Home calm needed four calls (a refused loop and two loops under the 60 s floor) and the title calm (see the manifest's `redo.rerolls` and `redo.spend`). This take stays the title's `tension` sample, so the title now moves from the grit-folk calm (E aeolian, 98 BPM) to this cyber-folk tension (a restyle of the pilot's A-major title calm, a different tune) when it changes mood.
- Side by side: `docs/testing/evidence/m5-audio-03/listening.md`.
