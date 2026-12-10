import { HELIX_GATE, mirrorX } from '../../src/render/ports/helix-gate.ts';
import { FLAT, Painter, bresenham as P_line, hash, norm3, stencil, stencilWidth, type Emit, type Vec } from './lib/port-paint.ts';

/**
 * Draws Helix Gate as a port (M7-STATION-04, `station.helix.gate-port`; docs/design/stations/station-looks-2026-12.md
 * §4.6): the Helix Consortium's hub in Kepler and the campaign's capital yard, about 600 px each way at scale 1. Helix
 * Forge language, as at Crossing Customs (tools/art/crossing-customs-port.ts) and grander: gunmetal, chamfered plates,
 * thin brass status strips, white light slits, red-and-white bands, no curves, no repairs.
 *
 * Exactly symmetric east to west: the east half is drawn, then mirrored pixel for pixel (x to -x - 1, the normal's x
 * turned), so the light from the upper left still falls the right way on each side. Only the words, the slot and bay
 * codes and the seam's gauge are painted after the mirror, since they read one way.
 *
 * - The core: a stepped pyramid seen from above, four chamfered octagonal tiers (tone 1 outside to 4 at the summit),
 *   each tier's riser lit or shadowed by the way it faces, a brass strip along every step, white slits in the risers;
 *   an octagonal humstone seam ring round the summit, clamped where the spine crosses it, with a gauge reading its draw;
 *   turret hardpoints on the four diagonal faces, barrels laid level.
 * - The spine and piers: a dark armoured band north to south over the core and down both piers, a violet light slit in
 *   segments down its middle, the piers' tips lit white; HELIX GATE across the south pier's root.
 * - South pier: six slots, each a doorway in the pier face with a pocket the door slides into, fingers between them
 *   with lamp housings, and its code (S1 to S6) on the deck.
 * - North pier: four heavy bays with clamp mounts in the face and red-and-white bands, codes N1 to N4.
 * - The slip yard: a T-head at the north tip, a white light bar, and the gantry rail out each side with clamp mounts,
 *   braces, end caps and SLIP A and SLIP B.
 * - Mirror arrays: a truss each way to a gimballed panel of white facets in gunmetal mullions.
 *
 * Besides the body it writes the parts drawn live: the slot door and the boarding collar. The bays' and slips' clamp
 * heads are Crossing Customs' (the same Helix hardware). Through the shared port painter: no randomness, no external
 * input. Candidate art. Usage: node tools/art/helix-gate-port.ts
 */

const P = new Painter();
const { set, get, glow, line, plate, ball, truss, hazard } = P;
const G = HELIX_GATE;
const GM = 'helix-gunmetal';
const RED: readonly [string, number] = ['hazard-red', 3];
const WHITE: readonly [string, number] = ['vela-alloy', 3];

/** How deep (x, y) lies inside a chamfered octagon (half sizes, |x| + |y| limit), and the face it is nearest. */
function octDepth(x: number, y: number, hx: number, hy: number, diag: number): { d: number; n: Vec } {
  const ax = Math.abs(x + 0.5);
  const ay = Math.abs(y + 0.5);
  const sx = x + 0.5 < 0 ? -1 : 1;
  const sy = y + 0.5 < 0 ? -1 : 1;
  const dx = hx - ax;
  const dy = hy - ay;
  const dd = (diag - ax - ay) / Math.SQRT2;
  if (dx <= dy && dx <= dd) return { d: dx, n: norm3(sx * 0.8, 0, 0.6) };
  if (dy <= dd) return { d: dy, n: norm3(0, sy * 0.8, 0.6) };
  return { d: dd, n: norm3(sx * 0.57, sy * 0.57, 0.6) };
}

/** Tier k's octagon. */
const tier = (k: number): { hx: number; hy: number; diag: number } => ({ hx: G.core.hx - G.core.step * k, hy: G.core.hy - G.core.step * k, diag: G.core.diag - 20 * k });

