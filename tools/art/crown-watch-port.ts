import { CROWN_WATCH } from '../../src/render/ports/crown-watch.ts';
import { FLAT, ball, emit, fresh, get, glow, hash, hazard, key, line, norm3, plate, put, set, shade, stencil, stencilWidth, truss, tube } from './lib/port-paint.ts';

/**
 * Draws Crown Watch as a port (M7-STATION-01, `station.union.crown-watch-port`; docs/design/stations/
 * station-looks-2026-12.md §4.7): the Union claims office in Ore Crown, its own look at last instead of a frozen copy of
 * the old Dock Nine wheel. About 420 px across at scale 1, Union Works language (square sections on the 4-px grid,
 * ochre over steel, hazard bands on the widest members, a red registration lamp), but an angular outpost, not a wheel:
 *
 * - a blockhouse claims office, its roof painted UNION CLAIMS and CROWN WATCH, Banda's window, vents, a dish, the
 *   registration lamp and a hazard band, bolted by struts to
 * - the stake rock, a boulder of Crown nickel the station is anchored to, its east face quarried in terraces with
 *   survey stakes and drill holes (the one piece of the Crown the Union has worked);
 * - a lattice mast taller than the office carrying the filing beacon, painted K-114, its humstone cells in a clamp box
 *   with a gauge reading them (the beacon must never go dark);
 * - the shelves: a cage outrigger to the east, empty and dark (the moving parts fill them after mission 4.2), a hoist
 *   rail over them and the cradle at the end where heavies moor;
 * - a fuel tank farm to the west under the far clamp's gantry for capitals;
 * - a short two-bay hangar to the south, mouths behind roller doors, a striped lip and three booms;
 * - wear: dirty plates, a patched panel, grime under the vents, scorch at the mouths.
 *
 * The geometry is shared with the moving parts (src/render/ports/crown-watch.ts `CROWN_WATCH`). Besides the body it
 * writes the parts: the hangar roof, the shelf hoist, the stocked shelves and Banda's lit window. Doors, clamps and the
 * trolley are Dock Nine's (the same Union hardware). Drawn through the shared port painter (tools/art/lib/port-paint.ts):
 * no randomness, no external input. Candidate art. Usage: node tools/art/crown-watch-port.ts
 */

const C = CROWN_WATCH;

// ---------------------------------------------------------------- the stake rock
function rockRadius(a: number): number {
  return C.rock.r * (1 + 0.1 * Math.sin(3 * a + 1.1) + 0.07 * Math.sin(5 * a + 2.3) + 0.04 * Math.sin(9 * a + 0.4));
}

function drawRock(): void {
  const { x: cx, y: cy } = C.rock;
  const R = Math.ceil(C.rock.r * 1.25);
  for (let y = cy - R; y <= cy + R; y++) {
    for (let x = cx - R; x <= cx + R; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const a = Math.atan2(dy, dx);
      const rr = rockRadius(a);
      const d = Math.hypot(dx, dy);
      if (d > rr) continue;
      // The worked face: the rock's east shoulder is cut back in a few flat benches (lit flat, a dark lip at each step).
      const w = dx - rr * 0.42;
      const cut = w > 0;
      if (cut && w > 24) continue;
      const t = d / rr;
      const bump = (hash(Math.floor(x / 3), Math.floor(y / 3), 61) - 0.5) * 0.5;
      let n = norm3((dx / rr) * 0.9 + bump * 0.3, (dy / rr) * 0.9 + bump * 0.3, Math.sqrt(Math.max(0, 1 - t * t)) + 0.25);
      let off = hash(x, y, 63) < 0.1 ? -1 : 0;
      if (cut) {
        const lip = w % 8 < 1;
        n = lip ? norm3(0.75, 0.1, 0.65) : norm3(-0.2, -0.2, 0.96);
        off = lip ? -2 : hash(x, y, 65) < 0.12 ? -1 : 0;
      }
      set(x, y, 'belt-rock', n, off);
    }
  }
  // Craters with a dark floor and a lit far rim.
  for (const [ox, oy, r] of [[-22, 18, 9], [-30, -20, 6], [2, 34, 7], [-8, -2, 4]] as const) {
    for (let y = -r - 1; y <= r + 1; y++) {
      for (let x = -r - 1; x <= r + 1; x++) {
        const d = Math.hypot(x + 0.5, y + 0.5);
        if (d > r + 0.5) continue;
        const px = cx + ox + x;
        const py = cy + oy + y;
        if (!get(px, py)) continue;
        if (d < r - 1) shade(px, py, x + y < 0 ? -2 : -1);
        else if (x + y > 0) shade(px, py, 1);
      }
    }
  }
  // Nickel: bright seams of the Crown's metal through the rock, and a vein the cutters followed into the terraces.
  for (const [x0, y0, x1, y1] of [[-44, -26, -10, 6], [-36, 30, 4, 18], [-50, 4, -28, 40], [6, -20, 26, -6]] as const) {
    for (const [x, y] of lineOf(cx + x0, cy + y0, cx + x1, cy + y1)) {
      const p = get(x, y);
      if (p && p.ramp === 'belt-rock') set(x, y, 'steel', norm3(-0.3, -0.3, 0.9), hash(x, y, 67) < 0.3 ? 1 : 0);
    }
  }
  // Survey stakes on the worked face (ochre posts with a red flag pixel) and drill holes.
  for (const [ox, oy] of [[30, -30], [38, 4], [26, 30], [44, 22]] as const) {
    if (!get(cx + ox, cy + oy)) continue;
    glow(cx + ox, cy + oy, 'industrial-ochre', 3);
    glow(cx + ox, cy + oy - 1, 'industrial-ochre', 4);
    glow(cx + ox + 1, cy + oy - 2, 'hazard-red', 3);
  }
  for (let i = 0; i < 9; i++) {
    const x = cx + 20 + ((i * 7) % 26);
    const y = cy - 34 + i * 8;
    if (get(x, y)) glow(x, y, 'space-navy', 0);
  }
  // Anchor plates where the struts bite, bolted.
  for (const [ax, ay] of anchors) {
    plate(ax - 3, ay - 3, ax + 3, ay + 3, 'steel');
    glow(ax - 2, ay - 2, 'steel', 4);
    glow(ax + 2, ay + 2, 'steel', 1);
  }
}

