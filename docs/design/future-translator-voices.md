# Future work: the ship's translator, alien voices and translation fuzz

Status: **started** (M5-VOICE-01, 2026-11-30): chapter 1 voiced. **Reworked** (M5-VOICE-02, 2026-11-30) after the owner's verdict: pitch and formant movement in the voice itself, a vocal profile for each of the twelve peoples, the Klykk androgynous with stims; chapter 1 re-rendered, sample lines for the other peoples. Candidate audio awaiting the owner's listening. The rest of this page (translator quality, modules) is still the plan for later.

## The owner's idea

When you talk to alien captains, traders and other species, what you hear and read is your ship's translator at work, and translators are imperfect: sometimes it glitches, mistranslates or drops out. Give each alien a synthesised voice and lay distortion and digital fuzz over it, so a conversation sounds like a machine doing its best between two species.

## Fit with the masterplan

- §11 audio: aliens get "short original nonverbal greetings / speech texture; no mandatory voice acting"; full voice acting is out of scope (§15). So: **synthesised, non-verbal species voices** (procedural babble shaped like speech), never recorded or text-to-speech human language, which also keeps the game offline with no voice assets to license.
- §12.2 languages and v1.1 §4: a "basic translator" already exists in the design ("Something about ore and a debt" at low fluency; fuller meaning at conversational and specialist ranks; glyph tokens always shown with an accessible text equivalent; "optional translator or friendly NPC always solves required story communication"; "no mandatory timed vocabulary test").
- What exists in the build: Clicktrade with fluency ranks and per-rank translations (`src/domain/language.ts`, `translate`), glyph tokens in dialogue and radio chatter, an "Alien chatter" volume slider, and the synthesised Klykk click cues (`content/audio.json`, `src/audio/synth.ts`). Humans (Mara, Ivo, Kade, Dory) speak Trade Basic and need no translator.

## Owner direction (2026-11-28, follow-up)