// ---------------------------------------------------------------- the core
function drawCore(): void {
  const c = G.core;
  for (let y = -c.hy; y < c.hy; y++) {
    for (let x = 0; x < c.hx; x++) {
      let k = -1;
      let at = { d: 0, n: FLAT };
      for (let j = c.tiers - 1; j >= 0; j--) {
        const t = tier(j);
        const o = octDepth(x, y, t.hx, t.hy, t.diag);
        if (o.d > 0) {
          k = j;
          at = o;
          break;
        }
      }
      if (k < 0) continue;
      const riser = at.d < 3;
      const off = k - 1;
      let seam = 0;
      if (!riser) {
        // Plates on each tier's top: seams every 16 px, a few plates a shade darker (Helix keeps them clean).
        if ((x + 2) % 16 === 0 || (y + 200) % 16 === 0) seam = -1;
        else if (hash(Math.floor((x + 2) / 16), Math.floor((y + 200) / 16), 41 + k) < 0.15) seam = -1;
      }
      set(x, y, GM, riser ? at.n : FLAT, off + seam);
      // A brass status strip along the top of every step, broken every 16 px.
      if (k > 0 && at.d >= 3 && at.d < 4 && (Math.abs(x) + Math.abs(y)) % 16 < 12) glow(x, y, 'klykk-brass', 3);
    }
  }
  // White slits in the outer risers' north and south faces and the step above them: the Helix eye.
  for (const k of [0, 1]) {
    const t = tier(k);
    for (let x = 18; x < t.diag - t.hy - 8; x += 8) {
      for (let i = 0; i < 4; i++) {
        glow(x + i, -t.hy + 1, 'vela-alloy', 3);
        glow(x + i, t.hy - 2, 'vela-alloy', 3);
      }
    }
  }
  // Turret hardpoints on the diagonal faces: a recessed square, a gunmetal dome, the barrel laid level along the face.
  for (const [tx, ty] of G.turrets) {
    for (let y = ty - 5; y <= ty + 5; y++) for (let x = tx - 5; x <= tx + 5; x++) set(x, y, GM, FLAT, 0, [GM, Math.abs(x - tx) === 5 || Math.abs(y - ty) === 5 ? 1 : 0]);
    ball(tx + 0.5, ty + 0.5, 4, GM);
    // Two short barrels laid level along the face, inside the hardpoint's reach (guns dock on the hull).
    const dy = ty < 0 ? -1 : 1;
    for (const k of [0, 1]) line(tx + 1 + k, ty + 3 * dy + k * dy * 0, tx + 5 + k, ty + 7 * dy, GM, null, norm3(0.3, -0.5, 0.8), 1);
    glow(tx - 1, ty - 1, 'klykk-brass', 4);
  }
}

// ---------------------------------------------------------------- the seam ring, the spine over the core
function drawSeamAndSpine(): void {
  const s = G.seam;
  for (let y = -s.hy - 2; y < s.hy + 2; y++) {
    for (let x = 0; x < s.hx + 2; x++) {
      const o = octDepth(x, y, s.hx, s.hy, s.diag);
      if (o.d > -2 && o.d <= 0) glow(x, y, 'magic-violet', o.d > -1 ? 3 : 2);
      else if (o.d > 0 && o.d <= 1) glow(x, y, 'magic-violet', (x + y) % 6 === 0 ? 5 : 4);
      else if (o.d > 1 && o.d <= 2) glow(x, y, 'magic-violet', 1);
    }
  }
  // The spine: a dark armoured band north to south over every tier, lit on its west bevel, dark on its east; a violet
  // slit in segments down its middle (its draw, like the ring's); clamps where it crosses the ring.
  const half = 14;
  for (let y = -G.core.hy - 1; y < G.core.hy + 1; y++) {
    for (let x = 0; x < half; x++) {
      const edge = x === half - 1;
      set(x, y, GM, edge ? norm3(0.8, 0, 0.6) : FLAT, x === half - 2 ? 0 : -1);
    }
    if ((y + 300) % 14 < 10 && Math.abs(y) > s.hy + 3) glow(0, y, 'magic-violet', Math.abs(y) % 14 === 4 ? 4 : 3);
  }
  for (const y0 of [-s.hy - 4, s.hy - 3]) {
    plate(0, y0, half + 3, y0 + 6, GM);
    glow(half, y0 + 3, 'klykk-brass', 4);
  }
  // The ring's two side clamps (east; mirrored west).
  plate(s.hx - 4, -4, s.hx + 4, 3, GM);
  // The summit between: a roof hatch on the spine, and the exchange's listing boards either side of it, amber, row on
  // row of prices ("everything here is for sale, at the listed price").
  plate(0, -10, 8, 9, GM);
  for (let y = -8; y <= 7; y += 3) for (let x = 1; x <= 6; x++) set(x, y, GM, FLAT, -2);
  for (let y = -17; y <= 16; y++) {
    for (let x = 20; x <= 46; x++) {
      const rim = y === -17 || y === 16 || x === 20 || x === 46;
      if (rim) set(x, y, GM, FLAT, 0, [GM, y === -17 ? 3 : 1]);
      else if ((y + 17) % 4 === 3) set(x, y, GM, FLAT, 0, [GM, 1]);
      else if ((y + 17) % 4 === 1 && (x - 21) % 9 < 6 && hash(x, y, 63) < 0.8) glow(x, y, 'klykk-brass', 4);
      else glow(x, y, 'klykk-brass', 2);
    }
  }
}

