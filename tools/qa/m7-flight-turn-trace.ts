/**
 * node tools/qa/m7-flight-turn-trace.ts [out-dir]
 *
 * M7-FLIGHT-TURN evidence, offline from the domain sim (no browser, no clock, no randomness):
 * - prints the turn numbers per hull (time to 90° and to 180°, from rest and at cruise, before and after) and writes
 *   them to `<out-dir>/turn-numbers.json`;
 * - draws `<out-dir>/turn-trace.png`: a Kestrel and a Dominion turning 180° at rest and at cruise, before (left) and
 *   after (right). Ghosts of the real hull sprite every 4 ticks, the ship's centre path in cyan, its tail tip in orange,
 *   the start marked white. 1 world unit = 1 px, scaled nearest neighbour (Kestrel 4x, Dominion 2x).
 *
 * "Before" is the same `stepShip` with an instant turn ramp and the pivot at the centre (`turnAcceleration: Infinity`,
 * `pivotAft: 0`), which is the pre-M7-FLIGHT-TURN step exactly (tests/unit/flight-turn.test.ts checks that).
 * Default out-dir: docs/testing/evidence/m7-flight-turn.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { bundledContent } from '../../src/content/bundled.ts';
import { normalizeAngle, stepShip, type FlightInput, type FlightProfile, type ShipState } from '../../src/domain/flight.ts';
import { evaluateFit, flightProfile } from '../../src/domain/stats.ts';
import { buildArt } from '../art/lib/build.ts';
import { drawText } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-flight-turn'));
const content = bundledContent();
const DEG = Math.PI / 180;
const HULLS = ['hull.ragline.gnat', 'hull.union.kestrel', 'hull.vela.needle', 'hull.ragline.jackal', 'hull.union.mule', 'hull.union.titan', 'hull.helix.dominion'];

const after = (hullId: string): FlightProfile => flightProfile(evaluateFit(content, hullId, []));
const before = (hullId: string): FlightProfile => ({ ...after(hullId), turnAcceleration: Infinity, pivotAft: 0 });

/** Stick toward a world heading (0 north, clockwise) at `throttle`. */
const stick = (heading: number, throttle = 1, brake = false): FlightInput => ({ thrust: { x: Math.sin(heading) * throttle, y: -Math.cos(heading) * throttle }, brake });

/** Seconds until the nose is within 1° of `target` (from north, flying north at `speed`), full stick toward it. */
function turnSeconds(profile: FlightProfile, target: number, speed: number): number {
  let s: ShipState = { x: 0, y: 0, vx: 0, vy: -speed, heading: 0, throttle: 0, spin: 0 };
  for (let t = 1; t <= 300; t++) {
    s = stepShip(s, stick(target), profile);
    if (Math.abs(normalizeAngle(s.heading - target)) < DEG) return t / 30;
  }
  return Infinity;
}

/** How far the nose runs past the stick after a let-go at full turn rate (degrees). */
function letGoOvershoot(profile: FlightProfile): number {
  let s: ShipState = { x: 0, y: 0, vx: 0, vy: 0, heading: 0, throttle: 0, spin: profile.turnRate };
  const start = s.heading;
  for (let t = 0; t < 60; t++) s = stepShip(s, { thrust: { x: 0, y: 0 }, brake: true }, profile);
  return (s.heading - start) / DEG;
}

/**
 * A 180° turn at cruise: how far the ship carries on along its old course after the stick goes astern (units), for its
 * centre and for its stern pivot point (`aft` units behind the centre; the same point in both models), and how far the
 * centre swings out to the side (`wide`).
 */
function carry(profile: FlightProfile, aft: number): { centre: number; stern: number; wide: number } {
  let s: ShipState = { x: 0, y: 0, vx: 0, vy: -profile.maxSpeed, heading: 0, throttle: 0, spin: 0 };
  let centre = 0;
  let stern = 0;
  let wide = 0;
  for (let t = 0; t < 300; t++) {
    s = stepShip(s, stick(Math.PI), profile);
    centre = Math.max(centre, -s.y);
    wide = Math.max(wide, Math.abs(s.x));
    // The stern point starts `aft` units behind the centre (y = aft) and is at y + cos(heading) * aft now.
    stern = Math.max(stern, aft - (s.y + Math.cos(s.heading) * aft));
  }
  return { centre: Math.round(centre), stern: Math.round(stern), wide: Math.round(wide) };
}

