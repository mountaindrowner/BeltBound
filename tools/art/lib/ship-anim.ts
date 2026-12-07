import type { LampBlink, RegistryAnim, RegistryPose } from '../../../src/render/asset-registry.ts';
import type { AnimFamily, AnimFile, AnimPart, Travel } from './anim-schema.ts';
import type { Loadout } from './composite.ts';
import type { Palette } from './palette.ts';
import { Raster } from './raster.ts';
import { expandRows, rasterizeRecipe, recipeMagitech, type Anchor, type SpriteRecipe } from './sprite-recipe.ts';
import { applyPaint } from './magitech.ts';

/**
 * Ship part animation (M6-SHIP-ANIM-01): pre-rendered pose frames built from the tracked recipes.
 *
 * Every hull gets its maker family's generic set (art/recipes/ship-anim.json): the nozzles at its exhaust anchors
 * move by whole pixels under thrust, braking and docking, may breathe or tick at idle, and one rattles loose at low
 * hull; a running lamp at its emission anchors blinks in the family's rhythm; a hull hit knocks it back a pixel.
 * A hull recipe's `anim` block adds bespoke articulated parts (the Kestrel's thruster arms and tool forks, the
 * Needle's nacelles, the Manta's wingtips and tail, the Lantern's dish) and replaces the generic nozzle wherever a
 * bespoke part already covers that exhaust.
 *
 * A pose moves parts of the recipe's character grid (never the finished pixels): the moved grid is re-shaded and
 * re-outlined by the same rasteriser, kits mounted inside a moved part travel with it, and the frame is cropped to
 * its pixels with its own pivot. No rotation, no resampling: the pixel-art style gate holds for every pose.
 */

/** A part resolved against one hull: rectangle in full-grid pixels, its channels, and how it moves. */
export interface ResolvedPart {
  readonly id: string;
  readonly rect: readonly [number, number, number, number];
  readonly under: boolean;
  readonly stretch: boolean;
  readonly thrust?: Travel | undefined;
  readonly brake?: Travel | undefined;
  readonly dock?: Travel | undefined;
  readonly hit?: Travel | undefined;
  readonly loose?: Travel | undefined;
  readonly idle?: readonly Travel[] | undefined;
}

const CHANNELS = ['thrust', 'brake', 'dock'] as const;

const flip = (t: Travel | undefined): Travel | undefined => (t ? [-t[0] === 0 ? 0 : -t[0], t[1]] : undefined);

export function familyOf(hull: SpriteRecipe, file: AnimFile): { id: string; family: AnimFamily } {
  const id = hull.manufacturer && file.families[hull.manufacturer] ? hull.manufacturer : file.fallback;
  return { id, family: file.families[id]! };
}

/** The parts that animate on this hull: its bespoke parts (and their mirrors), then a generic nozzle per uncovered exhaust. */
export function resolveParts(hull: SpriteRecipe, family: AnimFamily): ResolvedPart[] {
  const [w] = hull.size;
  const parts: ResolvedPart[] = [];
  for (const p of hull.anim?.parts ?? []) {
    parts.push(fromBespoke(p, p.id, p.rect));
    if (p.mirror) {
      const [x, y, rw, rh] = p.rect;
      parts.push({ ...fromBespoke(p, `${p.id}-mirror`, [w - x - rw, y, rw, rh]), thrust: flip(p.thrust), brake: flip(p.brake), dock: flip(p.dock), hit: flip(p.hit), loose: undefined, idle: p.idle?.map((t) => flip(t)!) });
    }
  }
  const inside = (gx: number, gy: number): boolean => parts.some((p) => gx >= p.rect[0] && gx <= p.rect[0] + p.rect[2] && gy >= p.rect[1] && gy <= p.rect[1] + p.rect[3]);
  const n = family.nozzle;
  // One broken thing rattles: a bespoke loose part if the hull has one, else its first nozzle.
  let first = !parts.some((p) => p.loose);
  for (const a of hull.anchors.filter((x) => x.type === 'exhaust')) {
    const gx = hull.pivot[0] + a.x;
    const gy = hull.pivot[1] + a.y;
    if (inside(gx, gy)) continue;
    parts.push({
      id: `nozzle-${a.id}`,
      rect: [gx - n.halfWidth, gy - n.depth, n.halfWidth * 2, n.depth],
      under: n.under,
      stretch: n.stretch,
      thrust: n.thrust,
      brake: n.brake,
      dock: n.dock,
      hit: n.hit,
      loose: first ? n.loose : undefined,
      idle: n.idle,
    });
    first = false;
  }
  return parts;
}

