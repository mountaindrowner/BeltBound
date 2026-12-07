import { SIM_HZ } from './clock.ts';
import type { ArcChainDef, Content, DamageType, FoldDef, RippleWardAuraDef, SpellSigilDef, SunseedDef } from './content-types.ts';
import { insideNet } from './edge.ts';
import { normalizeAngle } from './flight.ts';
import { hostileById, hostiles, obstaclesOf } from './hostiles.ts';
import { partOf } from './parts.ts';
import { engages } from './patrols.ts';
import type { EnemyState, GameEvent, GameState, ShipSystemsState, SpellCastState } from './state.ts';
import type { FittedSigil, ShipStats } from './stats.ts';
import { subsystemDown } from './systems.ts';
import { sentryOf } from './vaults.ts';

/**
 * Sigils in flight (M7-SIGILS-01; owner 2026-12-07; docs/design/magitech/sigils-01-notes.md). Pure and tick-based.
 *
 * A spell sigil sits behind a spell button (socket order: the first spell sigil is button 1). Casting pays a slice of
 * the shield (never more than the shield holds: too little and the button says so), holds the shield's recharge for
 * a moment and starts the spell's cooldown. Spells aim with the ship's nose, or at the locked target where the spell
 * says. Arc chain and Sunseed resolve in the combat step (`stepSpells`, after missiles, before guns) through the same
 * damage rules as guns; Fold moves the ship when cast. Aura sigils are always on while socketed: Ripple ward makes
 * the next hit within its window lighter after every hit on the shield, and each aura adds a little heat.
 *
 * What a spell can touch: a hostile that is fighting you (a patrol that is not after you, and wildlife that is not
 * roused, are left alone unless it is your locked target and fighting), and hostile missiles.
 */

/** How a spell's damage lands (as a gun's type and ratings). */
export interface SpellProfile {
  readonly type: DamageType;
  readonly hullPermille: number;
  readonly shieldPermille: number;
  readonly disablePermille: number;
}

/** One hit of a spell on a hostile, through the combat rules (src/domain/combat.ts `spellStrike`): the new state. */
export type SpellStrike = (state: GameState, enemyId: string, base: number, profile: SpellProfile, from: { readonly x: number; readonly y: number }, events: GameEvent[]) => GameState;

/** How far past its reach an Arc chain's chosen target may have flown by the tick it lands. */
const ARC_SLACK = 20;

export const ticks = (seconds: number): number => Math.round(seconds * SIM_HZ);

/** The spell sigil behind spell button `button` (1-based), or null. */
export function spellOn(stats: ShipStats, button: number): FittedSigil<SpellSigilDef> | null {
  return Number.isInteger(button) && button >= 1 ? (stats.spells[button - 1] ?? null) : null;
}

/** What a cast of this sigil takes from the shield, in milli-points. */
export function shieldCost(stats: ShipStats, sigil: SpellSigilDef): number {
  return stats.shieldMax * sigil.shieldCostPermille;
}

/** Whether a hostile is fair game for a spell: fighting you (or roused), still in one piece. */
function fair(content: Content, state: GameState, enemy: EnemyState): boolean {
  const def = content.enemies.get(enemy.def);
  if (!def || enemy.hull <= 0 || !engages(def, enemy, state)) return false;
  return def.wildlife === null || enemy.id === state.target || enemy.mode === 'attack';
}

const bearing = (fromX: number, fromY: number, x: number, y: number): number => Math.atan2(x - fromX, -(y - fromY));

/** An Arc chain's first target from (x, y) with the nose on `heading`: the locked target in reach, else the nearest fair hostile in the cone. */
export function arcFirstTarget(content: Content, state: GameState, arc: ArcChainDef, x: number, y: number, heading: number): EnemyState | null {
  const radius = (e: EnemyState): number => content.enemies.get(e.def)?.collisionRadius ?? 0;
  const locked = hostileById(state, state.target);
  if (locked !== null && fair(content, state, locked) && Math.hypot(locked.x - x, locked.y - y) <= arc.reach + radius(locked)) return locked;
  let best: EnemyState | null = null;
  let bestD = Infinity;
  for (const h of hostiles(state)) {
    if (!fair(content, state, h)) continue;
    const d = Math.hypot(h.x - x, h.y - y);
    if (d > arc.reach + radius(h) || d >= bestD) continue;
    if (Math.abs(normalizeAngle(bearing(x, y, h.x, h.y) - heading)) > (arc.coneDegrees * Math.PI) / 360) continue;
    best = h;
    bestD = d;
  }
  return best;
}

