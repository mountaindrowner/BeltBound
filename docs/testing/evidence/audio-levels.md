# Audio levels (prototype synthesis and recorded samples)

Rendered offline in Chromium through the game's own mix chain (group level, master, limiter) by `npm run qa:capture`. Masterplan §11 reference: peaks below -1 dBFS; nothing silent. WAV files of the synthesised sounds for a listening review are written to `artifacts/audio-review/` (not tracked); the recorded samples' own files are in `audio/pixellab/clean/`, their spectrograms in `audio/review/`.

## Recorded samples (PixelLab batch M5-AUDIO-01, candidate)

Decoded by the browser the way the game decodes them; effects at their cue's sample gain, loops and music takes over their whole loop body. Seam: correlation of the 50 ms before the loop end with the 50 ms before the loop start (1 = identical), and the jump at the seam against a typical sample step.

| Group | Samples | Mean RMS dBFS | Loudest peak dBFS |
|---|---|---|---|
| effects | 56 | -23.8 | -1.8 |
| ambience | 4 | -28.9 | -14.4 |
| dialogue | 3 | -32.6 | -15.6 |
| music | 15 | -25.0 | -8.9 |

| Sample | Seconds | Peak dBFS | RMS dBFS | Seam |
|---|---|---|---|---|
| `ui.select.sample` | 0.16 | -19.8 | -39.4 | — |
| `ui.back.sample` | 0.36 | -21.0 | -34.6 | — |
| `ui.confirm.sample` | 0.40 | -21.6 | -29.0 | — |
| `ui.invalid.sample` | 0.32 | -17.9 | -28.4 | — |
| `ui.reward.sample` | 0.44 | -14.7 | -28.2 | — |
| `ui.snap.sample` | 0.35 | -4.1 | -30.6 | — |
| `ship.dock.sample` | 1.29 | -5.0 | -20.0 | — |
| `ship.undock.sample` | 1.36 | -4.8 | -19.6 | — |
| `ship.jump.sample` | 1.56 | -4.7 | -18.7 | — |
| `ship.lane.sample` | 2.99 | -5.3 | -18.3 | — |
| `ship.towed.sample` | 1.61 | -9.0 | -21.9 | — |
| `mining.pickup.sample` | 0.36 | -12.9 | -35.4 | — |
| `mining.full.sample` | 0.93 | -7.9 | -20.2 | — |
| `combat.autocannon.sample` | 0.22 | -18.7 | -30.8 | — |
| `combat.pulse-laser.sample` | 0.30 | -16.4 | -29.1 | — |
| `combat.ion.sample` | 0.40 | -10.6 | -22.7 | — |
| `combat.enemy-fire.sample` | 0.32 | -23.2 | -34.6 | — |
| `combat.shield-hit.sample` | 0.42 | -14.8 | -30.8 | — |
| `combat.hull-hit.sample` | 0.46 | -14.1 | -28.7 | — |
| `combat.alarm.sample` | 0.68 | -8.8 | -19.2 | — |
| `combat.disabled.sample` | 1.26 | -11.6 | -23.2 | — |
| `combat.explosion.sample` | 1.66 | -4.4 | -19.0 | — |
| `combat.boarding.sample` | 1.24 | -16.3 | -34.0 | — |
| `combat.captured.sample` | 1.26 | -3.6 | -20.0 | — |
| `industry.built.sample` | 0.96 | -7.6 | -26.4 | — |
| `industry.batch.sample` | 0.86 | -21.5 | -34.6 | — |
| `industry.drone.sample` | 0.51 | -21.8 | -34.7 | — |
| `industry.claim.sample` | 1.51 | -1.8 | -19.3 | — |
| `explore.scan.sample` | 1.26 | -15.0 | -24.5 | — |
| `explore.discovery.sample` | 1.25 | -14.9 | -24.8 | — |
| `explore.salvage.sample` | 0.89 | -18.1 | -33.7 | — |
| `explore.heat.sample` | 1.06 | -13.7 | -28.5 | — |
| `alien.klykk.sample` | 0.90 | -15.6 | -35.1 | — |
| `faction.better.sample` | 0.90 | -14.9 | -24.9 | — |
| `faction.worse.sample` | 0.76 | -17.6 | -27.0 | — |
| `comms.incoming.sample` | 0.42 | -19.0 | -28.4 | — |
| `comms.open.sample` | 0.46 | -20.7 | -32.0 | — |
| `comms.pip.sample` | 0.49 | -21.3 | -31.5 | — |
| `mission.objective.sample` | 0.42 | -21.5 | -28.3 | — |
| `mission.complete.sample` | 1.26 | -10.7 | -22.2 | — |
| `combat.telegraph.sample` | 1.06 | -11.8 | -23.1 | — |
| `combat.boss-phase.sample` | 1.51 | -8.6 | -19.2 | — |
| `combat.missile-launch.sample` | 0.74 | -14.3 | -28.6 | — |
| `combat.missile-hit.sample` | 1.01 | -12.3 | -26.3 | — |
| `combat.point-defence.sample` | 0.81 | -12.0 | -29.6 | — |
| `combat.railgun.sample` | 0.88 | -7.2 | -23.5 | — |
| `combat.plasma.sample` | 0.30 | -15.4 | -30.1 | — |
| `combat.shield-resist.sample` | 0.56 | -20.7 | -31.6 | — |
| `combat.deflect.sample` | 0.51 | -17.8 | -31.4 | — |
| `combat.overheat.sample` | 0.76 | -10.3 | -22.6 | — |
| `combat.cooldown.sample` | 0.81 | -11.9 | -27.4 | — |
| `combat.subsystem-down.sample` | 0.91 | -7.4 | -22.2 | — |
| `combat.subsystem-up.sample` | 0.66 | -13.0 | -26.6 | — |
| `combat.phase-on.sample` | 0.86 | -7.4 | -23.2 | — |
| `combat.phase-off.sample` | 0.73 | -4.6 | -25.3 | — |
| `loop.engine.sample` | 3.00 | -18.0 | -26.1 | 1.000 / 1.2× |
| `loop.mining.ferrite.sample` | 2.20 | -15.4 | -31.2 | 0.950 / 0.0× |
| `loop.mining.silicate.sample` | 2.20 | -7.6 | -23.5 | 0.993 / 0.2× |
| `loop.mining.ice.sample` | 2.20 | -14.3 | -29.7 | 0.962 / 2.2× |
| `loop.mining.copper.sample` | 1.30 | -8.7 | -21.3 | 0.957 / 2.9× |
| `loop.mining.nickel.sample` | 2.20 | -21.5 | -32.8 | 0.997 / 1.2× |
| `loop.vent.sample` | 3.00 | -14.4 | -27.0 | 0.995 / 1.5× |
| `loop.deep-scan.sample` | 1.60 | -9.6 | -22.0 | 1.000 / 0.4× |
| `music.anchor-of-home.calm.sample` | 85.99 | -10.5 | -25.0 | 0.988 / 3.6× |
| `music.anchor-of-home.tension.sample` | 79.89 | -11.0 | -25.0 | 0.996 / 2.2× |
| `music.anchor-of-home.combat.sample` | 99.22 | -10.0 | -25.0 | 0.896 / 1.7× |
| `music.cinderlight.calm.sample` | 85.04 | -9.8 | -25.0 | 0.998 / 2.5× |
| `music.cinderlight.tension.sample` | 81.26 | -11.1 | -25.0 | 0.998 / 0.4× |
| `music.cinderlight.combat.sample` | 74.51 | -11.3 | -25.0 | 0.914 / 0.6× |
| `music.driftwood-stars.calm.sample` | 85.07 | -10.1 | -25.0 | 0.999 / 0.5× |
| `music.driftwood-stars.tension.sample` | 83.55 | -9.2 | -25.1 | 0.989 / 2.2× |
| `music.driftwood-stars.combat.sample` | 88.82 | -8.9 | -25.0 | 0.983 / 0.3× |
| `music.keplers-ledger.calm.sample` | 91.46 | -11.2 | -25.0 | 0.990 / 0.7× |
| `music.keplers-ledger.tension.sample` | 73.15 | -10.8 | -25.0 | 0.997 / 0.0× |
| `music.keplers-ledger.combat.sample` | 67.67 | -10.8 | -24.9 | 0.987 / 1.5× |
| `music.beltborn-title.calm.sample` | 83.41 | -10.5 | -25.0 | 0.994 / 0.2× |
| `music.beltborn-title.tension.sample` | 86.68 | -9.0 | -25.0 | 0.993 / 0.6× |
| `music.small-kindnesses.calm.sample` | 110.01 | -9.3 | -25.0 | 0.997 / 0.6× |