const rows = HULLS.map((id) => {
  const hull = content.hulls.get(id)!;
  const b = before(id);
  const a = after(id);
  const n = (p: FlightProfile, target: number, speed: number): number => Math.round(turnSeconds(p, target * DEG, speed) * 100) / 100;
  return {
    hull: hull.name,
    lengthPx: hull.turning.lengthPx,
    pivotAftPx: hull.turning.pivotAftPx,
    rampSeconds: Math.round((a.turnRate / a.turnAcceleration) * 1000) / 1000,
    cruise: a.maxSpeed,
    before: { rest90: n(b, 90, 0), rest180: n(b, 180, 0), cruise90: n(b, 90, b.maxSpeed), cruise180: n(b, 180, b.maxSpeed), carry: carry(b, hull.turning.pivotAftPx) },
    after: { rest90: n(a, 90, 0), rest180: n(a, 180, 0), cruise90: n(a, 90, a.maxSpeed), cruise180: n(a, 180, a.maxSpeed), carry: carry(a, hull.turning.pivotAftPx), letGoDeg: Math.round(letGoOvershoot(a) * 10) / 10 },
  };
});
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'turn-numbers.json'), JSON.stringify(rows, null, 2) + '\n');
console.log('hull        len pivot ramp  | before: rest 90/180  cruise 90/180  carry fwd centre/stern, side | after: rest 90/180  cruise 90/180  carry fwd centre/stern, side  let-go');
for (const r of rows) {
  const f = (x: number): string => x.toFixed(2);
  console.log(`${r.hull.padEnd(11)} ${String(r.lengthPx).padStart(3)} ${String(r.pivotAftPx).padStart(5)} ${r.rampSeconds.toFixed(2)}  | ${f(r.before.rest90)}/${f(r.before.rest180)}  ${f(r.before.cruise90)}/${f(r.before.cruise180)}  ${r.before.carry.centre}/${r.before.carry.stern}, ${r.before.carry.wide} | ${f(r.after.rest90)}/${f(r.after.rest180)}  ${f(r.after.cruise90)}/${f(r.after.cruise180)}  ${r.after.carry.centre}/${r.after.carry.stern}, ${r.after.carry.wide}  ${r.after.letGoDeg}°`);
}

// ---- The trace picture ----
const art = buildArt();
const BG: Rgba = [8, 13, 25, 255];
const CENTRE: Rgba = [80, 220, 255, 255];
const TAIL: Rgba = [255, 150, 60, 255];
const WHITE: Rgba = [235, 235, 235, 255];
const GREY: Rgba = [150, 160, 180, 255];

interface Run {
  readonly states: ShipState[];
  /** Ticks until the nose was within half a degree of astern. */
  readonly settled: number;
  readonly tailY: number;
}

/** The ship's tail tip (the art's last opaque row, centre line) in world space. */
const tailOf = (s: ShipState, tailY: number): [number, number] => [s.x - Math.sin(s.heading) * tailY, s.y + Math.cos(s.heading) * tailY];

function fly(profile: FlightProfile, speed: number, atRest: boolean): { states: ShipState[]; settled: number } {
  let s: ShipState = { x: 0, y: 0, vx: 0, vy: -speed, heading: 0, throttle: 0, spin: 0 };
  const out = [s];
  let settled = -1;
  for (let t = 0; t < 240; t++) {
    // At rest: a light touch astern with the brake on (turn in place, as the aim helpers do); at cruise: full stick astern.
    s = stepShip(s, atRest ? stick(Math.PI, 0.1, true) : stick(Math.PI), profile);
    out.push(s);
    if (settled < 0 && Math.abs(normalizeAngle(s.heading - Math.PI)) < 0.5 * DEG) settled = t;
    if (settled >= 0 && t - settled >= 9) break;
  }
  return { states: out, settled: settled + 1 };
}

function sprite(hullId: string): { raster: Raster; pivot: readonly [number, number]; tailY: number } {
  const s = art.sprites.get(content.hulls.get(hullId)!.sprite)!;
  let tail = 0;
  for (let y = 0; y < s.raster.height; y++) for (let x = 0; x < s.raster.width; x++) if (s.raster.alpha(x, y) !== 0) tail = Math.max(tail, y + 1 - s.pivot[1]);
  return { raster: s.raster, pivot: s.pivot, tailY: tail };
}

function line(r: Raster, x0: number, y0: number, x1: number, y1: number, c: Rgba): void {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let i = 0; i <= n; i++) r.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
}

