# comms.pip

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/comms.pip/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `comms.pip` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/comms.pip/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/comms.pip/1.wav`
- Cleaned: `audio/pixellab/clean/comms.pip.mp3` → served as `public/assets/audio/comms.pip.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `8d74a816-bb28-43d3-8801-e016eaf42ef5`; 2026-11-28T16:56:43.536645+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S5: industry, explore, comms, mission, faction and Klykk chatter
  - `prompt`: "a friendly tiny robot assistant chirp of two cute electronic notes"
  - `seconds`: 0.5
  - `name`: "BELTBORN comms.pip"
  - result 1: id `31468733-bd13-46ed-89fe-88f98270c9d6`, status completed, 464 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to 0.02–0.45 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.1 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-2.32 dB); mono MP3 96 kbps.
- Measured (clean index): 0.44 s, 5955 bytes, peak -1.95 dBFS, RMS -11.67 dBFS, -8.25 LUFS, true peak -1.88 dBTP; sha256 `fe7c0c11688147f5a2dd57973bb102c611d54774641e198211277af39a904257`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/comms.pip.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