function fromBespoke(p: AnimPart, id: string, rect: readonly [number, number, number, number]): ResolvedPart {
  return { id, rect, under: p.under ?? false, stretch: p.stretch ?? false, thrust: p.thrust, brake: p.brake, dock: p.dock, hit: p.hit, loose: p.loose, idle: p.idle };
}

/** Pose name -> per-part offsets, by channel. A channel of travel n gives n steps (`thrust-1` .. `thrust-n`). */
export function planPoses(parts: readonly ResolvedPart[]): { name: string; offsets: Map<string, Travel> }[] {
  const out: { name: string; offsets: Map<string, Travel> }[] = [];
  const steps = (t: Travel | undefined): number => (t ? Math.max(Math.abs(t[0]), Math.abs(t[1])) : 0);
  const part = (t: Travel, k: number, n: number): Travel => [Math.sign(t[0]) * Math.round((Math.abs(t[0]) * k) / n), Math.sign(t[1]) * Math.round((Math.abs(t[1]) * k) / n)];
  for (const c of CHANNELS) {
    const n = Math.max(0, ...parts.map((p) => steps(p[c])));
    for (let k = 1; k <= n; k++) out.push({ name: `${c}-${k}`, offsets: new Map(parts.flatMap((p) => (p[c] ? [[p.id, part(p[c]!, k, n)] as const] : []))) });
  }
  for (const c of ['hit', 'loose'] as const) {
    if (parts.some((p) => p[c])) out.push({ name: c, offsets: new Map(parts.flatMap((p) => (p[c] ? [[p.id, p[c]!] as const] : []))) });
  }
  const cycle = parts.reduce((l, p) => (p.idle ? lcm(l, p.idle.length) : l), 1);
  if (cycle > 1) {
    for (let k = 0; k < Math.min(cycle, 8); k++) out.push({ name: `idle-${k}`, offsets: new Map(parts.flatMap((p) => (p.idle ? [[p.id, p.idle[k % p.idle.length]!] as const] : []))) });
  }
  return out;
}

function lcm(a: number, b: number): number {
  const gcd = (x: number, y: number): number => (y === 0 ? x : gcd(y, x % y));
  return (a * b) / gcd(a, b);
}

/** A rendered pose: cropped raster, pivot inside it, and the moved parts as pivot-relative rectangles. */
export interface PoseRaster {
  readonly raster: Raster;
  readonly pivot: readonly [number, number];
  readonly shifts: [number, number, number, number, number, number][];
}

/**
 * Render a hull (with its loadout's kits, if any) with parts moved by `offsets`. Parts move in the character grid,
 * so shading and outline are recomputed; kits whose mount anchor is inside a moved part move with it.
 */
