import { readFileSync } from 'node:fs';
import { decodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, JUMP_RANGE, SALVAGE_RANGE, type Command } from '../../src/domain/commands.ts';
import type { Content, ElectiveDef, ObjectiveDef } from '../../src/domain/content-types.ts';
import { activeElective, scaledStage } from '../../src/domain/electives.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { enemyIntent } from '../../src/domain/combat.ts';
import { enemyWeapon } from '../../src/domain/encounters.ts';
import { hostiles } from '../../src/domain/hostiles.ts';
import { lureOf } from '../../src/domain/lure.ts';
import { allyDef, defenceCentre } from '../../src/domain/scenarios.ts';
import { aim } from '../../src/domain/sim.ts';
import { cargoUsed, type ElectiveCondition, type EnemyState, type GameEvent, type GameState } from '../../src/domain/state.ts';
import { evaluateFit, shipStats } from '../../src/domain/stats.ts';
import { consoleTarget, revealedFlag } from '../../src/domain/vaults.ts';
import { enterSector, gateRoute } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';

/**
 * The elective balance run (M8-ENDGAME B2, docs/design/endgame-side-quests-2026-12.md §4.3 and §10 B2): every elective
 * in content/electives.json flown by a scripted pilot in the real simulation, at tier 1 on a reference chapter 8 fit
 * (the Helix Specter on chapter 8's hunting fit, tests/integration/chapter8.test.ts) and at tier 5 on a capital fit
 * (the Helix Leviathan), from the v38 finale save. Every action is a validated command and every second of fighting,
 * escorting, running, mining or salvaging is a real fixed step. Two things are estimated and reported apart:
 * - **travel**: lane jumps are taken by command, but the flight between the gates of a sector the run only passes through
 *   (and from the board to the first gate) is the straight-line distance at the ship's top speed, × 1.2 for turns;
 * - **retreats**: a pilot below a third of its hull breaks off (real ticks) and is then repaired in full, as tools/balance/ttk.ts
 *   does; the dock-and-return that repair stands for is counted as 2 minutes.
 * A pacifist pilot never opens fire (the pacifist condition taken); the others fire at whatever threatens the objective.
 * The haul (Procession Haul) is flown as a miner: the chapter 8 haul fit is a Vela Nomad with two Mk II lasers, the
 * capital one a Tessel Mothership with two exotic cutters (a combat Specter or Leviathan cannot cut ice; ice bought during
 * the run never counts toward the haul, `haulCounts` in src/domain/electives.ts, owner's answer in ticket Z1).
 * Game time only: it proves nothing about fun, only whether the windows, tiers and pieces sit where they should.
 *
 * Usage: node tools/balance/electives.ts [elective-id ...] [--tier 1|5]
 */

