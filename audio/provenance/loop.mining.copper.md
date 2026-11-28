# loop.mining.copper

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/loop.mining.copper/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `loop.mining.copper` (sound loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/loop.mining.copper/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/loop.mining.copper/1.wav`
- Cleaned: `audio/pixellab/clean/loop.mining.copper.mp3` → served as `public/assets/audio/loop.mining.copper.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `0abf28d1-f4fc-4e0f-8ce5-1b681e7753e2`; 2026-11-28T16:54:30.251804+00:00; charged 2 generations (quoted 2; `usage` in the response: null). Note: sub-batch S3: mining beam, engine, vent and deep-scan loops
  - `prompt`: "a continuous sci-fi mining laser beam cutting copper ore: a bright ringing electric buzz with sparkles, constant, no start or end"
  - `seconds`: 3.2
  - `name`: "BELTBORN loop.mining.copper"
  - result 1: id `b85ef6a2-2fef-4b72-98e8-67b004d76042`, status completed, 3158 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

The only take ramps up over its first 1.5 s; the loop is made from the steady part after it.

## Cleaning

- Steady stretch 1.6–2.8 s of the raw take, made periodic with a 0.25 s equal-power crossfade, padded 0.25 s each side with its own loop; 30 Hz high-pass; peak-normalised to −1 dBFS (-4.18 dB); mono MP3 96 kbps.
- Measured (clean index): 1.7 s, 21315 bytes, peak -1.75 dBFS, RMS -15.45 dBFS, -11.98 LUFS, true peak -1.75 dBTP, loop 0.25–1.45 s, seam correlation 0.9525, jump 0.14× a typical step; sha256 `058364e5825909638ef060956b8b9596361d8b05bd1b0fecb7afe5e24b9eda17`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/loop.mining.copper.png` (seam: `audio/review/loop.mining.copper.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
