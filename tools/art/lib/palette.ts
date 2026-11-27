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

  /** Colour at a ramp tone, clamped to the ramp's range. */
  colour(ramp: string, tone: number): Rgba {
    const r = this.data.ramps[ramp];
    if (!r) throw new Error(`unknown palette ramp "${ramp}"`);
    return hexToRgba(r[Math.max(0, Math.min(r.length - 1, tone))]!);
  }

  allColours(): Set<string> {
    return new Set(Object.values(this.data.ramps).flat());
  }
}
