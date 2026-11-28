# combat.point-defence

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.point-defence/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.point-defence` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.point-defence/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.point-defence/1.wav`
- Cleaned: `audio/pixellab/clean/combat.point-defence.mp3` → served as `public/assets/audio/combat.point-defence.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `d6815da5-e9b8-4202-894c-edb9c19268a5`; 2026-11-28T17:18:32.276875+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S6 (addendum): M4-13 combat-depth events
  - `prompt`: "a point-defence turret shooting down an incoming missile: a rapid burst of tiny flak shots and a small pop"
  - `seconds`: 0.8
  - `name`: "BELTBORN combat.point-defence"
  - result 1: id `243fd784-66b7-4d50-9834-ee10bf26dec4`, status completed, 836 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Only take (addendum, one take per cue to keep the spend small). A rapid burst from the first frame, decaying by 0.8 s; rate-limited to one every 200 ms in the mix.

## Cleaning

- Trimmed to auto–0.75 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.15 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-4.51 dB); mono MP3 96 kbps.
- Measured (clean index): 0.76 s, 10031 bytes, peak -1.98 dBFS, RMS -18.98 dBFS, -19.18 LUFS, true peak -1.87 dBTP; sha256 `0c7b21d3d14528f2e66c6374aaeaa9f63178f8f0553d65708f9cf86023954161`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.point-defence.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
