import { CROSSING_CUSTOMS } from '../../src/render/ports/crossing-customs.ts';
import { FLAT, ball, clear, emit, fresh, get, glow, hash, hazard, line, norm3, plate, set, shade, stencil, stencilWidth, truss } from './lib/port-paint.ts';

/**
 * Draws Crossing Customs as a port (M7-STATION-01, `station.helix.crossing-customs-port`; docs/design/stations/
 * station-looks-2026-12.md §4.5): Helix Security's checkpoint in Narrow Crossing, Inspector Varga's post, about 390 px
 * across at scale 1, the only station you fly through. Helix Forge language (gunmetal, chamfered plates, recessed
 * hardpoints, thin brass status strips, white light slits, no round forms, no repairs):
 *
 * - the inspection lane: two long gunmetal walls east to west, their inner faces cut with scanner slit recesses (the
 *   slits light live), red-and-white mouth bands and red beacons at the four tips, LANE and HOLD FOR SCAN on the wall
 *   tops, point-defence domes in recessed hardpoints along the outer faces (the lane's mouths are open: nothing crosses it);
 * - the stepped customs block on the north wall: Varga's window (amber, the coffee machine's fault lamp lights live),
 *   a humstone bar in gunmetal clamps under it, sensor fins, a dish, CUSTOMS on the lower step;
 * - the ward curtain's emitters (violet humstone housings) facing each other across the east mouth;
 * - the holding marks off the west mouth (gunmetal buoys, their amber lamps blink live);
 * - the inspection boom's rail on two struts outside the south wall, where a capital is scanned.
 *
 * The geometry is shared with the moving parts (src/render/ports/crossing-customs.ts `CROSSING_CUSTOMS`). Besides the
 * body it writes the parts: the clamp head (Helix hardware) and the boom's scanner carriage. Drawn through the shared
 * port painter (tools/art/lib/port-paint.ts): no randomness, no external input. Candidate art.
 * Usage: node tools/art/crossing-customs-port.ts
 */

const C = CROSSING_CUSTOMS;
const GM = 'helix-gunmetal';
const RED: readonly [string, number] = ['hazard-red', 3];
const WHITE: readonly [string, number] = ['vela-alloy', 3];

/** A chamfered gunmetal slab: `plate` with its four corners cut by `cut` px. */
function slab(x0: number, y0: number, x1: number, y1: number, cut: number, panel: number, salt: number): void {
  plate(x0, y0, x1, y1, GM, panel, salt);
  for (let k = 0; k < cut; k++) {
    for (let j = 0; j < cut - k; j++) for (const [x, y] of [[x0 + j, y0 + k], [x1 - j, y0 + k], [x0 + j, y1 - k], [x1 - j, y1 - k]] as const) clear(x, y);
  }
  for (let k = 0; k < cut; k++) {
    set(x0 + cut - k, y0 + k, GM, norm3(-0.6, -0.6, 0.55));
    set(x1 - cut + k, y0 + k, GM, norm3(0.6, -0.6, 0.55));
    set(x0 + cut - k, y1 - k, GM, norm3(-0.6, 0.6, 0.55));
    set(x1 - cut + k, y1 - k, GM, norm3(0.6, 0.6, 0.55));
  }
}

