import { SIM_HZ } from './clock.ts';
import type { Content, EnemyDef, FalserocksDef, NestDef, SectorDef } from './content-types.ts';
import { takeSpoils, wildMove } from './fauna.ts';
import { freshEnemy, MAX_WING } from './hostiles.ts';
import { generateSectorRocks } from './new-game.ts';
import { changeReputation } from './reputation.ts';
import { onboardingActive } from './tutorial.ts';
import type { AsteroidState, EnemyState, GameEvent, GameState } from './state.ts';

/**
 * The Falserocks (M6-FAUNA-MIMIC; owner request 2026-12-02). Ambush grazers that grow an iron crust and lie still
 * among real rocks: animals following food, not monsters. From the end of chapter 1 (`fromMission`) on, and never in
 * the first field, three kinds wake:
 *
 * - **Lurker** (`lurk:<rock id>`): a large crust-resource rock that looks rich. Its rock is one of the sector's real
 *   layout rocks (picked by a hash of the sector seed, so its look is our procedural rock exactly). It wakes when the
 *   mining beam touches it, when a ship hovers within `dwellRange` of it for `dwellSeconds` (it stirs first), or when a
 *   colony drone works it. It holds still while its crust cracks (`unfurlSeconds`), then goes for warm engines like
 *   other heat-drawn wildlife, calms, goes home and is a rock again. Killed, its crust (real ore) and its gut (lure ore)
 *   are scooped up and its rock is gone until the sector refreshes. Only an untouched rock is a Lurker.
 * - **Pebble mites** (`bed:<sector>/<bed>`): a scatter of gravel beside a small rock (render only: the bed is a place,
 *   not a rock). Flying through wakes the bed: its mites unfold, chase and latch on, each drinking heat and costing
 *   speed and thrust until it is fed (`feedSeconds`) and drops off. They can be shot before they latch; a dock scrapes
 *   them off. A woken bed is empty for `regrowSeconds`.
 * - **False moon** (`moon:<rock id>`): one extra rock in one sector, drawn as a moonlet. It wakes on its `hits`-th
 *   separate mining start or when a colony drone works it, rolls over (`unfurlSeconds`), fights as a slow territorial
 *   giant, and rolls back into a moon when calm.
 *
 * Fair tells: a deep scan of a dormant Lurker or false moon reads faint life (`BioReading`); the render draws a slow
 * drift and a breathing glint (presentation only). Everything here is a pure function of content and state, no
 * randomness: placement comes from a hash of the sector seed and ids, so it never touches the sector's random stream.
 * Shared by world-step (`stepFalserocks`), combat (`falserockHome`, `falserockMove`, `falserockKilled`), the
 * StartMining command (`disturbMoon`), the scanner (`mimicOf`) and the UI.
 */

export type FalserockKind = 'lurker' | 'mites' | 'moon';

/** The id the false moon's rock has in its sector's layout (appended after the field). */
export const MOON_ROCK = 'asteroid.false-moon';

const ticks = (seconds: number): number => Math.round(seconds * SIM_HZ);

