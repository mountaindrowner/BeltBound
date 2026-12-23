import { z } from 'zod';
import type { EnemyDef, RandomEncounterDef, RandomEncountersDef, SectorDef, SystemDef } from '../domain/content-types.ts';

/**
 * content/random-encounters.json (M6-WORLD-02, src/domain/random-encounters.ts). Checked here: every system and enemy
 * exists; hostile kinds have lineups (tiers rising from 1 or more, each sent ship an ordinary raider, never a boss or
 * a patrol; creatures only for a creature, people only for raiders and a trader in trouble) and no find; a salvage
 * entry has a find and no lineups; every system with sectors can have something happen; the lines are non-empty,
 * without em dashes, and use only their kind's tokens; a window is long enough to hold the cooldown.
 * M8-ENGINE: a `machine` entry is hostile and sends only constructs (old Meridian machines; clearing them may pay
 * nothing, as with creatures); a `checkpoint` has no lineups, no find and no `done` line. `requires` names a flag the
 * entry waits for; such an entry does not count toward a system having something that can happen.
 */

const id = (prefix: string): z.ZodString => z.string().regex(new RegExp(`^${prefix}\\.[a-z0-9]+([.-][a-z0-9]+)*$`));
const flagKey = z.string().regex(/^[a-z0-9.-]+$/).max(120);
const line = z.string().min(1).max(200);
const MAX_LINEUP = 4;

const schema = z.strictObject({
  note: z.string().optional(),
  windowSeconds: z.number().int().min(60).max(3600),
  chancePermille: z.number().int().min(0).max(1000),
  stationClearance: z.number().int().min(300).max(5000),
  spawnDistance: z.number().int().min(200).max(1200),
  findSeconds: z.number().int().min(30).max(600),
  pickupRadius: z.number().int().min(30).max(200),
  strength: z.strictObject({
    classPoints: z.strictObject({ S: z.number().int().min(0).max(10), M: z.number().int().min(0).max(10), H: z.number().int().min(0).max(10), C: z.number().int().min(0).max(10) }),
    dpsPerPoint: z.number().int().min(1).max(1000),
    maxDpsPoints: z.number().int().min(0).max(10),
    chaptersPerPoint: z.number().int().min(1).max(10),
    tierFrom: z.array(z.number().int().min(1).max(50)).max(6),
  }),
  encounters: z.array(
    z.strictObject({
      id: id('encounter.random'),
      kind: z.enum(['raiders', 'distress', 'salvage', 'creature', 'machine', 'checkpoint']),
      weight: z.number().int().min(1).max(100),
      systems: z.array(id('system')).min(1).max(12),
      frontierOnly: z.boolean().default(false),
      requires: flagKey.nullable().default(null),
      lineups: z.array(z.strictObject({ minTier: z.number().int().min(1).max(7), enemies: z.array(id('enemy')).min(1).max(MAX_LINEUP), reward: z.number().int().min(0).max(100_000) })).max(7).default([]),
      find: z.strictObject({ credits: z.number().int().min(0).max(100_000), fieldUnits: z.number().int().min(0).max(50) }).nullable().default(null),
      announce: line,
      done: line.nullable(),
    }),
  ).max(64),
});

const EMPTY: RandomEncountersDef = {
  windowSeconds: 150, chancePermille: 0, stationClearance: 900, spawnDistance: 380, findSeconds: 150, pickupRadius: 70,
  strength: { classPoints: { S: 0, M: 1, H: 2, C: 3 }, dpsPerPoint: 25, maxDpsPoints: 3, chaptersPerPoint: 2, tierFrom: [] },
  encounters: new Map(),
};

