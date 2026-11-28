import { SIM_HZ } from './clock.ts';
import type { CatalogueEntryDef, Content, EnemyDef, NestDef } from './content-types.ts';
import { addUnits } from './colony.ts';
import { applyDamage } from './damage.ts';
import { freshEnemy, MAX_WING } from './hostiles.ts';
import { changeReputation } from './reputation.ts';
import { cargoUsed, MAX_CREDITS, type EnemyState, type GameEvent, type GameState, type NestState, type ShipSystemsState, type SporesState } from './state.ts';
import { shipStats, type ShipStats } from './stats.ts';
import { playerDefences } from './systems.ts';

/**
 * Nacre fauna (M4-17b; masterplan §9 "Nacre fauna: shardling, spore ray, armored crawler — heat attraction,
 * projectiles, protective shells", "creatures respond to emissions"; v1.1 §10 the sentient / non-sentient
 * distinction). Wild creatures are not raiders: they live at nests (content/fauna.json), appear as you come near,
 * rest there (`idle`) and attack only while something sets them off (shot, their nest approached, a hot ship near a
 * swarm); they never follow past their leash and calm down soon after the last hit. Killing one changes nobody's
 * opinion of you except, a little, Farwatch's (a grazer shot for its chitin); what it leaves (biomass, chitin) is
 * scooped up. Their numbers regrow one at a time in active time, so the creature economy is renewable but bounded.
 *
 * Each creature flies in the wing with the group `nest:<nest id>`; src/domain/combat.ts asks `wildMove` how it moves
 * and fights like any wing ship otherwise. Spore bursts (a spore ray's missiles) burn the hull over time and foul the
 * scanner (`stepSpores`, `sensorsFouled`).
 */

export const nestGroup = (nest: string): string => `nest:${nest}`;
export const nestOfGroup = (group: string | null): string | null => (group !== null && group.startsWith('nest:') ? group.slice('nest:'.length) : null);

/** How far past its wake a nest's resting creatures stay out before they settle out of the simulation. */
const SETTLE_MARGIN = 500;

export function nestsIn(content: Content, sectorId: string): NestDef[] {
  return [...content.fauna.nests.values()].filter((n) => n.sector === sectorId);
}

/** How many of a nest's creatures are alive now (out in the world or waiting to be met). */
export function nestAlive(nest: NestDef, record: NestState | undefined): number {
  return Math.max(0, nest.creatures.reduce((n, c) => n + c.count, 0) - (record?.lost ?? 0));
}

/** The catalogue entry a creature definition is scanned into, if any. */
export function catalogueEntryOf(content: Content, def: string): CatalogueEntryDef | null {
  for (const c of content.fauna.catalogue.values()) if (c.enemy === def) return c;
  return null;
}

/** Catalogue entries recorded (`codex.<entry>` flags), of all or of `among`. */
export function catalogueCount(content: Content, state: GameState, among: readonly string[] = []): number {
  const ids = among.length > 0 ? among : [...content.fauna.catalogue.keys()];
  return ids.filter((id) => state.flags[id] === true).length;
}

/** Record a catalogue entry once (a scan or shared data). */
export function recordCatalogue(content: Content, state: GameState, entry: string, events: GameEvent[]): GameState {
  if (state.flags[entry] === true || !content.fauna.catalogue.has(entry)) return state;
  const s = { ...state, flags: { ...state.flags, [entry]: true as const } };
  events.push({ type: 'Catalogued', entry, count: catalogueCount(content, s) });
  return s;
}

/**
 * Per tick, before combat: nests regrow their losses in active time; a nest in the ship's sector puts its living
 * creatures out (resting) once the ship comes within its wake; creatures resting far from an unwatched nest settle
 * out again (they are not gone: they are met again next time).
 */
