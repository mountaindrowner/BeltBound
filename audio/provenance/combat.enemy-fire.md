# combat.enemy-fire

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.enemy-fire/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.enemy-fire` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.enemy-fire/1.wav`, `audio/pixellab/raw/combat.enemy-fire/2.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.enemy-fire/2.wav`
- Cleaned: `audio/pixellab/clean/combat.enemy-fire.mp3` → served as `public/assets/audio/combat.enemy-fire.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `03a46edc-167f-496e-a62c-dd908851c06e`; 2026-11-28T16:50:47.616395+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S2: weapons, hits, alarm, explosion
  - `prompt`: "a distant pirate ship blaster shot, a short muffled laser pew"
  - `seconds`: 0.5
  - `name`: "BELTBORN combat.enemy-fire"
  - result 1: id `6f742801-8e40-424c-bbc5-95706ad45c4b`, status completed, 464 ms
- /v2/sound-effects → 2.wav; background job `f339eed5-1c70-4367-a098-89544f0a3ec8`; 2026-11-28T16:50:56.724536+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S2: weapons, hits, alarm, explosion
  - `prompt`: "a distant pirate ship blaster shot, a short muffled laser pew"
  - `seconds`: 0.5
  - `name`: "BELTBORN combat.enemy-fire"
  - result 2: id `52d46b99-54d2-493a-84a3-7c7444904b97`, status completed, 464 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Take 2 of 2: it decays after 0.25 s; take 1 was flat for the whole clip.

## Cleaning

- Trimmed to auto–0.26 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.1 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.51 dB); mono MP3 96 kbps.
- Measured (clean index): 0.27 s, 4075 bytes, peak -1.93 dBFS, RMS -13.03 dBFS, None LUFS, true peak -1.92 dBTP; sha256 `71298879fb7e23ff50da2b1d5dc373ce6e7caff6aa9435bbb6f6a1f09a2f75a9`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.enemy-fire.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
