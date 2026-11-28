# Audio levels: M5-ART-04 part 1 (Nacre Gardens, chapter 6 effects)

Rendered offline in Chromium (Playwright, the built game at 844×390 @2x with `?e2e=1`) by the game's own check `beltbornAudioCheck` (`src/platform/audio/web-audio-engine.ts` `renderAll`): group level, master and limiter as in play; samples decoded by the browser the way the game decodes them; effects at their cue's sample gain, loops and music takes over their whole loop body. Seam: correlation of the 50 ms before the loop end with the 50 ms before the loop start, and the jump at the seam against a typical sample step. This is the same measure `npm run qa:capture` writes to `docs/testing/evidence/audio-levels.md`; the full capture was not run for this batch. **Nobody has listened.**

| Id | Source | Seconds | Peak dBFS | RMS dBFS | Seam |
|---|---|---|---|---|---|
| `creature.glass-chime` | synth | 1.50 | -5.8 | -18.6 | — |
| `creature.glass-shatter` | synth | 0.97 | -5.6 | -22.1 | — |
| `creature.glass-calm` | synth | 1.55 | -8.9 | -21.9 | — |
| `fauna.shardling` | synth | 0.53 | -15.8 | -32.9 | — |
| `fauna.spore-burst` | synth | 0.55 | -10.0 | -25.9 | — |
| `fauna.crawler-shell` | synth | 0.36 | -18.8 | -35.6 | — |
| `scan.organism` | synth | 1.04 | -11.5 | -23.2 | — |
| `vault.console` | synth | 1.05 | -13.9 | -26.0 | — |
| `vault.power-route` | synth | 1.34 | -11.1 | -21.9 | — |
| `vault.sentry` | synth | 1.26 | -14.6 | -23.2 | — |
| `vault.open` | synth | 1.61 | -6.0 | -19.5 | — |
| `lab.process` | synth | 1.59 | -20.3 | -30.1 | — |
| `music.nacre-gardens.explore` | synth | 15.55 | -9.7 | -24.9 | — |
| `music.nacre-gardens.tension` | synth | 15.55 | -10.2 | -26.0 | — |
| `music.nacre-gardens.combat` | synth | 15.55 | -6.3 | -25.9 | — |
| `creature.glass-chime.sample` | sample | 1.64 | -9.5 | -21.0 | — |
| `creature.glass-shatter.sample` | sample | 1.46 | -5.6 | -20.1 | — |
| `creature.glass-calm.sample` | sample | 1.54 | -13.6 | -23.1 | — |
| `fauna.shardling.sample` | sample | 0.90 | -13.2 | -29.1 | — |
| `fauna.spore-burst.sample` | sample | 0.64 | -9.7 | -27.3 | — |
| `fauna.crawler-shell.sample` | sample | 0.88 | -11.9 | -28.2 | — |
| `scan.organism.sample` | sample | 1.31 | -19.2 | -28.2 | — |
| `vault.console.sample` | sample | 1.17 | -18.3 | -27.1 | — |
| `vault.power-route.sample` | sample | 1.64 | -12.8 | -25.1 | — |
| `vault.sentry.sample` | sample | 1.45 | -8.2 | -22.1 | — |
| `vault.open.sample` | sample | 1.61 | -8.6 | -20.1 | — |
| `lab.process.sample` | sample | 1.64 | -13.7 | -29.1 | — |
| `music.nacre-gardens.calm.sample` | sample | 87.15 | -8.5 | -25.0 | 0.998 / 0.1× |
| `music.nacre-gardens.tension.sample` | sample | 90.90 | -10.8 | -25.0 | 0.993 / 4.9× |
| `music.nacre-gardens.combat.sample` | sample | 71.19 | -10.9 | -25.0 | 0.983 / 4.6× |

Other recorded region and title takes, for comparison: 18 takes, mean RMS -25.0 dBFS, loudest peak -8.9 dBFS. The Nacre Gardens takes: mean RMS -25.0 dBFS.

Per-cue in-mix targets (written in the manifest before generation) against the measured sample RMS: `creature.glass-chime` -20 / -21.0, `creature.glass-shatter` -19 / -20.1, `creature.glass-calm` -22 / -23.1, `fauna.shardling` -28 / -29.1, `fauna.spore-burst` -26 / -27.3, `fauna.crawler-shell` -27 / -28.2, `scan.organism` -27 / -28.2, `vault.console` -26 / -27.1, `vault.power-route` -24 / -25.1, `vault.sentry` -21 / -22.1, `vault.open` -19 / -20.1, `lab.process` -28 / -29.1 dBFS: every one 1.0-1.3 dB under its target, the offset the M5-ART-03 and addendum cues show (the predicted 3.4 dB limiter makeup is a mix average). The three Nacre Gardens takes sit at -25.0 dBFS, where the other 18 recorded takes sit; the calm take's peak (-8.5 dBFS) is the loudest recorded music peak by 0.4 dB. Seams on the browser-decoded buffers: calm r 0.998 / 0.1×, tension 0.993 / 4.9×, combat 0.983 / 4.6× (the test bounds are r > 0.8 and a jump under 8×).
