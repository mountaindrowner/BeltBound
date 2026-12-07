/**
 * node tools/qa/magitech-r2-sheet.ts render <dir>
 * node tools/qa/magitech-r2-sheet.ts sheets <before-dir> <after-dir> <out-dir>
 *
 * Magitech retrofit R2 owner sheets (docs/design/magitech/r2/): every hull before and after its Magitech layer, as the
 * game draws it with every gun spot fitted (the same render as the re-seat sheets, tools/qa/reseat-sheet.ts).
 * - `render`: one picture per hull at 1x plus `meta.json` (tools/qa/reseat-sheet.ts `render`). Run it once on the tree
 *   before the layer (the "before") and once after.
 * - `sheets`: one sheet per hull class (small, medium, heavy, capital), each hull BEFORE beside AFTER at a whole-number
 *   nearest-neighbour scale (S 6x, M 5x, H and C 4x) on a dark slate, and under them a strip at 1x (and 2x) on the
 *   game's space colour, so the read at game size shows; plus `magitech-r2-1x.png`, all 31 hulls before (top row) and
 *   after (bottom row) at 1x on space.
 *
 * Tool-only colours. Offline and deterministic.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawText, textWidth } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';
import { render } from './reseat-sheet.ts';

const SCALES: Readonly<Record<string, number>> = { S: 6, M: 5, H: 4, C: 4 };
const NAMES: Readonly<Record<string, string>> = { S: 'small', M: 'medium', H: 'heavy', C: 'capital' };
const SLATE: Rgba = [30, 36, 52, 255];
const PANEL: Rgba = [22, 27, 40, 255];
/** palette space-navy 0: the game's space. */
const SPACE: Rgba = [8, 13, 25, 255];
const BACK: Rgba = [12, 16, 26, 255];
const TEXT: Rgba = [230, 230, 230, 255];
const DIM: Rgba = [150, 160, 180, 255];

interface Meta { id: string; name: string; class: string }

function label(text: string, colour: Rgba, scale = 2): Raster {
  const r = new Raster(textWidth(text) + 1, 6);
  drawText(r, text, 0, 0, colour);
  return r.scaled(scale);
}

/** Opaque crop (a 1x picture has a transparent margin round the ship). */
function cropped(r: Raster): Raster {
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
  const out = new Raster(x1 - x0 + 1, y1 - y0 + 1);
  out.blit(r, -x0, -y0);
  return out;
}

function pack(cells: readonly Raster[], perRow: number, title: string): Raster {
  const gap = 10;
  const rows: Raster[][] = [];
  for (let i = 0; i < cells.length; i += perRow) rows.push(cells.slice(i, i + perRow));
  const width = Math.max(...rows.map((r) => r.reduce((s, c) => s + c.width + gap, gap)));
  const height = rows.reduce((s, r) => s + Math.max(...r.map((c) => c.height)) + gap, gap + 40);
  const sheet = new Raster(width, height);
  sheet.fill(BACK);
  sheet.blit(label(title, TEXT), gap, 14);
  let y = gap + 40;
  for (const r of rows) {
    let x = gap;
    for (const c of r) {
      sheet.blit(c, x, y);
      x += c.width + gap;
    }
    y += Math.max(...r.map((c) => c.height)) + gap;
  }
  return sheet;
}

function sheets(beforeDir: string, afterDir: string, out: string): void {
  mkdirSync(out, { recursive: true });
  const metas = JSON.parse(readFileSync(join(afterDir, 'meta.json'), 'utf8')) as Meta[];
  const load = (dir: string, id: string): Raster => cropped(Raster.fromPng(readFileSync(join(dir, `${id}.png`))));
  for (const cls of ['S', 'M', 'H', 'C']) {
    const group = metas.filter((m) => m.class === cls).sort((a, b) => a.name.localeCompare(b.name));
    if (group.length === 0) continue;
    const scale = SCALES[cls]!;
    const cells = group.map((m) => {
      const before = load(beforeDir, m.id);
      const after = load(afterDir, m.id);
      const pad = 8;
      const w = Math.max(before.width, after.width) * scale + 2 * pad;
      const h = Math.max(before.height, after.height) * scale + 2 * pad;
      const gap = 12;
      // The game-size strip: before and after at 1x, then at 2x, on space.
      const sw = before.width * 2 + after.width * 2 + before.width + after.width + 5 * gap;
      const sh = Math.max(before.height, after.height) * 2 + 2 * gap;
      const strip = new Raster(sw, sh);
      strip.fill(SPACE);
      let sx = gap;
      for (const [r, k] of [[before, 1], [after, 1], [before, 2], [after, 2]] as const) {
        strip.blit(k === 1 ? r : r.scaled(2), sx, gap);
        sx += r.width * k + gap;
      }
      const cell = new Raster(Math.max(2 * w + 3 * gap, strip.width + 2 * gap), 36 + h + 26 + strip.height + gap);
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
      cell.blit(label('GAME SIZE - BEFORE AND AFTER AT 1X THEN 2X', DIM), gap, 36 + h + 8);
      cell.blit(strip, gap, 36 + h + 26);
      return cell;
    });
    const sheet = pack(cells, cls === 'C' ? 2 : cls === 'H' ? 2 : 3, `MAGITECH R2 - ${NAMES[cls]!.toUpperCase()} HULLS AT ${scale}X - BEFORE LEFT AND AFTER RIGHT - EVERY GUN SPOT FITTED`);
    const file = join(out, `magitech-r2-${NAMES[cls]}.png`);
    writeFileSync(file, sheet.toPng());
    console.log(`wrote ${file} (${sheet.width}x${sheet.height})`);
  }
  // Every hull at 1x: before above, after below, in class order.
  const order = ['S', 'M', 'H', 'C'];
  const all = [...metas].sort((a, b) => order.indexOf(a.class) - order.indexOf(b.class) || a.name.localeCompare(b.name));
  const gap = 8;
  const pics = all.map((m) => ({ b: load(beforeDir, m.id), a: load(afterDir, m.id) }));
  const rowH = Math.max(...pics.map((p) => Math.max(p.b.height, p.a.height)));
  const strip = new Raster(pics.reduce((s, p) => s + Math.max(p.b.width, p.a.width) + gap, gap), 2 * rowH + 3 * gap + 20);
  strip.fill(SPACE);
  strip.blit(label('ALL HULLS AT 1X ON SPACE - TOP BEFORE - BOTTOM AFTER', DIM, 1), gap, 6);
  let x = gap;
  for (const p of pics) {
    strip.blit(p.b, x, 20 + gap);
    strip.blit(p.a, x, 20 + 2 * gap + rowH);
    x += Math.max(p.b.width, p.a.width) + gap;
  }
  const file = join(out, 'magitech-r2-1x.png');
  writeFileSync(file, strip.toPng());
  console.log(`wrote ${file} (${strip.width}x${strip.height})`);
}

if (import.meta.main) {
  const [mode, a, b, c] = process.argv.slice(2);
  if (mode === 'render' && a) render(a);
  else if (mode === 'sheets' && a && b && c) sheets(a, b, c);
  else {
    console.error('usage: node tools/qa/magitech-r2-sheet.ts render <dir> | sheets <before-dir> <after-dir> <out-dir>');
    process.exit(1);
  }
}