export function renderPose(hull: SpriteRecipe, loadout: Loadout | null, recipes: ReadonlyMap<string, SpriteRecipe>, palette: Palette, parts: readonly ResolvedPart[], offsets: ReadonlyMap<string, Travel>): PoseRaster {
  const [w, h] = hull.size;
  const grid = expandRows(hull);
  const moving = parts.filter((p) => {
    const o = offsets.get(p.id);
    return o !== undefined && (o[0] !== 0 || o[1] !== 0);
  });
  const pad = 1 + Math.max(0, ...moving.map((p) => Math.max(Math.abs(offsets.get(p.id)![0]), Math.abs(offsets.get(p.id)![1]))));
  const W = w + pad * 2;
  const H = h + pad * 2;
  const out: string[][] = Array.from({ length: H }, () => Array<string>(W).fill('.'));
  // Which moving part owns each cell (first listed wins where rectangles overlap).
  const owner = new Int16Array(w * h).fill(-1);
  moving.forEach((p, i) => {
    const [rx, ry, rw, rh] = p.rect;
    for (let y = Math.max(0, ry); y < Math.min(h, ry + rh); y++) {
      for (let x = Math.max(0, rx); x < Math.min(w, rx + rw); x++) if (grid[y]![x] !== '.' && owner[y * w + x] === -1) owner[y * w + x] = i;
    }
  });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (owner[y * w + x] === -1) out[y + pad]![x + pad] = grid[y]![x]!;
  // Parts that slide under first (the body keeps its pixels), then the parts that ride over it.
  const order = [...moving.entries()].sort(([, a], [, b]) => Number(b.under) - Number(a.under));
  for (const [i, p] of order) {
    const [dx, dy] = offsets.get(p.id)!;
    const placed = new Set<number>();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (owner[y * w + x] !== i) continue;
        const tx = x + dx + pad;
        const ty = y + dy + pad;
        if (p.under && out[ty]![tx] !== '.') continue;
        out[ty]![tx] = grid[y]![x]!;
        placed.add(ty * W + tx);
      }
    }
    if (!p.stretch) continue;
    // Stretch: a cell the part left empty takes the part's own pixel just behind it in the direction of travel.
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    const reach = Math.max(Math.abs(dx), Math.abs(dy));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (owner[y * w + x] !== i || out[y + pad]![x + pad] !== '.') continue;
        for (let k = 1; k <= reach; k++) {
          const cx = x + pad + sx * k;
          const cy = y + pad + sy * k;
          if (placed.has(cy * W + cx)) {
            out[y + pad]![x + pad] = out[cy]![cx]!;
            break;
          }
        }
      }
    }
  }
  const plain: SpriteRecipe = { ...hull };
  delete plain.magitech;
  const posed: SpriteRecipe = { ...plain, mirror: false, size: [W, H], pivot: [hull.pivot[0] + pad, hull.pivot[1] + pad], rows: out.map((r) => r.join('')) };
  const hullRaster = rasterizeRecipe(posed, palette);
  // The Magitech layer (R2) rides with the cell it was painted on: a static cell stays, a moving part's cell travels
  // with the part, and a cell another part now covers keeps that part's pixel.
  if (hull.magitech) {
    applyPaint(hullRaster, recipeMagitech(hull, palette).paint, w, 0, 0, (x, y) => {
      const i = owner[y * w + x]!;
      const [dx, dy] = i < 0 ? [0, 0] : offsets.get(moving[i]!.id)!;
      const tx = x + dx + pad;
      const ty = y + dy + pad;
      return out[ty]?.[tx] === grid[y]![x] ? [tx, ty] : null;
    });
  }
  const shiftAt = (ax: number, ay: number): Travel => {
    for (const p of moving) {
      const [rx, ry, rw, rh] = p.rect;
      const gx = hull.pivot[0] + ax;
      const gy = hull.pivot[1] + ay;
      if (gx >= rx && gx <= rx + rw && gy >= ry && gy <= ry + rh) return offsets.get(p.id)!;
    }
    return [0, 0];
  };

  // Kits, as composeLoadout places them, plus their part's travel.
  const layers = (loadout?.mounts ?? [])
    .map((m) => {
      const anchor = hull.anchors.find((a) => a.id === m.anchor)!;
      const kit = recipes.get(m.kit)!;
      const [sx, sy] = shiftAt(anchor.x, anchor.y);
      return { anchor, raster: rasterizeRecipe(kit, palette), x: posed.pivot[0] + anchor.x + sx - kit.pivot[0], y: posed.pivot[1] + anchor.y + sy - kit.pivot[1] };
    })
    .sort((a, b) => a.anchor.layer - b.anchor.layer || a.anchor.id.localeCompare(b.anchor.id));
  let minX = 0;
  let minY = 0;
  let maxX = W;
  let maxY = H;
  for (const l of layers) {
    minX = Math.min(minX, l.x);
    minY = Math.min(minY, l.y);
    maxX = Math.max(maxX, l.x + l.raster.width);
    maxY = Math.max(maxY, l.y + l.raster.height);
  }
  const full = new Raster(maxX - minX, maxY - minY);
  full.blit(hullRaster, -minX, -minY);
  for (const l of layers) full.blit(l.raster, l.x - minX, l.y - minY);
  const pivot: [number, number] = [posed.pivot[0] - minX, posed.pivot[1] - minY];
  const cropped = crop(full);
  return {
    raster: cropped.raster,
    pivot: [pivot[0] - cropped.x, pivot[1] - cropped.y],
    shifts: moving.map((p) => {
      const [dx, dy] = offsets.get(p.id)!;
      return [p.rect[0] - hull.pivot[0], p.rect[1] - hull.pivot[1], p.rect[2], p.rect[3], dx, dy];
    }),
  };
}

