/**
 * node tools/qa/magitech-r2b-sheet.ts <out-dir> [hull-id,hull-id,...]
 *
 * Magitech retrofit R2b owner sheets (docs/design/magitech/r2b/): every hull before (R2, as the game drew it) and after
 * its signature magic piece, with every gun spot fitted (the re-seat render, tools/qa/reseat-sheet.ts). The piece is a
 * render-time overlay, so "before" is the compiled hull picture and "after" is the same picture with the piece's still
 * frame (the Reduce motion pose) laid on it exactly as the game layers it: the far half only where hull and guns leave
 * space, the near half over them. The look is the hull's own (src/render/ship-magic.ts `magicLook` with no flier).
 *
 * Writes, per hull class (small, medium, heavy, capital):
 * - `magitech-r2b-<class>.png`: BEFORE beside AFTER at a whole-number scale (S 6x, M 5x, H and C 4x) on a dark slate,
 *   and under them a strip on the game's space colour at 1x then 2x (before, after);
 * - `magitech-r2b-motion-<class>.png`: four frames of the loop (0, 1.2, 2.4 and 3.6 s) side by side per hull, so the
 *   bob, turn, pulse and ring show;
 * and `magitech-r2b-1x.png`: all 31 hulls at 1x on space, before above and after below.
 *
 * Tool-only colours. Offline and deterministic.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildArt } from '../art/lib/build.ts';
import { signatureMagic } from '../art/lib/magitech.ts';
import { drawText, textWidth } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';
import { magicLook, magicSheet, SIGNATURE, type MagicLook, type MagicSheet, type RegistryMagic } from '../../src/render/ship-magic.ts';
import { render } from './reseat-sheet.ts';

const SCALES: Readonly<Record<string, number>> = { S: 6, M: 5, H: 4, C: 4 };
const MOTION_SCALES: Readonly<Record<string, number>> = { S: 4, M: 3, H: 3, C: 2 };
const NAMES: Readonly<Record<string, string>> = { S: 'small', M: 'medium', H: 'heavy', C: 'capital' };
const SLATE: Rgba = [30, 36, 52, 255];
const PANEL: Rgba = [22, 27, 40, 255];
/** palette space-navy 0: the game's space. */
const SPACE: Rgba = [8, 13, 25, 255];
const BACK: Rgba = [12, 16, 26, 255];
const TEXT: Rgba = [230, 230, 230, 255];
const DIM: Rgba = [150, 160, 180, 255];
/** The frames the motion sheet shows. */
export const MOTION_FRAMES = [0, 12, 24, 36] as const;

interface Meta { id: string; name: string; class: string; pivot: [number, number] }

function label(text: string, colour: Rgba, scale = 2): Raster {
  const r = new Raster(textWidth(text) + 1, 6);
  drawText(r, text, 0, 0, colour);
  return r.scaled(scale);
}

/** Lay one frame of a piece on a picture whose sprite pivot is at (px, py): far where the picture is empty, near over it. */
export function overlay(picture: Raster, sheet: MagicSheet, frame: number, px: number, py: number): Raster {
  const out = new Raster(picture.width, picture.height);
  out.blit(picture, 0, 0);
  const put = (cells: Uint32Array, under: boolean): void => {
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i]!;
      if (c === 0) continue;
      const x = px + sheet.x + (i % sheet.w);
      const y = py + sheet.y + Math.floor(i / sheet.w);
      if (!out.inBounds(x, y)) continue;
      if (under && picture.alpha(x, y) > 0) continue;
      out.set(x, y, [(c >> 16) & 255, (c >> 8) & 255, c & 255, 255]);
    }
  };
  put(sheet.far[frame]!, true);
  put(sheet.near[frame]!, false);
  return out;
}

