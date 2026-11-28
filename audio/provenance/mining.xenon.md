# mining.xenon

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/mining.xenon/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `mining.xenon` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-03 part 1, manifest `art/pixellab/manifest-m5-art-03.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 600 subscription generations, this part at most 300)
- Raw results (unmodified): `audio/pixellab/raw/mining.xenon/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/mining.xenon/1.wav`
- Cleaned: `audio/pixellab/clean/mining.xenon.mp3` → served as `public/assets/audio/mining.xenon.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-03 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `eb0a3700-c997-4e7e-be1b-66b6f86475ba`; 2026-11-28T19:00:15.117584+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6887.7 → 6886.7 around the call. Note: M5-ART-03 sub-batch S1: comet hazards and xenon
  - `prompt`: "a pocket of pressurised noble gas captured into a canister: a short bright hiss sucked into a valve and a soft glassy chime"
  - `seconds`: 0.8
  - `name`: "BELTBORN mining.xenon"
  - result 1.wav: id `ef6e4e3e-84d9-4bfb-85b7-1e5745c0571a`, status completed, 836 ms
- /v2/sound-effects → 2.wav; background job `be6c15b6-68c0-458a-ac4f-8c9221748156`; 2026-11-28T19:00:34.009242+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6886.7 → 6885.7 around the call. Note: M5-ART-03 sub-batch S1: comet hazards and xenon
  - `prompt`: "a pocket of pressurised noble gas captured into a canister: a short bright hiss sucked into a valve and a soft glassy chime"
  - `seconds`: 0.8
  - `name`: "BELTBORN mining.xenon"
  - result 2.wav: id `d28cf1cd-c1a4-46f6-96d6-c9d70c3102fb`, status completed, 836 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: a hiss with a tonal line (the chime) visible in the spectrogram; take 2 is louder but hiss only. Trimmed to the sound (from about 0.18 s) and cut at 0.72 s.

## Cleaning

- Trimmed to auto–0.72 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.12 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (2.46 dB); mono MP3 96 kbps.
- Measured (clean index): 0.529 s, 7209 bytes, peak -1.99 dBFS, RMS -16.43 dBFS, -12.2 LUFS, true peak -2.01 dBTP; sha256 `1a7c3714e933a27e662e9144422b8f53f0d231806fe423ff21f24c2c69688163`.
- In the game: cue `mining.xenon` (a xenon pocket is tapped and captured (pickup)), sample gain 0.177 in the effects group; predicted in-mix RMS -30.0 dBFS (target: -30 dBFS). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode.

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/mining.xenon.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
