/**
 * node tools/qa/m7-roster-vow-sheet.ts [out-dir]   (requires a prior `npm run art:compile`)
 *
 * M7-ROSTER-02-VOW evidence, offline: the Vow's own moves as labelled strips, flown by the same pure rules the game runs
 * (src/render/ship-life.ts: createLife, stepLife, composeLife) from the compiled atlas (public/assets/registry.json and
 * life.png, read as the game reads them). Writes to docs/testing/evidence/m7-roster-vow/ (or `out-dir`):
 * - `vow-signature-1x.png` and `vow-signature-4x.png`: five labelled rows: steering with the arms (a right turn shown
 *   at each new notch, one arm then the other, then a left turn held and straight again), the hard brake (both arms
 *   ratchet forward; the plume markers go out), the fight (the trident lifts and points at a threat ahead, right and
 *   left: a marker shows where the threat is), mining (the tines open and close, the centre tine jabs) and the idle
 *   count in thirds (port, centre, starboard tine);
 * - `vow-steering-4x.png`: the steering row alone, bigger, for the report;
 * - `vow-review.png`: the hull at rest at 1x and 4x, and at 4x with its anchors marked;
 * - `vow-signature.txt`: each frame's pixel moves per part, and checks: every frame palette-only with hard alpha, the
 *   arms answer the turn (both pods toward the outside of the turn), the brake (both pods forward) and the trident the
 *   threat's side.
 * Under thrust a short plume marker is drawn straight back from each pod's exhaust anchor, moved with the pod (a marker,
 * not the game's plume), so the off-centre thrust shows against the faint centre line. Read-only apart from the out-dir.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { AssetRegistry, RegistrySprite } from '../../src/render/asset-registry.ts';
import { composeLife, createLife, lifePixelShift, stepLife, type LifeCues, type LifeInput, type LifeLayer, type LifeState } from '../../src/render/ship-life.ts';
import { Palette } from '../art/lib/palette.ts';
import { drawText } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const ASSETS = join(ROOT, 'public/assets');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-roster-vow'));
mkdirSync(OUT, { recursive: true });

const ID = 'hull.klykk.vow';
const registry = JSON.parse(readFileSync(join(ASSETS, 'registry.json'), 'utf8')) as AssetRegistry;
const meta = registry.sprites[ID] as RegistrySprite;
if (!meta?.life) throw new Error(`${ID} has no ship life in the registry: run npm run art:compile`);
const lifeAtlas = Raster.fromPng(readFileSync(join(ASSETS, registry.life!.image)));
const lifeFrames = (JSON.parse(readFileSync(join(ASSETS, registry.life!.data), 'utf8')) as { frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }> }).frames;
const lightAtlas = Raster.fromPng(readFileSync(join(ASSETS, registry.life!.light)));
const palette = Palette.load(join(ROOT, 'art/style/palette.json'));
const allowed = palette.allColours();
const BACKDROP = palette.colour('space-navy', 0);
const PANEL = palette.colour('space-navy', 1);
const LABEL = palette.colour('steel', 3);
const AXIS = palette.colour('space-navy', 2);
const THREAT = palette.colour('hazard-red', 3);
/** The plume marker's tones, throat first. */
const PLUME: readonly Rgba[] = [palette.colour('exhaust', 3), palette.colour('exhaust', 2), palette.colour('exhaust', 1), palette.colour('exhaust', 0)];
const DT = 1000 / 60;
const NC = 5;
const MARGIN = 14;

function crop(atlas: Raster, f: { x: number; y: number; w: number; h: number }): Uint8Array {
  const out = new Uint8Array(f.w * f.h * 4);
  for (let y = 0; y < f.h; y++) out.set(atlas.data.subarray(((f.y + y) * atlas.width + f.x) * 4, ((f.y + y) * atlas.width + f.x + f.w) * 4), y * f.w * 4);
  return out;
}
const layers: LifeLayer[] = meta.life.parts.map((part) => ({ part, colour: crop(lifeAtlas, lifeFrames[part.frame]!.frame), light: crop(lightAtlas, lifeFrames[part.frame]!.frame) }));
const partIndex = (id: string): number => meta.life!.parts.findIndex((p) => p.id === id);
const anchor = (id: string): { x: number; y: number } => meta.anchors.find((a) => a.id === id)!;

