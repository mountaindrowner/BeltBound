/**
 * npm run art:review
 *
 * Builds contact sheets for human art review at true logical resolution
 * (1x), 2x and 4x nearest-neighbour on the game backdrop colour. Writes the
 * small tracked review sheet art/review/m0-candidates.png and larger working
 * sheets to artifacts/art-review/ (ignored).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildArt, REPO_ROOT } from './lib/build.ts';
import { endgameSheet } from './decal-seats.ts';
import { drawText, textWidth } from './lib/pixel-font.ts';
import { Raster } from './lib/raster.ts';

const build = buildArt();
if (build.errors.length > 0) {
  console.error(build.errors.join('\n'));
  process.exit(1);
}

const backdrop = build.palette.colour('space-navy', 0);
const panel = build.palette.colour('space-navy', 1);
const label = build.palette.colour('steel', 3);
const SCALES = [1, 2, 4];
const GAP = 6;

const order = [
  ...build.loadoutIds,
  ...[...build.sprites.keys()].filter((id) => id.startsWith('hull.')),
  ...[...build.sprites.keys()].filter((id) => id.startsWith('kit.')),
  ...[...build.sprites.keys()].filter((id) => id.startsWith('fx.')),
  ...[...build.sprites.keys()].filter((id) => id.startsWith('asteroid.')),
];

const cells = order.map((id) => {
  const s = build.sprites.get(id)!;
  const text = `${id} ${s.raster.width}x${s.raster.height}`;
  const artWidth = SCALES.reduce((sum, k) => sum + s.raster.width * k + GAP, 0);
  return { s, text, width: Math.max(artWidth, textWidth(text) + GAP), height: s.raster.height * 4 + 12 };
});

const SHEET_W = 640;
let x = GAP;
let y = GAP;
let rowH = 0;
const placed = cells.map((c) => {
  if (x + c.width > SHEET_W) {
    x = GAP;
    y += rowH + GAP;
    rowH = 0;
  }
  const pos = { c, x, y };
  x += c.width + GAP;
  rowH = Math.max(rowH, c.height);
  return pos;
});

const sheet = new Raster(SHEET_W, y + rowH + GAP);
sheet.fill(backdrop);
for (const { c, x: px, y: py } of placed) {
  for (let yy = 0; yy < c.height; yy++) for (let xx = 0; xx < c.width; xx++) if (yy >= c.height - 8) sheet.set(px + xx, py + yy, panel);
  drawText(sheet, c.text, px + 2, py + c.height - 6, label);
  let cx = px;
  for (const k of SCALES) {
    sheet.blit(c.s.raster.scaled(k), cx, py);
    cx += c.s.raster.width * k + GAP;
  }
}

const trackedPath = join(REPO_ROOT, 'art/review/m0-candidates.png');
writeFileSync(trackedPath, sheet.toPng());

// --- Fleet line-up: every flyable hull side by side at 1x and 3x, grouped by tradition. ---
const hullsWithLoadout = new Set(build.loadoutIds.map((id) => id.split('.')[1]));
const fleet = [...build.sprites.keys()]
  .filter((id) => id.startsWith('ship.') || (id.startsWith('hull.') && !hullsWithLoadout.has(id.split('.')[2])))
  .sort((a, b) => makerOf(a).localeCompare(makerOf(b)) || a.localeCompare(b));
function makerOf(id: string): string {
  const hullId = id.startsWith('hull.') ? id : [...build.recipes.values()].find((r) => r.kind === 'hull' && r.id.endsWith(`.${id.split('.')[1]}`))?.id;
  return build.recipes.get(hullId ?? '')?.manufacturer ?? 'unknown';
}
const FLEET_W = 640;
const fleetCells = fleet.map((id) => {
  const s = build.sprites.get(id)!;
  const lines = [id.replace(/^(ship|hull)\./, ''), makerOf(id)];
  return { s, lines, width: Math.max(s.raster.width * 4 + GAP, ...lines.map((l) => textWidth(l) + GAP)), height: s.raster.height * 3 + 18 };
});
let fx = GAP;
let fy = GAP;
let fRow = 0;
const fleetPlaced = fleetCells.map((c) => {
  if (fx + c.width > FLEET_W) {
    fx = GAP;
    fy += fRow + GAP * 2;
    fRow = 0;
  }
  const pos = { c, x: fx, y: fy };
  fx += c.width + GAP;
  fRow = Math.max(fRow, c.height);
  return pos;
});
const fleetSheet = new Raster(FLEET_W, fy + fRow + GAP);
fleetSheet.fill(backdrop);
for (const { c, x: px, y: py } of fleetPlaced) {
  fleetSheet.blit(c.s.raster, px, py + c.height - 16 - c.s.raster.height);
  fleetSheet.blit(c.s.raster.scaled(3), px + c.s.raster.width + GAP, py + c.height - 16 - c.s.raster.height * 3);
  drawText(fleetSheet, c.lines[0]!, px, py + c.height - 13, label);
  drawText(fleetSheet, c.lines[1]!, px, py + c.height - 6, build.palette.colour('space-navy', 3));
}
writeFileSync(join(REPO_ROOT, 'art/review/fleet-candidates.png'), fleetSheet.toPng());

// --- Ship catalogue: every hull in content/hulls.json, grouped by role, at 1x (as in game) and 2x. ---
const catalogue = (JSON.parse(readFileSync(join(REPO_ROOT, 'content/hulls.json'), 'utf8')) as { hulls: { id: string; name: string; role: string; class: string; sprite: string; price: number; acquisition?: { kind: string } }[] }).hulls.map((h) => ({ ...h, price: h.acquisition?.kind === 'story' ? Number.MAX_SAFE_INTEGER : h.price }));
const ROLES = ['common', 'industrial', 'raider', 'military'];
const CAT_W = 640;
const rowsOut: { text: string; items: typeof catalogue }[] = ROLES.map((r) => ({ text: r.toUpperCase(), items: catalogue.filter((h) => h.role === r).sort((a, b) => a.price - b.price) }));
const pieces: { kind: 'label' | 'ship'; x: number; y: number; text?: string; sprite?: Raster; name?: string }[] = [];
let cy = GAP;
for (const row of rowsOut) {
  if (row.items.length === 0) continue;
  pieces.push({ kind: 'label', x: GAP, y: cy, text: row.text });
  cy += 10;
  let cx = GAP;
  let rowH = 0;
  for (const h of row.items) {
    const sprite = build.sprites.get(h.sprite)?.raster;
    if (!sprite) continue;
    const w = Math.max(sprite.width * 2, textWidth(h.name)) + GAP * 2;
    if (cx + w > CAT_W) {
      cx = GAP;
      cy += rowH + 12;
      rowH = 0;
    }
    pieces.push({ kind: 'ship', x: cx, y: cy, sprite, name: `${h.name} ${h.class}` });
    cx += w;
    rowH = Math.max(rowH, sprite.height * 2);
  }
  cy += rowH + 18;
}
const catSheet = new Raster(CAT_W, cy);
catSheet.fill(backdrop);
for (const p of pieces) {
  if (p.kind === 'label') drawText(catSheet, p.text!, p.x, p.y, build.palette.colour('industrial-ochre', 3));
  else {
    catSheet.blit(p.sprite!.scaled(2), p.x, p.y);
    drawText(catSheet, p.name!, p.x, p.y + p.sprite!.height * 2 + 3, label);
  }
}
writeFileSync(join(REPO_ROOT, 'art/review/ship-catalogue.png'), catSheet.toPng());

// PixelLab-assisted portraits (M5-ART-01): one row per character, each expression at 1x and 2x on a panel.
const portraitIds = [...build.images.keys()].filter((f) => f.startsWith('portraits/')).map((f) => f.slice('portraits/'.length, -'.png'.length)).sort();
if (portraitIds.length > 0) {
  const people = [...new Set(portraitIds.map((id) => id.split('.').slice(0, 3).join('.')))];
  const PW = 96;
  const PH = 112;
  const cellW = PW * 3 + GAP * 2;
  const perRow = Math.max(...people.map((who) => portraitIds.filter((id) => id.startsWith(`${who}.`)).length));
  const rowH = PH * 2 + 12 + GAP;
  const portraitSheet = new Raster(GAP + perRow * (cellW + GAP), GAP + people.length * rowH);
  portraitSheet.fill(backdrop);
  people.forEach((who, r) => {
    portraitIds.filter((id) => id.startsWith(`${who}.`)).forEach((id, c) => {
      const raster = build.images.get(`portraits/${id}.png`)!;
      const x = GAP + c * (cellW + GAP);
      const y = GAP + r * rowH;
      for (let py = 0; py < PH * 2; py++) for (let px = 0; px < cellW; px++) portraitSheet.set(x + px, y + py, panel);
      portraitSheet.blit(raster, x + GAP / 2, y + PH);
      portraitSheet.blit(raster.scaled(2), x + PW + GAP, y);
      drawText(portraitSheet, id.replace(/^portrait\./, ''), x, y + PH * 2 + 3, label);
    });
  });
  writeFileSync(join(REPO_ROOT, 'art/review/portrait-candidates.png'), portraitSheet.toPng());
}

// M8-ENDGAME A1: liveries, decals on their seats, monuments and the quest icons (tools/art/decal-seats.ts).
const endgame = endgameSheet(build);
writeFileSync(join(REPO_ROOT, 'art/review/endgame-candidates.png'), endgame.sheet.toPng());

const outDir = join(REPO_ROOT, 'artifacts/art-review');
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'endgame-candidates@2x.png'), endgame.big.toPng());
writeFileSync(join(outDir, 'm0-candidates@3x.png'), sheet.scaled(3).toPng());
writeFileSync(join(outDir, 'fleet-candidates@2x.png'), fleetSheet.scaled(2).toPng());
writeFileSync(join(outDir, 'ship-catalogue@2x.png'), catSheet.scaled(2).toPng());
for (const id of build.loadoutIds) {
  writeFileSync(join(outDir, `${id}@8x.png`), build.sprites.get(id)!.raster.scaled(8).toPng());
}
for (const [file, raster] of build.images) {
  if (file.startsWith('bg/')) writeFileSync(join(outDir, file.replace('bg/', 'bg-').replace('.png', '@2x.png')), raster.scaled(2).toPng());
}
console.log(`art:review wrote ${trackedPath} and working sheets in artifacts/art-review/`);