"We are able to get away with AI-sounding voices because they're supposed to be synthetic and odd sounding." So the translator may **speak the translated line aloud** in a deliberately synthetic voice (text-to-speech is acceptable here precisely because it is the ship's machine talking), layered over the species' own synthesised babble and the translator's distortion. Nobody pretends to be the alien, so this stays clear of the masterplan's "no voice acting" scope (no human actors, no performance), but it is still a scope addition the owner has now asked for.

Routes considered on 2026-11-28: browser speech (`speechSynthesis`, cannot be routed through Web Audio, so no fuzz), pre-rendered clips from a paid TTS service, or a bundled offline engine. The owner chose **pre-rendered clips** then; on 2026-11-30 the owner asked to start, chapter 1 first, introduced in play as a balky translator the player has to bang into working.

## Chosen route (M5-VOICE-01, 2026-11-30)

**Pre-rendered clips from Kokoro-82M (Apache-2.0), run through an offline translator chain at authoring time; eSpeak NG only for the broken-translator garble.** Nothing TTS ships in the game: the game plays small tracked MP3s on its Voices group. The owner approved Kokoro after research (Decisions, 2026-11-30) and allowed the Hugging Face download hosts for it.

### Survey (offline engines from apt, PyPI, npm and Hugging Face)

Checked against the package metadata and licence texts on this machine (`apt-cache show`, the packages' `copyright` files, PyPI JSON, the Hugging Face API and model cards), 2026-11-30.

| Option | Official identity | Licence: tool / voice data / output | Quality for a translator | Footprint | Verdict |
|---|---|---|---|---|---|
| **Kokoro-82M** v1.0, ONNX export | `hexgrad/Kokoro-82M` (rev `f3ff3571`) and its official export `onnx-community/Kokoro-82M-v1.0-ONNX` (rev `1939ad2a`), run with `onnxruntime` 1.32.0 (Microsoft, MIT, PyPI) | Apache-2.0 / Apache-2.0 (training data permissive or synthetic, with CC BY 3.0 Koniwa and CC BY 4.0 SIWIS audio, attributed) / output unrestricted | natural, clear, 54 voices in 8 languages; a machine voice once the chain is on it | 325 MB model + 0.5 MB per voice, authoring machine only; venv 141 MB | **chosen** (loaded from ONNX and `.bin` arrays only, never the PyTorch pickles; SHA-256s checked) |
| **eSpeak NG** 1.51 | Ubuntu 24.04 `espeak-ng` / `espeak-ng-data` 1.51+dfsg-12build1, Debian Accessibility Team | GPL-3.0-or-later / same (its own formant data) / output not covered (GPL-3 §2: "The output from running a covered work is covered by this License only if the output, given its content, constitutes a covered work") | robotic formant speech, 131 voices: ideal for garble and the wrong-language burst, too harsh for whole lines | 1 MB + 12 MB data | **used** for the no-language-detected garble, the French burst and fallback phonemes; authoring time only, nothing GPL ships |
| espeakng-loader 0.2.4 | PyPI, thewh1teagle; bundles an eSpeak NG library and data | no licence in its PyPI metadata; bundles GPL-3 eSpeak NG | same as eSpeak NG | 10 MB wheel | not needed: the distro package is the better-identified source of the same engine |
| misaki 0.9.4 | PyPI, hexgrad (the G2P Kokoro was trained with) | Apache-2.0 | best phonemes for Kokoro | its English mode needs spaCy and a spaCy model fetched from GitHub (blocked); requires Python < 3.13 | **dictionaries only**: its `us_*`/`gb_*` JSON lexicons are read as data (SHA-256s checked); unknown words fall back to eSpeak IPA mapped as misaki maps it |
| kokoro (PyPI) | hexgrad | Apache-2.0 | reference pipeline | needs PyTorch; PyPI's Linux torch wheel pulls gigabytes of CUDA, and the CPU wheels' host is not allowed | rejected (size; and it loads `.pth` pickles) |
| kokoro-onnx 0.6.1 | PyPI, thewh1teagle | no licence in PyPI metadata; depends on phonemizer (GPL) | same model | small | not needed: a 200-line adapter does the same with only onnxruntime and numpy |
| Flite 2.2 | Ubuntu `flite` 2.2-6build3 (CMU, Debian Accessibility Team) | BSD-style CMU licence (some files GPL-2) / built-in CMU voices / output free | old diphone/clunit voices, very robotic | 0.6 MB | viable but clearly worse than Kokoro; not needed alongside eSpeak NG |
| MBROLA voices | Ubuntu `mbrola` (multiverse) + `mbrola-*` databases | each database has its own terms; many forbid commercial use (en1's are tied to the ROGER database and the MBROLA program's terms) | dated diphone voices | 6 MB per voice | **rejected**: per-voice licences, several non-commercial; the recipe schema refuses `mb-*` voices |
| Piper | `piper-tts` 1.8.0 (PyPI), The Home Assistant Authors (OHF-Voice) | engine GPL-3.0-or-later (PyPI metadata); many English voices trained on research-only datasets | good | models from Hugging Face | rejected in the owner's research (Decisions, 2026-11-30) |
| XTTS-v2, F5-TTS, Fish Speech, Llasa | Hugging Face | non-commercial model licences | very good, cloning | GPU-sized | rejected (non-commercial) |
| Cloud TTS (any provider) | — | provider terms, per-character cost | very good | network at authoring time | rejected (network, terms, cost; the game stays offline) |
| Browser `speechSynthesis` | — | device voices | varies by phone | none | rejected: cannot be routed through Web Audio, so no translator chain |

### How it is built

- `tools/voice/render.ts` (authoring tool; never in CI, `npm run check` or the build) reads `audio/voice/recipes.json`: per voiced line, its segments (engine, voice, speed, text; mandible-click runs; pauses), the preset for its translator state and the species flavour. Engines are adapters (`kokoro` through `tools/voice/kokoro.py`, `espeak` through the system binary), so another engine is one more adapter.
- The translator chain (`tools/voice/chain.ts`, seeded per line, byte-identical re-renders): stutters, pitch warble from a modulated delay, ring modulation, flanger, a comms band-pass, Klykk mandible clicks in the pauses, bit-crush with sample-rate reduction, dropouts, data chirps, crackle, a final gentle low-pass, then a lookahead limiter and levelling to -18 LUFS with true peak at most -2 dBTP. Presets: `light`, `working` (the default), `heavy`, `booting`, `dead` (no language detected), `system` (the translator's own status lines).
- Clips: `audio/voice/clean/<line-id>.mp3` (mono 48 kbps 24 kHz) with `index.json` measurements; `npm run art:compile` checks each against its hash and the batch provenance record (`audio/provenance/voice.m5-voice-01.md`) and copies it to `public/assets/audio/voice/`.
- Content: a dialogue node may carry `voice` (its clip id), `glitch` (warm-up frames and authored mistranslations, each validated to resolve to the real line) and `fx: "smack"`.
- The game: a **Voices** volume group with its own slider and a **Translator voices** switch in Settings; each line's clip starts when the line first appears, the previous one fades out on advance, music dips under speech, a clip that is missing, slow or switched off is simply skipped (subtitles carry every line). Reduce motion skips the shake and the glitch frames.
- First voiced: chapter 1, Brrk-of-Seven and the translator's introduction (11 clips). Evidence and the owner's listening set: `docs/testing/evidence/m5-voice-01/`.

## Voice motion and species profiles (M5-VOICE-02, 2026-11-30)

The owner on chapter 1: "cool", but more distortion and more pitch change in the vocals themselves, not just fuzz on top; keep the repeats; a specific vocal profile per race; the Klykk neither male nor female, mid-pitched, with little vocal stims.

- **Voice stages before the fuzz** (`tools/voice/motion.ts`): word repeats with a pitch step ("con- con- contraption", each repeat a few semitones away), then TD-PSOLA pitch-synchronous overlap-add driven by a per-frame curve (base shift, slow drift, LFO wobble, sudden jumps on stressed syllable onsets, the repeats' steps; optionally flattened toward one pitch or snapped to a step grid) with a per-grain formant resample, then chorus or double voices for collectives and symbionts, then tape slow-downs (speed and pitch sag on a word) and granular stretches (a word drawn out). Seeded per line; byte-identical re-renders.
- **Profiles** (`audio/voice/profiles.json`, validated by `tools/voice/recipes.ts` against `content/species.json`): one per people plus the translator's own voice. Each sets the Kokoro voice or blend (style vectors averaged), pitch and formant placement, motion, glitch rates, chain colour (species ring, comb, chorus, double) and the species' procedural stims (`tools/voice/stims.ts`). Each translator preset scales the motion (`motion` in the recipes): system lines barely move, working is the profile as written, booting and dead bend it hardest.
- **Klykk**: `af_heart` and `am_puck` averaged half and half (measured 158 Hz median, between 203 and 117 Hz), formants 3% darker, a busy quick pitch life; clicks, tics, chirps, hums and trills between phrases and in pauses, all synthesised.
- Humans need no translator and stay unvoiced; PIP stays unvoiced.
- Evidence and the owner's listening set: `docs/testing/evidence/m5-voice-02/`.

## Design sketch

1. **Species voices (synthesised).** A small formant-style voice per species in the existing Web Audio synth: Klykk clicks and mandible rasps, Nimbri chirped whistles, Varkuun low rumbles, others to match the species notes. A line is "spoken" as a short babble whose rhythm follows the text (syllable count from the line length, pauses at punctuation), with each character's pitch and tempo from a voice card. Short bursts only (the masterplan's 2–6 line dialogue), skippable, on the dialogue volume group. PIP gets a clean synthetic chirp voice; humans get none or a short radio squelch.
2. **The translator layer.** Each alien line passes through the ship's translator, which has a quality score: lower with poor fluency in that language, a basic or damaged translator module, heat or static hazards (vents, the Glass Shoal's static), or a weak signal at range; higher with fluency and translator upgrades.
   - **Audio**: the voice is run through a translator chain whose strength follows the quality: bit-crush, sample-rate reduction, ring-mod warble, band-pass "radio" colour, crackle bursts and short dropouts. A clean translator still sounds faintly digital.
   - **Text**: at low quality, words arrive scrambled into glyph noise and resolve into text (a pixel-friendly type-on), with an occasional bracketed uncertainty (`[ore?]`), a word left as a glyph, or a comic mistranslation corrected a beat later. At high quality, clean text with the glyph line above it as today.
   - **Never hides meaning for good**: the final text always settles into the per-rank translation the language system already authors; a "Clean translator" accessibility setting turns off text scrambling and audio distortion; Reduce motion disables glitch animation; screen readers get the settled text.
3. **Translator as equipment.** A translator module line (basic → linguistic suite → specialist decoder, the masterplan's "harmonic signal decoder" at the top), so upgrades are felt as cleaner voices and fewer glitches. Ties into the specialty mini-games note (`future-specialty-minigames-and-cargo.md`, linguistics): a badly garbled line could offer a short optional "tune the translator" moment.
4. **Comedy and story.** Authored mistranslations are a humour tool (masterplan: humour from alien assumptions and business): a few hand-written "translator errors" per character, shown at low quality and corrected at higher fluency. Story-critical lines are always authored clean (masterplan: required communication is always solvable).

## Systems a first ticket needs

- Voice cards per species and per named alien (pitch, tempo, timbre), in content, validated.
- A pure translator-quality function (fluency, module, hazards, distance) shared by the dialogue panel and the audio routing.
- Synth voices and the distortion chain in `src/audio` and the Web Audio engine; measured offline like the other cues (`docs/testing/evidence/audio-levels.md`), with peaks and loudness checked.
- The dialogue panel's scramble-and-resolve text; the accessibility setting; reduced motion.
- Authored mistranslation variants in dialogue content (optional per line), validated to resolve to the real line.

## Owner decisions needed before building

- How strong the effect should be by default (charming fuzz vs. hard to understand), and whether the "clean translator" setting is on or off by default.
- Whether translator quality is a real progression (modules, fluency) or presentation only.
- Which species get voices first (suggested: the Klykk, since Brrk, Tikk and Zekk already speak in the campaign and Clicktrade exists).
