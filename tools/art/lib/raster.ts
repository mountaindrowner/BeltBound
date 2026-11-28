import { createHash } from 'node:crypto';
import { PNG } from 'pngjs';

export type Rgba = readonly [number, number, number, number];

export function hexToRgba(hex: string, alpha = 255): Rgba {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
  if (!m) throw new Error(`invalid colour ${hex}`);
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, alpha];
}

/** Explicit RGBA raster at logical pixel resolution. No resampling anywhere. */
export class Raster {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;

  constructor(width: number, height: number) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
      throw new Error(`invalid raster size ${width}x${height}`);
    }
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 4);
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  set(x: number, y: number, c: Rgba): void {
    if (!this.inBounds(x, y)) return;
    const i = (y * this.width + x) * 4;
    this.data[i] = c[0];
    this.data[i + 1] = c[1];
    this.data[i + 2] = c[2];
    this.data[i + 3] = c[3];
  }

  get(x: number, y: number): Rgba {
    if (!this.inBounds(x, y)) return [0, 0, 0, 0];
    const i = (y * this.width + x) * 4;
    return [this.data[i]!, this.data[i + 1]!, this.data[i + 2]!, this.data[i + 3]!];
  }

  alpha(x: number, y: number): number {
    return this.inBounds(x, y) ? this.data[(y * this.width + x) * 4 + 3]! : 0;
  }

  fill(c: Rgba): void {
    for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) this.set(x, y, c);
  }

  /** Copy opaque pixels of `src` with its top-left at (dx, dy). Hard alpha only. */
  blit(src: Raster, dx: number, dy: number): void {
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        const c = src.get(x, y);
        if (c[3] !== 0) this.set(dx + x, dy + y, c);
      }
    }
  }

  /** Decode a PNG into an exact RGBA raster (no colour conversion, no resampling). */
  static fromPng(buffer: Buffer): Raster {
    const png = PNG.sync.read(buffer);
    const out = new Raster(png.width, png.height);
    out.data.set(png.data);
    return out;
  }

  /** Integer nearest-neighbour upscale. */
  scaled(factor: number): Raster {
    const out = new Raster(this.width * factor, this.height * factor);
    for (let y = 0; y < out.height; y++) {
      for (let x = 0; x < out.width; x++) out.set(x, y, this.get(Math.floor(x / factor), Math.floor(y / factor)));
    }
    return out;
  }

  /** Stable content hash over dimensions + raw pixels (independent of PNG encoder). */
  hash(): string {
    const h = createHash('sha256');
    h.update(`${this.width}x${this.height}:`);
    h.update(this.data);
    return h.digest('hex');
  }

  toPng(): Buffer {
    const png = new PNG({ width: this.width, height: this.height });
    png.data = Buffer.from(this.data);
    return PNG.sync.write(png, { colorType: 6, deflateLevel: 9 });
  }

  /** Distinct opaque colours as #rrggbb. */
  colours(): Set<string> {
    // Distinct RGB values first (as integers, in order of first appearance), then one string each: the art build
    // asks this of every image, and building a string per pixel was most of its time.
    const seen = new Set<number>();
    const d = this.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      seen.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
    }
    const set = new Set<string>();
    for (const v of seen) set.add('#' + v.toString(16).padStart(6, '0').toUpperCase());
    return set;
  }

  /** True if any pixel has alpha other than 0 or 255. */
  hasPartialAlpha(): boolean {
    for (let i = 3; i < this.data.length; i += 4) {
      const a = this.data[i]!;
      if (a !== 0 && a !== 255) return true;
    }
    return false;
  }
}