/** Crop two pictures to the union of their opaque boxes (so before and after line up). */
function cropPair(a: Raster, b: Raster): [Raster, Raster] {
  let x0 = a.width;
  let y0 = a.height;
  let x1 = -1;
  let y1 = -1;
  for (const r of [a, b]) {
    for (let y = 0; y < r.height; y++) {
      for (let x = 0; x < r.width; x++) {
        if (r.alpha(x, y) === 0) continue;
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    }
  }
  const crop = (r: Raster): Raster => {
    const out = new Raster(x1 - x0 + 1, y1 - y0 + 1);
    out.blit(r, -x0, -y0);
    return out;
  };
  return [crop(a), crop(b)];
}

function pack(cells: readonly Raster[], perRow: number, title: string): Raster {
  const gap = 10;
  const rows: Raster[][] = [];
  for (let i = 0; i < cells.length; i += perRow) rows.push(cells.slice(i, i + perRow));
  const width = Math.max(textWidth(title) * 2 + 2 * gap, ...rows.map((r) => r.reduce((s, c) => s + c.width + gap, gap)));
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

/** Each content hull's picture (guns fitted), its signature and the sheet of its own look. */
export function hullPictures(dir: string): { meta: Meta; picture: Raster; magic: RegistryMagic | null; look: MagicLook | null; sheet: MagicSheet | null }[] {
  render(dir);
  const art = buildArt();
  const metas = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8')) as Meta[];
  return metas.map((meta) => {
    const recipe = art.recipes.get(meta.id)!;
    const magic = recipe.magitech ? signatureMagic(recipe.magitech, recipe.pivot, art.palette, recipe.size[0]) : null;
    const look = magic ? magicLook(magic, undefined, true) : null;
    return { meta, picture: Raster.fromPng(readFileSync(join(dir, `${meta.id}.png`))), magic, look, sheet: magic && look ? magicSheet(magic, look) : null };
  });
}

function sheets(out: string, only: readonly string[]): void {
  mkdirSync(out, { recursive: true });
  const tmp = mkdtempSync(join(tmpdir(), 'r2b-'));
  const all = hullPictures(tmp).filter((h) => only.length === 0 || only.includes(h.meta.id));
  rmSync(tmp, { recursive: true, force: true });
  const after = (h: (typeof all)[number], frame: number): Raster => (h.sheet ? overlay(h.picture, h.sheet, frame, h.meta.pivot[0], h.meta.pivot[1]) : h.picture);
  for (const cls of ['S', 'M', 'H', 'C']) {
    const group = all.filter((h) => h.meta.class === cls).sort((a, b) => a.meta.name.localeCompare(b.meta.name));
    if (group.length === 0) continue;
    const scale = SCALES[cls]!;
    const cells = group.map((h) => {
      const [before, after1] = cropPair(h.picture, after(h, SIGNATURE.still));
      const pad = 8;
      const w = before.width * scale + 2 * pad;
      const hh = before.height * scale + 2 * pad;
      const gap = 12;
      const sw = before.width * 6 + 5 * gap;
      const sh = before.height * 2 + 2 * gap;
      const strip = new Raster(sw, sh);
      strip.fill(SPACE);
      let sx = gap;
      for (const [r, k] of [[before, 1], [after1, 1], [before, 2], [after1, 2]] as const) {
        strip.blit(k === 1 ? r : r.scaled(2), sx, gap);
        sx += r.width * k + gap;
      }
      const cell = new Raster(Math.max(2 * w + 3 * gap, strip.width + 2 * gap), 36 + hh + 26 + strip.height + gap);
      cell.fill(PANEL);
      cell.blit(label(h.meta.name.toUpperCase(), TEXT, 3), gap, 8);
      for (const [i, r, tag] of [[0, before, 'BEFORE'], [1, after1, 'AFTER']] as const) {
        const x0 = gap + i * (w + gap);
        const area = new Raster(w, hh);
        area.fill(SLATE);
        area.blit(r.scaled(scale), pad, pad);
        cell.blit(area, x0, 36);
        cell.blit(label(tag, DIM), x0 + w - (textWidth(tag) + 1) * 2 - 4, 40);
      }
      cell.blit(label('GAME SIZE - BEFORE AND AFTER AT 1X THEN 2X', DIM), gap, 36 + hh + 8);
      cell.blit(strip, gap, 36 + hh + 26);
      return cell;
    });
    const sheet = pack(cells, cls === 'C' || cls === 'H' ? 2 : 3, `MAGITECH R2B - ${NAMES[cls]!.toUpperCase()} HULLS AT ${scale}X - BEFORE (R2) LEFT - AFTER (SIGNATURE PIECE, STILL POSE) RIGHT - EVERY GUN SPOT FITTED`);
    const file = join(out, `magitech-r2b-${NAMES[cls]}.png`);
    writeFileSync(file, sheet.toPng());
    console.log(`wrote ${file} (${sheet.width}x${sheet.height})`);

    // Motion: four frames of the loop per hull.
    const ms = MOTION_SCALES[cls]!;
    const motion = group.map((h) => {
      const frames = MOTION_FRAMES.map((f) => after(h, f));
      const gap = 10;
      const cell = new Raster(4 * (h.picture.width * ms + gap) + gap, 36 + h.picture.height * ms + gap);
      cell.fill(PANEL);
      cell.blit(label(`${h.meta.name.toUpperCase()} - 0 / 1.2 / 2.4 / 3.6 S`, TEXT, 2), gap, 10);
      frames.forEach((f, i) => {
        const area = new Raster(h.picture.width * ms, h.picture.height * ms);
        area.fill(SPACE);
        area.blit(f.scaled(ms), 0, 0);
        cell.blit(area, gap + i * (h.picture.width * ms + gap), 32);
      });
      return cell;
    });
    const msheet = pack(motion, cls === 'S' ? 2 : 1, `MAGITECH R2B - ${NAMES[cls]!.toUpperCase()} HULLS - FOUR FRAMES OF THE 4.8 S LOOP AT ${ms}X ON SPACE`);
    const mfile = join(out, `magitech-r2b-motion-${NAMES[cls]}.png`);
    writeFileSync(mfile, msheet.toPng());
    console.log(`wrote ${mfile} (${msheet.width}x${msheet.height})`);
  }
  if (only.length > 0) return;
  // Every hull at 1x: before above, after below, in class order.
  const order = ['S', 'M', 'H', 'C'];
  const sorted = [...all].sort((a, b) => order.indexOf(a.meta.class) - order.indexOf(b.meta.class) || a.meta.name.localeCompare(b.meta.name));
  const gap = 8;
  const pics = sorted.map((h) => cropPair(h.picture, after(h, SIGNATURE.still)));
  const rowH = Math.max(...pics.map(([b]) => b.height));
  const strip = new Raster(pics.reduce((s, [b]) => s + b.width + gap, gap), 2 * rowH + 3 * gap + 20);
  strip.fill(SPACE);
  strip.blit(label('ALL HULLS AT 1X ON SPACE - TOP BEFORE (R2) - BOTTOM AFTER (R2B)', DIM, 1), gap, 6);
  let x = gap;
  for (const [b, a] of pics) {
    strip.blit(b, x, 20 + gap);
    strip.blit(a, x, 20 + 2 * gap + rowH);
    x += b.width + gap;
  }
  const file = join(out, 'magitech-r2b-1x.png');
  writeFileSync(file, strip.toPng());
  console.log(`wrote ${file} (${strip.width}x${strip.height})`);
}

if (import.meta.main) {
  const [out, list] = process.argv.slice(2);
  if (!out) {
    console.error('usage: node tools/qa/magitech-r2b-sheet.ts <out-dir> [hull-id,hull-id,...]');
    process.exit(1);
  }
  sheets(out, list ? list.split(',') : []);
}
