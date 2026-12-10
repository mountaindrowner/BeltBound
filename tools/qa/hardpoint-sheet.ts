/**
 * node tools/qa/hardpoint-sheet.ts <out.png> [--hulls id,id,...] [--marks] [--extras-filled] [--scale N] [--clean] [--axis] [--aim deg] [--content dir]
 *
 * M6-HARDPOINTS-01 evidence: every player hull at 4x from the compiled art, with what content/hulls.json and
 * content/hull-arcs.json say about it (the game's data, so the same tool draws the base commit's "before"):
 * - built-in guns drawn as a fitted kit (an autocannon; a turret on its ring) with a dot in the mount's colour
 *   (fixed yellow, port red, starboard green, turret cyan) and a faint fan over the bearings it can fire on;
 * - extra spots (planned, not purchasable) as a hollow magenta square, with a fainter fan;
 * - mining emitters as an orange diamond with a faint fan;
 * - `--marks`: the owner's taps (after the note's shift) as grey dots, so how far each point moved shows;
 * - `--extras-filled`: presentation only, "what extra spots could look like": each extra spot (mirrored partners alike) gets a different existing
 *   weapon kit (autocannon, pulse laser, railgun, ion cannon, plasma lance, missile pod, point defence, phase emitter).
 * M6-HARDPOINTS-04: kits are drawn as the game draws them (src/render/weapon-mounts.ts `seatedKit`): an edge mount's base
 * docked on the hull and its barrel at rest on its hinge, a turret on its ring; a slot without a `seat` (the base commit's
 * content) draws the whole kit on its hardpoint as before.
 * - `--scale N`: draw at N× (default 4) for close-ups; `--clean`: no fans or mount dots, the art alone; `--axis`: the
 *   hull's mirror axis (content/hardpoint-plan.json) as a faint line; `--aim deg`: every barrel turned `deg` degrees
 *   (clockwise, + to starboard) about its hinge, the bases fixed, as aiming draws them in flight;
 * - `--content dir`: read hulls.json, hull-arcs.json and hardpoint-plan.json from `dir` (a base commit's content, for
 *   "before" pictures).
 * Tool-only colours (not game art). Offline and deterministic.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildArt, REPO_ROOT } from '../art/lib/build.ts';
import { drawText, textWidth } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';
import { gunArcs, arcsContain } from '../../src/domain/arc-set.ts';
import type { ArcDef, CombatRulesDef, HullMountKind } from '../../src/domain/content-types.ts';
import { seatedKit, type KitPart, type KitSeat } from '../../src/render/weapon-mounts.ts';
import type { RegistrySprite } from '../../src/render/asset-registry.ts';

const argValue = (name: string): string | undefined => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined);
const SCALE = Number(argValue('--scale') ?? 4);
const AXIS: Rgba = [120, 150, 200, 255];
const PAD = 12;
const MAX_W = 2600;
const BG: Rgba = [8, 13, 25, 255];
const MOUNT_COLOUR: Record<HullMountKind, Rgba> = { fixed: [255, 214, 90, 255], port: [239, 90, 90, 255], starboard: [110, 220, 120, 255], turret: [100, 220, 240, 255], main: [255, 170, 60, 255] };
const EXTRA: Rgba = [235, 90, 235, 255];
const MINING: Rgba = [255, 150, 60, 255];
const TAP: Rgba = [170, 170, 170, 255];
const FILL_KITS = ['kit.module.autocannon', 'kit.module.pulse-laser', 'kit.module.railgun', 'kit.module.ion-cannon', 'kit.module.plasma-lance', 'kit.module.missile-pod', 'kit.module.point-defence', 'kit.module.phase-emitter'];

interface Slot { id: string; type: string; mount?: HullMountKind; at?: [number, number]; seat?: KitSeat }
interface Hull { id: string; name: string; class: string; sprite: string; slots: Slot[]; extraMounts?: { id: string; mount: HullMountKind; at: [number, number]; seat?: KitSeat }[] }
interface ArcEntry { guns: Record<string, { at: [number, number]; clear: ArcDef[] }>; cutter?: { at: [number, number]; clear: ArcDef[] }; mining?: Record<string, { at: [number, number]; clear: ArcDef[] }>; extras?: Record<string, { at: [number, number]; clear: ArcDef[] }> }

function blend(r: Raster, x: number, y: number, c: Rgba, a: number): void {
  if (!r.inBounds(x, y)) return;
  const o = r.get(x, y);
  r.set(x, y, [Math.round(o[0] + (c[0] - o[0]) * a), Math.round(o[1] + (c[1] - o[1]) * a), Math.round(o[2] + (c[2] - o[2]) * a), 255]);
}

function fan(r: Raster, ox: number, oy: number, arcs: readonly ArcDef[], length: number, c: Rgba, a: number): void {
  for (let deg = 0; deg < 360; deg += 3) {
    if (!arcsContain(arcs, (deg * Math.PI) / 180)) continue;
    const dx = Math.sin((deg * Math.PI) / 180);
    const dy = -Math.cos((deg * Math.PI) / 180);
    for (let t = 6; t < length; t += 2) blend(r, Math.round(ox + dx * t), Math.round(oy + dy * t), c, a);
  }
}

function square(r: Raster, x: number, y: number, half: number, c: Rgba, fill = false): void {
  for (let dy = -half; dy <= half; dy++) for (let dx = -half; dx <= half; dx++) if (fill || Math.abs(dx) === half || Math.abs(dy) === half) blend(r, x + dx, y + dy, c, 1);
}

function main(): void {
  const out = process.argv[2];
  if (!out) throw new Error('usage: node tools/qa/hardpoint-sheet.ts <out.png> [--hulls a,b] [--marks] [--extras-filled] [--scale N] [--clean] [--axis] [--aim deg] [--content dir]');
  const clean = process.argv.includes('--clean');
  const showAxis = process.argv.includes('--axis');
  const aim = (Number(argValue('--aim') ?? 0) * Math.PI) / 180;
  const dir = argValue('--content') ?? join(REPO_ROOT, 'content');
  const only = process.argv.includes('--hulls') ? process.argv[process.argv.indexOf('--hulls') + 1]!.split(',') : null;
  const showMarks = process.argv.includes('--marks');
  const filled = process.argv.includes('--extras-filled');
  const art = buildArt();
  const registry: Record<string, Pick<RegistrySprite, 'size' | 'pivot' | 'anchors'>> = {};
  for (const [id, sp] of art.sprites) registry[id] = { size: [sp.raster.width, sp.raster.height], pivot: sp.pivot, anchors: sp.anchors.map((a) => ({ ...a })) };
  const hulls = (JSON.parse(readFileSync(join(dir, 'hulls.json'), 'utf8')) as { hulls: Hull[] }).hulls;
  const arcs = (JSON.parse(readFileSync(join(dir, 'hull-arcs.json'), 'utf8')) as { hulls: Record<string, ArcEntry> }).hulls;
  const combat = JSON.parse(readFileSync(join(REPO_ROOT, 'content/combat.json'), 'utf8')) as CombatRulesDef;
  let plan: { hulls: { hull: string; axis: number; symmetric: boolean; guns: { marked: [number, number] }[]; mining: { marked: [number, number] }[]; extras: { marked: [number, number] }[] }[] } | null;
  try {
    plan = JSON.parse(readFileSync(join(dir, 'hardpoint-plan.json'), 'utf8'));
  } catch {
    plan = null;
  }
  const order = { S: 0, M: 1, H: 2, C: 3 } as Record<string, number>;
  const list = hulls
    .filter((h) => (only ? only.includes(h.id) : h.slots.some((s) => s.type === 'weapon')))
    .sort((a, b) => (only ? only.indexOf(a.id) - only.indexOf(b.id) : (order[a.class] ?? 9) - (order[b.class] ?? 9) || a.id.localeCompare(b.id)));

  // Lay out cells in rows.
  const cells: { hull: Hull; x: number; y: number; w: number; h: number }[] = [];
  let x = PAD;
  let y = PAD;
  let rowH = 0;
  for (const hull of list) {
    const s = art.sprites.get(hull.sprite)!;
    const fanPx = (clean ? 16 : 26) * SCALE;
    const w = Math.max(s.raster.width * SCALE + fanPx, textWidth(hull.name) * 2 + 8);
    const h = s.raster.height * SCALE + fanPx + 28;
    if (x + w > MAX_W && x > PAD) {
      x = PAD;
      y += rowH + PAD;
      rowH = 0;
    }
    cells.push({ hull, x, y, w, h });
    x += w + PAD;
    rowH = Math.max(rowH, h);
  }
  const width = Math.max(...cells.map((c) => c.x + c.w)) + PAD;
  const height = y + rowH + PAD + 40;
  const sheet = new Raster(width, height);
  sheet.fill(BG);

  for (const cell of cells) {
    const { hull } = cell;
    const s = art.sprites.get(hull.sprite)!;
    const big = s.raster.scaled(SCALE);
    const ox = cell.x + Math.floor((cell.w - big.width) / 2);
    const oy = cell.y + 24 + Math.floor((cell.h - 28 - big.height) / 2);
    const label = new Raster(textWidth(hull.name) + 1, 6);
    drawText(label, hull.name, 0, 0, [230, 230, 230, 255]);
    sheet.blit(label.scaled(2), cell.x + 2, cell.y + 2);
    const px = (at: readonly [number, number]): [number, number] => [ox + (s.pivot[0] + at[0]) * SCALE, oy + (s.pivot[1] + at[1]) * SCALE];
    const entry = arcs[hull.id];
    // Fans under the ship.
    for (const slot of clean ? [] : hull.slots) {
      if (slot.type === 'weapon' && slot.at && slot.mount) {
        const clear = entry?.guns[slot.id]?.clear ?? [];
        const [gx, gy] = px(slot.at);
        fan(sheet, gx, gy, gunArcs(combat, slot.mount, clear), 22 * SCALE, MOUNT_COLOUR[slot.mount], 0.16);
      }
      if (slot.type === 'mining') {
        const m = entry?.mining?.[slot.id] ?? (slot.id === 'mining-1' ? entry?.cutter : undefined);
        if (m) fan(sheet, ...px(m.at), m.clear, 18 * SCALE, MINING, 0.14);
      }
    }
    for (const e of clean ? [] : (hull.extraMounts ?? [])) {
      const clear = entry?.extras?.[e.id]?.clear ?? [];
      fan(sheet, ...px(e.at), gunArcs(combat, e.mount, clear), 14 * SCALE, EXTRA, 0.08);
    }
    sheet.blit(big, ox, oy);
    // A part with its (possibly mirrored) pivot on the hardpoint, turned `angle` about it (nearest pixel, as the game draws it).
    const drawPart = (part: KitPart | null, at: readonly [number, number], angle: number): void => {
      const src = part === null ? undefined : art.sprites.get(part.sprite);
      if (!part || !src) return;
      const [kx, ky] = px(at);
      if (angle === 0) {
        sheet.blit(src.raster.scaled(SCALE), kx - part.pivot[0] * SCALE, ky - part.pivot[1] * SCALE);
        return;
      }
      const reach = Math.ceil(Math.hypot(src.raster.width, src.raster.height) * SCALE);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
          // Screen offset from the pivot back to the part's own pixels.
          const lx = (cos * (dx + 0.5) + sin * (dy + 0.5)) / SCALE + part.pivot[0];
          const ly = (-sin * (dx + 0.5) + cos * (dy + 0.5)) / SCALE + part.pivot[1];
          const sx = Math.floor(lx);
          const sy = Math.floor(ly);
          if (sx < 0 || sy < 0 || sx >= src.raster.width || sy >= src.raster.height || src.raster.alpha(sx, sy) === 0) continue;
          if (sheet.inBounds(kx + dx, ky + dy)) sheet.set(kx + dx, ky + dy, src.raster.get(sx, sy));
        }
      }
    };
    // A kit as the game draws it: base fixed, the gun at rest (or turned by --aim) on its hinge.
    const kitAt = (kitId: string, at: readonly [number, number], seat: KitSeat | undefined, mount: HullMountKind): void => {
      const k = seatedKit(registry, kitId, seat, mount);
      drawPart(k.base, at, 0);
      drawPart(k.gun, at, aim);
    };
    // Built-in guns as fitted kits.
    for (const slot of hull.slots) {
      if (slot.type !== 'weapon' || !slot.at || !slot.mount) continue;
      kitAt('kit.module.autocannon', slot.at, slot.seat, slot.mount);
      const [gx, gy] = px(slot.at);
      if (!clean) square(sheet, gx, gy, 1, MOUNT_COLOUR[slot.mount], true);
    }
    // Mirrored partners (same height, same distance from the axis) get the same kit, so a pair reads as a pair.
    const hp = plan?.hulls.find((h) => h.hull === hull.id);
    const pairKit = new Map<string, number>();
    (hull.extraMounts ?? []).forEach((e) => {
      const k = `${hp?.symmetric ? Math.abs(e.at[0] - hp.axis) : e.at[0]},${e.at[1]}`;
      if (!pairKit.has(k)) pairKit.set(k, pairKit.size);
    });
    (hull.extraMounts ?? []).forEach((e) => {
      const [ex, ey] = px(e.at);
      if (filled) {
        const i = pairKit.get(`${hp?.symmetric ? Math.abs(e.at[0] - hp.axis) : e.at[0]},${e.at[1]}`) ?? 0;
        kitAt(FILL_KITS[i % FILL_KITS.length]!, e.at, e.seat, e.mount);
      } else if (!clean) {
        square(sheet, ex, ey, 12, EXTRA);
        square(sheet, ex, ey, 11, EXTRA);
        square(sheet, ex, ey, 2, MOUNT_COLOUR[e.mount], true);
      }
    });
    for (const slot of clean ? [] : hull.slots) {
      if (slot.type !== 'mining') continue;
      const m = slot.at ?? entry?.mining?.[slot.id]?.at ?? (slot.id === 'mining-1' ? entry?.cutter?.at : undefined);
      if (!m) continue;
      const [mx, my] = px(m);
      for (let d = -6; d <= 6; d++) for (let k = -(6 - Math.abs(d)); k <= 6 - Math.abs(d); k++) blend(sheet, mx + k, my + d, Math.abs(d) + Math.abs(k) >= 5 ? [20, 10, 0, 255] : MINING, 1);
    }
    if (showMarks && plan) {
      const p = plan.hulls.find((h) => h.hull === hull.id);
      for (const m of p ? [...p.guns, ...p.mining, ...p.extras] : []) {
        const [tx, ty] = px(m.marked);
        square(sheet, tx, ty, 1, TAP, true);
      }
    }
    // The mirror axis, faint, so balance and symmetry are easy to judge (none on an asymmetric hull).
    const p = plan?.hulls.find((h) => h.hull === hull.id);
    if (showAxis && p?.symmetric) {
      const ax = ox + (s.pivot[0] + p.axis) * SCALE;
      for (let yy = cell.y + 20; yy < cell.y + cell.h; yy++) if (yy % 4 !== 3) blend(sheet, Math.floor(ax), yy, AXIS, 0.45);
    }
  }
  // Legend.
  const legend = new Raster(700, 7);
  drawText(legend, clean ? `${SCALE}X  KITS AS DRAWN${showAxis ? '  MIRROR AXIS DASHED' : ''}${aim !== 0 ? `  BARRELS TURNED ${argValue('--aim')} DEG` : ''}` : 'FIXED Y  PORT R  STARBOARD G  TURRET C  EXTRA SPOT M  MINING O  TAP GREY  FANS ARCS', 0, 0, [230, 230, 230, 255]);
  sheet.blit(legend.scaled(2), PAD, height - 24);
  writeFileSync(out, sheet.toPng());
  console.log(`wrote ${out} (${width}x${height}, ${cells.length} hulls)`);
}

main();
