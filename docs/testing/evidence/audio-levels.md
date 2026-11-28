# Audio levels (prototype synthesis)

Rendered offline in Chromium through the game's own mix chain (group level, master, limiter) by `npm run qa:capture`. Masterplan §11 reference: peaks below -1 dBFS; nothing silent. WAV files for a listening review are written to `artifacts/audio-review/` (not tracked).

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
| `loop.engine` | 2.00 | -15.7 | -26.2 |
| `loop.mining.ferrite` | 2.00 | -17.9 | -31.0 |
| `loop.mining.silicate` | 2.00 | -13.9 | -23.3 |
| `loop.mining.ice` | 2.00 | -19.8 | -29.6 |
| `loop.mining.copper` | 2.00 | -14.2 | -21.1 |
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
