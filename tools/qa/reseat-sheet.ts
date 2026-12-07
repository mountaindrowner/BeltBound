/**
 * node tools/qa/reseat-sheet.ts render <dir>
 * node tools/qa/reseat-sheet.ts sheets <before-dir> <after-dir> <out-dir>
 * node tools/qa/reseat-sheet.ts explain <before-dir> <after-dir> <hull-id> <spot-id> <out.png> <before-text> <after-text>
 *
 * M6-HARDPOINTS-05 owner sheets: every player hull with guns, before and after the re-seat, all guns fitted.
 * - `render`: one picture per hull at 1x (`<dir>/<hull-id>.png`, transparent round the ship) drawn as the game draws
 *   it: the hull's base sprite, every built-in gun slot and every extra spot fitted, each kit seated through the game's
 *   own `seatedKit` (src/render/weapon-mounts.ts) on its slot's `at` and `seat`, bases (rings) first and the guns over
 *   them. Every spot carries an autocannon, except the spots in RACK_SPOTS, which carry a missile rack (the owner's
 *   Hammerhead example). `<dir>/meta.json` lists each hull's name, class and pivot inside its picture, and each spot's
 *   mount, point and drawn box.
 *   Run it once on the tree before a change (the "before") and once after.
 * - `sheets`: pairs the two renders per hull, BEFORE beside AFTER, one sheet per hull class at a whole-number
 *   nearest-neighbour scale (S 5x, M 4x, H and C 3x), on a dark slate (lighter than space, so the dark outlines read).
 * - `explain`: one hull before and after at 8x side by side, one spot circled in each with a short plain label above
 *   (an owner explainer, e.g. the Lantern's extra spot that changed mount kind).
 *
 * Tool-only colours. Offline and deterministic.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildArt, REPO_ROOT } from '../art/lib/build.ts';
import { drawText, textWidth } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';
import type { RegistrySprite } from '../../src/render/asset-registry.ts';
import { seatedKit, type KitPart, type KitSeat } from '../../src/render/weapon-mounts.ts';

/** The owner's Hammerhead example (docs/design/hardpoints/gun-placer/owner-sends.json): racks on the rear bar's spots. */
export const RACK_SPOTS: Readonly<Record<string, readonly string[]>> = { 'hull.union.hammerhead': ['extra-3', 'extra-4'] };
const GUN = 'kit.module.autocannon';
const RACK = 'kit.module.missile-pod';
const MARGIN = 16;
const SCALES: Readonly<Record<string, number>> = { S: 5, M: 4, H: 3, C: 3 };
const SLATE: Rgba = [30, 36, 52, 255];
const PANEL: Rgba = [22, 27, 40, 255];
const TEXT: Rgba = [230, 230, 230, 255];
const DIM: Rgba = [150, 160, 180, 255];

interface Spot { id: string; mount?: string; at?: [number, number]; seat?: KitSeat }
interface Hull { id: string; name: string; class: string; sprite: string; slots: (Spot & { type: string })[]; extraMounts?: Spot[] }
interface SpotMeta { id: string; mount: string | null; at: [number, number]; box: [number, number, number, number] }
interface Meta { id: string; name: string; class: string; pivot: [number, number]; spots?: SpotMeta[] }

