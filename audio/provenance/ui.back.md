# ui.back

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/ui.back/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `ui.back` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/ui.back/1.wav`, `audio/pixellab/raw/ui.back/2.wav`, `audio/pixellab/raw/ui.back/3.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/ui.back/3.wav`
- Cleaned: `audio/pixellab/clean/ui.back.mp3` → served as `public/assets/audio/ui.back.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `64e9c182-8c86-4385-a725-544dec37227d`; 2026-11-28T16:49:37.504384+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S1: UI and mining one-shots
  - `prompt`: "a soft short descending two-note digital blip for cancel or back in a gentle sci-fi console interface"
  - `seconds`: 0.5
  - `name`: "BELTBORN ui.back"
  - result 1: id `079677f5-560a-4d50-bc96-76a30172731a`, status completed, 464 ms
- /v2/sound-effects → 2.wav; background job `dee29248-0824-412d-9b55-37fce8e41e09`; 2026-11-28T16:49:46.786494+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S1: UI and mining one-shots
  - `prompt`: "a soft short descending two-note digital blip for cancel or back in a gentle sci-fi console interface"
  - `seconds`: 0.5
  - `name`: "BELTBORN ui.back"
  - result 2: id `7e2cf6bd-16e1-4051-ba04-21e94668cf75`, status completed, 464 ms
- /v2/sound-effects → 3.wav; background job `480591d1-a638-41b0-8a8f-85460dd8fc82`; 2026-11-28T16:54:24.727785+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: retry R1: autocannon came back silent at 0.5 s (not charged); ui.back and ui.invalid first takes were sustained buzzes, not blips
  - `prompt`: "one tiny soft muted digital blip falling in pitch, for closing a menu, extremely short, then complete silence"
  - `seconds`: 0.5
  - `name`: "BELTBORN ui.back"
  - result 3: id `305f4722-1525-4513-be2c-7c7494ac85c9`, status completed, 464 ms

Generations used for this asset: 3 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Take 3 (a re-prompt): takes 1 and 2 were sustained low buzzes filling the whole 0.46 s, not a blip. Take 3 is a soft falling blip decaying from about 0.15 s.

## Cleaning

- Trimmed to auto–0.3 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.1 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (9.03 dB); mono MP3 96 kbps.
- Measured (clean index): 0.31 s, 4388 bytes, peak -1.95 dBFS, RMS -14.8 dBFS, None LUFS, true peak -1.95 dBTP; sha256 `c13ca4392e2ec062132ab77ee3f57b7071dd51c2f72861e8f384bf25875f1bfd`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/ui.back.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