/** Where a Fold toward `direction` (radians, 0 = north) puts the ship: the full jump, or shorter if the full one lands in a rock or past the beacon net; null when nothing fits. */
export function foldDestination(content: Content, state: GameState, fold: FoldDef, direction: number): { x: number; y: number } | null {
  const sector = content.sectors.get(state.sectorId)!;
  const radius = content.hulls.get(state.hullId)?.collisionRadius ?? 14;
  const full = foldDistance(content, state, fold);
  const obstacles = obstaclesOf(sector, state);
  for (let tenth = 10; tenth >= 3; tenth--) {
    const d = (full * tenth) / 10;
    const x = state.ship.x + Math.sin(direction) * d;
    const y = state.ship.y - Math.cos(direction) * d;
    if (!insideNet(sector, x, y, radius)) continue;
    if (obstacles.some((o) => Math.hypot(o.x - x, o.y - y) < o.radius + radius + 2)) continue;
    return { x, y };
  }
  return null;
}

/** A Fold's full length on this hull: `lengths` ship lengths (two collision radii each), never under `minDistance`. */
export function foldDistance(content: Content, state: Pick<GameState, 'hullId'>, fold: FoldDef): number {
  const radius = content.hulls.get(state.hullId)?.collisionRadius ?? 14;
  return Math.max(fold.minDistance, Math.round(fold.lengths * 2 * radius));
}

/**
 * Why spell button `button` cannot cast now, or null. The CastSpell command and the HUD button share it (the HUD
 * shows it as the button's reason). `direction`: Fold's (the stick's; null = the nose).
 */
export function spellBlocker(content: Content, state: GameState, stats: ShipStats, button: number, direction: number | null = null): string | null {
  const fitted = spellOn(stats, button);
  if (fitted === null) return 'No spell sigil socketed';
  if (state.dockedAt !== null) return 'Undock first';
  if (state.edgeRecall !== null) return 'The autopilot has the helm';
  const ready = state.systems.sigils.ready[fitted.slot] ?? 0;
  if (state.tick < ready) return `Recharging ${Math.ceil((ready - state.tick) / SIM_HZ)}s`;
  const cost = shieldCost(stats, fitted.def);
  if (state.combat.shield < cost) return `Arcshell too low: needs ${Math.ceil(cost / 1000)}`;
  const spell = fitted.def.spell;
  if (spell.kind === 'arc-chain' && arcFirstTarget(content, state, spell, state.ship.x, state.ship.y, state.ship.heading) === null) return 'No hostile in reach';
  if (spell.kind === 'fold') {
    if (subsystemDown(state.systems.subsystems, 'engines', state.tick)) return 'Engines knocked out';
    if (foldDestination(content, state, spell, direction ?? state.ship.heading) === null) return 'No room to fold';
  }
  return null;
}

