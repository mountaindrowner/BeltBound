/**
 * node tools/qa/main-mounts-sheet.ts <out.png>
 *
 * M7-MAIN-GUNS review sheet: every hull with its main mount(s) (content/main-mounts.json, as content/hulls.json has
 * them), from the compiled art. Each hull twice: at 1x as the game draws it (an autocannon on every gun mount, the main
 * mounts' on their rings, at rest), and at 4x with the spine (dashed), the middle section's two rows (ticks at the
 * sides) and a bracket round each main mount, its id and how the rule placed it (P promoted owner mark, W wider
 * section, I over an inlay, O overhanging, A anywhere). Tool-only colours for the marks (not game art). Offline and
 * deterministic.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildArt, REPO_ROOT } from '../art/lib/build.ts';
import { drawText, textWidth } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';
import { seatedKit, type KitPart, type KitSeat } from '../../src/render/weapon-mounts.ts';
import type { RegistrySprite } from '../../src/render/asset-registry.ts';
import type { MainMountFile } from '../art/main-mounts.ts';

const SCALE = 4;
const PAD = 14;
const MAX_W = 2400;
const BG: Rgba = [8, 13, 25, 255];
const MAIN: Rgba = [255, 170, 60, 255];
const SPINE: Rgba = [120, 150, 200, 255];
const TEXT: Rgba = [230, 230, 230, 255];
const DIM: Rgba = [150, 160, 180, 255];

interface Slot { id: string; type: string; mount?: string; at?: [number, number]; seat?: KitSeat }
interface Hull { id: string; name: string; class: string; sprite: string; slots: Slot[] }

const out = process.argv[2];
if (!out) throw new Error('usage: node tools/qa/main-mounts-sheet.ts <out.png>');
const art = buildArt();
const registry: Record<string, Pick<RegistrySprite, 'size' | 'pivot' | 'anchors'>> = {};
for (const [id, sp] of art.sprites) registry[id] = { size: [sp.raster.width, sp.raster.height], pivot: sp.pivot, anchors: sp.anchors.map((a) => ({ ...a })) };
const hulls = (JSON.parse(readFileSync(join(REPO_ROOT, 'content/hulls.json'), 'utf8')) as { hulls: Hull[] }).hulls;
const mains = (JSON.parse(readFileSync(join(REPO_ROOT, 'content/main-mounts.json'), 'utf8')) as MainMountFile).hulls;
const order: Record<string, number> = { S: 0, M: 1, H: 2, C: 3 };
const list = [...hulls].sort((a, b) => (order[a.class] ?? 9) - (order[b.class] ?? 9) || a.name.localeCompare(b.name));

/** The hull with every gun kit at rest, at 1x, on a transparent raster the size of the sprite plus a margin. */
function shipWithKits(hull: Hull, margin: number): { r: Raster; pivot: [number, number] } {
  const s = art.sprites.get(hull.sprite)!;
  const r = new Raster(s.raster.width + 2 * margin, s.raster.height + 2 * margin);
  r.blit(s.raster, margin, margin);
  const pivot: [number, number] = [s.pivot[0] + margin, s.pivot[1] + margin];
  const draw = (part: KitPart | null, at: readonly [number, number]): void => {
    const src = part === null ? undefined : art.sprites.get(part.sprite);
    if (!part || !src) return;
    // A right hand draws the same art on its mirrored pivot (src/render/weapon-mounts.ts seatedKit).
    for (let y = 0; y < src.raster.height; y++) for (let x = 0; x < src.raster.width; x++) {
      const sx = x;
      if (src.raster.alpha(sx, y) === 0) continue;
      const tx = pivot[0] + at[0] - part.pivot[0] + x;
      const ty = pivot[1] + at[1] - part.pivot[1] + y;
      if (r.inBounds(tx, ty)) r.set(tx, ty, src.raster.get(sx, y));
    }
  };
  // Edge guns first, then rings, then the guns on them (the game's order).
  const guns = hull.slots.filter((x) => x.type === 'weapon' && x.at && x.mount);
  const kits = guns.map((g) => ({ g, k: seatedKit(registry, 'kit.module.autocannon', g.seat, g.mount ?? null) }));
  for (const { g, k } of kits) if (g.seat?.on !== 'top') draw(k.base, g.at!);
  for (const { g, k } of kits) if (g.seat?.on !== 'top') draw(k.gun, g.at!);
  for (const { g, k } of kits) if (g.seat?.on === 'top') draw(k.base, g.at!);
  for (const { g, k } of kits) if (g.seat?.on === 'top') draw(k.gun, g.at!);
  return { r, pivot };
}

