import type { Content, EnemyDef, SectorDef } from './content-types.ts';
import { resolveCollisions } from './sector.ts';
import { ENEMY_SYSTEMS, HOSTILE_AT_REST, type EnemyState, type GameEvent, type GameState } from './state.ts';
import { presentLandmarks, visibleContacts } from './world.ts';

/**
 * Every hostile ship in the sector: the lead slot (`encounter.enemy`: a raid, a patrol, a scripted encounter)
 * and the wing (`encounter.wing`: escorts, convoy raiders, zone attackers, interceptors). Selection, firing,
 * turrets, the scanner and the HUD look hostiles up here, so a wing ship is fought exactly like the lead.
 */

/** At most this many wing ships at once (a boss's escorts plus a wave). */
export const MAX_WING = 8;

export function hostiles(state: GameState): EnemyState[] {
  return state.encounter.enemy === null ? [...state.encounter.wing] : [state.encounter.enemy, ...state.encounter.wing];
}

export function hostileById(state: GameState, id: string | null): EnemyState | null {
  if (id === null) return null;
  if (state.encounter.enemy?.id === id) return state.encounter.enemy;
  return state.encounter.wing.find((e) => e.id === id) ?? null;
}

export const isWing = (state: GameState, id: string | null): boolean => id !== null && state.encounter.wing.some((e) => e.id === id);

/** Things ships steer round: live rocks, stations, contacts, claim sites, solid landmarks. */
export function obstaclesOf(sector: SectorDef, state: GameState): { x: number; y: number; radius: number }[] {
  // A Falserock's rock is not there while its creature is out (src/domain/falserocks.ts `awakeRocks`).
  const awake = new Set<string>();
  for (const e of state.encounter.wing) if (e.group !== null && (e.group.startsWith('lurk:') || e.group.startsWith('moon:'))) awake.add(e.group.slice(5));
  return [
    ...(awake.size === 0 ? state.asteroids.filter((a) => a.remaining > 0) : state.asteroids.filter((a) => a.remaining > 0 && !awake.has(a.id))),
    ...sector.stations.map((s) => ({ x: s.x, y: s.y, radius: s.collisionRadius })),
    ...visibleContacts(sector, state).map((c) => ({ x: c.x, y: c.y, radius: c.collisionRadius })),
    ...sector.claimSites.map((c) => ({ x: c.x, y: c.y, radius: c.collisionRadius })),
    ...presentLandmarks(sector, state).filter((l) => l.collisionRadius > 0).map((l) => ({ x: l.x, y: l.y, radius: l.collisionRadius })),
  ];
}

/** The fields a lead-slot enemy carries at rest beside its position, hull and rhythm (no group, aim, generator or ram yet). */
export const ENEMY_EXTRAS = { group: null, provokedTick: 0, aim: null, generator: 0, generatorDownUntilTick: 0, rammedTick: 0, lockTick: 0, ...ENEMY_SYSTEMS, ...HOSTILE_AT_REST } as const;

/** A fresh enemy record of `def` at (x, y): full hull and shield, closing in. */
export function freshEnemy(def: EnemyDef, id: string, x: number, y: number, heading: number, encounter: string | null, group: string | null, aim: string | null): EnemyState {
  return { id, def: def.id, x, y, heading, hull: def.hull * 1000, shield: def.shield * 1000, lastHitTick: 0, mode: 'approach', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter, group, provokedTick: 0, aim, generator: 0, generatorDownUntilTick: 0, rammedTick: 0, lockTick: 0, ...ENEMY_SYSTEMS, ...HOSTILE_AT_REST };
}

/**
 * Put a wing ship into the fight at (x, y) in the player's sector, nudged clear of rocks and kept inside the
 * sector. Refused (state unchanged) past `MAX_WING`.
 */
export function launchWing(content: Content, state: GameState, defId: string, x: number, y: number, group: string, aim: string | null, events: GameEvent[]): GameState {
  if (state.encounter.wing.length >= MAX_WING) return state;
  const def = content.enemies.get(defId)!;
  const sector = content.sectors.get(state.sectorId)!;
  const margin = def.collisionRadius + 10;
  const placed = resolveCollisions(
    { x: Math.max(-sector.halfWidth + margin, Math.min(sector.halfWidth - margin, x)), y: Math.max(-sector.halfHeight + margin, Math.min(sector.halfHeight - margin, y)), vx: 0, vy: 0, heading: 0, throttle: 0 },
    def.collisionRadius,
    { halfWidth: sector.halfWidth, halfHeight: sector.halfHeight, asteroids: obstaclesOf(sector, state) },
  );
  const heading = Math.atan2(state.ship.x - placed.x, -(state.ship.y - placed.y)) + 0;
  const enemy = freshEnemy(def, `enemy.instance.${state.encounter.nextEnemy}`, placed.x, placed.y, heading, null, group, aim);
  events.push({ type: 'EnemySpawned', enemy: enemy.id, def: def.id });
  return { ...state, encounter: { ...state.encounter, wing: [...state.encounter.wing, enemy], nextEnemy: state.encounter.nextEnemy + 1 } };
}

/** Wing ships of a group break off (a retreat, a phase or set piece ending): gone, the selection cleared if it was one of them. */
export function withdrawGroup(state: GameState, group: string | ((g: string) => boolean), events: GameEvent[]): GameState {
  const match = typeof group === 'string' ? (g: string | null) => g === group : (g: string | null) => g !== null && group(g);
  const leaving = state.encounter.wing.filter((e) => match(e.group));
  if (leaving.length === 0) return state;
  for (const e of leaving) events.push({ type: 'EnemyLeft', enemy: e.id, reason: 'broke-off' });
  let s: GameState = { ...state, encounter: { ...state.encounter, wing: state.encounter.wing.filter((e) => !match(e.group)) } };
  if (leaving.some((e) => e.id === s.target)) {
    s = { ...s, target: null, combat: { ...s.combat, firing: false } };
    events.push({ type: 'TargetChanged', target: null });
  }
  return s;
}

/** Every wing ship breaks off (a jump, a tow). */
export function withdrawWing(state: GameState, events: GameEvent[]): GameState {
  return withdrawGroup(state, () => true, events);
}

export const groupKey = (kind: 'escort' | 'convoy' | 'defence' | 'run' | 'random', id: string): string => `${kind}:${id}`;

/** A random encounter's ships (src/domain/random-encounters.ts). */
export const isRandomGroup = (group: string | null): group is string => group !== null && group.startsWith('random:');
