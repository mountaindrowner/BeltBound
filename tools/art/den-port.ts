import { DEN, DEN_HULL, harbourBerth, polar } from '../../src/render/ports/den.ts';
import { FLAT, hash, norm3, Painter, stencil, stencilWidth, type Emit } from './lib/port-paint.ts';

/**
 * Draws the Den as a port (M8-WORLD-RED, `station.red-meridian.den`), the Red Wake's house in a hollowed rock in Red
 * Meridian (docs/design/campaign-ch7-8-2026-12.md §3.2, §3.4). A pirate hall with house rules.
 *
 * - **The rock:** dark belt rock, the keep's crown to the north, two horns round a harbour open to the south; slate
 *   strata, a few pits. Drawn as a height field over the hull's circles (the keep and every horn circle), so the rock
 *   covers each circle and reaches at most three pixels past it.
 * - **Scrap plate:** rust-red plates bolted over the keep where the rock was cut, with rivet rows; the Wake's red
 *   chevron on the keep; HOUSE RULES over the harbour head.
 * - **The harbour head:** a dark cut face with a red berth number over each berth (1 to 4, west to east).
 * - **The Lookout pad** on the keep's north-west: a dark nose plate with red bars.
 * - **The horn tips:** steel jaw mounts, hazard bands.
 * - **The mast** north of the keep: steel, the Wake's red flag.
 *
 * Also the jaw (`.jaw`), drawn live by src/render/station-life.ts on every Den berth. Same painter as the other ports
 * (tools/art/lib/port-paint.ts), atlas page 1. No randomness, no external input. Candidate art.
 * Usage: node tools/art/den-port.ts
 */

const P = new Painter();
const { set, get, glow, plate, ball, tube, hazard } = P;
const D = DEN;
const DEG = Math.PI / 180;
const ROCK = 'belt-rock';
const RUST = 'ragline-rust';

/** The hull's circles with the keep, station-local; the horns are chains of them, joined as capsules. */
const CIRCLES = [{ x: 0, y: 0, r: D.keep.r }, ...DEN_HULL];
const CHAINS = [1, -1].map((side) => DEN_HULL.filter((c) => Math.sign(c.x) === side));

/** How far inside the rock a point is: the keep, every circle, and the capsule between each horn circle and the next. */
function inside(x: number, y: number): number {
  let d = -Infinity;
  for (const c of CIRCLES) d = Math.max(d, c.r - Math.hypot(x - c.x, y - c.y));
  for (const chain of CHAINS) {
    for (let i = 0; i + 1 < chain.length; i++) {
      const a = chain[i]!;
      const b = chain[i + 1]!;
      const vx = b.x - a.x;
      const vy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy)));
      // The waist between two circles is a little narrower than either (a rock, not a pipe).
      const r = a.r + (b.r - a.r) * t - 4 * Math.sin(Math.PI * t);
      d = Math.max(d, r - Math.hypot(x - a.x - vx * t, y - a.y - vy * t));
    }
  }
  return d;
}

/** Smooth value noise: hashes on a grid of `cell`, eased between. */
function noise(x: number, y: number, cell: number, salt: number): number {
  const gx = Math.floor(x / cell);
  const gy = Math.floor(y / cell);
  const fx = x / cell - gx;
  const fy = y / cell - gy;
  const e = (t: number): number => t * t * (3 - 2 * t);
  const a = hash(gx, gy, salt) + (hash(gx + 1, gy, salt) - hash(gx, gy, salt)) * e(fx);
  const b = hash(gx, gy + 1, salt) + (hash(gx + 1, gy + 1, salt) - hash(gx, gy + 1, salt)) * e(fx);
  return a + (b - a) * e(fy);
}

/** The rock's height: a sloped rim rising to a lumpy top, with a ragged edge up to two pixels past the circles. */
function height(x: number, y: number): number {
  const d = inside(x, y) + noise(x, y, 4, 13) * 2.2;
  if (d < 0) return -1;
  const rim = Math.min(d, 26) / 26;
  return 26 * (1 - (1 - rim) * (1 - rim)) + noise(x, y, 14, 17) * 7 + noise(x, y, 6, 19) * 2.5;
}