export function render(dir: string): void {
  mkdirSync(dir, { recursive: true });
  const art = buildArt();
  if (art.errors.length > 0) throw new Error(art.errors.join('\n'));
  const registry: Record<string, Pick<RegistrySprite, 'size' | 'pivot' | 'anchors'>> = {};
  for (const [id, s] of art.sprites) registry[id] = { size: [s.raster.width, s.raster.height], pivot: s.pivot, anchors: s.anchors };
  const hulls = (JSON.parse(readFileSync(join(REPO_ROOT, 'content/hulls.json'), 'utf8')) as { hulls: Hull[] }).hulls.filter((h) => h.slots.some((s) => s.type === 'weapon'));
  const metas: Meta[] = [];
  for (const h of hulls) {
    const hull = art.sprites.get(h.sprite)!;
    const out = new Raster(hull.raster.width + 2 * MARGIN, hull.raster.height + 2 * MARGIN);
    out.blit(hull.raster, MARGIN, MARGIN);
    const px = hull.pivot[0] + MARGIN;
    const py = hull.pivot[1] + MARGIN;
    const spots = [...h.slots.filter((s) => s.type === 'weapon'), ...(h.extraMounts ?? [])];
    const seated = spots.map((s) => ({ s, k: seatedKit(registry, (RACK_SPOTS[h.id] ?? []).includes(s.id) ? RACK : GUN, s.seat, s.mount ?? null) }));
    const draw = (part: KitPart | null, at: readonly [number, number]): void => {
      if (part === null) return;
      out.blit(art.sprites.get(part.sprite)!.raster, px + at[0] - part.pivot[0], py + at[1] - part.pivot[1]);
    };
    for (const { s, k } of seated) draw(k.base, s.at!);
    for (const { s, k } of seated) draw(k.gun, s.at!);
    // Each spot's drawn box (left, top, right, bottom; picture pixels, right and bottom exclusive).
    const box = (s: Spot, k: (typeof seated)[number]['k']): [number, number, number, number] => {
      const parts = [k.base, k.gun].flatMap((part) => (part === null ? [] : [{ part, r: art.sprites.get(part.sprite)!.raster }]));
      const xs = parts.flatMap(({ part, r }) => [px + s.at![0] - part.pivot[0], px + s.at![0] - part.pivot[0] + r.width]);
      const ys = parts.flatMap(({ part, r }) => [py + s.at![1] - part.pivot[1], py + s.at![1] - part.pivot[1] + r.height]);
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    };
    const spotMetas = seated.map(({ s, k }): SpotMeta => ({ id: s.id, mount: s.mount ?? null, at: [s.at![0], s.at![1]], box: box(s, k) }));
    writeFileSync(join(dir, `${h.id}.png`), out.toPng());
    metas.push({ id: h.id, name: h.name, class: h.class, pivot: [px, py], spots: spotMetas });
  }
  writeFileSync(join(dir, 'meta.json'), JSON.stringify(metas, null, 2) + '\n');
  console.log(`rendered ${metas.length} hulls to ${dir}`);
}

function label(text: string, colour: Rgba, scale = 2): Raster {
  const r = new Raster(textWidth(text) + 1, 6);
  drawText(r, text, 0, 0, colour);
  return r.scaled(scale);
}

function sheets(beforeDir: string, afterDir: string, out: string): void {
  mkdirSync(out, { recursive: true });
  const metas = JSON.parse(readFileSync(join(afterDir, 'meta.json'), 'utf8')) as Meta[];
  const order = ['S', 'M', 'H', 'C'];
  const names: Record<string, string> = { S: 'small', M: 'medium', H: 'heavy', C: 'capital' };
  for (const cls of order) {
    const group = metas.filter((m) => m.class === cls).sort((a, b) => a.name.localeCompare(b.name));
    if (group.length === 0) continue;
    const scale = SCALES[cls]!;
    const cells = group.map((m) => {
      const before = Raster.fromPng(readFileSync(join(beforeDir, `${m.id}.png`)));
      const after = Raster.fromPng(readFileSync(join(afterDir, `${m.id}.png`)));
      const w = Math.max(before.width, after.width) * scale;
      const h = Math.max(before.height, after.height) * scale;
      const gap = 12;
      const cell = new Raster(2 * w + 3 * gap, h + 44);
      cell.fill(PANEL);
      cell.blit(label(m.name.toUpperCase(), TEXT, 3), gap, 8);
      for (const [i, r, tag] of [[0, before, 'BEFORE'], [1, after, 'AFTER']] as const) {
        const x0 = gap + i * (w + gap);
        const area = new Raster(w, h);
        area.fill(SLATE);
        area.blit(r.scaled(scale), Math.floor((w - r.width * scale) / 2), Math.floor((h - r.height * scale) / 2));
        cell.blit(area, x0, 36);
        cell.blit(label(tag, DIM), x0 + w - (textWidth(tag) + 1) * 2 - 4, 40);
      }
      return cell;
    });
    const perRow = 2;
    const gap = 10;
    const rows: Raster[][] = [];
    for (let i = 0; i < cells.length; i += perRow) rows.push(cells.slice(i, i + perRow));
    const width = Math.max(...rows.map((r) => r.reduce((s, c) => s + c.width + gap, gap)));
    const height = rows.reduce((s, r) => s + Math.max(...r.map((c) => c.height)) + gap, gap + 40);
    const sheet = new Raster(width, height);
    sheet.fill([12, 16, 26, 255]);
    sheet.blit(label(`RE-SEAT M6-HARDPOINTS-05 - ${names[cls]!.toUpperCase()} HULLS AT ${scale}X - BEFORE LEFT AND AFTER RIGHT - EVERY SPOT FITTED`, TEXT), gap, 14);
    let y = gap + 40;
    for (const r of rows) {
      let x = gap;
      for (const c of r) {
        sheet.blit(c, x, y);
        x += c.width + gap;
      }
      y += Math.max(...r.map((c) => c.height)) + gap;
    }
    const file = join(out, `reseat-${names[cls]}.png`);
    writeFileSync(file, sheet.toPng());
    console.log(`wrote ${file} (${sheet.width}x${sheet.height})`);
  }
}

