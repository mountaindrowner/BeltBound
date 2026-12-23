import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ART_ROOT } from './lib/build.ts';
import { FLAT, norm3, Painter, stencil, type Emit } from './lib/port-paint.ts';

/**
 * Draws Red Meridian's small structures (M8-WORLD-RED; docs/design/campaign-ch7-8-2026-12.md §3.4) as station recipes
 * in art/recipes/stations, with the port painter (tools/art/lib/port-paint.ts):
 * - `station.siege-relay`: Line Relay Ninety, the Siege Line's old Union signal relay that the Red Wake now holds: a
 *   cross of four steel arms off an armoured drum, a dish on each arm's end, red picket lamps, a humstone lens in the
 *   drum (the R5 world layer). Also the line relay enemy's sprite.
 * - `station.siege-relay-drive`: the relay's log drive, thrown clear when the relay was last hit: a gunmetal case with
 *   a carry handle, an amber status eye and a broken cable stub.
 * - `station.lantern-pod`: a Charter Ring lifepod with its lantern lit: an ochre capsule, a white hatch ring, a red
 *   lantern at its nose.
 * Seen from above, facing north, lit from the upper left. No randomness, no external input. Candidate art.
 * Usage: node tools/art/red-meridian-structures.ts
 */

const P = new Painter();
const { set, glow, plate, ball, tube, hazard } = P;
const BY = 'Drawn by tools/art/red-meridian-structures.ts (M8-WORLD-RED).';

/** Emit, then add the R5 world layer (a humstone glass) the painter does not write. Union work glints (depth-and-shapes §5). */
function emitWith(o: Emit, glass: { rect: [number, number, number, number]; from: string; clasp: string; note: string }): void {
  P.emit(o);
  const path = join(ART_ROOT, 'recipes/stations', o.file);
  const r = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r)) {
    out[k] = v;
    if (k === 'outline') out.magitech = { magic: 'violet', glint: o.manufacturer === 'union-works', clasp: glass.clasp, note: glass.note, features: [{ kind: 'glass', rect: glass.rect, from: glass.from }] };
  }
  writeFileSync(path, `${JSON.stringify(out, null, 2)}\n`);
}

function drawRelay(): void {
  // Four steel arms in a cross, each ending in a small dish.
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    tube(dx * 8, dy * 8, dx * 24, dy * 24, 5, 'steel', 4);
    ball(dx * 26 + 0.5, dy * 26 + 0.5, 4, 'steel');
    glow(dx * 26, dy * 26, 'space-navy', 1);
  }
  // Short diagonal stays between the arms.
  for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) tube(dx * 6, dy * 6, dx * 14, dy * 14, 3, 'ragline-rust');
  // The armoured drum: rust plate on a steel rim, a red Wake band.
  for (let y = -11; y <= 10; y++) {
    for (let x = -11; x <= 10; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > 11) continue;
      const u = d / 11;
      const n = norm3(((x + 0.5) / 11) * u, ((y + 0.5) / 11) * u, 1);
      set(x, y, d > 9 ? 'steel' : 'ragline-rust', n, d > 5.5 && d < 7 ? -1 : 0);
    }
  }
  for (let x = -9; x <= 8; x++) glow(x, -1, 'hazard-red', 2);
  // The lens plate the humstone sits in.
  plate(-3, -4, 2, 2, 'vela-alloy');
  // Red picket lamps on the arms.
  for (const [x, y] of [[16, 0], [-17, -1], [-1, 16], [0, -17]] as const) glow(x, y, 'hazard-red', 4);
  // 90 on the drum, under the lens.
  stencil('90', -4, 4, 'industrial-ochre', 4);
}