// ---------------------------------------------------------------- the piers
function drawPier(y0: number, y1: number): void {
  const h = G.pier.half;
  for (let y = y0; y <= y1; y++) {
    for (let x = 0; x < h; x++) {
      const face = x >= h - 3;
      const n = face ? norm3(0.8, 0, 0.6) : FLAT;
      // The spine's ridge down the middle (raised), the deck either side (dark), the faces' armour.
      const ridge = x < 4;
      let off = ridge ? 0 : face ? 0 : -1;
      if (!face && !ridge && (y + 300) % 18 === 0) off -= 1;
      set(x, y, GM, ridge && x === 3 ? norm3(0.8, 0, 0.6) : n, off);
    }
    if ((y + 300) % 14 < 10) glow(0, y, 'magic-violet', 3);
    // A brass strip along the deck's edge, broken every 16 px.
    if ((y + 300) % 16 < 12) glow(h - 5, y, 'klykk-brass', 2);
  }
}

function drawSouth(): void {
  const p = G.pier;
  drawPier(G.core.hy - 2, p.south);
  // The tip, lit white.
  for (let y = p.south - 5; y <= p.south; y++) for (let x = 0; x < p.half; x++) glow(x, y, 'vela-alloy', y === p.south - 5 ? 2 : 4);
  // Slots: the doorway in the face (the door sprite covers it shut), the pocket north of it the door slides into, the
  // lintels; fingers between the slots with lamp housings on their tips.
  for (const b of G.slots.filter((s) => s.side > 0)) {
    const d = G.slot.door;
    for (let y = b.y - d; y < b.y + d; y++) for (let x = p.half - 3; x < p.half; x++) set(x, y, GM, FLAT, 0, [GM, 0]);
    for (let y = b.y - d - G.slot.travel; y < b.y - d; y++) {
      set(p.half - 3, y, GM, FLAT, 0, [GM, 1]);
      set(p.half - 2, y, GM, FLAT, 0, [GM, 2]);
      set(p.half - 1, y, GM, FLAT, 0, ['klykk-brass', 1]);
    }
    for (const y of [b.y - d - 1, b.y + d]) for (let x = p.half - 4; x <= p.half; x++) set(x, y, GM, FLAT, 0, [GM, 3]);
    for (let y = b.y - d; y < b.y + d; y++) glow(p.half, y, 'klykk-brass', (y - b.y + d) % 4 === 0 ? 4 : 2);
  }
  for (const fy of [106, 162, 218, 274]) {
    plate(p.half, fy - 1, p.half + G.slot.finger - 1, fy + 1, GM);
    if (fy < 274) plate(p.half + G.slot.finger - 4, fy - 2, p.half + G.slot.finger, fy + 2, GM);
  }
}

function drawNorth(): void {
  const p = G.pier;
  drawPier(p.north, -G.core.hy + 1);
  // Bays: two clamp mounts in the face, a red-and-white band along the face between them, a short partition arm.
  for (const b of G.bays.filter((s) => s.side > 0)) {
    hazard(p.half - 2, b.y - 22, p.half - 1, b.y + 22, 0.04, RED, WHITE);
    for (const dy of [-30, 30]) {
      plate(p.half - 4, b.y + dy - 4, p.half + 1, b.y + dy + 4, GM);
      glow(p.half - 2, b.y + dy, 'hazard-red', 2);
    }
  }
  plate(p.half, -199, p.half + 9, -196, GM);
  glow(p.half + 8, -198, 'hazard-red', 3);
  // The T-head: a chamfered block across the tip, the white light bar on its north face under the rail.
  const h = G.head;
  plate(0, h.y0, h.half, h.y1, GM, 10, 7);
  for (let k = 0; k < 6; k++) for (let j = 0; j < 6 - k; j++) P.clear(h.half - j, h.y1 - k);
  for (let k = 0; k < 6; k++) set(h.half - 6 + k, h.y1 - k, GM, norm3(0.6, 0.6, 0.55));
  for (let y = h.y0 + 2; y <= h.y0 + 4; y++) for (let x = 0; x < 18; x++) glow(x, y, 'vela-alloy', y === h.y0 + 3 ? 4 : 3);
}

// ---------------------------------------------------------------- the slip yard
/** A flat strut three pixels deep from (x0, y0) to (x1, y1): lit top row, plain middle, shadowed bottom. */
function strut(x0: number, y0: number, x1: number, y1: number): void {
  for (const [x, y] of P_line(x0, y0, x1, y1)) {
    set(x, y - 1, GM, norm3(0, -0.8, 0.6));
    set(x, y, GM, FLAT, 0);
    set(x, y + 1, GM, norm3(0, 0.8, 0.6), -1);
  }
}