// ---------------------------------------------------------------- the walls
function drawWall(y0: number, y1: number, innerSouth: boolean): void {
  const { x0, x1 } = C.walls;
  slab(x0, y0, x1, y1, 7, 12, innerSouth ? 21 : 23);
  const inner = innerSouth ? y1 : y0;
  const outer = innerSouth ? y0 : y1;
  const inward = innerSouth ? -1 : 1;
  // The inner face: a dark recess two pixels deep where the scanner slits sit (they light live), a white lip.
  for (let x = x0 + 8; x <= x1 - 8; x++) {
    set(x, inner, GM, FLAT, 0, ['helix-gunmetal', 0]);
    set(x, inner + inward, GM, FLAT, 0, ['helix-gunmetal', 1]);
    if ((x - x0) % 8 === 4) set(x, inner + inward, GM, FLAT, 0, ['vela-alloy', 1]);
    set(x, inner + 2 * inward, GM, innerSouth ? norm3(0, -0.7, 0.7) : norm3(0, 0.7, 0.7), -1);
  }
  // The armoured spine: a raised ridge along the wall's outer half, its lit north face and dark south face, plates
  // stepping back from it toward the lane (Helix layers its armour).
  const r0 = innerSouth ? y0 + 5 : y1 - 13;
  const r1 = r0 + 8;
  for (let x = x0 + 16; x <= x1 - 16; x++) {
    for (let y = r0; y <= r1; y++) {
      const n = y === r0 ? norm3(0, -0.8, 0.6) : y === r1 ? norm3(0, 0.8, 0.6) : FLAT;
      set(x, y, GM, n, y > r0 && y < r1 && (x - x0) % 24 === 0 ? -1 : 1);
    }
  }
  for (const ex of [x0 + 16, x1 - 16]) for (let y = r0; y <= r1; y++) set(ex, y, GM, norm3(ex < 0 ? -0.8 : 0.8, 0, 0.6), 1);
  // A thin brass status strip beside the spine on its lane side, broken every 16 px.
  for (let x = x0 + 10; x <= x1 - 10; x++) if ((x - x0) % 16 < 12) glow(x, innerSouth ? r1 + 3 : r0 - 3, 'klykk-brass', (x - x0) % 16 < 2 ? 4 : 3);
  // Mouth bands: red and white chevrons across both tips.
  hazard(x0 + 2, y0 + 5, x0 + 12, y1 - 5, 0.05, RED, WHITE);
  hazard(x1 - 12, y0 + 5, x1 - 2, y1 - 5, 0.05, RED, WHITE);
  // The tip beacons' housings (the red lamps blink live on them).
  for (const x of [x0 + 3, x1 - 3]) {
    const y = outer - 3 * inward;
    plate(x - 2, y - 2, x + 2, y + 2, GM, 0, 0);
    glow(x, y, 'hazard-red', 1);
  }
  // Point-defence: domes in recessed square hardpoints along the outer face, barrels laid along the wall.
  for (const hx of [-120, -40, 40, 120]) {
    const hy = (r0 + r1) / 2;
    for (let y = hy - 5; y <= hy + 5; y++) for (let x = hx - 5; x <= hx + 5; x++) set(x, y, GM, FLAT, 0, ['helix-gunmetal', Math.abs(x - hx) === 5 || Math.abs(y - hy) === 5 ? 1 : 0]);
    ballGm(hx, hy, 3);
    line(hx + 3, hy, hx + 9, hy, GM, null, norm3(0, -0.6, 0.8));
    glow(hx - 1, hy - 1, 'klykk-brass', 4);
  }
  // Seams every 24 px with rivet pairs, a few darker plates (Helix keeps its walls clean: no patches).
  for (let x = x0 + 24; x < x1 - 12; x += 24) {
    for (let y = y0 + 3; y <= y1 - 3; y++) if (Math.abs(y - inner) > 3) shade(x, y, -1);
    set(x + 2, outer - inward * 2, GM, FLAT, 1);
  }
}

function ballGm(cx: number, cy: number, r: number): void {
  ball(cx, cy, r, GM);
}