/** One beat of flight: held stick, a turn rate (rad/s, + clockwise), acceleration, held cues. */
interface Beat {
  readonly throttle?: number;
  readonly braking?: boolean;
  readonly turn?: number;
  readonly accel?: number;
  readonly cues?: LifeCues;
  /** The threat's bearing off the nose (radians, + right), or none. */
  readonly threat?: number;
}

class Flight {
  readonly life: LifeState = createLife(meta.life!);
  heading = 0;
  speed = 0;
  beat: Beat = {};
  fly(ms: number, beat: Beat): void {
    this.beat = beat;
    for (let t = 0; t < ms - 1e-6; t += DT) {
      this.heading += ((beat.turn ?? 0) * DT) / 1000;
      this.speed = Math.max(0, this.speed + ((beat.accel ?? 0) * DT) / 1000);
      const fx = Math.sin(this.heading);
      const fy = -Math.cos(this.heading);
      // The threat's world angle as the scene measures it (atan2: 0 is east).
      const aimAt = beat.threat === undefined ? null : this.heading + beat.threat - Math.PI / 2;
      const input: LifeInput = {
        throttle: beat.throttle ?? 0,
        braking: beat.braking ?? false,
        vx: fx * this.speed,
        vy: fy * this.speed,
        heading: this.heading,
        dock: 0,
        stage: 0,
        dead: false,
        hitFrom: null,
        shotAt: null,
        boost: false,
        dtMs: DT,
        seed: 7,
        reducedMotion: false,
        speedShare: Math.min(1, this.speed / 128),
        aimAt,
        ...beat.cues,
      };
      stepLife(this.life, input);
    }
  }
}

interface Frame {
  readonly label: string;
  readonly raster: Raster;
  readonly moves: string;
  readonly shown: Int8Array;
}

const movesOf = (shown: Int8Array): string => {
  const moved = meta
    .life!.parts.map((p, i) => ({ p, v: [...shown.subarray(i * NC, i * NC + NC)] }))
    .filter((x) => x.v.some((n) => n !== 0))
    .map(({ p, v }) => `${p.id} ${['dx', 'dy', 'lean', 'sweep', 'flare'].map((k, j) => (v[j] ? `${k}${v[j]! > 0 ? '+' : ''}${v[j]}` : '')).filter(Boolean).join(' ')}`);
  return moved.length === 0 ? 'rest' : moved.join('; ');
};

/** The pose, its centre line, its plume markers and the threat marker, at game size. */
function frame(f: Flight, label: string): Frame {
  const life = meta.life!;
  const pad = life.pad;
  const w = meta.size[0] + pad * 2;
  const h = meta.size[1] + pad * 2;
  const colour = new Uint8Array(w * h * 4);
  const light = new Uint8Array(w * h * 4);
  composeLife(layers, meta.size, pad, f.life.shown, colour, light, null, null, f.life.rig);
  const pose = new Raster(w, h);
  pose.data.set(colour);
  const r = new Raster(w + MARGIN * 2, h + MARGIN * 2);
  const ox = MARGIN + pad + meta.pivot[0];
  const oy = MARGIN + pad + meta.pivot[1];
  // The centre line, faint, so the off-centre thrust reads.
  for (let y = 0; y < r.height; y += 2) r.set(ox - 1, y, AXIS);
  r.blit(pose, MARGIN, MARGIN);
  const podOf = (x: number): number => partIndex(x < 0 ? 'podL' : 'podR');
  const thrust = (f.beat.throttle ?? 0) > 0.05;
  for (const id of ['exhaust-left', 'exhaust-right']) {
    const a = anchor(id);
    const n = podOf(a.x);
    const s = lifePixelShift(f.life, n, a.x + meta.pivot[0], a.y + meta.pivot[1]);
    if (thrust && f.beat.braking !== true) for (let k = 0; k < 7; k++) for (const dx of [-2, -1, 0, 1]) r.set(ox + a.x + s.dx + dx, oy + a.y + s.dy + k, PLUME[Math.min(3, Math.floor(k / 2) + (Math.abs(dx + 0.5) > 1 ? 1 : 0))]!);
  }
  if (f.beat.threat !== undefined) {
    // The threat marker: a small cross where the threat lies, at the panel's edge.
    const tx = Math.round(ox + Math.sin(f.beat.threat) * 44);
    const ty = Math.round(oy - 20 - Math.cos(f.beat.threat) * 30);
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]] as const) r.set(Math.max(0, Math.min(r.width - 1, tx + dx)), Math.max(0, ty + dy), THREAT);
  }
  return { label, raster: r, moves: movesOf(f.life.shown), shown: f.life.shown.slice() };
}