/** FNV-1a over the sector seed and a key: a stable pick that does not touch the sector's random stream. */
function hash(seed: number, key: string): number {
  let h = 0x811c9dc5;
  const text = `falserock|${seed}|${key}`;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** A mite bed: a scatter of gravel in a sector, by its key `<sector>/bed.<n>`. */
export interface BedPlace {
  readonly key: string;
  readonly x: number;
  readonly y: number;
}

export interface FalserockPlan {
  /** Rock ids that are Lurkers (while untouched and once they may wake). */
  readonly lurkers: ReadonlySet<string>;
  /** Where each Lurker lies (its layout place; a large rock never drifts), for a cheap distance check per tick. */
  readonly lurkerAt: readonly { readonly id: string; readonly x: number; readonly y: number; readonly radius: number }[];
  readonly beds: readonly BedPlace[];
}

const EMPTY_PLAN: FalserockPlan = Object.freeze({ lurkers: new Set<string>(), lurkerAt: [], beds: [] });
const plans = new WeakMap<Content, Map<string, FalserockPlan>>();

/** Keep them out of a station's safe zone and away from the arrival clearing. */
function clearOf(sector: SectorDef, x: number, y: number, margin: number): boolean {
  if (Math.hypot(x - sector.start.x, y - sector.start.y) < sector.field.clearRadius + margin) return false;
  for (const st of sector.stations) if (Math.hypot(x - st.x, y - st.y) < st.collisionRadius + (sector.threat?.safeRadius ?? 600) + margin) return false;
  for (const g of sector.gates) if (Math.hypot(x - g.x, y - g.y) < 300) return false;
  return true;
}

/**
 * Which of a sector's layout rocks are Lurkers and where its mite beds lie: the first `lurkers` large crust rocks and
 * the first `beds` clear spots beside small rocks, in the order of a hash of the sector seed. A pure function of
 * content (memoised per content object).
 */
export function falserockPlan(content: Content, sectorId: string): FalserockPlan {
  const fr = content.fauna.falserocks;
  const want = fr?.sectors.get(sectorId);
  const sector = content.sectors.get(sectorId);
  if (!fr || !want || !sector || (want.lurkers === 0 && want.beds === 0)) return EMPTY_PLAN;
  let byContent = plans.get(content);
  if (!byContent) {
    byContent = new Map();
    plans.set(content, byContent);
  }
  const hit = byContent.get(sectorId);
  if (hit) return hit;
  const layout = generateSectorRocks(content, sectorId).filter((a) => a.id !== MOON_ROCK);
  const order = (list: readonly AsteroidState[]): AsteroidState[] => [...list].sort((a, b) => hash(sector.seed, a.id) - hash(sector.seed, b.id) || (a.id < b.id ? -1 : 1));
  const lurkers = order(layout.filter((a) => a.kind === 'large' && a.resource === fr.crust && clearOf(sector, a.x, a.y, 300))).slice(0, want.lurkers);
  const beds: BedPlace[] = [];
  const taken = new Set(lurkers.map((a) => a.id));
  for (const a of order(layout.filter((r) => r.kind === 'small'))) {
    if (beds.length >= want.beds) break;
    const angle = ((hash(sector.seed, `${a.id}#bed`) % 360) * Math.PI) / 180;
    const x = Math.round(a.x + Math.cos(angle) * (a.radius + fr.mites.radius * 0.6)) + 0;
    const y = Math.round(a.y + Math.sin(angle) * (a.radius + fr.mites.radius * 0.6)) + 0;
    if (!clearOf(sector, x, y, 300) || Math.abs(x) > sector.halfWidth - 200 || Math.abs(y) > sector.halfHeight - 200) continue;
    // Gravel lies in open space: no rock within the bed, and beds and Lurkers well apart.
    if (layout.some((r) => Math.hypot(r.x - x, r.y - y) < r.radius + fr.mites.radius * 0.5)) continue;
    if (beds.some((b) => Math.hypot(b.x - x, b.y - y) < 1200) || layout.some((r) => taken.has(r.id) && Math.hypot(r.x - x, r.y - y) < 900)) continue;
    beds.push({ key: `${sectorId}/bed.${beds.length + 1}`, x, y });
  }
  const plan: FalserockPlan = { lurkers: new Set(lurkers.map((a) => a.id)), lurkerAt: lurkers.map((a) => ({ id: a.id, x: a.x, y: a.y, radius: a.radius })), beds };
  byContent.set(sectorId, plan);
  return plan;
}

/** Whether Falserocks may wake for this player: the chapter 1 finale done and the tutorial behind them. */
export function falserocksActive(content: Content, state: GameState): FalserocksDef | null {
  const fr = content.fauna.falserocks;
  if (!fr || !state.missions.completed.includes(fr.fromMission)) return null;
  if (!state.tutorial.skipped && onboardingActive(content, state)) return null;
  // A coaching replay of the onboarding is the tutorial too.
  if (state.tutorial.replay !== null) return null;
  return fr;
}

export const groupOf = (kind: 'lurk' | 'moon' | 'bed', ref: string): string => `${kind}:${ref}`;

/** A Falserock wing group's kind and reference (a rock id, or a bed key), or null. */
export function falserockGroup(group: string | null): { readonly kind: 'lurk' | 'moon' | 'bed'; readonly ref: string } | null {
  if (group === null) return null;
  for (const kind of ['lurk', 'moon', 'bed'] as const) if (group.startsWith(`${kind}:`)) return { kind, ref: group.slice(kind.length + 1) };
  return null;
}

/** Rocks whose creature is awake now: they are not rocks while it is out (not drawn, not solid, not a target). */
export function awakeRocks(state: Pick<GameState, 'encounter'>): ReadonlySet<string> {
  const out = new Set<string>();
  for (const e of state.encounter.wing) {
    const g = falserockGroup(e.group);
    if (g !== null && g.kind !== 'bed') out.add(g.ref);
  }
  return out;
}

/**
 * What a rock really is: 'lurker' or 'moon' while it lies dormant and may wake, else null. Before chapter 2 every
 * Falserock is only a rock (and reads as one).
 */
export function mimicOf(content: Content, state: GameState, rock: AsteroidState | undefined): 'lurker' | 'moon' | null {
  if (!rock || rock.remaining <= 0 || falserocksActive(content, state) === null || awakeRocks(state).has(rock.id)) return null;
  const fr = content.fauna.falserocks!;
  if (rock.id === MOON_ROCK && fr.moon?.sector === state.sectorId) return 'moon';
  if (rock.remaining === rock.initialYield && falserockPlan(content, state.sectorId).lurkers.has(rock.id)) return 'lurker';
  return null;
}

/** Whether a rock should be drawn as a Lurker (the rich look) in this sector: its plan, whatever the chapter. */
export function looksLikeLurker(content: Content, sectorId: string, rockId: string): boolean {
  return falserockPlan(content, sectorId).lurkers.has(rockId);
}

/** Mite beds lying dormant here now (woken ones are empty until they regrow). */
export function bedsHere(content: Content, state: GameState): readonly BedPlace[] {
  if (falserocksActive(content, state) === null) return [];
  return falserockPlan(content, state.sectorId).beds.filter((b) => (state.fauna.beds[b.key] ?? 0) <= state.tick && !state.encounter.wing.some((e) => e.group === groupOf('bed', b.key)));
}

/** Mites on the hull now. */
export const latchedMites = (state: Pick<GameState, 'fauna' | 'tick'>): number => state.fauna.latched.filter((t) => t > state.tick).length;

/** What the latched mites cost the engines: speed and thrust permille (1000 = none). */
export function mitesSlowPermille(content: Content, state: Pick<GameState, 'fauna' | 'tick'>): number {
  const fr = content.fauna.falserocks;
  const n = latchedMites(state);
  if (!fr || n === 0) return 1000;
  return 1000 - Math.min(fr.mites.maxSlowPermille, n * fr.mites.slowPermille);
}

/** The StartMining command on a dormant false moon: one more cut counted (it wakes on the next tick at `hits`). */
export function disturbMoon(content: Content, state: GameState, events: GameEvent[]): GameState {
  const rock = state.asteroids.find((a) => a.id === state.target);
  if (mimicOf(content, state, rock) !== 'moon') return state;
  const fr = content.fauna.falserocks!;
  const hits = Math.min(fr.moon!.hits, (state.fauna.moonHits[rock!.id] ?? 0) + 1);
  events.push({ type: 'FalserockDisturbed', rock: rock!.id, hits, of: fr.moon!.hits });
  return { ...state, fauna: { ...state.fauna, moonHits: { ...state.fauna.moonHits, [rock!.id]: hits } } };
}

/** The creature a sleeping Falserock wakes as, the PIP transmission its kind sends the first time, its hold-still time. */
function kindOf(fr: FalserocksDef, kind: FalserockKind): { enemy: string; transmission: string; unfurl: number } {
  if (kind === 'lurker') return { enemy: fr.lurker.enemy, transmission: fr.lurker.transmission, unfurl: fr.lurker.unfurlSeconds };
  if (kind === 'mites') return { enemy: fr.mites.enemy, transmission: fr.mites.transmission, unfurl: fr.mites.unfurlSeconds };
  return { enemy: fr.moon!.enemy, transmission: fr.moon!.transmission, unfurl: fr.moon!.unfurlSeconds };
}

/** The first meeting of a kind: a flag and PIP's word on it (a waiting transmission). */
function firstMeeting(fr: FalserocksDef, state: GameState, kind: FalserockKind, events: GameEvent[]): GameState {
  const flag = `falserocks.met.${kind}`;
  if (state.flags[flag] === true) return state;
  const t = kindOf(fr, kind).transmission;
  let s: GameState = { ...state, flags: { ...state.flags, [flag]: true } };
  if (!s.comms.includes(t)) {
    s = { ...s, comms: [...s.comms, t] };
    events.push({ type: 'TransmissionQueued', dialogue: t });
  }
  return s;
}

/** Spawn one woken creature (resting at nothing yet: it holds still while it unfurls, `provokedTick` is the wake). */
/**
 * Spawn one woken creature. It holds still and holds its fire while it unfolds: `regroupUntilTick` (the same no-fire
 * window a boss uses between phases) marks the end, fixed at the wake so a shot cannot stretch it; `provokedTick` is the
 * wake (it is roused at once).
 */
function spawn(state: GameState, def: EnemyDef, x: number, y: number, heading: number, group: string, unfurlSeconds: number): { state: GameState; enemy: EnemyState } {
  const enemy: EnemyState = { ...freshEnemy(def, `enemy.instance.${state.encounter.nextEnemy}`, x, y, heading, null, group, null), mode: 'approach', provokedTick: state.tick, regroupUntilTick: state.tick + ticks(unfurlSeconds) };
  return { state: { ...state, encounter: { ...state.encounter, wing: [...state.encounter.wing, enemy], nextEnemy: state.encounter.nextEnemy + 1 } }, enemy };
}

/** A sleeping rock (Lurker or false moon) wakes: the creature comes out where it lay; a ship mining it stops, and it becomes the target. */
function wakeRock(content: Content, fr: FalserocksDef, state: GameState, rock: AsteroidState, kind: 'lurker' | 'moon', why: 'mined' | 'dwell' | 'drones', events: GameEvent[]): GameState {
  if (state.encounter.wing.length >= MAX_WING) return state;
  const def = content.enemies.get(kindOf(fr, kind).enemy)!;
  const out = spawn(state, def, rock.x, rock.y, 0, groupOf(kind === 'lurker' ? 'lurk' : 'moon', rock.id), kindOf(fr, kind).unfurl);
  let s = out.state;
  events.push({ type: 'EnemySpawned', enemy: out.enemy.id, def: def.id });
  events.push({ type: 'FalserockWoke', kind, why, enemy: out.enemy.id, def: def.id, at: rock.id, count: 1 });
  if (kind === 'moon') {
    s = { ...s, fauna: { ...s.fauna, moonHits: Object.fromEntries(Object.entries(s.fauna.moonHits).filter(([id]) => id !== rock.id)) } };
  }
  if (s.fauna.dwell?.rock === rock.id) s = { ...s, fauna: { ...s.fauna, dwell: null } };
  if (s.target === rock.id) {
    if (s.mining.active) events.push({ type: 'MiningStopped', reason: 'woke' });
    s = { ...s, target: out.enemy.id, mining: { active: false, accumulator: 0 } };
    events.push({ type: 'TargetChanged', target: out.enemy.id });
  }
  return firstMeeting(fr, s, kind, events);
}

/** A bed wakes: its mites unfold round the gravel and come for the ship; the bed is empty until it regrows. */
function wakeBed(content: Content, fr: FalserocksDef, state: GameState, bed: BedPlace, events: GameEvent[]): GameState {
  const def = content.enemies.get(fr.mites.enemy)!;
  let s: GameState = { ...state, fauna: { ...state.fauna, beds: { ...state.fauna.beds, [bed.key]: state.tick + fr.mites.regrowSeconds * SIM_HZ } } };
  let first: string | null = null;
  let count = 0;
  for (let i = 0; i < fr.mites.count && s.encounter.wing.length < MAX_WING; i++) {
    const a = (i * 2.399963) % (2 * Math.PI);
    const r = fr.mites.radius * 0.45;
    const out = spawn(s, def, Math.round(bed.x + Math.sin(a) * r) + 0, Math.round(bed.y - Math.cos(a) * r) + 0, a, groupOf('bed', bed.key), fr.mites.unfurlSeconds);
    s = out.state;
    first ??= out.enemy.id;
    count++;
    events.push({ type: 'EnemySpawned', enemy: out.enemy.id, def: def.id });
  }
  if (first === null) return state;
  events.push({ type: 'FalserockWoke', kind: 'mites', why: 'passed', enemy: first, def: def.id, at: bed.key, count });
  return firstMeeting(fr, s, 'mites', events);
}

/** Where a Falserock wing creature lives: its rock (or bed) as a nest-like home for the wildlife movement. */
export function falserockHome(content: Content, state: GameState, enemy: EnemyState): NestDef | null {
  const g = falserockGroup(enemy.group);
  if (g === null) return null;
  if (g.kind === 'bed') {
    const bed = falserockPlan(content, state.sectorId).beds.find((b) => b.key === g.ref);
    return bed ? home(g.ref, bed.x, bed.y, content.fauna.falserocks?.mites.radius ?? 60) : null;
  }
  const rock = state.asteroids.find((a) => a.id === g.ref);
  return rock ? home(g.ref, rock.x, rock.y, Math.max(24, rock.radius)) : null;
}

const home = (id: string, x: number, y: number, radius: number): NestDef => ({ id, name: id, system: '', sector: '', x, y, radius, wake: radius + 1, creatures: [], regrowSeconds: 10 });

/** Still cracking open (or unfolding): it holds still and does nothing else. */
export function unfurling(content: Content, enemy: Pick<EnemyState, 'group' | 'regroupUntilTick'>, tick: number): boolean {
  return content.fauna.falserocks !== null && falserockGroup(enemy.group) !== null && tick < enemy.regroupUntilTick;
}

/** How long a Falserock of this wing group unfolds, in ticks (the render spreads its unfurl clip over it). */
export function unfurlTicks(content: Content, group: string | null): number {
  const fr = content.fauna.falserocks;
  const g = falserockGroup(group);
  if (!fr || g === null) return 0;
  if (g.kind === 'moon') return fr.moon ? ticks(fr.moon.unfurlSeconds) : 0;
  return ticks(g.kind === 'lurk' ? fr.lurker.unfurlSeconds : fr.mites.unfurlSeconds);
}

/**
 * One tick of a Falserock's movement (combat.ts moves it, fires in its window and takes the hits). Unfurling: still.
 * Mites chase the ship straight (they latch rather than fire) and give up past their leash. Lurkers and the false moon
 * move as wildlife round their rock (src/domain/fauna.ts `wildMove`): roused while provoked, drawn by heat or guarding,
 * then home; at home they rest (`idle`) and `stepFalserocks` lets them settle back into a rock.
 */
export function falserockMove(content: Content, state: GameState, def: EnemyDef, enemy: EnemyState, at: NestDef, events: GameEvent[]): { mode: EnemyState['mode']; vx: number; vy: number; heading: number | null; cycle: number } {
  if (unfurling(content, enemy, state.tick)) return { mode: 'approach', vx: 0, vy: 0, heading: null, cycle: 0 };
  if (falserockGroup(enemy.group)?.kind === 'bed') {
    const w = def.wildlife!;
    const fromHome = Math.hypot(enemy.x - at.x, enemy.y - at.y);
    const dx = state.ship.x - enemy.x;
    const dy = state.ship.y - enemy.y;
    const d = Math.hypot(dx, dy) || 1;
    const chasing = state.dockedAt === null && fromHome <= w.leash && Math.hypot(state.ship.x - at.x, state.ship.y - at.y) <= w.leash;
    if (chasing) return { mode: 'approach', vx: (dx / d) * def.speed, vy: (dy / d) * def.speed, heading: Math.atan2(dx, -dy) + 0, cycle: 0 };
    if (fromHome <= at.radius) return { mode: 'idle', vx: 0, vy: 0, heading: null, cycle: 0 };
    const hx = at.x - enemy.x;
    const hy = at.y - enemy.y;
    const h = Math.hypot(hx, hy) || 1;
    return { mode: 'flee', vx: (hx / h) * def.speed, vy: (hy / h) * def.speed, heading: Math.atan2(hx, -hy) + 0, cycle: 0 };
  }
  return wildMove(state, def, enemy, at, events);
}

/** A Falserock killed: a Lurker or moon's rock is gone until the sector refreshes, its crust is scooped up; Farwatch notes a cull. */
export function falserockKilled(content: Content, state: GameState, def: EnemyDef, enemy: EnemyState, events: GameEvent[]): GameState {
  const fr = content.fauna.falserocks;
  const g = falserockGroup(enemy.group);
  if (!fr || g === null) return state;
  let s = state;
  if (g.kind !== 'bed') {
    const rock = s.asteroids.find((a) => a.id === g.ref);
    if (rock) {
      s = { ...s, asteroids: s.asteroids.map((a) => (a.id === rock.id ? { ...a, remaining: 0 } : a)) };
      const crust = g.kind === 'lurk' ? Math.floor((rock.initialYield * fr.lurker.crustPermille) / 1000) : (fr.moon?.crustUnits ?? 0);
      if (crust > 0) s = takeSpoils(content, s, enemy.id, { [rock.resource]: crust }, events);
    }
  }
  const cull = def.wildlife?.cullStanding ?? 0;
  if (cull < 0) s = changeReputation(s, def.faction, cull, events);
  return s;
}

/**
 * Per tick, before combat: mites fed drop off (or a dock scrapes them off) and the rest drink heat; calm creatures
 * resting at home settle back into rocks (a false moon read awake and settled marks the Farwatch contract); mites
 * close enough latch on; then, flying, each trigger wakes its sleeper: the mining beam on a Lurker, a hover by one, a
 * colony drone on either, the false moon's last cut, a ship through a mite bed.
 */
export function stepFalserocks(content: Content, state: GameState, events: GameEvent[]): GameState {
  const fr = content.fauna.falserocks;
  if (!fr) return state;
  let s = state;
  // Mites on the hull: fed ones drop off; docked, all of them are scraped off.
  if (s.fauna.latched.length > 0) {
    const stay = s.dockedAt !== null ? [] : s.fauna.latched.filter((t) => t > s.tick);
    if (stay.length !== s.fauna.latched.length) {
      events.push({ type: 'MitesDropped', count: s.fauna.latched.length - stay.length, reason: s.dockedAt !== null ? 'docked' : 'fed' });
      s = { ...s, fauna: { ...s.fauna, latched: stay } };
    }
    if (stay.length > 0 && fr.mites.heatPerSecond > 0 && s.systems.heat > 0) {
      const drink = Math.floor((stay.length * fr.mites.heatPerSecond * 1000) / SIM_HZ);
      s = { ...s, systems: { ...s.systems, heat: Math.max(0, s.systems.heat - drink) } };
    }
  }
  // Calm ones resting at home settle (a Lurker or the moon is a rock again; mites that gave up go back into the gravel).
  for (const e of s.encounter.wing) {
    const g = falserockGroup(e.group);
    if (g === null || e.mode !== 'idle') continue;
    s = { ...s, encounter: { ...s.encounter, wing: s.encounter.wing.filter((x) => x.id !== e.id) } };
    if (s.target === e.id) {
      s = { ...s, target: null, combat: { ...s.combat, firing: false } };
      events.push({ type: 'TargetChanged', target: null });
    }
    if (g.kind === 'bed') continue;
    events.push({ type: 'FalserockSettled', kind: g.kind === 'lurk' ? 'lurker' : 'moon', enemy: e.id, rock: g.ref });
    if (g.kind === 'moon' && s.scanner.organisms.includes(e.id) && s.flags['falsemoon.settled'] !== true) s = { ...s, flags: { ...s.flags, 'falsemoon.settled': true } };
  }
  if (s.dockedAt !== null) return s;
  // Mites close enough latch on (not while still unfolding).
  for (const e of s.encounter.wing) {
    if (falserockGroup(e.group)?.kind !== 'bed' || unfurling(content, e, s.tick)) continue;
    if (Math.hypot(e.x - s.ship.x, e.y - s.ship.y) > fr.mites.latchRange) continue;
    const on = s.fauna.latched.filter((t) => t > s.tick);
    s = { ...s, encounter: { ...s.encounter, wing: s.encounter.wing.filter((x) => x.id !== e.id) } };
    if (s.target === e.id) {
      s = { ...s, target: null, combat: { ...s.combat, firing: false } };
      events.push({ type: 'TargetChanged', target: null });
    }
    // Room on the hull: a full hull shakes the newcomer off.
    if (on.length >= fr.mites.maxLatched) continue;
    s = { ...s, fauna: { ...s.fauna, latched: [...on, s.tick + fr.mites.feedSeconds * SIM_HZ] } };
    events.push({ type: 'MiteLatched', enemy: e.id, latched: on.length + 1 });
  }
  if (falserocksActive(content, s) === null) return s.fauna.dwell === null ? s : { ...s, fauna: { ...s.fauna, dwell: null } };
  const sector = content.sectors.get(s.sectorId)!;
  const awake = awakeRocks(s);
  const plan = falserockPlan(content, s.sectorId);
  // Colony drones at work on rocks of this sector (a claim here).
  const isHere = (c: { readonly site: string }): boolean => sector.claimSites.some((x) => x.id === c.site);
  const droneRocks = new Set(s.colonies.filter(isHere).flatMap((c) => c.drones.filter((d) => d.phase === 'working' && d.rock !== null).map((d) => d.rock!)));
  // The mining beam, or a colony drone, on a sleeper.
  const target = s.asteroids.find((a) => a.id === s.target);
  if (s.mining.active && mimicOf(content, s, target) === 'lurker') return wakeRock(content, fr, s, target!, 'lurker', 'mined', events);
  for (const id of droneRocks) {
    const rock = s.asteroids.find((a) => a.id === id);
    const kind = mimicOf(content, s, rock);
    if (kind !== null) return wakeRock(content, fr, s, rock!, kind, 'drones', events);
  }
  // The false moon's last cut.
  if (fr.moon && fr.moon.sector === s.sectorId) {
    const moon = s.asteroids.find((a) => a.id === MOON_ROCK);
    if (moon && (s.fauna.moonHits[MOON_ROCK] ?? 0) >= fr.moon.hits && mimicOf(content, s, moon) === 'moon') return wakeRock(content, fr, s, moon, 'moon', 'mined', events);
  }
  // Hovering by a Lurker: it stirs, then wakes.
  let near: AsteroidState | null = null;
  for (const at of plan.lurkerAt) {
    if (awake.has(at.id) || Math.hypot(s.ship.x - at.x, s.ship.y - at.y) - at.radius > fr.lurker.dwellRange) continue;
    const rock = s.asteroids.find((a) => a.id === at.id);
    if (rock && mimicOf(content, s, rock) === 'lurker') near = rock;
    break;
  }
  if (near === null) {
    if (s.fauna.dwell !== null) s = { ...s, fauna: { ...s.fauna, dwell: null } };
  } else if (s.fauna.dwell?.rock !== near.id) {
    s = { ...s, fauna: { ...s.fauna, dwell: { rock: near.id, tick: s.tick } } };
    events.push({ type: 'FalserockStirred', rock: near.id });
  } else if (s.tick - s.fauna.dwell.tick >= ticks(fr.lurker.dwellSeconds)) return wakeRock(content, fr, s, near, 'lurker', 'dwell', events);
  // Through a mite bed.
  for (const bed of plan.beds) {
    if (Math.hypot(s.ship.x - bed.x, s.ship.y - bed.y) > fr.mites.radius) continue;
    if (bedsHere(content, s).includes(bed)) return wakeBed(content, fr, s, bed, events);
  }
  return s;
}
