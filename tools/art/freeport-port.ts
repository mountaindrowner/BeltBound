import { FREEPORT, polar, sparBerth } from '../../src/render/ports/freeport.ts';
import { FLAT, hash, norm3, Painter, stencil, stencilWidth, type Emit } from './lib/port-paint.ts';

/**
 * Draws the Freeport as a port (M7-STATION-03, `station.compact.freeport-port`), the Freeport Compact's harbour in the
 * Drift (docs/design/stations/station-looks-2026-12.md §4.3). The one station allowed to borrow other peoples' building
 * languages: its ring really is their hulls, each section kept in its maker's look so the theft is legible.
 *
 * - **The old ore carrier**, north to south through everything: Union ochre plating over steel, hatch covers fore and
 *   aft, a bridge aft with lit windows, the mast on the bow (its dish is drawn live), three humstone cells on the spine,
 *   the hold doors on its flanks where it runs out past the ring (hazard paint, PORT and STBD), FREEPORT on the bow.
 * - **The open ore hold is the market**: stalls under awnings in every colour, strings of lamps across it (the lamps
 *   that flicker are drawn live).
 * - **The ring**, welded from other people's hull sections, uneven in radius: Klykk brass ribs in threes, Vela white with
 *   a fine stripe, Union ochre with hazard ends, plain steel, Ragline rust in patches and rivets, Helix gunmetal in
 *   chevrons, a Pelagi coral piece with a lumpy rim; one stretch is still open scaffolding. Truss spokes tie it to the
 *   carrier.
 * - **Spars** at uneven angles and lengths, each painted with its number in the colours of the section it hangs from, a
 *   collar at the tip (its lamp is drawn live); Spar 4 is an empty bracket with a painted 4.
 * - **Bolted on:** a Glubbi tank of teal glass on the carrier's port quarter, a Klykk pod outside the ring north-west on a
 *   brass strut, the salvage crane's foot by the scaffold and its stack of cut sections.
 *
 * Besides the body it writes the parts drawn live: the towing yoke and the stern bollards (past the body, so the body
 * stays inside the 544 recipe limit), the crane's load (a cut section) and the mast dish. The jib, mooring lines and
 * bubbles are drawn as pixels (src/render/station-rig.ts). Same painter as the other ports (tools/art/lib/port-paint.ts).
 * No randomness, no external input. Candidate art. Usage: node tools/art/freeport-port.ts
 */

const P = new Painter();
const { set, get, shade, glow, line, plate, ball, truss, tube } = P;
const F = FREEPORT;
const DEG = Math.PI / 180;

/** The ring's radii at a bearing (degrees): each section sits a little in or out of true. */
function sectionAt(deg: number): (typeof F.sections)[number] {
  const d = ((deg % 360) + 360) % 360;
  return F.sections[Math.floor(d / 30)]!;
}