const rows: { title: string; frames: Frame[] }[] = [];
const log: string[] = [`${ID}: ${meta.life.parts.length} parts (${meta.life.parts.map((p) => p.id).join(', ')}), pad ${meta.life.pad} px`];

// 1. Steering with the arms: a right turn held, frame by frame until each new notch shows, then a left turn held.
{
  const f = new Flight();
  const frames: Frame[] = [];
  f.fly(600, { throttle: 0.6, accel: 30 });
  frames.push(frame(f, 'straight'));
  const pose = (): string => ['podL', 'podR'].map((id) => f.life.shown[partIndex(id) * NC]).join(',');
  let last = pose();
  for (let t = 0; t < 2500 && frames.length < 7; t += DT) {
    f.fly(DT, { throttle: 0.6, turn: 1.6 });
    if (pose() !== last) {
      last = pose();
      frames.push(frame(f, `right notch ${frames.length}`));
    }
  }
  f.fly(1500, { throttle: 0.6, turn: -1.6 });
  frames.push(frame(f, 'left turn held'));
  f.fly(1500, { throttle: 0.6 });
  frames.push(frame(f, 'straight again'));
  rows.push({ title: 'STEERING - THE ARMS SWING TO THE OUTSIDE OF THE TURN ONE NOTCH AT A TIME', frames });
}
// 2. The hard brake.
{
  const f = new Flight();
  const frames: Frame[] = [];
  f.fly(900, { throttle: 1, accel: 120 });
  frames.push(frame(f, 'full thrust'));
  f.fly(150, { braking: true, accel: -160 });
  frames.push(frame(f, 'brake 1'));
  f.fly(600, { braking: true, accel: -160 });
  frames.push(frame(f, 'brake held'));
  f.fly(900, {});
  frames.push(frame(f, 'coasting'));
  rows.push({ title: 'HARD BRAKE - BOTH ARMS RATCHET FORWARD', frames });
}
// 3. The fight.
{
  const f = new Flight();
  const frames: Frame[] = [];
  f.fly(1500, { cues: { combat: true }, threat: 0 });
  frames.push(frame(f, 'threat ahead'));
  f.fly(900, { cues: { combat: true }, threat: Math.PI / 3 });
  frames.push(frame(f, 'threat right'));
  f.fly(900, { cues: { combat: true }, threat: -Math.PI / 3 });
  frames.push(frame(f, 'threat left'));
  f.fly(2000, {});
  frames.push(frame(f, 'stood down'));
  rows.push({ title: 'FIGHT - THE TRIDENT LIFTS AND POINTS AT THE THREAT - THE RED MARK', frames });
}
// 4. Mining.
{
  const f = new Flight();
  const frames: Frame[] = [];
  f.fly(1500, { cues: { mining: true } });
  // Step through one pulse (700 ms) and keep its open and closed frames.
  let open: Frame | null = null;
  let shut: Frame | null = null;
  for (let t = 0; t < 1400 && (open === null || shut === null); t += DT) {
    f.fly(DT, { cues: { mining: true } });
    const l = f.life.shown[partIndex('tineL') * NC]!;
    if (l < 0 && open === null) open = frame(f, 'tines open');
    if (l > 0 && shut === null) shut = frame(f, 'tines shut');
  }
  frames.push(open!, shut!);
  f.fly(2000, {});
  frames.push(frame(f, 'beam off'));
  rows.push({ title: 'MINING - THE TINES OPEN AND CLOSE ON THE ROCK AND THE CENTRE TINE JABS', frames });
}
// 5. The idle count in thirds.
{
  const f = new Flight();
  const frames: Frame[] = [];
  f.fly(3000, {});
  const seen = new Set<string>();
  for (let t = 0; t < 2400 && frames.length < 3; t += DT) {
    f.fly(DT, {});
    const ups = ['tineL', 'tineC', 'tineR'].filter((id) => f.life.shown[partIndex(id) * NC + 1]! < 0);
    const lead = ups.length === 1 ? ups[0]! : null;
    if (lead !== null && !seen.has(lead)) {
      seen.add(lead);
      frames.push(frame(f, `count ${seen.size}: ${lead.slice(4) === 'L' ? 'port' : lead.slice(4) === 'C' ? 'centre' : 'starboard'}`));
    }
  }
  rows.push({ title: 'IDLE - THE THREE TINES TICK IN TURN AND COUNT IN THREES', frames });
}

