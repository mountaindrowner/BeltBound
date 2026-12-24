# decal.explorer

Provenance record for a script-drawn candidate decal (M8-ENDGAME A1). No PixelLab or other generator, no reference image, no external input.

- Asset: `decal.explorer` (atlas sprites on page 1: the 9×9 decal and its 7×7 `.small` and 5×5 `.tiny` cuts for slim and small hulls, transparent background, hard alpha, palette ramps only): the Explorer mastery decal, a four-point teal compass star round a dark eye
- Approval: candidate
- Tool: tools/art/decals.ts (deterministic hand-typed grid, one palette ramp and tone per character, a space-navy outline), compiled by `npm run art:compile` (tools/art/lib/build.ts `SCRIPT_DECALS`); review sheet by `npm run art:review` (art/review/endgame-candidates.png)
- For: `decal.explorer` in docs/design/endgame-side-quests-2026-12.md §4.4 (unlocked by `mastery.explorer`; content record by ticket B2), painted on the flown ship at the hull's seat (art/recipes/decals/seats.json, `node tools/art/decal-seats.ts`) by src/render/decals.ts
- Why code-drawn: the plan's §6.1 (everything code- or recipe-built; no PixelLab quota)
- Served inside `public/assets/sprites-1.png` (generated output, not committed); its hash is in `art/recipes/expected-hashes.json`
- Recorded by: M8-ENDGAME A1 build session, 2026-12-24