function drawGantry(): void {
  const g = G.gantry;
  // Braces from the T-head up to the rail's underside: flat plated struts, lit along their top edge.
  strut(G.head.half - 2, G.head.y1 - 4, 128, g.y1 + 1);
  strut(G.head.half - 2, G.head.y1 - 10, 212, g.y1 + 1);
  // The rail: a gunmetal girder, its brass rack where the guide lamps run, rivets, end cap with the beacon housing.
  plate(g.x0, g.y0, g.x1, g.y1, GM, 0, 0);
  for (let x = g.x0 + 1; x < g.x1; x++) {
    glow(x, g.y0 + 3, 'klykk-brass', x % 6 === 0 ? 1 : 2);
    if (x % 8 === 0) set(x, g.y1 - 2, GM, FLAT, 1);
  }
  plate(g.x1 - 6, g.y0 - 2, g.x1, g.y1 + 2, GM);
  glow(g.x1 - 3, g.y0 + 4, 'hazard-red', 1);
  hazard(g.x1 - 14, g.y1 - 3, g.x1 - 8, g.y1 - 1, 0.03, RED, WHITE);
  // Clamp mounts on the rail's north face (the heads are drawn live).
  for (const x of g.clamps) {
    plate(x - 5, g.y0 - 3, x + 5, g.y0, GM);
    glow(x, g.y0 - 2, 'hazard-red', 2);
  }
}

// ---------------------------------------------------------------- the mirror arrays
function drawArray(): void {
  const a = G.array;
  const t = G.truss;
  truss(t.x0, 0, t.x1, 0, 2 * t.half, GM);
  for (const x of [t.x0 + 20, t.x0 + 50]) plate(x, -t.half - 1, x + 3, t.half, GM);
  // The panel: a gunmetal frame, white facets in mullions, each facet tilted a little toward the light (they track it),
  // a few a step darker; the gimbal block where the truss meets it.
  plate(a.x0, a.y0, a.x1, a.y1, GM);
  for (let y = a.y0 + 2; y <= a.y1 - 2; y++) {
    for (let x = a.x0 + 2; x <= a.x1 - 2; x++) {
      const fx = (x - a.x0 - 2) % a.facet;
      const fy = (y - a.y0 - 2) % a.facet;
      if (fx === a.facet - 1 || fy === a.facet - 1) {
        set(x, y, GM, FLAT, 0, [GM, 1]);
        continue;
      }
      const cell = hash(Math.floor((x - a.x0) / a.facet), Math.floor((y - a.y0) / a.facet), 57);
      const tone = fx === 0 || fy === 0 ? 4 : cell < 0.2 ? 2 : 3;
      glow(x, y, 'vela-alloy', tone);
    }
  }
  plate(a.x0 - 7, -8, a.x0 + 5, 7, GM);
  glow(a.x0 - 1, 0, 'klykk-brass', 4);
}

// ---------------------------------------------------------------- mirror, then the words
function mirror(): void {
  const east = [...P.px.entries()].filter(([k]) => Number(k.split(',')[0]) >= 0);
  for (const [k, p] of east) {
    const [x, y] = k.split(',').map(Number) as [number, number];
    P.px.set(`${mirrorX(x)},${y}`, { ramp: p.ramp, n: [-p.n[0], p.n[1], p.n[2]], off: p.off, emis: p.emis });
  }
}

/** The shared stencil face has no X: Helix's own, in the same 3x5 grid. */
const X_GLYPH = '101101010101101';

/** Stencil letters as `stencil` does, with the X drawn here. */
function letters(text: string, x: number, y: number, ramp: string, tone: number): void {
  [...text].forEach((ch, i) => {
    if (ch !== 'X') stencil(ch, x + i * 4, y, ramp, tone);
    else for (let j = 0; j < 15; j++) if (X_GLYPH[j] === '1') glow(x + i * 4 + (j % 3), y + Math.floor(j / 3), ramp, tone);
  });
}

/** A word on a dark painted band, centred on `cx` (an edge between pixels), top row `y`. */
function word(text: string, cx: number, y: number, ink: readonly [string, number]): void {
  const w = stencilWidth(text);
  const x0 = cx - Math.ceil(w / 2);
  for (let yy = y - 2; yy <= y + 6; yy++) for (let xx = x0 - 2; xx <= x0 + w + 1; xx++) set(xx, yy, GM, FLAT, 0, [GM, 0]);
  letters(text, x0, y, ink[0], ink[1]);
}

