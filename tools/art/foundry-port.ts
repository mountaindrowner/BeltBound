import { ARM_BEARING, FOUNDRY, alongArm, cradleLimbs } from '../../src/render/ports/foundry-exchange.ts';
import { FLAT, hash, norm3, Painter, type Emit, type Vec } from './lib/port-paint.ts';

/**
 * Draws the Foundry Exchange as a port (M7-STATION-02, `station.klykk.foundry-port`), the Klykk Mutual's exchange at
 * Cinder, about 540 px across at scale 1 (docs/design/stations/station-looks-2026-12.md §4.2). Klykk Foundries'
 * language (art/style/design-languages.md): a contract made of joints, everything in threes, brass joints and ribs over
 * dark steel, hex plating, amber lamps like eyes, humstones set in the joints (magitech 70/30: the stones are in the
 * joints and the dome's ring, where a Klykk ship carries them; the crucible is fire, not magic).
 *
 * - The core: a flat-topped hexagon of hex plating with a brass rim, three humstones at the arm faces, three flues on
 *   the other faces, a glass dome with three brass ribs and, under it, the great crucible glowing: the brightest thing
 *   on the station, a smelter you read at a glance. The tally board on the south face (its marks are drawn live).
 * - Three ribbed arms (brass rib bands, jointed collars with a stone each, a walkway, window slits), braced in a
 *   triangle near the core.
 * - North arm: two heavy cradles (three ribs each, saddles, lamps) and the Third Arm's knuckle at the tip.
 * - East arm: the ore conveyor, the crusher (rust-scarred block, glowing cracks, an intake mouth with teeth at the tip)
 *   and the Hopper's socket; the third cradle off its north face.
 * - West arm: nine hex pods in threes on necks, each a cup open to its mouth with a three-ray floor mark and an eye lamp.
 * - Tug pads on the apron, the tugs' home.
 *
 * The geometry is shared with the berths and the moving parts (src/render/ports/foundry-exchange.ts `FOUNDRY`). Besides the body
 * it writes the parts drawn live: the tug and the crucible's pour. The claws' fingers, booms and clamp rams are drawn
 * live as pixels (src/render/station-rig.ts). Same method and painter as tools/art/dock-nine-port.ts. Candidate art.
 * Usage: node tools/art/foundry-port.ts
 */

const P = new Painter();
const { set, get, shade, glow, line, plate, ball, truss, tube } = P;
const F = FOUNDRY;
const { tugPads: TUG_PADS, tally: TALLY } = FOUNDRY;
const TAU = Math.PI * 2;

