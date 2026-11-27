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
    const raster = new Raster(width, height);
    for (const f of frames) raster.blit(sorted.find((s) => s.id === f.id)!.raster, f.x, f.y);
    return { raster, frames };
  }
  throw new Error(`atlas does not fit in ${maxSize}x${maxSize}`);
}
