# Translator voices, batch M5-VOICE-01 (chapter 1)

**Superseded** by `voice.m5-voice-02.md` (M5-VOICE-02, 2026-11-30): the clips below were re-rendered with the species voice profiles and overwritten, and the build now checks clips against that record. This one is kept as the history of the first render (listening page: `docs/testing/evidence/m5-voice-01/`; the four v01 clips kept for comparison are in `docs/testing/evidence/m5-voice-02/before-after/`).

Batch record for every translator voice clip in `audio/voice/clean/` as first rendered. `npm run art:compile` refused a clip whose id was not listed here.

- Tool: Kokoro-82M v1.0 (ONNX, onnxruntime) and eSpeak NG 1.51, rendered by `tools/voice/render.ts`; translator chain `tools/voice/chain.ts`; ffmpeg for decoding, loudness measurement and MP3 encoding
- Approval: candidate (nobody but the authoring session has listened; the owner listens next)
- Not a person's voice: every clip is synthetic text to speech with a synthetic effects chain. No voice was cloned, no actor or recording of a person was used, and no line imitates a real person.
- Paid calls: none. Everything ran offline on the authoring machine after the downloads below.

## Sources (exact)

| What | Where it came from | Identity check |
|---|---|---|
| Kokoro model `onnx/model.onnx` (325,532,232 bytes) | Hugging Face `onnx-community/Kokoro-82M-v1.0-ONNX` at revision `1939ad2a8e416c0acfeecc08a694d14ef25f2231` (Apache-2.0 on its model card), the ONNX export of `hexgrad/Kokoro-82M` at `f3ff3571791e39611d31c381e3a41a3af07b4987` (Apache-2.0) | SHA-256 `8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb`, equal to the Hub's own `X-Linked-ETag`; checked again by `tools/voice/kokoro.py` before loading |
| Kokoro voices `voices/<name>.bin` (522,240 bytes each, float32 style arrays) | same repository and revision | SHA-256 of each in `audio/voice/recipes.json` (`engines.kokoro.voices`), each equal to the Hub's `X-Linked-ETag`; checked before loading. 25 were downloaded; the 6 in the recipe are used |
| English pronunciations | `misaki-0.9.4-py3-none-any.whl` from PyPI (hexgrad, Apache-2.0), wheel SHA-256 `90e2eeb169786c014c429e5058d2ea6bcd02d651f2a24450ba6c9ffc0f8da15a` equal to PyPI's | only its `data/{us,gb}_{gold,silver}.json` dictionaries are read, as JSON; no misaki code runs. Their SHA-256s are in the recipe and checked before use |
| eSpeak NG | Ubuntu 24.04 `espeak-ng` and `espeak-ng-data` 1.51+dfsg-12build1 (apt, Debian Accessibility Team); package SHA-256s `ffeac730f1f43b5cdbca708a8215d6b7310bf3bd40d7dcf0affd6a62f86aa6df` and `60057f68ba6f79e69aafd943e67e7d9a844de0531e77dc86b1971c43782e4d88` from the archive index | GPL-3.0-or-later (`/usr/share/doc/espeak-ng/copyright`). No MBROLA voice is installed; the recipe schema refuses `mb-*` voices |

Kokoro was loaded only from the ONNX graph and the `.bin` arrays (data). No PyTorch pickle (`.pth`, `.pt`) was downloaded or loaded.

## Licences and why the clips are free to ship

- Kokoro-82M: Apache-2.0 code and weights (both repositories). The licence covers the model, not its output; the generated audio carries no licence restriction. The model card's attribution, repeated in the game's Credits and in `THIRD_PARTY_NOTICES.md`: "Kokoro-82M by hexgrad, Apache-2.0." Its training data includes Koniwa (CC BY 3.0) and SIWIS (CC BY 4.0) audio; the rest is permissive or synthetic (model card, "Training Details" and "Creative Commons Attribution"). The voice used for every shipped clip, `bf_emma`, and the other variation voices are listed in the model's own `VOICES.md` as part of the v1.0 release; none of them is marked as made from a CC BY source (only some Japanese voices are; `jf_alpha` is not one of them).
- eSpeak NG: GPL-3.0-or-later. Its §2 reads: "The output from running a covered work is covered by this License only if the output, given its content, constitutes a covered work." A spoken clip of our own text is not a covered work, so the clips are not GPL. eSpeak runs only at authoring time; no eSpeak code or data is in the game.
- misaki dictionaries: Apache-2.0; used at authoring time only.

