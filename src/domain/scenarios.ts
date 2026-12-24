import { SIM_HZ } from './clock.ts';
import type { Content, ConvoyDef, DefenceDef, RunDef, WeaponDef } from './content-types.ts';
import { applyHit, recharge } from './damage.ts';
import { shieldCover } from './defence.ts';
import { groupKey, launchWing, obstaclesOf, withdrawGroup } from './hostiles.ts';
import { resolveCollisions } from './sector.ts';
import { electiveExtras } from './electives.ts';
import type { AllyState, ConvoyState, DefenceState, EnemyState, GameEvent, GameState, RunState, ScenarioKind, ScenarioOutcome } from './state.ts';

/**
 * Scripted set pieces for chapter 4 and later (masterplan v1.0 4.3 "a raider flagship threatens
 * infrastructure or an allied convoy. Fight with escorts, defend a fortified zone, or negotiate ... Noncombat
 * route has an interception evasion sequence rather than forced boss kill"; §9 "pirate AI prioritizes
 * vulnerable cargo ships", raids, escape). Three data-driven kinds, defined in content/scenarios.json and
 * started by mission or dialogue effects:
 *
 * - a **convoy** of allied freighters follows a path; raiders are sprung at waypoints;
 * - a **defence** of a fortified zone (a colony or a point) against waves, with a structure's integrity;
 * - an **evasion run**: reach waypoints in order while interceptors try to lock you down.
 *
 * Every hostile they send is an ordinary wing ship (src/domain/hostiles.ts) fought with the same rules as any
 * raider. None of them can fail the campaign: a lost convoy can be started again, a fallen zone and a caught run
 * re-arm, and leaving (docking, jumping, a tow) only pauses them at their checkpoint. Outcomes are flags
 * (`arrived.<id>`, `lost.<id>`, `held.<id>`, `fell.<id>`, `escaped.<id>`, `caught.<id>`) read by the
 * `convoy`, `defend` and `evade` objectives.
 *
 * Raiders' aim (documented rule): a raider sent at a convoy goes for the nearest freighter still afloat, and one
 * sent at a zone goes for its structure, unless the player's guns hit it within the last `aggroSeconds`; then it
 * turns on the player until that time passes. Escorts and interceptors always go for the player.
 */

export const scenarioFlag = (outcome: ScenarioOutcome, id: string): string => `${outcome}.${id}`;
export const allyId = (convoy: string, n: number): string => `ally.${convoy}.${n}`;
export const structureId = (defence: string): string => `structure.${defence}`;
/** Waypoints count as reached inside this distance (intermediate path points for freighters). */
const WAYPOINT_SLOP = 14;
const LOCK_FULL = 1000;

// ---------- Lookups ----------

/** A freighter's definition (its name, sprite, hull) from its id `ally.<convoy>.<n>`. */
export function allyDef(def: ConvoyDef, id: string): ConvoyDef['ships'][number] | undefined {
  return def.ships[Number(id.slice(id.lastIndexOf('.') + 1)) - 1];
}

export function convoyOfAlly(state: GameState, id: string): { convoy: ConvoyState; ship: AllyState } | null {
  for (const convoy of state.scenarios.convoys) {
    const ship = convoy.ships.find((x) => x.id === id);
    if (ship) return { convoy, ship };
  }
  return null;
}

/** Where a defended zone sits: on its claim site, or its own point. */
export function defenceCentre(content: Content, def: DefenceDef): { x: number; y: number } {
  if (def.site !== null) {
    const site = content.sectors.get(def.sector)!.claimSites.find((c) => c.id === def.site)!;
    return { x: site.x, y: site.y };
  }
  return { x: def.x, y: def.y };
}