export function stepNests(content: Content, state: GameState, events: GameEvent[]): GameState {
  let s = state;
  // Regrowth everywhere, one creature at a time.
  let changed = false;
  const kept: [string, NestState][] = [];
  for (const [id, rec] of Object.entries(s.fauna.nests)) {
    const def = content.fauna.nests.get(id);
    if (!def || rec.lost <= 0) {
      changed = true;
      continue;
    }
    if (s.tick < rec.regrowTick) {
      kept.push([id, rec]);
      continue;
    }
    // One comes back; a nest whole again has no record.
    changed = true;
    if (rec.lost > 1) kept.push([id, { lost: rec.lost - 1, regrowTick: s.tick + def.regrowSeconds * SIM_HZ }]);
  }
  if (changed) s = { ...s, fauna: { ...s.fauna, nests: Object.fromEntries(kept) } };
  if (s.dockedAt !== null) return s;
  for (const nest of nestsIn(content, s.sectorId)) {
    const group = nestGroup(nest.id);
    const d = Math.hypot(s.ship.x - nest.x, s.ship.y - nest.y);
    const out = s.encounter.wing.filter((e) => e.group === group);
    if (d > nest.wake + SETTLE_MARGIN) {
      // Out of sight and all at rest: they settle (no fight is cut short; an angry one stays until it calms).
      if (out.length > 0 && out.every((e) => e.mode === 'idle')) s = { ...s, encounter: { ...s.encounter, wing: s.encounter.wing.filter((e) => e.group !== group) } };
      continue;
    }
    if (d > nest.wake) continue;
    let alive = nestAlive(nest, s.fauna.nests[nest.id]) - out.length;
    if (alive <= 0) continue;
    // Put the missing ones out, kind by kind in content order, around the nest's rim.
    let slot = 0;
    for (const kind of nest.creatures) {
      const have = out.filter((e) => e.def === kind.enemy).length;
      for (let i = have; i < kind.count && alive > 0; i++) {
        if (s.encounter.wing.length >= MAX_WING) return s;
        const def = content.enemies.get(kind.enemy)!;
        const a = ((slot + i) * 2.399963) % (2 * Math.PI);
        const r = nest.radius * (0.35 + 0.15 * ((slot + i) % 4));
        const enemy: EnemyState = { ...freshEnemy(def, `enemy.instance.${s.encounter.nextEnemy}`, nest.x + Math.sin(a) * r, nest.y - Math.cos(a) * r, a, null, group, null), mode: 'idle' };
        events.push({ type: 'EnemySpawned', enemy: enemy.id, def: def.id });
        s = { ...s, encounter: { ...s.encounter, wing: [...s.encounter.wing, enemy], nextEnemy: s.encounter.nextEnemy + 1 } };
        alive--;
      }
      slot += kind.count;
    }
  }
  return s;
}

/** Why a wild creature is roused now, or null while it rests (and the leash it is past, which always sends it home). */
export function wildTrigger(state: GameState, def: EnemyDef, enemy: EnemyState, nest: NestDef): 'provoked' | 'nest' | 'heat' | null {
  const w = def.wildlife!;
  if (state.dockedAt !== null) return null;
  if (Math.hypot(state.ship.x - nest.x, state.ship.y - nest.y) > w.leash) return null;
  if (enemy.provokedTick > 0 && state.tick - enemy.provokedTick < w.calmSeconds * SIM_HZ) return 'provoked';
  if (w.temper === 'territorial' && Math.hypot(state.ship.x - nest.x, state.ship.y - nest.y) <= w.guard) return 'nest';
  if (w.temper === 'swarm' && w.heat !== null && state.systems.heat >= w.heat.atHeat * 1000 && Math.hypot(state.ship.x - enemy.x, state.ship.y - enemy.y) <= w.heat.range) return 'heat';
  return null;
}

/** The front arc of a shelled creature faces (x, y)? (Its heading 0 is north; the arc is `frontDegrees` wide.) */
export function facing(enemy: Pick<EnemyState, 'x' | 'y' | 'heading'>, frontDegrees: number, x: number, y: number): boolean {
  const toward = Math.atan2(x - enemy.x, -(y - enemy.y));
  let diff = Math.abs(toward - enemy.heading) % (2 * Math.PI);
  if (diff > Math.PI) diff = 2 * Math.PI - diff;
  return diff <= (frontDegrees * Math.PI) / 360;
}

/** Its shell is whole (a crack heals after its down time). */
export function shellUp(def: EnemyDef, enemy: EnemyState, tick: number): boolean {
  return def.wildlife?.shell != null && tick >= enemy.generatorDownUntilTick;
}

