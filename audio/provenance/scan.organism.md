# scan.organism

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/scan.organism/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `scan.organism` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Raw results (unmodified): `audio/pixellab/raw/scan.organism/1.wav` is in the repository; every request has its sidecar `<n>.json`; the unpicked takes (2.wav) are in the repository too
- Chosen: `audio/pixellab/raw/scan.organism/1.wav`
- Cleaned: `audio/pixellab/clean/scan.organism.mp3` → served as `public/assets/audio/scan.organism.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `8c8b61a5-bd4c-4d39-acb5-d5cc648ed003`; 2026-11-28T22:55:55.260361+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6648.7 → 6647.7 around the call. Note: M5-ART-04 sub-batch S2: fauna, scanning, vault console
  - `prompt`: "a sci-fi biological scanner reading a living creature: a soft sweeping electronic tone with a gentle heartbeat-like pulse and a confirming blip"
  - `seconds`: 1.4
  - `name`: "BELTBORN scan.organism"
  - result 1.wav: id `5fcfc0fb-eb93-4ff9-903c-baa5966bbbd1`, status completed, 1393 ms
- /v2/sound-effects → 2.wav; background job `49325cd9-cd50-476c-820f-5e5863be1385`; 2026-11-28T22:56:13.711443+00:00; charged 1.0 generations (quoted 1; `usage` in the response: null); balance 6647.7 → 6646.7 around the call. Note: M5-ART-04 sub-batch S2: fauna, scanning, vault console
  - `prompt`: "a sci-fi biological scanner reading a living creature: a soft sweeping electronic tone with a gentle heartbeat-like pulse and a confirming blip"
  - `seconds`: 1.4
  - `name`: "BELTBORN scan.organism"
  - result 2.wav: id `0a92fa6f-020f-4374-972d-0ce3302fabf9`, status completed, 1393 ms

Generations used for this asset: 2 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Take 1 of 2: a steady soft pulsing tone (no separate blip visible in the spectrogram) with 35% sub; take 2 is 68% sub and stops early. Cut at 1.25 s. Almost all of it is under 250 Hz, so it may read quietly on a phone speaker: a point for the owner's listening.

## Cleaning

- Trimmed to auto–1.25 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.25 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-2.88 dB); mono MP3 96 kbps.
- Measured (clean index): 1.26 s, 15986 bytes, peak -1.95 dBFS, RMS -10.66 dBFS, -12.9 LUFS, true peak -1.94 dBTP; sha256 `c8c0985f7ec57df569056efce5f689e3111734665eb9dc2807d13e26158a86d5`.
- In the game: cue `scan.organism` (the scanner reads an organism (6.1: scan three organisms; Nacre creature scans)), sample gain 0.129 in the effects group; predicted in-mix RMS -27.0 dBFS (target: -27 dBFS, written in the manifest before generation). The synthesised recipe beside it in `content/audio.json` plays when the file is missing or fails to decode. Not yet routed to a game event in this branch (the chapter 6 mechanics branch routes it).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, and the spectrogram `audio/review/scan.organism.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist or real-person names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session; its `info` has a title, a description and version "dev" only) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