const MARK: Rgba = [255, 196, 64, 255];

/** One hull before and after at 8x, `spot` circled in each with its label above (plain words; the 3x5 font is capitals). */
function explain(beforeDir: string, afterDir: string, hullId: string, spot: string, out: string, beforeText: string, afterText: string): void {
  const scale = 8;
  const gap = 48;
  const panels = ([[beforeDir, beforeText], [afterDir, afterText]] as const).map(([dir, text]) => {
    const meta = (JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8')) as Meta[]).find((m) => m.id === hullId);
    if (!meta) throw new Error(`${hullId} is not in ${dir}/meta.json`);
    const s = meta.spots?.find((x) => x.id === spot);
    if (!s) throw new Error(`${hullId} ${spot} is not in ${dir}/meta.json (render it with this tool)`);
    const r = Raster.fromPng(readFileSync(join(dir, `${hullId}.png`)));
    const area = new Raster(r.width * scale, r.height * scale);
    area.fill(SLATE);
    area.blit(r.scaled(scale), 0, 0);
    // A ring round the spot's drawn kit, clear of it by two picture pixels.
    const cx = ((s.box[0] + s.box[2]) / 2) * scale;
    const cy = ((s.box[1] + s.box[3]) / 2) * scale;
    const radius = (Math.hypot(s.box[2] - s.box[0], s.box[3] - s.box[1]) / 2 + 2) * scale;
    for (let y = 0; y < area.height; y++) for (let x = 0; x < area.width; x++) if (Math.abs(Math.hypot(x + 0.5 - cx, y + 0.5 - cy) - radius) <= 3) area.set(x, y, MARK);
    return { area, label: label(text, MARK, 3) };
  });
  const width = panels.reduce((w, p) => w + Math.max(p.area.width, p.label.width) + gap, gap);
  const top = 60;
  const height = top + Math.max(...panels.map((p) => p.label.height + 16 + p.area.height)) + gap;
  const sheet = new Raster(width, height);
  sheet.fill([12, 16, 26, 255]);
  const name = (JSON.parse(readFileSync(join(afterDir, 'meta.json'), 'utf8')) as Meta[]).find((m) => m.id === hullId)!.name;
  sheet.blit(label(`${name} at ${scale}x - ship facing up`, TEXT, 4), gap, 16);
  let x = gap;
  for (const p of panels) {
    sheet.blit(p.label, x, top);
    sheet.blit(p.area, x, top + p.label.height + 16);
    x += Math.max(p.area.width, p.label.width) + gap;
  }
  writeFileSync(out, sheet.toPng());
  console.log(`wrote ${out} (${sheet.width}x${sheet.height})`);
}

if (import.meta.main) {
  const [mode, a, b, c, d, e, f, g] = process.argv.slice(2);
  if (mode === 'render' && a) render(a);
  else if (mode === 'sheets' && a && b && c) sheets(a, b, c);
  else if (mode === 'explain' && a && b && c && d && e && f && g) explain(a, b, c, d, e, f, g);
  else {
    console.error('usage: node tools/qa/reseat-sheet.ts render <dir> | sheets <before-dir> <after-dir> <out-dir> | explain <before-dir> <after-dir> <hull-id> <spot-id> <out.png> <before-text> <after-text>');
    process.exit(1);
  }
}