// Checks.
const problems: string[] = [];
for (const row of rows) {
  for (const fr of row.frames) {
    for (const c of fr.raster.colours()) if (!allowed.has(c)) problems.push(`${fr.label}: colour ${c} is not in the palette`);
    if (fr.raster.hasPartialAlpha()) problems.push(`${fr.label}: partial alpha`);
  }
}
const at = (fr: Frame, id: string, k: number): number => fr.shown[partIndex(id) * NC + k]!;
const steer = rows[0]!.frames;
const held = steer[steer.length - 3]!;
const left = steer[steer.length - 2]!;
// M7-ROSTER-03-VOW: three notches at full lock (two before the redraw).
if (!(at(held, 'podL', 0) === -3 && at(held, 'podR', 0) === -3)) problems.push('a held right turn does not move both pods three notches to the left (the outside of the turn)');
if (!(at(left, 'podL', 0) === 3 && at(left, 'podR', 0) === 3)) problems.push('a held left turn does not move both pods three notches to the right');
if (!(at(held, 'armL', 2) < 0 && at(held, 'armR', 2) < 0)) problems.push('a right turn does not swing both arms');
for (let i = 2; i < steer.length - 2; i++) {
  const step = ['podL', 'podR'].reduce((n, id) => n + Math.abs(at(steer[i]!, id, 0) - at(steer[i - 1]!, id, 0)), 0);
  if (step !== 1) problems.push(`${steer[i]!.label}: the arms moved ${step} notches at once, not one`);
}
const brake = rows[1]!.frames[2]!;
if (!(at(brake, 'podL', 1) < 0 && at(brake, 'podR', 1) < 0)) problems.push('a held brake does not bring both pods forward');
const fight = rows[2]!.frames;
if (!(at(fight[1]!, 'trident', 2) < 0 && at(fight[2]!, 'trident', 2) > 0)) problems.push('the trident does not point to the side of the threat');
if (!(at(fight[0]!, 'trident', 1) < 0)) problems.push('the trident does not lift in a fight');
for (const row of rows) {
  log.push('', row.title);
  for (const fr of row.frames) log.push(`  ${fr.label}: ${fr.moves}`);
}
log.push('', problems.length === 0 ? 'checks: palette and hard alpha in every frame; turn, brake and aim answered by the right parts' : `PROBLEMS:\n  ${problems.join('\n  ')}`);

function onBackdrop(r: Raster, scale: number): Raster {
  const out = new Raster(r.width * scale, r.height * scale);
  out.fill(BACKDROP);
  const big = scale === 1 ? r : r.scaled(scale);
  for (let i = 0; i < big.data.length; i += 4) if (big.data[i + 3] !== 0) out.data.set(big.data.subarray(i, i + 4), i);
  return out;
}