const anchors: readonly (readonly [number, number])[] = [
  [-112, 26],
  [-104, 64],
  [-124, 112],
];

function lineOf(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  const out: [number, number][] = [];
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) out.push([Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n)]);
  return out;
}

// ---------------------------------------------------------------- the body
function drawBody(): void {
  // Struts from the office and the hangar to the stake rock go under everything.
  truss(C.office.x0 + 2, 26, anchors[0]![0], anchors[0]![1], 6, 'steel');
  truss(C.block.x0 + 2, 70, anchors[1]![0], anchors[1]![1], 6, 'steel');
  truss(C.block.x0 + 2, 128, anchors[2]![0], anchors[2]![1], 6, 'steel');
  // The tank farm's spine to the office, and the gantry's legs.
  truss(C.tanks.x1, -48, C.office.x0, -48, 8, 'steel');
  drawRock();
  drawTanks();
  drawGantry();
  drawShelves();
  drawCradle();
  drawMast();
  drawOffice();
  drawHangar();
  // Booms off the lip (their guide lamps chase live), each tipped with a red cap.
  for (const bx of C.booms.xs) {
    for (let y = C.booms.y0; y <= C.booms.y1; y++) {
      set(bx - 1, y, 'steel', norm3(-0.7, 0, 0.7));
      set(bx, y, 'steel', FLAT, (y - C.booms.y0) % 6 === 0 ? -1 : 0);
      set(bx + 1, y, 'steel', norm3(0.7, 0, 0.7), -1);
    }
    plate(bx - 2, C.booms.y1 - 1, bx + 2, C.booms.y1 + 1, 'steel');
    glow(bx, C.booms.y1, 'hazard-red', 3);
  }
}

function drawTanks(): void {
  const { x0, x1, y0, y1, xs, y, r } = C.tanks;
  // A lattice deck: steel rim, navy between the grid.
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const rim = px <= x0 + 1 || px >= x1 - 1 || py <= y0 + 1 || py >= y1 - 1;
      const grid = (px - x0) % 8 === 0 || (py - y0) % 8 === 0;
      if (rim) set(px, py, 'steel', px <= x0 + 1 ? norm3(-0.7, 0, 0.7) : py <= y0 + 1 ? norm3(0, -0.7, 0.7) : FLAT, py >= y1 - 1 ? -1 : 0);
      else if (grid) set(px, py, 'steel', FLAT, -1);
      else set(px, py, 'space-navy', FLAT, 0, ['space-navy', 0]);
    }
  }
  // A manifold pipe under the tanks to the office's pumps; a hazard band on the deck's open west end.
  line(x0 + 4, y + r + 6, x1 - 2, y + r + 6, 'coolant-teal', null, norm3(0, -0.5, 0.8));
  line(x0 + 4, y + r + 7, x1 - 2, y + r + 7, 'coolant-teal', null, norm3(0, 0.6, 0.8), -1);
  hazard(x0, y0 + 4, x0 + 5, y1 - 4, 0.15);
  xs.forEach((cx, i) => {
    // Fuel tanks: teal pressure spheres on ochre saddles, a red valve lamp, a stencilled number, some grime.
    plate(cx - r + 2, y + r - 2, cx + r - 2, y + r + 3, 'industrial-ochre');
    ball(cx, y, r, 'coolant-teal');
    for (let px = cx - r + 2; px <= cx + r - 3; px++) shade(px, y + 3, -1);
    for (let k = 0; k < 5; k++) shade(cx + 6 - k, y - 9 + k, -1);
    glow(cx + 5, y + 6, 'hazard-red', 2);
    tube(cx, y + r - 2, cx, y + r + 6, 3, 'steel');
    stencil(String(i + 1), cx - 1, y - 2, 'space-navy', 1);
  });
  // A pump house at the deck's east end.
  plate(x1 - 16, y0 + 6, x1 - 4, y0 + 18, 'steel', 0);
  plate(x1 - 14, y0 + 8, x1 - 6, y0 + 12, 'industrial-ochre');
  glow(x1 - 10, y0 + 15, 'coolant-teal', 3);
  stencil('FUEL', x0 + 8, y1 - 8, 'industrial-ochre', 3, 0.08);
}

