import { CHARTER_RING, pierBerth, polar, tallyLamps } from '../../src/render/ports/charter-ring.ts';
import { FLAT, hash, norm3, Painter, stencil, stencilWidth, type Emit } from './lib/port-paint.ts';

/**
 * Draws the Charter Ring as a port (M8-WORLD-RED, `station.red-meridian.charter-ring`), the Klykk Mutual's hall ring on
 * the Siege Line (docs/design/campaign-ch7-8-2026-12.md §3.2, §3.4). Neutral ground: brass plate, hex panels, the
 * counting table in the middle with the four sides' tally lamps round its rim.
 *
 * - **The vote hall** at the hub: a hexagonal roof of brass hex panels, darker toward the rim, round the counting table
 *   (a dark round table with twelve lamp sockets and a quarter of its rim in each side's colour).
 * - **The hall ring**: brass, CHARTER on its north face, a row of warm windows, six spokes to the hall.
 * - **Four pledge masts** on the ring's north arc, each with its side's pennant (ochre, teal, red, white).
 * - **The Hall Pier** west: brass deck with hex panels, the berth numbers on its faces, two cross beams, root plates
 *   at the ring for the inner clamps.
 * - **The Muster Bay** pad: a dark nose plate with hazard bars on the ring's north-east face.
 * - **The Long Slip** south: two long brass rails from the ring with a cross beam behind the capital's nose, clamp
 *   mounts on their inner faces, LONG SLIP down the west rail, hazard ends.
 *
 * Same painter as the other ports (tools/art/lib/port-paint.ts). Packed on atlas page 1. No randomness, no external
 * input. Candidate art. Usage: node tools/art/charter-ring-port.ts
 */

const P = new Painter();
const { set, glow, plate, ball, tube, hazard } = P;
const C = CHARTER_RING;
const DEG = Math.PI / 180;
const BRASS = 'klykk-brass';

/** A pixel column mirrored across the axis (pixel x mirrors to -x - 1). */
const mx = (x: number): number => -x - 1;

function drawSlip(): void {
  const s = C.slip;
  for (const side of [-1, 1]) {
    const x0 = side > 0 ? s.x - s.half : mx(s.x + s.half);
    const x1 = side > 0 ? s.x + s.half : mx(s.x - s.half);
    plate(x0, s.y0, x1, s.y1, BRASS, 10, 31 + side);
    // A dark keel groove down the rail's middle, and the hazard end.
    for (let y = s.y0 + 4; y < s.y1 - 10; y++) set(side > 0 ? s.x : mx(s.x), y, BRASS, FLAT, -2);
    hazard(x0 + 1, s.y1 - 8, x1 - 1, s.y1 - 1, 0.05, ['hazard-red', 3], ['space-navy', 1]);
    // Clamp mounts on the inner face.
    for (const y of s.clamps) {
      const fx = side > 0 ? s.x - s.half - 3 : mx(s.x - s.half - 3);
      plate(Math.min(fx, fx + side * 3), y - 5, Math.max(fx, fx + side * 3), y + 5, 'steel');
    }
  }
  // The cross beam behind the capital's nose, from rail to rail.
  plate(mx(s.x + s.half), s.cross, s.x + s.half, s.cross + 7, BRASS, 8, 37);
  // LONG SLIP down the west rail, one letter under the next.
  let y = 170;
  for (const ch of 'LONG SLIP') {
    if (ch !== ' ') stencil(ch, mx(s.x) - 1, y, 'space-navy', 1);
    y += 7;
  }
}

function drawPier(): void {
  const p = C.pier;
  for (let y = -p.half; y <= p.half - 1; y++) {
    for (let x = p.x1; x <= p.x0; x++) {
      const u = (y + 0.5) / p.half;
      // Hex panels along the deck: a seam every 12, offset each row of panels.
      const seam = (x - p.x1) % 12 === 0;
      set(x, y, BRASS, norm3(0, u * 0.8, Math.sqrt(Math.max(0, 1 - u * u)) + 0.25), seam ? -1 : hash(Math.floor(x / 12), 0, 41) < 0.2 ? -1 : 0);
    }
  }
  // The cross beams, out either side of the deck.
  for (const bx of C.beams.xs) plate(bx - 3, -C.beams.y, bx + 3, C.beams.y - 1, BRASS, 6, 43);
  // Root plates at the ring for the inner berths' near clamps, on short struts.
  for (const side of [-1, 1]) {
    const y0 = side * 30;
    tube(C.ring.outer * -1 + 2, y0, -151, y0, 4, BRASS);
    plate(-156, Math.min(y0 - 4, y0 + 4), -149, Math.max(y0 - 4, y0 + 4), BRASS);
  }
  // Each berth's number on the pier face toward it.
  for (const b of C.berths) stencil(String(pierBerth(b).name.slice(-1)), b.x - 1, b.side < 0 ? -p.half + 1 : p.half - 6, 'space-navy', 1);
  // The pier's end: a hazard band.
  hazard(p.x1, -p.half, p.x1 + 5, p.half - 1, 0.05, ['hazard-red', 3], ['space-navy', 1]);
}