const MARGIN = 6;
const cells: { hull: Hull; x: number; y: number; w: number; h: number }[] = [];
let x = PAD;
let y = PAD + 30;
let rowH = 0;
for (const hull of list) {
  const s = art.sprites.get(hull.sprite)!;
  const w1 = s.raster.width + 2 * MARGIN;
  const h1 = s.raster.height + 2 * MARGIN;
  const w = Math.max(w1 + 8 + w1 * SCALE, textWidth(hull.name) * 2 + 8, 200);
  const h = h1 * SCALE + 46;
  if (x + w > MAX_W && x > PAD) {
    x = PAD;
    y += rowH + PAD;
    rowH = 0;
  }
  cells.push({ hull, x, y, w, h });
  x += w + PAD;
  rowH = Math.max(rowH, h);
}
const sheet = new Raster(Math.max(...cells.map((c) => c.x + c.w)) + PAD, y + rowH + PAD);
sheet.fill(BG);
const text = (t: string, tx: number, ty: number, c: Rgba, scale = 2): void => {
  const l = new Raster(textWidth(t) + 1, 6);
  drawText(l, t, 0, 0, c);
  sheet.blit(scale === 1 ? l : l.scaled(scale), tx, ty);
};
text('MAIN MOUNTS (M7-MAIN-GUNS, CANDIDATE): 1X AS DRAWN, 4X WITH SPINE, MIDDLE SECTION AND MAIN BRACKETS', PAD, PAD, TEXT);
text('P PROMOTED OWNER MARK  W WIDER SECTION  I OVER INLAY  O OVERHANGS  A ANYWHERE IN SECTION', PAD, PAD + 14, DIM);
for (const cell of cells) {
  const { hull } = cell;
  const e = mains[hull.id];
  const { r, pivot } = shipWithKits(hull, MARGIN);
  text(`${hull.name.toUpperCase()} ${hull.class}`, cell.x, cell.y, TEXT);
  const tags = (e?.mounts ?? []).map((m) => `${m.id}${m.promotes ? ' P' : ''}${{ clean: '', wide: ' W', inlay: ' I', overhang: ' O', anywhere: ' A' }[m.level] ?? ''}`).join(', ');
  text(tags, cell.x, cell.y + 14, MAIN, 1);
  const top = cell.y + 26;
  sheet.blit(r, cell.x, top);
  const bx = cell.x + r.width + 8;
  const big = r.scaled(SCALE);
  sheet.blit(big, bx, top);
  if (!e) continue;
  const px = (ax: number, ay: number): [number, number] => [bx + (pivot[0] + ax) * SCALE, top + (pivot[1] + ay) * SCALE];
  // Spine, dashed, over empty space only.
  for (let yy = 0; yy < big.height; yy++) {
    const [sx] = px(e.spine, 0);
    if (Math.floor(yy / 4) % 2 === 0 && big.alpha(sx - bx, yy) === 0) sheet.set(sx, top + yy, SPINE);
  }
  // The middle section's rows, as ticks at both sides.
  for (const row of e.middle) {
    const [, ty] = px(0, row);
    for (let k = 0; k < 10; k++) {
      sheet.set(bx + k, ty, SPINE);
      sheet.set(bx + big.width - 1 - k, ty, SPINE);
    }
  }
  // A bracket round each main mount's ring (14 px at 1x).
  for (const m of e.mounts) {
    const [cx, cy] = px(m.at[0], m.at[1]);
    const half = 7 * SCALE;
    for (let k = 0; k < 10; k++) {
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        sheet.set(cx + sx * half - sx * k, cy + sy * half, MAIN);
        sheet.set(cx + sx * half, cy + sy * half - sy * k, MAIN);
      }
    }
  }
}
writeFileSync(out, sheet.toPng());
console.log(`wrote ${out} (${sheet.width}x${sheet.height}, ${cells.length} hulls)`);
