# Cadence and pauses pass, voiced (M6-TEXT-05)

The writing pass is recorded line by line in `narrative/passes/2026-12-04-cadence.md`. This report covers the voice side. The author cannot listen; every number comes from a measurement or a speech recogniser, and every changed clip is a candidate until the owner listens.

**Re-rendered.** `lines.ts` rewrote the recipes of the 59 reworded pages (58 nodes). `--list-stale` listed exactly those 59, and the 73 ellipses that only became `…` made no clip stale. `--stale` rendered the 59; afterwards `--list-stale` lists 0. Cast, profiles, presets and recipes.json are untouched.

**Byte-identical check (`changed-clips.txt`).** 60 of 936 files under `audio/voice/` changed, excluding the generated recipes: the 59 clips plus `clean/index.json`. 876 are identical, nothing added or removed. Clips by speaker: Quill 11, Kade 9, Rook 8 (one is in `kade-hearing`), Mara 6, Varga 5, Ivo 4, Prism 3, Vess 3, Rill 2, Banda 2, and 1 each for Sorrel, Ool, Nim, Ink, Pell and PIP.

**Intelligibility (`asr.json`).**

| Set | Clips | Median before → after | Mean before → after |
|---|---|---|---|
| All changed clips | 59 | 3.7% → 4.0% | 5.3% → 6.7% |

Mean by file prefix, before → after: Varga 1.0→1.0, Quill 5.4→4.1, Rook 1.8→9.0, Kade 3.4→4.2, Mara 5.2→4.7, Ivo 6.0→11.5, Banda 4.8→4.8, Sorrel 2.4→14.3, Vess 12.3→11.3, the Zekk file's Banda line 4.7→7.7, Ool 22.2→31.1, Rill 2.9→0, Nim 11.1→4.0, Prism 12.0→15.9, Ink 15.0→22.5, Pell 2.2→0, PIP 3.1→0.

Largest rises:
- `rook-permit.note.p3` 0→42.9%: "Larger ships" heard as "Not a ship"; the page is now 7 words. Listen.
- `prism-under-rain-vault.waiting` 11.8→27.8%.
- `sorrel-harbourmaster.rules.p2` 2.4→14.3%: the misheard words are in the unchanged first sentence.
- `ivo-first-hull.sold` 0→10%: "Ivo" heard as "I vote".
- `auntie-ool…patient` 22.2→31.1%.

No speaker's mean rose more than 12 points.

**Does `…` make an audible pause? (`pauses.json`)** Mostly not. `readAloud` maps `…` to `...` and `kokoro.py` maps it back to the `…` token, which Kokoro speaks like a light comma. Measured on the 14 clips where only a pause was added, with 10 ms RMS frames, quiet = 20 dB under the 95th percentile, gaps of 50 ms or more:

| Clip | Change | Gap before → after | Clip length change |
|---|---|---|---|
| `kade-crown-call.call.p2` | "Owners… always" | none → 80 ms | +0.02 s |
| `mara-haul-done.sore-winner` | "won… but" | none → 50 ms | +0.07 s |
| `kade-first-call.call.p3` | "know… that" | under 50 ms | 0.00 s |
| `rook-helix-gate.ship.p2` | "; " became ". …" | 130 → 290 ms | +0.05 s |
| `mara-crownbreaker.held.p2` | ". …It suits you" | 410 → 600 ms | +0.10 s |
| `banda-crown-watch.register` | new full stop, plus "then…" | 540 ms at the full stop | +0.50 s |
| `pip-chapter-six.good` | fragment | comma → 410 ms | +0.13 s |

A Kokoro full stop is about 300–450 ms. Conclusion: a `…` inside a sentence is not heard as a tactical pause; one after a full stop is slightly longer than normal. Proposal: render `…` as explicit silence using the existing `pause` segments in `render.ts` (follow-up ticket M6-TEXT-05b).

**Checks.** validate:content ok. check exit 0 (1,080 tests; one CPU-contention timeout on the first run, clean re-run). build exit 0. qa:capture not run.

**Not verified.** No listening; Whisper only; not seen in the dialogue box.