## Prototype synthesis (the fallback for every cue, loop and theme)

| Cue | Seconds | Peak dBFS | RMS dBFS |
|---|---|---|---|
| `ui.select` | 0.17 | -17.9 | -32.9 |
| `ui.back` | 0.18 | -18.7 | -33.8 |
| `ui.confirm` | 0.27 | -16.0 | -26.1 |
| `ui.invalid` | 0.32 | -14.7 | -22.2 |
| `ui.reward` | 0.48 | -10.6 | -23.5 |
| `ui.snap` | 0.19 | -16.8 | -29.7 |
| `ship.dock` | 0.46 | -5.3 | -19.5 |
| `ship.undock` | 0.67 | -6.8 | -19.4 |
| `ship.jump` | 1.16 | -1.9 | -18.5 |
| `ship.lane` | 2.60 | -6.3 | -18.2 |
| `ship.towed` | 1.11 | -10.1 | -21.8 |
| `mining.pickup` | 0.16 | -17.9 | -33.3 |
| `mining.full` | 0.44 | -11.8 | -20.0 |
| `combat.autocannon` | 0.16 | -12.6 | -28.7 |
| `combat.pulse-laser` | 0.21 | -14.1 | -27.3 |
| `combat.ion` | 0.29 | -10.7 | -21.8 |
| `combat.enemy-fire` | 0.19 | -16.0 | -33.0 |
| `combat.shield-hit` | 0.28 | -16.6 | -30.0 |
| `combat.hull-hit` | 0.31 | -11.1 | -27.7 |
| `combat.alarm` | 0.50 | -12.2 | -18.8 |
| `combat.disabled` | 0.81 | -10.7 | -23.0 |
| `combat.explosion` | 1.12 | -1.7 | -18.8 |
| `combat.boarding` | 0.52 | -14.4 | -33.8 |
| `combat.captured` | 0.95 | -12.8 | -19.7 |
| `industry.built` | 0.69 | -13.5 | -26.1 |
| `industry.batch` | 0.55 | -19.8 | -34.0 |
| `industry.drone` | 0.22 | -22.1 | -34.0 |
| `industry.claim` | 1.45 | -6.5 | -18.4 |
| `explore.scan` | 1.11 | -11.9 | -24.1 |
| `explore.discovery` | 0.98 | -11.5 | -24.6 |
| `explore.salvage` | 0.47 | -17.0 | -33.5 |
| `explore.heat` | 0.95 | -13.4 | -28.3 |
| `alien.klykk` | 0.72 | -11.4 | -34.8 |
| `alien.phrase` | 0.66 | -15.0 | -27.0 |
| `faction.better` | 0.68 | -13.6 | -24.5 |
| `faction.worse` | 0.76 | -15.8 | -26.6 |
| `comms.incoming` | 0.48 | -17.3 | -27.4 |
| `comms.open` | 0.29 | -17.7 | -31.1 |
| `comms.pip` | 0.23 | -20.9 | -31.0 |
| `mission.objective` | 0.39 | -15.7 | -27.2 |
| `mission.complete` | 1.10 | -11.1 | -22.0 |
| `combat.telegraph` | 0.68 | -12.5 | -22.9 |
| `combat.boss-phase` | 1.42 | -8.1 | -19.0 |
| `combat.missile-launch` | 0.46 | -14.6 | -33.1 |
| `combat.missile-hit` | 0.49 | -9.2 | -27.0 |
| `combat.point-defence` | 0.46 | -19.9 | -39.3 |
| `combat.railgun` | 0.36 | -11.6 | -31.1 |
| `combat.plasma` | 0.21 | -20.6 | -40.8 |
| `combat.shield-resist` | 0.41 | -16.4 | -30.3 |
| `combat.deflect` | 0.25 | -18.6 | -37.5 |
| `combat.overheat` | 1.02 | -9.2 | -19.8 |
| `combat.cooldown` | 0.64 | -13.9 | -27.6 |
| `combat.subsystem-down` | 0.58 | -9.2 | -23.1 |
| `combat.subsystem-up` | 0.56 | -17.3 | -28.4 |
| `combat.phase-on` | 0.65 | -12.1 | -20.7 |
| `combat.phase-off` | 0.57 | -13.0 | -22.0 |
| `title.sting` | 1.82 | -8.3 | -23.1 |
| `title.start` | 0.43 | -17.0 | -27.0 |
| `intro.whoosh` | 1.80 | -13.6 | -23.7 |
| `intro.fail` | 1.82 | -11.1 | -26.8 |
| `intro.signal` | 1.19 | -14.8 | -29.2 |
| `intro.stamp` | 0.50 | -10.4 | -23.3 |
| `intro.power` | 1.80 | -14.4 | -25.5 |
| `loop.engine` | 2.00 | -15.7 | -26.2 |
| `loop.mining.ferrite` | 2.00 | -17.9 | -31.0 |
| `loop.mining.silicate` | 2.00 | -13.9 | -23.3 |
| `loop.mining.ice` | 2.00 | -19.8 | -29.6 |
| `loop.mining.copper` | 2.00 | -14.2 | -21.1 |
| `loop.mining.nickel` | 2.00 | -26.5 | -32.5 |
| `loop.vent` | 2.00 | -12.5 | -26.8 |
| `loop.deep-scan` | 2.00 | -16.9 | -22.6 |
| `music.anchor-of-home.explore` | 12.43 | -10.0 | -23.3 |
| `music.anchor-of-home.tension` | 12.43 | -9.9 | -24.4 |
| `music.anchor-of-home.combat` | 12.43 | -4.9 | -23.4 |
| `music.cinderlight.explore` | 11.00 | -11.4 | -23.8 |
| `music.cinderlight.tension` | 11.00 | -12.2 | -24.8 |
| `music.cinderlight.combat` | 11.00 | -6.1 | -23.4 |
| `music.driftwood-stars.explore` | 13.63 | -8.8 | -22.4 |
| `music.driftwood-stars.tension` | 13.63 | -10.0 | -23.6 |
| `music.driftwood-stars.combat` | 13.63 | -6.4 | -23.3 |
| `music.keplers-ledger.explore` | 10.23 | -9.2 | -22.2 |
| `music.keplers-ledger.tension` | 10.23 | -10.2 | -23.4 |
| `music.keplers-ledger.combat` | 10.23 | -5.0 | -22.5 |
| `music.beltborn-title.explore` | 14.33 | -10.8 | -25.7 |
| `music.beltborn-title.tension` | 14.33 | -11.7 | -26.6 |
| `music.beltborn-title.combat` | 14.33 | -6.2 | -25.5 |
| `music.small-kindnesses.explore` | 17.00 | -10.5 | -24.7 |
| `music.small-kindnesses.tension` | 17.00 | -12.0 | -25.9 |
| `music.small-kindnesses.combat` | 17.00 | -6.3 | -26.2 |
