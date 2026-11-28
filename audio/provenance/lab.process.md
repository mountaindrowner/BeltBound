# lab.process

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/lab.process/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `lab.process` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Raw results (unmodified): `audio/pixellab/raw/lab.process/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/lab.process/1.wav`
- Cleaned: `audio/pixellab/clean/lab.process.mp3` → served as `public/assets/audio/lab.process.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `a5108e76-b99a-4b07-be8b-9da71829a040`; 2026-11-28T22:59:48.459056+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6638.7 → 6637.7 around the call. Note: M5-ART-04 sub-batch S3: Silent Vault and Farwatch lab
  - `prompt`: "a research lab machine processing a biological sample: a small centrifuge spinning up, soft bubbling and a gentle ready chime"
  - `seconds`: 1.6
  - `name`: "BELTBORN lab.process"
  - result 1.wav: id `68249cd2-c5a5-4660-b40b-f008223c8815`, status completed, 1579 ms
- /v2/sound-effects → 2.wav; background job `e804f73b-8f0b-43b5-80c9-336d5007c714`; 2026-11-28T23:00:15.140686+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6637.7 → 6636.7 around the call. Note: M5-ART-04 sub-batch S3: Silent Vault and Farwatch lab
  - `prompt`: "a research lab machine processing a biological sample: a small centrifuge spinning up, soft bubbling and a gentle ready chime"
  - `seconds`: 1.6
  - `name`: "BELTBORN lab.process"
  - result 2.wav: id `85a24eae-35df-471d-a94a-a2975adb232b`, status completed, 1579 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: a spin-up that builds through the clip (RMS by eighths -26 to -16 dB), mostly at 250-2000 Hz; take 2 fades from the start. Quiet as made (-21.7 LUFS), so peak normalisation raised it 5.1 dB. 0.3 s fade-out.

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.3 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (5.08 dB); mono MP3 96 kbps.
- Measured (clean index): 1.589 s, 19748 bytes, peak -1.94 dBFS, RMS -17.16 dBFS, -17.53 LUFS, true peak -1.94 dBTP; sha256 `c06950acc1f24bd0316739201e0141cd51793bdd2e31c47433c783c8144c6702`.
- In the game: cue `lab.process` (the Farwatch lab processes a research sample (biomass, chitin, relic cores)), sample gain 0.243 in the effects group; predicted in-mix RMS -28.0 dBFS (target: -28 dBFS, written in the manifest before generation). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode. Not yet routed to a game event in this branch (the chapter 6 mechanics branch routes it).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/lab.process.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist or real-person names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session; its `info` has a title, a description and version "dev" only) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
