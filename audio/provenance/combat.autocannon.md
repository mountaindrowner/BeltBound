# combat.autocannon

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.autocannon/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.autocannon` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.autocannon/3.wav`, `audio/pixellab/raw/combat.autocannon/4.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.autocannon/4.wav`
- Cleaned: `audio/pixellab/clean/combat.autocannon.mp3` → served as `public/assets/audio/combat.autocannon.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1 (no file); background job `442798ec-7c9f-4b74-bf75-4a700091a2e3`; 2026-11-28T16:49:51.962400+00:00; charged 0 generations (quoted 1; `usage` in the response: null). Note: sub-batch S2: weapons, hits, alarm, explosion
  - `prompt`: "a single short punchy sci-fi autocannon shot, a compact mechanical bang with no echo"
  - `seconds`: 0.5
  - `name`: "BELTBORN combat.autocannon"
  - result 1: id `1974700d-846a-46cc-ab8f-432e7db86a39`, status failed, None ms, error: “The clip came back silent, so it was not saved or charged. Generate it again; this has happened only with clips under 1 second, so a longer one is the surer retry.”
- /v2/sound-effects → 2 (no file); background job `1dc12849-7ce7-43b0-b481-0c7469145c9c`; 2026-11-28T16:50:00.493279+00:00; charged 0 generations (quoted 1; `usage` in the response: null). Note: sub-batch S2: weapons, hits, alarm, explosion
  - `prompt`: "a single short punchy sci-fi autocannon shot, a compact mechanical bang with no echo"
  - `seconds`: 0.5
  - `name`: "BELTBORN combat.autocannon"
  - result 2: id `06760704-2adf-40c9-bd8d-26ac1f620d46`, status failed, None ms, error: “The clip came back silent, so it was not saved or charged. Generate it again; this has happened only with clips under 1 second, so a longer one is the surer retry.”
- /v2/sound-effects → 3.wav; background job `f2b727d9-27b1-4c8b-a68c-16608a6377f0`; 2026-11-28T16:54:02.043649+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: retry R1: autocannon came back silent at 0.5 s (not charged); ui.back and ui.invalid first takes were sustained buzzes, not blips
  - `prompt`: "a single short punchy sci-fi autocannon shot, a compact mechanical bang with no echo"
  - `seconds`: 1.0
  - `name`: "BELTBORN combat.autocannon"
  - result 3: id `2573a441-9bcd-41ab-8e12-ccd8380bfbfe`, status completed, 1022 ms
- /v2/sound-effects → 4.wav; background job `6cd430f1-76f2-458b-9d87-2ca8996952d7`; 2026-11-28T16:54:15.459776+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: retry R1: autocannon came back silent at 0.5 s (not charged); ui.back and ui.invalid first takes were sustained buzzes, not blips
  - `prompt`: "a single short punchy sci-fi autocannon shot, a compact mechanical bang with no echo"
  - `seconds`: 1.0
  - `name`: "BELTBORN combat.autocannon"
  - result 4: id `e7f888e8-4b15-41f1-b1bb-da54ddf4e890`, status completed, 1022 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Take 4: the first two 0.5 s requests came back silent (not charged); at 1.0 s take 4 has the faster onset of the two. Only its first 0.16 s is used, because the gun's cadence is 8 shots a second.

## Cleaning

- Trimmed to 0.02–0.18 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.08 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.51 dB); mono MP3 96 kbps.
- Measured (clean index): 0.17 s, 2821 bytes, peak -1.91 dBFS, RMS -13.79 dBFS, None LUFS, true peak -1.8 dBTP; sha256 `8ef0a7dd79d1b53eb5a710db8e71ca5dbf7bfedbf5123197c1c2a7b61dcb3141`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.autocannon.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