/**
 * One tick of a wild creature's mood and movement: roused (approach, then circle at 70% of its gun's range, as a
 * raider does; a shelled creature instead turns slowly to keep its shell toward you and shuffles forward), returning
 * home past its leash or once calm (`flee`), or resting at its nest (`idle`, milling slowly round it). Returns the
 * mode and velocity; combat.ts moves it, fires in its fire window and takes the hits.
 */
export function wildMove(state: GameState, def: EnemyDef, enemy: EnemyState, nest: NestDef, events: GameEvent[]): { mode: EnemyState['mode']; vx: number; vy: number; heading: number | null; cycle: number } {
  const w = def.wildlife!;
  const why = wildTrigger(state, def, enemy, nest);
  const range = def.weapon.range;
  const dx = state.ship.x - enemy.x;
  const dy = state.ship.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  const home = Math.hypot(nest.x - enemy.x, nest.y - enemy.y);
  const pastLeash = home > w.leash;
  let mode = enemy.mode;
  if (why !== null && !pastLeash) {
    if (mode === 'idle' || mode === 'flee') {
      events.push({ type: 'FaunaRoused', enemy: enemy.id, def: def.id, why });
      mode = 'approach';
    }
    if (mode === 'approach' && dist <= range * 0.85) mode = 'attack';
    if (mode === 'attack' && dist > range * 1.4) mode = 'approach';
  } else if (mode === 'approach' || mode === 'attack') {
    events.push({ type: 'FaunaCalmed', enemy: enemy.id, def: def.id });
    mode = 'flee';
  }
  if (mode === 'flee' && home <= nest.radius) mode = 'idle';
  const speed = def.speed;
  let cycle = enemy.cycle;
  if (mode === 'idle') {
    // Milling round the nest: a slow tangent plus a pull back toward the rim.
    const rx = enemy.x - nest.x;
    const ry = enemy.y - nest.y;
    const r = Math.hypot(rx, ry) || 1;
    const pull = Math.max(-1, Math.min(1, (r - nest.radius * 0.6) / 60));
    const v = speed * 0.15;
    return { mode, vx: (-ry / r) * v - (rx / r) * pull * v, vy: (rx / r) * v - (ry / r) * pull * v, heading: null, cycle: 0 };
  }
  if (mode === 'flee') {
    const hx = nest.x - enemy.x;
    const hy = nest.y - enemy.y;
    const h = Math.hypot(hx, hy) || 1;
    return { mode, vx: (hx / h) * speed, vy: (hy / h) * speed, heading: null, cycle: 0 };
  }
  if (w.shell !== null) {
    // Shell toward the threat: it turns no faster than its rate (fly round it to reach the soft body), and closes in straight.
    const want = Math.atan2(dx, -dy);
    let turn = want - enemy.heading;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    const max = (w.shell.turnDegreesPerSecond * Math.PI) / 180 / SIM_HZ;
    const heading = enemy.heading + Math.max(-max, Math.min(max, turn));
    const forward = mode === 'approach' || dist > range * 0.7 ? speed : 0;
    if (mode === 'attack') cycle = (cycle + 1) % (21 + 75 + 24);
    else cycle = 0;
    return { mode, vx: Math.sin(heading) * forward, vy: -Math.cos(heading) * forward, heading: heading + 0, cycle };
  }
  const ux = dx / dist;
  const uy = dy / dist;
  if (mode === 'approach') return { mode, vx: ux * speed, vy: uy * speed, heading: null, cycle: 0 };
  const ideal = range * 0.7;
  const radial = Math.max(-1, Math.min(1, (dist - ideal) / 40));
  return { mode, vx: (-uy * 0.8 + ux * radial) * speed, vy: (ux * 0.8 + uy * radial) * speed, heading: null, cycle: (cycle + 1) % (21 + 75 + 24) };
}

