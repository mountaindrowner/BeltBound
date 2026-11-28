# combat.missile-launch

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/combat.missile-launch/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `combat.missile-launch` (sound effect)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/sound-effects`)
- Batch: M5-AUDIO-01, manifest `audio/pixellab/manifest-m5-audio-01.json` (written before generation; owner approval 2026-11-28, cap 800 subscription generations)
- Raw results (unmodified, in the repository): `audio/pixellab/raw/combat.missile-launch/1.wav`; every request, including refused or silent attempts, has its sidecar `<n>.json`
- Chosen: `audio/pixellab/raw/combat.missile-launch/1.wav`
- Cleaned: `audio/pixellab/clean/combat.missile-launch.mp3` → served as `public/assets/audio/combat.missile-launch.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-AUDIO-01 audio session, 2026-11-28

## Requests (from the sidecars)

- /v2/sound-effects → 1.wav; background job `a31b9681-cd9c-4287-83f3-0467c7a717c6`; 2026-11-28T17:18:13.354722+00:00; charged 1 generations (quoted 1; `usage` in the response: null). Note: sub-batch S6 (addendum): M4-13 combat-depth events
  - `prompt`: "a small missile launching from a spaceship rack: a sharp ignition pop and a short rocket hiss"
  - `seconds`: 1.0
  - `name`: "BELTBORN combat.missile-launch"
  - result 1: id `f56cc2ea-cd49-433f-ac18-59ec49a601bb`, status completed, 1022 ms

Generations used for this asset: 1 (sum of the per-call charges in the sidecars; a request that failed was not charged).

## Selection

Only take (addendum, one take per cue to keep the spend small). Ignition at 0.2 s then a rocket hiss that runs to the end of the take; cut at 0.9 s with a 0.3 s fade so salvos (every 1.5 s) do not overlap.

## Cleaning

- Trimmed to auto–0.9 s of the raw take (auto: from just before the first sample within 45 dB of the peak to the last within 50 dB), 2 ms fade-in, 0.3 s fade-out, a 10 ms silent lead-in (keeps the onset whole in browser MP3 decoders), 30 Hz high-pass, downmixed to mono, peak-normalised to −1.5 dBFS (-3.77 dB); mono MP3 96 kbps.
- Measured (clean index): 0.69 s, 9090 bytes, peak -2.14 dBFS, RMS -16.14 dBFS, -13.4 LUFS, true peak -1.96 dBTP; sha256 `ef60e8e926ccaf48195004ce58e15f5f0f60c434a1023b6e41e49edf967f7dc5`.

## Review

- Listening proxy only: durations, levels, seam and the spectrogram `audio/review/combat.missile-launch.png`. **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
