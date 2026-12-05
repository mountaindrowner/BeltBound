# M6-SHIELD-01 shields that look like shields: evidence

Branch `m6-shield-01` (from `claude/optimistic-newton-c2ems9`). Owner, 2026-12-05: "…and also the way that shields look, because right now they don't look like much." Render only: no domain rule, content or save change. Everything here is **candidate** until the owner approves the look. Written by the lead from the agent's hand-off (the agent's write was refused).

## Before
- Your shield hit: a ring of blue dashes (`0x7fb4ff`, not a palette colour) that grew and turned, with a full solid white circle flashed round the hull on every hit and a thick arc toward the shooter. Shots were drawn to the hull centre.
- A hostile's shield hit: rotating teal dashed arcs (our colour), lilac if resisted. A boss's shield wall: a rotating teal hexagon. Regrouping hostiles: a teal ring.
- Nothing at rest, nothing low, nothing at zero, nothing when it came back. Armour: a few white sparks every third deflected hit.

## What was built
- **The bubble** (`src/render/shield-look.ts`, pure): a pixel ellipse fitted to the sprite (half-size + 2 px, at least 6 px, aspect at most 1.5), rasterised once per 64 headings and cached; rim pixels sorted by angle; a band 8 px deep inside the rim for patches. Segments (8–20, about 9 rim pixels each) count clockwise from the nose, so they turn with the hull.
- **Ours and theirs**: ours (you, shielded allies) coolant teal (`coolant-teal` ramp), honeycomb hexes; theirs hazard red to coral (`hazard-red` ramp), a pattern per maker: diagonal net (Ragline and most pirates), slits (Helix), arcs (Meridian). Every colour is a ramp tone from the palette (tested).
- **At rest** (only in a fight: a hostile present and undocked): a sparse dotted crescent on the star's side, every other pixel at tone 1, wider with more charge, and a 2 px glint crawling round the rim; nothing at zero. Under 40 lit pixels for a fighter, never the top tone (tested).
- **A hit**: the pattern's cells light round the landing point (radius 6 / 8 / 11 px for small / medium / large: under 2.5%, under 8%, 8% and over of the shield maximum), a bright core for the first steps, the whole rim shown dotted for two steps so it reads as a shield round the hull, and a ripple running both ways along the rim (5–7 px a step, 24 / 40 / 60 px reach). Stepped every 70 ms down the ramp, with one ordered-dither (Bayer 4x4) blend between neighbouring tones.
- **Shots stop on it**: while a shield or a boss's wall holds, player and hostile bolts are drawn to the rim facing the shooter (`shotLands` in `flight-scene.ts`); presentation only.
- **Low (under 30%)**: the rim as segments with 1 px gaps, dropping in a scattered fixed order as it drains, segment caps a tone brighter, the weakest blinking every 220 ms.
- **Collapse (to zero)**: one step of the whole rim and pattern, then a shard per half-segment flying outward (26–54 px/s, stepped) and dimming over 640 ms, with 8 motes and a short local light: the loudest shield moment.
- **Recharge (from zero)**: the rim knits round from the star's side both ways over 560 ms; a segment coming back flares.
- **Plating** (armour turning a hit aside, no shield left): a steel tick on the plate and five ochre sparks glancing off. No bubble.
- **Boss shield wall** (Crownbreaker phase 1): the same language at the wall's ring; hits light the wall; it shatters when the generator drops. The generator meter and the broken ring after are unchanged.
- **Limits**: top-tone flashes at most one per 340 ms across all ships (under 3 a second); per ship 3 live patches and one new hit per 110 ms; caps of 18 patches, 56 shards, 32 sparks, 8 glances; pools reused; memory dropped 3 s after a ship is gone. No full-screen flash.
- **Reduce motion**: no ripple travel; patches fade in place; shards stay put; no blink; recharge shows the whole rim stitched instead of a sweep.
- **Screen effects off** (minimal): impacts at most 4 steps, no ripple, no dither, no top tone; at zero the rim shows once and goes (no shards); no rest glint; no knitting sweep.
- **Removed**: the old off-palette blue pulse and white circle flash, the teal shimmer on hostiles, the teal wall hexagon, the old armour sparks. Teal now only means ours; the regroup ring is coral.

## Files
- `src/render/shield-look.ts` (new, pure helpers), `src/render/shield-fx.ts` (new, stateful drawer).
- `src/render/flight-scene.ts`: events feed `ShieldFx`; `drawShields`; `shotLands`; old effects removed.
- `src/app/main.ts`: passes the Screen effects setting to the flight scene.
- `tests/unit/shield-look.test.ts` (23 tests).
- `tools/qa/shield-board.ts` (offline sheets with real sprites), `tools/qa/combat-clarity-capture.ts` (`shield-*` scenarios, strips, `QA_DPR`).

## Evidence
- Boards (`node tools/qa/shield-board.ts`), in `board/`: `impacts.png`, `charge.png`, `wall.png`, `settings.png`, `zoom.png` (6x).
- In-game captures (`QA_TICKET=m6-shield-01 QA_LABEL=after QA_ONLY='shield-*' QA_AUDIO=0 node tools/qa/combat-clarity-capture.ts`; `before/` on the base build via `QA_ROOT`), phone 844x390 and PC 1600x900: shield-rest, -ours-hit, -theirs-hit, -low (15%), -collapse, -theirs-collapse, -recharge, -plating, -wall, -reduce-motion (phone), -minimal (Screen effects off). `log.txt`: scene update median 1.1–2.6 ms, worst 33–93 ms (headless software rendering; not a device figure).

## Checks (agent's branch)
- `npm run check`: exit 0 (85 files, 1,153 tests; 23 new). One earlier run timed out two chapter integration tests at 5 s while a browser capture ran alongside; both pass alone and in the full rerun.
- `npm run build`: exit 0.
- `npm run qa:capture`: not run.

## Not verified
- On a real phone; motion as a person sees it (stills and strips only).
- The plating glance is small at 1x; a boss wall collapse in play was seen on the board only; shielded convoy allies not captured.
- Flash rate in heavy multi-ship fights: unit tests only.

## Owner questions
1. Ours always honeycomb, or per maker for player hulls too?
2. Rest look only in fights, always, or never?
3. Is the rest crescent visible enough at phone size?
4. Theirs per maker (net, slits, arcs), or one hostile pattern?
5. Collapse loudness right?
6. Bolts stopping on the bubble: keep?
7. The hostile health bar's shield line is still teal (our colour); recolour coral?