function drawShip(r: Raster, sp: ReturnType<typeof sprite>, s: ShipState, ox: number, oy: number, dim: number): void {
  const reach = Math.ceil(Math.hypot(sp.raster.width, sp.raster.height));
  const cx = s.x + ox;
  const cy = s.y + oy;
  const cos = Math.cos(s.heading);
  const sin = Math.sin(s.heading);
  for (let py = Math.floor(cy - reach); py <= cy + reach; py++) {
    for (let px = Math.floor(cx - reach); px <= cx + reach; px++) {
      const dx = px + 0.5 - cx;
      const dy = py + 0.5 - cy;
      const lx = dx * cos + dy * sin;
      const ly = -dx * sin + dy * cos;
      const c = sp.raster.get(Math.floor(sp.pivot[0] + lx), Math.floor(sp.pivot[1] + ly));
      if (c[3] === 0) continue;
      r.set(px, py, [Math.round(c[0] * dim), Math.round(c[1] * dim), Math.round(c[2] * dim), 255]);
    }
  }
}

function panel(hullId: string, runs: readonly Run[], title: string): Raster[] {
  const sp = sprite(hullId);
  const reach = Math.ceil(Math.hypot(sp.raster.width, sp.raster.height) / 2) + 6;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const run of runs) for (const s of run.states) {
    minX = Math.min(minX, s.x - reach);
    maxX = Math.max(maxX, s.x + reach);
    minY = Math.min(minY, s.y - reach);
    maxY = Math.max(maxY, s.y + reach);
  }
  const w = Math.ceil(maxX - minX);
  const h = Math.ceil(maxY - minY) + 16;
  return runs.map((run, i) => {
    const r = new Raster(w, h);
    r.fill(BG);
    const ox = -minX;
    const oy = -minY + 16;
    run.states.forEach((s, k) => {
      if (k % 4 === 0 || k === run.states.length - 1) drawShip(r, sp, s, ox, oy, k === run.states.length - 1 ? 1 : 0.35);
    });
    for (let k = 1; k < run.states.length; k++) {
      const a = run.states[k - 1]!;
      const b = run.states[k]!;
      const ta = tailOf(a, run.tailY);
      const tb = tailOf(b, run.tailY);
      line(r, ta[0] + ox, ta[1] + oy, tb[0] + ox, tb[1] + oy, TAIL);
      line(r, a.x + ox, a.y + oy, b.x + ox, b.y + oy, CENTRE);
    }
    const s0 = run.states[0]!;
    r.set(Math.round(s0.x + ox), Math.round(s0.y + oy), WHITE);
    const t0 = tailOf(s0, run.tailY);
    r.set(Math.round(t0[0] + ox), Math.round(t0[1] + oy), WHITE);
    drawText(r, title, 2, 2, i === 0 ? GREY : WHITE);
    drawText(r, `${i === 0 ? 'before' : 'after'}: round in ${(run.settled / 30).toFixed(2)}s`, 2, 9, i === 0 ? GREY : WHITE);
    return r;
  });
}

// Each hull's rows at their own whole-number scale (the Kestrel 4x, the Dominion 2x), stacked.
const rowsOut: Raster[] = [];
for (const [id, scale] of [['hull.union.kestrel', 4], ['hull.helix.dominion', 2]] as const) {
  const sp = sprite(id);
  const name = content.hulls.get(id)!.name;
  for (const cruise of [false, true]) {
    const runs = [before(id), after(id)].map((p) => ({ ...fly(p, cruise ? p.maxSpeed : 0, !cruise), tailY: sp.tailY }));
    const [left, right] = panel(id, runs, `${name} 180 ${cruise ? 'at cruise' : 'from rest'}`);
    const row = new Raster(left!.width + right!.width + 3, left!.height);
    row.fill([30, 36, 52, 255]);
    row.blit(left!, 0, 0);
    row.blit(right!, left!.width + 3, 0);
    rowsOut.push(row.scaled(scale));
  }
}
const legend = new Raster(150, 7);
legend.fill([30, 36, 52, 255]);
drawText(legend, 'cyan centre  orange tail tip', 0, 1, WHITE);
rowsOut.push(legend.scaled(4));
const GAP = 8;
const sheet = new Raster(Math.max(...rowsOut.map((r) => r.width)) + GAP * 2, rowsOut.reduce((n, r) => n + r.height + GAP, GAP));
sheet.fill([30, 36, 52, 255]);
let y = GAP;
for (const r of rowsOut) {
  sheet.blit(r, GAP, y);
  y += r.height + GAP;
}
writeFileSync(join(OUT, 'turn-trace.png'), sheet.toPng());
console.log(`wrote ${join(OUT, 'turn-trace.png')} and turn-numbers.json`);
