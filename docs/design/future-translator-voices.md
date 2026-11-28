# Future work: the ship's translator, alien voices and translation fuzz

Status: **owner idea, recorded for later** (2026-11-28). Not scheduled or built.

## The owner's idea

When you talk to alien captains, traders and other species, what you hear and read is your ship's translator at work, and translators are imperfect: sometimes it glitches, mistranslates or drops out. Give each alien a synthesised voice and lay distortion and digital fuzz over it, so a conversation sounds like a machine doing its best between two species.

## Fit with the masterplan

- §11 audio: aliens get "short original nonverbal greetings / speech texture; no mandatory voice acting"; full voice acting is out of scope (§15). So: **synthesised, non-verbal species voices** (procedural babble shaped like speech), never recorded or text-to-speech human language, which also keeps the game offline with no voice assets to license.
- §12.2 languages and v1.1 §4: a "basic translator" already exists in the design ("Something about ore and a debt" at low fluency; fuller meaning at conversational and specialist ranks; glyph tokens always shown with an accessible text equivalent; "optional translator or friendly NPC always solves required story communication"; "no mandatory timed vocabulary test").
- What exists in the build: Clicktrade with fluency ranks and per-rank translations (`src/domain/language.ts`, `translate`), glyph tokens in dialogue and radio chatter, an "Alien chatter" volume slider, and the synthesised Klykk click cues (`content/audio.json`, `src/audio/synth.ts`). Humans (Mara, Ivo, Kade, Dory) speak Trade Basic and need no translator.

## Owner direction (2026-11-28, follow-up)

"We are able to get away with AI-sounding voices because they're supposed to be synthetic and odd sounding." So the translator may **speak the translated line aloud** in a deliberately synthetic voice (text-to-speech is acceptable here precisely because it is the ship's machine talking), layered over the species' own synthesised babble and the translator's distortion. Nobody pretends to be the alien, so this stays clear of the masterplan's "no voice acting" scope (no human actors, no performance), but it is still a scope addition the owner has now asked for.

Technical routes (choose before building):

| Route | Offline | Cost | Can we add the fuzz? | Notes |
|---|---|---|---|---|
| Browser speech (Web Speech API `speechSynthesis`) | usually, voices vary by device | free | **no**: its audio cannot be routed through Web Audio | quick prototype only; inconsistent across phones and native WebViews |
| **Pre-rendered TTS clips** (each authored line spoken once by a TTS service at authoring time, stored as small compressed files) | yes | per-character cost from the provider | **yes**: the game runs the clip through the translator chain live | recommended; needs an owner-approved provider, a licence check for commercial use and voice-cloning terms, a budget and a provenance record per clip (like the PixelLab batch); no provider is connected in this environment |
| Bundled offline TTS engine (e.g. eSpeak-style WASM) | yes | free | yes | robotic in a way that may suit the translator; licences (often GPL) need checking before bundling; adds bundle size |

**Owner decision (2026-11-28): pre-rendered clips, later.** The route is chosen; the work is deferred until a TTS provider is approved (licence, budget).

Recommended plan: prototype the *feel* with the species babble and distortion chain (no TTS) plus the browser voice as a stand-in; then, with an approved provider, pre-render translator voices per language (one voice per translator tier rather than per character keeps it machine-like and cheaper), store them under `art/`-style tracked sources with provenance, and play them through the same chain. Subtitles stay primary; voice is optional with its own volume slider and off by a setting.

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