## How each clip is made

`node tools/voice/render.ts` (paths to the scratch venv, model and dictionaries come from environment variables; see the tool's header). Per line in `audio/voice/recipes.json`:

1. Each spoken segment goes to its engine adapter: Kokoro (`tools/voice/kokoro.py`: phonemes from the misaki dictionaries, eSpeak IPA mapped to Kokoro's symbols for unknown words, inline phonemes for alien words; voice `bf_emma`, speed 1.0, 24 kHz) or eSpeak NG (the no-language-detected garble in Hungarian and Finnish voices, the wrong-language burst in French).
2. Each segment is peak-set to 0.5 and run through the translator chain with its preset (stutters, warble, ring-mod, flanger, comms band-pass, Klykk mandible clicks in the pauses, bit-crush and sample-rate reduction, dropouts, data chirps, crackle, a final gentle low-pass). Click segments are synthesised mandible clicks. The chain is seeded from the line id, so a re-render is byte-identical (checked: two renders of `hail` and `booting` gave the same SHA-256).
3. Segments are joined, levelled to **-18 LUFS integrated with true peak at most -2.0 dBTP** (a lookahead limiter, then gain and limiter ceiling corrected against the encoded file), given a 10 ms silent lead-in, and encoded as mono MP3, 48 kbps, 24 kHz.

## Clips

| Clip | Preset | Engines | Length | Size | LUFS | True peak dBTP | SHA-256 (start) |
|---|---|---|---|---|---|---|---|
| `brrk-first-contact.static` | dead | espeak:hu, kokoro:bf_emma@1 | 9.73 s | 58 KB | -18.22 | -3.05 | `0f20e81f1d1d` |
| `brrk-first-contact.static-wave` | dead | espeak:fi, kokoro:bf_emma@1 | 7.38 s | 44 KB | -18.15 | -2.76 | `7c29b6322198` |
| `brrk-first-contact.diagnostic` | system | kokoro:bf_emma@1 | 7.23 s | 43 KB | -18.15 | -2.92 | `cdf7deadf289` |
| `brrk-first-contact.booting` | booting | kokoro:bf_emma@1, espeak:fr | 17.08 s | 101 KB | -18.28 | -2.06 | `797d8555fb81` |
| `brrk-first-contact.hail` | working | kokoro:bf_emma@1 | 13.85 s | 82 KB | -18.19 | -2.94 | `4c3a9730ea03` |
| `brrk-first-contact.freed-gift` | working | kokoro:bf_emma@1 | 19.48 s | 115 KB | -18.14 | -2.61 | `86851f9d42d5` |
| `brrk-first-contact.freed-paid` | working | kokoro:bf_emma@1 | 11.46 s | 68 KB | -18.14 | -2.95 | `b5940e198e6d` |
| `brrk-first-contact.freed-sandwich` | working | kokoro:bf_emma@1 | 14.14 s | 83 KB | -18.21 | -3.01 | `761adfbdbd1f` |
| `brrk-first-contact.leads` | working | kokoro:bf_emma@1 | 22.25 s | 131 KB | -18.28 | -2.76 | `72c4ac74ba45` |
| `brrk-first-contact.lesson` | working | kokoro:bf_emma@1 | 11.04 s | 65 KB | -18.25 | -2.96 | `45e5c60c3ca3` |
| `brrk-first-contact.lesson-2` | working | kokoro:bf_emma@1 | 14.33 s | 85 KB | -18.56 | -3.35 | `835abcf589e7` |

Full hashes and measurements: `audio/voice/clean/index.json`. 11 clips, 892 KB in all.

## Checks

- A speech recogniser (Whisper base.en, ONNX, QA only; `tools/voice/asr-check.py`) transcribed every clip; the words came back for every working line (word error rate 0 to 0.17, mostly numerals written as digits and the Clicktrade words) and for the translator's own status lines. Transcripts: `docs/testing/evidence/m5-voice-01/listening.md`. This is a machine stand-in for a listener, not a listening review.
- Nobody has listened to these clips. They stay candidate until the owner approves them in `docs/production/ART_REVIEW.md`.
