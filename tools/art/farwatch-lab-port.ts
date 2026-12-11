import { FARWATCH_LAB, cradleBerth, hydrophoneAt, polar } from '../../src/render/ports/farwatch-lab.ts';
import { FLAT, hash, norm3, Painter, stencil, stencilWidth, type Emit } from './lib/port-paint.ts';

/**
 * Draws Farwatch Lab as a port (M7-STATION-05, `station.farwatch.lab-port`), Farwatch's research station on Nacre's gas
 * shell (docs/design/stations/station-looks-2026-12.md §4.9). Study before you act: a lab built to be quiet. Vela white,
 * teal glass, green padding; no hazard paint, no clamps.
 *
 * - **The greenhouse dome** at the hub: teal glass on white ribs over a living garden (its fronds sway live).
 * - **The habitat ring**, vela white, FARWATCH on its north face; four spokes with rows of warm windows.
 * - **Five specimen tanks** on short struts round the rim: eidu-ribbon green glass, the north one violet (the humstone
 *   sample under study). They glow and bubble live.
 * - **The telescope's boom** north-east (the scope turns live) and **two hydrophone posts** west (the vane arrays turn
 *   live, toward the loudest ship).
 * - **The docking arm** south: QUIET APPROACH down its spine, the cradle numbers by each cradle, padded green beams
 *   between and below the cradles, a padded mount at the ring for the top two; a green padded strip on the ring's
 *   south-east where the padded bay's heavy rests its nose.
 *
 * The padded arms (`.pad`), the telescope and the hydrophones are their own sprites. The standoff's buoy is the
 * observation buoys' own sprite (station.farwatch.buoy), shown by the kit. Same painter as the other ports
 * (tools/art/lib/port-paint.ts). Packed on atlas page 1. No randomness, no external input. Candidate art.
 * Usage: node tools/art/farwatch-lab-port.ts
 */

const P = new Painter();
const { set, get, glow, plate, ball, tube } = P;
const F = FARWATCH_LAB;
const DEG = Math.PI / 180;

function drawStruts(): void {
  for (const t of F.tanks) {
    const [ax, ay] = polar(F.ring.outer - 3, t.bearing);
    const [bx, by] = polar(F.tank.at - F.tank.r + 2, t.bearing);
    tube(ax, ay, bx, by, 4, 'vela-alloy');
  }
  const [ax, ay] = polar(F.ring.outer - 3, F.telescope.bearing);
  const [bx, by] = polar(F.telescope.at, F.telescope.bearing);
  tube(ax, ay, bx, by, 5, 'vela-alloy', 7);
  ball(bx + 0.5, by + 0.5, 6, 'steel');
  for (const b of F.hydrophones) {
    const [hx, hy] = hydrophoneAt(b);
    const [rx, ry] = polar(F.ring.outer - 3, b);
    tube(rx, ry, hx, hy, 3, 'vela-alloy', 6);
    ball(hx + 0.5, hy + 0.5, 4, 'steel');
  }
}