function sheet(list: readonly { title: string; frames: Frame[] }[], scale: number): Raster {
  const cellW = rows[0]!.frames[0]!.raster.width * scale;
  const cellH = rows[0]!.frames[0]!.raster.height * scale;
  const gap = 4;
  const head = 10;
  const foot = 10;
  const cols = Math.max(...list.map((r) => r.frames.length));
  const out = new Raster(gap + cols * (cellW + gap), list.length * (head + cellH + foot) + gap);
  out.fill(PANEL);
  list.forEach((row, ri) => {
    const y0 = ri * (head + cellH + foot) + gap;
    drawText(out, row.title, gap, y0 + 1, LABEL);
    row.frames.forEach((fr, ci) => {
      const x0 = gap + ci * (cellW + gap);
      out.blit(onBackdrop(fr.raster, scale), x0, y0 + head);
      drawText(out, fr.label.toUpperCase(), x0, y0 + head + cellH + 2, LABEL);
    });
  });
  return out;
}

/**
 * The review sheet: the hull at rest (the atlas sprite: the rest pose composes to it exactly) at 1x and 4x, and at 4x
 * with its anchors marked: gun seats red, the tool and beam yellow, engines and exhausts orange, utility spots and
 * the cockpit lamp white.
 */
function review(): Raster {
  const rest = frame(new Flight(), 'rest').raster;
  const marked = onBackdrop(rest, 4);
  const ox = (MARGIN + meta.life!.pad + meta.pivot[0]) * 4;
  const oy = (MARGIN + meta.life!.pad + meta.pivot[1]) * 4;
  const tone: Record<string, Rgba> = { weapon: palette.colour('hazard-red', 3), mining: palette.colour('exhaust', 3), beam: palette.colour('exhaust', 3), engine: palette.colour('exhaust', 1), exhaust: palette.colour('exhaust', 1), utility: palette.colour('steel', 4), light: palette.colour('steel', 4) };
  for (const a of meta.anchors) {
    // Gun seats are kit anchors (type utility) named weapon-N.
    const kind = a.id.startsWith('weapon-') ? 'weapon' : a.type === 'emission' ? 'light' : a.type;
    const c = tone[kind] ?? LABEL;
    const big = kind === 'weapon' || kind === 'mining';
    // A gun or tool seat: a hollow square 10 px across; any other anchor: a solid 4 px square.
    const r = big ? 5 : 2;
    for (let dy = -r; dy < r; dy++) for (let dx = -r; dx < r; dx++) if (!big || dx < -r + 2 || dx >= r - 2 || dy < -r + 2 || dy >= r - 2) marked.set(ox + a.x * 4 + dx, oy + a.y * 4 + dy, c);
  }
  const gap = 4;
  const out = new Raster(gap * 4 + rest.width * 9, rest.height * 4 + 24);
  out.fill(PANEL);
  drawText(out, 'THE VOW - 1X - 4X - 4X WITH ITS ANCHORS - CANDIDATE', gap, 2, LABEL);
  out.blit(onBackdrop(rest, 1), gap, 12);
  out.blit(onBackdrop(rest, 4), gap * 2 + rest.width, 12);
  out.blit(marked, gap * 3 + rest.width * 5, 12);
  drawText(out, 'RED GUNS - YELLOW TOOL AND BEAM - ORANGE ENGINES - WHITE UTILITY AND LAMP', gap * 3 + rest.width * 5, 12 + rest.height * 4 + 3, LABEL);
  return out;
}

writeFileSync(join(OUT, 'vow-review.png'), review().toPng());
writeFileSync(join(OUT, 'vow-signature-1x.png'), sheet(rows, 1).toPng());
writeFileSync(join(OUT, 'vow-signature-4x.png'), sheet(rows, 4).toPng());
writeFileSync(join(OUT, 'vow-steering-4x.png'), sheet([rows[0]!], 4).toPng());
writeFileSync(join(OUT, 'vow-signature.txt'), log.join('\n') + '\n');
console.log(log.join('\n'));
if (problems.length > 0) process.exit(1);
