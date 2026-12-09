import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import type { LifeMove, RegistryLife, RegistryLifePart } from '../../../src/render/asset-registry.ts';
import type { PaletteSlot } from './sprite-light.ts';
import { Raster } from './raster.ts';

/**
 * Ship life (M7-SHIP-LIFE; owner, 2026-12-07 and 2026-12-09: "each part of the ship kind of adjusting a little bit
 * ... the ship's being animated as it moves"). A hull's part manifest (art/recipes/ship-life/<hull>.json) cuts its
 * compiled sprite, and every ship composite built on that hull, into part layers: every opaque pixel goes to exactly
 * one part, what no part takes is the core. Each part carries a hinge and a response profile (how far it lags, leans,
 * sweeps or flares for thrust, braking, turns, slides, boosts, shots, hits, docking, damage and the idle breath).
 *
 * Output: one `life` atlas frame per part of every living sprite (`life.<sprite>.<part>`), its light data cut from the
 * sprite's own light raster so the parts light exactly as the whole hull does, and a `life` block in the sprite's
 * registry entry. The sprite atlas and its frames do not change. The runtime (src/render/ship-life.ts) moves the
 * layers by whole pixels; at rest they compose to the sprite exactly (tests/unit/ship-life.test.ts).
 */

/** A move at full strength in whole pixels: dx, dy (ship space, y toward the stern), lean, sweep, flare. */
const px = z.number().int().min(-3).max(3);
const moveSchema = z.strictObject({ dx: px.optional(), dy: px.optional(), lean: px.optional(), sweep: px.optional(), flare: z.number().int().min(0).max(2).optional() });
type Move = z.infer<typeof moveSchema>;

/** An inclusive box [x0, y0, x1, y1] of the hull's grid; it may reach 8 px past the grid to take kit pixels. */
const box = z.tuple([z.number().int().min(-8), z.number().int().min(-8), z.number().int(), z.number().int()]);
const rectSchema = z.union([box, z.strictObject({ at: box, ramps: z.array(z.string()).min(1) })]);

const partSchema = z.strictObject({
  id: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/),
  note: z.string().min(1),
  rects: z.array(rectSchema).min(1),
  /** Take only pixels of these palette ramps (inside every rect without its own list). */
  ramps: z.array(z.string()).min(1).optional(),
  /** Also take the outline pixels that border this part and nothing else of the hull. */
  outline: z.boolean().optional(),
  /** The id of its mirror image across the hull's centre line (moves mirrored; damage stays on this side). */
  mirror: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/).optional(),
  /** The mirror hears the motion this much later (real ms) and breathes this far out of phase (0..1). */
  mirrorLagMs: z.number().int().min(0).max(400).optional(),
  mirrorPhase: z.number().min(0).max(1).optional(),
  z: z.number().int().min(-4).max(6),
  /**
   * Rides another part: it takes that part's hinge, reach, lag, idle breath and every
   * move, adding its own moves on top (a nozzle bell that flares as its pod swings, a cap that lifts off it).
   */
  with: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/).optional(),
  /** Hinge in the hull's grid (pixel edges); a part riding another takes that part's. */
  pivot: z.tuple([z.number().int(), z.number().int()]).optional(),
  max: z.number().int().min(1).max(3).optional(),
  lagMs: z.number().int().min(0).max(400).optional(),
  gap: z.enum(['none', 'stretch']).optional(),
  surge: moveSchema.optional(),
  brake: moveSchema.optional(),
  turn: moveSchema.optional(),
  strafe: moveSchema.optional(),
  dock: moveSchema.optional(),
  damage: moveSchema.optional(),
  boost: moveSchema.optional(),
  recoil: moveSchema.optional(),
  hit: z.number().int().min(0).max(3).optional(),
  idle: z.strictObject({ move: moveSchema, periodMs: z.number().int().min(800).max(8000), phase: z.number().min(0).max(1) }).optional(),
});
type PartSpec = z.infer<typeof partSchema>;

