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

## Art, audio and fonts

- All current art is original, generated locally from tracked recipes; see `art/provenance/`. No third-party art, fonts or audio are included.
- The HUD uses the device's system monospace font; no font files are bundled.
- Audio: prototype synthesis (original, built at runtime) plus music and sound effects generated with PixelLab's music and sound-effect API (batch M5-AUDIO-01, candidate, owner-approved batch); one record per file in `audio/provenance/`. The API returned no licence or terms text; that record is still owed before release (masterplan §09.1).
