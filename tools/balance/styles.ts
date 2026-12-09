import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { enemyIntent } from '../../src/domain/combat.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { HANDS_ON_GROUPS, LET_GO_BEAT_TICKS, letGoFires, steering, stickAim, stickReach } from '../../src/domain/aim.ts';
import { gunsToBear } from '../../src/domain/arcs.ts';
import { enemyWeapon, LEASH_MARGIN } from '../../src/domain/encounters.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { guardingLimb } from '../../src/domain/parts.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { CHARGE, chargeHeld, volleyGuns, volleySides } from '../../src/domain/volley.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { SeededRandom } from '../../src/domain/random.ts';
import { aim, postBoss, postDuel } from '../../src/domain/sim.ts';
import { LOADOUTS, ORDINARY, pilot } from './ttk.ts';

/**
 * Combat styles on the time-to-kill harness (M7-COMBAT-STYLES; paper docs/design/combat-variants-2026-12.md, owner
 * answer taken 2026-12-09: no style may kill more than 10% faster than A). The same pilots as tools/balance/ttk.ts
 * (the "holds" duel pilot, the boss pilot that reads telegraphs and retreats to repair), with the guns fired the way
 * each style fires them, through the same aim input and commands the app sends:
 *
 * - **A. Hold to fire:** FIRE held the whole fight (every gun group at the target).
 * - **B. Aim stick:** a drag held on the target the whole fight (the snap rule puts the aim on it): the same guns as A.
 * - **F. Let go to shoot:** steer until a gun can bear, then let go; the guns fire a beat after the last push. The
 *   boss pilot's breakaways and retreats are steering, so the guns hold then.
 * - **E. Charge and release**, three ways: **band** (let go in the middle of the bright band, or at its end if no gun
 *   bears yet), **tap** (a light shot every time a side is ready) and **early** (let go at two thirds of the way to the band).
 *
 * Each fight is flown on several seeds and averaged (`SEEDS`). Game time only; it proves nothing about fun.
 * Usage: node tools/balance/styles.ts
 */

type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
let serial = 0;
function attempt(content: Content, state: GameState, body: Body): GameState {
  const r = applyCommand(content, state, { ...body, id: `styles.${serial++}` } as Command);
  return r.ok ? r.value.state : state;
}

export type Style = 'A' | 'B' | 'F' | 'E band' | 'E tap' | 'E early';
export const STYLES: readonly Style[] = ['A', 'B', 'F', 'E band', 'E tap', 'E early'];

interface Gunner {
  lastSteer: number | null;
}

/** When the E pilot lets go, by how long the charge has been held. */
function releaseAt(style: Style): number {
  if (style === 'E tap') return 0;
  if (style === 'E early') return Math.floor((CHARGE.bandFrom * 2) / 3);
  return Math.floor((CHARGE.bandFrom + CHARGE.bandTo) / 2);
}

/**
 * One tick of the style's gunner on `target` (the selected hostile, or the limb guarding a core): the pilot's `input`
 * with the aim attached (and, under F, the stick let go while a gun bears), and the state after any charge commands.
 */
function gun(content: Content, s0: GameState, style: Style, g: Gunner, target: Pick<EnemyState, 'x' | 'y'>, input0: FlightInput, dodging: boolean): { state: GameState; input: FlightInput } {
  let s = s0;
  let input = input0;
  const stats = shipStats(content, s);
  const ship = s.ship;
  const distance = Math.hypot(target.x - ship.x, target.y - ship.y);
  const bears = gunsToBear(content, stats, ship, target.x, target.y, distance).some((w) => w.def.missile === null);
  const point = { x: target.x, y: target.y };
  if (style === 'A') return { state: s, input: { ...input, aim: { ...point, held: [...HANDS_ON_GROUPS] } } };
  if (style === 'B') {
    const snapped = stickAim(content, s, stickReach(stats), target.x - ship.x, target.y - ship.y);
    return { state: s, input: { ...input, aim: { x: snapped?.x ?? target.x, y: snapped?.y ?? target.y, held: [...HANDS_ON_GROUPS] } } };
  }
  if (style === 'F') {
    // Off the stick once a gun bears (unless dodging); the guns fire a beat later, and hold while steering.
    if (bears && !dodging) input = { thrust: { x: 0, y: 0 }, brake: true };
    const now = steering(input.thrust);
    if (now) g.lastSteer = s.tick;
    const live = letGoFires(now, g.lastSteer, s.tick);
    return { state: s, input: { ...input, aim: { ...point, held: live ? [...HANDS_ON_GROUPS] : [] } } };
  }
  // E: charge whenever no charge is held (every side the ship has), let go at the pilot's moment.
  const v = s.systems.volley;
  const held = chargeHeld(v, s.tick);
  if (held === null) {
    if (volleyGuns(content, s, stats, volleySides(content, s, stats)).length > 0) s = attempt(content, s, { type: 'StartCharge', sides: volleySides(content, s, stats) });
  } else if ((held >= releaseAt(style) && bears) || held >= CHARGE.bandTo) {
    s = attempt(content, s, { type: 'ReleaseCharge', point });
  }
  return { state: s, input: { ...input, aim: { ...point, held: [] } } };
}