export const lifeManifestSchema = z.strictObject({
  note: z.string().min(1),
  approval: z.enum(['candidate', 'approved']),
  /** The hull recipe it cuts; every loadout of this hull is cut with it. */
  hull: z.string().regex(/^hull\.[a-z0-9-]+\.[a-z0-9-]+$/),
  feel: z.strictObject({
    note: z.string().min(1),
    hz: z.number().min(0.5).max(12),
    damping: z.number().min(0.1).max(1.5),
    hold: z.number().int().min(1).max(4),
    stick: z.number().min(0).max(0.45),
    turnFull: z.number().min(0.3).max(8),
    accelFull: z.number().min(10).max(2000),
  }),
  /** In pixel priority order: a pixel inside two parts' rects goes to the earlier one. */
  parts: z.array(partSchema).min(1).max(15),
});
export type LifeManifest = z.infer<typeof lifeManifestSchema>;

/** At most this many parts per sprite, the core included (README budget: 16). */
export const LIFE_MAX_PARTS = 16;

export interface LifeSource {
  readonly id: string;
  readonly hull: string;
  readonly raster: Raster;
  readonly light: Raster;
  readonly pivot: readonly [number, number];
}

export interface LifeBuild {
  /** Registry `life` block per living sprite. */
  readonly life: Map<string, RegistryLife>;
  /** Part frames: colour and light data, cropped to the part. */
  readonly frames: Map<string, { readonly colour: Raster; readonly light: Raster }>;
  readonly manifests: Map<string, LifeManifest>;
  readonly errors: string[];
}

export function readLifeManifests(dir: string, errors: string[]): LifeManifest[] {
  let files: string[];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  } catch {
    return [];
  }
  const out: LifeManifest[] = [];
  for (const f of files) {
    const parsed = lifeManifestSchema.safeParse(JSON.parse(readFileSync(join(dir, f), 'utf8')));
    if (!parsed.success) errors.push(`art/recipes/ship-life/${f}: ${parsed.error.message}`);
    else out.push(parsed.data);
  }
  return out;
}

const vec = (m: Move | undefined): LifeMove | null => (m ? [m.dx ?? 0, m.dy ?? 0, m.lean ?? 0, m.sweep ?? 0, m.flare ?? 0] : null);
/** Mirror a move that does not depend on direction (x and lean flip). */
const mirrorPlain = (m: LifeMove | null): LifeMove | null => (m ? [-m[0] + 0, m[1], -m[2] + 0, m[3], m[4]] : null);
/** Mirror a move answering a signed input (a right turn on the left is a left turn on the right, mirrored). */
const mirrorSigned = (m: LifeMove | null): LifeMove | null => (m ? [m[0], -m[1] + 0, m[2], -m[3] + 0, m[4]] : null);

interface Resolved {
  readonly spec: PartSpec;
  readonly id: string;
  readonly rects: readonly { readonly b: readonly [number, number, number, number]; readonly ramps: readonly string[] | null }[];
  readonly pivot: readonly [number, number];
  readonly mirrored: boolean;
}

const MOVE_KEYS = ['surge', 'brake', 'turn', 'strafe', 'dock', 'damage', 'boost', 'recoil'] as const;
const addMove = (a: Move | undefined, b: Move | undefined): Move | undefined =>
  !a ? b : !b ? a : { dx: (a.dx ?? 0) + (b.dx ?? 0), dy: (a.dy ?? 0) + (b.dy ?? 0), lean: (a.lean ?? 0) + (b.lean ?? 0), sweep: (a.sweep ?? 0) + (b.sweep ?? 0), flare: (a.flare ?? 0) + (b.flare ?? 0) };

