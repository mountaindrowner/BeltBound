# music.cinderlight.combat

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.cinderlight.combat/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.cinderlight.combat` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/music.cinderlight.combat/4.mp3`; every request, including refused or silent attempts, has its sidecar `<n>.json`; takes no cleaned file comes from (1.mp3, 2.mp3, 3.mp3) are kept unmodified outside git to keep the repository small (their sidecars say where, and each stays in the PixelLab library under its id)
- Chosen: `audio/pixellab/raw/music.cinderlight.combat/4.mp3`
- Cleaned: `audio/pixellab/clean/music.cinderlight.combat.mp3` → served as `public/assets/audio/music.cinderlight.combat.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `c5762861-5906-41a7-a2df-84ed9148f4b4`; 2026-11-28T16:43:05.638506+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null). Note: Cinderlight combat, restyle of calm take 1 (raw music.cinderlight.calm/1.mp3)
  - `style`: "The same melody as furnace battle: pounding metallic industrial drums and fast clattering click percussion, a gritty distorted synth bass riff in the mid register, the melody on a searing lead synth, hammering anvil hits on the off-beats. Fierce and relentless, steady tempo, keeps driving with no ending."
  - `instrumental`: true
  - `bpm`: 96
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Cinderlight (combat)"
  - `restyle_song_id`: "151b4f5f-c1ec-4142-b7ce-1372cbb8491a"
  - result 1: id `223e08de-8ca0-4a90-9a04-a063db41be03`, status completed, 99920 ms
  - result 2: id `cecff0d7-3b7e-4ce8-9dc6-20fa58502b3f`, status completed, 99560 ms
- /v2/music/cecff0d7-3b7e-4ce8-9dc6-20fa58502b3f/loop → 3.mp3, 4.mp3; background job `a46a74f7-af85-4809-9d52-ccac54bb09ed`; 2026-11-28T16:45:44.936951+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null). Note: loop of Cinderlight combat take 2 (raw 2.mp3)
  - loop of song `cecff0d7-3b7e-4ce8-9dc6-20fa58502b3f`
  - result 3: id `2efcb3eb-cee3-42d9-8633-171823c07910`, status completed, 177735 ms, loop 46.2309297052154–124.3774375 s
  - result 4: id `d99e0810-2d5c-4ac7-b5a2-6225279c39d4`, status completed, 174095 ms, loop 46.2309297052154–120.737375 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Restyle of the calm base take 1: take 2 of 2 (raw 2.mp3), less sub-60 Hz energy. Loop: raw 4.mp3, body 74.5 s (raw 3.mp3: 78.1 s).

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -2.42 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 75.506 s, 906866 bytes, peak -4.68 dBFS, RMS -18.37 dBFS, -16.34 LUFS, true peak -4.54 dBTP, loop 0.5–75.0064 s, seam correlation 0.9141, jump 0.57× a typical step; sha256 `57084a97e8109ad5979252ca8cff57548e8f13e0427a9f36d0646b38da634d0f`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/music.cinderlight.combat.png` (seam: `audio/review/music.cinderlight.combat.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