// ---------------------------------------------------------------- the customs block
function drawBlock(): void {
  const b = C.block;
  // Struts tying the block down onto the north wall's top (the block sits flush on it).
  slab(b.x0, b.y0, b.x1, b.y1, 6, 10, 0);
  slab(b.top.x0, b.top.y0, b.top.x1, b.y0 + 2, 5, 8, 0);
  // The step between them: a shadow line on the lower step under the top's south edge (light from the upper left).
  for (let x = b.top.x0 + 2; x <= b.top.x1 + 1; x++) shade(x, b.y0 + 3, -1);
  // Varga's window: amber glass, steel mullions every 8 px, a filing cabinet and a stamp rack in silhouette.
  const w = C.window;
  for (let y = w.y0 - 1; y <= w.y1 + 1; y++) {
    for (let x = w.x0 - 1; x <= w.x1 + 1; x++) {
      if (x === w.x0 - 1 || x === w.x1 + 1 || y === w.y0 - 1 || y === w.y1 + 1) set(x, y, GM, FLAT, 0, ['helix-gunmetal', y === w.y0 - 1 ? 4 : 1]);
      else if ((x - w.x0) % 8 === 7) set(x, y, GM, FLAT, 0, ['helix-gunmetal', 2]);
      else glow(x, y, 'klykk-brass', y - w.y0 < 3 ? 4 : y - w.y0 < 8 ? 3 : 2);
    }
  }
  for (let y = w.y1 - 5; y <= w.y1; y++) for (let x = w.x0 + 2; x <= w.x0 + 5; x++) glow(x, y, 'klykk-brass', 1);
  for (let x = w.x0 + 10; x <= w.x0 + 20; x += 2) glow(x, w.y1 - 1, 'klykk-brass', 1);
  // The coffee machine's corner (its red fault lamp lights live at the window's east end).
  for (let y = w.y0 + 2; y <= w.y0 + 6; y++) for (let x = w.x1 - 6; x <= w.x1 - 2; x++) glow(x, y, 'helix-gunmetal', 1);
  // White light slits either side of the window: the Helix eye.
  for (const sx of [w.x0 - 14, w.x1 + 6]) for (let x = sx; x < sx + 9; x++) glow(x, w.y0 + 4, 'vela-alloy', 4);
  // Sensor fins on the top step's shoulders, angled out, white-tipped.
  for (const side of [-1, 1] as const) {
    const fx = side < 0 ? b.top.x0 + 4 : b.top.x1 - 4;
    for (let k = 0; k < 9; k++) {
      set(fx + side * k, b.top.y0 - 2 - Math.floor(k / 2), GM, norm3(side * 0.4, -0.7, 0.6));
      set(fx + side * k, b.top.y0 - 1 - Math.floor(k / 2), GM, FLAT, -1);
    }
    glow(fx + side * 9, b.top.y0 - 6, 'vela-alloy', 4);
  }
  // The humstone bar under the window in gunmetal clamps: violet cells, the clamps every 10 px.
  const h = C.bar;
  for (let y = h.y0; y <= h.y1; y++) {
    for (let x = h.x0; x <= h.x1; x++) {
      const edge = y === h.y0 || y === h.y1;
      glow(x, y, 'magic-violet', edge ? 1 : (x + y) % 5 === 0 ? 4 : y === h.y0 + 1 ? 3 : 2);
    }
  }
  for (let x = h.x0; x <= h.x1; x += 10) plate(x, h.y0 - 1, x + 2, h.y1 + 1, GM);
  // A dish and a short aerial on the lower step's west wing; vents and a hatch on the east wing.
  ballGm(b.x0 + 20, 6, 7);
  glow(b.x0 + 20, 6, 'vela-alloy', 4);
  set(b.x0 + 18, 4, GM, FLAT, 1);
  line(b.x0 + 20, 6, b.x0 + 26, 0, GM, null, norm3(0.4, -0.4, 0.8));
  line(b.x0 + 8, -12, b.x0 + 8, -26, GM, null, FLAT, 1);
  glow(b.x0 + 8, -27, 'hazard-red', 3);
  for (let vx = b.x1 - 30; vx <= b.x1 - 12; vx += 6) for (let y = -6; y <= 6; y++) set(vx, y, GM, FLAT, 0, ['helix-gunmetal', 0]);
  plate(b.x1 - 30, 12, b.x1 - 14, 22, GM);
  for (let x = b.x1 - 28; x <= b.x1 - 16; x++) glow(x, 17, 'klykk-brass', x % 2 === 0 ? 3 : 2);
  // CUSTOMS in white on the lower step, a brass status strip under it.
  const t = 'CUSTOMS';
  const tw = stencilWidth(t);
  for (let y = 9; y <= 19; y++) for (let x = -Math.ceil(tw / 2) - 4; x <= Math.ceil(tw / 2) + 4; x++) set(x, y, GM, FLAT, 0, ['helix-gunmetal', y === 9 ? 1 : 0]);
  stencil(t, -Math.floor(tw / 2), 12, 'vela-alloy', 4);
  for (let x = -40; x <= 40; x++) if (Math.abs(x) > 2) glow(x, 26, 'klykk-brass', Math.abs(x) % 10 < 2 ? 4 : 3);
}

