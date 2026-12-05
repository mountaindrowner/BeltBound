/**
 * node tools/qa/hardpoint-review.ts <out-dir> [--before <content-dir>]
 *
 * M6-HARDPOINTS-04 review evidence (the owner, 2026-12-05: "please show me how you ended up applying the magnetic docks
 * and stuff, the alignments and symmetry and all that, so I can verify"). For every player hull with guns, one picture
 * at 6x, `<out-dir>/<hull-id>.after.png` (or `.before.png` with `--before`, drawn from a base commit's content: no seats,
 * each kit whole on its hardpoint, as the game drew it then):
 * - every built-in gun and every extra spot fitted: an autocannon on an edge mount, an autocannon turret on its ring;
 * - the hull's mirror axis as a faint dashed line (none on an asymmetric hull);
 * - for each mount, a marker on the feature it docks to: on a straight face, a bright line along the face's whole run
 *   (the base is flush against part of it) with end caps; on a rounded edge (a `touch` seat), a dot on each seam pixel;
 *   for a turret, a small cross on its swivel. Before: a dot on each hardpoint.
 * After, it also writes `<out-dir>/index.json`: per hull, per mount, the side, the feature, the alignment, the mirror
 * partner and whether the pair is pixel-identical, the distance from the owner's tap, a plain-English note, and flags
 * where the rule could not be met cleanly. PNGs are written with an indexed palette (no dithering; every hull picture has
 * under 256 colours, checked). Tool-only colours (not game art). Offline and deterministic.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { buildArt, REPO_ROOT } from '../art/lib/build.ts';
import { maskOf, unionMask, type Mask } from '../art/lib/hardpoint-plan.ts';
import { faceRun, pairMasks, seatFootprint, type EdgeSeat, type SeatAlign, type SeatHand } from '../art/lib/hardpoint-seat.ts';
import { drawText, textWidth } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';
import type { RegistrySprite } from '../../src/render/asset-registry.ts';
import { seatedKit, type KitPart, type KitSeat } from '../../src/render/weapon-mounts.ts';

const SCALE = 6;
const MARGIN = 16;
const BG: Rgba = [8, 13, 25, 255];
const AXIS: Rgba = [120, 150, 200, 255];
const FACE: Rgba = [255, 70, 200, 255];
const TOUCH: Rgba = [255, 170, 40, 255];
const SWIVEL: Rgba = [90, 230, 255, 255];
const TEXT: Rgba = [230, 230, 230, 255];
const KIT = 'kit.module.autocannon';

interface Slot { id: string; type: string; mount?: string; at?: [number, number]; seat?: KitSeat }
interface Hull { id: string; name: string; sprite: string; spriteByModule?: Record<string, string>; slots: Slot[]; extraMounts?: { id: string; mount: string; at: [number, number]; seat?: KitSeat }[] }
interface PlanPoint { id: string; at: [number, number]; marked: [number, number]; mount: string; placed: string; seat?: KitSeat; seated?: { from: [number, number]; moved: number; shift: number; align: SeatAlign; compromise?: string } }
interface PlanHull { hull: string; axis: number; symmetric: boolean; guns: PlanPoint[]; extras: PlanPoint[] }

/** An indexed-colour PNG (colour type 3, no dithering): exact while the picture has at most 256 colours. */
export function indexedPng(r: Raster): Buffer {
  const colours = new Map<number, number>();
  const idx = Buffer.alloc((r.width + 1) * r.height);
  for (let y = 0; y < r.height; y++) {
    idx[y * (r.width + 1)] = 0;
    for (let x = 0; x < r.width; x++) {
      const c = r.get(x, y);
      const k = (c[0] << 16) | (c[1] << 8) | c[2];
      let i = colours.get(k);
      if (i === undefined) {
        i = colours.size;
        if (i >= 256) throw new Error('more than 256 colours: cannot write an exact indexed PNG');
        colours.set(k, i);
      }
      idx[y * (r.width + 1) + 1 + x] = i;
    }
  }
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(r.width, 0);
  ihdr.writeUInt32BE(r.height, 4);
  ihdr[8] = 8;
  ihdr[9] = 3;
  const plte = Buffer.alloc(colours.size * 3);
  for (const [k, i] of colours) {
    plte[i * 3] = (k >> 16) & 255;
    plte[i * 3 + 1] = (k >> 8) & 255;
    plte[i * 3 + 2] = k & 255;
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('PLTE', plte), chunk('IDAT', deflateSync(idx, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

function blend(r: Raster, x: number, y: number, c: Rgba, a: number): void {
  if (!r.inBounds(x, y)) return;
  const o = r.get(x, y);
  r.set(x, y, [Math.round(o[0] + (c[0] - o[0]) * a), Math.round(o[1] + (c[1] - o[1]) * a), Math.round(o[2] + (c[2] - o[2]) * a), 255]);
}

const round1 = (v: number): number => Math.round(v * 10) / 10;

function main(): void {
  const out = process.argv[2];
  if (!out) throw new Error('usage: node tools/qa/hardpoint-review.ts <out-dir> [--before <content-dir>]');
  const beforeDir = process.argv.includes('--before') ? process.argv[process.argv.indexOf('--before') + 1] : undefined;
  const dir = beforeDir ?? join(REPO_ROOT, 'content');
  mkdirSync(out, { recursive: true });
  const art = buildArt();
  const registry: Record<string, Pick<RegistrySprite, 'size' | 'pivot' | 'anchors'>> = {};
  for (const [id, sp] of art.sprites) registry[id] = { size: [sp.raster.width, sp.raster.height], pivot: sp.pivot, anchors: sp.anchors };
  const hulls = (JSON.parse(readFileSync(join(dir, 'hulls.json'), 'utf8')) as { hulls: Hull[] }).hulls.filter((h) => h.slots.some((s) => s.type === 'weapon'));
  const plan = (JSON.parse(readFileSync(join(dir, 'hardpoint-plan.json'), 'utf8')) as { hulls: PlanHull[] }).hulls;
  const index: unknown[] = [];

  for (const hull of hulls.sort((a, b) => a.id.localeCompare(b.id))) {
    const s = art.sprites.get(hull.sprite)!;
    const mask: Mask = unionMask([hull.sprite, ...new Set(Object.values(hull.spriteByModule ?? {}))].map((id) => art.sprites.get(id)!).map((x) => maskOf(x.raster, x.pivot)));
    const p = plan.find((x) => x.hull === hull.id)!;
    const points = [...p.guns, ...p.extras];
    const mounts = [...hull.slots.filter((x) => x.type === 'weapon').map((x) => ({ id: x.id, mount: x.mount!, at: x.at!, seat: x.seat })), ...(hull.extraMounts ?? []).map((e) => ({ id: e.id, mount: e.mount, at: e.at, seat: e.seat }))];

    // Canvas: the hull at 6x with room for barrels and a title.
    const ox = MARGIN * SCALE;
    const oy = MARGIN * SCALE + 20;
    const sheet = new Raster(s.raster.width * SCALE + 2 * ox, s.raster.height * SCALE + oy + MARGIN * SCALE + 16);
    sheet.fill(BG);
    const title = new Raster(textWidth(`${hull.name} ${beforeDir ? 'BEFORE' : 'AFTER'}`) + 1, 6);
    drawText(title, `${hull.name} ${beforeDir ? 'BEFORE' : 'AFTER'}`.toUpperCase(), 0, 0, TEXT);
    sheet.blit(title.scaled(2), 8, 6);
    sheet.blit(s.raster.scaled(SCALE), ox, oy);
    // Screen pixel of a raster pixel's top-left corner.
    const sx = (x: number): number => ox + x * SCALE;
    const sy = (y: number): number => oy + y * SCALE;
    const draw = (part: KitPart | null, at: readonly [number, number]): void => {
      if (part === null) return;
      const src = art.sprites.get(part.sprite)!;
      sheet.blit(src.raster.scaled(SCALE), sx(at[0] + s.pivot[0] - part.pivot[0]), sy(at[1] + s.pivot[1] - part.pivot[1]));
    };
    for (const m of mounts) {
      const k = seatedKit(registry, KIT, m.seat, m.mount);
      draw(k.base, m.at);
      draw(k.gun, m.at);
    }
    // The mirror axis, faint and dashed.
    if (p.symmetric) {
      const ax = sx(p.axis + s.pivot[0]);
      for (let y = 22; y < sheet.height - 16; y++) if (y % 6 < 4) blend(sheet, ax, y, AXIS, 0.5);
    }
    // Markers.
    const entries: Record<string, unknown>[] = [];
    for (const m of mounts) {
      const q = points.find((x) => x.id === m.id);
      const hx = m.at[0] + s.pivot[0];
      const hy = m.at[1] + s.pivot[1];
      const cross = (x: number, y: number, c: Rgba): void => {
        for (let d = -4; d <= 4; d++) {
          if (sheet.inBounds(x + d, y)) sheet.set(x + d, y, c);
          if (sheet.inBounds(x, y + d)) sheet.set(x, y + d, c);
        }
      };
      if (beforeDir || !m.seat) {
        cross(sx(hx), sy(hy), SWIVEL);
        continue;
      }
      if (m.seat.on === 'top') {
        cross(sx(hx), sy(hy), SWIVEL);
      } else {
        const on = m.seat.on as EdgeSeat;
        const hand: SeatHand = (m.seat.hand ?? 'left') as SeatHand;
        const f = seatFootprint(mask, on, m.at, hand);
        if (q?.seated?.align === 'touch') {
          for (const [x, y] of f.seam) for (let dy = 2; dy < 4; dy++) for (let dx = 2; dx < 4; dx++) sheet.set(sx(x) + dx, sy(y) + dy, TOUCH);
        } else {
          const pair = p.symmetric && q?.placed === 'pair';
          const run = faceRun(pair ? pairMasks(mask, p.axis) : { hull: mask, solid: mask }, on, f);
          if (on === 'fore') {
            const y = sy(f.seam[0]![1]) + 2;
            for (let x = sx(run.from); x < sx(run.to + 1); x++) for (let t = 0; t < 2; t++) sheet.set(x, y + t, FACE);
            for (const x of [sx(run.from), sx(run.to + 1) - 1]) for (let t = -2; t < 5; t++) sheet.set(x, y + t, FACE);
          } else {
            const x = sx(f.seam[0]![0]) + 2;
            for (let y = sy(run.from); y < sy(run.to + 1); y++) for (let t = 0; t < 2; t++) sheet.set(x + t, y, FACE);
            for (const y of [sy(run.from), sy(run.to + 1) - 1]) for (let t = -2; t < 5; t++) sheet.set(x + t, y, FACE);
          }
        }
      }
      if (!beforeDir && q) entries.push(describe(p, mask, q, points));
    }
    // Legend.
    const legend = beforeDir ? `${SCALE}X  KITS AS DRAWN BEFORE  CYAN CROSS HARDPOINT${p.symmetric ? '  DASHED MIRROR AXIS' : '  ASYMMETRIC HULL'}` : `${SCALE}X  PINK LINE FACE DOCKED TO  ORANGE DOTS EDGE TOUCHED  CYAN CROSS TURRET SWIVEL${p.symmetric ? '  DASHED MIRROR AXIS' : '  ASYMMETRIC HULL'}`;
    const lr = new Raster(textWidth(legend) + 1, 6);
    drawText(lr, legend, 0, 0, TEXT);
    sheet.blit(lr, 8, sheet.height - 10);
    const file = join(out, `${hull.id}.${beforeDir ? 'before' : 'after'}.png`);
    writeFileSync(file, indexedPng(sheet));
    if (!beforeDir) index.push({ hull: hull.id, name: hull.name, symmetric: p.symmetric, mirrorAxis: p.symmetric ? p.axis : null, picture: { before: `${hull.id}.before.png`, after: `${hull.id}.after.png` }, mounts: entries });
  }
  if (!beforeDir) {
    const doc = {
      note: 'M6-HARDPOINTS-04 review index, generated by node tools/qa/hardpoint-review.ts from content/hulls.json, content/hardpoint-plan.json and the compiled art. Coordinates are pixel-edge offsets from the hull pivot, ship facing north. A mount\'s point (`at`) is its barrel\'s hinge on an edge mount, its swivel on a turret. Faces are named from the art: a nub or prong has open space above its face (a free tip); outer faces look away from the mirror axis. `fromTapPx`: straight-line px from the owner\'s tap (after the note shift) to the new point; `seatShiftPx`: px from the M6-HARDPOINTS-01 hardpoint to the middle of the seam (how far the base moved to find its face). Candidate until the owner approves.',
      hulls: index,
    };
    writeFileSync(join(out, 'index.json'), JSON.stringify(doc, null, 2) + '\n');
  }
  console.log(`wrote ${hulls.length} hull pictures${beforeDir ? '' : ' and index.json'} to ${out}`);

  function describe(p: PlanHull, mask: Mask, q: PlanPoint, all: PlanPoint[]): Record<string, unknown> {
    const seat = q.seat!;
    const flags: string[] = [];
    let feature: string;
    let alignment: string;
    const where = q.at[0] < (p.symmetric ? p.axis : 0) ? 'port' : 'starboard';
    if (seat.on === 'top') {
      feature = 'the deck (a turret on its ring, swivelling on its centre)';
      alignment = seat.hand === 'centre' ? 'centred on the mirror axis (even-width ring and gun)' : 'ring centred on its hardpoint';
    } else {
      const on = seat.on as EdgeSeat;
      const f = seatFootprint(mask, on, q.at, (seat.hand ?? 'left') as SeatHand);
      const align = q.seated!.align;
      if (align === 'touch') {
        feature = `a rounded or slanted ${on === 'fore' ? 'forward' : on} edge (no straight face within reach)`;
        alignment = 'touching the outline: each seam pixel on the hull or right against it';
        flags.push('no flat face: the base touches a rounded or slanted edge instead of lying flush along a straight one');
      } else {
        const pair = p.symmetric && q.placed === 'pair';
        const run = faceRun(pair ? pairMasks(mask, p.axis) : { hull: mask, solid: mask }, on, f);
        const len = run.to - run.from + 1;
        if (on === 'fore') {
          const mid = (run.from + run.to + 1) / 2 - mask.pivot[0];
          const spans = (run.from - mask.pivot[0]) <= (p.symmetric ? p.axis : 0) && (run.to + 1 - mask.pivot[0]) >= (p.symmetric ? p.axis : 0);
          feature = `the forward face of ${spans ? 'the nose' : `a ${mid < (p.symmetric ? p.axis : 0) ? 'port' : 'starboard'} prow or shoulder`} (${len} px wide)`;
        } else {
          const outer = p.symmetric ? (on === 'starboard') === (q.at[0] >= p.axis) : true;
          const free = !mask.opaque(f.seam[0]![0], run.from - 1);
          const kind = free ? (len <= 12 ? 'nub or prong' : 'pod or arm') : len >= 9 ? 'long flank' : 'side step';
          feature = `the ${p.symmetric ? (outer ? 'outer ' : 'inner ') : ''}${on} face of a ${kind}${free ? ', near its free tip' : ''} (${len} px long)`;
        }
        const swap = on === 'fore' && seat.hand === 'right';
        const before = swap ? run.to - (run.start + run.size - 1) : run.start - run.from;
        const after = swap ? run.start - run.from : run.to - (run.start + run.size - 1);
        const ends = on === 'fore' ? ['left', 'right'] : ['forward', 'rear'];
        const words: Record<SeatAlign, string> = {
          tip: on === 'fore' ? `aligned to the face's ${swap ? 'right' : 'left'} end` : 'aligned to the face\'s forward end (its tip)',
          end: on === 'fore' ? `aligned to the face's ${swap ? 'left' : 'right'} end` : 'aligned to the face\'s rear end',
          centre: 'centred on the face',
          axis: 'centred on the mirror axis',
          held: `kept at the owner's height on a long face (${before} px from the ${ends[0]} end, ${after} px from the ${ends[1]} end)`,
          touch: 'touching the outline',
        };
        alignment = words[align];
        if ((len - run.size) % 2 !== 0) flags.push(`odd-width feature: the ${len}-px face has no exact centre for a ${run.size}-px base, so it ${align === 'centre' ? 'cannot be centred' : `is ${align === 'tip' || align === 'end' ? 'aligned to an end' : 'held'} instead`}`);
      }
      if (q.seated!.compromise) flags.push(`compromise: ${q.seated!.compromise}`);
      if (q.seated!.shift > 2) flags.push(`moved ${q.seated!.shift} px from its M6-HARDPOINTS-01 hardpoint to reach a face`);
    }
    if (!p.symmetric) flags.push('asymmetric hull: aligned to its own feature; only local pairs (two turrets or two fixed guns at one height) are mirrored');
    // The mirror partner, and whether the drawn kits (base and barrel at rest) are pixel mirrors.
    const partner = p.symmetric
      ? all.find((b) => b !== q && b.placed === 'pair' && q.placed === 'pair' && b.at[1] === q.at[1] && b.at[0] + q.at[0] === 2 * p.axis)
      : all.find((b) => b !== q && b.at[1] === q.at[1] && b.mount === q.mount && (q.mount === 'turret' || q.mount === 'fixed'));
    let identical: boolean | null = null;
    if (partner) {
      const axis = p.symmetric ? p.axis : (q.at[0] + partner.at[0]) / 2;
      const drawn = (r: PlanPoint): string[] => {
        const k = seatedKit(registry, KIT, r.seat, r.mount);
        const outPx: string[] = [];
        for (const part of [k.base, k.gun]) {
          if (part === null) continue;
          const ras = art.sprites.get(part.sprite)!.raster;
          for (let y = 0; y < ras.height; y++) for (let x = 0; x < ras.width; x++) if (ras.alpha(x, y) !== 0) outPx.push(`${r.at[0] + x - part.pivot[0]},${r.at[1] + y - part.pivot[1]}`);
        }
        return [...new Set(outPx)].sort();
      };
      const mine = drawn(q).map((k) => k.split(',').map(Number)).map(([x, y]) => `${2 * axis - 1 - x!},${y}`).sort();
      identical = JSON.stringify(mine) === JSON.stringify(drawn(partner));
      if (!identical) flags.push(`not a pixel mirror of ${partner.id} (the two dock on different faces)`);
    } else if (p.symmetric && q.mount !== 'turret' && q.placed !== 'centre') flags.push('lone gun off the mirror axis on a symmetric hull (the owner marked one): aligned to its own face');
    const fromTap = round1(Math.hypot(q.at[0] - q.marked[0], q.at[1] - q.marked[1]));
    const side = seat.on === 'top' ? `top${seat.hand ? ` (${seat.hand} hand)` : ''}` : seat.on === 'fore' ? `fore${seat.hand ? ` (${seat.hand} hand)` : ''}` : seat.on;
    const note =
      seat.on === 'top'
        ? `A turret on the ${where === 'port' && p.symmetric && q.at[0] !== p.axis ? 'port' : q.at[0] === p.axis && p.symmetric ? 'centre' : where} deck, kept on its ring with a centred swivel${partner ? `; mirrors ${partner.id}` : ''}.`
        : `Docks flush on ${feature.replace(/ \(.*\)$/, '')}, ${alignment}; the barrel is hinged on the base's hull-side corner${partner ? `; mirrors ${partner.id}${identical ? ' pixel for pixel' : ''}` : ''}.`;
    return {
      id: q.id,
      mount: q.mount,
      side,
      at: q.at,
      feature,
      alignment,
      partner: partner?.id ?? null,
      pixelIdentical: identical,
      fromTapPx: fromTap,
      seatShiftPx: q.seated?.shift ?? 0,
      note,
      flags,
    };
  }
}

main();