function drawRing(): void {
  const R0 = F.ring.inner;
  const R1 = F.ring.outer;
  for (let y = -R1 - 6; y <= R1 + 6; y++) {
    for (let x = -R1 - 6; x <= R1 + 6; x++) {
      const qx = x + 0.5;
      const qy = y + 0.5;
      const r = Math.hypot(qx, qy);
      const deg = ((Math.atan2(qy, qx) / DEG) % 360 + 360) % 360;
      const s = sectionAt(deg);
      const local = deg - s.from;
      const inner = R0 + s.wobble;
      let outer = R1 + s.wobble;
      // The Pelagi piece's rim is lumpy: grown, not cut.
      if (s.ramp === 'pelagi-coral') outer += Math.round(2 * Math.sin(local * 0.9) + Math.sin(local * 2.3));
      if (r < inner || r > outer) continue;
      if (deg >= F.scaffold.from && deg < F.scaffold.to) continue;
      const u = ((r - inner) / (outer - inner)) * 2 - 1;
      const n = norm3((qx / r) * u * 0.85, (qy / r) * u * 0.85, Math.sqrt(Math.max(0, 1 - u * u)) + 0.2);
      // A dark weld seam where one people's section meets the next.
      if (local < 0.45 || local > 29.6) {
        set(x, y, 'space-navy', FLAT, 0, ['space-navy', 1]);
        continue;
      }
      const ramp = s.ramp === 'scaffold' ? 'steel' : s.ramp;
      let off = 0;
      const arc = local * DEG * r;
      switch (s.ramp) {
        case 'klykk-brass':
          // Ribs in threes.
          if (Math.floor(arc) % 14 < 3 && Math.floor(arc) % 14 !== 1) off = -1;
          break;
        case 'vela-alloy':
          // White and smooth, one fine stripe along it.
          if (Math.abs(r - (inner + outer) / 2) < 0.6) {
            glow(x, y, 'coolant-teal', 3);
            continue;
          }
          break;
        case 'industrial-ochre':
          // Union plates, hazard paint at both ends.
          if (local < 3 || local > 27) {
            if (Math.floor((x + y + 400) / 3) % 2 === 0) glow(x, y, 'industrial-ochre', 3);
            else glow(x, y, 'space-navy', 1);
            continue;
          }
          if (Math.floor(arc) % 12 === 0) off = -1;
          break;
        case 'steel':
          if (Math.floor(arc) % 10 === 0 || Math.abs(r - (inner + outer) / 2) < 0.5) off = -1;
          break;
        case 'ragline-rust':
          // Patched and riveted.
          if (hash(Math.floor(x / 4), Math.floor(y / 4), 31) < 0.25) off = -1;
          else if (Math.floor(arc) % 6 === 0 && Math.abs(u) > 0.6) off = 1;
          break;
        case 'helix-gunmetal':
          // Chevrons.
          if ((Math.floor(arc + Math.abs(r - (inner + outer) / 2) * 1.2) % 9) === 0) off = -1;
          break;
        case 'pelagi-coral':
          if (hash(x, y, 47) < 0.12) off = 1;
          else if (hash(Math.floor(x / 3), Math.floor(y / 3), 43) < 0.2) off = -1;
          break;
      }
      set(x, y, ramp, n, off);
    }
  }
  // The scaffold stretch: two thin rails and radial braces, open between.
  for (let d = F.scaffold.from; d <= F.scaffold.to; d += 0.25) {
    for (const r of [F.ring.inner + 1, F.ring.outer - 1]) {
      const x = Math.floor(Math.cos(d * DEG) * r);
      const y = Math.floor(Math.sin(d * DEG) * r);
      set(x, y, 'steel', norm3(Math.cos(d * DEG) * 0.5, Math.sin(d * DEG) * 0.5, 0.8));
    }
  }
  for (let d = F.scaffold.from; d <= F.scaffold.to; d += 6) {
    const [ax, ay] = polar(F.ring.inner + 1, d);
    const [bx, by] = polar(F.ring.outer - 1, d + 3);
    line(ax, ay, bx, by, 'steel', null, norm3(-0.3, -0.3, 0.9));
    const [cx, cy] = polar(F.ring.inner + 1, d + 6);
    line(bx, by, cx, cy, 'steel', null, norm3(-0.3, -0.3, 0.9), -1);
  }
}

function drawSpokes(): void {
  // Truss spokes from the carrier's flanks out to the ring.
  for (const [x0, y0, deg] of [[30, -40, 345], [30, 40, 15], [-30, -40, 195], [-30, 40, 165], [26, -120, 300], [-26, 120, 120]] as const) {
    const [x1, y1] = polar(F.ring.inner + 2, deg);
    truss(x0, y0, x1, y1, 6, 'steel');
  }
}

