import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { hexToRgba, type Rgba } from './raster.ts';

const hex = z.string().regex(/^#[0-9A-F]{6}$/, 'colours are uppercase #RRGGBB');

export const paletteSchema = z.strictObject({
  id: z.string().regex(/^palette\.[a-z0-9.-]+$/),
  version: z.number().int().positive(),
  status: z.enum(['provisional', 'approved']),
  note: z.string(),
  ramps: z.record(z.string().regex(/^[a-z0-9-]+$/), z.array(hex).min(2).max(6)),
});

export type PaletteData = z.infer<typeof paletteSchema>;

export class Palette {
  readonly data: PaletteData;

  constructor(data: PaletteData) {
    this.data = data;
  }

  static load(path: string): Palette {
    return new Palette(paletteSchema.parse(JSON.parse(readFileSync(path, 'utf8'))));
  }

  rampLength(ramp: string): number {
    const r = this.data.ramps[ramp];
    if (!r) throw new Error(`unknown palette ramp "${ramp}"`);
    return r.length;
  }

  /** Colour at a ramp tone, clamped to the ramp's range. Memoised (generators ask per pixel); Rgba is read-only. */
  colour(ramp: string, tone: number): Rgba {
    const key = `${ramp}:${tone}`;
    const hit = this.colours.get(key);
    if (hit) return hit;
    const r = this.data.ramps[ramp];
    if (!r) throw new Error(`unknown palette ramp "${ramp}"`);
    const c = hexToRgba(r[Math.max(0, Math.min(r.length - 1, tone))]!);
    this.colours.set(key, c);
    return c;
  }

  private readonly colours = new Map<string, Rgba>();

  allColours(): Set<string> {
    return new Set(Object.values(this.data.ramps).flat());
  }
}
