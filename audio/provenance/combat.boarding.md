# combat.boarding

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.boarding/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.boarding` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.boarding/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.boarding/1.wav`
- Cleaned: `audio/pixellab/clean/combat.boarding.mp3` → served as `public/assets/audio/combat.boarding.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `7535f579-a561-42fc-a040-bacc552b522b`; 2026-11-28T16:56:20.818219+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S4: ship, docking, jump, lane and combat events
  - `prompt`: "boarding a spaceship: a heavy magnetic grapple clamp latching onto a hull and an airlock starting to cycle"
  - `seconds`: 1.2
  - `name`: "BELTBORN combat.boarding"
  - result 1: id `c2008840-191f-493f-ad32-8ceecce11e1c`, status completed, 1208 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Picked by measurement only (see the batch record for the method).

## Cleaning

- Trimmed to auto–auto s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.2 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.51 dB); mono MP3 96 kbps.
- Measured (clean index): 1.192 s, 15046 bytes, peak -1.73 dBFS, RMS -19.25 dBFS, -18.69 LUFS, true peak -1.73 dBTP; sha256 `7cdc09ed0da91663e81dc239c3a162432dd7d3349ff9b205172b84ccea7c1f23`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.boarding.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