function drawGantry(): void {
  const { x0, x1, y0, y1 } = C.gantry;
  // A box girder: ochre top rail, steel web, a lower rail; legs down to the deck.
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const top = y <= y0 + 1;
      const bottom = y >= y1 - 1;
      const k = (x - x0) % 12;
      const brace = Math.abs(k - ((y - y0) / (y1 - y0)) * 12) < 1.1;
      if (top) set(x, y, 'industrial-ochre', norm3(0, -0.7, 0.7), Math.floor((x - x0) / 6) % 2 === 0 ? 0 : -1);
      else if (bottom) set(x, y, 'industrial-ochre', norm3(0, 0.7, 0.7), -1);
      else if (brace || k === 0) set(x, y, 'steel', FLAT, -1);
      else set(x, y, 'space-navy', FLAT, 0, ['space-navy', 1]);
    }
  }
  for (const lx of [x0 + 30, -100, x1 - 4]) truss(lx, y1, lx, C.tanks.y0 + 2, 5, 'steel');
  hazard(x0, y0, x0 + 10, y1, 0.1);
  // Clamp mounts on the north face (the heads run live).
  for (const cx of C.gantry.clamps) {
    plate(cx - 5, y0 - 2, cx + 4, y0 + 1, 'steel');
    glow(cx - 1, y0, 'hazard-red', 2);
    glow(cx, y0, 'hazard-red', 2);
  }
  // A walkway with a hand rail out to the far end, and the clamp operator's cab.
  plate(x0 + 12, y1 + 1, x0 + 26, y1 + 9, 'steel');
  for (let x = x0 + 14; x <= x0 + 24; x += 3) glow(x, y1 + 4, 'coolant-teal', 3);
  stencil('C', x0 + 17, y1 + 2, 'industrial-ochre', 3);
}

function drawShelves(): void {
  const { x0, x1, y0, y1, cols, colW, rows, rowH } = C.shelves;
  // The outrigger frame: two ochre rails, steel posts, cross-bracing behind the cages.
  for (let x = x0; x <= x1; x++) {
    for (const [ry, dir] of [[y0, -1], [y0 + 1, 0], [y1 - 1, 0], [y1, 1]] as const) set(x, ry, 'industrial-ochre', dir === 0 ? FLAT : norm3(0, dir * 0.7, 0.7), dir === 0 ? -1 : 0);
  }
  for (let y = y0 + 2; y < y1 - 1; y++) {
    for (let x = x0; x <= x1; x++) {
      const post = cols.some((c) => x === c - 2 || x === c - 1) || x === x1 || x === x1 - 1 || x === x0;
      if (post) set(x, y, 'steel', x % 2 === 0 ? norm3(-0.6, 0, 0.8) : norm3(0.6, 0, 0.8));
      else if (Math.abs(((x - x0) % 16) - ((y - y0) % 16)) < 1) set(x, y, 'steel', FLAT, -2);
    }
  }
  // The cages: steel mesh over a dark empty floor, a door frame, a number plate. Empty: nothing on the shelves.
  for (const cx of cols) {
    for (const ry of rows) {
      for (let y = ry; y < ry + rowH; y++) {
        for (let x = cx; x < cx + colW; x++) {
          const edge = x === cx || x === cx + colW - 1 || y === ry || y === ry + rowH - 1;
          const mesh = (x - cx) % 3 === 0 || (y - ry) % 3 === 0;
          if (edge) set(x, y, 'steel', x === cx || y === ry ? norm3(-0.5, -0.5, 0.7) : norm3(0.5, 0.5, 0.7));
          else if (mesh) set(x, y, 'steel', FLAT, -2);
          else set(x, y, 'space-navy', FLAT, 0, ['space-navy', hash(x, y, 71) < 0.08 ? 1 : 0]);
        }
      }
      // The cage's dark lamp (lit live when stocked) and its door latch.
      glow(cx + colW - 3, ry + 2, 'industrial-ochre', 0);
      glow(cx + 1, ry + Math.floor(rowH / 2), 'hazard-red', 1);
    }
  }
  // The hoist rail along the top (the hoist runs live once there is a supply line).
  for (let x = x0 + 4; x <= x1 + 2; x++) {
    set(x, y0 - 3, 'steel', norm3(0, -0.7, 0.7), 1);
    set(x, y0 - 2, 'steel', FLAT, x % 6 === 0 ? -2 : -1);
  }
  hazard(x0 + 2, y1 + 1, x0 + 20, y1 + 3, 0.1);
  stencil('SHELF', x0 + 26, y1 + 2, 'industrial-ochre', 3, 0.1);
}