/** A wild creature killed: its nest is one short until it regrows; Farwatch notes a grazer shot. */
export function wildKilled(content: Content, state: GameState, def: EnemyDef, enemy: EnemyState, events: GameEvent[]): GameState {
  const nestId = nestOfGroup(enemy.group);
  const nest = nestId === null ? undefined : content.fauna.nests.get(nestId);
  let s = state;
  if (nest) {
    const rec = s.fauna.nests[nest.id];
    const next: NestState = rec ? { lost: rec.lost + 1, regrowTick: rec.regrowTick } : { lost: 1, regrowTick: s.tick + nest.regrowSeconds * SIM_HZ };
    s = { ...s, fauna: { ...s.fauna, nests: { ...s.fauna.nests, [nest.id]: next } } };
  }
  const cull = def.wildlife?.cullStanding ?? 0;
  if (cull < 0) s = changeReputation(s, def.faction, cull, events);
  return s;
}

/**
 * What a kill (or a calmed creature) leaves: each good into the hold as far as there is room, the rest paid at its
 * reference price, so a full hold never loses the value (masterplan 6.2 "comparable value" either way).
 */
export function takeSpoils(content: Content, state: GameState, enemy: string, bag: Readonly<Record<string, number>>, events: GameEvent[]): GameState {
  let s = state;
  for (const [resource, units] of Object.entries(bag)) {
    const room = s.dockedAt === null ? Math.max(0, shipStats(content, s).cargoCapacity - cargoUsed(s.cargo)) : 0;
    const held = Math.min(room, units);
    const credits = Math.min(MAX_CREDITS - s.credits, (units - held) * (content.resources.get(resource)?.referencePrice ?? 0));
    if (held > 0) s = { ...s, cargo: addUnits(s.cargo, { [resource]: held }, 1) };
    if (credits > 0) s = { ...s, credits: s.credits + credits };
    events.push({ type: 'SpoilsTaken', enemy, resource, units: held, credits });
  }
  return s;
}

// ---------- Spores ----------

export const NO_SPORES: SporesState = Object.freeze({ untilTick: 0, sensorsUntilTick: 0, milliPerTick: 0 });

/** The scanner is fouled by spores (no pulse, no deep scan). Shared by the commands, the scanner and the HUD. */
export function sensorsFouled(state: Pick<GameState, 'systems' | 'tick'>): boolean {
  return state.tick < state.systems.spores.sensorsUntilTick;
}

export function sporesBurning(state: Pick<GameState, 'systems' | 'tick'>): boolean {
  return state.tick < state.systems.spores.untilTick;
}

/** A spore burst landed on the player: burn for its seconds (the stronger burn wins), foul the scanner. */
export function sporeHit(systems: ShipSystemsState, tick: number, spores: { readonly dps: number; readonly seconds: number; readonly sensorSeconds: number }, events: GameEvent[]): ShipSystemsState {
  const now = systems.spores;
  const untilTick = Math.max(now.untilTick, tick + spores.seconds * SIM_HZ);
  const sensorsUntilTick = Math.max(now.sensorsUntilTick, tick + spores.sensorSeconds * SIM_HZ);
  const milliPerTick = Math.max(tick < now.untilTick ? now.milliPerTick : 0, Math.floor((spores.dps * 1000) / SIM_HZ));
  events.push({ type: 'SporesHit', untilTick, sensorsUntilTick });
  return { ...systems, spores: { untilTick, sensorsUntilTick, milliPerTick } };
}

/** Spores burning, one tick (shields first, through the fit's defences as energy damage); they burn out by themselves. */
export function stepSpores(content: Content, state: GameState, stats: ShipStats, events: GameEvent[]): GameState {
  const sp = state.systems.spores;
  if (sp.untilTick === 0 && sp.sensorsUntilTick === 0) return state;
  if (state.tick >= sp.untilTick && state.tick >= sp.sensorsUntilTick) {
    events.push({ type: 'SporesCleared', reason: 'burned-out' });
    return { ...state, systems: { ...state.systems, spores: NO_SPORES } };
  }
  if (state.tick >= sp.untilTick || state.dockedAt !== null) return state;
  const hit = applyDamage(sp.milliPerTick, { type: 'energy', hullPermille: 1000, shieldPermille: 1000 }, state.combat, playerDefences(content, stats, state.systems));
  return { ...state, combat: { ...state.combat, shield: hit.shield, hull: hit.hull, lastHitTick: state.tick } };
}
