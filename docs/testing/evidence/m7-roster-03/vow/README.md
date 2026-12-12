# M7-ROSTER-03-VOW: the Vow redrawn (2026-12-11)

The owner rejected the v71 roster drawings (2026-12-11): "I don't like the designs that you have for the new ships. I feel like they're too minimal, too basic. There's not enough detailing, and they're not symmetrical in some ways." Later the same day: "I want them to seek styling after Paul Chadeisson."

This is the Vow's full redraw. It is still `hull.klykk.vow` at 68x78 with pivot 34,39, so Brrk, Tikk, Zekk (contacts) and the Klykk contract escort fly it unchanged in data. The stats, the content, the Foundry Exchange sale, the gun and tool layout and the ship-life move set are kept. It is hand drawn as a recipe (no PixelLab, no external input). It is **candidate** art until the owner approves it.

## The pictures

- **`vow-before-after-5x.png`**: the main picture. Left to right: the old Vow (rendered from git at 06e1acf), the new Vow, the Atlas, the Jackal and the Tern, all at 5x. `vow-before-after-1x.png` shows the same set at 1x.
- **`vow-new-1x.png` and `vow-new-5x.png`**: the new hull on its own.
- **`vow-draft-pass1-5x.png` and `vow-draft-pass2-5x.png`**: the drafts, in the same line-up (old, draft, Atlas, Jackal, Tern).
  - **Pass 1** got the detail in, but the lower plates were sprinkled with small dark bits. Its trident read as three bullets over a tray.
  - **Pass 2** calmed the lower plates and gathered their detail into one inboard bay. The pods were still evenly striped.
  - **Pass 3** gave the prongs arrowhead tips and a bend out at their roots, and calmed the middle of each pod. It also closed a 2x2 hole in the palm and moved the ward stone up a pixel, onto the hub and clear of the main gun's ring.
  - **Pass 4 (final)** came from the ship-life crack check. The elbow knuckle is a pixel wider each side, so it fills the notch under the arm's end. The heat fins are now a comb of five, one pixel apart, so no two-pixel pocket opens when the pod slides.
- **`vow-light-trial-5x.png` and `-1x.png`**: the lighting trial. Left is the final, lit from straight above. Right is the allowed variant: the starboard broad faces one ramp step darker.
- **`symmetry-check.txt`**: the symmetry gate's report, covering the new hull, the same check with `--strict`, and the old hull for comparison.
- **`vow-signature-1x.png` and `-4x.png`, and `vow-steering-4x.png`**: the ship-life strips, from `node tools/qa/m7-roster-vow-sheet.ts docs/testing/evidence/m7-roster-03/vow`.
  - **Steering:** a right turn shown at each new notch, then a held left turn, then straight again.
  - **Brake:** a hard brake.
  - **Fight:** the trident aiming ahead, to the right and to the left.
  - **Mining:** the tines open and close.
  - **Idle:** the tines count in threes.
  - **Text files:** `vow-signature.txt` and `vow-moves.txt` list each frame's moves and the checks.
- **`ingame-*.png`**: the hull in the production build, from `QA_PORT=4231 node tools/qa/m7-roster-vow-capture.ts docs/testing/evidence/m7-roster-03/vow`. The moments are fly, turn-right, turn-left, brake, mining, fight-right and fight-left. Each moment has a burst strip at 1x, its first crop at 3x and a full still. `ingame-log.txt` holds the headings, the life probe and the console errors.

## What changed

The size and silhouette are kept: a pointy-top hex core, a trident on a ribbed neck, two jointed engine arms, banded engine pods and the small centre engine. All of the detail is new.

- **Core:**
  - A heavy dark iron frame with a brass edge. A dark recess step sits inside it, and a row of small lit amber ports runs in the top bevel.
  - Brass vertex clamps at the upper corners, each with an amber running light. Brass rivets sit along the sides and the underside.
  - Three steel plates in deep-cut navy seams, each with a lit lip. The light top plate is calm round the turret ring, with a raised inner panel line.
  - The eye-lamp cluster: one lamp on the axis above the ward stone and one on each lower plate beside it.
  - An inboard bay on each lower plate, by the stem. It holds a slatted vent and the ledger tally lamps: three lit and one owed (the Klykk count everything).
  - A faint hatch line, a plate seam and a rivet row break the outboard planes without filling them.
- **Trident:**
  - Three steel prongs with arrowhead tips and brass collars. The outer prongs bend out at the root.
  - A palm slab with a brass cap and a rivet band, and a dark lamp slot with three lamps a side. The eye lamp sits at the centre.
  - A brass wrist knuckle, then a brass-ribbed neck between two hydraulic pistons (a cylinder, then a bright rod).