/** Whether (x, y) is inside the flat-topped hexagon of vertex radius `r` at (cx, cy). */
function inHex(x: number, y: number, cx: number, cy: number, r: number, rot = 0): boolean {
  const dx = x - cx;
  const dy = y - cy;
  const a = Math.atan2(dy, dx) - rot;
  const d = Math.hypot(dx, dy);
  // The hexagon's edge at bearing a: apothem / cos(a to the nearest face normal).
  const sector = ((((a - Math.PI / 6) % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6;
  return d <= (r * Math.cos(Math.PI / 6)) / Math.cos(sector);
}

/** A hexagon's normal at (x, y): its face's outward way, tilted the more near the rim. */
function hexNormal(x: number, y: number, cx: number, cy: number, r: number, rot = 0, rim = 3): Vec {
  for (let k = 1; k <= rim; k++) {
    if (!inHex(x + 0.5, y + 0.5, cx, cy, r - k, rot)) {
      const a = Math.atan2(y + 0.5 - cy, x + 0.5 - cx) - rot;
      const face = Math.round((a - Math.PI / 6) / (Math.PI / 3)) * (Math.PI / 3) + Math.PI / 6 + rot;
      return norm3(Math.cos(face) * 0.8, Math.sin(face) * 0.8, 0.6);
    }
  }
  return FLAT;
}

/** A plate of hex cells (Klykk plating): seams on a small hex grid, some cells darker. */
function hexCell(x: number, y: number, size: number, salt: number): { seam: boolean; dirty: boolean } {
  // Axial coordinates of a pointy hex grid.
  const q = ((Math.sqrt(3) / 3) * x - y / 3) / size;
  const r = ((2 / 3) * y) / size;
  let rx = Math.round(q);
  let rz = Math.round(r);
  const ry = Math.round(-q - r);
  const dx = Math.abs(rx - q);
  const dy = Math.abs(ry - (-q - r));
  const dz = Math.abs(rz - r);
  if (dx > dy && dx > dz) rx = -ry - rz;
  else if (dy <= dz) rz = -rx - ry;
  const cx = size * Math.sqrt(3) * (rx + rz / 2);
  const cy = size * 1.5 * rz;
  const seam = !inHexPointy(x, y, cx, cy, size - 0.9);
  return { seam, dirty: hash(rx, rz, salt) < 0.22 };
}

function inHexPointy(x: number, y: number, cx: number, cy: number, r: number): boolean {
  return inHex(x, y, cx, cy, r, Math.PI / 6);
}

/** A ribbed arm girder from `d0` to `d1` along `bearing`: dark steel box, brass rib bands, a walkway, window slits. */
function arm(bearing: number, d0: number, d1: number, half: number, salt: number): void {
  const ux = Math.cos(bearing);
  const uy = Math.sin(bearing);
  const [ax, ay] = [ux * d0, uy * d0];
  const len = d1 - d0;
  const box = Math.ceil(Math.max(Math.abs(ux * d1), Math.abs(uy * d1)) + half + 2);
  for (let y = -box; y <= box; y++) {
    for (let x = -box; x <= box; x++) {
      const rx = x + 0.5 - ax;
      const ry = y + 0.5 - ay;
      const a = rx * ux + ry * uy;
      const c = -rx * uy + ry * ux;
      if (a < 0 || a > len || Math.abs(c) > half) continue;
      const u = c / half;
      const rib = Math.floor(a) % 12 < 2;
      const edge = Math.abs(c) > half - 1.5;
      const n = norm3(-uy * u * 0.85, ux * u * 0.85, Math.sqrt(Math.max(0, 1 - 0.7 * u * u)) + 0.15);
      if (rib) set(x, y, 'klykk-brass', n, Math.floor(a) % 12 === 1 ? -1 : 0);
      else if (edge) set(x, y, 'steel', n, -1);
      else if (Math.abs(c) < 1.5) set(x, y, 'steel', n, (Math.floor(a) % 4 === 0 ? -1 : 0) + (hash(Math.floor(a / 12), 0, salt) < 0.2 ? -1 : 0));
      else {
        const seg = Math.floor(a / 12);
        const slit = Math.abs(Math.abs(c) - half * 0.55) < 0.6 && Math.floor(a) % 12 > 4 && Math.floor(a) % 12 < 10;
        if (slit) {
          const lit = hash(seg, Math.sign(c), salt + 1);
          if (lit < 0.6) glow(x, y, 'industrial-ochre', lit < 0.15 ? 2 : 3);
          else if (lit < 0.75) glow(x, y, 'coolant-teal', 3);
          else set(x, y, 'space-navy', FLAT, 0, ['space-navy', 1]);
        } else set(x, y, 'steel', n, hash(seg, Math.floor(c / 4), salt) < 0.18 ? -1 : 0);
      }
    }
  }
}

/** A brass joint collar across an arm at `d`, wider than the arm, with a humstone in its middle. */
function collar(bearing: number, d: number, half: number, stone: boolean): void {
  const ux = Math.cos(bearing);
  const uy = Math.sin(bearing);
  for (let a = -3; a <= 3; a++) {
    for (let c = -half - 3; c <= half + 3; c++) {
      const x = Math.round(ux * (d + a) - uy * c);
      const y = Math.round(uy * (d + a) + ux * c);
      const n = norm3(ux * (a / 4) - uy * (c / (half + 3)) * 0.6, uy * (a / 4) + ux * (c / (half + 3)) * 0.6, 0.7);
      set(x, y, 'klykk-brass', n, Math.abs(a) === 3 ? -1 : 0);
    }
  }
  if (stone) stoneAt(Math.round(ux * d), Math.round(uy * d));
}

/** A humstone in a brass bezel: a violet diamond, lit on its upper left. */
function stoneAt(cx: number, cy: number): void {
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.abs(x) + Math.abs(y) <= 4) set(cx + x, cy + y, 'klykk-brass', norm3(x * 0.2, y * 0.2, 0.9), -1);
  for (let y = -2; y <= 2; y++) {
    for (let x = -2; x <= 2; x++) {
      if (Math.abs(x) + Math.abs(y) > 2) continue;
      const tone = x + y < -1 ? 4 : x + y < 0 ? 3 : x + y < 2 ? 2 : 1;
      glow(cx + x, cy + y, 'magic-violet', tone);
    }
  }
}

/** A flat-topped hex pod of vertex radius r, a cup open toward bearing `out`, on a neck to the arm. */
function pod(cx: number, cy: number, r: number, out: number, index: number): void {
  // The neck: a brass-ringed tube from the pod's back to the arm's axis.
  const bx = cx - Math.cos(out) * (r + 14);
  const by = cy - Math.sin(out) * (r + 14);
  tube(cx - Math.cos(out) * (r - 6), cy - Math.sin(out) * (r - 6), bx, by, 9, 'steel', 4);
  // The cup: rotate the hexagon so a face looks out of the mouth.
  const rot = out - Math.PI / 6;
  const R = Math.ceil(r) + 2;
  for (let y = -R; y <= R; y++) {
    for (let x = -R; x <= R; x++) {
      const px = cx + x;
      const py = cy + y;
      if (!inHex(px + 0.5, py + 0.5, cx, cy, r, rot)) continue;
      const wall = !inHex(px + 0.5, py + 0.5, cx, cy, r - 5, rot);
      const toward = Math.cos(Math.atan2(y + 0.5, x + 0.5) - out);
      // The mouth: the wall is open on the face toward `out`.
      if (wall && toward > 0.55) continue;
      if (wall) {
        const rim = !inHex(px + 0.5, py + 0.5, cx, cy, r - 2, rot);
        set(px, py, rim ? 'klykk-brass' : 'steel', hexNormal(px, py, cx, cy, r, rot, 2), rim ? 0 : hash(px, py, 61) < 0.2 ? -1 : 0);
      } else {
        // The floor: dark, a three-ray mark where the fingers stand, scuffs.
        const a = Math.atan2(y + 0.5, x + 0.5) - (out + Math.PI);
        const ray = [0, (2 * Math.PI) / 3, (-2 * Math.PI) / 3].some((k) => Math.abs(Math.atan2(Math.sin(a - k), Math.cos(a - k))) < 0.09) && Math.hypot(x, y) > 5;
        if (ray) glow(px, py, 'industrial-ochre', 1);
        else set(px, py, 'space-navy', FLAT, 0, ['space-navy', hash(px, py, 67) < 0.12 ? 2 : 1]);
      }
    }
  }
  // The back wall's eye lamp (lit live) sits in a dark housing; the pod's three marks beside it.
  const ex = Math.round(cx - Math.cos(out) * (r - 3));
  const ey = Math.round(cy - Math.sin(out) * (r - 3));
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) set(ex + x, ey + y, 'space-navy', FLAT, 0, ['space-navy', 0]);
  const sx = -Math.sin(out);
  const sy = Math.cos(out);
  for (let k = 0; k < (index % 3) + 1; k++) glow(Math.round(ex + sx * (5 + k * 2)), Math.round(ey + sy * (5 + k * 2)), 'klykk-brass', 4);
}

// ---------------------------------------------------------------- the body
function drawBody(): void {
  const { half } = F.arm;
  // Braces in a triangle between the arms, under everything.
  const b = 112;
  const n0 = alongArm(ARM_BEARING.north, b);
  const e0 = alongArm(ARM_BEARING.east, b);
  const w0 = alongArm(ARM_BEARING.west, b);
  truss(n0[0], n0[1], e0[0], e0[1], 6, 'klykk-brass');
  truss(n0[0], n0[1], w0[0], w0[1], 6, 'klykk-brass');
  truss(e0[0], e0[1], w0[0], w0[1], 6, 'klykk-brass');

  // Cradles under the north arm's ships: three ribs a cradle (saddles a heavy lies on), a rail along the arm.
  for (const c of F.cradles) drawCradle(c);

  // The arms.
  arm(ARM_BEARING.north, F.arm.root, F.arm.north, half, 3);
  arm(ARM_BEARING.east, F.arm.root, F.crusher.from, half, 5);
  arm(ARM_BEARING.west, F.arm.root, F.arm.west, half, 7);
  for (const [bear, d] of [[ARM_BEARING.north, 150], [ARM_BEARING.west, 126]] as const) collar(bear, d, half, true);
  for (const bear of [ARM_BEARING.north, ARM_BEARING.east, ARM_BEARING.west]) collar(bear, F.arm.root + 6, half + 1, false);
  // The west arm's end cap: a brass hexagon the tip pods hang on.
  {
    const [cx, cy] = alongArm(ARM_BEARING.west, F.arm.west);
    hexBlock(cx, cy, 18, 'klykk-brass', 'steel', 71);
    stoneAt(cx, cy);
  }
  // The pods.
  F.pods.forEach((p, i) => pod(p.x, p.y, F.podR, p.out, i));
  // The ore conveyor down the east arm (chunks run live) and the crusher at its end.
  drawConveyor();
  drawCrusher();
  // The Third Arm's knuckle at the north tip.
  {
    const [kx, ky] = F.third.mount;
    hexBlock(kx, ky + 3, 13, 'klykk-brass', 'steel', 73);
    stoneAt(kx, ky + 3);
    for (let x = -3; x <= 3; x++) set(kx + x, ky - 9, 'space-navy', FLAT, 0, ['space-navy', 0]);
  }
  // The core and the crucible over the arms' roots.
  drawCore();
  // Ingot racks on the apron east of the pads: three racks of three bars, the newest still glowing.
  for (let r = 0; r < 3; r++) {
    const rx = 18 + r * 16;
    const ry = 112 + r * 6;
    plate(rx - 1, ry - 1, rx + 11, ry + 9, 'steel');
    for (let b = 0; b < 3; b++) {
      for (let x = rx + 1; x <= rx + 9; x++) {
        for (let y = ry + 1 + b * 3; y <= ry + 2 + b * 3; y++) {
          if (r === 0 && b === 0) glow(x, y, 'exhaust', y === ry + 1 ? 2 : 1);
          else set(x, y, 'klykk-brass', y === ry + 1 + b * 3 ? norm3(0, -0.6, 0.8) : norm3(0, 0.6, 0.8));
        }
      }
    }
  }
  // Tug pads on the apron below the west arm's root.
  for (const [px, py] of TUG_PADS) {
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (inHex(px + x + 0.5, py + y + 0.5, px, py, 7, Math.PI / 6)) set(px + x, py + y, 'steel', FLAT, inHex(px + x + 0.5, py + y + 0.5, px, py, 5, Math.PI / 6) ? -1 : 0);
    for (const a of [0, (2 * Math.PI) / 3, (-2 * Math.PI) / 3]) line(px, py, px + Math.round(Math.sin(a) * 4), py - Math.round(Math.cos(a) * 4), 'industrial-ochre', ['industrial-ochre', 2]);
  }
}


/** A solid hexagon block of vertex radius r: rim in `rimRamp`, plated fill in `fill`. */
function hexBlock(cx: number, cy: number, r: number, rimRamp: string, fill: string, salt: number): void {
  for (let y = -r - 1; y <= r + 1; y++) {
    for (let x = -r - 1; x <= r + 1; x++) {
      const px = cx + x;
      const py = cy + y;
      if (!inHex(px + 0.5, py + 0.5, cx, cy, r)) continue;
      const rim = !inHex(px + 0.5, py + 0.5, cx, cy, r - 2);
      set(px, py, rim ? rimRamp : fill, hexNormal(px, py, cx, cy, r, 0, 2), rim ? 0 : hash(Math.floor(x / 4), Math.floor(y / 4), salt) < 0.2 ? -1 : 0);
    }
  }
}

function drawCradle(c: (typeof F.cradles)[number]): void {
  // Three jointed brass limbs off the arm (Klykk arms, in threes), each ending in an upturned saddle a heavy hull lies on.
  const dx = Math.sin(c.clampDir);
  const dy = -Math.cos(c.clampDir);
  cradleLimbs(c).forEach(({ mount: [mx, my], knuckle: [kx, ky], saddle: [ex, ey] }, i) => {
    // The outer limbs bend a little toward the middle one past their knuckle, so the three hold one hull.
    tube(mx, my, kx, ky, 6, 'klykk-brass', 5);
    tube(kx, ky, ex, ey, 5, 'klykk-brass', 4);
    hexBlock(Math.round(kx), Math.round(ky), 6, 'klykk-brass', 'steel', 139 + i);
    stoneAt(Math.round(kx), Math.round(ky));
    // The saddle: a steel pad across the limb's end with a brass lip (its lamp is lit live by the kit).
    const sx = Math.round(ex);
    const sy = Math.round(ey);
    for (let k = -7; k <= 7; k++) {
      for (let t = -2; t <= 1; t++) {
        const x = Math.round(sx - dy * k + dx * t);
        const y = Math.round(sy + dx * k + dy * t);
        set(x, y, t === 1 ? 'klykk-brass' : 'steel', norm3(dx * 0.5 - dy * (k / 10), dy * 0.5 + dx * (k / 10), 0.8), Math.abs(k) === 7 ? -1 : 0);
      }
    }
    glow(sx, sy, 'space-navy', 0);
    // The clamp's mount plate on the arm (its ram is drawn live).
    plate(mx - 2, my - 3, mx + 2, my + 3, 'steel');
    glow(mx, my, 'hazard-red', 2);
  });
  // A coolant line along the limbs' roots on the north arm (the cradle keeps a hot hull's clamps cool).
  if (c.clampDir === ARM_BEARING.east) return;
  const [ax, ay] = c.mounts[0]!;
  const [bx, by] = c.mounts[c.mounts.length - 1]!;
  line(Math.round(ax + dx * 9), Math.round(ay + dy * 9), Math.round(bx + dx * 9), Math.round(by + dy * 9), 'coolant-teal', null, norm3(-0.4, -0.4, 0.8));
}

function drawConveyor(): void {
  const bear = ARM_BEARING.east;
  const ux = Math.cos(bear);
  const uy = Math.sin(bear);
  // A belt on the arm's top, a little south of its axis: dark, rollers across it every 5.
  for (let a = F.arm.root + 10; a < F.crusher.from; a++) {
    for (let c = -3; c <= 3; c++) {
      const x = Math.round(ux * a - uy * (c + 2));
      const y = Math.round(uy * a + ux * (c + 2));
      if (Math.abs(c) === 3) set(x, y, 'steel', FLAT, 1);
      else if (a % 5 === 0) set(x, y, 'steel', FLAT, -1);
      else set(x, y, 'space-navy', FLAT, 0, ['space-navy', hash(a, c, 83) < 0.15 ? 2 : 1]);
    }
  }
}

function drawCrusher(): void {
  const bear = ARM_BEARING.east;
  const ux = Math.cos(bear);
  const uy = Math.sin(bear);
  const d0 = F.crusher.from;
  const d1 = F.crusher.to;
  const wide = 25;
  const box = 240;
  for (let y = -box; y <= box; y++) {
    for (let x = 0; x <= box; x++) {
      const a = (x + 0.5) * ux + (y + 0.5) * uy;
      const c = -(x + 0.5) * uy + (y + 0.5) * ux;
      if (a < d0 || a > d1) continue;
      // Chamfered: narrower at both ends, a little more to the south (the north face carries the third cradle's clamps).
      const t = Math.min(a - d0, d1 - a);
      const w = Math.min(wide, 14 + t);
      if (c < -Math.min(18, 12 + t) || c > w) continue;
      const edge = c > w - 2 || c < -Math.min(18, 12 + t) + 2 || t < 2;
      const n = edge ? norm3(-uy * Math.sign(c) * 0.7 + ux * (a - (d0 + d1) / 2 > 0 ? 0.4 : -0.4), ux * Math.sign(c) * 0.7 + uy * (a - (d0 + d1) / 2 > 0 ? 0.4 : -0.4), 0.6) : FLAT;
      const band = Math.floor(a - d0) % 16 < 3;
      // Heat scars: glowing cracks, darker scorch round them.
      const crack = hash(Math.floor(a / 3), Math.floor(c / 3), 89) < 0.07 && !edge && !band;
      if (crack) glow(x, y, 'exhaust', hash(x, y, 97) < 0.5 ? 0 : 1);
      else set(x, y, band ? 'klykk-brass' : 'ragline-rust', n, band ? -1 : hash(Math.floor(a / 6), Math.floor(c / 6), 101) < 0.25 ? -1 : 0);
    }
  }
  // Through a grate on its top, the two roller drums that do the crushing: dark slots, steel drums with teeth.
  for (const k of [-6, 6]) {
    for (let a = d0 + 16; a <= d1 - 18; a++) {
      for (let c = -4; c <= 4; c++) {
        const [x, y] = alongArm(bear, a, k + c);
        if (Math.abs(c) === 4) set(x, y, 'space-navy', FLAT, 0, ['space-navy', 0]);
        else set(x, y, 'steel', norm3(-uy * (c / 4) * 0.8, ux * (c / 4) * 0.8, 0.7), (a - d0) % 4 === 0 ? -1 : 0);
      }
    }
  }
  // Grime runs off the crusher's lower face (light from the upper left: the far side is dark already).
  for (let k = 0; k < 40; k++) {
    const a = d0 + 4 + ((k * 7) % (d1 - d0 - 8));
    const [x, y] = alongArm(bear, a, 18 + (k % 4));
    if (hash(k, 3, 149) < 0.7) shade(x, y, -1);
  }
  // A flue on the crusher's south side, with a hot mouth.
  const [fx, fy] = alongArm(bear, (d0 + d1) / 2 - 6, 30);
  ball(fx, fy, 6.5, 'steel');
  ball(fx, fy, 3, 'space-navy');
  glow(fx, fy, 'exhaust', 1);
  glow(fx - 1, fy, 'exhaust', 0);
  // The intake mouth at the tip: a dark throat with brass teeth, facing east where the Hopper brings the rock.
  const [ix, iy] = [F.hopper.mount[0], F.hopper.mount[1]];
  for (let y = -11; y <= 11; y++) {
    for (let x = -14; x <= 0; x++) {
      const tooth = (x === -1 || x === 0) && Math.abs(y) % 4 === 1;
      if (Math.abs(y) > 11 + x / 2) continue;
      if (Math.abs(y) >= 9 + x / 3 || x === -14) set(ix + x, iy + y, 'klykk-brass', norm3(0, Math.sign(y) * 0.6, 0.8));
      else if (tooth) set(ix + x, iy + y, 'steel', norm3(0.6, 0, 0.8), 1);
      else set(ix + x, iy + y, 'space-navy', FLAT, 0, ['space-navy', x < -10 ? 0 : 1]);
    }
  }
  // The glow deep in the throat: the rollers are hot.
  for (let y = -3; y <= 3; y++) glow(ix - 12, iy + y, 'exhaust', Math.abs(y) < 2 ? 1 : 0);
  // The Hopper's socket on the intake's lip (its boom is drawn live): a brass collar with a stone above and below.
  for (let y = -6; y <= 6; y++) for (let x = 1; x <= 4; x++) set(ix + x, iy + y, 'klykk-brass', norm3(0.5, y / 8, 0.8), x === 4 ? -1 : 0);
  stoneAt(ix + 2, iy - 15);
  stoneAt(ix + 2, iy + 15);
  // Hazard bands across the crusher's root: keep clear of the rollers.
  const [hx, hy] = alongArm(bear, d0 + 4, 0);
  for (let k = -16; k <= 22; k++) {
    const x = Math.round(hx - uy * k);
    const y = Math.round(hy + ux * k);
    if (Math.floor((k + 40) / 3) % 2 === 0) glow(x, y, 'industrial-ochre', 3);
    else glow(x, y, 'space-navy', 1);
  }
}

function drawCore(): void {
  const R = F.core;
  for (let y = -R - 1; y <= R + 1; y++) {
    for (let x = -R - 1; x <= R + 1; x++) {
      if (!inHex(x + 0.5, y + 0.5, 0, 0, R)) continue;
      const rim = !inHex(x + 0.5, y + 0.5, 0, 0, R - 3);
      if (rim) {
        set(x, y, 'klykk-brass', hexNormal(x, y, 0, 0, R, 0, 3), !inHex(x + 0.5, y + 0.5, 0, 0, R - 1) ? 0 : -1);
        continue;
      }
      const d = Math.hypot(x + 0.5, y + 0.5);
      const cell = hexCell(x, y, 6, 103);
      const tilt = norm3(((x + 0.5) / R) * 0.35, ((y + 0.5) / R) * 0.35, 1);
      set(x, y, 'steel', tilt, cell.seam ? -1 : cell.dirty ? -1 : 0);
      if (d > F.dome + 2 && d < F.dome + 5) set(x, y, 'klykk-brass', norm3(((x + 0.5) / d) * 0.6, ((y + 0.5) / d) * 0.6, 0.75), Math.floor(((Math.atan2(y, x) + Math.PI) / TAU) * 36) % 2 === 0 ? 0 : -1);
    }
  }
  // Stones at the three arm faces, flues (with hot mouths) on the other three; the south flue gives way to the tally board.
  for (const bear of [ARM_BEARING.north, ARM_BEARING.east, ARM_BEARING.west]) {
    const [sx, sy] = alongArm(bear, R - 12);
    stoneAt(sx, sy);
  }
  for (const bear of [-Math.PI / 6, (-5 * Math.PI) / 6]) {
    const [fx, fy] = alongArm(bear, R - 16);
    ball(fx, fy, 6.5, 'klykk-brass');
    ball(fx, fy, 4, 'steel');
    ball(fx, fy, 2.4, 'space-navy');
    glow(fx, fy, 'exhaust', 1);
    for (let k = 0; k < 7; k++) if (hash(fx, k, 107) < 0.6) shade(Math.round(fx + Math.cos(bear) * (8 + k)), Math.round(fy + Math.sin(bear) * (8 + k)), -1);
  }
  drawTallyBoard();
  // The dome: teal glass over the crucible, three brass ribs meeting over it (three parties), a catch-light upper left.
  const D = F.dome;
  for (let y = -D; y <= D; y++) {
    for (let x = -D; x <= D; x++) {
      const qx = x + 0.5;
      const qy = y + 0.5;
      const d = Math.hypot(qx, qy);
      if (d > D) continue;
      const a = Math.atan2(qy, qx);
      const rib = [ARM_BEARING.north, ARM_BEARING.east, ARM_BEARING.west].some((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * d < 1.3) && d > F.crucible + 3;
      if (d > D - 2) set(x, y, 'klykk-brass', norm3((qx / d) * 0.8, (qy / d) * 0.8, 0.6));
      else if (rib) set(x, y, 'klykk-brass', norm3((qx / D) * 0.4, (qy / D) * 0.4, 0.9));
      else if (d > F.crucible + 3) {
        // Glass: dark teal, warmer near the fire (the crucible's light on the inside of the dome).
        const warm = d < F.crucible + 9 && hash(x, y, 109) < 0.55 - (d - F.crucible) / 20;
        if (warm) glow(x, y, 'exhaust', 0);
        else set(x, y, 'coolant-teal', norm3((qx / D) * 0.5, (qy / D) * 0.5, Math.sqrt(Math.max(0, 1 - (d / D) ** 2)) + 0.3), d > D - 6 ? -1 : -2 + (hash(Math.floor(x / 3), Math.floor(y / 3), 113) < 0.1 ? 1 : 0));
      } else if (d > F.crucible) set(x, y, 'steel', norm3((qx / d) * 0.7, (qy / d) * 0.7, 0.7), -1);
      else {
        // The melt: white-hot at the middle, orange to the rim, a crust skin drifting on it.
        const t = d / F.crucible;
        const crust = hash(Math.floor(x / 2), Math.floor(y / 2), 127) < 0.12 && t > 0.45;
        const tone = crust ? 0 : t < 0.3 ? 3 : t < 0.6 ? 2 : t < 0.85 ? 1 : 0;
        glow(x, y, 'exhaust', tone);
      }
    }
  }
  // The pour lip on the crucible's south side.
  for (let x = -3; x <= 3; x++) for (let y = F.crucible; y <= F.crucible + 3; y++) set(x, y, 'klykk-brass', norm3(0, 0.6, 0.8), y === F.crucible + 3 ? -1 : 0);
  glow(0, F.crucible + 1, 'exhaust', 2);
  for (const [x, y] of [[-26, -26], [-25, -27], [-27, -25], [-24, -28], [-28, -23]] as const) glow(x, y, 'coolant-teal', 4);
}

/** The tally board on the core's south face: a dark plate in a brass frame, three rows (the marks are drawn live). */
function drawTallyBoard(): void {
  const { x0, y0, x1, y1 } = TALLY;
  for (let y = y0 - 2; y <= y1 + 2; y++) {
    for (let x = x0 - 2; x <= x1 + 2; x++) {
      const frame = x < x0 || x > x1 || y < y0 || y > y1;
      if (frame) set(x, y, 'klykk-brass', y < y0 ? norm3(0, -0.6, 0.8) : y > y1 ? norm3(0, 0.6, 0.8) : FLAT, (x + y) % 5 === 0 ? -1 : 0);
      else set(x, y, 'space-navy', FLAT, 0, ['space-navy', 0]);
    }
  }
}

// ---------------------------------------------------------------- the parts drawn live
function drawTug(): void {
  // A Klykk tug seen from above, nose north: a hex body, three jointed push arms (two forward, one aft), an amber eye,
  // three small engines in a triangle.
  hexBlock(8, 9, 5, 'klykk-brass', 'steel', 131);
  for (const [x0, y0, x1, y1] of [[5, 5, 2, 1], [11, 5, 14, 1], [8, 14, 8, 17]] as const) {
    line(x0, y0, x1, y1, 'klykk-brass', null, norm3(-0.3, -0.5, 0.8));
  }
  plate(1, 0, 3, 1, 'steel');
  plate(13, 0, 15, 1, 'steel');
  glow(8, 7, 'industrial-ochre', 4);
  glow(8, 8, 'industrial-ochre', 3);
  for (const [x, y] of [[5, 13], [11, 13], [8, 15]] as const) set(x, y, 'steel', FLAT, -1);
}

function drawPour(): void {
  // The crucible on a pour: the melt white-hot right to the rim, the lip spilling, a flare on the glass.
  const r = F.crucible;
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > r) continue;
      const t = d / r;
      glow(x, y, 'exhaust', t < 0.55 ? 3 : t < 0.85 ? 2 : 1);
    }
  }
  for (let y = r; y <= r + 6; y++) for (let x = -1; x <= 0; x++) glow(x, y, 'exhaust', y < r + 4 ? 2 : 1);
}

