import { z } from 'zod';
import { arcsContain, arcsSpan, gunArcs, unionArcs } from '../domain/arc-set.ts';
import type { ArcDef, CombatRulesDef, EnemyDef, HullDef, HullSlotDef } from '../domain/content-types.ts';

export { gunArcs };

/**
 * content/hull-arcs.json (M6-COMBAT-05): the bearings each hull's gun hardpoints and mining emitter clear the hull,
 * cast from the art by tools/art/hull-arcs.ts (which `npm run validate:content` re-runs and compares). Here they are
 * checked against the hulls and combined with each mount kind's cap into the arcs the simulation uses. Content loaded
 * without the file (some validation tests) keeps the caps alone.
 */

const point = z.tuple([z.number().int().min(-200).max(200), z.number().int().min(-200).max(200)]);
/** Arcs cast from whole degrees: centres on half degrees, widths whole. */
const clearArc = z.strictObject({ centre: z.number().min(-180).max(180).multipleOf(0.5), width: z.number().int().min(0).max(360) });
const hardpoint = z.strictObject({ at: point, platePx: z.number().min(0).max(20), raised: z.boolean(), clear: z.array(clearArc).max(16) });
const fileSchema = z.strictObject({
  note: z.string().min(1),
  method: z.record(z.string(), z.number()),
  hulls: z.record(
    z.string().regex(/^hull\.[a-z0-9-]+\.[a-z0-9-]+$/),
    z.strictObject({ sprites: z.array(z.string().min(1)).min(1), guns: z.record(z.string().regex(/^weapon-\d+$/), hardpoint), cutter: hardpoint.optional() }),
  ),
});

/** The smallest reach a mining emitter may have past its hull: one that can hardly cut is an art or content mistake. */
export const MIN_CUTTER_SPAN_DEG = 90;

type ParsedHull = Omit<HullDef, 'cutter'>;

/** Hulls with their slots' arcs and their cutter, from the parsed hulls and the raw hull-arcs file (absent: caps only). */
export function withHullArcs(parsed: readonly ParsedHull[], raw: unknown, combat: CombatRulesDef, errors: string[]): HullDef[] {
  if (raw === undefined) return parsed.map((h) => ({ ...h, cutter: null }));
  const file = fileSchema.parse(raw);
  for (const id of Object.keys(file.hulls)) if (!parsed.some((h) => h.id === id)) errors.push(`hull-arcs: unknown ${id} (run node tools/art/hull-arcs.ts)`);
  return parsed.map((h) => {
    const entry = file.hulls[h.id];
    if (!entry) {
      errors.push(`${h.id}: no arcs in content/hull-arcs.json (run node tools/art/hull-arcs.ts)`);
      return { ...h, cutter: null };
    }
    const sprites = [h.sprite, ...[...new Set(Object.values(h.spriteByModule))].sort()];
    if (JSON.stringify(sprites) !== JSON.stringify(entry.sprites)) errors.push(`${h.id}: hull arcs were cast from ${entry.sprites.join(', ')}, not ${sprites.join(', ')}`);
    const guns = new Set<string>();
    const slots = h.slots.map((slot): HullSlotDef => {
      if (slot.type !== 'weapon' || slot.mount === undefined) return slot;
      const g = entry.guns[slot.id];
      guns.add(slot.id);
      if (!g) {
        errors.push(`${h.id}: ${slot.id} has no arcs in content/hull-arcs.json`);
        return slot;
      }
      if (slot.at === undefined || g.at[0] !== slot.at[0] || g.at[1] !== slot.at[1]) errors.push(`${h.id}: ${slot.id} arcs were cast at ${g.at.join(',')}, not at its hardpoint`);
      return { ...slot, clear: g.clear, arcs: gunArcs(combat, slot.mount, g.clear) };
    });
    for (const id of Object.keys(entry.guns)) if (!guns.has(id)) errors.push(`${h.id}: hull arcs list ${id}, which is not one of its weapon slots`);
    const mining = h.slots.some((x) => x.type === 'mining');
    if (mining !== (entry.cutter !== undefined)) errors.push(`${h.id}: ${mining ? 'a mining hull needs' : 'only a mining hull has'} cutter arcs`);
    const cutter = mining && entry.cutter ? { at: entry.cutter.at, arcs: entry.cutter.clear } : null;
    if (cutter && arcsSpan(cutter.arcs) < MIN_CUTTER_SPAN_DEG) errors.push(`${h.id}: its mining emitter reaches only ${arcsSpan(cutter.arcs)}° past its hull (at least ${MIN_CUTTER_SPAN_DEG}°)`);
    if (cutter && !arcsContain(cutter.arcs, 0)) errors.push(`${h.id}: its mining emitter must reach dead ahead (flying at a rock brings it to bear)`);
    return { ...h, slots, cutter };
  });
}

/**
 * A hostile's firing arcs (the same rule as yours): its mount kind's arcs, widened inside the kind's cap to what any of
 * its hull's gun hardpoints clears (a hostile flying a hull's art; the hull is found by sprite as `hostileHardpoint`
 * finds it). A creature, a construct, or a hull without cast arcs keeps the kind's arcs.
 */
export function enemyArcs(def: Omit<EnemyDef, 'arcs'>, hulls: ReadonlyMap<string, HullDef>, combat: CombatRulesDef): readonly ArcDef[] {
  const hull = [...hulls.values()].find((h) => h.sprite === def.sprite);
  const clear = hull?.slots.flatMap((s) => (s.type === 'weapon' && s.clear !== undefined ? [s.clear] : [])) ?? [];
  return clear.length === 0 ? combat.mounts[def.mount.kind].arcs : gunArcs(combat, def.mount.kind, unionArcs(clear));
}
