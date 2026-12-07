import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { bellsIn, chordTouch, CHORD, isStruck, nextNode, nodesInto, standingPoint } from '../../src/domain/chord.ts';
import { seamId } from '../../src/domain/chord-bells.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { planeDistance } from '../../src/domain/alien-field.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { hostiles } from '../../src/domain/hostiles.ts';
import { aim, postDuel } from '../../src/domain/sim.ts';
import type { GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { castSpells, countShots, LOADOUTS, NEW_LOADOUTS, noHits, pilot, rates, type HitCount, type Loadout } from './ttk.ts';

/**
 * The chord field playtest (M7-ALIEN-01): Glass Shoal fights in the real simulation, with and without the Quor chord
 * field, to see whether riding the nodes helps without making the Shoal's raiders a free win.
 *
 * Each fight is the Shoal's own raiders (the runner and the skirmisher, alone and in packs) posted 260 units off, as
 * the ttk harness posts a duel. Four ways to fly it:
 * - **open**: the same fight in open Shoal space, far from the bells (the baseline);
 * - **ignores**: at the bells, flown like the open fight (close in, hold, aim): lone rings hold its recharge as they pass;
 * - **rides**: at the bells, the same pilot, except that it flies into the node nearest to it that it can reach before
 *   the node fades (or the next one the instruments chart, `nextNode`), and aims from inside it;
 * - **open+casts** and **rides+casts**: the fit with Arc chain and Ripple ward socketed, flown open or riding, casting
 *   as the ttk casting pilot does (spells spend the Arcshell, so a node is also where a caster refills).
 * Each fight is flown at eight start ticks (37 s apart), so it meets the field at different points of its beats; the
 * table gives the mean. Game time only: it proves nothing about fun, only whether the numbers sit where they should.
 *
 * Usage: node tools/balance/chord.ts [--quick]
 */

const SHOAL = 'sector.drift.glass-shoal';
const OPEN = { x: -1800, y: -2600 };
type Way = 'open' | 'ignores' | 'rides' | 'open+casts' | 'rides+casts';

type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
let serial = 0;
function must(content: Content, state: GameState, body: Body): GameState {
  const r = applyCommand(content, state, { ...body, id: `chord.${serial++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.detail}`);
  return r.value.state;
}

/** The pilot in the Glass Shoal at (x, y), heading east, with the given start tick; rocks cleared so only the field matters. */
export function shoalPilot(content: Content, l: Loadout, x: number, y: number, tick: number): GameState | null {
  const p = pilot(content, l);
  if (p === null) return null;
  const s = enterSector(content, p, SHOAL, x, y, Math.PI / 2, []);
  return { ...s, tick, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
}

export interface FightResult {
  readonly outcome: 'killed' | 'lost' | 'timeout';
  readonly seconds: number;
  /** Hull + Arcshell lost (percent of full), and the lowest hull seen (percent). */
  readonly damagePercent: number;
  readonly minHull: number;
  /** Share of the fight's ticks in a node, and under a lone ring's hold. */
  readonly nodeShare: number;
  readonly ringShare: number;
  readonly overheats: number;
  readonly shots: HitCount;
}

const nodes = new Float64Array(CHORD.maxNodes * 3);

/** The node the riding pilot heads for, or null: alive and reachable before it fades, else the next one charted. */
export function nodeGoal(content: Content, s: GameState, target: { readonly x: number; readonly y: number }): { x: number; y: number } | null {
  const sector = content.sectors.get(s.sectorId)!;
  const bells = bellsIn(sector);
  if (bells.length < 2) return null;
  const stats = shipStats(content, s);
  const speed = stats.maxSpeed;
  // Only a node the guns can still reach the target from: riding the field never means leaving the fight.
  const reach = Math.max(0, ...stats.weapons.map((w) => w.def.range)) - 10;
  const inReach = (x: number, y: number): boolean => Math.hypot(target.x - x, target.y - y) <= reach;
  const n = nodesInto(bells, (i) => isStruck(s.flags, bells[i]!), s.tick, nodes);
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (let i = 0; i < n; i++) {
    const x = nodes[i * 3]!;
    const y = nodes[i * 3 + 1]!;
    const left = (nodes[i * 3 + 2]! + CHORD.nodeHoldTicks - s.tick) / 30;
    const d = Math.hypot(x - s.ship.x, y - s.ship.y);
    if (d < bestD && d <= speed * left * 0.8 + CHORD.nodeRadius && inReach(x, y)) {
      bestD = d;
      best = { x, y };
    }
  }
  if (best !== null) return best;
  const next = nextNode(sector, s.flags, s.tick, s.ship.x, s.ship.y);
  return next === null || !inReach(next.x, next.y) ? null : { x: next.x, y: next.y };
}

/** Steer for `goal`: full thrust while far, braking and aiming at the target once inside the node. */
function rideInput(s: GameState, goal: { x: number; y: number }, target: { x: number; y: number }): FlightInput {
  const dx = goal.x - s.ship.x;
  const dy = goal.y - s.ship.y;
  if (planeDistance(dx, dy) <= CHORD.nodeRadius * 0.6) return aim(target.x - s.ship.x, target.y - s.ship.y);
  const d = Math.hypot(dx, dy) || 1;
  const v = Math.hypot(s.ship.vx, s.ship.vy);
  // Brake into it rather than sail through: ease off once the stopping distance covers what is left.
  return { thrust: { x: dx / d, y: dy / d }, brake: v * v > 2 * 60 * d };
}

/** One fight: `enemyIds` posted as a lead and its wing, fought nearest first, flown `way`. */
export function fight(content: Content, start: GameState, enemyIds: readonly string[], way: Way, maxSeconds = 180): FightResult {
  const shots = noHits();
  const defs = enemyIds.map((id) => content.enemies.get(id)!);
  const lead = postDuel(start, defs[0]!, 'enemy.instance.900');
  const wing = defs.slice(1).map((d, i) => postDuel(start, d, `enemy.instance.${901 + i}`, 300, (i % 2 === 0 ? 1 : -1) * 60 * (Math.floor(i / 2) + 1), `sim:${lead.id}`));
  let s: GameState = { ...start, encounter: { ...start.encounter, enemy: lead, wing, nextEnemy: 910 } };
  const stats = shipStats(content, s);
  const full = stats.hullMax * 1000 + stats.shieldMax * 1000;
  let overheats = 0;
  let inNode = 0;
  let inRing = 0;
  let minHull = s.combat.hull;
  const result = (outcome: FightResult['outcome'], t: number): FightResult => ({
    outcome,
    seconds: t / 30,
    damagePercent: outcome === 'lost' ? 100 : Math.round(((full - s.combat.hull - s.combat.shield) * 100) / full),
    minHull: Math.round((minHull * 100) / (stats.hullMax * 1000)),
    nodeShare: t === 0 ? 0 : inNode / t,
    ringShare: t === 0 ? 0 : inRing / t,
    overheats,
    shots,
  });
  for (let t = 0; t < maxSeconds * 30; t++) {
    const foes = hostiles(s);
    if (foes.length === 0) return result('killed', t);
    const e = [...foes].sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y) || (a.id < b.id ? -1 : 1))[0]!;
    if (s.target !== e.id) s = must(content, s, { type: 'SelectTarget', target: e.id });
    if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
    const dx = e.x - s.ship.x;
    const dy = e.y - s.ship.y;
    const d = Math.hypot(dx, dy) || 1;
    let input: FlightInput = d > shipStats(content, s).weaponMinRange - 15 ? { thrust: { x: dx / d, y: dy / d }, brake: false } : aim(dx, dy);
    if (way === 'rides' || way === 'rides+casts') {
      const goal = nodeGoal(content, s, e);
      if (goal !== null) input = rideInput(s, goal, e);
    }
    if (way === 'rides+casts' || way === 'open+casts') s = castSpells(content, s, e);
    const touch = chordTouch(content, s);
    if (touch === 'node') inNode++;
    if (touch === 'ring') inRing++;
    const out = stepWorld(content, s, input);
    s = out.state;
    minHull = Math.min(minHull, s.combat.hull);
    countShots(shots, out.events);
    overheats += out.events.filter((x) => x.type === 'Overheated').length;
    if (out.events.some((x) => x.type === 'ShipDisabled')) return result('lost', t + 1);
  }
  return result('timeout', maxSeconds * 30);
}

/** Start ticks: eight points 37 s apart, so each fight meets the field at a different point of its beats. */
export const STARTS = Array.from({ length: 8 }, (_, i) => 50_000 + i * 37 * 30);

export const FITS: readonly string[] = ['ch2 Kestrel AC+shield', 'ch3 Jackal AC+ION sink+shield'];
export const FIGHTS: readonly (readonly string[])[] = [
  ['enemy.red-wake.runner'],
  ['enemy.red-wake.skirmisher'],
  ['enemy.red-wake.runner', 'enemy.red-wake.skirmisher'],
  ['enemy.red-wake.runner', 'enemy.red-wake.skirmisher', 'enemy.red-wake.skirmisher'],
];

export interface Row {
  readonly fit: string;
  readonly fight: string;
  readonly way: Way;
  readonly won: number;
  readonly lost: number;
  readonly seconds: number;
  readonly damage: number;
  readonly minHull: number;
  readonly node: number;
  readonly ring: number;
  readonly overheats: number;
  readonly shots: HitCount;
}

/** Mean of a fight flown `way` over the start ticks. */
export function row(content: Content, l: Loadout, fightIds: readonly string[], way: Way, starts: readonly number[]): Row | null {
  const sector = content.sectors.get(SHOAL)!;
  const centre = standingPoint(bellsIn(sector));
  const results: FightResult[] = [];
  for (const tick of starts) {
    const at = way === 'open' || way === 'open+casts' ? OPEN : centre;
    const p = shoalPilot(content, l, at.x, at.y, tick);
    if (p === null) return null;
    results.push(fight(content, p, fightIds, way));
  }
  const mean = (f: (r: FightResult) => number): number => results.reduce((n, r) => n + f(r), 0) / results.length;
  const shots = noHits();
  for (const r of results) {
    shots.mine += r.shots.mine;
    shots.mineHit += r.shots.mineHit;
    shots.theirs += r.shots.theirs;
    shots.theirsHit += r.shots.theirsHit;
  }
  return {
    fit: l.id,
    fight: fightIds.map((e) => e.split('.').pop()).join('+'),
    way,
    won: results.filter((r) => r.outcome === 'killed').length,
    lost: results.filter((r) => r.outcome === 'lost').length,
    seconds: mean((r) => r.seconds),
    damage: mean((r) => r.damagePercent),
    minHull: mean((r) => r.minHull),
    node: mean((r) => r.nodeShare),
    ring: mean((r) => r.ringShare),
    overheats: mean((r) => r.overheats),
    shots,
  };
}

/**
 * The seam run: strike the Tuning Fork, then the Overtone (one shot each, through the real command), fly to the
 * standing node, deep scan and mine the seam. Returns the seconds each step took, or the step that failed.
 */
export function seamRun(content: Content, l: Loadout): string {
  const sector = content.sectors.get(SHOAL)!;
  const bells = bellsIn(sector);
  const node = standingPoint(bells);
  let s = shoalPilot(content, l, node.x, node.y + 120, 0);
  if (s === null) return 'over power budget';
  const fly = (x: number, y: number, within: number, face: boolean): number => {
    let t = 0;
    for (; t < 30 * 60; t++) {
      const dx = x - s!.ship.x;
      const dy = y - s!.ship.y;
      const d = Math.hypot(dx, dy);
      if (d <= within) {
        if (!face) break;
        const want = Math.atan2(dx, -dy);
        const off = Math.atan2(Math.sin(want - s!.ship.heading), Math.cos(want - s!.ship.heading));
        if (Math.abs(off) < 0.08) break;
        s = stepWorld(content, s!, aim(dx, dy)).state;
        continue;
      }
      s = stepWorld(content, s!, { thrust: { x: dx / d, y: dy / d }, brake: false }).state;
    }
    return t;
  };
  const range = shipStats(content, s).weaponMinRange - 20;
  const steps: string[] = [];
  for (const b of bells) {
    const t = fly(b.x, b.y, range, true);
    s = must(content, s, { type: 'SelectTarget', target: b.landmark.id });
    s = must(content, s, { type: 'StrikeBell', landmark: b.landmark.id });
    steps.push(`struck ${b.landmark.name} after ${(t / 30).toFixed(1)} s`);
  }
  const id = seamId(SHOAL);
  if (!s.asteroids.some((a) => a.id === id)) return `${steps.join(', ')}; no seam showed`;
  const t = fly(node.x, node.y, 60, false);
  s = must(content, s, { type: 'SelectTarget', target: id });
  s = must(content, s, { type: 'StartDeepScan' });
  for (let i = 0; i < 70; i++) s = stepWorld(content, s, { thrust: { x: 0, y: 0 }, brake: true }).state;
  const scanned = s.scanner.knownRocks.includes(id);
  if (shipStats(content, s).miningRateMilli <= 0) return `${steps.join(', ')}; at the seam after ${(t / 30).toFixed(1)} s more; deep scan ${scanned ? 'read it' : 'failed'}; no mining tool on this fit`;
  s = must(content, s, { type: 'StartMining' });
  for (let i = 0; i < 30 * 600 && s.mining.active; i++) s = stepWorld(content, s, { thrust: { x: 0, y: 0 }, brake: true }).state;
  const mined = s.cargo['resource.quartz-crystal'] ?? 0;
  return `${steps.join(', ')}; at the seam after ${(t / 30).toFixed(1)} s more; deep scan ${scanned ? 'read it' : 'failed'}; mined ${mined} humstone (hold ${shipStats(content, s).cargoCapacity})`;
}

const isMain = process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].split('/').pop()!);
if (isMain) {
  const content = bundledContent();
  const quick = process.argv.includes('--quick');
  const starts = quick ? STARTS.slice(0, 3) : STARTS;
  const all = [...LOADOUTS, ...NEW_LOADOUTS];
  const sigils = { 'sigil-1': 'module.sigil.arc-chain', 'sigil-2': 'module.sigil.ripple-ward' };
  console.log(`Chord field playtest (M7-ALIEN-01): Glass Shoal raiders, ${starts.length} start ticks each, means. Node: x${CHORD.rechargeTimes} recharge, +${CHORD.heatBleedPerSecond} heat/s bleed, ${CHORD.nodeHoldTicks / 30} s hold, radius ${CHORD.nodeRadius}.`);
  console.log('');
  console.log('| Fit | Fight | Pilot | Won | Lost | Seconds | Hull+Arcshell lost | Lowest hull | In a node | Under a ring | Overheats | Hit rates |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const fitId of FITS) {
    const base = all.find((x) => x.id === fitId)!;
    for (const f of FIGHTS) {
      const casting = { ...base, id: `${base.id} +Arc chain +Ripple ward`, fit: { ...base.fit, ...sigils } };
      for (const [way, l] of [['open', base], ['ignores', base], ['rides', base], ['open+casts', casting], ['rides+casts', casting]] as const) {
        const r = row(content, l, f, way, starts);
        if (r === null) continue;
        console.log(`| ${l === casting ? `${fitId} +sigils` : fitId} | ${r.fight} | ${r.way} | ${r.won}/${starts.length} | ${r.lost} | ${r.seconds.toFixed(1)} | ${r.damage.toFixed(0)}% | ${r.minHull.toFixed(0)}% | ${(r.node * 100).toFixed(0)}% | ${(r.ring * 100).toFixed(0)}% | ${r.overheats.toFixed(1)} | ${rates(r.shots)} |`);
      }
    }
  }
  console.log('');
  for (const fitId of FITS) console.log(`Seam run, ${fitId}: ${seamRun(content, all.find((x) => x.id === fitId)!)}`);
}
