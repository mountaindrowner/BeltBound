import { z } from 'zod';
import type { Content } from '../domain/content-types.ts';
import { storageCapacity, storageUsed } from '../domain/colony.ts';
import { cargoUsed, fail, ok, type GameState, type Result } from '../domain/state.ts';
import { evaluateFit } from '../domain/stats.ts';

/** 1 = M1 first loop. 2 = adds `colony` (M2). Every shipped version keeps a migration and a fixture. */
export const SAVE_SCHEMA_VERSION = 2;

/** On-disk wrapper (masterplan §05.3). The checksum catches corruption, not tampering. */
export interface SnapshotEnvelope {
  readonly schemaVersion: number;
  readonly contentVersion: string;
  /** Monotonic save sequence; the highest valid one wins on load. */
  readonly revision: number;
  readonly savedAtUtcMs: number;
  readonly checksum: string;
  readonly payload: string;
}

/** FNV-1a 32-bit over UTF-16 code units; synchronous and dependency-free. */
export function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function encodeSave(state: GameState, sequence: number, savedAtUtcMs: number): string {
  const payload = JSON.stringify(state);
  const envelope: SnapshotEnvelope = { schemaVersion: state.schemaVersion, contentVersion: state.contentVersion, revision: sequence, savedAtUtcMs, checksum: checksum(payload), payload };
  return JSON.stringify(envelope);
}

const q = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const finite = z.number().refine(Number.isFinite, 'must be finite');
const envelopeSchema = z.strictObject({ schemaVersion: z.number().int(), contentVersion: z.string(), revision: q, savedAtUtcMs: finite, checksum: z.string(), payload: z.string().max(4_000_000) });
const bag = z.record(z.string(), q);
const colonySchema = z.strictObject({
  site: z.string(),
  buildings: z.array(z.strictObject({ id: z.string(), def: z.string(), socket: q, recipe: z.string().nullable(), reserved: bag.nullable(), progress: q })).max(64),
  storage: bag,
  grants: bag,
  nextBuilding: q,
});
const stateV1Shape = {
  schemaVersion: z.literal(1),
  contentVersion: z.string(),
  revision: q,
  tick: q,
  sectorId: z.string(),
  rng: z.tuple([q, q, q, q]),
  credits: q,
  hullId: z.string(),
  ship: z.strictObject({ x: finite, y: finite, vx: finite, vy: finite, heading: finite, throttle: finite }),
  fit: z.record(z.string(), z.string()),
  fitVersion: q,
  modules: z.record(z.string(), z.string()),
  nextInstance: q,
  cargo: z.record(z.string(), q),
  asteroids: z.array(z.strictObject({ id: z.string(), kind: z.enum(['small', 'medium', 'large']), x: finite, y: finite, radius: finite, resource: z.string(), initialYield: q, remaining: q })).max(2000),
  markets: z.record(z.string(), z.strictObject({ version: q, stock: z.record(z.string(), q) })),
  dockedAt: z.string().nullable(),
  target: z.string().nullable(),
  mining: z.strictObject({ active: z.boolean(), accumulator: q }),
  flags: z.record(z.string(), z.literal(true)),
  reputation: z.record(z.string(), z.number().int().min(-100).max(100)),
  dialogue: z.strictObject({ id: z.string(), node: z.string() }).nullable(),
  resolvedChoices: z.record(z.string(), z.string()),
  tutorial: z.strictObject({ step: q, skipped: z.boolean() }),
  processedCommands: z.array(z.string()).max(256),
};
const stateV1Schema = z.strictObject(stateV1Shape);
const stateSchema = z.strictObject({ ...stateV1Shape, schemaVersion: z.literal(2), colony: colonySchema.nullable() });

/**
 * Deterministic migrations, oldest first. Each takes a validated older payload
 * and returns the next version. Never reinterpret or drop a player's ids here.
 */
function migrateV1toV2(v1: z.infer<typeof stateV1Schema>): z.infer<typeof stateSchema> {
  // v2 adds the colony. The M1 tutorial ended at step 7 ("free"); in v2 the same
  // index is the new "claim" step, so finished players are led on to their first home.
  return { ...v1, schemaVersion: 2, colony: null };
}

export interface DecodedSave {
  readonly state: GameState;
  readonly sequence: number;
  readonly savedAtUtcMs: number;
}

/**
 * Decode untrusted save text. Rejects corruption, unknown schema versions and
 * states that reference content that no longer exists or break invariants.
 */
