# ui.invalid

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/ui.invalid/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `ui.invalid` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/ui.invalid/1.wav`, `audio/pixellab/raw/ui.invalid/2.wav`, `audio/pixellab/raw/ui.invalid/3.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/ui.invalid/2.wav`
- Cleaned: `audio/pixellab/clean/ui.invalid.mp3` → served as `public/assets/audio/ui.invalid.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `82908646-e308-4398-b5d4-419ebbc77a95`; 2026-11-28T16:50:19.005096+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S1: UI and mining one-shots
  - `prompt`: "a short soft low buzzy double bloop for a refused action in a sci-fi console interface, not harsh"
  - `seconds`: 0.5
  - `name`: "BELTBORN ui.invalid"
  - result 1: id `355c4e8e-f030-4ad7-af03-e3cd1a82d58d`, status completed, 464 ms
- /v2/sound-effects → 2.wav; background job `e1983674-2095-40a8-9c9b-538425a7b9c3`; 2026-11-28T16:50:28.112013+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S1: UI and mining one-shots
  - `prompt`: "a short soft low buzzy double bloop for a refused action in a sci-fi console interface, not harsh"
  - `seconds`: 0.5
  - `name`: "BELTBORN ui.invalid"
  - result 2: id `13fbf3cd-49cb-48d7-bba7-c558b4e21c16`, status completed, 464 ms
- /v2/sound-effects → 3.wav; background job `6915c633-f507-4456-b3a8-40fb0a88492a`; 2026-11-28T16:54:34.181610+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: retry R1: autocannon came back silent at 0.5 s (not charged); ui.back and ui.invalid first takes were sustained buzzes, not blips
  - `prompt`: "a quick soft low two-tone error blip for a refused button press, very short, then complete silence"
  - `seconds`: 0.5
  - `name`: "BELTBORN ui.invalid"
  - result 3: id `69500b4e-e5e5-47c6-8f04-992234c52269`, status completed, 464 ms

Generations used for this asset: 3 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Take 2: a buzz with two pulses in its first 0.25 s, cut there. Take 1 was a flat continuous buzz; the re-prompted take 3 was a single 0.06 s click.

## Cleaning

- Trimmed to auto–0.26 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.08 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-2.68 dB); mono MP3 96 kbps.
- Measured (clean index): 0.27 s, 4075 bytes, peak -1.97 dBFS, RMS -11.23 dBFS, None LUFS, true peak -1.97 dBTP; sha256 `30fb8fda39f00666fe242c819cd9fb59edabe1ef3d44871db8ad35fbe41b5f3c`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/ui.invalid.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
