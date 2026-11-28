# music.cinderlight.tension

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.cinderlight.tension/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.cinderlight.tension` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/music.cinderlight.tension/3.mp3`; every request, including refused or silent attempts, has its sidecar `<n>.json`; takes no cleaned file comes from (1.mp3, 2.mp3, 4.mp3) are kept unmodified outside git to keep the repository small (their sidecars say where, and each stays in the PixelLab library under its id)
- Chosen: `audio/pixellab/raw/music.cinderlight.tension/3.mp3`
- Cleaned: `audio/pixellab/clean/music.cinderlight.tension.mp3` → served as `public/assets/audio/music.cinderlight.tension.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `986c5c2b-4191-4b02-9f88-e6308ef48293`; 2026-11-28T16:41:27.525143+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null). Note: Cinderlight tension, restyle of calm take 1 (raw music.cinderlight.calm/1.mp3)
  - `style`: "The same melody, simmering danger: the clicking alien percussion tightens into rapid counting patterns, a growling low synth drone pulses, the kalimba melody is played on a tense detuned metallic pluck, hissing steam textures in the background. Wary and hot, steady tempo, keeps flowing with no ending."
  - `instrumental`: true
  - `bpm`: 96
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Cinderlight (tension)"
  - `restyle_song_id`: "151b4f5f-c1ec-4142-b7ce-1372cbb8491a"
  - result 1: id `d9f0002b-a12f-4cdf-9e31-d499f7308c20`, status completed, 99480 ms
  - result 2: id `ede916b8-0753-4355-86f7-ac144688c12e`, status completed, 100000 ms
- /v2/music/d9f0002b-a12f-4cdf-9e31-d499f7308c20/loop → 3.mp3, 4.mp3; background job `4ad05a16-8657-4489-b341-7793598c2eb2`; 2026-11-28T16:45:44.931136+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null). Note: loop of Cinderlight tension take 1 (raw 1.mp3)
  - loop of song `d9f0002b-a12f-4cdf-9e31-d499f7308c20`
  - result 3: id `6518bbc9-fb5e-483d-8aa4-574f17359d14`, status completed, 180753 ms, loop 44.4662131519274–125.725895833333 s
  - result 4: id `c5eb3537-cbe5-4165-8b3a-c56a57e38a9b`, status completed, 195754 ms, loop 45.0931519274376–141.354270833333 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Restyle of the calm base take 1: take 1 of 2 (raw 1.mp3), lower true peak with the same loudness and low-end share. Loop: raw 3.mp3, body 81.3 s (raw 4.mp3: 96.3 s).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -1.42 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 82.261 s, 988055 bytes, peak -3.52 dBFS, RMS -17.44 dBFS, -16.45 LUFS, true peak -3.41 dBTP, loop 0.5–81.7597 s, seam correlation 0.9981, jump 0.37× a typical step; sha256 `28418fdc39c6f485ac4f23a4d9a6c9a18cc5479e464ad1876a1c070dbe9c53cd`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/music.cinderlight.tension.png` (seam: `audio/review/music.cinderlight.tension.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