export function decodeSave(text: string, content: Content): Result<DecodedSave> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return fail('corrupt', 'save is not valid JSON');
  }
  const envelope = envelopeSchema.safeParse(json);
  if (!envelope.success) return fail('corrupt', 'save envelope is malformed');
  if (envelope.data.schemaVersion < 1 || envelope.data.schemaVersion > SAVE_SCHEMA_VERSION) return fail('unsupported-version', `save schema ${envelope.data.schemaVersion} is not supported by this build`);
  if (checksum(envelope.data.payload) !== envelope.data.checksum) return fail('corrupt', 'save checksum does not match');
  let payload: unknown;
  try {
    payload = JSON.parse(envelope.data.payload);
  } catch {
    return fail('corrupt', 'save payload is not valid JSON');
  }
  let state: GameState;
  if (envelope.data.schemaVersion === 1) {
    const v1 = stateV1Schema.safeParse(payload);
    if (!v1.success) return fail('corrupt', 'save payload is malformed');
    state = migrateV1toV2(v1.data) as GameState;
  } else {
    const parsed = stateSchema.safeParse(payload);
    if (!parsed.success) return fail('corrupt', 'save payload is malformed');
    state = parsed.data as GameState;
  }

  const sector = content.sectors.get(state.sectorId);
  const hull = content.hulls.get(state.hullId);
  if (!sector || !hull) return fail('unknown-content', 'save references a sector or hull this build does not have');
  for (const def of Object.values(state.modules)) if (!content.modules.has(def)) return fail('unknown-content', `save references unknown module ${def}`);
  for (const r of Object.keys(state.cargo)) if (!content.resources.has(r)) return fail('unknown-content', `save references unknown resource ${r}`);
  for (const a of state.asteroids) if (!content.resources.has(a.resource) || a.remaining > a.initialYield) return fail('invalid', 'asteroid data is inconsistent');
  const fitted = Object.entries(state.fit);
  if (new Set(fitted.map(([, i]) => i)).size !== fitted.length) return fail('invalid', 'a module is fitted twice');
  for (const [slot, instance] of fitted) {
    const s = hull.slots.find((x) => x.id === slot);
    const def = content.modules.get(state.modules[instance] ?? '');
    if (!s || !def || def.slotType !== s.type) return fail('invalid', 'fit is inconsistent with the hull');
  }
  const stats = evaluateFit(content, state.hullId, fitted.map(([, i]) => state.modules[i]!));
  if (stats.powerUsed > stats.powerBudget || cargoUsed(state.cargo) > stats.cargoCapacity) return fail('invalid', 'fit or cargo exceeds ship limits');
  if (state.dockedAt !== null && !sector.stations.some((s) => s.id === state.dockedAt)) return fail('invalid', 'docked at an unknown station');
  for (const s of sector.stations) if (!state.markets[s.id]) return fail('invalid', 'market data is missing');
  if (state.dialogue !== null && !content.dialogues.get(state.dialogue.id)?.nodes[state.dialogue.node]) return fail('invalid', 'conversation state is inconsistent');
  if (state.colony !== null) {
    const colony = state.colony;
    const site = sector.claimSites.find((s) => s.id === colony.site);
    if (!site) return fail('unknown-content', 'save references an unknown claim site');
    const sockets = new Set<number>();
    for (const b of colony.buildings) {
      const def = content.buildings.get(b.def);
      if (!def) return fail('unknown-content', `save references unknown building ${b.def}`);
      if (b.socket >= site.sockets.length || sockets.has(b.socket)) return fail('invalid', 'colony sockets are inconsistent');
      sockets.add(b.socket);
      if (b.recipe !== null && content.recipes.get(b.recipe)?.machine !== def.machine) return fail('invalid', 'a building runs a recipe it cannot run');
      if (b.reserved !== null && b.recipe === null) return fail('invalid', 'a building holds inputs without a recipe');
      for (const r of Object.keys(b.reserved ?? {})) if (!content.resources.has(r)) return fail('unknown-content', `save references unknown resource ${r}`);
    }
    for (const r of Object.keys(colony.storage)) if (!content.resources.has(r)) return fail('unknown-content', `save references unknown resource ${r}`);
    if (storageUsed(colony) > storageCapacity(content, colony)) return fail('invalid', 'colony storage exceeds capacity');
  }
  if (state.tutorial.step >= content.tutorialSteps.length) return fail('invalid', 'tutorial step out of range');

  return ok({ state, sequence: envelope.data.revision, savedAtUtcMs: envelope.data.savedAtUtcMs });
}
