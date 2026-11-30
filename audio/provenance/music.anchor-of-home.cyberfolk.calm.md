# music.anchor-of-home.cyberfolk.calm

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.anchor-of-home.cyberfolk.calm/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.anchor-of-home.cyberfolk.calm` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-02 (ticket M6-MUSIC-01), the neon cyber-folk music pilot; manifest `audio/pixellab/manifest-m5-audio-02.json` (written and committed before the first call; owner approval 2026-11-30, batch cap 100 subscription generations)
- Raw results (unmodified): `audio/pixellab/raw/music.anchor-of-home.cyberfolk.calm/3.mp3` is in the repository; every request has its sidecar `<n>.json`; the takes no cleaned file comes from (1.mp3, 2.mp3, 4.mp3) are kept unmodified outside git under `artifacts/pixellab-audio-raw-unpicked/music.anchor-of-home.cyberfolk.calm/` in the batch worktree to keep the repository small (each sidecar has the song id and its `audio_url`, and each stays in the PixelLab library)
- Chosen: `audio/pixellab/raw/music.anchor-of-home.cyberfolk.calm/3.mp3`
- Cleaned: `audio/pixellab/clean/music.anchor-of-home.cyberfolk.calm.mp3` → served as `public/assets/audio/music.anchor-of-home.cyberfolk.calm.mp3` by `npm run art:compile` (generated output, not committed)
- Replaces in the game: `music.anchor-of-home.calm` (the orchestral M5-AUDIO-01 take), which stays in the repository unchanged for comparison and rollback; see its provenance record
- Recorded by: M5-AUDIO-02 music pilot session, 2026-11-30

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `95f98cb4-45b4-41d5-960a-eb6f18cc4ab2`; 2026-11-30T02:21:25.625663+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6359.7 → 6349.7 around the call. Note: M5-AUDIO-02 sub-batch A: Anchor of Home cyber-folk calm base song
  - `style`: "Cosy lo-fi cyber-folk theme for a worn little space dock that feels like home, in D major pentatonic. A warm fingerpicked acoustic guitar and a plucky banjo trade the main melody, a wheezy accordion holds soft chords, a tin whistle answers each phrase, a warm analogue synth pad and a slow bubbling arpeggiator glow underneath with gentle tape wobble, and hand percussion keeps an easy shuffle: cajon, shaker and a soft dusty drum machine. A quirky detuned toy-synth blip now and then, like a friendly ship's computer. Indie, playful and homely, unhurried; it keeps flowing with no big ending."
  - `instrumental`: true
  - `bpm`: 84
  - `exclude`: "vocals, singing, choir, spoken word, orchestra, orchestral strings, string section, symphonic, cinematic trailer, timpani, brass section, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.65
  - `name`: "BELTBORN Anchor of Home cyber-folk (calm)"
  - `length_s`: 100
  - result 1.mp3: id `4f1d9880-bb9a-4e51-9bcc-7d3b8875cb7d`, status completed, 99520 ms
  - result 2.mp3: id `7c5f914b-a94a-4d2d-9307-01686883d28a`, status completed, 101960 ms
- /v2/music/4f1d9880-bb9a-4e51-9bcc-7d3b8875cb7d/loop → 3.mp3, 4.mp3; background job `3840fc7e-35b1-4bc2-8be2-24f1db8956f4`; 2026-11-30T02:24:34.599627+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6349.7 → 6345.7 around the call. Note: M5-AUDIO-02 sub-batch A: loop of Anchor cyber-folk calm take 1 (raw 1.mp3)
  - loop of song `4f1d9880-bb9a-4e51-9bcc-7d3b8875cb7d` (raw 1.mp3)
  - result 3.mp3: id `b653c25c-488d-4da3-92b1-444794fa5046`, status completed, 163728 ms, loop 41.8191383219955–106.005666666667 s
  - result 4.mp3: id `02e2d37e-ceb6-475a-9de1-820b7a8dfe8e`, status completed, 163728 ms, loop 41.8191383219955–106.005666666667 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Base song of the new Anchor of Home (cosy lo-fi cyber-folk). Of the two takes, raw 1.mp3 (song 4f1d9880) was picked: less energy under 60 Hz (14.8% against 17.6%), the steadier level (LRA 4.1 against 4.9 LU) and a slightly brighter spectrum (centroid 401 Hz against 379 Hz); both spectrograms are continuous with similar breakdowns. Its loop call returned two takes with the same loop points (41.82–106.01 s, body 64.19 s) and near-identical audio (raw seams r 0.9992 both); raw 3.mp3 (the first) is the pick. After cleaning: seam r 0.9988, jump 1.04×. The body is the shortest of the recorded music (64 s against 86 s for the orchestral calm it replaces): a point for the owner's listening (a re-loop costs 4 generations).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -2.11 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz (`node tools/audio/clean.ts music.anchor-of-home.cyberfolk.calm`).
- Measured (clean index): 65.187 s, 783046 bytes, peak -2.09 dBFS, RMS -18.31 dBFS, -16.44 LUFS, true peak -2.08 dBTP, loop 0.5–64.6865 s, seam correlation 0.9988, jump 1.04× a typical step; sha256 `b2a0631e4a922440a1cca41f9f7e2d7bb59042d30719af131825a3c216c65693`.
- In the game: theme `music.anchor-of-home` (region `system.anchor`), take `calm`, sample gain 1.16 in the music group, so the predicted in-mix RMS (file RMS + gain + music group 0.3 + 3.4 dB limiter makeup) is -24.08 dBFS, where every other recorded take sits.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, a chroma "same melody" proxy, seam checks and the spectrogram `audio/review/music.anchor-of-home.cyberfolk.calm.png` (seam: `audio/review/music.anchor-of-home.cyberfolk.calm.seam.png`); side by side with the take it replaces in `docs/testing/evidence/m5-audio-02/listening.md`. **Nobody has listened to it.** The measurements show levels and seams, not taste or whether it sounds like neon cyber-folk.
- No vocals or speech requested (`instrumental: true` plus an exclude list that also keeps out orchestra, string sections, choir, timpani and brass). No artist names, real-person names or named songs in any prompt. No take was refused by the music service in this asset's calls.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-30 by this session; its `info` has a title, a description and version "dev" only, no `termsOfService` or `license`) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.

## Previous take (M5-AUDIO-02 redo, 2026-11-30)

- Not active in the game since the M5-AUDIO-02 redo: the owner found the pilot "a little too whimsical still" and asked for "a little more gritty and folk … probably mid-speed … not so happy". Theme `music.anchor-of-home` now plays `music.anchor-of-home.gritfolk.calm` as its `calm` take (record `audio/provenance/music.anchor-of-home.gritfolk.calm.md`).
- Kept unchanged for comparison and rollback: the raw take, the recipe in `audio/pixellab/clean-recipes.json`, the cleaned file `audio/pixellab/clean/music.anchor-of-home.cyberfolk.calm.mp3` and its clean index entry (sha256 `b2a0631e4a922440a1cca41f9f7e2d7bb59042d30719af131825a3c216c65693`). It is no longer shipped by `npm run art:compile`, which copies only the files content names.
- To roll back to this take: set `music.anchor-of-home` → `samples.calm` in `content/audio.json` to `{ "file": "music.anchor-of-home.cyberfolk.calm.mp3", "gain": 1.16, "loopStart": 0.5, "loopEnd": 64.6865 }` (the values it had).
- Side by side with its replacement: `docs/testing/evidence/m5-audio-03/listening.md`.