function drawCradle(): void {
  const { x0, x1, y0, y1 } = C.cradle;
  // A deep C-frame girder: ochre armour on its outer face, steel web, pads on the berth face, hazard at both ends.
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const k = (y - y0) % 10;
      if (x <= x0 + 1) set(x, y, 'steel', norm3(-0.7, 0, 0.7));
      else if (x >= x1 - 1) set(x, y, 'industrial-ochre', norm3(0.7, 0, 0.7), k === 0 ? -1 : 0);
      else if (k === 0 || Math.abs(k - (x - x0)) < 1) set(x, y, 'steel', FLAT, -1);
      else set(x, y, 'space-navy', FLAT, 0, ['space-navy', 1]);
    }
  }
  hazard(x0, y0, x1, y0 + 5, 0.1);
  hazard(x0, y1 - 5, x1, y1, 0.1);
  for (const cy of C.cradle.clamps) {
    plate(x1 - 2, cy - 5, x1 + 1, cy + 4, 'steel');
    glow(x1, cy - 1, 'hazard-red', 2);
    glow(x1, cy, 'hazard-red', 2);
  }
  // Fenders: rubbing pads worn bright where hulls lean on them.
  for (let y = y0 + 10; y < y1 - 8; y += 14) {
    for (let k = 0; k < 4; k++) set(x1 + 1, y + k, 'belt-rock', norm3(0.6, -0.2, 0.8), k === 0 ? 1 : 0);
  }
}

function drawMast(): void {
  const { x, y0, y1 } = C.mast;
  // A lattice tower: two rails, a zigzag, ties every 8 px.
  for (let y = y0; y <= y1; y++) {
    set(x - 3, y, 'steel', norm3(-0.7, 0, 0.7));
    set(x + 3, y, 'steel', norm3(0.7, 0, 0.7), -1);
    const k = (y - y0) % 8;
    if (k === 0) for (let px = x - 2; px <= x + 2; px++) set(px, y, 'steel', FLAT, -1);
    else {
      set(x - 3 + Math.round((k / 8) * 6), y, 'steel', FLAT, -1);
      set(x + 3 - Math.round((k / 8) * 6), y, 'steel', FLAT, -1);
    }
  }
  // The beacon housing on top: an ochre cage round the lamp (the lamp blinks live), the housing's own red lens.
  plate(x - 5, y0 - 8, x + 5, y0 + 1, 'steel');
  plate(x - 3, y0 - 7, x + 3, y0 - 2, 'space-navy', 0, 0, false);
  for (let px = x - 3; px <= x + 3; px++) glow(px, y0 - 7, 'industrial-ochre', 3);
  for (const px of [x - 4, x + 4]) glow(px, y0 - 4, 'hazard-red', 1);
  // The filing plate half way up: K-114 in ochre stencil on a steel board with a hazard edge.
  const t = 'K-114';
  const w = stencilWidth(t);
  const py = -150;
  plate(x - Math.ceil(w / 2) - 3, py - 3, x + Math.ceil(w / 2) + 3, py + 7, 'steel', 0);
  for (let px = x - Math.ceil(w / 2) - 2; px <= x + Math.ceil(w / 2) + 2; px++) set(px, py - 2, 'steel', FLAT, 1);
  stencil(t, x - Math.floor(w / 2), py, 'industrial-ochre', 4);
  hazard(x - Math.ceil(w / 2) - 2, py + 6, x + Math.ceil(w / 2) + 2, py + 6);
  // Dishes and a whip aerial off the mast; guy lines to the office roof.
  for (const [cx, cy, side] of [[x - 12, -118, -1], [x + 11, -176, 1]] as const) {
    line(x + side * 3, cy, cx - side * 3, cy, 'steel');
    ball(cx, cy, 4.5, 'steel');
    set(cx - 1, cy - 1, 'space-navy', FLAT);
    glow(cx, cy, 'industrial-ochre', 4);
  }
  line(x + 4, -96, C.office.x1 - 4, C.office.y0 + 2, 'steel', null, FLAT, -1);
  line(x - 4, -96, 6, C.office.y0 + 2, 'steel', null, FLAT, -1);
  // The beacon's power: humstone cells in a clamp box at the mast's foot, a brass gauge reading them (the beacon must
  // never go dark: a full day dark and Helix files a lapse).
  plate(x - 9, y1 - 14, x + 9, y1 - 2, 'steel', 0);
  for (const [cx, cy] of [[x - 6, y1 - 11], [x - 1, y1 - 11], [x + 4, y1 - 11]] as const) {
    glow(cx, cy, 'magic-violet', 3);
    glow(cx + 1, cy, 'magic-violet', 4);
    glow(cx, cy + 1, 'magic-violet', 2);
    glow(cx + 1, cy + 1, 'magic-violet', 3);
  }
  plate(x - 7, y1 - 7, x - 2, y1 - 4, 'klykk-brass');
  glow(x - 5, y1 - 6, 'space-navy', 0);
  glow(x - 4, y1 - 6, 'coolant-teal', 4);
}

