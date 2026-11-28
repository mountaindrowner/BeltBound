# music.nacre-gardens.calm

Provenance record for a PixelLab-generated audio candidate (masterplan §09.1, §11). Written from the request sidecars in `audio/pixellab/raw/music.nacre-gardens.calm/`, the cleaning recipe and the measured clean index; anything not recorded there is marked so.

- Asset: `music.nacre-gardens.calm` (music loop)
- Approval: candidate
- Tool: PixelLab (PixelLab REST API, `POST https://api.pixellab.ai/v2/music` and `/v2/music/{song_id}/loop`)
- Batch: M5-ART-04 part 1, manifest `art/pixellab/manifest-m5-art-04.json` (written and committed before the first call; owner approval 2026-11-28, batch cap 700 subscription generations, this part at most 420)
- Raw results (unmodified): `audio/pixellab/raw/music.nacre-gardens.calm/5.mp3` is in the repository; every request has its sidecar `<n>.json`; the takes no cleaned file comes from (1.mp3, 2.mp3, 6.mp3) are kept unmodified outside git under `artifacts/pixellab-audio-raw-unpicked/music.nacre-gardens.calm/` in the batch worktree to keep the repository small (each sidecar has the song id and its `audio_url`, and each stays in the PixelLab library)
- Chosen: `audio/pixellab/raw/music.nacre-gardens.calm/5.mp3`
- Cleaned: `audio/pixellab/clean/music.nacre-gardens.calm.mp3` → served as `public/assets/audio/music.nacre-gardens.calm.mp3` by `npm run art:compile` (generated output, not committed)
- Recorded by: M5-ART-04 part 1 session, 2026-11-28

## Requests (from the sidecars)

- /v2/music → 1.mp3, 2.mp3; background job `e436934b-ce2f-431b-8bf6-2dd7d12c0629`; 2026-11-28T21:36:47.911241+00:00; charged 10.0 generations (quoted 10.0; `usage` in the response: null); balance 6727.7 → 6717.7 around the call. Note: M5-ART-04 pilot: Nacre Gardens calm base song
  - `style`: "Slow, mysterious and luminous space exploration theme for a living garden of glowing emerald spores and violet coral reefs drifting in a dark nebula, in F sharp minor. A soft glassy marimba plays a gentle wandering melody, a warm breathy synth flute answers it, slow shimmering harp-like arpeggios rise like drifting glowing spores, a deep round fretless bass moves slowly underneath, an airy evolving pad holds dark emerald chords, and soft hand percussion with wooden shakers keeps a slow organic pulse. Wondrous, alive and a little uncanny, as if something huge sleeps nearby; it keeps flowing steadily with no big ending."
  - `instrumental`: true
  - `bpm`: 66
  - `exclude`: "vocals, singing, choir, spoken word, heavy sub-bass, 808 bass, dubstep wobble, long fade out"
  - `style_weight`: 0.6
  - `name`: "BELTBORN Nacre Gardens (calm)"
  - `length_s`: 100
  - result 1.mp3: id `623780c1-6a20-43d7-8f98-465f97dfe1cb`, status completed, 99600 ms
  - result 2.mp3: id `c9bf8cac-dff6-47e3-af35-54078105a2cb`, status completed, 99960 ms
- /v2/music/c9bf8cac-dff6-47e3-af35-54078105a2cb/loop → (no file: failed), (no file: failed); background job `e37d840b-2f5e-4227-afaf-fd5e1c413f74`; 2026-11-28T22:39:56.939541+00:00; charged 0.0 generations (quoted 4.0; `usage` in the response: null); balance 6702.7 → 6702.7 around the call. Note: M5-ART-04 sub-batch M1: loop of Nacre Gardens calm take 2 (raw 2.mp3)
  - loop of song `c9bf8cac-dff6-47e3-af35-54078105a2cb` (raw 2.mp3)
  - result (none): id `6702782b-ac28-42c4-9ba0-af7686928a95`, status failed, None ms, error "The music service refused this audio: it says it matches a recording in its catalog. Nothing was charged. Try again, or use another take."
  - result (none): id `c9bbbe91-274d-46a3-ba16-10b9d1837dd0`, status failed, None ms, error "The music service refused this audio: it says it matches a recording in its catalog. Nothing was charged. Try again, or use another take."
