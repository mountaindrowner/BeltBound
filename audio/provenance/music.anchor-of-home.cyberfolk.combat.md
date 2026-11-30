# music.anchor-of-home.cyberfolk.combat

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.anchor-of-home.cyberfolk.combat/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.anchor-of-home.cyberfolk.combat` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-02 (ticket M6-MUSIC-01), the neon cyber-folk music pilot; manifest `audio/pixellab/manifest-m5-audio-02.json` (written and committed before the first call; owner approval 2026-11-30, batch cap 100 subscription generations)
- Raw results (unmodified): `audio/pixellab/raw/music.anchor-of-home.cyberfolk.combat/4.mp3` is in the repository; every request has its sidecar `<n>.json`; the takes no cleaned file comes from (1.mp3, 2.mp3, 3.mp3) are kept unmodified outside git under `artifacts/pixellab-audio-raw-unpicked/music.anchor-of-home.cyberfolk.combat/` in the batch worktree to keep the repository small (each sidecar has the song id and its `audio_url`, and each stays in the PixelLab library)
- Chosen: `audio/pixellab/raw/music.anchor-of-home.cyberfolk.combat/4.mp3`
- Cleaned: `audio/pixellab/clean/music.anchor-of-home.cyberfolk.combat.mp3` → served as `public/assets/audio/music.anchor-of-home.cyberfolk.combat.mp3` by `npm run art:compile` (generated output, not committed)
- Replaces in the game: `music.anchor-of-home.combat` (the orchestral M5-AUDIO-01 take), which stays in the repository unchanged for comparison and rollback; see its provenance record
- Recorded by: M5-AUDIO-02 music pilot session, 2026-11-30

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `ec2c2a82-c78d-4f2c-936d-d4e1b91bb8a0`; 2026-11-30T02:26:55.457174+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6335.7 → 6325.7 around the call. Note: M5-AUDIO-02 sub-batch B: Anchor cyber-folk combat, restyle of calm take 1 (song 4f1d9880)
  - `style`: "The same melody as driving neon folk-punk: a stomping drum machine with a punchy kick, gated snare and handclaps, a fast fiddle carries the melody, a hard-strummed banjo and acoustic guitar chug, a bright sawtooth arpeggiator races underneath, a buzzy square-wave chiptune lead answers the fiddle, and a pumping mid-register synth bass drives it on. Urgent, scrappy and fun, steady tempo, keeps driving with no ending."
  - `instrumental`: true
  - `bpm`: 84
  - `exclude`: "vocals, singing, choir, spoken word, orchestra, orchestral strings, string section, symphonic, cinematic trailer, timpani, brass section, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.65
  - `name`: "BELTBORN Anchor of Home cyber-folk (combat)"
  - `restyle_song_id`: "4f1d9880-bb9a-4e51-9bcc-7d3b8875cb7d"
  - result 1.mp3: id `5fcfef43-f9bf-46eb-a67e-a1e0fc64d68a`, status completed, 98760 ms
  - result 2.mp3: id `83314333-9bd7-4aac-a8ff-6d1acc731963`, status completed, 98880 ms
- /v2/music/5fcfef43-f9bf-46eb-a67e-a1e0fc64d68a/loop → 3.mp3, 4.mp3; background job `de2dc955-a003-442f-b82d-c160bb1891e6`; 2026-11-30T02:32:41.307840+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6321.7 → 6317.7 around the call. Note: M5-AUDIO-02 sub-batch B: loop of Anchor cyber-folk combat take 1 (raw 1.mp3)
  - loop of song `5fcfef43-f9bf-46eb-a67e-a1e0fc64d68a` (raw 1.mp3)
  - result 3.mp3: id `b6189da0-6b31-4ffa-8dfa-7050dd195779`, status completed, 213726 ms, loop 51.7340589569161–166.6870625 s
  - result 4.mp3: id `19a92073-def9-4b87-a517-7502924ba656`, status completed, 195845 ms, loop 51.7340589569161–148.805625 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Restyle of the chosen calm take (song 4f1d9880). Take 1 (raw 1.mp3, song 5fcfef43) was picked: the closer to the calm melody by the chroma proxy (frame-by-frame 0.897 against 0.871), so a mood crossfade stays on the same tune; take 2 is brighter (centroid 740 against 631 Hz) with less sub (8.0% against 10.2%) and is a fair alternative for the owner's ear. Loop: raw 4.mp3, body 97.07 s (raw seam r 0.9994), over raw 3.mp3 (114.95 s, r 0.9970) for the better seam and the smaller file. After cleaning: seam r 0.9372, jump 0.55× (the old orchestral combat take measured 0.896).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -2.66 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz (`node tools/audio/clean.ts music.anchor-of-home.cyberfolk.combat`).
- Measured (clean index): 98.072 s, 1177704 bytes, peak -4.11 dBFS, RMS -18.75 dBFS, -16.4 LUFS, true peak -4.1 dBTP, loop 0.5–97.5716 s, seam correlation 0.9372, jump 0.55× a typical step; sha256 `338181ac7d0c9f948edc2aab705d2cfabce9d5e45dbfd0a4b224a4c39ec4bbfc`.
- In the game: theme `music.anchor-of-home` (region `system.anchor`), take `combat`, sample gain 1.22 in the music group, so the predicted in-mix RMS (file RMS + gain + music group 0.3 + 3.4 dB limiter makeup) is -24.08 dBFS, where every other recorded take sits.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, a chroma "same melody" proxy, seam checks and the spectrogram `audio/review/music.anchor-of-home.cyberfolk.combat.png` (seam: `audio/review/music.anchor-of-home.cyberfolk.combat.seam.png`); side by side with the take it replaces in `docs/testing/evidence/m5-audio-02/listening.md`. **Nobody has listened to it.** The measurements show levels and seams, not taste or whether it sounds like neon cyber-folk.
- No vocals or speech requested (`instrumental: true` plus an exclude list that also keeps out orchestra, string sections, choir, timpani and brass). No artist names, real-person names or named songs in any prompt. No take was refused by the music service in this asset's calls.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-30 by this session; its `info` has a title, a description and version "dev" only, no `termsOfService` or `license`) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.

## Previous take (M5-AUDIO-02 redo, 2026-11-30)

- Not active in the game since the M5-AUDIO-02 redo: the owner found the pilot "a little too whimsical still" and asked for "a little more gritty and folk … probably mid-speed … not so happy". Theme `music.anchor-of-home` now plays `music.anchor-of-home.gritfolk.combat` as its `combat` take (record `audio/provenance/music.anchor-of-home.gritfolk.combat.md`).
- Kept unchanged for comparison and rollback: the raw take, the recipe in `audio/pixellab/clean-recipes.json`, the cleaned file `audio/pixellab/clean/music.anchor-of-home.cyberfolk.combat.mp3` and its clean index entry (sha256 `338181ac7d0c9f948edc2aab705d2cfabce9d5e45dbfd0a4b224a4c39ec4bbfc`). It is no longer shipped by `npm run art:compile`, which copies only the files content names.
- To roll back to this take: set `music.anchor-of-home` → `samples.combat` in `content/audio.json` to `{ "file": "music.anchor-of-home.cyberfolk.combat.mp3", "gain": 1.22, "loopStart": 0.5, "loopEnd": 97.5716 }` (the values it had).
- Side by side with its replacement: `docs/testing/evidence/m5-audio-03/listening.md`.
