# music.anchor-of-home.cyberfolk.tension

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.anchor-of-home.cyberfolk.tension/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.anchor-of-home.cyberfolk.tension` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-02 (ticket M6-MUSIC-01), the neon cyber-folk music pilot; manifest `audio/pixellab/manifest-m5-audio-02.json` (written and committed before the first call; owner approval 2026-11-30, batch cap 100 subscription generations)
- Raw results (unmodified): `audio/pixellab/raw/music.anchor-of-home.cyberfolk.tension/4.mp3` is in the repository; every request has its sidecar `<n>.json`; the takes no cleaned file comes from (1.mp3, 2.mp3, 3.mp3) are kept unmodified outside git under `artifacts/pixellab-audio-raw-unpicked/music.anchor-of-home.cyberfolk.tension/` in the batch worktree to keep the repository small (each sidecar has the song id and its `audio_url`, and each stays in the PixelLab library)
- Chosen: `audio/pixellab/raw/music.anchor-of-home.cyberfolk.tension/4.mp3`
- Cleaned: `audio/pixellab/clean/music.anchor-of-home.cyberfolk.tension.mp3` → served as `public/assets/audio/music.anchor-of-home.cyberfolk.tension.mp3` by `npm run art:compile` (generated output, not committed)
- Replaces in the game: `music.anchor-of-home.tension` (the orchestral M5-AUDIO-01 take), which stays in the repository unchanged for comparison and rollback; see its provenance record
- Recorded by: M5-AUDIO-02 music pilot session, 2026-11-30

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `cac25556-4dd2-4cad-a356-c34bd0f5f34e`; 2026-11-30T02:26:00.499902+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6345.7 → 6335.7 around the call. Note: M5-AUDIO-02 sub-batch B: Anchor cyber-folk tension, restyle of calm take 1 (song 4f1d9880)
  - `style`: "The same melody as uneasy cyber-folk: a muted palm-picked banjo ostinato carries the melody, a low pulsing analogue synth throbs in the mid register, a ticking drum machine with a dry gated snare and a soft cajon keeps a taut pulse, a detuned accordion drone wavers, and a thin bitcrushed chiptune echo of the whistle line glitches in the distance under tape wobble. Wary and restrained, steady tempo, no big drum fills, keeps flowing with no ending."
  - `instrumental`: true
  - `bpm`: 84
  - `exclude`: "vocals, singing, choir, spoken word, orchestra, orchestral strings, string section, symphonic, cinematic trailer, timpani, brass section, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.65
  - `name`: "BELTBORN Anchor of Home cyber-folk (tension)"
  - `restyle_song_id`: "4f1d9880-bb9a-4e51-9bcc-7d3b8875cb7d"
  - result 1.mp3: id `69d624cf-eee7-42c3-8129-9b1549283fe6`, status completed, 99200 ms
  - result 2.mp3: id `20a70b22-393c-462d-be90-9a26b88f1fec`, status completed, 99920 ms
- /v2/music/20a70b22-393c-462d-be90-9a26b88f1fec/loop → 3.mp3, 4.mp3; background job `ca49074b-0263-446a-9aed-76158b649a58`; 2026-11-30T02:30:21.650110+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6325.7 → 6321.7 around the call. Note: M5-AUDIO-02 sub-batch B: loop of Anchor cyber-folk tension take 2 (raw 2.mp3)
  - loop of song `20a70b22-393c-462d-be90-9a26b88f1fec` (raw 2.mp3)
  - result 3.mp3: id `a6e8050e-f105-42cf-afe7-5d2c7bfe674f`, status completed, 169080 ms, loop 56.3548299319728–125.486166666667 s
  - result 4.mp3: id `c2500b35-a71a-4b27-9161-671b37691613`, status completed, 180599 ms, loop 56.3548299319728–137.004729166667 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Restyle of the chosen calm take (song 4f1d9880). Take 2 (raw 2.mp3, song 20a70b22) was picked: the closer to the calm melody by a chroma proxy (frame-by-frame 0.931 against 0.919; profile 0.999 both), the steadier level (LRA 4.3 against 5.7 LU) and no dropout, where take 1's spectrogram has two quiet gaps. Loop: raw 4.mp3, body 80.65 s (raw seam r 0.9995), over raw 3.mp3 (69.13 s, r 0.9983) for the longer body and the better seam. After cleaning: seam r 0.9954, jump 0.79×.

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -2.54 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz (`node tools/audio/clean.ts music.anchor-of-home.cyberfolk.tension`).
- Measured (clean index): 81.65 s, 980532 bytes, peak -4.08 dBFS, RMS -18.12 dBFS, -16.44 LUFS, true peak -4.08 dBTP, loop 0.5–81.1499 s, seam correlation 0.9954, jump 0.79× a typical step; sha256 `ca0ec0e83883e0bcb1557384380fe83d12d81fbaf7e815902a215c78dcaef8e1`.
- In the game: theme `music.anchor-of-home` (region `system.anchor`), take `tension`, sample gain 1.135 in the music group, so the predicted in-mix RMS (file RMS + gain + music group 0.3 + 3.4 dB limiter makeup) is -24.08 dBFS, where every other recorded take sits.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, a chroma "same melody" proxy, seam checks and the spectrogram `audio/review/music.anchor-of-home.cyberfolk.tension.png` (seam: `audio/review/music.anchor-of-home.cyberfolk.tension.seam.png`); side by side with the take it replaces in `docs/testing/evidence/m5-audio-02/listening.md`. **Nobody has listened to it.** The measurements show levels and seams, not taste or whether it sounds like neon cyber-folk.
- No vocals or speech requested (`instrumental: true` plus an exclude list that also keeps out orchestra, string sections, choir, timpani and brass). No artist names, real-person names or named songs in any prompt. No take was refused by the music service in this asset's calls.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-30 by this session; its `info` has a title, a description and version "dev" only, no `termsOfService` or `license`) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.

## Previous take (M5-AUDIO-02 redo, 2026-11-30)

- Not active in the game since the M5-AUDIO-02 redo: the owner found the pilot "a little too whimsical still" and asked for "a little more gritty and folk … probably mid-speed … not so happy". Theme `music.anchor-of-home` now plays `music.anchor-of-home.gritfolk.tension` as its `tension` take (record `audio/provenance/music.anchor-of-home.gritfolk.tension.md`).
- Kept unchanged for comparison and rollback: the raw take, the recipe in `audio/pixellab/clean-recipes.json`, the cleaned file `audio/pixellab/clean/music.anchor-of-home.cyberfolk.tension.mp3` and its clean index entry (sha256 `ca0ec0e83883e0bcb1557384380fe83d12d81fbaf7e815902a215c78dcaef8e1`). It is no longer shipped by `npm run art:compile`, which copies only the files content names.
- To roll back to this take: set `music.anchor-of-home` → `samples.tension` in `content/audio.json` to `{ "file": "music.anchor-of-home.cyberfolk.tension.mp3", "gain": 1.135, "loopStart": 0.5, "loopEnd": 81.1499 }` (the values it had).
- Side by side with its replacement: `docs/testing/evidence/m5-audio-03/listening.md`.