/** Cast spell button `button` (already checked with `spellBlocker`): pay the shield, start the cooldown, and throw the spell or fold. */
export function castSpell(content: Content, state: GameState, stats: ShipStats, button: number, direction: number | null, events: GameEvent[]): GameState {
  const fitted = spellOn(stats, button)!;
  const sigil = fitted.def;
  const cost = shieldCost(stats, sigil);
  const readyTick = state.tick + ticks(sigil.cooldownSeconds);
  const ship = state.ship;
  const sig = state.systems.sigils;
  let next: GameState = {
    ...state,
    combat: { ...state.combat, shield: state.combat.shield - cost },
    systems: { ...state.systems, sigils: { ...sig, ready: { ...sig.ready, [fitted.slot]: readyTick }, holdUntilTick: Math.max(sig.holdUntilTick, state.tick + ticks(sigil.holdSeconds)) } },
  };
  events.push({ type: 'SpellCast', button, slot: fitted.slot, module: fitted.module, spell: sigil.spell.kind, shieldCost: cost, readyTick, x: ship.x, y: ship.y, heading: ship.heading });
  const spell = sigil.spell;
  if (spell.kind === 'fold') {
    const to = foldDestination(content, state, spell, direction ?? ship.heading)!;
    const untilTick = state.tick + ticks(spell.immuneSeconds);
    events.push({ type: 'Folded', fromX: ship.x, fromY: ship.y, x: to.x, y: to.y, untilTick });
    const s = next.systems.sigils;
    return { ...next, ship: { ...ship, x: to.x, y: to.y }, systems: { ...next.systems, sigils: { ...s, foldUntilTick: Math.max(s.foldUntilTick, untilTick) } } };
  }
  const radius = content.hulls.get(state.hullId)?.collisionRadius ?? 14;
  const along = spell.kind === 'sunseed' ? spell.speed : 0;
  const target = spell.kind === 'arc-chain' ? (arcFirstTarget(content, state, spell, ship.x, ship.y, ship.heading)?.id ?? null) : null;
  const cast: SpellCastState = {
    id: `cast.${sig.nextCast}`,
    kind: spell.kind,
    module: fitted.module,
    sector: state.sectorId,
    x: ship.x + Math.sin(ship.heading) * (radius + 4),
    y: ship.y - Math.cos(ship.heading) * (radius + 4),
    vx: ship.vx + Math.sin(ship.heading) * along,
    vy: ship.vy - Math.cos(ship.heading) * along,
    heading: ship.heading,
    target,
    bornTick: state.tick,
    collapseTick: null,
  };
  const s = next.systems.sigils;
  next = { ...next, systems: { ...next.systems, sigils: { ...s, casts: [...s.casts, cast], nextCast: s.nextCast + 1 } } };
  return next;
}

/** Whether fire at the ship misses now because it has just folded. */
export const folded = (state: Pick<GameState, 'systems' | 'tick'>): boolean => state.tick < state.systems.sigils.foldUntilTick;

/** The Ripple ward socketed, if any. */
export function rippleWard(stats: ShipStats): RippleWardAuraDef | null {
  return stats.auras.find((a) => a.def.aura.kind === 'ripple-ward')?.def.aura ?? null;
}

/** A hit of `base` milli-points about to land: lighter while the Ripple ward's window runs (and a WardRippled event). */
export function wardScaled(stats: ShipStats, systems: ShipSystemsState, tick: number, base: number, events: GameEvent[]): number {
  const ward = rippleWard(stats);
  if (ward === null || tick >= systems.sigils.wardUntilTick || base <= 0) return base;
  const reduced = Math.floor((base * ward.reducePermille) / 1000);
  if (reduced > 0) events.push({ type: 'WardRippled', reduced });
  return base - reduced;
}

/** After a hit: one that reached the shield sets the Ripple ward ringing for its window. */
export function wardAfterHit(stats: ShipStats, systems: ShipSystemsState, tick: number, toShield: number): ShipSystemsState {
  const ward = rippleWard(stats);
  if (ward === null || toShield <= 0) return systems;
  return { ...systems, sigils: { ...systems.sigils, wardUntilTick: tick + ticks(ward.windowSeconds) } };
}

/** The Sunseed a cast was thrown with (its numbers), or null. */
export const sunseedOf = (content: Content, cast: SpellCastState): SunseedDef | null => {
  const s = content.modules.get(cast.module)?.effects.sigil;
  return s?.kind === 'spell' && s.spell.kind === 'sunseed' ? s.spell : null;
};
const arcOf = (content: Content, cast: SpellCastState): ArcChainDef | null => {
  const s = content.modules.get(cast.module)?.effects.sigil;
  return s?.kind === 'spell' && s.spell.kind === 'arc-chain' ? s.spell : null;
};

/** Hostile missiles (fired at you or yours) within `range` of (x, y), nearest first, skipping `taken`. */
function hostileMissilesNear(state: GameState, x: number, y: number, range: number, taken: ReadonlySet<string>): { id: string; x: number; y: number; d: number }[] {
  return state.systems.missiles
    .filter((m) => m.from !== 'player' && !taken.has(m.id))
    .map((m) => ({ id: m.id, x: m.x, y: m.y, d: Math.hypot(m.x - x, m.y - y) }))
    .filter((m) => m.d <= range)
    .sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1));
}

