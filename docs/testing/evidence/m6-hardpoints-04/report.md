# M6-HARDPOINTS-04: guns dock on the hull (base and barrel, flush and symmetrical)

Status: **built, candidate.** Merged into `claude/optimistic-newton-c2ems9` (merge 2afa4e1). The lead wrote this report from the build agent's hand-off and checked the close-ups and the review sheets.

## Input
The owner, 2026-12-05:
> the base should sit aligned to the nearest edge so that it feels like it's a part of it … The base should be aligned and touching to the right side of that little nub … the gun should probably not be coming from the very center of the base, but maybe a little bit near the edge so that it feels like it's kind of pivoted at the edge.

> It's all about imagining these parts magnetically docking with parts of the ship. So um, we want it to look balanced, intentional, flush, and symmetrical.

This is now a standing art rule (DECISIONS; `art/style/design-languages.md`; `.claude/rules/art.md`).

## What changed
- **Kits are a base and a barrel.** 23 hand-authored recipes (`art/recipes/kits/module-<gun>-{barrel,base-starboard,base-fore}.json`; the phase emitter is a base only). Port mirrors, edge-pivoted barrels and even-width `.wide` parts come from `tools/art/lib/kit-parts.ts`. The missile pod's turret kit was redrawn 7 px wide so it centres on an axis.
- **Seating is computed** (`tools/art/lib/hardpoint-seat.ts`, run by `node tools/art/hardpoint-plan.ts --apply`):
  - Each edge mount's base docks flush on the nearest straight face. Its seam is on the face's outline, its body on no hull pixel, and it never runs past the face's end.
  - It aligns to the face's tip, end or exact centre, or, on long flanks, the marked height.
  - Mirrored pairs are seated together and mirror exactly.
  - Turrets keep their ring (even width on an integer axis).
  - `content/hulls.json` slots and extra spots carry `seat`; `at` is now the barrel's hinge.
- **In the game.** Kits are drawn as base plus barrel (`seatedKit`). Aiming turns only the barrel, about its hinge. Muzzles, tracers and arc ticks start at the barrel tip (`muzzleOffset` takes `lateral`).
- **Counts.** 84 edge mounts seated (tip 49, end 14, held 14, centre 2, touch 5), 19 of them with a recorded compromise, plus 93 turret mounts. 150 of 177 mounts are in mirrored pairs, all pixel-identical.
- **Review tool:** `node tools/qa/hardpoint-review.ts` writes `review/`. It has every hull before and after at 6x, with the mirror axis dashed, docked faces in pink, touch points in orange and turret pivots as cyan crosses. `index.json` notes each mount's side, feature, alignment, partner, mirror check, distance moved and flags.

## Evidence
- `closeups/`: 8x before and after for the Kestrel (plus aimed), Jackal, Needle, Hearth, Dredger and Bastion.
- `review/`: all 31 hulls, before and after, and `index.json`.
- `capture/`: production build at phone 844×390 (DPR 2), from `node tools/qa/hardpoint-capture.ts m6-hardpoints-04`. It shows the Kestrel at rest and aimed to each side (barrel turned on its hinge, base fixed), and a Red Wake skirmisher flying the Jackal. There were no console errors.
- `before/`, `after/`: contact sheets and filled-extras sheets. `kit-parts-8x.png`: every part.
- `balance/ttk-{before,after}.md`. Duels are unchanged; boss rows moved only on Shade fits:
  - Crownbreaker ch4: 2.9 → 3.2 min.
  - Glassmother ch6: 8.8 → 8.0 min.
  - Comet Maw ch5 (AC+RAIL+ION): 12.7 min → not beaten. It was already outside its 5–8 window. The asserted windows hold.

## Tests (build agent)
- `tests/unit/hardpoint-seat.test.ts` (15 tests) checks all 31 hulls:
  - Every edge mount is seated, its seam on the hull and its body off it.
  - Rims and barrels at rest are clear unless a compromise is recorded.
  - Bases sit at an allowed alignment.
  - Mirrored pairs draw pixel-mirror kits for all 8 guns.
  - Muzzles are on the barrel tip for every seat and hand.
- `tests/unit/hardpoint-plan.test.ts`: the re-plan equals the tracked plan, `content/hulls.json` and the recipe anchors.
- Expectations derived from content were updated, and no bound was loosened. The Kestrel's fixed gun now clears 61° to port (was 46°), and the Jackal's and Sifter's aft hardpoints moved.

## Lead's verification on the merged branch
- `npm run art:compile`: exit 0.
- `npm run check`: exit 0 (100 files, 1,304 tests).
- `npm run build`: exit 0.
- `node tools/art/hardpoint-plan.ts --check`: OK.
- The lead looked at the Kestrel, Jackal and Hearth close-ups side by side.
  - The Kestrel's base sits beside the nub with the barrel hinged at its corner, as asked.
  - The lead's reservation: the bases are small (3×3), and on the Hearth the bow pair nests in the intake corners. The owner should judge.

## Not fixed
- Turret rings that overlap each other (Burro, Needle, Kestrel and other close pairs) are unchanged from M6-HARDPOINTS-01.
- The compromise seats below are the author's best reading:
  - The Hearth's bow pair, nested at the intake corners.
  - The Wasp's nose gun, and the Manta's and Forge Ark's bow pairs, touching rounded edges.
  - Barrels at rest that cross the hull on the Meridian One, Forge Ark, Hearth and Lantern.

## Unverified
- Not seen on a device or by the owner; headless Chromium only.
- `qa:capture` was not run (per the brief).
- Only one hostile hull (the Jackal) was seen in motion. The others are covered by the tests and sheets.

## Open for the owner
1. Is the Hearth's bow pair, nested in the intake corners, acceptable?
2. On rounded noses (Wasp, Manta, Forge Ark), should a small flat landing be drawn into the hull?
3. Should the Jackal's two starboard guns spread further apart?
4. Base size per ship class: keep one small base, or use bigger bases on bigger ships?
5. Fix the overlapping turret rings next?
6. The Shade's AC+RAIL+ION fit no longer beats the Comet Maw. Change that loadout, or leave it?