type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
let serial = 0;
function tryCmd(content: Content, state: GameState, body: Body): { state: GameState; events: readonly GameEvent[] } | null {
  const r = applyCommand(content, state, { ...body, id: `balance.electives.${serial++}` } as Command);
  return r.ok ? { state: r.value.state, events: r.value.events } : null;
}
function must(content: Content, state: GameState, body: Body, events?: GameEvent[]): GameState {
  const r = applyCommand(content, state, { ...body, id: `balance.electives.${serial++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code} ${r.detail}`);
  events?.push(...r.value.events);
  return r.value.state;
}

const SECOND = 30;
const MINUTE = 60 * SECOND;
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const W = (id: string): string => `module.weapon.${id}`;
const D = (id: string): string => `module.defence.${id}`;
export const FIXTURE = 'tests/fixtures/save-v38-finale-done-at-dock-nine.json';

export type FitName = 'chapter8' | 'capital';
export interface Fit {
  readonly hull: string;
  readonly name: string;
  readonly modules: Readonly<Record<string, string>>;
}
/** Chapter 8's hunting fit on the Helix Specter (tests/integration/chapter8.test.ts HUNT_FIT). */
export const CHAPTER8_FIT: Fit = { hull: 'hull.helix.specter', name: 'Specter', modules: { 'weapon-1': W('autocannon-mk1'), 'weapon-2': W('autocannon-mk1'), 'weapon-3': W('railgun-mk1'), 'weapon-4': W('railgun-mk1'), 'utility-1': D('thermal-sink'), 'utility-2': D('shield-booster'), 'utility-3': D('armour-tile'), 'utility-4': D('thermal-sink') } };
/** A capital on a full battle fit: the Helix Leviathan, railguns and autocannons on its mounts, two plasma lances on its mains. */
export const CAPITAL_FIT: Fit = {
  hull: 'hull.helix.leviathan',
  name: 'Leviathan',
  modules: {
    'weapon-1': W('railgun-mk1'), 'weapon-2': W('railgun-mk1'), 'weapon-3': W('autocannon-mk1'), 'weapon-4': W('autocannon-mk1'), 'weapon-5': W('railgun-mk1'), 'weapon-6': W('railgun-mk1'), 'weapon-7': W('autocannon-mk1'), 'weapon-8': W('autocannon-mk1'),
    'main-1': W('plasma-lance-mk1'), 'extra-2': W('plasma-lance-mk1'),
    'utility-1': D('shield-booster'), 'utility-2': D('shield-booster'), 'utility-3': D('armour-tile'), 'utility-4': D('thermal-sink'), 'utility-5': D('thermal-sink'),
  },
};
/** The haul's fits: miners that can still fight (see the header). */
export const HAUL_FITS: Readonly<Record<FitName, Fit>> = {
  chapter8: { hull: 'hull.vela.nomad', name: 'Nomad', modules: { 'mining-1': 'module.mining.laser-mk2', 'mining-2': 'module.mining.laser-mk2', 'weapon-1': W('autocannon-mk1'), 'weapon-2': W('autocannon-mk1'), 'utility-1': D('shield-booster'), 'utility-2': D('thermal-sink') } },
  capital: { hull: 'hull.tessel.mothership', name: 'Mothership', modules: { 'mining-1': 'module.mining.exotic-cutter', 'mining-2': 'module.mining.exotic-cutter', 'weapon-1': W('railgun-mk1'), 'weapon-2': W('railgun-mk1'), 'weapon-3': W('autocannon-mk1'), 'weapon-4': W('autocannon-mk1'), 'utility-1': D('shield-booster'), 'utility-2': D('thermal-sink'), 'utility-3': D('thermal-sink') } },
};
/**
 * The runs' and the rescue's tier 5 fit (DECISIONS 'M8-ENDGAME B2'): no capital can outrun an interceptor (Leviathan
 * 84 against a runner's sprint) or thread the scorched field to the survey pods (its 78 radius), so tier 5 is flown on
 * the Specter with the restored legacy parts (lattice booster, Meridian plating) and a thruster tune in place of
 * chapter 8's booster, tile and one sink.
 */
export const RUN_FIT: Fit = { hull: 'hull.helix.specter', name: 'Specter+', modules: { ...CHAPTER8_FIT.modules, 'utility-1': 'module.utility.thruster-tune', 'utility-2': D('lattice-booster'), 'utility-3': D('meridian-plating') } };
export const fitFor = (def: ElectiveDef, fit: FitName): Fit => (def.tags.includes('haul') ? HAUL_FITS[fit] : fit === 'chapter8' ? CHAPTER8_FIT : def.tags.includes('run') || def.tags.includes('rescue') ? RUN_FIT : CAPITAL_FIT);

/** Why a fit cannot be flown (an unknown slot or module, a module too big for its slot, a power deficit), or null. */
export function fitProblem(content: Content, fit: Fit): string | null {
  const hull = content.hulls.get(fit.hull);
  if (!hull) return `unknown hull ${fit.hull}`;
  const sizes = content.combat.sizes[hull.class];
  for (const [slot, id] of Object.entries(fit.modules)) {
    const s = hull.slots.find((x) => x.id === slot);
    const m = content.modules.get(id);
    if (!s || !m) return `${slot}: unknown slot or module ${id}`;
    if (m.slotType !== s.type) return `${slot} takes ${s.type}, not ${m.slotType}`;
    if (!sizes.includes(m.size)) return `${slot}: ${id} is size ${m.size}; class ${hull.class} takes ${sizes.join('/')}`;
  }
  const stats = evaluateFit(content, fit.hull, Object.values(fit.modules), Object.keys(fit.modules));
  return stats.powerUsed > stats.powerBudget ? `needs ${stats.powerUsed} power of ${stats.powerBudget}` : null;
}

export function finaleSave(content: Content): GameState {
  const d = decodeSave(readFileSync(FIXTURE, 'utf8'), content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return d.value.state;
}

export type Ending = 'open' | 'license' | 'seal';
/** The ending an elective needs (slot 8's three), or the finale's own (licence). */
export function endingFor(def: ElectiveDef): Ending {
  for (const e of ['open', 'license', 'seal'] as const) if (def.requires.flags.includes(`ending.${e}`)) return e;
  return 'license';
}
/** The finale save with the other ending's flag in place of the licence (as the ending's dialogue would have set it). */
export function withEnding(s: GameState, ending: Ending): GameState {
  const flags = Object.fromEntries(Object.entries(s.flags).filter(([k]) => !k.startsWith('ending.'))) as Record<string, true>;
  return { ...s, flags: { ...flags, [`ending.${ending}`]: true } };
}

const stationOf = (content: Content, id: string) => {
  for (const sec of content.sectors.values()) {
    const st = sec.stations.find((x) => x.id === id);
    if (st) return { ...st, sector: sec.id };
  }
  throw new Error(`no station ${id}`);
};

/** The fit on the ship (modules as fresh instances), in full repair, with fuel cells aboard. */
export function fitted(content: Content, s: GameState, fit: Fit): GameState {
  const problem = fitProblem(content, fit);
  if (problem !== null) throw new Error(`${fit.name}: ${problem}`);
  // The hangar's ships keep their own module instances (one shared table); the fit's are new ones.
  const modules: Record<string, string> = Object.fromEntries(Object.entries(s.modules).filter(([id]) => !Object.values(s.fit).includes(id)));
  const slots: Record<string, string> = {};
  Object.entries(fit.modules).forEach(([slot, m], i) => {
    modules[`module-instance.${900 + i}`] = m;
    slots[slot] = `module-instance.${900 + i}`;
  });
  const t: GameState = { ...s, hullId: fit.hull, shipName: fit.name, modules, fit: slots, fitVersion: s.fitVersion + 1, cargo: { 'resource.fuel-cell': 30 } };
  return repaired(content, t);
}
export function repaired(content: Content, s: GameState): GameState {
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
}
const calm = (s: GameState): GameState => ({ ...s, encounter: { ...s.encounter, nextSpawnTick: null } });

/** Docked at a station anywhere (put beside it and docked by command: the trip to the board is not part of the run). */
export function dockedAt(content: Content, s0: GameState, station: string): GameState {
  const st = stationOf(content, station);
  let s = s0.dockedAt === null ? s0 : must(content, must(content, s0, { type: 'Undock' }), { type: 'SkipDocking' });
  s = calm(enterSector(content, s, st.sector, st.x, st.y + st.collisionRadius + 60, 0, []));
  s = { ...s, ship: { ...s.ship, x: st.x, y: st.y + Math.min(st.dockRadius - 30, st.collisionRadius + 60), vx: 0, vy: 0 } };
  s = must(content, s, { type: 'Dock', station });
  return must(content, s, { type: 'SkipDocking' });
}

/** A claim staked at a site (the finale save has one; Two Fronts needs a second). */
export function claimed(content: Content, s0: GameState, site: string): GameState {
  const sec = [...content.sectors.values()].find((x) => x.claimSites.some((c) => c.id === site))!;
  const c = sec.claimSites.find((x) => x.id === site)!;
  let s = s0.dockedAt === null ? s0 : must(content, must(content, s0, { type: 'Undock' }), { type: 'SkipDocking' });
  s = calm(enterSector(content, s, sec.id, c.x, c.y + 40, 0, []));
  return must(content, { ...s, credits: Math.max(s.credits, 200_000) }, { type: 'Claim', site });
}

/** The pilot for a trial: the finale save on the trial's ending, fitted, any claim an option needs staked, docked at the board. */
export function trialStart(content: Content, finale: GameState, elective: string, fit: FitName, option: string | null = null): GameState {
  const def = content.electives.get(elective)!;
  let s = withEnding(finale, endingFor(def));
  const site = def.options.find((o) => o.id === option)?.requires.site ?? null;
  if (site !== null && !s.colonies.some((c) => c.site === site)) s = claimed(content, s, site);
  s = fitted(content, s, fitFor(def, fit));
  return dockedAt(content, s, def.boards[0]!);
}

export interface Trial {
  readonly elective: string;
  readonly tier: number;
  readonly option?: string | null;
  /** The route to take where a stage offers more than one (the first otherwise). */
  readonly route?: string;
  readonly conditions?: readonly ElectiveCondition[];
  /** Give up after this many flown minutes (default twice the window's top). */
  readonly maxMinutes?: number;
}
export interface TrialResult {
  readonly won: boolean;
  readonly reason: string;
  readonly routes: readonly string[];
  readonly flownMinutes: number;
  readonly travelMinutes: number;
  readonly retreats: number;
  readonly minutes: number;
  readonly kills: number;
  readonly credits: number;
  readonly pacifistKept: boolean;
  /**
   * The closest the pilot's hull came to a convoy freighter's on station (no raider out), edge to edge (world units;
   * null with no convoy in the run): above 0 means the escort never sat on a freighter (M8-ENDGAME-POLISH-01).
   */
  readonly allyGap: number | null;
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

/** Air the escort keeps between its hull and the convoy's, edge to edge, on station (world units). */
export const ESCORT_CLEARANCE = 30;

/** Steer toward a point round the rocks and stations in the way (a short look ahead, a push off each). */
export function steer(content: Content, s: GameState, x: number, y: number, stop = 20, others: readonly { readonly x: number; readonly y: number; readonly radius: number }[] = []): FlightInput {
  const dx = x - s.ship.x;
  const dy = y - s.ship.y;
  const d = Math.hypot(dx, dy);
  if (d <= stop) return HOLD;
  const ux = dx / d;
  const uy = dy / d;
  let ax = ux;
  let ay = uy;
  // Coming in to stop: brake while the stop is closer than about a second of flight.
  const speed = Math.hypot(s.ship.vx, s.ship.vy);
  if (stop > 2 && d - stop < speed * 0.9) return { thrust: { x: ux * 0.15, y: uy * 0.15 }, brake: true };
  const radius = content.hulls.get(s.hullId)!.collisionRadius;
  const push = (ox: number, oy: number, r: number): void => {
    // The thing being flown to is not in the way.
    if (Math.hypot(ox - x, oy - y) <= r + stop + 5) return;
    const px = ox - s.ship.x;
    const py = oy - s.ship.y;
    const along = px * ux + py * uy;
    if (along < -r || along > 260 + r || along > d + r) return;
    // Its offset across the course (+ is to the left of it); clear of the hull and a margin, it is not in the way.
    const side = px * -uy + py * ux;
    const clear = r + radius + 40;
    if (Math.abs(side) >= clear) return;
    const k = ((clear - Math.abs(side)) / clear) * Math.max(0.2, 1 - along / (300 + r));
    const sign = side > 0 ? -1 : 1;
    ax += -uy * sign * k * 2.2;
    ay += ux * sign * k * 2.2;
  };
  for (const a of s.asteroids) if (a.remaining > 0 && Math.abs(a.x - s.ship.x) < 700 && Math.abs(a.y - s.ship.y) < 700) push(a.x, a.y, a.radius);
  for (const st of content.sectors.get(s.sectorId)!.stations) push(st.x, st.y, st.collisionRadius);
  // Ships to keep off as well (an escorted convoy's column).
  for (const o of others) push(o.x, o.y, o.radius);
  const n = Math.hypot(ax, ay) || 1;
  return { thrust: { x: ax / n, y: ay / n }, brake: false };
}

const dist = (a: { readonly x: number; readonly y: number }, b: { readonly x: number; readonly y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Fly a trial: start the elective at its board, then each stage's open objective (the trial's route where it has a
 * choice) until the run completes, ends or runs out of time. See the header for what is flown and what is estimated.
 */
export function playElective(content: Content, start: GameState, trial: Trial): TrialResult {
  const def = content.electives.get(trial.elective)!;
  const conditions = trial.conditions ?? [];
  const pacifist = conditions.includes('pacifist');
  const events: GameEvent[] = [];
  let s = start;
  // The decoy route takes its lure from the board's market before the run starts (Procession Watch sells volatile ice).
  if (trial.route === 'decoy') s = must(content, s, { type: 'Buy', resource: 'resource.volatile-ice', units: 40, quoteVersion: s.markets[s.dockedAt!]!.version }, events);
  s = must(content, s, { type: 'StartElective', elective: def.id, tier: trial.tier, option: trial.option ?? null, conditions: [...conditions] }, events);
  const creditsBefore = s.credits;
  let travel = 0;
  let retreats = 0;
  let retreating = 0;
  let ticks = 0;
  const cap = (trial.maxMinutes ?? def.minutes[1] * 2) * MINUTE;
  const routes: string[] = [];
  let reason = 'timeout';
  let won = false;
  let credits = 0;

  const leave = (): void => {
    if (s.dockedAt !== null) s = must(content, must(content, s, { type: 'Undock' }, events), { type: 'SkipDocking' }, events);
  };
  /** Through the lanes to a sector: jumps by command, the flight between gates estimated. */
  const travelTo = (sector: string): void => {
    if (s.sectorId === sector) return;
    leave();
    const route = gateRoute(content, s.sectorId, sector, s.flags);
    if (route === null) throw new Error(`no lane from ${s.sectorId} to ${sector}`);
    const speed = shipStats(content, s).maxSpeed;
    for (const g of route) {
      const gate = content.sectors.get(s.sectorId)!.gates.find((x) => x.id === g)!;
      travel += (dist(s.ship, gate) / speed) * 1.2;
      s = { ...s, ship: { ...s.ship, x: gate.x, y: gate.y + JUMP_RANGE / 2, vx: 0, vy: 0 } };
      s = must(content, s, { type: 'Jump', gate: g }, events);
    }
  };
  /** Fight: the threat nearest the guarded point (or the ship), never one already running. */
  const fight = (guard: { readonly x: number; readonly y: number } | null, prefer: (e: EnemyState) => boolean = () => false, keepOff: readonly { readonly x: number; readonly y: number; readonly radius: number }[] = []): FlightInput | null => {
    const near = guard ?? s.ship;
    const all = hostiles(s).filter((e) => e.mode !== 'flee' && dist(e, near) < 1400);
    if (all.length === 0 || pacifist) return null;
    const pool = all.some(prefer) ? all.filter(prefer) : all;
    const target = [...pool].sort((a, b) => dist(a, near) - dist(b, near))[0]!;
    if (s.target !== target.id) s = tryCmd(content, s, { type: 'SelectTarget', target: target.id })?.state ?? s;
    // Heat discipline: the guns rest near the top of the gauge rather than lock up in an overheat.
    const hot = s.systems.heat >= content.combat.heat.max * 1000 * 0.85;
    const cool = s.systems.heat <= content.combat.heat.max * 1000 * 0.45;
    if (hot && s.combat.firing) s = tryCmd(content, s, { type: 'SetFiring', firing: false })?.state ?? s;
    else if (!s.combat.firing && (cool || s.systems.heat < content.combat.heat.max * 1000 * 0.85) && !hot) s = tryCmd(content, s, { type: 'SetFiring', firing: true })?.state ?? s;
    // A boss lining up a ram or a heavy shot: across its line (a ram) or out of its reach (a heavy shot), as
    // tests/integration/encounter-helpers.ts fightFlagship does.
    for (const e of all) {
      const def = content.enemies.get(e.def)!;
      if (def.boss === null) continue;
      const intent = enemyIntent(e, def, s.tick);
      if (intent !== 'charging' && intent !== 'firing') continue;
      const gun = enemyWeapon(def, e);
      const bx = e.x - s.ship.x;
      const by = e.y - s.ship.y;
      const bd = Math.hypot(bx, by) || 1;
      if (def.boss.phases[e.phase]?.ram && bd < gun.range + 160) return { thrust: { x: Math.cos(e.heading) * 0.9 - (bx / bd) * 0.3, y: Math.sin(e.heading) * 0.9 - (by / bd) * 0.3 }, brake: false };
      // Only a ship quick enough to get out and back before the boss walks off dodges a heavy shot; a capital tanks it.
      if (gun.dps >= 20 && bd < gun.range + 25 && shipStats(content, s).maxSpeed >= 120) return { thrust: { x: -bx / bd, y: -by / bd }, brake: false };
    }
    const d = dist(target, s.ship);
    const reach = shipStats(content, s).weaponMinRange - 15;
    return d > reach ? steer(content, s, target.x, target.y, reach, keepOff) : aim(target.x - s.ship.x, target.y - s.ship.y);
  };
  /** While flying somewhere, fire at whatever is in reach (turrets turn on their own; the stick stays on the course). */
  const fireOnTheWay = (): void => {
    if (pacifist) return;
    const range = shipStats(content, s).weaponMinRange;
    const t = hostiles(s).filter((e) => dist(e, s.ship) < range).sort((a, b) => dist(a, s.ship) - dist(b, s.ship))[0];
    if (!t) return;
    if (s.target !== t.id) s = tryCmd(content, s, { type: 'SelectTarget', target: t.id })?.state ?? s;
    if (!s.combat.firing) s = tryCmd(content, s, { type: 'SetFiring', firing: true })?.state ?? s;
  };

  const objectiveInput = (o: ObjectiveDef): FlightInput => {
    switch (o.kind) {
      case 'encounter': {
        const post = s.encounter.scripted.find((e) => e.id === o.encounter);
        if (!post) return HOLD;
        travelTo(post.sector);
        if (o.outcome === 'decoyed') {
          const lure = lureOf(content, s, o.encounter);
          const engaged = s.encounter.enemy?.encounter === o.encounter ? s.encounter.enemy : null;
          const at = engaged ?? post;
          if (lure !== null && dist(s.ship, at) < lure.range + 30) {
            const r = tryCmd(content, s, { type: 'ReleaseLure', encounter: o.encounter });
            if (r) {
              s = r.state;
              events.push(...r.events);
              return HOLD;
            }
          }
          return steer(content, s, at.x, at.y, 60);
        }
        const boss = s.encounter.enemy?.encounter === o.encounter ? s.encounter.enemy : null;
        if (boss !== null) return fight(null, (e) => e.group === `escort:${boss.id}`) ?? HOLD;
        return fight(null) ?? steer(content, s, post.x, post.y, 40);
      }
      case 'defend': {
        const d = content.scenarios.defences.get(o.defence)!;
        travelTo(d.sector);
        const c = defenceCentre(content, d);
        return fight(c) ?? steer(content, s, c.x + 120, c.y + 120, 40);
      }
      case 'convoy': {
        const cdef = content.scenarios.convoys.get(o.convoy)!;
        travelTo(cdef.sector);
        const convoy = s.scenarios.convoys.find((c) => c.id === o.convoy);
        if (!convoy) return HOLD;
        const lead = convoy.ships.find((x) => !x.arrived) ?? convoy.ships[0]!;
        // The freighters' hulls, kept off on the way in, in a fight and on station (M8-ENDGAME-POLISH-01).
        const column = convoy.ships.map((x) => ({ x: x.x, y: x.y, radius: allyDef(cdef, x.id)?.collisionRadius ?? 0 }));
        // Clear each ambush (the next one waits until it is gone): the convoy holds while its escort is off its lead.
        const raiders = hostiles(s).filter((e) => e.mode !== 'flee' && dist(e, lead) < 900);
        if (raiders.length > 0) {
          const f = fight(lead, (e) => e.group === `convoy:${o.convoy}`, column);
          if (f !== null) return f;
        }
        fireOnTheWay();
        // Station-keeping on the path ahead of the lead, far enough ahead that the lead never drives into the escort, and
        // round the column on the way in (M8-ENDGAME-POLISH-01: a point 90 ahead with a 50 stop let the convoy run through
        // the escort, the hulls drawn over each other, and the escort's hull knocked loose rocks off the convoy's road).
        const goal = cdef.path[Math.min(lead.leg, cdef.path.length - 1)]!;
        const len = dist(goal, lead) || 1;
        const clear = Math.max(...cdef.ships.map((x) => x.collisionRadius)) + content.hulls.get(s.hullId)!.collisionRadius + ESCORT_CLEARANCE;
        const ux = (goal.x - lead.x) / len;
        const uy = (goal.y - lead.y) / len;
        // On the last leg the road ahead ends among the freighters already in: off the lead's port beam instead.
        if (lead.leg >= cdef.path.length - 1) return steer(content, s, lead.x + uy * clear, lead.y - ux * clear, 25, column);
        // A slow hull (a capital) needs more road to get going again before the lead reaches it.
        const ahead = clear + Math.max(120, 3 * cdef.speed + (240 * cdef.speed) / Math.max(1, shipStats(content, s).maxSpeed));
        return steer(content, s, lead.x + ux * ahead, lead.y + uy * ahead, 25, column);
      }
      case 'evade': {
        const rdef = content.scenarios.runs.get(o.run)!;
        travelTo(rdef.sector);
        const r = s.scenarios.runs.find((x) => x.id === o.run);
        if (!r) return HOLD;
        // A ship too slow to outrun the interceptors (a capital) stands and shoots the ones closing in, then goes on.
        const slow = shipStats(content, s).maxSpeed < 120;
        if (slow && r.status === 'running') {
          const closing = hostiles(s).some((e) => e.mode !== 'flee' && dist(e, s.ship) < Math.max(rdef.lock.range * 3, 520));
          const f = closing ? fight(null) : null;
          if (f) return f;
        }
        fireOnTheWay();
        const wp = r.status === 'armed' ? rdef.start : rdef.waypoints[r.waypoint]!;
        return steer(content, s, wp.x, wp.y, 1);
      }
      case 'salvage': {
        const sec = [...content.sectors.values()].find((x) => x.landmarks.some((l) => l.id === o.landmark))!;
        travelTo(sec.id);
        // Old machines awake near the pods: clear the ones closing in first (a pacifist pilot just keeps working).
        if (hostiles(s).some((e) => e.mode !== 'flee' && dist(e, s.ship) < 600)) {
          const f = fight(null);
          if (f) return f;
        }
        const l = sec.landmarks.find((x) => x.id === o.landmark)!;
        if (dist(s.ship, l) <= SALVAGE_RANGE + l.collisionRadius - 10) {
          const r = tryCmd(content, s, { type: 'Salvage', landmark: l.id });
          if (r) {
            s = r.state;
            events.push(...r.events);
          }
          return HOLD;
        }
        fireOnTheWay();
        return steer(content, s, l.x, l.y, SALVAGE_RANGE - 25);
      }
      case 'vault': {
        const v = content.vaults.get(o.vault)!;
        travelTo(v.sector);
        const state = s.vaults.find((x) => x.id === o.vault);
        if (!state || state.status === 'open') return HOLD;
        const next = v.consoles.find((c) => c.id === v.sequence[state.lit.length])!;
        if (dist(s.ship, next) <= v.reach - 15) {
          if (s.flags[revealedFlag(v.id, next.id)] !== true) {
            if (s.target !== consoleTarget(v.id, next.id)) s = must(content, s, { type: 'SelectTarget', target: consoleTarget(v.id, next.id) }, events);
            if (s.scanner.deep === null) s = tryCmd(content, s, { type: 'StartDeepScan' })?.state ?? s;
            return HOLD;
          }
          const r = tryCmd(content, s, { type: 'RouteVaultPower', vault: v.id, console: next.id });
          if (r) {
            s = r.state;
            events.push(...r.events);
          }
          return HOLD;
        }
        return steer(content, s, next.x, next.y, v.reach - 40);
      }
      case 'sell': {
        // Mine the resource nearest the station's sector, then sell it there (see the header).
        const st = stationOf(content, o.station!);
        const want = o.resource!;
        const need = o.units - (s.electives.active?.progress.counts[o.id] ?? 0);
        const room = shipStats(content, s).cargoCapacity - cargoUsed(s.cargo);
        const have = s.cargo[want] ?? 0;
        if (have >= need || room <= 0 || (have > 0 && s.dockedAt === st.id)) {
          if (s.sectorId !== st.sector) travelTo(st.sector);
          if (s.dockedAt !== st.id) {
            if (s.mining.active) s = must(content, s, { type: 'StopMining' }, events);
            if (dist(s.ship, st) > st.dockRadius - 20) return steer(content, s, st.x, st.y, st.dockRadius - 30);
            s = must(content, s, { type: 'Dock', station: st.id }, events);
            s = must(content, s, { type: 'SkipDocking' }, events);
          }
          s = must(content, s, { type: 'Sell', resource: want, units: have, quoteVersion: s.markets[st.id]!.version }, events);
          leave();
          return HOLD;
        }
        leave();
        travelTo(st.sector);
        const threat = fight(null);
        if (threat !== null && hostiles(s).some((e) => dist(e, s.ship) < 500)) {
          if (s.mining.active) s = must(content, s, { type: 'StopMining' }, events);
          return threat;
        }
        if (s.mining.active) return HOLD;
        const rock = s.asteroids.filter((a) => a.resource === want && a.remaining > 0).sort((a, b) => dist(a, s.ship) - dist(b, s.ship))[0];
        if (!rock) return HOLD;
        const reach = content.sectors.get(s.sectorId)!.miningRange;
        if (dist(rock, s.ship) > rock.radius + reach - 4) return steer(content, s, rock.x, rock.y, rock.radius + reach - 12);
        if (s.target !== rock.id) s = must(content, s, { type: 'SelectTarget', target: rock.id }, events);
        s = tryCmd(content, s, { type: 'StartMining' })?.state ?? s;
        return HOLD;
      }
      default:
        throw new Error(`${def.id}: no pilot for a ${o.kind} objective`);
    }
  };

  const stats0 = shipStats(content, s);
  /** The run's end, if it has come (a command can end it as well as a tick). */
  const ended = (): boolean => {
    const end = events.find((e) => e.type === 'ElectiveCompleted' || e.type === 'ElectiveEnded');
    if (!end) return false;
    won = end.type === 'ElectiveCompleted';
    reason = end.type === 'ElectiveCompleted' ? 'completed' : end.reason;
    credits = end.type === 'ElectiveCompleted' ? end.credits : 0;
    return true;
  };
  let allyGap: number | null = null;
  const noteAllyGap = (): void => {
    // On station only: with raiders out the pilot fights where the fight is, as a player does.
    if (hostiles(s).length > 0) return;
    const mine = content.hulls.get(s.hullId)!.collisionRadius;
    for (const c of s.scenarios.convoys) {
      const cdef = content.scenarios.convoys.get(c.id)!;
      if (cdef.sector !== s.sectorId || s.dockedAt !== null) continue;
      for (const ship of c.ships) {
        const gap = dist(ship, s.ship) - mine - (allyDef(cdef, ship.id)?.collisionRadius ?? 0);
        allyGap = allyGap === null ? gap : Math.min(allyGap, gap);
      }
    }
  };
  let mark = { x: s.ship.x, y: s.ship.y };
  let stuck = 0;
  let wedged = 0;
  let dodge = 0;
  let dodgeSign = 1;
  while (ticks < cap) {
    if (ended()) break;
    const a = activeElective(content, s);
    if (a === null) break;
    const stats = shipStats(content, s);
    let input: FlightInput;
    if (retreating > 0) {
      // Away from every threat until none is near, then a full repair (the dock it stands for: 2 minutes).
      const near = hostiles(s).filter((e) => dist(e, s.ship) < 1300);
      if ((near.length === 0 && s.encounter.enemy === null) || retreating > 90 * SECOND) {
        s = repaired(content, s);
        travel += 120;
        retreating = 0;
        input = HOLD;
      } else {
        retreating++;
        const cx = near.reduce((n, e) => n + e.x, 0) / Math.max(1, near.length);
        const cy = near.reduce((n, e) => n + e.y, 0) / Math.max(1, near.length);
        const ax = s.ship.x - (near.length > 0 ? cx : s.ship.x - 1);
        const ay = s.ship.y - (near.length > 0 ? cy : s.ship.y);
        const k = Math.hypot(ax, ay) || 1;
        input = steer(content, s, s.ship.x + (ax / k) * 600, s.ship.y + (ay / k) * 600, 1);
      }
    } else if (s.combat.hull < stats.hullMax * 1000 * 0.34 && s.dockedAt === null) {
      retreating = 1;
      retreats++;
      if (s.combat.firing) s = tryCmd(content, s, { type: 'SetFiring', firing: false })?.state ?? s;
      input = HOLD;
    } else {
      const stage = scaledStage(content, a.def, a.run.tier, a.run.progress.stage);
      const open = stage.objectives.filter((o) => !a.run.progress.done.includes(o.id) && o.optional !== true);
      const pick = open.find((o) => trial.route !== undefined && o.route === trial.route) ?? open[0];
      if (pick !== undefined && pick.kind !== 'sell') leave();
      input = pick === undefined ? HOLD : objectiveInput(pick);
    }
    if (ended() || activeElective(content, s) === null) break;
    // Stuck against a rock while trying to fly: sidestep across the course for a second and a half.
    if (ticks % SECOND === 0) {
      const moved = dist(s.ship, mark);
      mark = { x: s.ship.x, y: s.ship.y };
      const pushing = Math.hypot(input.thrust.x, input.thrust.y) > 0.5 && !input.brake;
      stuck = pushing && moved < 6 ? stuck + 1 : 0;
      if (stuck >= 2) {
        // Each time in a row it sticks, back off longer before the sidestep (a capital wedged in a pocket of rocks).
        wedged = Math.min(wedged + 1, 4);
        dodge = 45 + 30 * wedged;
        dodgeSign = -dodgeSign;
        stuck = 0;
      } else if (moved > 40) wedged = 0;
    }
    if (dodge > 0) {
      dodge--;
      const k = Math.hypot(input.thrust.x, input.thrust.y) || 1;
      const back = dodge > 45 ? 1 : 0.4;
      const across = dodge > 45 ? 0.3 : 0.9;
      input = { thrust: { x: (-input.thrust.y / k) * dodgeSign * across - (input.thrust.x / k) * back, y: (input.thrust.x / k) * dodgeSign * across - (input.thrust.y / k) * back }, brake: false };
    }
    if (s.dockedAt !== null && s.docking === null) {
      const out = stepWorld(content, s, HOLD);
      s = out.state;
      events.push(...out.events);
    } else {
      const out = stepWorld(content, s, input);
      s = out.state;
      events.push(...out.events);
    }
    ticks++;
    noteAllyGap();
    if (ended()) break;
  }
  void stats0;
  for (const e of events) if (e.type === 'MissionRouteTaken' && e.mission === def.id) routes.push(e.route);
  const kills = events.filter((e) => e.type === 'EnemyDestroyed').length;
  const pacifistKept = !events.some((e) => e.type === 'ElectiveConditionBroken' && e.condition === 'pacifist');
  const flownMinutes = ticks / MINUTE;
  const travelMinutes = travel / 60;
  void creditsBefore;
  return { won, reason, routes, flownMinutes, travelMinutes, retreats, minutes: flownMinutes + travelMinutes, kills, credits, pacifistKept, allyGap, state: s, events };
}

/** The trials the balance run flies for an elective at a tier: one per route or option. */
export function trialsFor(def: ElectiveDef, tier: number): Trial[] {
  const options = def.options.length > 0 ? def.options.map((o) => o.id) : [null];
  const routes = [...new Set(def.stages.flatMap((st) => st.objectives.flatMap((o) => (o.route ? [o.route] : []))))];
  const out: Trial[] = [];
  for (const option of options) {
    // An option that names its route (Two Fronts) flies that route; otherwise each route of a choice stage.
    const optionRoute = option !== null && routes.includes(option) ? option : undefined;
    if (optionRoute !== undefined || routes.length === 0) out.push({ elective: def.id, tier, option, ...(optionRoute ? { route: optionRoute } : {}) });
    else for (const route of routes) out.push({ elective: def.id, tier, option, route });
  }
  return out;
}

const isMain = process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].split('/').pop()!);
if (isMain) {
  const content = bundledContent();
  const args = process.argv.slice(2);
  const tierArg = args.indexOf('--tier');
  const tiers = tierArg >= 0 ? [Number(args[tierArg + 1])] : [1, 5];
  const ids = args.filter((a, i) => a.startsWith('elective.') && (tierArg < 0 || i !== tierArg + 1));
  const finale = finaleSave(content);
  const pad = (v: string, n: number): string => v.padEnd(n);
  console.log(`${pad('elective', 34)} ${pad('tier', 4)} ${pad('fit', 10)} ${pad('option/route', 14)} ${pad('result', 10)} ${pad('minutes', 22)} ${pad('window', 7)} kills retreats pay`);
  for (const def of content.electives.values()) {
    if (ids.length > 0 && !ids.includes(def.id)) continue;
    for (const tier of tiers) {
      const fit: FitName = tier >= 4 ? 'capital' : 'chapter8';
      const trials = [...trialsFor(def, tier)];
      if (def.tags.includes('pacifist-ok') && tier === 1) {
        const peaceful = trials.find((t) => t.route !== 'fight' && t.route !== 'break') ?? trials[0]!;
        trials.push({ ...peaceful, conditions: ['pacifist'] });
      }
      for (const t of trials) {
        const r = playElective(content, trialStart(content, finale, def.id, fitFor(def, fit) === HAUL_FITS[fit] ? fit : fit, t.option ?? null), t);
        const label = [t.option, t.route, t.conditions?.includes('pacifist') ? 'pacifist' : null].filter((x) => x).join('/') || '-';
        const inWindow = r.won && r.minutes >= def.minutes[0] && r.minutes <= def.minutes[1];
        console.log(`${pad(def.id, 34)} ${pad(String(tier), 4)} ${pad(fitFor(def, fit).name, 10)} ${pad(label, 14)} ${pad(r.won ? 'won' : r.reason, 10)} ${pad(`${r.minutes.toFixed(1)} (${r.flownMinutes.toFixed(1)}+${r.travelMinutes.toFixed(1)})`, 22)} ${pad(`${def.minutes[0]}-${def.minutes[1]}${inWindow ? '' : ' !'}`, 7)} ${pad(String(r.kills), 5)} ${pad(String(r.retreats), 8)} ${r.credits}`);
      }
    }
  }
}
