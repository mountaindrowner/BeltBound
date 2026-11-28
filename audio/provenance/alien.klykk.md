# alien.klykk

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/alien.klykk/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `alien.klykk` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/alien.klykk/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/alien.klykk/1.wav`
- Cleaned: `audio/pixellab/clean/alien.klykk.mp3` → served as `public/assets/audio/alien.klykk.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `84084777-385f-4a6b-aded-62a01f9f9424`; 2026-11-28T16:57:30.213565+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S5: industry, explore, comms, mission, faction and Klykk chatter
  - `prompt`: "an invented insect-like alien speaking in rhythmic clicking mandible chatter, dry wooden clicks, no human voice"
  - `seconds`: 0.8
  - `name`: "BELTBORN alien.klykk"
  - result 1: id `17ad2ff2-8b2b-4e5e-9e04-c7f691af086f`, status completed, 836 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

The only take: rhythmic clicks (alternating -10 and -35 dB in 20 ms frames), no voice.

## Cleaning

- Trimmed to auto–0.84 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.1 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.51 dB); mono MP3 96 kbps.
- Measured (clean index): 0.846 s, 10971 bytes, peak -1.26 dBFS, RMS -20.43 dBFS, -17.12 LUFS, true peak -1.09 dBTP; sha256 `1304e6a2b7e1316c2de78c230d3a35bc3c82dfe7abc3b1aac54f5e70fc62caa5`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/alien.klykk.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