function drawSpars(): void {
  for (const s of F.spars) {
    const [rx, ry] = polar(F.ring.outer - 2, s.bearing);
    const [tx, ty] = polar(s.tip - 3, s.bearing);
    tube(rx, ry, tx, ty, 4, 'steel', 9);
    // The collar at the tip (its lamp is drawn live) and a cleat for the line.
    const [cx, cy] = polar(s.tip - 1, s.bearing);
    ball(cx + 0.5, cy + 0.5, 3, 'steel');
    // Its number in the colours of the section it hangs from, beside the root.
    const label = String(s.n);
    const [lx, ly] = polar(F.ring.outer + 14, s.bearing + (s.bearing > 90 && s.bearing < 270 ? 5 : -5));
    stencil(label, lx - Math.floor(stencilWidth(label) / 2), ly - 2, s.ramp, 4, 0.08);
  }
  // Spar 4: an empty bracket and a painted 4.
  const b = F.bracket;
  const [ax, ay] = polar(F.ring.outer - 1, b.bearing);
  const [bx, by] = polar(F.ring.outer + 7, b.bearing);
  tube(ax, ay, bx, by, 5, 'steel');
  const [qx, qy] = polar(F.ring.outer + 8, b.bearing);
  plate(qx - 2, qy - 2, qx + 2, qy + 2, 'steel');
  const [lx, ly] = polar(F.ring.outer + 15, b.bearing - 5);
  stencil('4', lx - 1, ly - 2, 'ragline-rust', 4);
}