/** A part riding another (`with`) takes its hinge, lag, breath and moves, plus its own moves. */
export function mergeRiders(parts: readonly PartSpec[], errors: string[], where: string): PartSpec[] {
  const byId = new Map(parts.map((p) => [p.id, p] as const));
  return parts.map((p) => {
    if (!p.with) {
      if (!p.pivot) errors.push(`${where} ${p.id}: needs a pivot`);
      return p;
    }
    const lead = byId.get(p.with);
    if (!lead || lead.with) {
      errors.push(`${where} ${p.id}: rides ${p.with}, which is not a part riding nothing`);
      return { ...p, pivot: p.pivot ?? [0, 0] };
    }
    if (!!lead.mirror !== !!p.mirror) errors.push(`${where} ${p.id}: is mirrored unlike ${p.with}`);
    const merged: PartSpec = { ...p, pivot: p.pivot ?? lead.pivot, lagMs: (lead.lagMs ?? 0) + (p.lagMs ?? 0), mirrorLagMs: p.mirrorLagMs ?? lead.mirrorLagMs, mirrorPhase: p.mirrorPhase ?? lead.mirrorPhase, max: p.max ?? lead.max };
    for (const k of MOVE_KEYS) {
      const v = addMove(lead[k], p[k]);
      if (v) merged[k] = v;
    }
    merged.hit = Math.max(lead.hit ?? 0, p.hit ?? 0);
    const idle = p.idle ?? lead.idle;
    if (idle) merged.idle = idle;
    return merged;
  });
}

/** The manifest's parts with their mirrors (right after each), in the hull's grid. */
function resolveParts(m: LifeManifest, hullWidth: number): Resolved[] {
  const out: Resolved[] = [];
  for (const p of mergeRiders(m.parts, [], m.hull)) {
    const rects = p.rects.map((r) => (Array.isArray(r) ? { b: r as readonly [number, number, number, number], ramps: p.ramps ?? null } : { b: r.at as readonly [number, number, number, number], ramps: r.ramps }));
    const pivot = p.pivot ?? [0, 0];
    out.push({ spec: p, id: p.id, rects, pivot, mirrored: false });
    if (p.mirror) {
      const flip = rects.map((r) => ({ b: [hullWidth - 1 - r.b[2], r.b[1], hullWidth - 1 - r.b[0], r.b[3]] as const, ramps: r.ramps }));
      out.push({ spec: p, id: p.mirror, rects: flip, pivot: [hullWidth - pivot[0], pivot[1]], mirrored: true });
    }
  }
  return out;
}