- /v2/music/623780c1-6a20-43d7-8f98-465f97dfe1cb/loop → 5.mp3, 6.mp3; background job `10660a90-5590-465b-bf3b-e12edbb9303b`; 2026-11-28T22:42:08.098404+00:00; charged 4.0 generations (quoted 4.0; `usage` in the response: null); balance 6702.7 → 6698.7 around the call. Note: M5-ART-04 sub-batch M1: loop of Nacre Gardens calm take 1 (raw 1.mp3), after take 2's loop was refused as matching a catalog recording
  - loop of song `623780c1-6a20-43d7-8f98-465f97dfe1cb` (raw 1.mp3)
  - result 5.mp3: id `b8576140-952e-4a53-874d-dea38ee7a399`, status completed, 186764 ms, loop 51.5250793650794–138.6760625 s
  - result 6.mp3: id `b5b8123a-fc8f-4588-9144-d13cc88997a3`, status completed, 186803 ms, loop 51.5250793650794–138.714645833333 s

Generations used for this asset: 14 (sum of the per-call charges in the sidecars; charged only when a result was made).

## Selection

Base song: take 1 of 2 (raw 1.mp3). Take 2 measured better (17.2% of its energy under 60 Hz against 28.2%, true peak -2.1 against -1.6 dBTP) and was looped first, but the loop service refused both loop takes of it because it "matches a recording in its catalog" (nothing charged; sidecars 3.json and 4.json record the refusal). Take 2 is rejected and used nowhere, and take 1 was looped instead: -14.1 LUFS, LRA 4.4, level within 2.6 dB across its eighths, no dropout in the spectrogram. Loop: raw 5.mp3, body 87.15 s, the better seam of the two loop takes (r 0.9999 against 0.9992 over the 0.5 s after the seam in the raw take). After cleaning the seam measures r 0.9977, jump 0.09x a typical step. Heavier in the low end than the earlier recorded takes (28% under 60 Hz before the 30 Hz high-pass; earlier picks 8-20%): a point for the owner's listening.

## Cleaning

- Loop body cut at the take's loop points with 0.5 s of the take's own audio either side (periodic, so a decoder offset cannot click); 30 Hz high-pass; one linear gain of -1.88 dB (target −16 LUFS, true peak ≤ −1.5 dBTP); stereo MP3 96 kbps, 44.1 kHz.
- Measured (clean index): 88.151 s, 1058586 bytes, peak -1.34 dBFS, RMS -17.85 dBFS, -16.45 LUFS, true peak -1.33 dBTP, loop 0.5–87.651 s, seam correlation 0.9977, jump 0.09× a typical step; sha256 `48778dbabb38692f6a50b93cb96667c7769acd627a9a1c2fa03759e136f6d04b`.
- In the game: theme `music.nacre-gardens` (region `system.nacre`), take `calm`, sample gain 1.1 in the music group, so the predicted in-mix RMS (file RMS + gain + music group 0.3 + 3.4 dB limiter makeup) is -24.08 dBFS, where every other recorded take sits (about -25 dBFS measured in the browser for those).

## Review

- Listening proxy only: durations, levels, band shares, envelopes, seam checks and the spectrogram `audio/review/music.nacre-gardens.calm.png` (seam: `audio/review/music.nacre-gardens.calm.seam.png`). **Nobody has listened to it.** Not a substitute for the owner's review.
- No vocals or speech requested (music: `instrumental: true` plus an exclude list; effects: nonverbal prompts). No artist or real-person names in any prompt.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: the API returned no licence or terms field, and the OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session; its `info` has a title, a description and version "dev" only) has none; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.