export interface AimPoint {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

/** The thing a wing raider aims at, if it is not the player: an allied freighter or a defended structure in this sector. */
export function aimPoint(content: Content, state: GameState, aim: string | null): AimPoint | null {
  if (aim === null) return null;
  const ally = convoyOfAlly(state, aim);
  if (ally) {
    const def = content.scenarios.convoys.get(ally.convoy.id)!;
    if (def.sector !== state.sectorId) return null;
    return { id: aim, x: ally.ship.x, y: ally.ship.y, radius: allyDef(def, aim)?.collisionRadius ?? 16 };
  }
  for (const d of state.scenarios.defences) {
    if (structureId(d.id) !== aim || d.status !== 'active') continue;
    const def = content.scenarios.defences.get(d.id)!;
    if (def.sector !== state.sectorId) return null;
    const c = defenceCentre(content, def);
    return { id: aim, x: c.x, y: c.y, radius: def.structure.collisionRadius };
  }
  return null;
}

const aggroed = (enemy: EnemyState, seconds: number, tick: number): boolean => enemy.provokedTick > 0 && tick - enemy.provokedTick < seconds * SIM_HZ;

/** The documented aim rule (see the header). Called each tick for every wing ship. */
export function chooseAim(content: Content, state: GameState, enemy: EnemyState): string | null {
  const group = enemy.group ?? '';
  if (group.startsWith('convoy:')) {
    const id = group.slice('convoy:'.length);
    const def = content.scenarios.convoys.get(id);
    const convoy = state.scenarios.convoys.find((c) => c.id === id);
    if (!def || !convoy || aggroed(enemy, def.aggroSeconds, state.tick)) return null;
    let best: AllyState | null = null;
    let bestD = Infinity;
    for (const ship of convoy.ships) {
      const d = Math.hypot(ship.x - enemy.x, ship.y - enemy.y);
      if (d < bestD) {
        bestD = d;
        best = ship;
      }
    }
    return best?.id ?? null;
  }
  if (group.startsWith('defence:')) {
    const id = group.slice('defence:'.length);
    const def = content.scenarios.defences.get(id);
    const d = state.scenarios.defences.find((x) => x.id === id);
    if (!def || !d || d.status !== 'active' || aggroed(enemy, def.aggroSeconds, state.tick)) return null;
    return structureId(id);
  }
  return null;
}

/** One tick of a wing raider's fire landing on its aim (a freighter or a structure). A colony shield field over it takes its share. */
export function hitAim(content: Content, state: GameState, aim: string, weapon: WeaponDef, events: GameEvent[]): GameState {
  const point = aimPoint(content, state, aim);
  if (point === null) return state;
  const cover = shieldCover(content, state, point.x, point.y);
  const scale = 1000 - (cover?.reductionPermille ?? 0);
  const ally = convoyOfAlly(state, aim);
  if (ally) {
    const hit = applyHit(weapon, ally.ship, scale);
    events.push({ type: 'AllyHit', convoy: ally.convoy.id, ship: aim, shield: hit.toShield, hull: hit.toHull });
    if (hit.hull <= 0) {
      events.push({ type: 'AllyLost', convoy: ally.convoy.id, ship: aim });
      const convoy: ConvoyState = { ...ally.convoy, ships: ally.convoy.ships.filter((x) => x.id !== aim), lost: ally.convoy.lost + 1 };
      let s = withConvoy(state, convoy);
      if (s.target === aim) {
        s = { ...s, target: null };
        events.push({ type: 'TargetChanged', target: null });
      }
      return s;
    }
    return withConvoy(state, { ...ally.convoy, ships: ally.convoy.ships.map((x) => (x.id === aim ? { ...x, shield: hit.shield, hull: hit.hull, lastHitTick: state.tick } : x)) });
  }
  const defence = state.scenarios.defences.find((d) => structureId(d.id) === aim);
  if (!defence) return state;
  const hit = applyHit(weapon, { shield: 0, hull: defence.integrity }, scale);
  events.push({ type: 'StructureHit', defence: defence.id, hull: hit.toHull });
  return withDefence(state, { ...defence, integrity: hit.hull, lastHitTick: state.tick });
}

function withConvoy(state: GameState, convoy: ConvoyState): GameState {
  return { ...state, scenarios: { ...state.scenarios, convoys: state.scenarios.convoys.map((c) => (c.id === convoy.id ? convoy : c)) } };
}
function withDefence(state: GameState, d: DefenceState): GameState {
  return { ...state, scenarios: { ...state.scenarios, defences: state.scenarios.defences.map((x) => (x.id === d.id ? d : x)) } };
}
function withRun(state: GameState, r: RunState): GameState {
  return { ...state, scenarios: { ...state.scenarios, runs: state.scenarios.runs.map((x) => (x.id === r.id ? r : x)) } };
}

function setFlag(state: GameState, key: string): GameState {
  return state.flags[key] ? state : { ...state, flags: { ...state.flags, [key]: true } };
}

/** A set piece of any kind is under way in the player's sector: ordinary raids hold off while it runs. */
export function scenarioActiveHere(content: Content, state: GameState): boolean {
  const here = (sector: string): boolean => sector === state.sectorId;
  return (
    state.scenarios.convoys.some((c) => here(content.scenarios.convoys.get(c.id)!.sector)) ||
    state.scenarios.defences.some((d) => d.status === 'active' && here(content.scenarios.defences.get(d.id)!.sector)) ||
    state.scenarios.runs.some((r) => r.status === 'running' && here(content.scenarios.runs.get(r.id)!.sector))
  );
}

// ---------- Effects ----------

export const convoyResolved = (state: GameState, id: string): boolean => state.flags[scenarioFlag('arrived', id)] === true;
export const defenceResolved = (state: GameState, id: string): boolean => state.flags[scenarioFlag('held', id)] === true;
export const runResolved = (state: GameState, id: string): boolean => state.flags[scenarioFlag('escaped', id)] === true;

/** The freighters at the start of their path, in column behind the first point. */
export function formConvoy(def: ConvoyDef, tick: number): ConvoyState {
  const [p0, p1] = [def.path[0]!, def.path[1] ?? def.path[0]!];
  const len = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1;
  const back = { x: -(p1.x - p0.x) / len, y: -(p1.y - p0.y) / len };
  const heading = Math.atan2(-back.x, back.y) + 0;
  const ships = def.ships.map((sh, i): AllyState => ({ id: allyId(def.id, i + 1), x: p0.x + back.x * def.spacing * i, y: p0.y + back.y * def.spacing * i, heading, hull: sh.hull * 1000, shield: sh.shield * 1000, lastHitTick: 0, leg: 1, arrived: false }));
  return { id: def.id, ships, lost: 0, ambush: 0, wave: null, startedTick: tick };
}

/** The `convoy` effect. Starting one already under way, or one that has arrived, changes nothing; after a loss it starts afresh. */
export function startConvoy(content: Content, state: GameState, id: string, events: GameEvent[]): GameState {
  const def = content.scenarios.convoys.get(id)!;
  if (convoyResolved(state, id) || state.scenarios.convoys.some((c) => c.id === id)) return state;
  events.push({ type: 'ScenarioStarted', kind: 'convoy', id });
  return { ...state, scenarios: { ...state.scenarios, convoys: [...state.scenarios.convoys, formConvoy(def, state.tick)] } };
}

/**
 * A convoy a mission still needs, sent again: after every freighter was lost, or after it arrived with fewer
 * freighters than the objective asks for (the masterplan's "the campaign cannot fail"). Forms afresh at the start
 * of its path; the best arrival so far is kept. Called by the mission step, never while the convoy is running.
 */
export function reformConvoy(content: Content, state: GameState, id: string, events: GameEvent[]): GameState {
  if (state.scenarios.convoys.some((c) => c.id === id)) return state;
  const { [scenarioFlag('arrived', id)]: _arrived, ...flags } = state.flags;
  void _arrived;
  events.push({ type: 'ScenarioStarted', kind: 'convoy', id });
  return { ...state, flags, scenarios: { ...state.scenarios, convoys: [...state.scenarios.convoys, formConvoy(content.scenarios.convoys.get(id)!, state.tick)] } };
}

export function stopConvoy(state: GameState, id: string, events: GameEvent[]): GameState {
  if (!state.scenarios.convoys.some((c) => c.id === id)) return state;
  let s = withdrawGroup(state, groupKey('convoy', id), events);
  if (s.target !== null && s.target.startsWith(`ally.${id}.`)) {
    s = { ...s, target: null };
    events.push({ type: 'TargetChanged', target: null });
  }
  events.push({ type: 'ScenarioEnded', kind: 'convoy', id, outcome: 'stopped', survivors: 0 });
  return { ...s, scenarios: { ...s.scenarios, convoys: s.scenarios.convoys.filter((c) => c.id !== id) } };
}

/** The `defence` effect (arm). Arming one armed, active or held changes nothing. */
export function armDefence(content: Content, state: GameState, id: string, events: GameEvent[]): GameState {
  const def = content.scenarios.defences.get(id)!;
  if (defenceResolved(state, id) || state.scenarios.defences.some((d) => d.id === id)) return state;
  events.push({ type: 'ScenarioArmed', kind: 'defence', id });
  const d: DefenceState = { id, status: 'armed', wave: 0, nextWaveTick: null, integrity: def.structure.integrity * 1000, lastHitTick: 0 };
  return { ...state, scenarios: { ...state.scenarios, defences: [...state.scenarios.defences, d] } };
}

export function stopDefence(state: GameState, id: string, events: GameEvent[]): GameState {
  if (!state.scenarios.defences.some((d) => d.id === id)) return state;
  const s = withdrawGroup(state, groupKey('defence', id), events);
  events.push({ type: 'ScenarioEnded', kind: 'defence', id, outcome: 'stopped', survivors: 0 });
  return { ...s, scenarios: { ...s.scenarios, defences: s.scenarios.defences.filter((d) => d.id !== id) } };
}

/** The `evasion` effect (arm). Arming one armed, running or escaped changes nothing. */
export function armRun(state: GameState, id: string, events: GameEvent[]): GameState {
  if (runResolved(state, id) || state.scenarios.runs.some((r) => r.id === id)) return state;
  events.push({ type: 'ScenarioArmed', kind: 'run', id });
  const r: RunState = { id, status: 'armed', waypoint: 0, lock: 0, startedTick: 0, launched: 0 };
  return { ...state, scenarios: { ...state.scenarios, runs: [...state.scenarios.runs, r] } };
}

export function stopRun(state: GameState, id: string, events: GameEvent[]): GameState {
  if (!state.scenarios.runs.some((r) => r.id === id)) return state;
  const s = withdrawGroup(state, groupKey('run', id), events);
  events.push({ type: 'ScenarioEnded', kind: 'run', id, outcome: 'stopped', survivors: 0 });
  return { ...s, scenarios: { ...s.scenarios, runs: s.scenarios.runs.filter((r) => r.id !== id) } };
}

// ---------- The step ----------

/** Why the player is not with a set piece in `sector` right now, or null when they are (in the sector, undocked). */
function absence(state: GameState, sector: string, events: readonly GameEvent[]): 'docked' | 'left' | 'towed' | null {
  if (events.some((e) => e.type === 'ShipDisabled')) return 'towed';
  if (state.sectorId !== sector) return 'left';
  if (state.dockedAt !== null) return 'docked';
  return null;
}

const hasGroup = (state: GameState, group: string): boolean => state.encounter.wing.some((e) => e.group === group);

/**
 * Advance every set piece one tick. Runs after combat (so this tick's hits and kills are in) and before
 * missions (so an outcome counts the same tick). Pure.
 */
/** A wave's enemies with `extra` more, cycling its own list. */
function withExtras(enemies: readonly string[], extra: number): readonly string[] {
  return extra === 0 || enemies.length === 0 ? enemies : [...enemies, ...Array.from({ length: extra }, (_, k) => enemies[k % enemies.length]!)];
}

export function stepScenarios(content: Content, state: GameState, events: GameEvent[]): GameState {
  const sc = state.scenarios;
  if (sc.convoys.length === 0 && sc.defences.length === 0 && sc.runs.length === 0) return state;
  let s = state;
  for (const c of sc.convoys) s = stepConvoy(content, s, c.id, events);
  for (const d of sc.defences) s = stepDefence(content, s, d.id, events);
  for (const r of sc.runs) s = stepRun(content, s, r.id, events);
  return s;
}

function endScenario(state: GameState, kind: ScenarioKind, id: string, outcome: ScenarioOutcome, survivors: number, events: GameEvent[]): GameState {
  events.push({ type: 'ScenarioEnded', kind, id, outcome, survivors });
  return setFlag(state, scenarioFlag(outcome, id));
}

function stepConvoy(content: Content, state: GameState, id: string, events: GameEvent[]): GameState {
  const def = content.scenarios.convoys.get(id)!;
  let convoy = state.scenarios.convoys.find((c) => c.id === id)!;
  const group = groupKey('convoy', id);
  let s = state;

  if (convoy.ships.length === 0) {
    // Every freighter lost: the raiders go home with the cargo. Content may start it again (a retry).
    s = withdrawGroup(s, group, events);
    s = endScenario(s, 'convoy', id, 'lost', 0, events);
    return { ...s, scenarios: { ...s.scenarios, convoys: s.scenarios.convoys.filter((c) => c.id !== id) } };
  }

  const away = absence(s, def.sector, events);
  if (away !== null) {
    // Without its escort the convoy holds where it is; raiders out now break off and that ambush is set again.
    if (convoy.wave !== null) {
      s = withdrawGroup(s, group, events);
      events.push({ type: 'ScenarioPaused', kind: 'convoy', id, reason: away });
      convoy = { ...convoy, ambush: convoy.wave, wave: null };
      s = withConvoy(s, convoy);
    }
    return s;
  }

  // An ambush is beaten once none of its raiders is left (destroyed or fled).
  if (convoy.wave !== null && !hasGroup(s, group)) convoy = { ...convoy, wave: null };

  // Shields recharge as the player's do.
  convoy = { ...convoy, ships: convoy.ships.map((sh) => ({ ...sh, shield: recharge(sh.shield, allyDef(def, sh.id)?.shield ?? 0, sh.lastHitTick, s.tick) })) };

  // It moves while its escort is close to the lead freighter.
  const lead = convoy.ships.find((x) => !x.arrived) ?? convoy.ships[0]!;
  const escorted = Math.hypot(s.ship.x - lead.x, s.ship.y - lead.y) <= def.escortRadius;
  if (escorted) {
    const sector = content.sectors.get(def.sector)!;
    const obstacles = obstaclesOf(sector, s);
    const moved: AllyState[] = [];
    for (let i = 0; i < convoy.ships.length; i++) {
      const ship = convoy.ships[i]!;
      if (ship.arrived) {
        moved.push(ship);
        continue;
      }
      const ahead = i > 0 ? moved[i - 1]! : null;
      // Keep station in column: wait while the ship ahead is closer than the spacing (unless it has arrived).
      if (ahead !== null && !ahead.arrived && Math.hypot(ahead.x - ship.x, ahead.y - ship.y) < def.spacing) {
        moved.push(ship);
        continue;
      }
      const goal = def.path[ship.leg]!;
      const last = ship.leg === def.path.length - 1;
      const d = Math.hypot(goal.x - ship.x, goal.y - ship.y);
      const step = def.speed / SIM_HZ;
      if (last && d <= def.arriveRadius) {
        moved.push({ ...ship, arrived: true });
        continue;
      }
      const k = Math.min(1, step / (d || 1));
      const radius = allyDef(def, ship.id)?.collisionRadius ?? 16;
      const placed = resolveCollisions({ x: ship.x + (goal.x - ship.x) * k, y: ship.y + (goal.y - ship.y) * k, vx: 0, vy: 0, heading: ship.heading, throttle: 0 }, radius, { halfWidth: sector.halfWidth, halfHeight: sector.halfHeight, asteroids: obstacles });
      const heading = d > 1 ? Math.atan2(goal.x - ship.x, -(goal.y - ship.y)) + 0 : ship.heading;
      const reached = !last && Math.hypot(goal.x - placed.x, goal.y - placed.y) <= WAYPOINT_SLOP;
      moved.push({ ...ship, x: placed.x, y: placed.y, heading, leg: reached ? ship.leg + 1 : ship.leg });
    }
    convoy = { ...convoy, ships: moved };
  }

  // Ambushes spring as the lead freighter passes their waypoint, one at a time.
  const furthest = Math.max(...convoy.ships.map((x) => (x.arrived ? def.path.length : x.leg)));
  const next = def.ambushes[convoy.ambush];
  if (convoy.wave === null && next !== undefined && furthest > next.atWaypoint) {
    s = withConvoy(s, convoy);
    const front = convoy.ships.find((x) => !x.arrived) ?? convoy.ships[0]!;
    const goal = def.path[Math.min(front.leg, def.path.length - 1)]!;
    const len = Math.hypot(goal.x - front.x, goal.y - front.y) || 1;
    const side = { x: -(goal.y - front.y) / len, y: (goal.x - front.x) / len };
    // An elective's tier sends extra raiders with each ambush of its own convoys (M8-ENDGAME E1b), cycling the list.
    const raiders = withExtras(next.enemies, electiveExtras(content, s, 'convoy', id));
    raiders.forEach((enemy, i) => {
      const sign = i % 2 === 0 ? 1 : -1;
      const along = 40 * Math.floor(i / 2);
      s = launchWing(content, s, enemy, front.x + side.x * next.distance * sign + ((goal.x - front.x) / len) * along, front.y + side.y * next.distance * sign + ((goal.y - front.y) / len) * along, group, front.id, events);
    });
    events.push({ type: 'WaveLaunched', kind: 'convoy', id, wave: convoy.ambush, raiders: raiders.length });
    convoy = { ...convoy, wave: convoy.ambush, ambush: convoy.ambush + 1 };
  }

  // Every freighter still afloat is in: the convoy has arrived. Raiders still about break off.
  if (convoy.ships.every((x) => x.arrived)) {
    s = withdrawGroup(withConvoy(s, convoy), group, events);
    const survivors = convoy.ships.length;
    s = endScenario(s, 'convoy', id, 'arrived', survivors, events);
    const best = Math.max(survivors, s.scenarios.arrivals[id] ?? 0);
    if (s.target !== null && s.target.startsWith(`ally.${id}.`)) {
      s = { ...s, target: null };
      events.push({ type: 'TargetChanged', target: null });
    }
    return { ...s, scenarios: { ...s.scenarios, convoys: s.scenarios.convoys.filter((c) => c.id !== id), arrivals: { ...s.scenarios.arrivals, [id]: best } } };
  }
  return withConvoy(s, convoy);
}

/** After a fall the attackers regroup this long before the zone can start again (you may stay, repair or leave). */
export const DEFENCE_REGROUP_SECONDS = 20;

/**
 * Fresh integrity, back to waiting at the wave it reached (a checkpoint). While armed, `nextWaveTick` is the
 * earliest tick it may start again (null: as soon as you enter).
 */
function rearmDefence(content: Content, d: DefenceState, notBefore: number | null): DefenceState {
  return { ...d, status: 'armed', nextWaveTick: notBefore, integrity: content.scenarios.defences.get(d.id)!.structure.integrity * 1000 };
}

function stepDefence(content: Content, state: GameState, id: string, events: GameEvent[]): GameState {
  const def = content.scenarios.defences.get(id)!;
  let d = state.scenarios.defences.find((x) => x.id === id)!;
  const group = groupKey('defence', id);
  let s = state;
  const away = absence(s, def.sector, events);
  const centre = defenceCentre(content, def);

  if (d.status === 'armed') {
    if (away === null && (d.nextWaveTick === null || s.tick >= d.nextWaveTick) && Math.hypot(s.ship.x - centre.x, s.ship.y - centre.y) <= def.radius) {
      d = { ...d, status: 'active', nextWaveTick: s.tick + def.waves[d.wave]!.delaySeconds * SIM_HZ, lastHitTick: 0 };
      events.push({ type: 'ScenarioStarted', kind: 'defence', id });
      return withDefence(s, d);
    }
    return s;
  }

  if (away !== null) {
    // A retreat: the attackers pull back; the zone waits at the wave it reached, its structure patched up.
    s = withdrawGroup(s, group, events);
    events.push({ type: 'ScenarioPaused', kind: 'defence', id, reason: away });
    return withDefence(s, rearmDefence(content, d, null));
  }

  if (d.integrity <= 0) {
    s = withdrawGroup(s, group, events);
    s = endScenario(s, 'defence', id, 'fell', 0, events);
    return withDefence(s, rearmDefence(content, d, s.tick + DEFENCE_REGROUP_SECONDS * SIM_HZ));
  }

  if (d.nextWaveTick !== null && s.tick >= d.nextWaveTick) {
    const wave = def.waves[d.wave]!;
    // An elective's tier sends extra attackers with each wave at its own defences (M8-ENDGAME E1b).
    const raiders = withExtras(wave.enemies, electiveExtras(content, s, 'defence', id));
    raiders.forEach((enemy, i) => {
      const from = wave.from[i % wave.from.length]!;
      s = launchWing(content, s, enemy, from.x + 30 * Math.floor(i / wave.from.length), from.y, group, structureId(id), events);
    });
    events.push({ type: 'WaveLaunched', kind: 'defence', id, wave: d.wave, raiders: raiders.length });
    return withDefence(s, { ...d, nextWaveTick: null });
  }

  if (d.nextWaveTick === null && !hasGroup(s, group)) {
    // This wave is beaten.
    const wave = d.wave + 1;
    if (wave >= def.waves.length) {
      s = endScenario(s, 'defence', id, 'held', 0, events);
      return { ...s, scenarios: { ...s.scenarios, defences: s.scenarios.defences.filter((x) => x.id !== id) } };
    }
    return withDefence(s, { ...d, wave, nextWaveTick: s.tick + def.waves[wave]!.delaySeconds * SIM_HZ });
  }
  return withDefence(s, d);
}

export function runStartBlocker(def: RunDef, state: GameState): string | null {
  return def.requires !== null && state.flags[def.requires.flag] !== true ? def.requires.lockedText : null;
}

/** After a catch the pickets regroup this long before the run can start again (time to come about and line up). */
export const RUN_REGROUP_SECONDS = 5;

/** Back to its start. While armed, `startedTick` is the earliest tick the run may start again (0: any time). */
function rearmRun(r: RunState, notBefore: number): RunState {
  return { ...r, status: 'armed', waypoint: 0, lock: 0, startedTick: notBefore, launched: 0 };
}

function stepRun(content: Content, state: GameState, id: string, events: GameEvent[]): GameState {
  const def = content.scenarios.runs.get(id)!;
  let r = state.scenarios.runs.find((x) => x.id === id)!;
  const group = groupKey('run', id);
  let s = state;
  const away = absence(s, def.sector, events);

  if (r.status === 'armed') {
    if (away === null && s.tick >= r.startedTick && runStartBlocker(def, s) === null && Math.hypot(s.ship.x - def.start.x, s.ship.y - def.start.y) <= def.start.radius) {
      events.push({ type: 'ScenarioStarted', kind: 'run', id });
      return withRun(s, { ...r, status: 'running', waypoint: 0, lock: 0, startedTick: s.tick, launched: 0 });
    }
    return s;
  }

  if (away !== null) {
    s = withdrawGroup(s, group, events);
    // Disabled on the run is caught (a retry from the start); docking or leaving abandons it (also from the start).
    if (away === 'towed') s = endScenario(s, 'run', id, 'caught', 0, events);
    else events.push({ type: 'ScenarioPaused', kind: 'run', id, reason: away });
    return withRun(s, rearmRun(r, 0));
  }

  // Interceptors launch on their schedule.
  while (r.launched < def.interceptors.length && s.tick - r.startedTick >= def.interceptors[r.launched]!.delaySeconds * SIM_HZ) {
    const it = def.interceptors[r.launched]!;
    // An elective's tier sends extra interceptors with each one on its own runs (M8-ENDGAME E1b), beside it.
    const extra = electiveExtras(content, s, 'run', id);
    for (let k = 0; k <= extra; k++) s = launchWing(content, s, it.enemy, it.from.x + 30 * k, it.from.y, group, null, events);
    events.push({ type: 'WaveLaunched', kind: 'run', id, wave: r.launched, raiders: 1 + extra });
    r = { ...r, launched: r.launched + 1 };
  }

  // Waypoints in order.
  const wp = def.waypoints[r.waypoint]!;
  if (Math.hypot(s.ship.x - wp.x, s.ship.y - wp.y) <= wp.radius) {
    r = { ...r, waypoint: r.waypoint + 1 };
    events.push({ type: 'RunWaypoint', run: id, waypoint: r.waypoint, of: def.waypoints.length });
    if (r.waypoint >= def.waypoints.length) {
      s = withdrawGroup(s, group, events);
      s = endScenario(s, 'run', id, 'escaped', 0, events);
      return { ...s, scenarios: { ...s.scenarios, runs: s.scenarios.runs.filter((x) => x.id !== id) } };
    }
  }

  // The lock: each interceptor in range (engines running) adds to it; with none close it bleeds away.
  const close = s.encounter.wing.filter((e) => e.group === group && s.tick >= e.disabledUntilTick && Math.hypot(e.x - s.ship.x, e.y - s.ship.y) <= def.lock.range).length;
  const lock = close > 0 ? Math.min(LOCK_FULL, r.lock + Math.ceil((def.lock.perSecond * close) / SIM_HZ)) : Math.max(0, r.lock - Math.ceil(def.lock.decayPerSecond / SIM_HZ));
  r = { ...r, lock };
  if (lock >= LOCK_FULL) {
    s = withdrawGroup(s, group, events);
    s = endScenario(s, 'run', id, 'caught', 0, events);
    return withRun(s, rearmRun(r, s.tick + RUN_REGROUP_SECONDS * SIM_HZ));
  }
  return withRun(s, r);
}

export const RUN_LOCK_FULL = LOCK_FULL;