function drawClampHead(): void {
  // A Klykk clamp pad facing north: a brass bar with three teeth, an amber lock eye; the ram fixes at its south edge.
  plate(0, 2, 8, 5, 'klykk-brass');
  for (const x of [0, 4, 8]) plate(x, 0, x, 1, 'klykk-brass');
  glow(4, 4, 'industrial-ochre', 3);
}

// ---------------------------------------------------------------- write
const BY = 'Drawn by tools/art/foundry-port.ts (M7-STATION-02); moves in src/render/station-life.ts.';
const emit = (o: Omit<Emit, 'manufacturer' | 'species'>): void => P.emit({ ...o, manufacturer: 'klykk-mutual', species: 'klykk' });

drawBody();
{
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
  const X0 = x0 - 1;
  const Y0 = y0 - 1;
  const w = x1 - x0 + 3;
  const h = y1 - y0 + 3;
  emit({
    id: FOUNDRY.sprite,
    file: 'foundry-port.json',
    description: `The Foundry Exchange as a port (M7-STATION-02), Klykk Mutual, ${w}x${h} at scale 1, three-fold: a hex core of hex plating with a brass rim, three humstones at the arm faces and two flues, a glass dome with three brass ribs over the great crucible glowing white-hot to orange, the tally board on its south face; three ribbed arms (brass rib bands, jointed collars with stones, lit window slits) braced in a triangle; the north arm with two heavy cradles (three ribs each) and the Third Arm's knuckle at its tip; the east arm with the ore conveyor, the rust-scarred crusher with glowing cracks and its toothed intake, the Hopper's socket and the third cradle off its north face; the west arm with nine hex pods in threes on necks, each open to its mouth with a three-ray floor mark and an eye lamp; tug pads on the apron. Lit from the upper left. ${BY}`,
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
  drawTug();
  emit({ id: `${FOUNDRY.sprite}.tug`, file: 'foundry-port.tug.json', description: `A Klykk tug (M7-STATION-02): a hex body with an amber eye, two push arms forward and one aft, three small engines; it meets ships on the apron and pushes them into a pod or cradle. Faces north; pivot at its centre. ${BY}`, x0: -1, y0: -1, w: 19, h: 20, pivot: [9, 10], outline: true });
}
{
  P.reset();
  drawClampHead();
  emit({ id: `${FOUNDRY.sprite}.clamp`, file: 'foundry-port.clamp.json', description: `A Foundry cradle's clamp pad (M7-STATION-02): a brass bar with three teeth and an amber lock eye, facing north; its brass ram is drawn live from the cradle's mount. Pivot at the ram's end. ${BY}`, x0: -1, y0: -1, w: 11, h: 8, pivot: [5, 7], outline: true });
}
{
  P.reset();
  drawPour();
  emit({ id: `${FOUNDRY.sprite}.pour`, file: 'foundry-port.pour.json', description: `The great crucible on a pour (M7-STATION-02): the melt white-hot to the rim and spilling over the lip, shown over the dome while it pours. Pivot at the crucible's centre. ${BY}`, x0: -F.crucible - 1, y0: -F.crucible - 1, w: 2 * F.crucible + 2, h: 2 * F.crucible + 9, pivot: [F.crucible + 1, F.crucible + 1], outline: false });
}
void get;