function dropMissiles(state: GameState, ids: ReadonlySet<string>): GameState {
  if (ids.size === 0) return state;
  return { ...state, systems: { ...state.systems, missiles: state.systems.missiles.filter((m) => !ids.has(m.id)) } };
}

/** An Arc chain lands: the first strike, then each jump to the nearest fair hostile or hostile missile not yet struck. */
function resolveArc(content: Content, state: GameState, cast: SpellCastState, arc: ArcChainDef, strike: SpellStrike, struck: Set<string>, events: GameEvent[]): GameState {
  let s = state;
  const profile: SpellProfile = { type: 'ion', hullPermille: arc.hullPermille, shieldPermille: arc.shieldPermille, disablePermille: arc.disablePermille };
  const locked = hostileById(s, cast.target);
  // The target chosen when cast, if it is still there and in reach (a tick's flying allowed for); else whatever the nose finds now.
  const first = locked !== null && fair(content, s, locked) && Math.hypot(locked.x - s.ship.x, locked.y - s.ship.y) <= arc.reach + (content.enemies.get(locked.def)?.collisionRadius ?? 0) + ARC_SLACK ? locked : arcFirstTarget(content, s, arc, s.ship.x, s.ship.y, s.ship.heading);
  const links: { target: string; missile: boolean; fromX: number; fromY: number; x: number; y: number; damage: number }[] = [];
  const hit = new Set<string>();
  const missiles = new Set<string>();
  let damage = arc.damage * 1000;
  let at = { x: s.ship.x, y: s.ship.y };
  let next: { id: string; missile: boolean; x: number; y: number } | null = first === null ? null : { id: first.id, missile: false, x: first.x, y: first.y };
  for (let i = 0; next !== null && i <= arc.jumps && damage > 0; i++) {
    links.push({ target: next.id, missile: next.missile, fromX: at.x, fromY: at.y, x: next.x, y: next.y, damage });
    if (next.missile) {
      missiles.add(next.id);
      events.push({ type: 'MissileIntercepted', missile: next.id, by: 'player', x: next.x, y: next.y });
    } else {
      hit.add(next.id);
      s = strike(s, next.id, damage, profile, at, events);
      struck.add(next.id);
    }
    at = { x: next.x, y: next.y };
    damage = Math.floor((damage * arc.jumpPermille) / 1000);
    const from = at;
    const ship = hostiles(s)
      .filter((h) => !hit.has(h.id) && fair(content, s, h))
      .map((h) => ({ id: h.id, missile: false, x: h.x, y: h.y, d: Math.hypot(h.x - from.x, h.y - from.y) - (content.enemies.get(h.def)?.collisionRadius ?? 0) }))
      .filter((h) => h.d <= arc.jumpRange)
      .sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1))[0];
    const missile = hostileMissilesNear(s, from.x, from.y, arc.jumpRange, missiles)[0];
    next = ship !== undefined && (missile === undefined || ship.d <= missile.d) ? ship : missile !== undefined ? { id: missile.id, missile: true, x: missile.x, y: missile.y } : null;
  }
  events.push({ type: 'ArcChained', cast: cast.id, links });
  return dropMissiles(s, missiles);
}

/** Pull fair hostiles within the seed's reach toward it (not bosses, limbs or sentries: they hold their ground). */
function pullIn(content: Content, state: GameState, seed: SpellCastState, def: SunseedDef): GameState {
  const step = def.pullSpeed / SIM_HZ;
  let moved = false;
  const pull = (e: EnemyState): EnemyState => {
    const d = content.enemies.get(e.def);
    if (!d || d.boss !== null || partOf(e.group) !== null || sentryOf(e.group) !== null || !fair(content, state, e)) return e;
    const dist = Math.hypot(seed.x - e.x, seed.y - e.y);
    if (dist > def.pullRadius || dist <= d.collisionRadius) return e;
    const k = Math.min(step, dist - d.collisionRadius) / dist;
    moved = true;
    return { ...e, x: e.x + (seed.x - e.x) * k, y: e.y + (seed.y - e.y) * k };
  };
  const lead = state.encounter.enemy === null ? null : pull(state.encounter.enemy);
  const wing = state.encounter.wing.map(pull);
  return moved ? { ...state, encounter: { ...state.encounter, enemy: lead, wing } } : state;
}

