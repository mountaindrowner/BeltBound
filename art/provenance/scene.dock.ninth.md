# scene.dock.ninth

Provenance record for a script-drawn candidate (M7-SANCTUM-01). No PixelLab or other generator, no reference image, no external input.

- Asset: `scene.dock.ninth` (dock-backdrop, 480×270, opaque, at most 64 colours, palette ramps only)
- Approval: candidate
- Tool: tools/art/lib/scene-ninth.ts (deterministic shape program with a seeded generator for the shelves and stars), compiled by `npm run art:compile` (tools/art/lib/build.ts `SCRIPT_SCENES`)
- For: station.drift.ninth (The Ninth, a sigil sanctum; Glass Shoal sector, Drift system); mapped in `content/illustrations.json`
- Source design: the owner-approved concept `docs/design/magitech/sanctums/` (sanctums.py `interior()`, owner 2026-12-07: "go with the suggestions"), ported to TypeScript and widened from 370 to 480 px with a second shelf on the right wall
- Served as `public/assets/scenes/scene.dock.ninth.png` (generated output, not committed); its hash is in `art/recipes/expected-hashes.json`
- Recorded by: M7-SANCTUM-01 build session, 2026-12-07
