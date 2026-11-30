# Translator voices, batch M5-VOICE-02 (chapter 1 re-rendered with species voice profiles)

Batch record for every translator voice clip in `audio/voice/clean/`. `npm run art:compile` refuses a clip whose id is not listed here. It replaces `voice.m5-voice-01.md` as the covering record (that file is kept as the history of the first render; its clips were overwritten by this batch).

- Tool: Kokoro-82M v1.0 (ONNX, onnxruntime) and eSpeak NG 1.51, rendered by `tools/voice/render.ts`; voice motion `tools/voice/motion.ts` (word repeats with pitch steps, TD-PSOLA pitch and formant motion, chorus/double voices, tape slow-downs, granular stretches); species stims `tools/voice/stims.ts`; translator chain `tools/voice/chain.ts`; ffmpeg for decoding, loudness measurement and MP3 encoding
- Approval: candidate (nobody but the authoring session has listened; the owner listens next)
- Not a person's voice: every clip is synthetic text to speech with a synthetic effects chain. No voice was cloned, no actor or recording of a person was used, and no line imitates a real person. The Klykk voice is a blend of two of Kokoro's preset voices (their style vectors averaged), not a recording. Every stim (clicks, tics, chirps, hums, trills and the other peoples' sounds) is synthesised from oscillators and seeded noise; none is sampled from any recording.
- Paid calls: none. Everything ran offline on the authoring machine after the downloads below.
- Ticket: M5-VOICE-02 (owner verdict on chapter 1, `docs/production/DECISIONS.md`, 2026-11-30 M6 section).

## Sources (exact)

Same engines and revisions as M5-VOICE-01; five more of the already-downloaded Kokoro voices are now tracked.

| What | Where it came from | Identity check |
|---|---|---|
| Kokoro model `onnx/model.onnx` (325,532,232 bytes) | Hugging Face `onnx-community/Kokoro-82M-v1.0-ONNX` at revision `1939ad2a8e416c0acfeecc08a694d14ef25f2231` (Apache-2.0), the ONNX export of `hexgrad/Kokoro-82M` at `f3ff3571791e39611d31c381e3a41a3af07b4987` (Apache-2.0) | SHA-256 `8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb`, re-checked on this machine 2026-11-30 and by `tools/voice/kokoro.py` before loading |
| Kokoro voices `voices/<name>.bin` (float32 style arrays) | same repository and revision, the files downloaded for M5-VOICE-01 | SHA-256 of each in `audio/voice/recipes.json` (`engines.kokoro.voices`), checked before loading. Added this batch: `af_bella`, `af_nicole`, `am_fenrir`, `bf_isabella`, `bm_fable`; each local SHA-256 re-checked on 2026-11-30 against the Hub's `X-Linked-ETag` for that file at the pinned revision (equal) |
| English pronunciations | `misaki-0.9.4-py3-none-any.whl` (hexgrad, Apache-2.0), wheel SHA-256 `90e2eeb169786c014c429e5058d2ea6bcd02d651f2a24450ba6c9ffc0f8da15a` | only its `data/{us,gb}_{gold,silver}.json` dictionaries are read, as JSON, SHA-256s checked |
| eSpeak NG | Ubuntu 24.04 `espeak-ng` and `espeak-ng-data` 1.51+dfsg-12build1 | GPL-3.0-or-later; output not a covered work (GPL-3 §2). No MBROLA voice |

Kokoro was loaded only from the ONNX graph and the `.bin` arrays (data). No PyTorch pickle (`.pth`, `.pt`) was downloaded or loaded. The scratch venv is the M5-VOICE-01 one (onnxruntime 1.32.0, numpy 2.5.5); nothing new was installed.

## Licences

As M5-VOICE-01: Kokoro-82M Apache-2.0 (attribution "Kokoro-82M by hexgrad, Apache-2.0"; training data includes Koniwa (CC BY 3.0) and SIWIS (CC BY 4.0) audio), its output unrestricted; eSpeak NG GPL-3.0 used at authoring time only, its output not covered; misaki dictionaries Apache-2.0. The newly tracked voices are English voices listed in the model's own `VOICES.md` for v1.0; none is marked as made from a CC BY source.

## How each clip is made

`node tools/voice/render.ts` (paths to the scratch venv, model and dictionaries from environment variables; see the tool's header). Per line in `audio/voice/recipes.json`, with its speaker's profile from `audio/voice/profiles.json`:

1. Each spoken segment goes to its engine adapter: Kokoro in the profile's voice (Brrk: `af_heart` 0.5 + `am_puck` 0.5, style vectors averaged, speed 1.04, US lexicon; the translator's own status lines: `bf_emma`, speed 1.0) or eSpeak NG (the no-language-detected garble, the French burst).
2. Each segment is peak-set to 0.5 and run through the voice motion of its profile, scaled by the translator preset (word repeats with pitch steps, PSOLA pitch drift, wobble and jumps with the formant shift, tape slow-downs, grain stretches), then the translator chain (stutters, warble, ring-mod, the species comb, flanger, comms band-pass, species stims in the pauses, bit-crush and sample-rate reduction, dropouts, data chirps, crackle, a final low-pass). Click and stim segments are synthesised; between two spoken phrases the speaker's stims sometimes fall. Seeded from the line id (and its optional `seed`), so a re-render is byte-identical: checked 2026-11-30, a full render followed by a second render of `hail` and `booting` left all 11 SHA-256s unchanged.
3. Segments are joined, levelled to **-18 LUFS integrated with true peak at most -2.0 dBTP**, given a 10 ms silent lead-in, and encoded as mono MP3, 48 kbps, 24 kHz.

## Clips

| Clip | Preset | Engines | Length | Size | LUFS | True peak dBTP | SHA-256 (start) |
|---|---|---|---|---|---|---|---|
| `brrk-first-contact.static` | dead | espeak:hu, kokoro:bf_emma@1 | 10.60 s | 63 KB | -18.17 | -2.21 | `469cb4327831` |
| `brrk-first-contact.static-wave` | dead | espeak:fi, kokoro:bf_emma@1 | 7.79 s | 46 KB | -18.21 | -2.02 | `028ad92f9bb0` |
| `brrk-first-contact.diagnostic` | system | kokoro:bf_emma@1 | 8.55 s | 51 KB | -18.20 | -2.92 | `f819a80a835a` |
| `brrk-first-contact.booting` | booting | kokoro:bf_emma@1, kokoro:af_heart*0.5+am_puck*0.5@1.04, espeak:fr | 18.41 s | 108 KB | -18.29 | -2.95 | `f2f2784fc119` |
| `brrk-first-contact.hail` | working | kokoro:af_heart*0.5+am_puck*0.5@1.04 | 15.62 s | 92 KB | -18.19 | -2.72 | `9c453e7aa0dc` |
| `brrk-first-contact.freed-gift` | working | kokoro:af_heart*0.5+am_puck*0.5@1.04 | 20.28 s | 119 KB | -18.23 | -2.79 | `4546d8fbeefc` |
| `brrk-first-contact.freed-paid` | working | kokoro:af_heart*0.5+am_puck*0.5@1.04 | 11.59 s | 68 KB | -18.15 | -2.59 | `425ffff3f9da` |
| `brrk-first-contact.freed-sandwich` | working | kokoro:af_heart*0.5+am_puck*0.5@1.04 | 14.09 s | 83 KB | -18.27 | -2.36 | `440ea4162e8c` |
| `brrk-first-contact.leads` | working | kokoro:af_heart*0.5+am_puck*0.5@1.04 | 24.63 s | 145 KB | -18.21 | -2.99 | `9fb25926dbb7` |
| `brrk-first-contact.lesson` | working | kokoro:af_heart*0.5+am_puck*0.5@1.04 | 12.76 s | 75 KB | -18.16 | -2.92 | `7da509bd8d35` |
| `brrk-first-contact.lesson-2` | working | kokoro:af_heart*0.5+am_puck*0.5@1.04 | 15.84 s | 93 KB | -18.23 | -2.28 | `f45ba308f8e4` |

Full hashes and measurements: `audio/voice/clean/index.json`. 11 clips, 944 KB in all (M5-VOICE-01: 892 KB).

## Checks

- Whisper base.en (ONNX, QA only; `tools/voice/asr-check.py`) transcribed every clip. Working lines lose 0 to 23% of their words (the most on `lesson`, mostly its Clicktrade words, which v01 lost too); full transcripts and the words lost: `docs/testing/evidence/m5-voice-02/listening.md`. A machine stand-in for a listener, not a listening review.
- Nobody has listened to these clips. They stay candidate until the owner approves them in `docs/production/ART_REVIEW.md`.
