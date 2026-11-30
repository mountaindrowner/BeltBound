# music.anchor-of-home.gritfolk.tension

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.anchor-of-home.gritfolk.tension/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.anchor-of-home.gritfolk.tension` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-02 redo (ticket M5-AUDIO-02 part 2, M6-MUSIC-01), the grit-folk take after the owner found the cyber-folk pilot "a little too whimsical still"; manifest `audio/pixellab/manifest-m5-audio-02.json`, section `redo` (written and committed before the first redo call; owner added 60 generations, 86 available, hard cap)
- Raw results (unmodified): `audio/pixellab/raw/music.anchor-of-home.gritfolk.tension/7.mp3` is in the repository; every request has its sidecar `<n>.json`; the takes no cleaned file comes from (5.mp3, 6.mp3, 8.mp3) are kept unmodified outside git under `artifacts/pixellab-audio-raw-unpicked/music.anchor-of-home.gritfolk.tension/` in the batch worktree to keep the repository small (each sidecar has the song id and its `audio_url`, and each stays in the PixelLab library); sidecars with no audio (1.json, 2.json, 3.json, 4.json) record refused or failed takes
- Chosen: `audio/pixellab/raw/music.anchor-of-home.gritfolk.tension/7.mp3`
- Cleaned: `audio/pixellab/clean/music.anchor-of-home.gritfolk.tension.mp3` → served as `public/assets/audio/music.anchor-of-home.gritfolk.tension.mp3` by `npm run art:compile` (generated output, not committed)
- Replaces in the game: `music.anchor-of-home.cyberfolk.tension` (the cyber-folk pilot take), which stays in the repository unchanged for comparison and rollback, as does the orchestral M5-AUDIO-01 take before it; see their provenance records
- Recorded by: M5-AUDIO-02 redo session, 2026-11-30

## Requests (from the sidecars)

- /v2/music → raw 1, 2; background job `d80dbbc6-1c9e-40ad-bd99-2c3531f147c4`; 2026-11-30T05:46:07.457624+00:00; charged 0.0 generations (quoted 10.0; `usage` in the response: null); balance 6267.7 → 6267.7 around the call. Note: M5-AUDIO-02 redo sub-batch B: Anchor grit-folk tension, restyle of calm take 2 (song a4bcbc21)
  - `style`: "The same melody, uneasy and sparse, in D dorian at the same tempo: a muted palm-picked acoustic guitar ostinato carries the tune, a resonator slide guitar moans low and far away, a low cello drone swells and wavers, a dry hand drum and a slow heavy stomp keep a taut pulse, a dark analogue synth bass throbs underneath with a filtered arpeggio ticking like a geiger counter, tape hiss, bit-crushed grit and crackling radio static. Wary, weathered and restrained; steady tempo, no big drum fills, keeps flowing with no ending."
  - `instrumental`: true
  - `bpm`: 92
  - `exclude`: "vocals, singing, humming, choir, spoken word, orchestra, orchestral strings, string section, symphonic, cinematic trailer, timpani, brass, horns, trumpet, toy piano, glockenspiel, music box, kazoo, ukulele, whistling, chiptune lead, bright synth lead, cheerful, happy, upbeat pop, bouncy, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.7
  - `name`: "BELTBORN Anchor of Home grit-folk (tension)"
  - `restyle_song_id`: "a4bcbc21-880b-4a6b-8f2d-c8806e5a88d2"
  - result 1: id `56362eb0-a82c-4700-9b3f-ee0f4ef40b0f`, status failed, None ms, error: "422: The length of music negativeTags cannot exceed 200 characters"
  - result 2: id `9fa1d286-7031-4560-a605-a9b2963d9ae9`, status failed, None ms, error: "422: The length of music negativeTags cannot exceed 200 characters"
- /v2/music → raw 3, 4; background job `b2ebf449-889e-4c2f-84ea-ae0fb1613202`; 2026-11-30T05:47:05.152744+00:00; charged 0.0 generations (quoted 10.0; `usage` in the response: null); balance 6267.7 → 6267.7 around the call. Note: M5-AUDIO-02 redo sub-batch B: Anchor grit-folk tension, restyle of calm take 2 (song a4bcbc21), resent with the 200-character exclude
  - `style`: "The same melody, uneasy and sparse, in D dorian at the same tempo: a muted palm-picked acoustic guitar ostinato carries the tune, a resonator slide guitar moans low and far away, a low cello drone swells and wavers, a dry hand drum and a slow heavy stomp keep a taut pulse, a dark analogue synth bass throbs underneath with a filtered arpeggio ticking like a geiger counter, tape hiss, bit-crushed grit and crackling radio static. Wary, weathered and restrained; steady tempo, no big drum fills, keeps flowing with no ending."
  - `instrumental`: true
  - `bpm`: 92
  - `exclude`: "vocals, choir, orchestra, string section, symphonic, timpani, brass, toy piano, glockenspiel, chiptune lead, whistling, ukulele, cheerful, happy, upbeat pop, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.7
  - `name`: "BELTBORN Anchor of Home grit-folk (tension)"
  - `restyle_song_id`: "a4bcbc21-880b-4a6b-8f2d-c8806e5a88d2"
  - result 3: id `31e8bd2d-a182-40f5-8c30-d1226942aabc`, status failed, None ms, error: "422: The length of music negativeTags cannot exceed 200 characters"
  - result 4: id `bb63db2f-286e-44ce-ab6a-d12d6e4ef8b5`, status failed, None ms, error: "422: The length of music negativeTags cannot exceed 200 characters"
- /v2/music → raw 5, 6; background job `033d259d-e1c3-40fa-b610-0fcad5d95b52`; 2026-11-30T05:48:45.061524+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6267.7 → 6257.7 around the call. Note: M5-AUDIO-02 redo sub-batch B: Anchor grit-folk tension, restyle of calm take 2 (song a4bcbc21), with the 200-character exclude
  - `style`: "The same melody, uneasy and sparse, in D dorian at the same tempo: a muted palm-picked acoustic guitar ostinato carries the tune, a resonator slide guitar moans low and far away, a low cello drone swells and wavers, a dry hand drum and a slow heavy stomp keep a taut pulse, a dark analogue synth bass throbs underneath with a filtered arpeggio ticking like a geiger counter, tape hiss, bit-crushed grit and crackling radio static. Wary, weathered and restrained; steady tempo, no big drum fills, keeps flowing with no ending."
  - `instrumental`: true
  - `bpm`: 92
  - `exclude`: "vocals, singing, choir, orchestra, string section, timpani, brass, toy piano, glockenspiel, chiptune lead, whistling, ukulele, cheerful, happy, upbeat pop, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.7
  - `name`: "BELTBORN Anchor of Home grit-folk (tension)"
  - `restyle_song_id`: "a4bcbc21-880b-4a6b-8f2d-c8806e5a88d2"
  - result 5: id `c17857c1-6320-416d-9804-7c4189027773`, status completed, 106000 ms
  - result 6: id `371541e0-6f69-4d7d-bc76-48ae300a703f`, status completed, 104840 ms
- /v2/music/371541e0-6f69-4d7d-bc76-48ae300a703f/loop → raw 7, 8; background job `20b53283-fdc9-463a-a6ce-45608da02329`; 2026-11-30T05:52:48.885407+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6247.7 → 6243.7 around the call. Note: M5-AUDIO-02 redo sub-batch B: loop of Anchor grit-folk tension take 2 (raw 6.mp3)
  - loop of song `371541e0-6f69-4d7d-bc76-48ae300a703f` (raw 6.mp3)
  - result 7: id `8de0a049-3e16-46e5-97b0-978dc7dd126d`, status completed, 186341 ms, loop 51.0606802721088–132.533104166667 s (body 81.47 s)
  - result 8: id `33e91839-efee-42e7-b347-0bafee1ae94e`, status completed, 186301 ms, loop 51.0606802721088–132.493104166667 s (body 81.43 s)

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; refused and failed calls were not charged).

## Selection

Restyle of the calm base take 2 (song a4bcbc21). The first two calls failed with a 422 on the exclude list length (raw 1–4, no audio, nothing charged; see the manifest's `redo.excludeLimit`); the third was made with the 200-character list. Take 2 (raw 6.mp3, song 371541e0) was picked: quieter and more dynamic (−15.05 LUFS, LRA 5.0, starting 2 dB lower) than take 1 (−14.23 LUFS, LRA 4.0), which fits 'wary and restrained', and less like the calm by the chroma proxy (frame-by-frame 0.958 against 0.968) while plainly on the same tune. Both tension takes measure close to the calm in spectrum (centroid 153–164 Hz against 159 Hz), so whether the tension sounds distinct from the calm needs the owner's ear. Loop: raw 7.mp3, body 81.47 s (raw seams r 0.9999 both), over raw 8.mp3 (81.43 s, same seam); the first was kept. After cleaning: seam r 0.9992, jump 0.31×.

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -1.12 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz (`node tools/audio/clean.ts music.anchor-of-home.gritfolk.tension`).
- Measured (clean index): 82.472 s, 990563 bytes, peak -3.23 dBFS, RMS -17.27 dBFS, -16.45 LUFS, true peak -3.23 dBTP, loop 0.5–81.9724 s, seam correlation 0.9992, jump 0.31× a typical step; sha256 `acabee91676a31c8542fb5fbc4d6d79d3a6c995a0a24f3f12597252d8afe1a76`.
- In the game: theme `music.anchor-of-home` (region `system.anchor`), take `tension`, sample gain 1.029 in the music group, so the predicted in-mix RMS (file RMS + gain + music group 0.3 + 3.4 dB limiter makeup) is -24.08 dBFS, where every other recorded take sits.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, a chroma "same melody" proxy, a crude key proxy, seam checks and the spectrogram `audio/review/music.anchor-of-home.gritfolk.tension.png` (seam: `audio/review/music.anchor-of-home.gritfolk.tension.seam.png`); side by side with the pilot take it replaces in `docs/testing/evidence/m5-audio-03/listening.md`. **Nobody has listened to it.** The measurements show levels, seams and darkness, not taste, not whether it sounds gritty or folk, and not whether it resembles an existing song.
- No vocals or speech requested (`instrumental: true` plus an exclude list that also keeps out choir, orchestra, string sections, timpani, brass, toy-like and cheerful sounds). No artist names, real-person names or named songs in any prompt.
- Refused takes in this asset's calls: none (the failed calls of this asset were 422s on the exclude length, not refusals).
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (read 2026-11-30) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
