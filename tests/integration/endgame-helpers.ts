import type { Content, HullClass } from '../../src/domain/content-types.ts';
import { SUMMARY_FLAG } from '../../src/domain/mastery.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import type { ContractState, GameEvent, GameState, StoredShip } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { must } from './helpers.ts';

/**
 * Set-ups for the M8-ENDGAME B2 integration test (tests/integration/endgame.test.ts): the v38 finale fixture, the
 * Archive's five restores played through their dialogue, the first claim's yard and an advanced lab beside it, the
 * scripted states that meet each shipped mastery goal, and every way content offers to come by a hull.
 */
export { CAPITAL_FIT, CHAPTER8_FIT, endingFor, finaleSave, fitFor, fitProblem, playElective, trialStart, trialsFor, withEnding } from '../../tools/balance/electives.ts';
export type { Ending, FitName, Trial, TrialResult } from '../../tools/balance/electives.ts';

export const SITE = 'site.anchor.first-claim';
export const ARCHIVE = 'sector.terminus.archive';
export const ARCHIVIST = 'contact.archivist-7';
export const ENDINGS = ['open', 'license', 'seal'] as const;
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const R = (id: string): string => `resource.${id}`;

/** The Archive's five damaged copies in order: what each costs and what it grants (content/dialogues/archivist-archive.json). */
export const RESTORES: readonly { readonly node: string; readonly fragments: number; readonly cores: number; readonly credits: number; readonly plan: string }[] = [
  { node: 'restore-1', fragments: 20, cores: 2, credits: 10_000, plan: 'plan.module.resonance-cutter' },
  { node: 'restore-2', fragments: 25, cores: 3, credits: 15_000, plan: 'plan.module.meridian-plating' },
  { node: 'restore-3', fragments: 30, cores: 4, credits: 20_000, plan: 'plan.module.lattice-booster' },
  { node: 'restore-4', fragments: 35, cores: 5, credits: 25_000, plan: 'plan.recipe.exotic-condenser' },
  { node: 'restore-5', fragments: 40, cores: 6, credits: 30_000, plan: 'plan.hull.meridian.reliquary' },
];

/** Beside Archivist-7 in the Archive, undocked, no raid due. */
export function atArchivist(content: Content, s: GameState): GameState {
  const sector = content.sectors.get(ARCHIVE)!;
  const c = sector.contacts.find((x) => x.id === ARCHIVIST)!;
  const there = s.sectorId === ARCHIVE ? s : enterSector(content, { ...s, dockedAt: null, docking: null }, ARCHIVE, c.x, c.y + 100, 0, []);
  return { ...there, dockedAt: null, docking: null, ship: { ...there.ship, x: c.x, y: c.y + 100, vx: 0, vy: 0 }, encounter: { ...there.encounter, nextSpawnTick: null } };
}

/** Talk to Archivist-7 and give these answers; returns the state, the nodes passed through and the events. */
export function talkArchivist(content: Content, s0: GameState, answers: readonly string[]): { state: GameState; nodes: string[]; events: GameEvent[] } {
  let s = must(content, atArchivist(content, s0), { type: 'Talk', contact: ARCHIVIST });
  const nodes = [s.dialogue!.node];
  const events: GameEvent[] = [];
  for (const choice of answers) {
    s = must(content, s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice });
    if (s.dialogue !== null) nodes.push(s.dialogue.node);
  }
  return { state: s, nodes, events };
}

/** Relic material into the hold (what a run's pay or the advanced lab would have made). */
export const withRelics = (s: GameState, fragments: number, cores: number): GameState => ({ ...s, cargo: { ...s.cargo, [R('relic-fragment')]: (s.cargo[R('relic-fragment')] ?? 0) + fragments, [R('relic-core')]: (s.cargo[R('relic-core')] ?? 0) + cores } });

/** Goods into the first claim's storage (the giveStorage effect). */
export function giveStorage(content: Content, s: GameState, goods: Readonly<Record<string, number>>, site = SITE): GameState {
  let out = s;
  for (const [resource, units] of Object.entries(goods)) out = applyEffects(content, out, [{ type: 'giveStorage', resource, units, site }], []);
  return out;
}

/** Over a claim (the first by default; in reach of its buildings), undocked, no raid due. */
export function atClaim(content: Content, s0: GameState, at = SITE): GameState {
  const sector = [...content.sectors.values()].find((x) => x.claimSites.some((c) => c.id === at))!;
  const site = sector.claimSites.find((c) => c.id === at)!;
  const s = s0.sectorId === sector.id ? s0 : enterSector(content, { ...s0, dockedAt: null, docking: null }, sector.id, site.x, site.y + 40, 0, []);
  return { ...s, dockedAt: null, docking: null, ship: { ...s.ship, x: site.x, y: site.y + 40, vx: 0, vy: 0 }, encounter: { ...s.encounter, nextSpawnTick: null } };
}

export const yardOf = (s: GameState): string => s.colonies[0]!.buildings.find((b) => b.yard !== null)!.id;