- **Arms:**
  - A brass shoulder knuckle with its gem.
  - A hydraulic ram: a fat cylinder with brass collars (two-pixel stripes, so the diagonal holds at 1x), then a bright ram rod into the elbow, with a cable along its inner side.
- **Pods:**
  - A brass elbow knuckle, then an intake cowl with a grille.
  - Two brass bands, with a calm lit cylinder between them.
  - Heat fins on the inner wall, a dark slot of three tally lamps and an amber running light on the outer wall.
  - A ribbed bell.
- **Palette and light:**
  - Steel plates and dark gunmetal iron make the body. Brass is kept to the joints, the collars, the frame edge and the clamps. Amber lamp light is the one accent.
  - The light comes from straight above (see below).

## Symmetry

- **The rule.** The hull is drawn as its port half, and every pixel is written to its mirror (column x to 67 - x).
- **The check.** `node tools/art/symmetry-check.ts hull.klykk.vow` passes: `hull.klykk.vow 68x78: PASS — 1171 opaque mirrored pairs, 1159 exact, 7 within 1 tone of one ramp, 5 Magitech crystal pairs exempt (--strict to test them), 0 failing`.
  - The mask is an exact mirror.
  - Every pair outside the Magitech crystals is identical. The 7 one-tone pairs and the 5 exempt pairs are all in the ward stone and its clasp.
- **One tool, one test.** The Bell, the Murmur and the Vow were redrawn at the same time, and each wrote a check. At the merge the Bell's tool was kept, and this branch folded in three things: the crystal exemption (and `--strict`), PNG input, and a recipe finder that skips files that are not recipes. `tests/unit/symmetry-check.test.ts` holds the Bell's and the Murmur's cases, plus the exemption, colours on two ramps, and the Vow.
- **The old Vow fails.** At 06e1acf, 183 pairs failed and 242 more were one tone apart.
- **The crystal exemption.** By default a pair is exempt only when its colours fail and one of its pixels is Magitech crystal paint (the ward stone and the shoulder gems).
  - The crystals are faceted by the game-wide crystal rule (`tools/art/lib/magitech.ts`), which lights them from the upper-left whichever side they sit on.
  - Their mask is still checked. With `--strict`, those 5 pairs fail, and nothing else does.
  - The Bell and the Murmur have no exempt pair, so their results are the same with or without `--strict`.
- **A fix the check found.** It caught one outline pixel, between the arm's top collar and the frame, that took a brass outline on one side and a gunmetal outline on the other. The outline colour comes from whichever neighbour the scan finds first. That pixel is now drawn, so it no longer depends on the scan order.

**Lighting exception:** the hull is lit from straight above, not from the upper-left. The allowed variant, with the starboard broad faces one ramp step darker, read lopsided at 1x: the core's starboard half went dark while the trident and pods stayed even (`vow-light-trial-*.png`). So the value structure runs top to bottom instead:
- light top plate and top bevel;
- mid lower plates;
- dark underside frame and recesses.

## After Paul Chadeisson: how each principle shows

Principles only. No artwork of his was copied, traced or used as input. A web search found general descriptions of his work: a controlled, muted palette with brighter highlight passages, and value relationships that carry distance. It found no interview on his shape language, so the list below is the coordinator's summary of his widely noted principles.

1. **Big, bold primary masses.** The core reads as one heavy hex slab in a thick iron frame. The pods are solid banded cylinders and the palm is a single slab, so the silhouette is unchanged and as heavy as before.
2. **Contrast of calm and busy.** The top plate and the outboard halves of the lower plates stay calm. Detail is gathered where the structure meets: at the hub (the ward stone and the eye lamps), at the inboard bays by the stem, at the joints (knuckles, pistons, rams), at the palm, and at the pod cowls and bells.
3. **Scale cues.** These are the row of tiny lit ports in the top bevel, the palm lamp slot, the ledger tally lamps, the rivets in threes, the slatted vents, the heat fins and the running lights.
4. **Brutalist, industrial, functional.** There is a heavy frame with a recess step, and deep-cut seams with lit lips. Brass collars and neck ribs repeat in rhythm, and the hydraulic pistons and rams visibly do the moving.
5. **Restrained palette.** The body is muted steel and gunmetal. Brass is only the maker's joints and edges, and amber lamp light is the one accent.
6. **Strong value structure.** The top plate and top bevel are light, the lower plates mid, and the underside frame and recesses dark. Navy cuts sit right next to lit lips.
7. **Exact symmetry.** The hull is drawn as a mirror and checked by `tools/art/symmetry-check.ts` (above).

## Ship life (art/recipes/ship-life/vow.json)

- **Re-cut.** The same ten parts, re-cut for the new drawing:
  - the tines;
  - the trident (palm and wrist);
  - the neck (with its pistons);
  - the arms (from the shoulder, pivot 15,46);
  - the pods (with the elbow knuckle, pivot 8,54).