function drawRock(): void {
  for (let y = -D.keep.r - 4; y <= 340; y++) {
    for (let x = -230; x <= 230; x++) {
      const h = height(x + 0.5, y + 0.5);
      if (h < 0) continue;
      const gx = Math.max(-6, Math.min(6, height(x + 1.5, y + 0.5) - height(x - 0.5, y + 0.5)));
      const gy = Math.max(-6, Math.min(6, height(x + 0.5, y + 1.5) - height(x + 0.5, y - 0.5)));
      const n = norm3(-gx * 0.45, -gy * 0.45, 1);
      // Slate strata in wavy bands across the rock, and a few pits.
      const band = Math.floor((y * 0.9 + x * 0.35 + noise(x, y, 20, 31) * 18 + 600) / 15) % 5 === 0;
      const pit = noise(x, y, 5, 23) > 0.86 && inside(x, y) > 8;
      set(x, y, band ? 'varkuun-slate' : ROCK, n, pit ? -1 : 0);
    }
  }
}

/** A rust plate with a rivet row round its edge (edges inclusive), bolted onto the rock. */
function scrap(x0: number, y0: number, x1: number, y1: number, salt: number): void {
  plate(x0, y0, x1, y1, RUST, 13, salt);
  for (let x = x0 + 2; x <= x1 - 2; x += 4) {
    set(x, y0 + 1, 'steel', FLAT, 1);
    set(x, y1 - 1, 'steel', FLAT, -1);
  }
}

function drawPlates(): void {
  // Plates over the cut crown of the keep and its flanks, one with a red chevron (the Wake's mark).
  scrap(-44, -86, 43, -44, 51);
  scrap(-90, -26, -56, 10, 53);
  scrap(-70, 4, -40, 28, 55);
  scrap(54, -36, 86, 6, 57);
  scrap(-28, 46, 27, 68, 59);
  // The chevron: a red V, point south, on the crown plate, on a dark ground.
  for (let i = 0; i < 20; i++) {
    for (let w = -1; w < 6; w++) {
      const edge = w < 0 || w > 4;
      for (const x of [-24 + i + w, 23 - i - w]) {
        if (edge) glow(x, -80 + i, 'space-navy', 1);
        else glow(x, -80 + i, 'hazard-red', w === 0 ? 4 : 3);
      }
    }
  }
  // A humstone the Wake took as a prize, bolted into the crown plate under the chevron in a rust clasp.
  plate(-4, -58, 3, -51, RUST);
  for (let y = -56; y <= -53; y++) for (let x = -2; x <= 1; x++) glow(x, y, 'magic-violet', x + y < -57 ? 4 : x + y > -54 ? 2 : 3);
  // HOUSE RULES on the keep's south face, over the harbour head.
  stencil('HOUSE RULES', -Math.floor(stencilWidth('HOUSE RULES') / 2), 80, 'industrial-ochre', 4);
}

function drawHarbourHead(): void {
  // Each berth's number in red on the rock face over it, and its guide lamp's socket.
  for (let i = 0; i < D.berths.length; i++) {
    const b = harbourBerth(i);
    stencil(String(i + 1), b.x - 6, D.face.y - 10, 'hazard-red', 3);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) glow(b.x + 12 + dx, D.face.y - 6 + dy, 'space-navy', 1);
  }
}

function drawLookout(): void {
  // A dark nose pad on the keep's north-west face with red bars either side.
  for (let a = D.bay.bearing - 16; a <= D.bay.bearing + 16; a += 0.25) {
    for (let r = D.keep.r - 6; r <= D.keep.r - 1; r += 0.5) {
      const x = Math.floor(Math.cos(a * DEG) * r);
      const y = Math.floor(Math.sin(a * DEG) * r);
      if (Math.abs(a - D.bay.bearing) > 12) glow(x, y, 'hazard-red', 2);
      else set(x, y, 'helix-gunmetal', norm3(Math.cos(a * DEG) * 0.6, Math.sin(a * DEG) * 0.6, 0.8), Math.round(a) % 5 === 0 ? -1 : 0);
    }
  }
}