/** Run world ticks with the ship held still until `until` holds (or `max` ticks), collecting events. */
export function tickUntil(content: Content, s0: GameState, until: (s: GameState) => boolean, max: number, events: GameEvent[] = []): GameState {
  let s = s0;
  for (let i = 0; i < max && !until(s); i++) {
    const out = stepWorld(content, s, HOLD);
    s = out.state;
    events.push(...out.events);
  }
  return s;
}

// ---------- Mastery: a scripted state per shipped goal ----------

const parked = (id: string, hullId: string, job: StoredShip['job'] = null): StoredShip => ({ id, hullId, name: id, fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: 1000, station: 'station.anchor.dock-nine', job });
const tradeJob = (profit: number): StoredShip['job'] => ({ order: { kind: 'trade', resource: R('ferrite-plates'), to: 'station.anchor.dock-nine' }, phase: 'outbound', ticks: 0, cargo: {}, recalled: false, profit });

/** A claim on another system's site with a trade-dock route standing (Industrial `chain` counts it). */
function routedClaim(s: GameState, site: string, n: number): GameState['colonies'][number] {
  const base = s.colonies[0]!;
  return { ...base, id: `colony.test-${n}`, site, buildings: base.buildings.map((b, i) => (i === 0 ? { ...b, id: `building.test-${n}`, route: { resource: R('ferrite-plates'), station: 'station.anchor.dock-nine', units: 1 } as never } : { ...b, id: `building.test-${n}-${i}` })) };
}

/**
 * What meets a shipped goal from the finale: the state after, the state before, and the step's events (the event parts:
 * a capital built without a voucher, a bulk contract completed). Every number is the shipped part's own.
 */
export function masteryScript(content: Content, finale: GameState, goal: string): { before: GameState; after: GameState; events: GameEvent[] } {
  const g = content.mastery.goals.find((x) => x.id === goal)!;
  const param = (kind: string) => g.parts.find((p) => p.kind === kind)!.params;
  // The charter's summary already said (it comes once, on the first step after the charter): from here goals speak.
  const s: GameState = { ...finale, flags: { ...finale.flags, [SUMMARY_FLAG]: true } };
  switch (goal) {
    case 'mastery.industrial': {
      // Three claims in three systems, each with a trade-dock route; five minutes of throughput; a capital launched.
      const sites = [...content.sectors.values()].flatMap((x) => x.claimSites.map((c) => ({ site: c.id, system: x.system })));
      const systems = new Map<string, string>();
      for (const x of sites) if (!systems.has(x.system)) systems.set(x.system, x.site);
      const claims = [...systems.values()].slice(0, param('supplyChain').systems).map((site, i) => routedClaim(s, site, i + 1));
      const capital = [...content.hulls.values()].find((h) => h.class === (param('capitalBuilt').hullClass as HullClass))!.id;
      const after = { ...s, colonies: claims, legacy: { ...s.legacy, throughput: { ...s.legacy.throughput, streak: param('throughput').minutes } } };
      return { before: s, after, events: [{ type: 'HullManufactured', site: SITE, job: 'yard-job.test', kind: 'build', hull: capital, ship: 'ship.instance.test', station: 'station.anchor.dock-nine', voucher: null }] };
    }
    case 'mastery.collector': {
      const hulls = Object.fromEntries([...content.hulls.keys()].map((h) => [h, 'bought' as const]));
      return { before: s, after: { ...s, legacy: { ...s.legacy, hulls } }, events: [] };
    }
    case 'mastery.fleet': {
      const two = param('electiveWon').elective!;
      const wreck = [...content.sectors.values()].flatMap((x) => x.landmarks).find((l) => l.recover !== null && content.hulls.get(l.recover.hull)?.class === param('capitalRecovered').hullClass)!;
      const after = { ...s, flags: { ...s.flags, [`recovered.${wreck.id}`]: true as const }, electives: { ...s.electives, record: { ...s.electives.record, [two]: { runs: 1, wins: 1, bestTier: param('tierWin').tier, firstClears: [param('tierWin').tier] } } } };
      return { before: s, after, events: [] };
    }
    case 'mastery.explorer': {
      const flags: Record<string, true> = {};
      for (const sector of content.sectors.values()) for (const l of sector.landmarks) if (l.showWith === null) flags[`scanned.${l.id}`] = true;
      for (const l of content.mastery.relicSites) flags[`scanned.${l}`] = true;
      for (const c of content.mastery.specimens) flags[c] = true;
      return { before: s, after: { ...s, flags: { ...s.flags, ...flags } }, events: [] };
    }
    case 'mastery.commerce': {
      const bulk = [...content.contractTemplates.values()].find((t) => t.volume === 'high')!;
      const contract: ContractState = { id: 'contract.bulk', template: bulk.id, station: 'x', terms: { kind: 'survey', sector: 'x', landmark: 'x' } as never, reward: 1, reputation: 0, progress: 0 };
      const before = { ...s, contracts: { ...s.contracts, accepted: [contract] } };
      const after = { ...s, hangar: [...s.hangar, ...[1, 2, 3].slice(0, param('profitableRoutes').count).map((i) => parked(`ship.instance.trade-${i}`, 'hull.union.mule', tradeJob(10 * i)))], legacy: { ...s.legacy, turnover: param('turnover').credits } };
      return { before, after, events: [{ type: 'ContractCompleted', contract: contract.id, credits: 1, faction: 'f', reputation: 0 }] };
    }
  }
  throw new Error(`no script for ${goal}`);
}

