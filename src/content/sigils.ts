import { z } from 'zod';
import type { HullDef, ModuleDef, SectorDef, SigilDef, SigilRulesDef } from '../domain/content-types.ts';

/**
 * content/sigils.json (M7-SIGILS-01; owner 2026-12-07): sigils are tuned stones in a ship's internal sockets. Each
 * loads as a module of slot type `sigil`, so the Workshop, fitting, storage, the hangar and the battle sim's trial all
 * use the module rules; the socket count by hull class, the spell buttons and the shops are the sigil rules. Kept in
 * its own file because a sigil's numbers are spell-shaped (cost, cooldown, reach), not a gun's or a shield's.
 */

const id = (prefix: string) => z.string().regex(new RegExp(`^${prefix}\\.[a-z0-9]+([.-][a-z0-9]+)*$`));
const permille = z.number().int().min(0).max(1000);
const seconds = (min: number, max: number) => z.number().min(min).max(max).refine((n) => Number.isFinite(n) && Math.round(n * 30) === n * 30, 'whole ticks (1/30 s)');
const units = (min: number, max: number) => z.number().int().min(min).max(max);
const icon = z.string().regex(/^sigil-[a-z0-9-]+$/);

const arcChain = z.strictObject({ kind: z.literal('arc-chain'), damage: units(1, 400), jumpPermille: z.number().int().min(100).max(1000), jumps: z.number().int().min(0).max(6), reach: units(40, 600), coneDegrees: units(10, 180), jumpRange: units(20, 400), hullPermille: z.number().int().min(0).max(2000), shieldPermille: z.number().int().min(0).max(3000), disablePermille: z.number().int().min(0).max(3000) });
const sunseed = z.strictObject({ kind: z.literal('sunseed'), speed: units(20, 600), fuseSeconds: seconds(0.2, 5), contactRange: units(0, 60), collapseSeconds: seconds(0.1, 3), pullRadius: units(0, 400), pullSpeed: units(0, 300), burstRadius: units(10, 300), damage: units(1, 600), hullPermille: z.number().int().min(0).max(2000), shieldPermille: z.number().int().min(0).max(3000), disablePermille: z.number().int().min(0).max(3000) });
const fold = z.strictObject({ kind: z.literal('fold'), lengths: z.number().min(0.5).max(6), minDistance: units(10, 400), immuneSeconds: seconds(0, 2) });
const sigilSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('spell'), icon, shieldCostPermille: z.number().int().min(1).max(1000), cooldownSeconds: seconds(0.5, 120), holdSeconds: seconds(0, 10), spell: z.discriminatedUnion('kind', [arcChain, sunseed, fold]) }),
  z.strictObject({ kind: z.literal('aura'), icon, heatPerSecond: z.number().int().min(0).max(20), aura: z.discriminatedUnion('kind', [z.strictObject({ kind: z.literal('ripple-ward'), windowSeconds: seconds(0.2, 10), reducePermille: permille })]) }),
]);
const sigilsSchema = z.strictObject({
  note: z.string().optional(),
  sockets: z.strictObject({ S: z.number().int().min(0).max(6), M: z.number().int().min(0).max(6), H: z.number().int().min(0).max(6), C: z.number().int().min(0).max(6) }),
  spellButtons: z.number().int().min(0).max(2),
  shops: z.array(z.strictObject({ station: id('station'), sigils: z.array(id('module.sigil')).min(1) })),
  pointers: z.array(z.strictObject({ station: id('station'), speaker: z.string().min(1).max(40), line: z.string().min(1).max(200) })).default([]),
  sigils: z.array(z.strictObject({ id: id('module.sigil'), name: z.string().min(1).max(30), price: z.number().int().min(1).max(1_000_000), sigil: sigilSchema, description: z.string().min(1).max(240) })),
});

/** No sigils.json: no sockets, nothing to sell. */
export const NO_SIGILS: SigilRulesDef = { sockets: { S: 0, M: 0, H: 0, C: 0 }, spellButtons: 0, shops: [], pointers: [] };

/** The sigil rules and the sigils as modules. */
export function loadSigils(raw: unknown, errors: string[]): { rules: SigilRulesDef; modules: ModuleDef[] } {
  if (raw === undefined) return { rules: NO_SIGILS, modules: [] };
  const parsed = sigilsSchema.parse(raw);
  const modules: ModuleDef[] = parsed.sigils.map((s) => ({
    id: s.id,
    name: s.name,
    slotType: 'sigil',
    power: 0,
    price: s.price,
    size: 'S',
    unique: true,
    edition: 'standard',
    family: s.id,
    kit: null,
    effects: { sigil: s.sigil as SigilDef },
    description: s.description,
  }));
  const known = new Set(modules.map((m) => m.id));
  for (const shop of parsed.shops) for (const m of shop.sigils) if (!known.has(m)) errors.push(`sigils: ${shop.station} sells unknown ${m}`);
  const icons = new Set<string>();
  for (const s of parsed.sigils) {
    if (icons.has(s.sigil.icon)) errors.push(`${s.id}: icon ${s.sigil.icon} is used twice`);
    icons.add(s.sigil.icon);
  }
  for (const p of parsed.pointers) if (parsed.shops.some((x) => x.station === p.station)) errors.push(`sigils: ${p.station} sells sigils and points elsewhere`);
  return { rules: { sockets: parsed.sockets, spellButtons: parsed.spellButtons, shops: parsed.shops, pointers: parsed.pointers }, modules };
}

/** Adds the sigil shops to their stations' Workshops (an unknown station is an error; a duplicate listing is not added twice). */
export function withSigilShops(sectors: readonly SectorDef[], rules: SigilRulesDef, errors: string[]): SectorDef[] {
  const stations = new Set(sectors.flatMap((s) => s.stations.map((st) => st.id)));
  for (const shop of rules.shops) if (!stations.has(shop.station)) errors.push(`sigils: unknown shop ${shop.station}`);
  for (const p of rules.pointers) if (!stations.has(p.station)) errors.push(`sigils: unknown pointer station ${p.station}`);
  if (rules.shops.length === 0) return [...sectors];
  return sectors.map((sec) => ({
    ...sec,
    stations: sec.stations.map((st) => {
      const extra = rules.shops.filter((x) => x.station === st.id).flatMap((x) => x.sigils).filter((m) => !st.moduleShop.includes(m));
      return extra.length === 0 ? st : { ...st, moduleShop: [...st.moduleShop, ...new Set(extra)] };
    }),
  }));
}

/** The id of a hull's n-th sigil socket (1-based). */
export function socketId(n: number): string {
  return `sigil-${n}`;
}

/**
 * Every hull gains its class's sigil sockets as internal slots after its own (`sigil-1` ...): no mount, no anchor, no
 * kit. Internal, so separate from the gun spots and drawn nowhere on the hull.
 */
export function withSockets(hull: HullDef, rules: SigilRulesDef, errors: string[]): HullDef {
  const n = rules.sockets[hull.class];
  if (n === 0) return hull;
  if (hull.slots.some((s) => s.type === 'sigil' || s.id.startsWith('sigil-'))) errors.push(`${hull.id}: sigil sockets come from content/sigils.json, not the hull`);
  return { ...hull, slots: [...hull.slots, ...Array.from({ length: n }, (_, i) => ({ id: socketId(i + 1), type: 'sigil' as const }))] };
}