function drawWords(): void {
  word('HELIX GATE', 0, G.core.hy + 5, ['vela-alloy', 4]);
  for (const b of [...G.slots, ...G.bays]) {
    const w = stencilWidth(b.code);
    stencil(b.code, b.side > 0 ? G.pier.half - 5 - w : mirrorX(G.pier.half - 6), b.y - 2, 'klykk-brass', 4);
  }
  for (const s of G.slips) {
    const w = stencilWidth(s.code);
    const x0 = 186;
    stencil(s.code, s.side > 0 ? x0 : mirrorX(x0 + w - 1), G.gantry.y0 + 3, 'vela-alloy', 4);
  }
  // The seam's gauge (east shoulder of the summit): a dial plate with a white scale; its needle lamp blinks live.
  const [gx, gy] = G.gauge;
  plate(gx, gy, gx + 9, gy + 7, GM);
  for (let x = gx + 2; x <= gx + 7; x++) glow(x, gy + 2, 'vela-alloy', x % 2 === 0 ? 4 : 2);
  glow(gx + 4, gy + 3, 'klykk-brass', 1);
}

function drawBody(): void {
  P.reset();
  drawArray();
  drawCore();
  drawSouth();
  drawNorth();
  drawGantry();
  drawSeamAndSpine();
  mirror();
  drawWords();
}

// ---------------------------------------------------------------- the parts
function drawDoor(): void {
  // A slot's door: a gunmetal slab three pixels wide, its doorway's height, a white slit and brass ends.
  const h = 2 * G.slot.door;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < 3; x++) set(x, y, GM, x === 0 ? norm3(-0.8, 0, 0.6) : x === 2 ? norm3(0.8, 0, 0.6) : FLAT, 1);
    if (y > 3 && y < h - 4) glow(1, y, 'vela-alloy', y % 3 === 0 ? 4 : 3);
  }
  for (const y of [0, h - 1]) for (let x = 0; x < 3; x++) glow(x, y, 'klykk-brass', 3);
}

function drawCollar(): void {
  // The boarding collar on its tube's end, facing north: a gunmetal ring with a white seal lip and brass latches.
  plate(0, 1, 9, 3, GM);
  for (let x = 1; x <= 8; x++) glow(x, 0, 'vela-alloy', x === 1 || x === 8 ? 3 : 4);
  glow(0, 2, 'klykk-brass', 3);
  glow(9, 2, 'klykk-brass', 3);
}

// ---------------------------------------------------------------- write
const BY = 'Drawn by tools/art/helix-gate-port.ts (M7-STATION-04); moves in src/render/ports/helix-gate.ts.';
const emit = (o: Omit<Emit, 'manufacturer'>): void => P.emit({ ...o, manufacturer: 'helix-forge' });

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
    id: G.sprite,
    file: 'helix-gate-port.json',
    description: `Helix Gate as a port (M7-STATION-04), the Helix Consortium's hub in Kepler and its capital yard, ${w}x${h} at scale 1, Helix Forge, exactly symmetric east to west: a stepped pyramid of four chamfered octagonal gunmetal tiers lighter toward the summit with brass strips on every step and white slits in the risers, an octagonal humstone seam ring round the summit with its gauge, turret hardpoints on the four diagonal faces; a dark armoured spine north to south with a violet slit, ending in two piers lit white; six slot doorways with pockets and fingers on the south pier (S1 to S6) under HELIX GATE; four heavy bays with clamp mounts and red-and-white bands on the north pier (N1 to N4); a T-head with a white light bar and two clamp gantries reaching east and west (SLIP A, SLIP B); trusses to two big faceted white mirror arrays. Lit from the upper left. ${BY}`,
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
  drawDoor();
  emit({ id: `${G.sprite}.door`, file: 'helix-gate-port.door.json', description: `Helix Gate's slot door (M7-STATION-04): a gunmetal slab with a white slit and brass ends that slides north into its pocket as a ship comes to its slot. Pivot at its top-left corner. ${BY}`, x0: 0, y0: 0, w: 3, h: 2 * G.slot.door, pivot: [0, 0], outline: false });
}
{
  P.reset();
  drawCollar();
  emit({ id: `${G.sprite}.collar`, file: 'helix-gate-port.collar.json', description: `Helix Gate's boarding collar (M7-STATION-04): the end of a slot's boarding tube, a gunmetal ring with a white seal lip, facing north; its tube is drawn live from the doorway. Pivot at the tube's end. ${BY}`, x0: -1, y0: -1, w: 12, h: 6, pivot: [6, 5], outline: true });
}
void get;