function drawRing(): void {
  for (let y = -F.ring.outer - 1; y <= F.ring.outer; y++) {
    for (let x = -F.ring.outer - 1; x <= F.ring.outer; x++) {
      const qx = x + 0.5;
      const qy = y + 0.5;
      const r = Math.hypot(qx, qy);
      if (r < F.ring.inner || r > F.ring.outer) continue;
      const u = ((r - F.ring.inner) / (F.ring.outer - F.ring.inner)) * 2 - 1;
      const n = norm3((qx / r) * u * 0.85, (qy / r) * u * 0.85, Math.sqrt(Math.max(0, 1 - u * u)) + 0.2);
      const arc = Math.atan2(qy, qx) * r;
      set(x, y, 'vela-alloy', n, Math.floor(arc + 900) % 20 === 0 ? -1 : 0);
    }
  }
  // A fine teal stripe round the middle of the ring.
  for (let a = 0; a < 360; a += 0.2) {
    const r = (F.ring.inner + F.ring.outer) / 2;
    glow(Math.floor(Math.cos(a * DEG) * r), Math.floor(Math.sin(a * DEG) * r), 'coolant-teal', 2);
  }
  // The padded bay's nose pad: green padding on the ring's south-east face.
  for (let a = F.bay.bearing - 16; a <= F.bay.bearing + 16; a += 0.25) {
    for (let r = F.ring.outer - 4; r <= F.ring.outer; r += 0.5) {
      const x = Math.floor(Math.cos(a * DEG) * r);
      const y = Math.floor(Math.sin(a * DEG) * r);
      set(x, y, 'organic-green', norm3(Math.cos(a * DEG) * 0.6, Math.sin(a * DEG) * 0.6, 0.8), Math.round(a) % 6 === 0 ? -1 : 0);
    }
  }
  // FARWATCH on the ring's north face.
  stencil('FARWATCH', -Math.floor(stencilWidth('FARWATCH') / 2), -F.ring.outer + 6, 'space-navy', 2, 0.04);
  // Spokes with rows of warm windows.
  for (const deg of F.spokes) {
    const [ax, ay] = polar(F.dome.r - 2, deg);
    const [bx, by] = polar(F.ring.inner + 1, deg);
    tube(ax, ay, bx, by, 8, 'vela-alloy');
    for (let r = F.dome.r + 4; r < F.ring.inner - 2; r += 5) {
      const [wx, wy] = polar(r, deg);
      glow(wx, wy, 'industrial-ochre', 4);
      glow(wx + 1, wy, 'industrial-ochre', 3);
    }
  }
}

/** The garden's clumps (centre and radius), placed by a fixed hash: larger beds and smaller fern-green tufts. */
const GARDEN: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  for (let i = 0; out.length < 46 && i < 400; i++) {
    const a = hash(i, 1, 71) * Math.PI * 2;
    const r = Math.sqrt(hash(i, 2, 71)) * (F.dome.r - 8);
    const gr = 3 + Math.floor(hash(i, 3, 71) * 7);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (out.some((g) => Math.hypot(g[0] - x, g[1] - y) < (g[2] + gr) * 0.8)) continue;
    out.push([x, y, gr]);
  }
  return out;
})();

function drawDome(): void {
  const R = F.dome.r;
  for (let y = -R; y <= R; y++) {
    for (let x = -R; x <= R; x++) {
      const dx = (x + 0.5) / R;
      const dy = (y + 0.5) / R;
      const d2 = dx * dx + dy * dy;
      if (d2 > 1) continue;
      const r = Math.hypot(x + 0.5, y + 0.5);
      const a = (Math.atan2(y + 0.5, x + 0.5) / DEG + 360) % 360;
      // The white ribs: eight meridians and two rings, and the rim.
      const rib = d2 > 0.92 || Math.abs(r - 26) < 0.6 || Math.abs(r - 48) < 0.6 || (r > 8 && a % 45 < 45 / (r * 0.9));
      if (rib) {
        set(x, y, 'vela-alloy', norm3(dx * 0.8, dy * 0.8, Math.sqrt(1 - d2) + 0.3));
        continue;
      }
      // The garden under the glass: round clumps of green (lit like little domes), dark teal water between.
      const blob = GARDEN.find((g) => Math.hypot(x + 0.5 - g[0], y + 0.5 - g[1]) <= g[2]);
      if (blob) {
        const [gx, gy, gr] = blob;
        const ox = (x + 0.5 - gx) / gr;
        const oy = (y + 0.5 - gy) / gr;
        set(x, y, gr > 6 ? 'organic-green' : 'eidu-ribbon', norm3(ox * 0.8, oy * 0.8, Math.sqrt(Math.max(0, 1 - ox * ox - oy * oy)) + 0.3), hash(x, y, 23) < 0.08 ? 1 : 0);
      } else glow(x, y, 'coolant-teal', 0);
      // The glass's glint, upper left.
      if (r > 34 && r < 44 && a > 200 && a < 250) glow(x, y, 'coolant-teal', 4);
    }
  }
}

