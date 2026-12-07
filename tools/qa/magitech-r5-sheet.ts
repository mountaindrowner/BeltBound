/**
 * node tools/qa/magitech-r5-sheet.ts render <dir>
 * node tools/qa/magitech-r5-sheet.ts sheets <before-dir> <after-dir> <out-dir>
 *
 * Magitech retrofit R5 World review sheets (docs/testing/evidence/m7-world-r5/): the world's recipe-built art before
 * and after its measured-magic layer, at 4x (detail) and at 1x on the game's space colour (the read at game size).
 * - `render`: every compiled sprite of the groups below as a 1x PNG plus `meta.json`, straight from `buildArt()`.
 *   Run once on the tree before the change (the "before") and once after.
 * - `sheets`: one sheet per group (asteroids by ore, large stations, other stations, colony buildings, drones), each
 *   object BEFORE beside AFTER at 4x (buildings 8x, drones 10x) on a slate panel with a game-size strip under it on
 *   space (1x and 2x, or 1x and 4x for the small things); `m7-world-r5-ores.png`, every ore family after the change at
 *   1x and 2x (does each ore still read as its ore); and `m7-world-r5-1x.png`, every object before (top) and after
 *   (bottom) at 1x.
 *
 * Tool-only colours. Offline and deterministic.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildArt } from '../art/lib/build.ts';
import { drawText, textWidth } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';

const SLATE: Rgba = [30, 36, 52, 255];
const PANEL: Rgba = [22, 27, 40, 255];
/** palette space-navy 0: the game's space. */
const SPACE: Rgba = [8, 13, 25, 255];
const BACK: Rgba = [12, 16, 26, 255];
const TEXT: Rgba = [230, 230, 230, 255];
const DIM: Rgba = [150, 160, 180, 255];

const FAMILIES = ['ferrite', 'silicate', 'ice', 'copper', 'carbon', 'quartz', 'nickel', 'volatile', 'xenon', 'reef', 'husk', 'relic'];

interface Meta { id: string; group: string; scale: number }

function groupOf(id: string): { group: string; scale: number } | null {
  if (id.startsWith('station.')) return { group: 'stations', scale: 4 };
  if (id.startsWith('building.')) return { group: 'buildings', scale: 8 };
  if (id.startsWith('drone.')) return { group: 'drones', scale: 10 };
  const m = /^asteroid\.([a-z]+)\.(small|medium|large)(-[bc])?(-rich)?$/.exec(id);
  if (m && FAMILIES.includes(m[1]!)) return { group: 'asteroids', scale: 4 };
  return null;
}

function render(dir: string): void {
  mkdirSync(dir, { recursive: true });
  const build = buildArt();
  if (build.errors.length > 0) throw new Error(build.errors.join('\n'));
  const metas: Meta[] = [];
  for (const [id, s] of build.sprites) {
    const g = groupOf(id);
    if (!g) continue;
    // The big stations (96 px and up) get a sheet of their own.
    if (g.group === 'stations' && Math.max(s.raster.width, s.raster.height) >= 96) g.group = 'stations-large';
    writeFileSync(join(dir, `${id}.png`), s.raster.toPng());
    metas.push({ id, ...g });
  }
  writeFileSync(join(dir, 'meta.json'), JSON.stringify(metas, null, 2) + '\n');
  console.log(`rendered ${metas.length} sprites to ${dir}`);
}

function label(text: string, colour: Rgba, scale = 2): Raster {
  const r = new Raster(textWidth(text) + 1, 6);
  drawText(r, text, 0, 0, colour);
  return r.scaled(scale);
}