function drawCarrier(): void {
  const C = F.carrier;
  const H = F.hold;
  for (let y = C.y0; y <= C.y1; y++) {
    // The bow and the stern taper a little.
    const bow = y < C.y0 + 22 ? Math.round(((C.y0 + 22 - y) * (C.y0 + 22 - y)) / 44) : 0;
    const stern = y > C.y1 - 8 ? Math.round((y - (C.y1 - 8)) / 2) : 0;
    const half = C.half - bow - stern;
    for (let x = -half; x <= half; x++) {
      const u = x / (half + 0.5);
      const edge = Math.abs(x) >= half - 1;
      const n = norm3(u * 0.8, y === C.y0 ? -0.8 : 0, Math.sqrt(Math.max(0, 1 - u * u)) + 0.25);
      // Bulwarks in steel, deck plating in Union ochre with plate seams.
      const ramp = edge || Math.abs(x) >= half - 3 ? 'steel' : 'industrial-ochre';
      let off = 0;
      if (ramp === 'industrial-ochre' && ((y - C.y0) % 16 === 0 || (x + 30) % 12 === 0)) off = -1;
      if (ramp === 'industrial-ochre' && hash(Math.floor((x + 30) / 12), Math.floor((y - C.y0) / 16), 7) < 0.2) off = off - 1;
      set(x, y, ramp, n, off);
    }
  }
  // Hatch covers fore and aft of the hold: steel, ridged.
  for (const [y0, y1] of [[-200, -168], [-160, -128], [-120, -100], [100, 140]] as const) {
    plate(-18, y0, 18, y1, 'steel', 0, 0);
    for (let y = y0 + 3; y < y1; y += 4) line(-16, y, 16, y, 'steel', null, FLAT, -1);
  }
  // The open hold: the market. Dark floor, stalls under awnings in every colour, lamp strings painted across.
  for (let y = H.y0; y <= H.y1; y++) for (let x = -H.half; x <= H.half; x++) set(x, y, 'space-navy', FLAT, 0, ['space-navy', y === H.y0 || Math.abs(x) === H.half ? 0 : 1]);
  const awnings = ['hazard-red', 'coolant-teal', 'klykk-brass', 'vela-alloy', 'pelagi-coral', 'industrial-ochre', 'ragline-rust', 'helix-gunmetal'];
  let k = 0;
  for (let y = H.y0 + 4; y + 8 <= H.y1 - 2; y += 12) {
    for (const x0 of [-H.half + 2, 3]) {
      const ramp = awnings[k++ % awnings.length]!;
      const w = 15 + (k % 3);
      plate(x0, y, Math.min(H.half - 2, x0 + w), y + 7, ramp);
      // Striped awnings on some.
      if (k % 2 === 0) for (let x = x0 + 1; x < Math.min(H.half - 2, x0 + w); x += 3) line(x, y + 1, x, y + 6, ramp, null, FLAT, -1);
    }
  }
  // Lamp strings across the hold: sagging lines with warm bulbs.
  for (let s = 0; s < 6; s++) {
    const y = H.y0 + 10 + s * 30;
    for (let x = -H.half + 1; x <= H.half - 1; x++) {
      const sag = Math.round(3 * Math.sin(((x + H.half) / (2 * H.half)) * Math.PI));
      const yy = y + sag + (s % 2 === 0 ? 0 : 1);
      if (yy > H.y1 - 1) continue;
      if ((x + s) % 5 === 0) glow(x, yy, 'industrial-ochre', 4);
      else set(x, yy, 'space-navy', FLAT, 0, ['space-navy', 3]);
    }
  }
  // Humstone cells on the spine: brass frames, violet stones lit from inside (magitech, kept from R5).
  for (const cy of F.cells) {
    plate(-5, cy - 4, 5, cy + 5, 'klykk-brass');
    for (let y = cy - 2; y <= cy + 3; y++) for (let x = -3; x <= 3; x++) glow(x, y, 'magic-violet', Math.abs(x) === 3 || y === cy - 2 || y === cy + 3 ? 2 : (x + y) % 3 === 0 ? 4 : 3);
  }
  // The bridge aft: a steel block with a row of lit windows.
  plate(-20, 150, 20, 190, 'steel', 8, 13);
  plate(-14, 156, 14, 168, 'steel');
  for (let x = -12; x <= 12; x += 3) for (let y = 160; y <= 162; y++) glow(x, y, (x + 30) % 9 === 0 ? 'coolant-teal' : 'industrial-ochre', 3);
  // The mast's foot on the bow.
  ball(F.mast.x + 0.5, F.mast.y + 0.5, 4, 'steel');
  // The hold doors on the flanks, past the ring: hazard frames, the door dark.
  for (const [door, side] of [[F.portHold.door, -1], [F.starboardHold.door, 1]] as const) {
    for (let y = door.y - 26; y <= door.y + 26; y++) {
      for (let x = 0; x <= 4; x++) {
        const px = door.x - side * x;
        if (Math.abs(y - door.y) <= 22 && x <= 2) set(px, y, 'space-navy', FLAT, 0, ['space-navy', 1]);
        else if (Math.floor((px + y + 400) / 3) % 2 === 0) glow(px, y, 'industrial-ochre', 3);
        else glow(px, y, 'space-navy', 1);
      }
    }
  }
  stencil('PORT', -24, F.portHold.door.y - 36, 'industrial-ochre', 4, 0.1);
  stencil('STBD', 9, F.starboardHold.door.y + 32, 'industrial-ochre', 4, 0.1);
  // FREEPORT across the bow, in Compact white.
  stencil('FREEPORT', -15, -232, 'vela-alloy', 4, 0.06);
  // Rust weeping from the scuppers.
  for (let i = 0; i < 18; i++) {
    const y = C.y0 + 30 + i * 28;
    const side = i % 2 === 0 ? -1 : 1;
    for (let d = 0; d < 4; d++) shade(side * (C.half - 3), y + d, -1);
  }
}

