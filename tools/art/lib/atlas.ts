import { Raster } from './raster.ts';

export interface AtlasFrame {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface AtlasResult {
  readonly raster: Raster;
  readonly frames: readonly AtlasFrame[];
}

function nextPow2(v: number): number {
  let p = 1;
  while (p < v) p *= 2;
  return p;
}

/**
 * Deterministic shelf packer. Frames are sorted by height then id, separated
 * by transparent padding so nearest-neighbour sampling of rotated sprites
 * never bleeds into a neighbour.
 */
export function packAtlas(sprites: readonly { id: string; raster: Raster }[], padding = 2, maxSize = 2048): AtlasResult {
  const sorted = [...sprites].sort((a, b) => b.raster.height - a.raster.height || a.id.localeCompare(b.id));
  const area = sorted.reduce((sum, s) => sum + (s.raster.width + padding) * (s.raster.height + padding), 0);
  let width = Math.max(64, nextPow2(Math.ceil(Math.sqrt(area))));

  for (; width <= maxSize; width *= 2) {
    const frames: AtlasFrame[] = [];
    let x = padding;
    let y = padding;
    let shelf = 0;
    let fits = true;
    for (const s of sorted) {
      if (s.raster.width + padding * 2 > width) {
        fits = false;
        break;
      }
      if (x + s.raster.width + padding > width) {
        x = padding;
        y += shelf + padding;
        shelf = 0;
      }
      frames.push({ id: s.id, x, y, w: s.raster.width, h: s.raster.height });
      x += s.raster.width + padding;
      shelf = Math.max(shelf, s.raster.height);
    }
    const height = nextPow2(y + shelf + padding);
    if (!fits || height > maxSize) continue;
    return draw(sorted, frames, width, height);
  }
  // Shelves waste the space beside a tall sprite. When they no longer fit the largest page (M7-STATION-04: Helix Gate's
  // 602x610 port beside the other ports), pack the same order bottom-left on a skyline instead, still deterministic and
  // still inside one page. Atlases that fit on shelves keep exactly the layout they had.
  const sky = skyline(sorted, padding, maxSize);
  if (sky !== null) return draw(sorted, sky.frames, maxSize, nextPow2(sky.height));
  throw new Error(`atlas does not fit in ${maxSize}x${maxSize}`);
}

function draw(sorted: readonly { id: string; raster: Raster }[], frames: AtlasFrame[], width: number, height: number): AtlasResult {
  const byId = new Map(sorted.map((s) => [s.id, s.raster]));
  const raster = new Raster(width, height);
  for (const f of frames) raster.blit(byId.get(f.id)!, f.x, f.y);
  return { raster, frames };
}

/**
 * Bottom-left skyline packing on a `size` square page: each sprite (in the given order) goes where its top edge would
 * be lowest, ties to the left; `padding` of clear pixels round every sprite. Null when it does not fit.
 */
function skyline(sorted: readonly { id: string; raster: Raster }[], padding: number, size: number): { frames: AtlasFrame[]; height: number } | null {
  // Segments of the skyline, left to right, covering [padding, size): the lowest free y over each.
  let segs: { x: number; y: number; w: number }[] = [{ x: padding, y: padding, w: size - padding }];
  const frames: AtlasFrame[] = [];
  let height = padding;
  for (const s of sorted) {
    const w = s.raster.width + padding;
    const h = s.raster.height + padding;
    let best: { x: number; y: number } | null = null;
    for (let i = 0; i < segs.length; i++) {
      const x = segs[i]!.x;
      if (x + w > size) break;
      let y = 0;
      for (let j = i; j < segs.length && segs[j]!.x < x + w; j++) y = Math.max(y, segs[j]!.y);
      if (y + h > size) continue;
      if (best === null || y < best.y) best = { x, y };
    }
    if (best === null) return null;
    frames.push({ id: s.id, x: best.x, y: best.y, w: s.raster.width, h: s.raster.height });
    height = Math.max(height, best.y + h);
    // Raise the skyline over [x, x + w) to the sprite's bottom edge.
    const x0 = best.x;
    const x1 = best.x + w;
    const next: { x: number; y: number; w: number }[] = [];
    for (const g of segs) {
      const gx1 = g.x + g.w;
      if (gx1 <= x0 || g.x >= x1) {
        next.push(g);
        continue;
      }
      if (g.x < x0) next.push({ x: g.x, y: g.y, w: x0 - g.x });
      if (gx1 > x1) next.push({ x: x1, y: g.y, w: gx1 - x1 });
    }
    next.push({ x: x0, y: best.y + h, w });
    next.sort((a, b) => a.x - b.x);
    segs = [];
    for (const g of next) {
      const last = segs[segs.length - 1];
      if (last !== undefined && last.y === g.y && last.x + last.w === g.x) last.w += g.w;
      else segs.push({ ...g });
    }
  }
  return { frames, height };
}