function drawTanks(): void {
  for (const t of F.tanks) {
    const [cx, cy] = polar(F.tank.at, t.bearing);
    const R = F.tank.r;
    const glass = t.sample ? 'magic-violet' : 'eidu-ribbon';
    for (let y = -R; y <= R; y++) {
      for (let x = -R; x <= R; x++) {
        const d = Math.hypot(x + 0.5, y + 0.5) / R;
        if (d > 1) continue;
        if (d > 0.82) set(cx + x, cy + y, 'vela-alloy', norm3((x / R) * 0.9, (y / R) * 0.9, 0.5));
        else glow(cx + x, cy + y, glass, d > 0.66 ? 1 : x - y > 4 && x - y < 7 ? 4 : t.sample && d < 0.3 ? 4 : 2);
      }
    }
    // The specimen: a darker shape suspended in the glow.
    const shape = t.sample ? 'magic-violet' : 'organic-green';
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.abs(x) + Math.abs(y) <= 3 && hash(x + cx, y + cy, 29) < 0.8) glow(cx + x, cy + y + 1, shape, t.sample ? 5 : 1);
  }
}

function drawArm(): void {
  const h = F.arm.half;
  for (let y = F.ring.outer - 6; y <= F.arm.y1; y++) {
    for (let x = -h; x <= h - 1; x++) {
      const u = (x + 0.5) / h;
      set(x, y, 'vela-alloy', norm3(u * 0.8, y === F.arm.y1 ? 0.8 : 0, Math.sqrt(Math.max(0, 1 - u * u)) + 0.25), y % 16 === 0 ? -1 : 0);
    }
  }
  // The padded beams between and below the cradles, and a padded mount at the ring for the top pair.
  for (const y of F.cradle.beams) {
    for (const side of [-1, 1]) {
      for (let k = h; k < F.cradle.beamX; k++) {
        for (let dy = -3; dy <= 3; dy++) {
          const x = side * k - (side < 0 ? 1 : 0);
          const u = dy / 3.5;
          const pad = Math.abs(dy) <= 1 && k > h + 1 && k < F.cradle.beamX - 2;
          set(x, y + dy, pad ? 'organic-green' : 'vela-alloy', norm3(0, u * 0.8, 0.7), pad && k % 4 === 0 ? -1 : 0);
        }
      }
    }
  }
  for (const c of F.cradles.filter((c) => c.y === Math.min(...F.cradles.map((o) => o.y)))) {
    const x = c.side * 30;
    plate(x - 4, c.y - 44, x + 3, c.y - 37, 'vela-alloy');
    for (let dx = -2; dx <= 1; dx++) set(x + dx, c.y - 38, 'organic-green', FLAT);
  }
  // QUIET APPROACH down the spine, one letter under the next.
  let y = F.ring.outer + 8;
  for (const ch of 'QUIET APPROACH') {
    if (ch !== ' ') stencil(ch, -1, y, 'coolant-teal', 1);
    y += 6;
  }
  // Each cradle's number by its berth, on the arm's face toward it.
  for (const c of F.cradles) stencil(String(cradleBerth(c).name.slice(-1)), c.side > 0 ? 3 : -6, c.y + 4, 'industrial-ochre', 3);
}

function drawPad(): void {
  // A padded arm's head facing north: a green cushion on a white backing plate, a short ram socket behind it.
  for (let y = -7; y <= 0; y++) {
    for (let x = -6; x <= 5; x++) {
      if (y < -4) {
        const u = (x + 0.5) / 6;
        set(x, y, 'organic-green', norm3(u * 0.7, y === -7 ? -0.6 : 0, 0.8), x % 3 === 0 ? -1 : 0);
      } else if (Math.abs(x + 0.5) < 5) set(x, y, 'vela-alloy', norm3((x + 0.5) / 6, 0, 0.8), y === 0 ? -1 : 0);
    }
  }
}

function drawTelescope(): void {
  const L = F.telescope.length;
  for (let y = -L; y <= 3; y++) {
    const half = y < -L + 5 ? 4 : 3;
    for (let x = -half; x <= half - 1; x++) {
      const u = (x + 0.5) / half;
      set(x, y, 'vela-alloy', norm3(u * 0.8, 0, Math.sqrt(Math.max(0, 1 - u * u)) + 0.25), y % 8 === 0 ? -1 : 0);
    }
  }
  for (let x = -3; x <= 2; x++) glow(x, -L, x === -2 ? 'coolant-teal' : 'space-navy', x === -2 ? 4 : 2);
  ball(0, 0, 3, 'steel');
}