function drawOffice(): void {
  const { x0, x1, y0, y1 } = C.office;
  // The blockhouse: a steel box on the 4-px grid, bevelled, an ochre armour skirt down both flanks.
  plate(x0, y0, x1, y1, 'steel', 8, 0);
  for (let y = y0 + 3; y <= y1 - 3; y++) {
    for (const x of [x0 + 2, x0 + 3, x1 - 3, x1 - 2]) set(x, y, 'industrial-ochre', x < 0 ? norm3(-0.5, 0, 0.8) : norm3(0.5, 0, 0.8), Math.floor(y / 4) % 3 === 0 ? -1 : 0);
  }
  // Cabin windows down both flanks: most lit warm, a few dark, one teal (a screen left on).
  for (let y = y0 + 6; y <= y1 - 8; y += 6) {
    for (const x of [x0 + 6, x1 - 7]) {
      const h = hash(x, y, 81);
      const lit: readonly [string, number] = h < 0.25 ? ['space-navy', 1] : h < 0.9 ? ['industrial-ochre', 4] : ['coolant-teal', 4];
      glow(x, y, lit[0], lit[1]);
      glow(x + 1, y, lit[0], Math.max(0, lit[1] - 1));
    }
  }
  // The raised claims room: an ochre roof with its two signs, Banda's window and the filing vents.
  const r = { x0: x0 + 12, x1: x1 - 12, y0: y0 + 8, y1: 14 };
  plate(r.x0, r.y0, r.x1, r.y1, 'industrial-ochre', 16, 0);
  for (let x = r.x0 + 1; x <= r.x1 + 1; x++) set(x, r.y1 + 1, 'steel', FLAT, -2);
  for (let y = r.y0 + 1; y <= r.y1 + 1; y++) set(r.x1 + 1, y, 'steel', FLAT, -2);
  // UNION CLAIMS on a steel band across the top; CROWN WATCH on a navy band low on the roof, read from the south.
  const top = 'UNION CLAIMS';
  const tw = stencilWidth(top);
  plate(-Math.ceil(tw / 2) - 3, r.y0 + 3, Math.ceil(tw / 2) + 3, r.y0 + 11, 'steel', 0);
  stencil(top, -Math.floor(tw / 2), r.y0 + 5, 'industrial-ochre', 4);
  const name = 'CROWN WATCH';
  const nw = stencilWidth(name);
  for (let y = r.y1 - 11; y <= r.y1 - 3; y++) for (let x = -Math.ceil(nw / 2) - 3; x <= Math.ceil(nw / 2) + 3; x++) set(x, y, 'space-navy', FLAT, 0, ['space-navy', y === r.y1 - 11 ? 2 : 1]);
  stencil(name, -Math.floor(nw / 2), r.y1 - 9, 'steel', 4, 0.04);
  // The window: dark glass with mullions in a steel frame (it lights live while you dock), a desk lamp left on.
  const wdw = C.window;
  for (let y = wdw.y - 1; y <= wdw.y + wdw.h; y++) {
    for (let x = wdw.x - 1; x <= wdw.x + wdw.w; x++) {
      if (x === wdw.x - 1 || x === wdw.x + wdw.w || y === wdw.y - 1 || y === wdw.y + wdw.h) set(x, y, 'steel', y === wdw.y - 1 ? norm3(0, -0.7, 0.7) : FLAT, y === wdw.y + wdw.h ? -1 : 0);
      else if ((x - wdw.x) % 8 === 0) set(x, y, 'steel', FLAT, -1);
      else set(x, y, 'space-navy', norm3(-0.3, -0.3, 0.9), x - wdw.x < 12 && y - wdw.y < 2 ? 1 : 0);
    }
  }
  glow(wdw.x + 19, wdw.y + 3, 'industrial-ochre', 2);
  // Filing vents either side of the window, grime streaking south off them.
  for (const vx of [r.x0 + 4, r.x1 - 12]) {
    plate(vx, wdw.y - 2, vx + 8, wdw.y + 4, 'steel');
    for (let x = vx + 1; x <= vx + 7; x += 2) for (let y = wdw.y - 1; y <= wdw.y + 3; y++) set(x, y, 'space-navy', FLAT, 0, ['space-navy', 0]);
    for (let k = 0; k < 12; k++) if (hash(vx, k, 37) < 0.7) shade(vx + 2 + (k % 5), wdw.y + 6 + k, -1);
  }
  // The lower deck south of the room: a roof dish, an airlock hatch, pipes to the hangar, a patched panel.
  ball(x0 + 22, 28, 6, 'steel');
  glow(x0 + 22, 28, 'industrial-ochre', 4);
  set(x0 + 21, 27, 'space-navy', FLAT);
  line(x0 + 22, 28, x0 + 27, 23, 'steel', null, norm3(0.4, -0.4, 0.8));
  plate(-8, 22, 8, 34, 'steel', 0);
  plate(-5, 25, 5, 31, 'space-navy', 0, 0, false);
  glow(-4, 26, 'coolant-teal', 3);
  glow(4, 30, 'hazard-red', 2);
  for (const px of [x1 - 30, x1 - 26]) line(px, 18, px, y1 - 4, 'coolant-teal', null, norm3(0.5, 0, 0.8), px === x1 - 26 ? -1 : 0);
  plate(x1 - 22, 22, x1 - 10, 31, 'steel', 0);
  for (const [px, py] of [[x1 - 21, 23], [x1 - 11, 23], [x1 - 21, 30], [x1 - 11, 30]] as const) glow(px, py, 'steel', 4);
  // An aerial on the north-west corner, the registration lamp at the south-east corner.
  line(x0 + 7, y0 + 2, x0 + 7, y0 + 11, 'steel', null, norm3(0.5, 0, 0.8));
  glow(x0 + 7, y0 + 1, 'hazard-red', 3);
  glow(x1 - 4, y1 - 5, 'hazard-red', 3);
  glow(x1 - 5, y1 - 5, 'hazard-red', 2);
  // A walkway out of the east flank onto the shelves, a hatch to the tank farm on the west.
  plate(x1, -6, x1 + 4, 4, 'steel');
  plate(x0 - 4, -54, x0, -42, 'steel');
  // A hazard band along the office's south face, over the hangar roof's lip.
  hazard(x0, y1 - 3, x1, y1, 0.12);
}