// ---------------------------------------------------------------- the curtain emitters and holding marks
function drawEmitters(): void {
  const cx = C.curtainX;
  for (const [y0, y1, face] of [[C.walls.north[1] - 12, C.walls.north[1] - 1, 1], [C.walls.south[0] + 1, C.walls.south[0] + 12, -1]] as const) {
    plate(cx - 9, y0, cx + 9, y1, GM, 0, 0);
    for (let y = y0 + 2; y <= y1 - 2; y++) for (let x = cx - 6; x <= cx + 6; x++) glow(x, y, 'magic-violet', (x + y) % 4 === 0 ? 2 : 1);
    for (let x = cx - 4; x <= cx + 4; x++) {
      glow(x, face > 0 ? y1 - 1 : y0 + 1, 'magic-violet', Math.abs(x - cx) < 2 ? 4 : 3);
      glow(x, face > 0 ? y1 - 2 : y0 + 2, 'magic-violet', 2);
    }
    glow(cx - 5, (y0 + y1) / 2, 'magic-violet', 1);
    glow(cx + 5, (y0 + y1) / 2, 'magic-violet', 1);
  }
}

function drawMarks(): void {
  for (const [mx, my] of C.marks) {
    // An octagonal gunmetal buoy (no round forms), brass ring, the amber lamp's housing, a white slit on its west face.
    for (let y = my - 6; y <= my + 6; y++) {
      for (let x = mx - 6; x <= mx + 6; x++) {
        const dx = Math.abs(x - mx);
        const dy = Math.abs(y - my);
        if (dx + dy > 9) continue;
        const n = norm3((x - mx) / 8, (y - my) / 8, 0.8);
        const ring = dx + dy === 9 || dx === 6 || dy === 6;
        set(x, y, ring ? 'klykk-brass' : GM, n, ring ? -1 : 0);
      }
    }
    plate(mx - 2, my - 2, mx + 2, my + 2, GM);
    glow(mx, my, 'klykk-brass', 1);
    for (let y = my - 2; y <= my + 2; y++) glow(mx - 5, y, 'vela-alloy', 4);
  }
}

// ---------------------------------------------------------------- the inspection boom
function drawBoom(): void {
  const b = C.boom;
  for (const sx of b.struts) {
    truss(sx - 3, b.strutY0, sx + 3, b.y0, 6, GM);
  }
  // The rail: a gunmetal I-beam with a brass rack down its middle where the carriage runs, end stops, a hazard band.
  plate(b.x0, b.y0, b.x1, b.y1, GM, 0, 0);
  for (let x = b.x0 + 2; x <= b.x1 - 2; x++) {
    glow(x, b.y0 + 3, 'klykk-brass', x % 3 === 0 ? 1 : 2);
    if (x % 3 === 0) set(x, b.y0 + 2, GM, FLAT, -1);
  }
  for (const x of [b.x0, b.x1 - 4]) {
    plate(x, b.y0 - 2, x + 4, b.y1 + 2, GM);
    glow(x + 2, b.y0 - 1, 'hazard-red', 2);
  }
  // Clamp mounts under the rail.
  for (const x of b.clamps) plate(x - 4, b.y1 - 1, x + 4, b.y1 + 1, GM);
  hazard(-10, b.y1 + 2, 10, b.y1 + 4, 0.05, RED, WHITE);
}

// ---------------------------------------------------------------- the words on the walls
function drawWords(): void {
  const n = C.walls.north;
  const s = C.walls.south;
  stencil('LANE', C.walls.x0 + 20, n[0] + 9, 'vela-alloy', 3, 0.04);
  stencil('LANE', C.walls.x0 + 20, s[0] + 9, 'vela-alloy', 3, 0.04);
  const t = 'HOLD FOR SCAN';
  const tw = stencilWidth(t);
  for (const y of [n[0] + 9, s[0] + 9]) {
    const x = C.berthX - Math.floor(tw / 2);
    for (let yy = y - 2; yy <= y + 6; yy++) for (let xx = x - 3; xx <= x + tw + 2; xx++) set(xx, yy, GM, FLAT, 0, ['helix-gunmetal', 0]);
    stencil(t, x, y, 'klykk-brass', 4, 0.03);
  }
  // A length scale along the north wall's top around the berth: ticks every 10 px, a long one every 50.
  for (let x = C.berthX - 80; x <= C.berthX + 80; x += 10) {
    const long = (x - C.berthX) % 50 === 0;
    for (let y = n[1] - 6; y <= n[1] - (long ? 3 : 5); y++) glow(x, y, 'vela-alloy', long ? 4 : 2);
  }
}

