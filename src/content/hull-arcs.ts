import { z } from 'zod';
import { arcsContain, arcsSpan, gunArcs, unionArcs } from '../domain/arc-set.ts';
import type { ArcDef, CombatRulesDef, EnemyDef, ExtraMountDef, HullDef, HullSlotDef } from '../domain/content-types.ts';

export { gunArcs };

/**
 * content/hull-arcs.json (M6-COMBAT-05, M6-HARDPOINTS-01): the bearings each hull's gun hardpoints, mining emitters and
 * planned extra spots clear the hull, cast from the art by tools/art/hull-arcs.ts (which `npm run validate:content`
 * re-runs and compares). Here they are checked against the hulls and combined with each mount kind's cap into the arcs
 * the simulation uses. Content loaded without the file (some validation tests) keeps the caps alone.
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
    z.strictObject({
      sprites: z.array(z.string().min(1)).min(1),
      /** Weapon slots: `weapon-N`, a main mount's `main-N`, or an extra spot promoted to a main mount (M7-MAIN-GUNS). */
      guns: z.record(z.string().regex(/^(weapon|main|extra)-\d+$/), hardpoint),
      /** Each mining slot's emitter (M6-HARDPOINTS-01). */
      mining: z.record(z.string().regex(/^mining-\d+$/), hardpoint).optional(),
      /** Planned extra spots (M6-HARDPOINTS-01), cast so later shipyard work can use them. */
      extras: z.record(z.string().regex(/^extra-\d+$/), hardpoint).optional(),
    }),
  ),
});

/** The smallest reach a mining emitter may have past its hull: one that can hardly cut is an art or content mistake. */
export const MIN_CUTTER_SPAN_DEG = 90;

const sameAt = (a: readonly [number, number] | undefined, b: readonly [number, number]): boolean => a !== undefined && a[0] === b[0] && a[1] === b[1];

/** Hulls with their slots' arcs (guns and mining emitters) and their extra spots' arcs, from the parsed hulls and the raw hull-arcs file (absent: caps only). */
export function withHullArcs(parsed: readonly HullDef[], raw: unknown, combat: CombatRulesDef, errors: string[]): HullDef[] {
  if (raw === undefined) return [...parsed];
  const file = fileSchema.parse(raw);
  for (const id of Object.keys(file.hulls)) if (!parsed.some((h) => h.id === id)) errors.push(`hull-arcs: unknown ${id} (run node tools/art/hull-arcs.ts)`);
  return parsed.map((h) => {
    const entry = file.hulls[h.id];
    if (!entry) {
      errors.push(`${h.id}: no arcs in content/hull-arcs.json (run node tools/art/hull-arcs.ts)`);
      return h;
    }
    const sprites = [h.sprite, ...[...new Set(Object.values(h.spriteByModule))].sort()];
    if (JSON.stringify(sprites) !== JSON.stringify(entry.sprites)) errors.push(`${h.id}: hull arcs were cast from ${entry.sprites.join(', ')}, not ${sprites.join(', ')}`);
    const seen = new Set<string>();
    const slots = h.slots.map((slot): HullSlotDef => {
      if (slot.type === 'weapon' && slot.mount !== undefined) {
        const g = entry.guns[slot.id];
        seen.add(slot.id);
        if (!g) {
          errors.push(`${h.id}: ${slot.id} has no arcs in content/hull-arcs.json`);
          return slot;
        }
        if (!sameAt(slot.at, g.at)) errors.push(`${h.id}: ${slot.id} arcs were cast at ${g.at.join(',')}, not at its hardpoint`);
        return { ...slot, clear: g.clear, arcs: gunArcs(combat, slot.mount, g.clear) };
      }
      if (slot.type !== 'mining') return slot;
      seen.add(slot.id);
      const m = entry.mining?.[slot.id];
      if (slot.at === undefined) {
        errors.push(`${h.id}: mining slot ${slot.id} needs its emitter position (at)`);
        return slot;
      }
      if (!m) {
        errors.push(`${h.id}: ${slot.id}'s mining emitter has no arcs in content/hull-arcs.json`);
        return slot;
      }
      if (!sameAt(slot.at, m.at)) errors.push(`${h.id}: ${slot.id} emitter arcs were cast at ${m.at.join(',')}, not at its emitter`);
      if (arcsSpan(m.clear) < MIN_CUTTER_SPAN_DEG) errors.push(`${h.id}: its mining emitter ${slot.id} reaches only ${arcsSpan(m.clear)}° past its hull (at least ${MIN_CUTTER_SPAN_DEG}°)`);
      if (!arcsContain(m.clear, 0)) errors.push(`${h.id}: its mining emitter ${slot.id} must reach dead ahead (flying at a rock brings it to bear)`);
      return { ...slot, clear: m.clear, arcs: m.clear };
    });
    for (const id of [...Object.keys(entry.guns), ...Object.keys(entry.mining ?? {})]) if (!seen.has(id)) errors.push(`${h.id}: hull arcs list ${id}, which is not one of its ${id.startsWith('mining') ? 'mining' : 'weapon'} slots`);
    const extraMounts = h.extraMounts.map((e): ExtraMountDef => {
      const x = entry.extras?.[e.id];
      if (!x) {
        errors.push(`${h.id}: extra spot ${e.id} has no arcs in content/hull-arcs.json`);
        return e;
      }
      if (!sameAt(e.at, x.at)) errors.push(`${h.id}: extra spot ${e.id} arcs were cast at ${x.at.join(',')}, not at the spot`);
      return { ...e, clear: x.clear, arcs: gunArcs(combat, e.mount, x.clear) };
    });
    for (const id of Object.keys(entry.extras ?? {})) if (!h.extraMounts.some((e) => e.id === id)) errors.push(`${h.id}: hull arcs list ${id}, which is not one of its extra spots`);
    return { ...h, slots, extraMounts };
  });
}

/**
 * A hostile's firing arcs (the same rule as yours): its mount kind's arcs, widened inside the kind's cap to what any of
 * its hull's gun hardpoints clears (a hostile flying a hull's art; the hull is found by sprite as `hostileHardpoint`
 * finds it). A creature, a construct, or a hull without cast arcs keeps the kind's arcs.
 */
export function enemyArcs(def: Omit<EnemyDef, 'arcs'>, hulls: ReadonlyMap<string, HullDef>, combat: CombatRulesDef): readonly ArcDef[] {
  const hull = [...hulls.values()].find((h) => h.sprite === def.sprite);
  // Not its main mounts (M7-MAIN-GUNS): a hostile fires as it always has, by its own mount (the lead's choice, DECISIONS
  // 2026-12-09), so a hull's new main ring changes no hostile's reach.
  const clear = hull?.slots.flatMap((s) => (s.type === 'weapon' && s.mount !== 'main' && s.clear !== undefined ? [s.clear] : [])) ?? [];
  return clear.length === 0 ? combat.mounts[def.mount.kind].arcs : gunArcs(combat, def.mount.kind, unionArcs(clear));
}