- **The arm swing reads more clearly.** A turn now swings the arms three notches at full lock (lean and slide 3, max 3), up from two. It still moves one pod one pixel at a time, port arm first.
- **No joint parts.** The old drawing showed cracks of up to 4 px in a held turn.
  - The pod now slides without stretching (`gap: none`). With `stretch`, a pod sliding sideways was drawn along its move, which smeared its wall and running light 3 px wide.
  - Its arm's end moves with it notch for notch (the arm's last rows lean the full amount), so the elbow stays on the arm.
  - Badly damaged, the pod still hangs a notch off its elbow, but its arm now sags with it (`damage: sweep 1` on the arm), so the elbow does not part.
  - A hit or a rock scrape jolts the arm with its pod (the arm's `hit` is now 2, like the pod's, and the arm stretches), so neither joint parts. Before this, a rock scrape dropped the pod alone and opened an 8 px seam at the elbow.
  - What `tools/qa/ship-life-sheet.ts` still counts: at most 2 px in any frame (turn left 2, turn right 2, vectoring 1; nothing else). These are not tears. They are the 1 px notch beside the elbow, carried along with the pod onto pixels that were hull at rest. `vow-moves.txt` has the list.
- **Other moves.** The brake, fight, mining and idle moves are unchanged. The arm's hit reflex and its damage sag are new (above).
- **Test and sheet updated.**
  - `tests/unit/ship-life-vow.test.ts` now expects the three-notch sequence `-1,0 / -2,0 / -2,-1 / -2,-2 / -3,-2 / -3,-3` and leans of 3. It still asserts one pod and one pixel per step, both pods to the outside of the turn, and a return to rest.
  - The sheet tool's check (`tools/qa/m7-roster-vow-sheet.ts`) now expects three notches.

## Guns, tool and generated data

- **Gun and tool marks.** `docs/design/hardpoints/new-hulls/vow.json` is unchanged; no mark had to move.
- **Regenerated in order.** `npm run art:compile`, `node tools/art/hardpoint-plan.ts --apply`, `node tools/art/main-mounts.ts --apply`, `npm run art:compile -- --update-hashes`, `node tools/art/hull-arcs.ts`, `node tools/art/hull-turning.ts`, then both `--check` runs (both agree) and `npm run art:review`. `art/review/portrait-candidates.png` changed without reason and was restored from HEAD.
- **The side guns.** They now dock at the marked height on the pods' outer wall: their hinge moved from -33,23 to -33,27, aligned as held, with no compromise remark. The old seat was a compromise, 3.5 px off its mark.
- **The main mount.** It stays on `weapon-2` at 0,9. The ward stone was moved up a pixel so the ring no longer covers it.
- **Arcs, turning and anchors.**
  - Hull arcs and hull turning are re-measured: length 78, pivot 4 px from the stern.
  - The cockpit-light anchor moved to 0,-25, onto the palm's eye lamp.
- **A new frame.** The v1 pose set gained a `@loose` frame, because the nozzle area now has pixels; before, that pose was identical to rest.

## Checks

- **`npm run check`** passed (validate:repo, typecheck, lint, validate:content, art:compile, and 158 test files with 2,041 tests). After merging the Bell and Murmur redraws (afe1d1b) and regenerating, it passed again with 2,046 tests.
- **`npm run build`** passed, before and after the merge.
- **`node tools/art/symmetry-check.ts hull.klykk.vow`** passed (`symmetry-check.txt`).
- **`tests/unit/ship-life-vow.test.ts`** (8 tests) and **`tests/unit/symmetry-check.test.ts`** passed.
- **The ship-life sheet.** `node tools/qa/ship-life-sheet.ts docs/testing/evidence/m7-roster-03/vow - vow` gives `vow-strip-*.png` and `vow-moves.txt`. The rest pose matches the atlas sprite. The crack count is at most 2 px in any frame (5 px over all the moments, 30 tour frames). The only holes are the 5 to 10 px it marks "beside a notch the rest pose has" (the centre engine's bell ribs).
- **The vow sheet.** `node tools/qa/m7-roster-vow-sheet.ts docs/testing/evidence/m7-roster-03/vow`: palette and hard alpha in every frame; turn, brake and aim answered by the right parts.
- **In game.** `QA_PORT=4231 node tools/qa/m7-roster-vow-capture.ts docs/testing/evidence/m7-roster-03/vow` ran on the production build with no console errors. The 3x crops show the redrawn hull flying, turning both ways, braking, mining and fighting.

**Not verified:**
- Brrk, Tikk, Zekk and the Klykk escort were not captured one by one in game. They use the same sprite id, so they draw the same hull.
- The capture is a desktop browser at phone size, not a real device.
- The look is the author's judgement. It is candidate art until the owner approves it.