function drawHydrophone(): void {
  // A vane array facing north: five eidu-ribbon vanes fanned on a white boom, a listening bulb at the hub.
  for (let x = -8; x <= 7; x++) set(x, 0, 'vela-alloy', norm3(0, -0.4, 0.9));
  for (const [k, dx] of [-8, -4, 0, 4, 7].entries()) {
    const lean = (dx / 8) * 3;
    for (let y = -1; y >= -7; y--) {
      const x = Math.round(dx + (lean * -y) / 7);
      set(x, y, 'eidu-ribbon', norm3(-0.4, -0.3, 0.8), y === -7 ? 1 : k % 2);
    }
  }
  ball(0, 1, 2.5, 'eidu-ribbon');
}

// ---------------------------------------------------------------- write
const BY = 'Drawn by tools/art/farwatch-lab-port.ts (M7-STATION-05); moves in src/render/station-life.ts.';
const emit = (o: Omit<Emit, 'manufacturer' | 'species' | 'atlasPage'>): void => P.emit({ ...o, manufacturer: 'farwatch', atlasPage: 1 });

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

drawStruts();
drawArm();
drawRing();
drawDome();
drawTanks();
{
  const [X0, Y0, w, h] = bounds();
  if (w > 640 || h > 640) throw new Error(`Farwatch Lab's body is ${w}x${h}: over the 640 station limit`);
  emit({
    id: F.sprite,
    file: 'farwatch-lab-port.json',
    description: `Farwatch Lab as a port (M7-STATION-05), Farwatch's research station on Nacre's gas shell, ${w}x${h} at scale 1, quiet and soft: a greenhouse dome of dark teal glass on white ribs over clumps of living green garden at the hub; a white vela-alloy habitat ring with a fine teal stripe and FARWATCH on its north face, on four spokes with rows of warm ochre windows; five specimen tanks on short white struts round the rim, green eidu-ribbon glass with a specimen suspended in each, the north tank violet with the humstone sample; the telescope's white boom and steel mount north-east; two hydrophone posts west; the docking arm south with QUIET APPROACH down its spine in teal, the four cradle numbers by their berths, padded green beams between and below the cradles and padded mounts at the ring; a green padded strip on the ring's south-east where the padded bay's heavy rests its nose. No hazard paint, no clamps. Lit from the upper left. ${BY}`,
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
  drawPad();
  const [X0, Y0, w, h] = bounds();
  emit({ id: `${F.sprite}.pad`, file: 'farwatch-lab-port.pad.json', description: `Farwatch Lab's padded arm head (M7-STATION-05): a green cushion on a white backing plate, facing north; it closes onto a cradled ship's flank with a soft thump instead of a clamp. Pivot at the ram's socket. ${BY}`, x0: X0, y0: Y0, w, h, pivot: [-X0, -Y0], outline: true });
}
{
  P.reset();
  drawTelescope();
  const [X0, Y0, w, h] = bounds();
  emit({ id: `${F.sprite}.telescope`, file: 'farwatch-lab-port.telescope.json', description: `Farwatch Lab's observation telescope (M7-STATION-05): a white tube on a steel pivot, a teal glint in its lens, facing north; it tracks the ribbon of living light in the gas shell. Pivot at its mount. ${BY}`, x0: X0, y0: Y0, w, h, pivot: [-X0, -Y0], outline: true });
}
{
  P.reset();
  drawHydrophone();
  const [X0, Y0, w, h] = bounds();
  emit({ id: `${F.sprite}.hydrophone`, file: 'farwatch-lab-port.hydrophone.json', description: `A Farwatch Lab hydrophone vane array (M7-STATION-05): five green eidu-ribbon vanes fanned on a white boom with a listening bulb at the hub, facing north; it turns toward the loudest ship near the lab. Pivot at its post. ${BY}`, x0: X0, y0: Y0, w, h, pivot: [-X0, -Y0], outline: true });
}
void get;