function drawHangar(): void {
  const { x0, x1, y0 } = C.block;
  for (let y = C.doorY0; y <= C.doorY1; y++) {
    for (let x = x0; x <= x1; x++) {
      const bay = C.bays.find((b) => x >= b.x0 && x < b.x1);
      if (bay) {
        const lamp = y === C.doorY1 - 1 && (x - bay.x0) % 8 === 4;
        if (lamp) glow(x, y, 'industrial-ochre', 2);
        else set(x, y, 'space-navy', FLAT, 0, ['space-navy', 0]);
      } else set(x, y, 'steel', x === x0 ? norm3(-0.7, 0, 0.7) : x === x1 ? norm3(0.7, 0, 0.7) : FLAT, y === C.doorY0 ? -1 : 0);
    }
  }
  hazard(x0, C.doorY1 + 1, x1, C.lipY1, 0.12);
  for (let x = x0; x <= x1; x++) set(x, C.lipY1, 'steel', norm3(0, 0.7, 0.7), -1);
  drawRoof(x0, y0, x1, C.doorY0 - 1);
}

/** The hangar roof (written again as the roof part, drawn over a ship in a bay). */
function drawRoof(x0: number, y0: number, x1: number, y1: number): void {
  // A steel roof (the office is the ochre landmark), a few plates newer or dirtier than the rest.
  plate(x0, y0, x1, y1, 'steel', 12, 0);
  for (const [gx, gy] of [[1, 2], [5, 4], [11, 1], [13, 6], [3, 7]] as const) for (let y = y0 + gy * 12 + 1; y < y0 + gy * 12 + 12; y++) for (let x = x0 + gx * 12 + 1; x < x0 + gx * 12 + 12; x++) shade(x, y, (gx + gy) % 3 === 0 ? 1 : -1);
  for (const sx of [x0 + 5, 0, x1 - 5]) {
    for (let y = y0 + 1; y < y1; y++) {
      for (let x = sx - 3; x <= sx + 2; x++) set(x, y, 'industrial-ochre', x === sx - 3 ? norm3(-0.7, 0, 0.7) : x === sx + 2 ? norm3(0.7, 0, 0.7) : FLAT, (y - y0) % 10 === 0 ? -1 : 0);
    }
  }
  for (const bay of C.bays) {
    const cx = Math.round((bay.x0 + bay.x1) / 2);
    for (let x = bay.x0 + 6; x <= bay.x1 - 6; x++) {
      if ((x - bay.x0) % 5 === 0) {
        set(x, y0 + 8, 'steel', FLAT, -1);
        set(x, y0 + 9, 'steel', FLAT, -1);
      } else {
        glow(x, y0 + 8, 'industrial-ochre', 4);
        glow(x, y0 + 9, 'industrial-ochre', 3);
      }
    }
    for (const vx of [bay.x0 + 10, bay.x1 - 18]) {
      plate(vx, y0 + 18, vx + 8, y0 + 23, 'steel');
      for (let x = vx + 1; x <= vx + 7; x += 2) for (let y = y0 + 19; y <= y0 + 22; y++) set(x, y, 'space-navy', FLAT, 0, ['space-navy', 0]);
      for (let k = 0; k < 12; k++) if (hash(vx, k, 39) < 0.7) shade(vx + 2 + (k % 5), y0 + 25 + k, -1);
    }
    // The bay's number in big stencil on the roof.
    const n = bay.berth.endsWith('one') ? '1' : '2';
    for (let i = 0; i < 15; i++) {
      const g = n === '1' ? '010110010010111' : '110001010100111';
      if (g[i] !== '1') continue;
      const gx = cx - 6 + (i % 3) * 4;
      const gy = y0 + 40 + Math.floor(i / 3) * 4;
      for (let y = gy; y < gy + 4; y++) for (let x = gx; x < gx + 4; x++) if (hash(x, y, 41) > 0.06) glow(x, y, 'industrial-ochre', 3);
    }
    for (let y = y1 - 14; y <= y1 - 6; y++) for (let x = cx - 24; x <= cx + 24; x++) if (hash(x, y, 43) < 0.35 - Math.abs(x - cx) / 110) shade(x, y, -1);
  }
  hazard(x0 + 1, y1 - 4, x1 - 1, y1 - 1, 0.1);
  // A dented plate on the west side, its ribs showing.
  for (let y = y0 + 63; y <= y0 + 68; y++) for (let x = x0 + 8; x <= x0 + 16; x++) set(x, y, 'space-navy', FLAT, 0, ['space-navy', (x - x0) % 3 === 0 ? 2 : 0]);
  glow(x0 + 2, y0 + 2, 'hazard-red', 3);
  glow(x1 - 2, y0 + 2, 'hazard-red', 3);
}

