# mission.objective

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/mission.objective/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `mission.objective` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/mission.objective/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/mission.objective/1.wav`
- Cleaned: `audio/pixellab/clean/mission.objective.mp3` → served as `public/assets/audio/mission.objective.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `ab8bfae9-0f45-448b-a346-81d4d892302f`; 2026-11-28T16:56:52.656628+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S5: industry, explore, comms, mission, faction and Klykk chatter
  - `prompt`: "a short clean objective-complete chime of two bright notes"
  - `seconds`: 0.5
  - `name`: "BELTBORN mission.objective"
  - result 1: id `e293232d-b9f2-4120-b1ae-cad395dcde08`, status completed, 464 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–0.36 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.12 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-3.92 dB); mono MP3 96 kbps.
- Measured (clean index): 0.37 s, 5329 bytes, peak -1.96 dBFS, RMS -10.37 dBFS, None LUFS, true peak -1.95 dBTP; sha256 `a7550c7e3a042674f44be12ac28c492c31c6f91f9dd78067f4f0afddc45bce89`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/mission.objective.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