export function loadRandomEncounters(raw: unknown, sectors: ReadonlyMap<string, SectorDef>, systems: ReadonlyMap<string, SystemDef>, enemies: ReadonlyMap<string, EnemyDef>, errors: string[]): RandomEncountersDef {
  if (raw === undefined) return EMPTY;
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    errors.push(`random-encounters.json: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
    return EMPTY;
  }
  const p = parsed.data;
  const where = 'random-encounters.json';
  if (p.strength.tierFrom.some((t, i) => i > 0 && t <= p.strength.tierFrom[i - 1]!)) errors.push(`${where}: strength.tierFrom must rise`);
  const tiers = p.strength.tierFrom.length + 1;
  const encounters = new Map<string, RandomEncounterDef>();
  for (const e of p.encounters) {
    if (encounters.has(e.id)) errors.push(`${where}: duplicate ${e.id}`);
    for (const s of e.systems) if (!systems.has(s)) errors.push(`${e.id}: unknown ${s}`);
    if (new Set(e.systems).size !== e.systems.length) errors.push(`${e.id}: a system is listed twice`);
    const hostile = e.kind !== 'salvage' && e.kind !== 'checkpoint';
    if (e.kind === 'checkpoint') {
      if (e.lineups.length > 0) errors.push(`${e.id}: a checkpoint sends nobody hostile (no lineups)`);
      if (e.find !== null) errors.push(`${e.id}: only salvage has a find`);
      if (e.done !== null) errors.push(`${e.id}: a checkpoint has nothing to clear or take (done must be null)`);
    } else if (hostile) {
      if (e.lineups.length === 0) errors.push(`${e.id}: a ${e.kind} encounter needs at least one lineup`);
      if (e.find !== null) errors.push(`${e.id}: only salvage has a find`);
      e.lineups.forEach((l, i) => {
        if (i > 0 && l.minTier <= e.lineups[i - 1]!.minTier) errors.push(`${e.id}: lineups must rise in minTier`);
        if (l.minTier > tiers) errors.push(`${e.id}: lineup for tier ${l.minTier}, but there are only ${tiers} tiers`);
        for (const en of l.enemies) {
          const def = enemies.get(en);
          if (!def) errors.push(`${e.id}: unknown ${en}`);
          else if (def.boss !== null || def.patrol !== null || (def.construct && e.kind !== 'machine')) errors.push(`${e.id}: ${en} is a boss, a patrol or a construct; random encounters send ordinary ships (constructs only in a machine encounter)`);
          else if (e.kind === 'machine' && !def.construct) errors.push(`${e.id}: ${en} is not a construct; a machine encounter sends only old machines`);
          else if ((e.kind === 'creature') !== def.creature) errors.push(`${e.id}: ${en} ${def.creature ? 'is a creature; only a creature encounter sends one' : 'is not a creature'}`);
        }
      });
      if (e.kind !== 'creature' && e.kind !== 'machine' && e.lineups.some((l) => l.reward === 0)) errors.push(`${e.id}: clearing raiders pays (wing kills pay no bounty)`);
    } else {
      if (e.lineups.length > 0) errors.push(`${e.id}: salvage has no lineups`);
      if (e.find === null) errors.push(`${e.id}: salvage needs a find`);
      else if (e.find.credits === 0 && e.find.fieldUnits === 0) errors.push(`${e.id}: an empty find`);
    }
    const allowed = e.kind === 'salvage' ? ['{items}'] : ['{credits}'];
    for (const [key, text] of [['announce', e.announce], ['done', e.done]] as const) {
      if (text === null) continue;
      if (text.includes('—')) errors.push(`${e.id}: ${key} has an em dash`);
      for (const t of text.match(/\{[a-z]+\}/g) ?? []) if (key === 'announce' || !allowed.includes(t)) errors.push(`${e.id}: ${key} has the token ${t}, which it cannot fill`);
    }
    encounters.set(e.id, e as RandomEncounterDef);
  }
  // Every built system has something that can happen there (a frontier-only entry counts where it has a stationless sector).
  for (const sys of systems.values()) {
    if (sys.sectors.length === 0 || p.encounters.length === 0) continue;
    const secs = sys.sectors.map((x) => sectors.get(x.sector)).filter((x): x is SectorDef => x !== undefined);
    const covered = secs.every((sec) => p.encounters.some((e) => e.requires === null && e.systems.includes(sys.id) && (!e.frontierOnly || sec.stations.every((st) => st.kind === 'sanctum'))));
    if (!covered) errors.push(`${where}: a sector of ${sys.id} has no entry that can happen there`);
  }
  return { ...p, encounters };
}