// ---------------------------------------------------------------- the parts
function drawHoist(h: number): void {
  // The bridge spans the shelves north to south: two ochre girders, a cab at the north end, a hazard foot.
  for (let y = 0; y < h; y++) {
    set(0, y, 'industrial-ochre', norm3(-0.7, 0, 0.7));
    set(5, y, 'industrial-ochre', norm3(0.7, 0, 0.7), -1);
    const k = y % 5;
    set(1 + Math.round((k / 5) * 3), y, 'steel', FLAT, -1);
    if (k === 0) for (let x = 1; x <= 4; x++) set(x, y, 'industrial-ochre', FLAT, -1);
  }
  plate(0, 0, 5, 4, 'steel');
  glow(2, 2, 'coolant-teal', 3);
  hazard(0, h - 3, 5, h - 1);
}

function drawStock(): void {
  const { x0, y0, cols, colW, rows, rowH } = C.shelves;
  const paints = ['industrial-ochre', 'steel', 'hazard-red', 'coolant-teal', 'industrial-ochre', 'klykk-brass'];
  // Crates of plate and alloy stacked in every cage, a lit lamp per cage.
  cols.forEach((cx, i) => {
    rows.forEach((ry, j) => {
      for (let k = 0; k < 4; k++) {
        if (hash(i, j * 4 + k, 73) < 0.12) continue;
        const bx = cx + 2 + (k % 2) * 13 - x0;
        const by = ry + 2 + Math.floor(k / 2) * 10 - y0;
        const paint = paints[Math.floor(hash(i, j * 4 + k, 79) * paints.length)]!;
        plate(bx, by, bx + 11, by + 8, paint);
        for (let x = bx + 1; x <= bx + 10; x += 3) for (let y = by + 2; y <= by + 6; y++) shade(x, y, -1);
        glow(bx + 2, by + 4, 'space-navy', 1);
      }
      glow(cx + colW - 3 - x0, ry + 2 - y0, 'industrial-ochre', 4);
      glow(cx + colW - 4 - x0, ry + 2 - y0, 'industrial-ochre', 3);
      void rowH;
    });
  });
}