function drawRing(): void {
  for (let y = -C.ring.outer - 1; y <= C.ring.outer; y++) {
    for (let x = -C.ring.outer - 1; x <= C.ring.outer; x++) {
      const qx = x + 0.5;
      const qy = y + 0.5;
      const r = Math.hypot(qx, qy);
      if (r < C.ring.inner || r > C.ring.outer) continue;
      const u = ((r - C.ring.inner) / (C.ring.outer - C.ring.inner)) * 2 - 1;
      const n = norm3((qx / r) * u * 0.85, (qy / r) * u * 0.85, Math.sqrt(Math.max(0, 1 - u * u)) + 0.2);
      const arc = Math.atan2(qy, qx) * r;
      const panel = Math.floor((arc + 2000) / 18);
      set(x, y, BRASS, n, Math.floor(arc + 2000) % 18 === 0 ? -1 : hash(panel, 1, 47) < 0.15 ? -1 : 0);
    }
  }
  // A row of warm windows round the middle of the ring, every 9 pixels of arc, gaps where the spokes meet it.
  const mid = (C.ring.inner + C.ring.outer) / 2;
  for (let a = 0; a < 360; a += 360 / ((2 * Math.PI * mid) / 9)) {
    if (C.spokes.some((s) => Math.abs(((a - s + 540) % 360) - 180) < 5)) continue;
    if (a > 225 && a < 315) continue; // CHARTER is painted on the north face
    const x = Math.floor(Math.cos(a * DEG) * mid);
    const y = Math.floor(Math.sin(a * DEG) * mid);
    glow(x, y, 'vela-alloy', 3);
    glow(x + 1, y, 'vela-alloy', 2);
    glow(x, y + 1, 'klykk-brass', 0);
    glow(x + 1, y + 1, 'klykk-brass', 0);
  }
  stencil('CHARTER', -Math.floor(stencilWidth('CHARTER') / 2), -C.ring.outer + 9, 'space-navy', 1, 0.03);
  // Spokes to the hall.
  for (const deg of C.spokes) {
    const [ax, ay] = polar(C.hall.r - 14, deg);
    const [bx, by] = polar(C.ring.inner + 1, deg);
    tube(ax, ay, bx, by, 10, BRASS, 6);
  }
  // The Muster Bay's nose pad on the ring's north-east face: a dark plate with red bars either side.
  for (let a = C.bay.bearing - 14; a <= C.bay.bearing + 14; a += 0.25) {
    for (let r = C.ring.outer - 4; r <= C.ring.outer; r += 0.5) {
      const x = Math.floor(Math.cos(a * DEG) * r);
      const y = Math.floor(Math.sin(a * DEG) * r);
      const edge = Math.abs(a - C.bay.bearing) > 11;
      if (edge) glow(x, y, 'hazard-red', 2);
      else set(x, y, 'helix-gunmetal', norm3(Math.cos(a * DEG) * 0.6, Math.sin(a * DEG) * 0.6, 0.8), Math.round(a) % 5 === 0 ? -1 : 0);
    }
  }
}

function drawMasts(): void {
  const pennant: Record<string, readonly [string, number]> = { union: ['industrial-ochre', 3], helix: ['coolant-teal', 3], 'red-wake': ['hazard-red', 3], charter: ['vela-alloy', 3] };
  for (const m of C.masts) {
    const [ax, ay] = polar(C.ring.outer - 2, m.bearing);
    const [bx, by] = polar(C.mast.at, m.bearing);
    tube(ax, ay, bx, by, 3, 'steel');
    ball(bx + 0.5, by + 0.5, 3, 'steel');
    // The pennant: a short flag off the mast top, in the side's colour, streaming east.
    const [r, t] = pennant[m.side]!;
    for (let dy = -2; dy <= 2; dy++) for (let dx = 3; dx <= 9 - Math.abs(dy); dx++) glow(bx + dx, by + dy - 6, r, dy === -2 ? t + 1 : t);
  }
}