function drawHorns(): void {
  // Steel jaw mounts and hazard bands on both tips; the Jaws' chase strips down each horn's crest.
  for (const side of [-1, 1]) {
    const j = D.mouth.jaws[0]!;
    const x = side > 0 ? j.x : -j.x - 1;
    plate(x - 5, j.y - 6, x + 5, j.y + 4, 'steel');
    hazard(side > 0 ? 186 : -197, 300, side > 0 ? 196 : -187, 306, 0.08, ['hazard-red', 3], ['space-navy', 1]);
    for (let y = 136; y <= 294; y++) {
      const cx = side > 0 ? 195 : -196;
      if (get(cx, y) !== undefined) set(cx, y, 'helix-gunmetal', FLAT, -1);
    }
  }
}

function drawMast(): void {
  tube(0, -D.keep.r + 6, 0, D.mast.y0, 3, 'steel');
  ball(0.5, D.mast.y0 + 3.5, 3, 'steel');
  // The Wake's flag streaming east off the mast, red with a dark stripe.
  for (let dy = 0; dy <= 6; dy++) for (let dx = 3; dx <= 14 - Math.floor(dy / 2); dx++) glow(dx, D.mast.y0 + 6 + dy, 'hazard-red', dy === 3 ? 1 : dy === 0 ? 4 : 3);
}

function drawJaw(): void {
  // A scrap jaw facing north: a rust crossbar with two hooked teeth at its ends and a red lock eye; the ram fixes at
  // its south edge.
  plate(0, 3, 10, 6, RUST);
  plate(0, 0, 1, 2, RUST);
  plate(9, 0, 10, 2, RUST);
  set(2, 0, RUST, FLAT, 1);
  set(8, 0, RUST, FLAT, 1);
  glow(5, 5, 'hazard-red', 3);
}

// ---------------------------------------------------------------- write
const BY = 'Drawn by tools/art/den-port.ts (M8-WORLD-RED); moves in src/render/station-life.ts.';
const emit = (o: Omit<Emit, 'manufacturer' | 'species' | 'atlasPage'>): void => P.emit({ ...o, manufacturer: 'red-wake', atlasPage: 1 });

function bounds(): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const k of P.px.keys()) {
    const [x, y] = k.split(',').map(Number) as [number, number];
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [x0 - 1, y0 - 1, x1 - x0 + 3, y1 - y0 + 3];
}

drawRock();
drawPlates();
drawHarbourHead();
drawLookout();
drawHorns();
drawMast();
{
  const [X0, Y0, w, h] = bounds();
  if (w > 640 || h > 640) throw new Error(`the Den's body is ${w}x${h}: over the 640 station limit`);
  emit({
    id: D.sprite,
    file: 'den-port.json',
    description: `The Den as a port (M8-WORLD-RED), the Red Wake's house in a hollowed rock in Red Meridian, ${w}x${h} at scale 1: dark belt rock with slate strata and pits, the keep's crown to the north and two horns round a harbour open to the south; rust-red scrap plates with rivet rows bolted over the keep, the Wake's red chevron on the crown plate over a prize humstone in a rust clasp and HOUSE RULES in ochre over the harbour head; red berth numbers 1 to 4 on the cut face; a dark nose pad with red bars on the keep's north-west for the Lookout; steel jaw mounts and red hazard bands on the horn tips, a dark strip down each horn's crest; a steel mast north with the Wake's red flag. Lit from the upper left. ${BY}`,
    x0: X0,
    y0: Y0,
    w,
    h,
    pivot: [-X0, -Y0],
    outline: true,
  });
}
{
  P.reset();
  drawJaw();
  emit({ id: `${D.sprite}.jaw`, file: 'den-port.jaw.json', description: `A Den berth's jaw (M8-WORLD-RED): a rust crossbar with two hooked teeth and a red lock eye, facing north; its steel ram is drawn live from the mount. Pivot at the ram's end. ${BY}`, x0: -1, y0: -1, w: 13, h: 9, pivot: [6, 8], outline: true });
}
void hash;
