# Audio levels: M5-ART-03 part 1 (Pale Procession, chapter 5 effects)

Rendered offline in Chromium (Playwright, the built game at 844×390 @2x with `?e2e=1`) by the game's own check `beltbornAudioCheck` (`src/platform/audio/web-audio-engine.ts` `renderAll`): group level, master and limiter as in play; samples decoded by the browser the way the game decodes them; effects at their cue's sample gain, loops and music takes over their whole loop body. Seam: correlation of the 50 ms before the loop end with the 50 ms before the loop start, and the jump at the seam against a typical sample step. This is the same measure `npm run qa:capture` writes to `docs/testing/evidence/audio-levels.md`; the full capture was not run for this batch. **Nobody has listened.**

| Id | Source | Seconds | Peak dBFS | RMS dBFS | Seam |
|---|---|---|---|---|---|
| `hazard.band-warning` | synth | 1.05 | -11.7 | -24.9 | — |
| `hazard.band-hit` | synth | 0.28 | -12.9 | -31.2 | — |
| `mining.xenon` | synth | 0.64 | -17.8 | -30.1 | — |
| `industry.assembler` | synth | 0.78 | -16.3 | -26.5 | — |
| `industry.shipyard` | synth | 1.30 | -8.3 | -21.6 | — |
| `industry.hull-complete` | synth | 1.35 | -8.4 | -19.7 | — |
| `creature.maw-roar` | synth | 1.50 | -6.2 | -17.6 | — |
| `creature.maw-swallow` | synth | 1.16 | -8.5 | -21.4 | — |
| `creature.maw-hit` | synth | 0.40 | -12.0 | -27.4 | — |
| `creature.maw-crack` | synth | 1.12 | -9.2 | -22.4 | — |
| `expedition.launch` | synth | 1.60 | -7.8 | -21.5 | — |
| `loop.mining.xenon` | synth | 2.00 | -20.5 | -32.2 | — |
| `music.pale-procession.explore` | synth | 14.33 | -9.0 | -23.2 | — |
| `music.pale-procession.tension` | synth | 14.33 | -9.6 | -24.4 | — |
| `music.pale-procession.combat` | synth | 14.33 | -4.6 | -24.3 | — |
| `hazard.band-warning.sample` | sample | 1.35 | -6.3 | -23.1 | — |
| `hazard.band-hit.sample` | sample | 0.72 | -7.3 | -27.2 | — |
| `mining.xenon.sample` | sample | 0.58 | -16.5 | -31.4 | — |
| `industry.assembler.sample` | sample | 1.45 | -11.3 | -29.1 | — |
| `industry.shipyard.sample` | sample | 1.64 | -11.7 | -25.1 | — |
| `industry.hull-complete.sample` | sample | 1.64 | -7.1 | -21.0 | — |
| `creature.maw-roar.sample` | sample | 1.56 | -10.2 | -21.1 | — |
| `creature.maw-swallow.sample` | sample | 1.38 | -10.0 | -22.0 | — |
| `creature.maw-hit.sample` | sample | 0.56 | -17.3 | -29.5 | — |
| `creature.maw-crack.sample` | sample | 1.45 | -5.3 | -20.0 | — |
| `expedition.launch.sample` | sample | 1.64 | -9.2 | -20.0 | — |
| `loop.mining.xenon.sample` | sample | 2.20 | -17.5 | -29.7 | 0.987 / 0.7× |
| `music.pale-procession.calm.sample` | sample | 81.61 | -10.5 | -25.0 | 0.970 / 4.1× |
| `music.pale-procession.tension.sample` | sample | 71.03 | -10.4 | -25.0 | 0.995 / 0.3× |
| `music.pale-procession.combat.sample` | sample | 96.67 | -10.2 | -25.0 | 0.830 / 3.7× |

Other recorded region and title takes, for comparison: 15 takes, mean RMS -25.0 dBFS, loudest peak -8.9 dBFS. The Pale takes: mean RMS -25.0 dBFS.
