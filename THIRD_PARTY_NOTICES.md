# Third-party notices

Project licence: **not yet chosen** (owner decision). No licence is granted by this file.

## Shipped in the game bundle

| Package | Version | Licence | Use |
|---|---|---|---|
| phaser | 3.90.0 | MIT | 2D renderer, scenes, loader |
| eventemitter3 (via phaser) | 5.0.4 | MIT | event emitter |

## Development and build only (not shipped)

| Package | Version | Licence | Use |
|---|---|---|---|
| typescript | 5.9.3 | Apache-2.0 | typecheck |
| vite | 8.4.0 | MIT | dev server and production build |
| vitest | 5.1.2 | MIT | unit tests |
| eslint / @eslint/js | 10.15.0 / 10.0.1 | MIT | lint |
| typescript-eslint | 8.74.0 | MIT | lint rules for TypeScript |
| pngjs | 7.0.0 | MIT | deterministic PNG encoding in the art compiler |
| zod | 4.6.7 | MIT | recipe and manifest validation in tools |
| playwright | 1.63.0 | Apache-2.0 | browser evidence capture |
| @types/node, @types/pngjs | see lockfile | MIT | type definitions |

Licences were read from each installed package's `package.json`. Transitive development dependencies are listed in `package-lock.json`; a full bill of materials is a release-audit task (masterplan §14.3).

## Voice authoring tools (not shipped, not in package.json)

Used at authoring time by `tools/voice/render.ts` (M5-VOICE-01, re-rendered with species voice profiles in M5-VOICE-02) to make the translator voice clips in `audio/voice/clean/`; none of their code or model data ships, only the rendered MP3s. M5-VOICE-02 added no tool: it uses five more of the already-downloaded Kokoro voices, and its pitch, formant and stim stages are our own code (`tools/voice/motion.ts`, `tools/voice/stims.ts`). Exact sources and SHA-256 sums: `audio/voice/recipes.json` and `audio/provenance/voice.m5-voice-02.md` (first render: `voice.m5-voice-01.md`).

| Tool | Version | Licence | Use |
|---|---|---|---|
| Kokoro-82M (hexgrad), ONNX export onnx-community/Kokoro-82M-v1.0-ONNX | v1.0, revision 1939ad2a | Apache-2.0 | text to speech (the translator's voice) |
| misaki English dictionaries (hexgrad), read as data from the PyPI wheel | 0.9.4 | Apache-2.0 | word pronunciations for Kokoro |
| onnxruntime (Microsoft), scratch venv from PyPI | 1.32.0 | MIT | runs the Kokoro and Whisper graphs |
| numpy, scratch venv from PyPI | 2.5.5 | BSD-3-Clause and others | arrays in the Python adapters |
| eSpeak NG, Ubuntu 24.04 package | 1.51+dfsg-12build1 | GPL-3.0-or-later | the broken-translator garble and fallback phonemes; GPL-3 §2: its output is not a covered work |
| Whisper base.en (OpenAI), ONNX export onnx-community/whisper-base.en | revision 51eefc0a | Apache-2.0 (upstream model card) | QA only: machine transcription as an intelligibility check |

Attribution (Kokoro model card): "Kokoro-82M by hexgrad, Apache-2.0." Its training data includes Koniwa (CC BY 3.0) and SIWIS (CC BY 4.0) audio; the rest is permissive or synthetic. Shown in the game's Credits.

## Art, audio and fonts

- All current art is original, generated locally from tracked recipes; see `art/provenance/`. No third-party art or fonts are included; the translator voice clips are rendered with the third-party authoring tools above.
- The HUD uses the device's system monospace font. Two glyph fonts are bundled for alien script only (Klykk Clicktrade and the Silent Vault's relic glyphs, `art/pixellab/clean/font.*.ttf`, served from `public/assets/fonts/`): generated with PixelLab's font API in the owner-approved batch M6-ART-WORLD, candidate, one record each in `art/provenance/`. Neither the API nor the fonts' name tables carry a licence, copyright or terms text; PixelLab's terms for generated fonts are still owed before release (masterplan §09.1).
- PixelLab-assisted images (portraits, scenes, dock backdrops, item illustrations, species plates, creatures) are candidates from owner-approved batches, one record each in `art/provenance/`; the same terms record is owed.
- Audio: prototype synthesis (original, built at runtime) plus music and sound effects generated with PixelLab's music and sound-effect API (batch M5-AUDIO-01, candidate, owner-approved batch); one record per file in `audio/provenance/`. The API returned no licence or terms text; that record is still owed before release (masterplan §09.1).