function drawHall(): void {
  const R = C.hall.r;
  // A hexagon with flat north and south edges: |y| <= R*sin60 and |x|*sin60 + |y|*cos60 <= R*sin60.
  const s60 = Math.sin(60 * DEG);
  for (let y = -R; y <= R; y++) {
    for (let x = -R; x <= R; x++) {
      const qx = Math.abs(x + 0.5);
      const qy = Math.abs(y + 0.5);
      const d = Math.max(qy / s60, (qx * s60 + qy * 0.5) / s60);
      if (d > R) continue;
      const t = d / R;
      // Hex rings of roof panels: a seam every 11 of hex radius, a sloped roof (normals out from the centre).
      const n = norm3(((x + 0.5) / R) * 0.7 * t, ((y + 0.5) / R) * 0.7 * t, 1);
      const seam = Math.floor(d) % 11 === 0;
      set(x, y, d > R - 3 ? 'tessel-graphite' : BRASS, n, seam ? -1 : t > 0.8 ? -1 : 0);
    }
  }
  // The counting table: a dark round top, a rim in the four sides' colours, twelve lamp sockets.
  const T = C.hall.table;
  const rim: Record<string, readonly [string, number]> = { union: ['industrial-ochre', 2], helix: ['coolant-teal', 2], 'red-wake': ['hazard-red', 2], charter: ['vela-alloy', 2] };
  const quarter = (deg: number): string => (['union', 'helix', 'red-wake', 'charter'] as const)[Math.floor((((deg - 0) % 360) + 360) % 360 / 90)]!;
  for (let y = -T; y <= T; y++) {
    for (let x = -T; x <= T; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > T) continue;
      const deg = (Math.atan2(y + 0.5, x + 0.5) / DEG + 360) % 360;
      if (d > T - 2) {
        const [r, t] = rim[quarter(deg)]!;
        glow(x, y, r, t);
      } else glow(x, y, 'space-navy', d < 6 ? 2 : 1);
    }
  }
  for (const l of tallyLamps()) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) glow(l.at[0] + dx, l.at[1] + dy, 'tessel-graphite', 1);
  // The counting stone at the table's centre: a humstone in a brass clasp, the Mutual's oath that the count is true.
  plate(-4, -4, 3, 3, BRASS);
  for (let y = -2; y <= 1; y++) for (let x = -2; x <= 1; x++) glow(x, y, 'magic-violet', x + y < -1 ? 4 : x + y > 0 ? 2 : 3);
}

// ---------------------------------------------------------------- write
const BY = 'Drawn by tools/art/charter-ring-port.ts (M8-WORLD-RED); moves in src/render/station-life.ts.';
const emit = (o: Omit<Emit, 'manufacturer' | 'species' | 'atlasPage'>): void => P.emit({ ...o, manufacturer: 'klykk-mutual', species: 'klykk', atlasPage: 1 });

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

drawSlip();
drawPier();
drawRing();
drawMasts();
drawHall();
{
  const [X0, Y0, w, h] = bounds();
  if (w > 640 || h > 640) throw new Error(`the Charter Ring's body is ${w}x${h}: over the 640 station limit`);
  emit({
    id: C.sprite,
    file: 'charter-ring-port.json',
    description: `The Charter Ring as a port (M8-WORLD-RED), the Klykk Mutual's hall ring on the Siege Line, ${w}x${h} at scale 1, neutral ground in brass: a hexagonal vote hall of brass hex roof panels at the hub round a dark counting table whose rim is quartered in the four sides' colours (ochre, teal, red, white) with twelve tally lamp sockets and a humstone counting stone in a brass clasp at its centre; the brass hall ring on six spokes with a row of warm windows and CHARTER on its north face; four pledge masts on the north arc with ochre, teal, red and white pennants; the Hall Pier west with hex-panelled deck, berth numbers 1 to 4, two cross beams and root plates for the clamps; a dark nose pad with red bars on the ring's north-east for the Muster Bay; the Long Slip south, two long brass rails with keel grooves, clamp mounts, a cross beam behind a capital's nose, LONG SLIP down the west rail and red hazard ends. Lit from the upper left. ${BY}`,
    x0: X0,
    y0: Y0,
    w,
    h,
    pivot: [-X0, -Y0],
    outline: true,
  });
}