export interface StyleResult {
  readonly seconds: number | null;
  readonly outcome: string;
  readonly overheats: number;
}

/** The "holds" duel of tools/balance/ttk.ts with the guns fired by `style`. */
export function styleDuel(content: Content, start: GameState, enemyId: string, style: Style, maxSeconds = 150, log: (t: number, s: GameState, events: readonly GameEvent[]) => void = () => {}): StyleResult {
  const def = content.enemies.get(enemyId)!;
  const enemy = postDuel(start, def, 'enemy.instance.900');
  let s: GameState = { ...start, encounter: { ...start.encounter, enemy, nextEnemy: 901 } };
  s = attempt(content, s, { type: 'SelectTarget', target: enemy.id });
  const g: Gunner = { lastSteer: null };
  let overheats = 0;
  for (let t = 0; t < maxSeconds * 30; t++) {
    const e = s.encounter.enemy;
    let input: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
    if (e !== null) {
      const dx = e.x - s.ship.x;
      const dy = e.y - s.ship.y;
      const d = Math.hypot(dx, dy) || 1;
      input = d > shipStats(content, s).weaponMinRange - 15 ? { thrust: { x: dx / d, y: dy / d }, brake: false } : aim(dx, dy);
      const out = gun(content, s, style, g, e, input, false);
      s = out.state;
      input = out.input;
    }
    const out = stepWorld(content, s, input);
    s = out.state;
    log(t, s, out.events);
    overheats += out.events.filter((x) => x.type === 'Overheated').length;
    if (out.events.some((x) => x.type === 'ShipDisabled')) return { seconds: (t + 1) / 30, outcome: 'lost', overheats };
    if (out.events.some((x) => x.type === 'EnemyDestroyed')) return { seconds: (t + 1) / 30, outcome: 'killed', overheats };
    if (out.events.some((x) => x.type === 'EnemyLeft')) return { seconds: (t + 1) / 30, outcome: 'fled', overheats };
  }
  return { seconds: null, outcome: 'timeout', overheats };
}

/** The boss pilot of tools/balance/ttk.ts (`bossFight`) with the guns fired by `style`. Minutes, as there. */
export function styleBoss(content: Content, start: GameState, enemyId: string, style: Style, maxMinutes = 14, retreatBelow = 0.3): StyleResult & { readonly retreats: number } {
  const post = { x: -2400, y: 600, radius: 600 };
  let s = postBoss(content, start, enemyId, 'encounter.ttk-boss', post.x, post.y, post.radius);
  let retreats = 0;
  let retreating = false;
  let overheats = 0;
  const g: Gunner = { lastSteer: null };
  for (let t = 0; t < maxMinutes * 1800; t++) {
    const boss = s.encounter.enemy;
    const stats = shipStats(content, s);
    let input: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
    if (retreating) {
      const dx = s.ship.x - post.x;
      const dy = s.ship.y - post.y;
      const d = Math.hypot(dx, dy) || 1;
      if (boss === null && d > post.radius + LEASH_MARGIN + 50) {
        s = { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
        retreating = false;
      } else input = { thrust: { x: dx / d, y: dy / d }, brake: false };
    } else if (boss !== null) {
      if (s.combat.hull < stats.hullMax * 1000 * retreatBelow) {
        retreating = true;
        retreats++;
        continue;
      }
      const def = content.enemies.get(boss.def)!;
      const escorts = s.encounter.wing.filter((e) => e.group === `escort:${boss.id}` && e.mode !== 'flee');
      const nearest = [...escorts].sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0];
      const target = nearest ?? boss;
      if (s.target !== target.id) s = attempt(content, s, { type: 'SelectTarget', target: target.id });
      const limb = target === boss ? guardingLimb(s, boss.id) : null;
      const bx = boss.x - s.ship.x;
      const by = boss.y - s.ship.y;
      const bd = Math.hypot(bx, by) || 1;
      const aimAt = limb ?? target;
      const tx = aimAt.x - s.ship.x;
      const ty = aimAt.y - s.ship.y;
      const td = Math.hypot(tx, ty) || 1;
      const intent = enemyIntent(boss, def, s.tick);
      const phase = def.boss?.phases[boss.phase];
      const weapon = enemyWeapon(def, boss);
      let dodging = true;
      if (phase?.ram && (intent === 'charging' || intent === 'firing') && bd < weapon.range + 120) {
        input = { thrust: { x: Math.cos(boss.heading) * 0.9 - (bx / bd) * 0.3, y: Math.sin(boss.heading) * 0.9 - (by / bd) * 0.3 }, brake: false };
      } else if (weapon.dps >= 20 && !phase?.ram && (intent === 'charging' || intent === 'firing') && bd < weapon.range + 25) {
        input = { thrust: { x: -bx / bd, y: -by / bd }, brake: false };
      } else {
        // Closing on it is flying, not dodging: under F the pilot lets go to coast in once a gun bears.
        dodging = false;
        input = td > stats.weaponMinRange - 12 ? { thrust: { x: tx / td, y: ty / td }, brake: false } : aim(tx, ty);
      }
      const out = gun(content, s, style, g, aimAt, input, dodging);
      s = out.state;
      input = out.input;
    } else if (s.dockedAt === null && s.encounter.scripted.length > 0) {
      const dx = post.x - s.ship.x;
      const dy = post.y - s.ship.y;
      const d = Math.hypot(dx, dy) || 1;
      input = { thrust: { x: dx / d, y: dy / d }, brake: false };
    } else break;
    const out = stepWorld(content, s, input);
    s = out.state;
    overheats += out.events.filter((x) => x.type === 'Overheated').length;
    if (out.events.some((e) => e.type === 'EncounterResolved')) return { seconds: ((t + 1) / 1800) * 60, outcome: 'beaten', overheats, retreats };
    if (out.events.some((e) => e.type === 'ShipDisabled')) return { seconds: null, outcome: 'lost', overheats, retreats };
  }
  return { seconds: null, outcome: 'not beaten', overheats, retreats };
}

