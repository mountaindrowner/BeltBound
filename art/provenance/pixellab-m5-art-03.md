# PixelLab batch M5-ART-03 (part 1: Pale Procession theme, chapter 5 effects, the Comet Maw; part 2: the Pale cast portraits)

Batch-level record for part 1. Each cleaned asset has its own record: images in `art/provenance/<id>.md` (read by the art compiler), audio in `audio/provenance/<id>.md` (read by the audio step of `npm run art:compile`). Part 2 (portraits for chapter 5's new speakers) is recorded in its own section at the end of this page.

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

## Part 2: the Pale cast portraits

### Cap and spend

- Limit for this part: at most 300 of the 499 subscription generations part 1 left; stop line 6547.7. Manifest: the `part2` section of `art/pixellab/manifest-m5-art-03.json`, committed before the first call (expected about 100). Two reroll prompts were added to it and committed before their calls (`reroll` on Auntie Ool, `editReroll` on Rill).
- **Used by part 2: 120 subscription generations in 12 calls**, all charged at 10: 5 `POST /v2/generate-image-v2` (96×112, transparent, 32-colour cap, 4 candidates each: Nim, Tave, Auntie Ool twice, Rill) and 7 `POST /v2/edit-images-v2` (`edit_with_text` on 4 copies of the cleaned neutral: Nim eager, Tave sceptical, Ool pleased and concerned, Rill singing, and Rill unimpressed twice). Counted from each response (`usage` and `responseMeta.billing_usage`, 10 each; `usage_cost_usd` about 0.080 reported with `billing_usage.usd` 0: billed in subscription generations).
- Balance: **6847.7 before the first call and 6727.7 after the last: the same 120.** Read before and after every call (in each raw sidecar); every call ran alone and every reading moved by exactly 10.
- **Batch total: 221 of the 600 cap (part 1: 101, part 2: 120); 379 remain.** Part 2 stayed 180 under its 300 limit.
- Calls ran one at a time from throwaway scratch scripts in the session's scratchpad (a pilot base for Nim, looked at 1× and 4×, then sub-batches of three calls with a look between them), never from repo scripts or CI. Auth was injected by the environment's proxy; no key was sent, printed or stored.
- Paid for but not used: the first Auntie Ool call (4 candidates with a human grandmother's face on the gas sac) and the first Rill unimpressed call (all 4 shrank and raised the figure, leaving the bottom 20 rows empty), plus the unpicked candidates of every call. All stay in raw/ unmodified.

### What was made (all candidate)

- `portrait.ool.auntie` (neutral, pleased, concerned): an Ool, a translucent lilac gas sac like a jellyfish bell with trailing ribbon tendrils, a brass and leather breathing harness with a valve and curled tube, round spectacles, a dusty-rose knitted shawl and brass route beads.
- `portrait.nimbri.rill` (neutral, singing, unimpressed): a Nimbri built from Sorrel Vane as style image and species reference (beak, fan crest, large eyes, high collar), a different person in russet-red and coral plumage with amber crest tips, an indigo singer's mantle edged with small brass bells, a brass tuning fork.
- `portrait.eidu.nim` (neutral, eager) and `portrait.eidu.tave` (neutral, sceptical): the first Eidu portraits. From the masterplan's "ribbon-bodied symbiotic beings around small hosts": one long flat glossy ribbon rising into a smooth tapered head with large eyes and two swept-back fins, wound in coils around a small round host creature nestled at chest height. Nim is teal to mint with glowing tag spots, goggles, a satchel and a map; Tave (made with Nim's cleaned neutral as species reference) is deep indigo with teal edges and gold square tags, heavy-lidded gold eyes, a slate collar band with a brass clasp, square reading lenses and a policy tablet.
- Art choices the content does not state: that each Eidu is a ribbon being with its own small host (the host is drawn as a companion in the coils, not as a speaker), the Eidu colours (from the palette's `eidu-ribbon` ramp for Nim; indigo for Tave to tell them apart), Rill's warm plumage (Sorrel is slate-blue), Auntie Ool's spectacles and shawl. Candidate looks for the owner to confirm.

### Method

- Bases as M5-ART-02: Mara Venn's cleaned neutral as the style image for Ool and the Eidu, Sorrel's for Rill; every picked base already met the gates (96×112, hard alpha, 32 colours) and is used as generated. Expressions: per-colour remap of the chosen raw onto its neutral's colours (nearest in CIELAB; alpha mask identical, no pixel moved), checked against the raw at 3×.
- Face centres for the 48 px crops chosen by looking at the crops at 4×: Ool [50, 42], Rill [58, 40], Nim [58, 30], Tave [60, 30].
- `npm run art:compile -- --update-hashes` added the 10 new portrait hashes and nothing else; the portrait review sheet `art/review/portrait-candidates.png` was regenerated with `npm run art:review`.

### Evidence

- `docs/testing/evidence/m5-art-03/portraits/`: contact sheets at 1× and 3× (the new cast's every expression above Sorrel, Mara, Zekk, Vess and PIP), and one dialogue screenshot per new speaker and expression from the built game at 844×390 @2× (the conversation reached by real `Talk` and `ResolveChoice` commands, saved and loaded into the preview build). Nim's neutral appears in no line (both of Nim's lines are tagged eager), so it is shown only on the contact sheets and as the fallback.

### Terms

- Not found. `GET /v2/openapi.json` (read again 2026-11-28) has no `termsOfService` or `license` field and no response carried licence text; the environment's proxy refused www.pixellab.ai, so the terms page was not read. The terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights or that every result is safe to commercialise.

### Approval

- Everything is **candidate** until the owner decides in `docs/production/ART_REVIEW.md`.
