# music.beltborn-title.gritfolk.calm

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.beltborn-title.gritfolk.calm/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.beltborn-title.gritfolk.calm` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-02 redo (ticket M5-AUDIO-02 part 2, M6-MUSIC-01), the grit-folk take after the owner found the cyber-folk pilot "a little too whimsical still"; manifest `audio/pixellab/manifest-m5-audio-02.json`, section `redo` (written and committed before the first redo call; owner added 60 generations, 86 available, hard cap)
- Raw results (unmodified): `audio/pixellab/raw/music.beltborn-title.gritfolk.calm/4.mp3` is in the repository; every request has its sidecar `<n>.json`; the takes no cleaned file comes from (1.mp3, 2.mp3, 3.mp3) are kept unmodified outside git under `artifacts/pixellab-audio-raw-unpicked/music.beltborn-title.gritfolk.calm/` in the batch worktree to keep the repository small (each sidecar has the song id and its `audio_url`, and each stays in the PixelLab library)
- Chosen: `audio/pixellab/raw/music.beltborn-title.gritfolk.calm/4.mp3`
- Cleaned: `audio/pixellab/clean/music.beltborn-title.gritfolk.calm.mp3` → served as `public/assets/audio/music.beltborn-title.gritfolk.calm.mp3` by `npm run art:compile` (generated output, not committed)
- Replaces in the game: `music.beltborn-title.cyberfolk.calm` (the cyber-folk pilot take), which stays in the repository unchanged for comparison and rollback, as does the orchestral M5-AUDIO-01 take before it; see their provenance records
- Recorded by: M5-AUDIO-02 redo session, 2026-11-30

## Requests (from the sidecars)

- /v2/music → raw 1, 2; background job `ed01e83b-b36b-4e53-b41e-62d3c61adfad`; 2026-11-30T06:03:34.860338+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6221.7 → 6211.7 around the call. Note: M5-AUDIO-02 redo sub-batch C: title grit-folk calm base song
  - `style`: "A gritty frontier anthem for a space mining saga, in E aeolian minor, mid-tempo, sombre and resolute. A big strummed twelve-string acoustic guitar and a slow, stately resonator slide guitar melody carry the theme, a low fiddle doubles the hook an octave down, a reedy harmonica answers each phrase, and a harmonium holds wide drones. Upright bass and a deep analogue synth bass anchor it; a filtered analogue arpeggio glows under the folk with tape saturation, a little bit-crushed grit and distant radio static. Heavy stomps and a frame drum march at a steady stride. Weathered, proud and a little sad, like a mining crew heading out past the last beacon; it keeps flowing with no big ending."
  - `instrumental`: true
  - `bpm`: 98
  - `exclude`: "vocals, singing, choir, orchestra, string section, timpani, brass, toy piano, glockenspiel, chiptune lead, whistling, ukulele, cheerful, happy, upbeat pop, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.7
  - `name`: "BELTBORN Title grit-folk (calm)"
  - `length_s`: 105
  - result 1: id `1a7c50ac-66d2-4403-9b5e-2f9af962ce78`, status completed, 104800 ms
  - result 2: id `ded1299a-c531-4dbb-9d49-5dbb08ade013`, status completed, 104640 ms
- /v2/music/1a7c50ac-66d2-4403-9b5e-2f9af962ce78/loop → raw 3, 4; background job `e40c7879-ecba-4e91-82f0-4585e9261d9d`; 2026-11-30T06:06:14.003941+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6211.7 → 6207.7 around the call. Note: M5-AUDIO-02 redo sub-batch C: loop of title grit-folk calm take 1 (raw 1.mp3)
  - loop of song `1a7c50ac-66d2-4403-9b5e-2f9af962ce78` (raw 1.mp3)
  - result 3: id `ddaf8d76-dec5-497e-9680-ebc36f2f52cf`, status completed, 173386 ms, loop 49.1334240362812–117.698208333333 s (body 68.56 s)
  - result 4: id `c31ede5b-314a-480b-b0bd-528df58b81e8`, status completed, 173376 ms, loop 47.9027664399093–116.457875 s (body 68.56 s)

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; refused and failed calls were not charged).

## Selection

Base song of the new title theme (a gritty frontier anthem, sombre and resolute, E aeolian, 98 BPM). Of the two takes, raw 1.mp3 (song 1a7c50ac) was picked: take 2 puts 47.5% of its energy under 60 Hz, past the 40% reroll line, against 35.2%; take 1 also builds from a quieter start (eighths −14.7 to −10.4 dB) and its onset tempo reads ~98 BPM. Loop: raw 4.mp3, body 68.56 s (raw seams r 0.9998 both), over raw 3.mp3 (68.56 s, r 0.9932 / 0.9885) for the better seam. After cleaning: seam r 0.9849, jump 0.31×. The body is 68.6 s, shorter than the pilot's 102.4 s title calm.

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -3.4 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz (`node tools/audio/clean.ts music.beltborn-title.gritfolk.calm`).
- Measured (clean index): 69.555 s, 835395 bytes, peak -4.11 dBFS, RMS -17.83 dBFS, -16.43 LUFS, true peak -4.09 dBTP, loop 0.5–69.0551 s, seam correlation 0.9849, jump 0.31× a typical step; sha256 `e1b79156b76cf39c823126bdbc5fb54d1e9c2bfe734b059c8ea173c5399d2d9e`.
- In the game: theme `music.beltborn-title` (the title screen), take `calm`, sample gain 1.097 in the music group, so the predicted in-mix RMS (file RMS + gain + music group 0.3 + 3.4 dB limiter makeup) is -24.08 dBFS, where every other recorded take sits.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, a chroma "same melody" proxy, a crude key proxy, seam checks and the spectrogram `audio/review/music.beltborn-title.gritfolk.calm.png` (seam: `audio/review/music.beltborn-title.gritfolk.calm.seam.png`); side by side with the pilot take it replaces in `docs/testing/evidence/m5-audio-03/listening.md`. **Nobody has listened to it.** The measurements show levels, seams and darkness, not taste, not whether it sounds gritty or folk, and not whether it resembles an existing song.
- No vocals or speech requested (`instrumental: true` plus an exclude list that also keeps out choir, orchestra, string sections, timpani, brass, toy-like and cheerful sounds). No artist names, real-person names or named songs in any prompt.
- Refused takes in this asset's calls: none.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (read 2026-11-30) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