/**
 * The fights the table runs: every ordinary hostile (as tools/balance/ttk.ts duels them) on three early fits (one fixed
 * gun; a gun each side; two starboard guns), and the chapter 3 boss on two fits.
 */
const DUEL_FITS = ['ch1 Kestrel AC', 'ch2 Needle AC+PL', 'ch3 Jackal AC+ION'] as const;
export const STYLE_FIGHTS: readonly { readonly kind: 'duel' | 'boss'; readonly enemy: string; readonly loadout: string }[] = [
  ...DUEL_FITS.flatMap((loadout) => ORDINARY.map((enemy) => ({ kind: 'duel' as const, enemy, loadout }))),
  { kind: 'boss', enemy: 'enemy.red-wake.breaker', loadout: 'ch3 Jackal AC+ION' },
  { kind: 'boss', enemy: 'enemy.red-wake.breaker', loadout: 'ch3 Jackal AC+PL' },
];

/** Each fight is flown on these seeds (the shot rolls and spawns differ) and the times averaged: a fight of a few shots
 * turns on one lucky roll, and the owner's rule is about how fast a style kills, not one roll. */
export const SEEDS = Array.from({ length: 24 }, (_, i) => i + 1);

/** A style's fight on every seed: the mean time (null if any was not won), and the lockouts in all. */
function flown(content: Content, start: GameState, f: (typeof STYLE_FIGHTS)[number], style: Style): StyleResult {
  let total = 0;
  let overheats = 0;
  for (const seed of SEEDS) {
    const s = { ...start, rng: new SeededRandom(seed * 7919).getState() };
    const r = f.kind === 'duel' ? styleDuel(content, s, f.enemy, style) : styleBoss(content, s, f.enemy, style);
    overheats += r.overheats;
    if (r.seconds === null) return { seconds: null, outcome: `${r.outcome} (seed ${seed})`, overheats };
    total += r.seconds;
  }
  return { seconds: total / SEEDS.length, outcome: 'won', overheats };
}

const isMain = process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].split('/').pop()!);
if (isMain) {
  const content = bundledContent();
  console.log(`| Fight | Loadout | ${STYLES.join(' | ')} |`);
  console.log(`|---|---|${STYLES.map(() => '---').join('|')}|`);
  const fastest = STYLES.map(() => 0);
  const unbeaten: string[][] = STYLES.map(() => []);
  for (const f of STYLE_FIGHTS) {
    const l = LOADOUTS.find((x) => x.id === f.loadout);
    if (l === undefined) throw new Error(`no loadout ${f.loadout}`);
    const p = pilot(content, l)!;
    const results = STYLES.map((style) => flown(content, p, f, style));
    const a = results[0]!.seconds;
    const cell = (r: StyleResult): string => (r.seconds === null ? r.outcome : `${r.seconds.toFixed(1)} s${a !== null ? ` (${Math.round((a / r.seconds) * 100)}%)` : ''}${r.overheats > 0 ? `, ${r.overheats} lockouts` : ''}`);
    console.log(`| ${f.enemy.replace('enemy.', '')} ${f.kind} | ${f.loadout} | ${results.map(cell).join(' | ')} |`);
    results.forEach((r, i) => {
      if (a !== null && r.seconds !== null) fastest[i] = Math.max(fastest[i]!, a / r.seconds);
      if (r.seconds === null) unbeaten[i]!.push(`${f.enemy.replace('enemy.', '')} (${f.loadout})`);
    });
  }
  console.log('');
  console.log(`| Most, against A | | ${STYLES.map((_, i) => `${Math.round(fastest[i]! * 100)}%`).join(' | ')} |`);
  console.log(`| Not won | | ${STYLES.map((_, i) => (unbeaten[i]!.length === 0 ? 'none' : unbeaten[i]!.join(', '))).join(' | ')} |`);
  console.log('');
  console.log(`Mean of ${SEEDS.length} seeds; lockouts summed over them. Speed in brackets: A's time over the style's (over 110% would break the owner's 10% rule). Let-go beat ${LET_GO_BEAT_TICKS} ticks; band ${CHARGE.bandFrom}-${CHARGE.bandTo} ticks.`);
}