function pack(cells: readonly Raster[], maxWidth: number, title: string): Raster {
  const gap = 10;
  const rows: Raster[][] = [];
  let row: Raster[] = [];
  let w = gap;
  for (const c of cells) {
    if (row.length > 0 && w + c.width + gap > maxWidth) {
      rows.push(row);
      row = [];
      w = gap;
    }
    row.push(c);
    w += c.width + gap;
  }
  if (row.length > 0) rows.push(row);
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

function cell(name: string, before: Raster, after: Raster, scale: number): Raster {
  const pad = 6;
  const gap = 10;
  const w = Math.max(before.width, after.width) * scale + 2 * pad;
  const h = Math.max(before.height, after.height) * scale + 2 * pad;
  // The game-size strip: 1x, then 2x (or 4x for the small things drawn bigger above).
  const k2 = scale >= 8 ? 4 : 2;
  const sw = 3 * gap + before.width + after.width + 2 * gap + (before.width + after.width) * k2;
  const strip = new Raster(sw, Math.max(before.height, after.height) * k2 + 2 * gap);
  strip.fill(SPACE);
  let sx = gap;
  for (const [r, k] of [[before, 1], [after, 1], [before, k2], [after, k2]] as const) {
    strip.blit(k === 1 ? r : r.scaled(k), sx, gap);
    sx += r.width * k + gap;
  }
  const out = new Raster(Math.max(2 * w + 3 * gap, strip.width + 2 * gap, textWidth(name) * 2 + 2 * gap), 30 + h + 22 + strip.height + gap);
  out.fill(PANEL);
  out.blit(label(name.toUpperCase(), TEXT), gap, 8);
  for (const [i, r, tag] of [[0, before, 'BEFORE'], [1, after, 'AFTER']] as const) {
    const x0 = gap + i * (w + gap);
    const area = new Raster(w, h);
    area.fill(SLATE);
    area.blit(r.scaled(scale), Math.floor((w - r.width * scale) / 2), Math.floor((h - r.height * scale) / 2));
    out.blit(area, x0, 30);
    out.blit(label(tag, DIM, 1), x0 + w - textWidth(tag) - 4, 32);
  }
  out.blit(label(`${scale}X ABOVE - 1X THEN ${k2}X ON SPACE BELOW`, DIM, 1), gap, 30 + h + 8);
  out.blit(strip, gap, 30 + h + 20);
  return out;
}

function sheets(beforeDir: string, afterDir: string, out: string): void {
  mkdirSync(out, { recursive: true });
  const metas = JSON.parse(readFileSync(join(afterDir, 'meta.json'), 'utf8')) as Meta[];
  const load = (d: string, id: string): Raster => Raster.fromPng(readFileSync(join(d, `${id}.png`)));
  const titles: Record<string, string> = {
    asteroids: 'R5 WORLD - ROCKS BY ORE AT 4X - MEDIUM AND RICH LARGE - BEFORE LEFT AND AFTER RIGHT',
    'stations-large': 'R5 WORLD - LARGE STATIONS AT 4X - BEFORE LEFT AND AFTER RIGHT',
    stations: 'R5 WORLD - STATIONS GATES PROBES AND BUOYS AT 4X - BEFORE LEFT AND AFTER RIGHT',
    buildings: 'R5 WORLD - COLONY BUILDINGS AT 8X - BEFORE LEFT AND AFTER RIGHT',
    drones: 'R5 WORLD - DRONES AT 10X - BEFORE LEFT AND AFTER RIGHT',
  };
  for (const group of Object.keys(titles)) {
    let items = metas.filter((m) => m.group === group);
    if (group === 'asteroids') {
      // Medium and rich large per family, family order as the codex lists them.
      items = FAMILIES.flatMap((f) => items.filter((m) => m.id === `asteroid.${f}.medium` || m.id === `asteroid.${f}.large-rich`));
    } else items.sort((a, b) => a.id.localeCompare(b.id));
    const cells = items.map((m) => cell(m.id.replace(/^[a-z]+\./, ''), load(beforeDir, m.id), load(afterDir, m.id), m.scale));
    const sheet = pack(cells, group === 'stations-large' ? 2100 : group === 'buildings' || group === 'drones' ? 1400 : 1700, titles[group]!);
    const file = join(out, `m7-world-r5-${group}.png`);
    writeFileSync(file, sheet.toPng());
    console.log(`wrote ${file} (${sheet.width}x${sheet.height})`);
  }
  // Ore readability: every family after the change, small, medium, large and rich large, at 1x then 2x on space.
  {
    const gap = 8;
    const sizes = ['small', 'medium', 'large', 'large-rich'];
    const rows = FAMILIES.map((f) => sizes.map((s) => load(afterDir, `asteroid.${f}.${s}`)));
    const rowW = (r: Raster[]): number => r.reduce((s, p) => s + p.width + gap, gap) + r.reduce((s, p) => s + 2 * p.width + gap, gap) + 70;
    const lineup = new Raster(Math.max(...rows.map(rowW)), rows.reduce((s, r) => s + Math.max(...r.map((p) => p.height)) * 2 + gap, 24));
    lineup.fill(SPACE);
    lineup.blit(label('EVERY ORE AFTER R5 - SMALL MEDIUM LARGE RICH - 1X THEN 2X', DIM, 1), gap, 8);
    let y = 24;
    rows.forEach((r, i) => {
      lineup.blit(label(FAMILIES[i]!.toUpperCase(), TEXT, 1), gap, y + 4);
      let x = 70;
      for (const p of r) {
        lineup.blit(p, x, y);
        x += p.width + gap;
      }
      x += gap;
      for (const p of r) {
        lineup.blit(p.scaled(2), x, y);
        x += 2 * p.width + gap;
      }
      y += Math.max(...r.map((p) => p.height)) * 2 + gap;
    });
    const file = join(out, 'm7-world-r5-ores.png');
    writeFileSync(file, lineup.toPng());
    console.log(`wrote ${file} (${lineup.width}x${lineup.height})`);
  }
  // Every object at 1x on space: before above, after below, one row per group.
  const gap = 8;
  const groups = ['asteroids', 'stations-large', 'stations', 'buildings', 'drones'];
  const rows = groups.map((g) => {
    const ids = metas.filter((m) => m.group === g).map((m) => m.id).sort();
    const pics = ids.map((id) => ({ b: load(beforeDir, id), a: load(afterDir, id) }));
    const rowH = Math.max(...pics.map((p) => Math.max(p.b.height, p.a.height)));
    return { g, pics, rowH };
  });
  const width = Math.max(...rows.map((r) => r.pics.reduce((s, p) => s + Math.max(p.b.width, p.a.width) + gap, gap)));
  const capped = Math.min(width, 2400);
  // Wrap each group's pairs to the sheet width.
  type Line = { pics: { b: Raster; a: Raster }[]; h: number; title: string };
  const lines: Line[] = [];
  for (const r of rows) {
    let cur: Line = { pics: [], h: 0, title: r.g.toUpperCase() };
    let x = gap;
    for (const p of r.pics) {
      const pw = Math.max(p.b.width, p.a.width) + gap;
      if (cur.pics.length > 0 && x + pw > capped) {
        lines.push(cur);
        cur = { pics: [], h: 0, title: '' };
        x = gap;
      }
      cur.pics.push(p);
      cur.h = Math.max(cur.h, p.b.height, p.a.height);
      x += pw;
    }
    lines.push(cur);
  }
  const height = lines.reduce((s, l) => s + 2 * l.h + 3 * gap + (l.title ? 12 : 0), 24);
  const strip = new Raster(capped, height);
  strip.fill(SPACE);
  strip.blit(label('ALL R5 OBJECTS AT 1X ON SPACE - EACH PAIR OF ROWS: TOP BEFORE - BOTTOM AFTER', DIM, 1), gap, 8);
  let y = 24;
  for (const l of lines) {
    if (l.title) {
      strip.blit(label(l.title, TEXT, 1), gap, y);
      y += 12;
    }
    let x = gap;
    for (const p of l.pics) {
      strip.blit(p.b, x, y);
      strip.blit(p.a, x, y + l.h + gap);
      x += Math.max(p.b.width, p.a.width) + gap;
    }
    y += 2 * l.h + 3 * gap;
  }
  const file = join(out, 'm7-world-r5-1x.png');
  writeFileSync(file, strip.toPng());
  console.log(`wrote ${file} (${strip.width}x${strip.height})`);
}

if (import.meta.main) {
  const [mode, a, b, c] = process.argv.slice(2);
  if (mode === 'render' && a) render(a);
  else if (mode === 'sheets' && a && b && c) sheets(a, b, c);
  else {
    console.error('usage: node tools/qa/magitech-r5-sheet.ts render <dir> | sheets <before-dir> <after-dir> <out-dir>');
    process.exit(1);
  }
}