function drawWindowLit(): void {
  // Banda's window lit: warm glass, the mullions, her desk and a stack of filings in silhouette.
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 48; x++) {
      if (x === 0 || x === 47 || y === 0 || y === 5) continue;
      if (x % 8 === 0) set(x, y, 'steel', FLAT, -1);
      else glow(x, y, 'industrial-ochre', y === 1 ? 4 : 3);
    }
  }
  for (const [x, y] of [[18, 3], [19, 3], [20, 3], [19, 2], [30, 4], [31, 4], [31, 3]] as const) glow(x, y, 'industrial-ochre', 1);
}

// ---------------------------------------------------------------- write
const BY = 'Drawn by tools/art/crown-watch-port.ts (M7-STATION-01); moves in src/render/ports/crown-watch.ts.';

drawBody();
{
  const X0 = C.gantry.x0 - 4;
  const Y0 = C.mast.y0 - 12;
  const X1 = C.cradle.x1 + 5;
  const Y1 = C.booms.y1 + 4;
  emit({
    id: 'station.union.crown-watch-port',
    file: 'crown-watch-port.json',
    description: `Crown Watch as a port (M7-STATION-01), the Union claims office in Ore Crown, about ${X1 - X0} px across at scale 1: a blockhouse office painted UNION CLAIMS and CROWN WATCH (Banda's window, vents, a dish, the red registration lamp) bolted by struts to a stake rock of Crown nickel with a quarried face, survey stakes and drill holes; a lattice mast taller than the office with the filing beacon and its K-114 plate, humstone cells and a gauge at its foot; a cage outrigger of shelves to the east with a hoist rail and a cradle for heavies at its end; a fuel tank farm to the west under the far clamp's gantry for capitals; a short two-bay hangar to the south with a striped lip and three booms; hazard bands and wear. Lit from the upper left. ${BY}`,
    x0: X0,
    y0: Y0,
    w: X1 - X0,
    h: Y1 - Y0,
    pivot: [-X0, -Y0],
    outline: true,
  });
}
{
  const body = fresh();
  const { x0, x1, y0 } = C.block;
  for (let y = y0; y < C.doorY0; y++) for (let x = x0; x <= x1; x++) {
    const p = body.get(key(x, y));
    if (p) put(x - x0, y - y0, p);
  }
  emit({ id: 'station.union.crown-watch-port.roof', file: 'crown-watch-port.roof.json', description: `Crown Watch's hangar roof (M7-STATION-01): the body's roof pixels again, drawn over a ship in a bay so it goes in under it. Pivot at its top-left corner. ${BY}`, x0: 0, y0: 0, w: x1 - x0 + 1, h: C.doorY0 - y0, pivot: [0, 0], outline: false });
}
{
  fresh();
  const h = C.shelves.y1 - C.shelves.y0 + 10;
  drawHoist(h);
  emit({ id: 'station.union.crown-watch-port.hoist', file: 'crown-watch-port.hoist.json', description: `Crown Watch's shelf hoist (M7-STATION-01): an ochre bridge across the cage outrigger with a cab; it runs along the rail from the cradle to the cages once there is a supply line. Pivot at its north end, middle. ${BY}`, x0: -1, y0: -1, w: 8, h: h + 2, pivot: [4, 1], outline: true });
}
{
  fresh();
  drawStock();
  emit({ id: 'station.union.crown-watch-port.stock', file: 'crown-watch-port.stock.json', description: `Crown Watch's stocked shelves (M7-STATION-01): crates of plate and alloy in the cages and each cage's lamp lit, drawn over the empty cages once mission 4.2 has landed its hundred units. Pivot at the outrigger's top-left corner. ${BY}`, x0: 0, y0: 0, w: C.shelves.x1 - C.shelves.x0 + 1, h: C.shelves.y1 - C.shelves.y0 + 1, pivot: [0, 0], outline: false });
}
{
  fresh();
  drawWindowLit();
  emit({ id: 'station.union.crown-watch-port.window', file: 'crown-watch-port.window.json', description: `Banda's window lit (M7-STATION-01): warm glass with her desk and a stack of filings; it lights as you dock at Crown Watch and stays lit while you are there. Pivot at its top-left corner. ${BY}`, x0: 0, y0: 0, w: 48, h: 6, pivot: [0, 0], outline: false });
}