// ---------- Hulls: every way content offers to come by one ----------

/** Each hull's ways in from content: a hangar, a build plan, a wreck, a capture, a mission or dialogue gift, a contract, the start. */
export function acquisitionPaths(content: Content): Map<string, string[]> {
  const paths = new Map<string, string[]>([...content.hulls.keys()].map((h) => [h, []]));
  const add = (hull: string | null | undefined, how: string): void => {
    if (hull !== null && hull !== undefined && paths.has(hull)) paths.get(hull)!.push(how);
  };
  add(content.newGame.hull, 'start');
  for (const sector of content.sectors.values()) {
    for (const st of sector.stations) for (const h of st.hangar) add(h, `bought at ${st.id}`);
    for (const l of sector.landmarks) add(l.recover?.hull, `recovered from ${l.id}`);
  }
  for (const p of content.shipyard.plans.values()) add(p.hull, `built from ${p.id}`);
  for (const e of content.enemies.values()) add(e.captureHull, `captured from ${e.id}`);
  const walk = (v: unknown, where: string): void => {
    if (Array.isArray(v)) for (const x of v) walk(x, where);
    else if (v !== null && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      if ((o['type'] === 'giveHull' || o['type'] === 'grantHull') && typeof o['hull'] === 'string') add(o['hull'], `${o['type']} in ${where}`);
      if (o['type'] === 'contractHull' && typeof o['plan'] === 'string') add(content.shipyard.plans.get(o['plan'])?.hull, `contracted in ${where}`);
      for (const x of Object.values(o)) walk(x, where);
    }
  };
  for (const m of content.missions.values()) walk([m.startEffects, m.stages, m.rewards], m.id);
  for (const d of content.dialogues.values()) walk(d.nodes, d.id);
  return paths;
}

/** Every flag any mission, dialogue choice, elective or effect anywhere in content sets. */
export function flagsSet(content: Content): Set<string> {
  const flags = new Set<string>();
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) for (const x of v) walk(x);
    else if (v !== null && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      if (o['type'] === 'flag' && typeof o['key'] === 'string') flags.add(o['key']);
      if (o['type'] === 'blueprint' && typeof o['plan'] === 'string') flags.add(`blueprint.${o['plan']}`);
      for (const x of Object.values(o)) walk(x);
    }
  };
  for (const m of content.missions.values()) walk([m.startEffects, m.stages, m.rewards]);
  for (const d of content.dialogues.values()) walk(d.nodes);
  for (const e of content.electives.values()) walk([e.startEffects, e.stages, e.options]);
  return flags;
}

/**
 * For the "adding X moved no rock" tests that load content without a system: the endgame's pieces that stand in the
 * removed sectors go with them (M8-ENDGAME B2). Convoys, defences and runs in a gone sector are dropped; so is every
 * elective that names a gone sector or station, or an id the remaining content no longer has (a landmark, claim site,
 * piece, vault or wing); and the mastery relic sites that are no longer landmarks. Returns the patched parts.
 */
export function withoutEndgameIn<R extends object>(raw: R, gone: (sector: string) => boolean): R {
  type Piece = { id: string; sector: string };
  type Scen = { convoys: Piece[]; defences: Piece[]; runs: Piece[] };
  const r = raw as unknown as { scenarios: Scen; electives: { electives: unknown[] }; mastery: { relicSites: string[] } };
  const scenarios = JSON.parse(JSON.stringify(r.scenarios)) as Scen;
  for (const k of ['convoys', 'defences', 'runs'] as const) scenarios[k] = scenarios[k].filter((p) => !gone(p.sector));
  const rest = { ...(raw as object), scenarios, electives: null, mastery: null };
  const present = new Set<string>();
  const walk = (o: unknown): void => {
    if (Array.isArray(o)) for (const x of o) walk(x);
    else if (o !== null && typeof o === 'object') {
      const rec = o as Record<string, unknown>;
      if (typeof rec.id === 'string') present.add(rec.id);
      for (const v of Object.values(rec)) walk(v);
    }
  };
  walk(rest);
  const REF = /"((?:sector|station|landmark|site|convoy|defence|run|vault|wing)\.[a-z0-9.-]+)"/g;
  const kept = (e: unknown): boolean => [...JSON.stringify(e).matchAll(REF)].every(([, id]) => present.has(id!) && !gone(id!));
  const electives = { ...r.electives, electives: r.electives.electives.filter(kept) };
  const mastery = { ...r.mastery, relicSites: r.mastery.relicSites.filter((l) => present.has(l)) };
  return { ...(raw as object), scenarios, electives, mastery } as unknown as R;
}
