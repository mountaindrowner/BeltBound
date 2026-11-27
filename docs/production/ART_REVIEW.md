# Art review

All art below is **candidate**. Nothing is approved until the owner says so here. Scores use the masterplan §08.6 rubric (1–5 for silhouette, palette/material, craft, scale readability, integration); they need a human reviewer and are intentionally blank.

Sheet: [`art/review/m0-candidates.png`](../../art/review/m0-candidates.png) (1x, 2x, 4x on the game backdrop). In-game: [`docs/testing/evidence/m0/`](../testing/evidence/m0/). Regenerate with `npm run art:review`.

| Asset | Size | State | Automated gates | Owner decision |
|---|---|---|---|---|
| `hull.union.kestrel` | 40×43 | candidate | palette, hard alpha, mirror-symmetric silhouette, anchors | pending |
| `ship.kestrel.standard` (cutter + cargo rack) | 40×48 | candidate | mount alignment, differs from hull and bore | pending |
| `ship.kestrel.bore` (twin cutters + coolant tank) | 40×48 | candidate | mount alignment, beam anchors symmetric | pending |
| `kit.union.thruster-s`, `cutter-laser`, `cargo-rack`, `coolant-tank` | 6–12 px | candidate | palette, hard alpha | pending |
| `fx.exhaust.small-0..2` | 6×10 | candidate | palette, hard alpha | pending |
| `asteroid.belt-rock.small/medium/large` | 22 / 38 / 62 | candidate | palette, hard alpha, reproducible seed | pending |
| `background.anchor.amber-belt` (2 star planes, dust, ring giant) | tiles 256–512, giant 174×90 | candidate | palette, reproducible seed | pending |

## Self-assessment (author's notes, not approval)

- Kestrel: the split-nose forks, square ochre core and outriggers read at 1x and the front is unambiguous. The core is fairly symmetrical and "tidy"; it could use an asymmetric detail (antenna, patched plate) to feel inherited and worn.
- Kits change the silhouette (second cutter) and the centre read (crates vs teal tank), but the two loadouts are still close at 1x.
- Rotation: at non-cardinal headings the runtime nearest-neighbour rotation roughens edges (see `phone-844x390-thrust.png`). A cached 32-heading atlas should be compared before approving any hull.
- Asteroids: faceting and craters read well at 4x; the small rock is close to a blob at 1x.
- Background: ring giant is the focal point, up and right of the action; the dust band is deliberately faint. The 256 px star tiles may show repetition on a 640-wide view.

## Still missing from the M0 art gate

- Two more gold hulls (fast scout, heavy freighter) — ticket M0-05/06 follow-up, masterplan §17.2.
- One alien portrait — needs owner approval for a PixelLab batch (or another source).
- Owner-supplied style reference (the OpenGameArt pack mentioned in the masterplan was not available).