/** The burst: explosive damage to every fair hostile, and the end of every hostile missile, inside the radius. */
function burst(content: Content, state: GameState, seed: SpellCastState, def: SunseedDef, strike: SpellStrike, struck: Set<string>, events: GameEvent[]): GameState {
  let s = state;
  const profile: SpellProfile = { type: 'explosive', hullPermille: def.hullPermille, shieldPermille: def.shieldPermille, disablePermille: def.disablePermille };
  const inside = hostiles(s)
    .filter((h) => fair(content, s, h) && Math.hypot(h.x - seed.x, h.y - seed.y) <= def.burstRadius + (content.enemies.get(h.def)?.collisionRadius ?? 0))
    .map((h) => h.id);
  for (const id of inside) {
    s = strike(s, id, def.damage * 1000, profile, seed, events);
    struck.add(id);
  }
  const missiles = new Set(hostileMissilesNear(s, seed.x, seed.y, def.burstRadius, new Set()).map((m) => m.id));
  for (const m of s.systems.missiles) if (missiles.has(m.id)) events.push({ type: 'MissileIntercepted', missile: m.id, by: 'player', x: m.x, y: m.y });
  events.push({ type: 'SeedBurst', cast: seed.id, x: seed.x, y: seed.y, radius: def.burstRadius, hits: inside.length, missiles: missiles.size });
  return dropMissiles(s, missiles);
}

/**
 * Spells resolving, one tick (in the combat step, after missiles and before guns): an Arc chain lands; a Sunseed
 * flies, collapses on its fuse or on touching a fair hostile, pulls hostiles in while it collapses, then bursts.
 * Docked, or in another sector, nothing is left in flight. Returns the hostiles struck (for boss phases).
 */
export function stepSpells(content: Content, state: GameState, strike: SpellStrike, events: GameEvent[]): { state: GameState; struck: Set<string> } {
  const struck = new Set<string>();
  const casts = state.systems.sigils.casts;
  if (casts.length === 0) return { state, struck };
  if (state.dockedAt !== null || casts.some((c) => c.sector !== state.sectorId)) {
    const kept = state.dockedAt !== null ? [] : casts.filter((c) => c.sector === state.sectorId);
    return { state: { ...state, systems: { ...state.systems, sigils: { ...state.systems.sigils, casts: kept } } }, struck };
  }
  let s = state;
  const left: SpellCastState[] = [];
  for (const cast of casts) {
    if (cast.kind === 'arc-chain') {
      const arc = arcOf(content, cast);
      if (arc !== null) s = resolveArc(content, s, cast, arc, strike, struck, events);
      continue;
    }
    const def = sunseedOf(content, cast);
    if (def === null) continue;
    if (cast.collapseTick === null) {
      const x = cast.x + cast.vx / SIM_HZ;
      const y = cast.y + cast.vy / SIM_HZ;
      const touching = hostiles(s).some((h) => fair(content, s, h) && Math.hypot(h.x - x, h.y - y) <= (content.enemies.get(h.def)?.collisionRadius ?? 0) + def.contactRange);
      const fuse = s.tick - cast.bornTick >= ticks(def.fuseSeconds);
      if (touching || fuse) {
        events.push({ type: 'SeedCollapsed', cast: cast.id, x, y, radius: def.pullRadius });
        left.push({ ...cast, x, y, vx: 0, vy: 0, collapseTick: s.tick });
      } else left.push({ ...cast, x, y });
      continue;
    }
    if (s.tick - cast.collapseTick >= ticks(def.collapseSeconds)) {
      s = burst(content, s, cast, def, strike, struck, events);
      continue;
    }
    s = pullIn(content, s, cast, def);
    left.push(cast);
  }
  return { state: { ...s, systems: { ...s.systems, sigils: { ...s.systems.sigils, casts: left } } }, struck };
}

/** Docked: nothing in flight, no windows running (cooldowns keep counting). */
export function dockedSigils(systems: ShipSystemsState): ShipSystemsState {
  const g = systems.sigils;
  if (g.casts.length === 0 && g.holdUntilTick === 0 && g.foldUntilTick === 0 && g.wardUntilTick === 0) return systems;
  return { ...systems, sigils: { ...g, casts: [], holdUntilTick: 0, foldUntilTick: 0, wardUntilTick: 0 } };
}

