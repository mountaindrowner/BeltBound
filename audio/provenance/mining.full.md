# mining.full

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/mining.full/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `mining.full` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/mining.full/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/mining.full/1.wav`
- Cleaned: `audio/pixellab/clean/mining.full.mp3` → served as `public/assets/audio/mining.full.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `1dde60ab-901c-4b0f-a46f-707923c0a548`; 2026-11-28T16:53:16.772288+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S1: UI and mining one-shots
  - `prompt`: "a cargo hold full: two short muted alert beeps and a heavy metal hatch thunk"
  - `seconds`: 1.0
  - `name`: "BELTBORN mining.full"
  - result 1: id `6c790ba6-e701-49c7-8556-6327cc237867`, status completed, 1022 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

The only take: two tones over a thunk, 0.1-0.8 s.

## Cleaning

- Trimmed to 0.08–0.95 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.15 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-1.89 dB); mono MP3 96 kbps.
- Measured (clean index): 0.88 s, 11284 bytes, peak -1.83 dBFS, RMS -13.87 dBFS, -11.4 LUFS, true peak -1.73 dBTP; sha256 `f3df06fcc55941ea8cb8eb06c2435cc7b321d1908303825e8144535a8048157f`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/mining.full.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