function drawBody(): void {
  fresh();
  drawBoom();
  drawWall(C.walls.north[0], C.walls.north[1], true);
  drawWall(C.walls.south[0], C.walls.south[1], false);
  drawEmitters();
  drawWords();
  drawBlock();
  drawMarks();
  // Faint scuffs on the lane-side faces only where ships brush past at the mouths (wear Helix has not got to yet).
  for (let k = 0; k < 40; k++) {
    const x = C.walls.x0 + 14 + Math.floor(hash(k, 1, 91) * 30);
    const y = hash(k, 2, 93) < 0.5 ? C.walls.north[1] - 3 : C.walls.south[0] + 3;
    if (get(x, y)) shade(x, y, -1);
  }
}

// ---------------------------------------------------------------- the parts
function drawClamp(): void {
  // A Helix jaw head facing north: a chamfered gunmetal block, brass teeth, a white slit, the ram fixes at its south edge.
  plate(0, 3, 9, 7, GM);
  plate(0, 0, 2, 3, 'klykk-brass');
  plate(7, 0, 9, 3, 'klykk-brass');
  for (let x = 3; x <= 6; x++) glow(x, 5, 'vela-alloy', 4);
}

function drawCarriage(): void {
  // The boom's scanner carriage: a gunmetal box riding the rail, a scanner head on its south face (toward the capital),
  // a white emitter slit and a brass status strip. Centred on its pivot.
  plate(-12, -6, 12, 4, GM);
  for (let x = -10; x <= 10; x++) glow(x, -4, 'klykk-brass', x % 4 === 0 ? 4 : 3);
  plate(-7, 4, 7, 8, GM);
  for (let x = -6; x <= 6; x++) glow(x, 7, 'vela-alloy', 4);
  for (const x of [-12, 12]) set(x, 0, GM, FLAT, 1);
  glow(-9, -1, 'hazard-red', 3);
}

// ---------------------------------------------------------------- write
const BY = 'Drawn by tools/art/crossing-customs-port.ts (M7-STATION-01); moves in src/render/ports/crossing-customs.ts.';

drawBody();
{
  const X0 = C.marks[0]![0] - 8;
  const Y0 = C.block.top.y0 - 10;
  const X1 = C.curtainX + 12;
  const Y1 = C.boom.y1 + 8;
  emit({
    id: 'station.helix.crossing-customs-port',
    file: 'crossing-customs-port.json',
    description: `Crossing Customs as a port (M7-STATION-01), Helix Security's checkpoint in Narrow Crossing, about ${X1 - X0} px across at scale 1, the only station you fly through: a long east-west inspection lane between two chamfered gunmetal walls, scanner slit recesses down both inner faces, red-and-white bands and red beacon housings at the four tips, LANE and HOLD FOR SCAN on the wall tops with a length scale, point-defence domes in recessed hardpoints; the stepped customs block on the north wall with Varga's amber window, a humstone bar in gunmetal clamps, sensor fins, a dish and CUSTOMS; violet ward curtain emitters across the east mouth; two holding-mark buoys off the west mouth; an inspection boom rail on struts outside the south wall for capitals. Lit from the upper left. ${BY}`,
    x0: X0,
    y0: Y0,
    w: X1 - X0,
    h: Y1 - Y0,
    pivot: [-X0, -Y0],
    outline: true,
    manufacturer: 'helix-forge',
  });
}
{
  fresh();
  drawClamp();
  emit({ id: 'station.helix.crossing-customs-port.clamp', file: 'crossing-customs-port.clamp.json', description: `Crossing Customs' clamp head (M7-STATION-01): a Helix jaw with brass teeth and a white slit, facing north; its ram is drawn live from the mount. Pivot at the ram's end. ${BY}`, x0: -1, y0: -1, w: 12, h: 10, pivot: [6, 9], outline: true, manufacturer: 'helix-forge' });
}
{
  fresh();
  drawCarriage();
  emit({ id: 'station.helix.crossing-customs-port.carriage', file: 'crossing-customs-port.carriage.json', description: `Crossing Customs' boom carriage (M7-STATION-01): the scanner that runs along the inspection boom's rail over a capital's length, its emitter facing south. Pivot at its centre on the rail. ${BY}`, x0: -14, y0: -8, w: 28, h: 18, pivot: [14, 8], outline: true, manufacturer: 'helix-forge' });
}
