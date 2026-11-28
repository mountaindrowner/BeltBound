# PixelLab batch M5-ART-03, part 1 (Pale Procession theme, chapter 5 effects, the Comet Maw)

Batch-level record for part 1. Each cleaned asset has its own record: images in `art/provenance/<id>.md` (read by the art compiler), audio in `audio/provenance/<id>.md` (read by the audio step of `npm run art:compile`). Part 2 (portraits for chapter 5's new speakers) is recorded separately by the session that runs it.

## Approval, cap and spend

- Owner approval: 2026-11-28, `docs/production/DECISIONS.md` "PixelLab batch 3 (chapter 5)": portraits for chapter 5's new speakers (2–4 expressions each), the Pale Procession theme (calm, tension and combat loops), the Comet Maw creature art, and comet, xenon and shipyard sound effects; hard cap **600 subscription generations** (`subscription.generations` in `GET /v2/balance`; 6948.7 before the batch). Part 1 was given at most 300 of them.
- Manifest: `art/pixellab/manifest-m5-art-03.json`, committed before the first call (expected about 140 generations).
- **Used by part 1: 101 subscription generations in 32 calls**, all charged: 3 `POST /v2/music` (30), 3 `POST /v2/music/{id}/loop` (12), 23 `POST /v2/sound-effects` (24: 21 clips of up to 1.6 s at 1 each, one 3.2 s loop at 2, and none refused or silent), 1 `POST /v2/generate-image-v2` (15, four 160×160 candidates) and 2 `POST /v2/edit-images-v2` (20). Counted from each response (`quoted_generations` for audio, where `usage` was `null`; `usage`/`billing_usage` for images). The balance read **6948.7 before the first call and 6847.7 after the last: the same 101**. The pilot's two calls (the calm base song and the creature) overlapped, so their sidecars' before/after readings overlap too; every later call ran alone.
- **Left for part 2 (portraits): 499 of the 600** (the 300 part-1 limit is 199 under).
- Calls ran from throwaway scratch scripts in the session's scratchpad (a pilot of one song and one creature call, then sub-batches of two to eight requests, the balance read before each), never from repo scripts or CI. Auth was injected by the environment's proxy; no key was sent, printed or stored.
- Not used in the game, though paid: the unpicked take of every music request and loop request (each makes two), and the unpicked effect takes (each one-shot cue had two takes).

## What was made (all candidate)

- Music `music.pale-procession` (region `system.pale`): a calm base song in E dorian at 72 BPM (glassy bell melody, celesta, fretless bass, airy pad, frame-drum procession pulse), and tension and combat as `restyle_song_id` versions of it (the same melody), each made a seamless loop with `/v2/music/{id}/loop` and cut at the returned points; bodies 81.6, 71.0 and 96.7 s. `instrumental: true`, vocals, choir, heavy sub-bass, 808 and long fade-outs excluded. The theme entry in `content/audio.json` was missing in this branch, so a minimal synthesised entry of the same shape was added (E dorian, 72 BPM); the Pale branch's own synthesised theme replaces its recipe when merged, and only the `samples` here belong to this batch.
- Effects (11 one-shot cues and 1 loop, each with a synthesised fallback in `content/audio.json`): `hazard.band-warning`, `hazard.band-hit`, `mining.xenon`, `loop.mining.xenon`, `industry.assembler`, `industry.shipyard`, `industry.hull-complete`, `creature.maw-roar`, `creature.maw-swallow`, `creature.maw-hit`, `creature.maw-crack`, `expedition.launch`. They are not routed to game events in this branch (the chapter 5 mechanics branch does that); `tests/unit/audio.test.ts` lists them as awaiting a route and fails as soon as one is routed, so the list is emptied on merge.
- Creature `creature.comet-maw` (160×160, top-down facing north, pivot at the centre, 12 palette colours) and two states made by editing it: `creature.comet-maw.telegraph` (jaw wide open, glowing throat) and `creature.comet-maw.damaged` (plates cracked and missing, violet core). Compiled into the sprite atlas by `npm run art:compile` (`tools/art/lib/build.ts` `addBespokeCreatures`); a recipe or generated placeholder with the same id is replaced (its anchors and collision radius kept).

## Method

- Audio exactly as M5-AUDIO-01 (`audio/provenance/pixellab-m5-audio-01.md`): takes chosen by measurement (duration, integrated loudness, loudness range, true peak, the share of energy under 60 Hz and at 60-250 Hz, 20 ms envelopes) and by looking at spectrograms; raw loop seams checked (0.5 s after the loop end against 0.5 s after the loop start: r 0.992-0.9994); cleaned with `node tools/audio/clean.ts` (recipes in `audio/pixellab/clean-recipes.json`, unchanged tool): music one linear gain to -16 LUFS (measured -16.4 to -16.5), effects peak-normalised to -1.5 dBFS with fades and the 10 ms lead-in, the xenon loop crossfade-looped.
- Gains: music takes at the predicted in-mix level of every other recorded take (file RMS + gain + music group + 3.4 dB limiter makeup = -24.08 dBFS); each effect at the per-cue in-mix target written in the manifest before generation (frequent hits -26 to -30 dBFS, machinery -24 to -28, telegraphs and set pieces -19 to -22); the xenon loop at the level of `loop.mining.ice`.
- Browser check (the game's own `beltbornAudioCheck` in Chromium; `docs/testing/evidence/m5-art-03/audio-levels.md`): the three Pale takes measure -25.0 dBFS RMS each, as the 15 other recorded takes do; their seams r 0.970 / 0.995 / 0.830 with jumps 4.1× / 0.3× / 3.7× a typical step (the combat take's is the lowest correlation of the recorded music, a drum-heavy take; its seam spectrogram shows no click). The effects measure 1-2 dB under their predicted targets, the same offset the earlier batch's addendum cues show; the loudest new peak is -5.3 dBFS.
- Images: the base was generated with the game palette as `target_palette` (33 colours of seven ramps, at most 24 per image), so the pick is used byte for byte. The edit endpoint takes no palette, so the two states were remapped per colour onto the palette (no pixel moved; details in each record). The palette has no saturated cyan, so the states' glow is paler than PixelLab drew it.
- Looked at 1×, 2×, 3× and 4× nearest-neighbour, and drawn from the built game's compiled assets (registry, atlas, background layers) at the game's own scale for 844×390 @2x against Anchor's Blue Dusk and Kepler's Narrow Crossing, beside the Kestrel for scale (`docs/testing/evidence/m5-art-03/`). That is not a live encounter: the Comet Maw fight is not in this branch.

## Storage

- Raw: every effect take, every image candidate, the chosen music takes and every sidecar are in `audio/pixellab/raw/` and `art/pixellab/raw/` unmodified. The 9 unpicked music takes (base songs, restyles and loop takes no cleaned file comes from, 31 MB) are not in git: they are kept unmodified under `artifacts/pixellab-audio-raw-unpicked/` in the batch worktree and stay in the PixelLab library (each sidecar has the song id and `audio_url`).
- Cleaned: `audio/pixellab/clean/` (with `index.json`) and `art/pixellab/clean/`. `npm run art:compile` checks and copies them; it never calls PixelLab.

## Terms

- The OpenAPI document (`GET /v2/openapi.json`, read 2026-11-28 by this session; its `info` has a title, description and version only) has no `termsOfService` or `license` field, and no response of this part carried licence or terms text. The terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.

## Approval

- Everything is **candidate** until the owner decides in `docs/production/ART_REVIEW.md`. Nobody has listened to any of the audio.