const hexOf = (d: Uint8Array, i: number): string => `#${[d[i]!, d[i + 1]!, d[i + 2]!].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;

/**
 * Which part owns each pixel of a sprite: an index into `parts` (the core is parts.length), or -1 where transparent.
 * A pixel belongs to the first part whose rects hold it (and whose ramp filter takes it); outline-claiming parts then
 * take the outline pixels that touch them and border nothing else of the hull.
 */
export function cutOwners(raster: Raster, offset: readonly [number, number], parts: readonly Resolved[], slots: ReadonlyMap<string, PaletteSlot>): Int16Array {
  const { width: w, height: h, data } = raster;
  const owner = new Int16Array(w * h).fill(-1);
  const core = parts.length;
  const rampAt = (i: number): string | undefined => slots.get(hexOf(data, i * 4))?.name;
  const outlineAt = (i: number): boolean => slots.get(hexOf(data, i * 4))?.outline === true;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (data[i * 4 + 3] === 0) continue;
      const gx = x - offset[0];
      const gy = y - offset[1];
      let who = core;
      for (let k = 0; k < parts.length && who === core; k++) {
        for (const r of parts[k]!.rects) {
          if (gx < r.b[0] || gx > r.b[2] || gy < r.b[1] || gy > r.b[3]) continue;
          if (r.ramps && !r.ramps.includes(rampAt(i) ?? '')) continue;
          who = k;
          break;
        }
      }
      owner[i] = who;
    }
  }
  parts.forEach((p, k) => {
    if (!p.spec.outline) return;
    const claim: number[] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (owner[i] !== core || !outlineAt(i)) continue;
        let touches = false;
        let foreign = false;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if ((dx === 0 && dy === 0) || x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h) continue;
            const j = (y + dy) * w + x + dx;
            if (owner[j] === k) touches = true;
            else if (dx * dy === 0 && owner[j] !== -1 && !outlineAt(j)) foreign = true;
          }
        }
        if (touches && !foreign) claim.push(i);
      }
    }
    for (const i of claim) owner[i] = k;
  });
  return owner;
}

/** Compile every manifest against the sprites it applies to (its hull and each loadout of that hull). */
export function buildShipLife(manifests: readonly LifeManifest[], sources: readonly LifeSource[], hullPivots: ReadonlyMap<string, { size: readonly [number, number]; pivot: readonly [number, number] }>, slots: ReadonlyMap<string, PaletteSlot>): LifeBuild {
  const errors: string[] = [];
  const life = new Map<string, RegistryLife>();
  const frames = new Map<string, { colour: Raster; light: Raster }>();
  const byHull = new Map<string, LifeManifest>();
  for (const m of manifests) {
    if (byHull.has(m.hull)) errors.push(`ship-life: two manifests for ${m.hull}`);
    byHull.set(m.hull, m);
    const hull = hullPivots.get(m.hull);
    if (!hull) {
      errors.push(`ship-life: ${m.hull} is not a hull recipe`);
      continue;
    }
    const ids = new Set<string>(['core']);
    for (const p of mergeRiders(m.parts, errors, `ship-life ${m.hull}`)) {
      for (const id of [p.id, ...(p.mirror ? [p.mirror] : [])]) {
        if (ids.has(id)) errors.push(`ship-life ${m.hull}: duplicate part id ${id}`);
        ids.add(id);
      }
      const max = p.max ?? 2;
      for (const key of MOVE_KEYS) {
        const v = p[key];
        if (!v) continue;
        for (const [k, n] of Object.entries(v)) if (Math.abs(n ?? 0) > max) errors.push(`ship-life ${m.hull} ${p.id}: ${key}.${k} ${n} is over its max ${max}`);
      }
      if ((p.hit ?? 0) > max) errors.push(`ship-life ${m.hull} ${p.id}: hit ${p.hit} is over its max ${max}`);
      for (const r of p.rects) {
        const b = Array.isArray(r) ? r : r.at;
        if (b[0] > b[2] || b[1] > b[3]) errors.push(`ship-life ${m.hull} ${p.id}: empty rect ${JSON.stringify(b)}`);
        if (b[2] > hull.size[0] + 7 || b[3] > hull.size[1] + 7) errors.push(`ship-life ${m.hull} ${p.id}: rect ${JSON.stringify(b)} runs far past the grid`);
      }
      const allRamps = [...(p.ramps ?? []), ...p.rects.flatMap((r) => (Array.isArray(r) ? [] : r.ramps))];
      const known = new Set([...slots.values()].map((s) => s.name));
      for (const r of allRamps) if (!known.has(r)) errors.push(`ship-life ${m.hull} ${p.id}: unknown ramp ${r}`);
    }
    if (m.parts.reduce((n, p) => n + (p.mirror ? 2 : 1), 1) > LIFE_MAX_PARTS) errors.push(`ship-life ${m.hull}: more than ${LIFE_MAX_PARTS} parts`);
  }
  for (const s of sources) {
    const m = byHull.get(s.hull);
    const hull = hullPivots.get(s.hull);
    if (!m || !hull) continue;
    const parts = resolveParts(m, hull.size[0]);
    const offset: readonly [number, number] = [s.pivot[0] - hull.pivot[0], s.pivot[1] - hull.pivot[1]];
    const owner = cutOwners(s.raster, offset, parts, slots);
    const { width: w, height: h } = s.raster;
    const out: RegistryLifePart[] = [];
    const all = [...parts.map((p) => ({ p, id: p.id })), { p: null, id: 'core' }];
    all.forEach(({ p, id }, k) => {
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -1;
      let y1 = -1;
      for (let i = 0; i < owner.length; i++) {
        if (owner[i] !== k) continue;
        const x = i % w;
        const y = Math.floor(i / w);
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
      if (x1 < 0) {
        // A kit can cover a part on a composite; on the bare hull every part must hold pixels.
        if (s.id === s.hull) errors.push(`ship-life ${s.hull}: part ${id} takes no pixels`);
        return;
      }
      const fw = x1 - x0 + 1;
      const fh = y1 - y0 + 1;
      const colour = new Raster(fw, fh);
      const light = new Raster(fw, fh);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const i = y * w + x;
          if (owner[i] !== k) continue;
          colour.set(x - x0, y - y0, [s.raster.data[i * 4]!, s.raster.data[i * 4 + 1]!, s.raster.data[i * 4 + 2]!, 255]);
          light.set(x - x0, y - y0, [s.light.data[i * 4]!, s.light.data[i * 4 + 1]!, s.light.data[i * 4 + 2]!, 255]);
        }
      }
      const frame = `life.${s.id}.${id}`;
      frames.set(frame, { colour, light });
      if (p === null) {
        out.push({ id, frame, x: x0, y: y0, w: fw, h: fh, z: 0, pivot: [s.pivot[0], s.pivot[1]], reach: [1, 1], max: 1, lagMs: 0, gap: 'none', surge: null, brake: null, turn: null, strafe: null, dock: null, damage: null, boost: null, recoil: null, hit: 0, idle: null });
        return;
      }
      const spec = p.spec;
      const pivot: readonly [number, number] = [p.pivot[0] + offset[0], p.pivot[1] + offset[1]];
      let rx = 1;
      let ry = 1;
      for (let i = 0; i < owner.length; i++) {
        if (owner[i] !== k) continue;
        rx = Math.max(rx, Math.abs((i % w) + 0.5 - pivot[0]));
        ry = Math.max(ry, Math.abs(Math.floor(i / w) + 0.5 - pivot[1]));
      }
      const plain = (v: Move | undefined): LifeMove | null => (p.mirrored ? mirrorPlain(vec(v)) : vec(v));
      const signed = (v: Move | undefined): LifeMove | null => (p.mirrored ? mirrorSigned(vec(v)) : vec(v));
      const idle = spec.idle ? { move: plain(spec.idle.move)!, periodMs: spec.idle.periodMs, phase: p.mirrored ? (spec.idle.phase + (spec.mirrorPhase ?? 0.5)) % 1 : spec.idle.phase } : null;
      out.push({
        id,
        frame,
        x: x0,
        y: y0,
        w: fw,
        h: fh,
        z: spec.z,
        pivot,
        reach: [Math.round(rx * 2) / 2, Math.round(ry * 2) / 2],
        max: spec.max ?? 2,
        lagMs: (spec.lagMs ?? 0) + (p.mirrored ? (spec.mirrorLagMs ?? 0) : 0),
        gap: spec.gap ?? 'none',
        surge: plain(spec.surge),
        brake: plain(spec.brake),
        turn: signed(spec.turn),
        strafe: signed(spec.strafe),
        dock: plain(spec.dock),
        // Damage hangs the authored side only (one broken thing, not a symmetric droop).
        damage: p.mirrored ? null : vec(spec.damage),
        boost: plain(spec.boost),
        recoil: plain(spec.recoil),
        hit: spec.hit ?? 0,
        idle,
      });
    });
    // A rider leans and sweeps on its lead's reach, so their rows and columns shift together.
    const leadOf = new Map<string, string>();
    for (const p of m.parts) if (p.with) {
      leadOf.set(p.id, p.with);
      const lead = m.parts.find((q) => q.id === p.with);
      if (p.mirror && lead?.mirror) leadOf.set(p.mirror, lead.mirror);
    }
    for (const [i, part] of out.entries()) {
      const lead = out.find((q) => q.id === leadOf.get(part.id));
      if (lead) out[i] = { ...part, reach: lead.reach };
    }
    // Draw order: by z, then as authored (stable).
    out.sort((a, b) => a.z - b.z);
    const pad = Math.max(1, ...out.map((p) => p.max));
    if (out.reduce((n, p) => n + p.w * p.h, 0) === 0 || out.length < 2) errors.push(`ship-life ${s.id}: nothing to move`);
    // Every opaque pixel is in exactly one layer.
    let opaque = 0;
    let owned = 0;
    for (let i = 0; i < owner.length; i++) {
      if (s.raster.data[i * 4 + 3] !== 0) opaque++;
      if (owner[i]! >= 0) owned++;
    }
    if (opaque !== owned) errors.push(`ship-life ${s.id}: ${opaque - owned} pixels belong to no part`);
    if (h <= 0) errors.push(`ship-life ${s.id}: empty sprite`);
    life.set(s.id, { feel: { hz: m.feel.hz, damping: m.feel.damping, hold: m.feel.hold, stick: m.feel.stick, turnFull: m.feel.turnFull, accelFull: m.feel.accelFull }, pad, parts: out });
  }
  return { life, frames, manifests: byHull, errors };
}
