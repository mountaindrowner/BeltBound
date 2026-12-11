import { z } from 'zod';
import type { HullDef, HullTurningDef } from '../domain/content-types.ts';

/**
 * content/hull-turning.json (M7-FLIGHT-TURN): each hull's length nose to tail and the point it turns about, measured
 * from the compiled art by tools/art/hull-turning.ts (which `npm run validate:content` re-runs and compares). Here the
 * file is checked against the hulls: every hull has an entry, no entry names an unknown hull, and the pivot lies on
 * the hull, at or behind its centre and within the aft half (the art's centre of mass, owner 2026-12-11).
 */
const fileSchema = z.strictObject({
  note: z.string().min(1),
  method: z.strictObject({ pivot: z.literal('centre-of-mass') }),
  hulls: z.record(
    z.string().regex(/^hull\.[a-z0-9-]+\.[a-z0-9-]+$/),
    z.strictObject({ lengthPx: z.number().int().min(1).max(400), pivotAftPx: z.number().int().min(0).max(200) }),
  ),
});

/** The parsed hulls with their turning entries; a missing, unknown or impossible entry is an error. */
export function withHullTurning(parsed: readonly Omit<HullDef, 'turning'>[], raw: unknown, errors: string[]): HullDef[] {
  const file = fileSchema.safeParse(raw);
  if (!file.success) {
    errors.push(`hull-turning: content/hull-turning.json is missing or malformed (run node tools/art/hull-turning.ts): ${file.error.message}`);
    return parsed.map((h) => ({ ...h, turning: { lengthPx: 1, pivotAftPx: 0 } }));
  }
  for (const id of Object.keys(file.data.hulls)) if (!parsed.some((h) => h.id === id)) errors.push(`hull-turning: unknown ${id} (run node tools/art/hull-turning.ts)`);
  return parsed.map((h) => {
    const entry: HullTurningDef | undefined = file.data.hulls[h.id];
    if (!entry) {
      errors.push(`${h.id}: no entry in content/hull-turning.json (run node tools/art/hull-turning.ts)`);
      return { ...h, turning: { lengthPx: 1, pivotAftPx: 0 } };
    }
    if (entry.pivotAftPx * 2 > entry.lengthPx) errors.push(`${h.id}: turn pivot ${entry.pivotAftPx} px aft is past half its ${entry.lengthPx} px length`);
    return { ...h, turning: { lengthPx: entry.lengthPx, pivotAftPx: entry.pivotAftPx } };
  });
}
