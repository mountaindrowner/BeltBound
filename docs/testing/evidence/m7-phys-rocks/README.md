# M7-PHYS-01-ROCKS evidence: rocks that crack and break apart

Proposal 1 of `docs/design/interactive-physicality-2026-12.md`, approved by the owner on 2026-12-12. Render only: no save
change, `src/domain` untouched. Art is candidate (`docs/production/ART_REVIEW.md`).

## Best strip, full to broken

`rock-strip-3x.png` (and `rock-strip-1x.png`): a plain 38 px ferrite rock, 42 units, mined by the Bell from whole to
gone. One frame per crack stage (seven steps), then the break as it plays (two pieces drift apart, tumble a step and
crumble away in about a second). `rock-still-strip-3x.png` is the same under Reduce motion: the same cracks, then a
two-step crumble in place.

## Files

| File | What it shows |
|---|---|
| `<moment>-strip-1x.png`, `-strip-3x.png` | one crop per crack stage, then every crop of the break; 64x64 game pixels each (1x is one game pixel per screen pixel) |
| `<moment>-all-1x.png` | every crop, about 70 ms apart, from the click on MINE to a second after the rock is gone |
| `<moment>-screen.png` | the whole 480x270 screen half-way through |
| `-still` in a name | the same with Reduce motion on (the stored setting) |
| `sheet-1x.png`, `sheet-4x.png` | offline, ten real rock sprites from the atlas (meteoroids, rocks, boulders; plain, rich, forms b and c; ferrite, ice, xenon, quartz, copper, reef, silicate, carbon): the crack stages with each step's chip, the break at 0 to 1050 ms, then Reduce motion at 0, 400 and 760 ms |
| `log.txt` | per moment: the strip's frames (time, units left, stage, pieces), the scene's rock counters, console errors (none) |

Moments: `meteoroid` (22 px, 12 units, whole to gone: four crack steps, two pieces), `rock` (above), `rich` (a rich
38 px rock started at 22 of 90 units, so part-cracked: the bright lode stays on top of the cracks; three pieces).

## How it was made

- `npm run build`, then `node tools/qa/m7-phys-rocks-capture.ts` (Playwright, headless Chromium, the production build
  served by `vite preview`, viewport 480x270 so the game draws at scale 1; prepared saves through the game's own pure
  functions; read through `?e2e=1`). Not `npm run qa:capture`.
- `npm run art:compile`, then `node tools/qa/m7-phys-rocks-sheet.ts` (offline; the same pure functions the scene uses).

## Seen

- Cracks read at 1x on the 22 px meteoroid: dark outline-colour lines with a light lip, growing a few pixels a step.
- The rich rock's lode is never covered; where a seam crosses it, the crack runs under it.
- The break: 2 pieces (meteoroid, plain rock), 3 pieces (rich rock); 4 on some boulders in the sheet. Whole pixels and
  the rock's own colours only.
- Reduce motion: the same cracks; the break is two still steps and gone, no drift, no tumble.
- No console errors in any of the six runs.

## Not verified

- No phone, no human play, no listening review of the two new synthesised cues (`mining.seam-crack`,
  `mining.rock-break`); browser emulation is not device verification.
- Frame time on a phone was not measured (the break draws at most 3 rocks' pixels at once, merged into runs).
- The mining sigil sits where the beam touches, so the first crack pixels are under it until the crack grows past.
- Knocked (loose, tilted) meteoroids: their cracks turn with the sprite by rounding; not captured in game.
- Drone-mined rocks crack and break silently; not captured in game.