function drawDrive(): void {
  // A gunmetal case with ribs, a handle across the top, an amber eye, a cut cable trailing south.
  plate(0, 3, 15, 13, 'helix-gunmetal', 5);
  plate(4, 0, 11, 2, 'steel', 0, 0, false);
  for (let x = 5; x <= 10; x++) set(x, 1, 'space-navy', FLAT, 0, ['space-navy', 0]);
  glow(12, 5, 'industrial-ochre', 4);
  glow(12, 6, 'industrial-ochre', 3);
  for (const [x, y] of [[7, 14], [7, 15], [8, 16], [8, 17]] as const) set(x, y, 'ragline-rust', FLAT, 0);
  hazard(1, 11, 14, 12, 0.1, ['industrial-ochre', 3], ['space-navy', 1]);
}

function drawPod(): void {
  // An ochre capsule nose north, a white hatch ring, the red lantern at the nose, a stubby thruster aft.
  for (let y = 3; y <= 18; y++) {
    for (let x = 0; x <= 11; x++) {
      const cx = x + 0.5 - 6;
      const cy = y + 0.5 - 11;
      const e = (cx / 6) ** 2 + (cy / 8.5) ** 2;
      if (e > 1) continue;
      set(x, y, 'industrial-ochre', norm3(cx / 6, cy / 9, 1), 0);
    }
  }
  for (let a = 0; a < 360; a += 15) set(Math.floor(6 + Math.cos((a * Math.PI) / 180) * 3), Math.floor(11 + Math.sin((a * Math.PI) / 180) * 3), 'vela-alloy', FLAT, 1);
  plate(4, 19, 7, 20, 'steel', 0, 0, false);
  // The lantern on a short post: red, lit.
  set(5, 2, 'steel', FLAT, 0);
  set(6, 2, 'steel', FLAT, 0);
  for (const [x, y] of [[5, 0], [6, 0], [5, 1], [6, 1]] as const) glow(x, y, 'hazard-red', x === 5 && y === 0 ? 4 : 3);
}

{
  P.reset();
  drawRelay();
  emitWith(
    { id: 'station.siege-relay', file: 'siege-relay.json', description: `Line Relay Ninety (M8-WORLD-RED), the Siege Line's old Union signal relay that the Red Wake now holds: a cross of four steel arms off an armoured rust drum with a red band, a small dish on each arm's end, rust stays between the arms, red picket lamps, 90 stencilled on the drum and a humstone lens in the drum. Also the line relay enemy. ${BY}`, x0: -32, y0: -32, w: 64, h: 64, pivot: [32, 32], outline: true, manufacturer: 'union-works', atlasPage: 1 },
    { rect: [30, 29, 4, 4], from: 'vela-alloy', clasp: 'steel', note: 'Line Relay Ninety: a humstone lens in the drum carries the relay call further than its dishes could alone.' },
  );
}
{
  P.reset();
  drawDrive();
  emitWith(
    { id: 'station.siege-relay-drive', file: 'siege-relay-drive.json', description: `The relay's log drive (M8-WORLD-RED), thrown clear when Line Relay Ninety was last hit: a ribbed gunmetal case with a steel carry handle, an amber status eye, a hazard band and a cut cable trailing south. ${BY}`, x0: -1, y0: -1, w: 18, h: 20, pivot: [9, 10], outline: true, manufacturer: 'union-works', atlasPage: 1 },
    { rect: [3, 5, 2, 2], from: 'helix-gunmetal', clasp: 'steel', note: 'The log drive: a humstone memory cell under its lid keeps the log through a hit.' },
  );
}
{
  P.reset();
  drawPod();
  emitWith(
    { id: 'station.lantern-pod', file: 'lantern-pod.json', description: `A Charter Ring lifepod adrift on Lantern Row (M8-WORLD-RED): an ochre capsule nose north with a white hatch ring, a stubby steel thruster aft and its red lantern lit on a post at the nose. ${BY}`, x0: -1, y0: -1, w: 14, h: 23, pivot: [7, 11], outline: true, manufacturer: 'klykk-mutual', species: 'klykk', atlasPage: 1 },
    { rect: [5, 10, 2, 2], from: 'industrial-ochre', clasp: 'klykk-brass', note: 'A Charter Ring lifepod: a humstone in the hatch keeps the lantern lit when the cells are flat.' },
  );
}