function drawBoltOns(): void {
  // The Klykk pod on a brass strut from the ring: a brass hex with an amber eye (its blink is drawn live).
  const pod = F.pod;
  const [sx, sy] = polar(F.ring.outer - 2, 236);
  tube(sx, sy, pod.x, pod.y, 4, 'klykk-brass', 5);
  for (let y = -pod.r; y <= pod.r; y++) {
    for (let x = -pod.r; x <= pod.r; x++) {
      const ax = Math.abs(x);
      if (ax > (pod.r * Math.sqrt(3)) / 2 || ax / Math.sqrt(3) + Math.abs(y) > pod.r) continue;
      const rim = ax > (pod.r * Math.sqrt(3)) / 2 - 2 || ax / Math.sqrt(3) + Math.abs(y) > pod.r - 2;
      set(pod.x + x, pod.y + y, 'klykk-brass', rim ? norm3(x / pod.r, y / pod.r, 0.6) : FLAT, rim ? 0 : (x + y) % 4 === 0 ? -1 : 0);
    }
  }
  for (let y = -2; y <= 1; y++) for (let x = -5; x <= -1; x++) set(pod.x + x, pod.y + y, 'space-navy', FLAT, 0, ['space-navy', 1]);
  // The Glubbi tank: teal glass on a steel cradle, bolted to the carrier's port quarter.
  const t = F.tank;
  plate(t.x - 4, t.y - t.r - 3, t.x + 6, t.y + t.r + 3, 'steel');
  for (let y = -t.r; y <= t.r; y++) {
    for (let x = -t.r; x <= t.r; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5) / t.r;
      if (d > 1) continue;
      if (d > 0.86) set(t.x + x, t.y + y, 'steel', norm3((x / t.r) * 0.9, (y / t.r) * 0.9, 0.5));
      else glow(t.x + x, t.y + y, 'coolant-teal', d > 0.7 ? 2 : (x - y) > 6 && (x - y) < 9 ? 4 : 1);
    }
  }
  // The salvage crane's foot by the scaffold, and its stack of cut sections waiting.
  const [bx, by] = F.crane.base;
  plate(bx - 6, by - 6, bx + 6, by + 6, 'ragline-rust', 4, 21);
  ball(bx + 0.5, by + 0.5, 3, 'steel');
  const [px, py] = polar(F.crane.length, F.crane.from).map((v, i) => v + F.crane.base[i]!) as [number, number];
  const stack = ['helix-gunmetal', 'vela-alloy', 'industrial-ochre', 'pelagi-coral'];
  stack.forEach((ramp, i) => plate(px - 9 + (i % 2), py - 4 + i * 3, px + 8 - (i % 2), py - 2 + i * 3, ramp, 6, 17 + i));
}

function drawYoke(): void {
  // The carrier's towing yoke at the bow: two arms forward and a cross-bar, with bitts for a capital's line.
  const Y = F.yoke;
  for (const side of [-1, 1]) tube(side * (Y.half - 5), Y.y0 + 2, side * (Y.half - 3), Y.y1 + 4, 7, 'steel', 6);
  plate(-Y.half, Y.y1, Y.half, Y.y1 + 6, 'industrial-ochre', 8);
  for (let x = -Y.half; x <= Y.half; x++) if (Math.floor((x + 400) / 3) % 2 === 0) glow(x, Y.y1, 'industrial-ochre', 3);
  for (const x of [-10, 10]) ball(x + 0.5, Y.y1 + 3.5, 2.5, 'steel');
}

function drawBollards(): void {
  // The stern bollards: two pairs of iron posts on a steel apron past the stern.
  const B = F.bollards;
  plate(-B.half + 2, B.y0, B.half - 2, B.y1 - 4, 'steel', 7, 29);
  for (const x of [-B.half + 6, -10, 10, B.half - 6]) ball(x + 0.5, B.y1 - 8.5, 3.2, 'ragline-rust');
  for (let x = -B.half + 2; x <= B.half - 2; x++) if (Math.floor((x + 400) / 3) % 2 === 0) glow(x, B.y1 - 3, 'industrial-ochre', 3);
}

function drawSection(): void {
  // A cut hull section on the hook: Helix gunmetal with a chevron, ragged cut edges, the hook's eye at the pivot.
  for (let y = 3; y <= 13; y++) {
    for (let x = -11; x <= 11; x++) {
      if ((x === -11 || x === 11) && hash(x, y, 5) < 0.5) continue;
      const n = norm3(0, (y - 8) / 8, 0.9);
      set(x, y, 'helix-gunmetal', n, (Math.abs(x) + y) % 7 === 0 ? -1 : 0);
    }
  }
  line(-1, 0, 0, 2, 'steel');
  ball(0.5, 0.5, 1.2, 'steel');
}