/** Crop to the opaque pixels (keeps a 1 px empty frame when empty). */
export function crop(r: Raster): { raster: Raster; x: number; y: number } {
  let x0 = r.width;
  let y0 = r.height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < r.height; y++) {
    for (let x = 0; x < r.width; x++) {
      if (r.alpha(x, y) === 0) continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  if (x1 < 0) return { raster: new Raster(1, 1), x: 0, y: 0 };
  const out = new Raster(x1 - x0 + 1, y1 - y0 + 1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (r.alpha(x, y) !== 0) out.set(x - x0, y - y0, r.get(x, y));
  return { raster: out, x: x0, y: y0 };
}

const hexOf = (c: readonly number[]): string => '#' + c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();

/**
 * Every pose of one ship sprite. Poses that come out pixel-identical to the rest frame or to an earlier pose share
 * that frame. Returns the registry block and the new frames (`<sprite>@<pose>`) to pack into the pose atlas.
 */
export function buildShipAnim(
  spriteId: string,
  hull: SpriteRecipe,
  loadout: Loadout | null,
  base: { raster: Raster; pivot: readonly [number, number]; anchors: readonly Anchor[] },
  recipes: ReadonlyMap<string, SpriteRecipe>,
  palette: Palette,
  file: AnimFile,
): { anim: RegistryAnim; frames: Map<string, Raster> } {
  const { id: familyId, family } = familyOf(hull, file);
  const parts = resolveParts(hull, family);
  const plan = planPoses(parts);
  const rest = crop(base.raster).raster.hash();
  const byHash = new Map<string, string>([[rest, 'rest']]);
  const frames = new Map<string, Raster>();
  const poses: Record<string, RegistryPose> = {};
  const nameOf = new Map<string, string>();
  for (const step of plan) {
    const pose = renderPose(hull, loadout, recipes, palette, parts, step.offsets);
    const hash = pose.raster.hash();
    const same = byHash.get(hash);
    if (same !== undefined) {
      nameOf.set(step.name, same);
      continue;
    }
    const frame = `${spriteId}@${step.name}`;
    byHash.set(hash, step.name);
    nameOf.set(step.name, step.name);
    frames.set(frame, pose.raster);
    poses[step.name] = { frame, size: [pose.raster.width, pose.raster.height], pivot: pose.pivot, shifts: pose.shifts };
  }
  const list = (prefix: string): string[] => plan.filter((p) => p.name.startsWith(`${prefix}-`)).map((p) => nameOf.get(p.name)!);
  const single = (name: string): string | null => {
    const n = nameOf.get(name);
    return n === undefined || n === 'rest' ? null : n;
  };
  const idle = list('idle');
  const [ramp, tone] = family.lamp;
  const blink: LampBlink = hull.anim?.blink ?? family.blink;
  const anim: RegistryAnim = {
    family: familyId,
    bespoke: (hull.anim?.parts.length ?? 0) > 0,
    poses,
    thrust: list('thrust'),
    brake: list('brake'),
    dock: list('dock'),
    hit: single('hit'),
    loose: single('loose'),
    idle: idle.some((p) => p !== 'rest') ? { poses: idle, stepMs: hull.anim?.idleMs ?? family.idleMs } : null,
    lamp: { colour: hexOf(palette.colour(ramp, tone)), blink, periodMs: hull.anim?.blinkMs ?? family.blinkMs, points: base.anchors.filter((a) => a.type === 'emission').map((a) => [a.x, a.y] as const) },
    recoil: family.recoil,
  };
  return { anim, frames };
}