function drawDish(): void {
  // The mast dish facing north: a shallow bowl and its feed.
  for (let y = -6; y <= 1; y++) {
    for (let x = -7; x <= 7; x++) {
      const bowl = y >= -1 - Math.round((49 - x * x) / 12) && y <= 1 - Math.round((49 - x * x) / 24);
      if (bowl) set(x, y, 'steel', norm3(x / 8, -0.4, 0.8), Math.abs(x) < 2 ? -1 : 0);
    }
  }
  line(0, -1, 0, -6, 'steel');
  glow(0, -7, 'hazard-red', 3);
}

// ---------------------------------------------------------------- write
const BY = 'Drawn by tools/art/freeport-port.ts (M7-STATION-03); moves in src/render/station-life.ts.';
const emit = (o: Omit<Emit, 'manufacturer' | 'species'>): void => P.emit({ ...o, manufacturer: 'freeport-compact' });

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

drawRing();
drawSpokes();
drawSpars();
drawBoltOns();
drawCarrier();
{
  const [X0, Y0, w, h] = bounds();
  if (w > 544 || h > 544) throw new Error(`the Freeport's body is ${w}x${h}: over the 544 recipe limit`);
  emit({
    id: F.sprite,
    file: 'freeport-port.json',
    description: `The Freeport as a port (M7-STATION-03), Freeport Compact, ${w}x${h} at scale 1, the one station in every colour: the old ore carrier north to south through everything (Union ochre plating over steel bulwarks, hatch covers, a bridge aft with lit windows, the mast's foot on the bow, three humstone cells on the spine, hazard-framed hold doors on its flanks with PORT and STBD, FREEPORT on the bow); its open ore hold is the market, stalls under awnings in every colour and strings of lamps across it; round it a ring welded from other people's hull sections (Klykk brass ribs in threes, Vela white with a teal stripe, Union ochre with hazard ends, plain steel, Ragline rust patched and riveted, Helix gunmetal chevrons, a lumpy Pelagi coral piece), uneven in radius, one stretch open scaffolding; truss spokes to the carrier; twelve spars at uneven angles and lengths, each numbered in its section's colours with a collar at the tip, and Spar 4 an empty bracket with a painted 4; a Glubbi tank of teal glass on the port quarter; a Klykk pod on a brass strut; the salvage crane's foot and its stack of cut sections by the scaffold. Lit from the upper left. ${BY}`,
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
  drawYoke();
  const [X0, Y0, w, h] = bounds();
  emit({ id: `${F.sprite}.yoke`, file: 'freeport-port.yoke.json', description: `The Freeport's towing yoke (M7-STATION-03): the old carrier's bow yoke, two steel arms and an ochre cross-bar with bitts, where a capital lies nose-on. Shown past the body at the bow; pivot at the bow's centre. ${BY}`, x0: X0, y0: Y0, w, h, pivot: [-X0, -Y0 + F.yoke.y0], outline: true });
}
{
  P.reset();
  drawBollards();
  const [X0, Y0, w, h] = bounds();
  emit({ id: `${F.sprite}.bollards`, file: 'freeport-port.bollards.json', description: `The Freeport's stern bollards (M7-STATION-03): a steel apron past the carrier's stern with four rust-red bollards and a hazard edge, where a capital lies nose-on. Shown past the body at the stern; pivot at the stern's centre. ${BY}`, x0: X0, y0: Y0, w, h, pivot: [-X0, -Y0 + F.bollards.y0], outline: true });
}
{
  P.reset();
  drawSection();
  emit({ id: `${F.sprite}.section`, file: 'freeport-port.section.json', description: `A cut hull section on the salvage crane's hook (M7-STATION-03): Helix gunmetal with ragged cut edges, swung into the scaffold gap. Pivot at the hook. ${BY}`, x0: -13, y0: -2, w: 27, h: 17, pivot: [13, 2], outline: true });
}
{
  P.reset();
  drawDish();
  emit({ id: `${F.sprite}.dish`, file: 'freeport-port.dish.json', description: `The Freeport mast's dish (M7-STATION-03): a shallow steel bowl and its feed with a red tip, facing north; it turns to each gate in turn. Pivot at the mast. ${BY}`, x0: -9, y0: -9, w: 19, h: 12, pivot: [9, 9], outline: true });
}
void get;
void sparBerth;
