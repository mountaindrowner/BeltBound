import { describe, expect, it } from 'vitest';
import { withLetGoFire } from '../../src/application/aim-views.ts';
import { STYLE_WORDS } from '../../src/application/combat-styles.ts';
import type { TargetView } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { HANDS_ON_GROUPS, LET_GO_BEAT_TICKS, letGoFires, letGoHostile, STEER_PUSH, steering } from '../../src/domain/aim.ts';
import type { Content } from '../../src/domain/content-types.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { must, openWorld } from './helpers.ts';

/**
 * F. Let go to shoot (M7-COMBAT-STYLES; paper docs/design/combat-variants-2026-12.md, after Archero): the guns fire on
 * their own at a hostile fighting you while the pilot is not steering, a short beat after the last push; steering holds
 * them. The rule is pure (src/domain/aim.ts); the app feeds it to the same aim input, so nothing is saved.
 */

const content = bundledContent();
const SHALE = 'sector.anchor.shale-belt';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const CORVETTE = 'enemy.helix.patrol-corvette';
const AC = 'module.weapon.autocannon-mk1';
const KESTREL = 'hull.union.kestrel';

/** A Kestrel with its autocannon on its main mount (extra-2, Manual by default: the pilot's own gun, M7-MAIN-GUNS). */
function pilot(c: Content): GameState {
  let s = must(c, openWorld(createNewGame(c)), { type: 'SkipTutorial' });
  s = enterSector(c, s, SHALE, -1500, 1350, 0, []);
  s = { ...s, hullId: KESTREL, modules: { ...s.modules, 'module-instance.400': AC }, fit: { 'extra-2': 'module-instance.400' }, fitVersion: s.fitVersion + 1, fireModes: {}, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(c, s);
  return { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

function foe(s: GameState, def: string, dx: number, dy: number, over: Partial<EnemyState> = {}): GameState {
  const d = content.enemies.get(def)!;
  const enemy: EnemyState = { id: 'enemy.instance.61', def, x: s.ship.x + dx, y: s.ship.y + dy, heading: 0, hull: d.hull * 1000, shield: 0, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, ...over };
  return { ...s, encounter: { ...s.encounter, enemy, nextEnemy: 62 } };
}

describe('the let-go rule (src/domain/aim.ts)', () => {
  it('steering is a push past a third of the stick; a nudge (turning the nose) and the brake are not', () => {
    expect(STEER_PUSH).toBe(0.35);
    expect(steering({ x: 0, y: 0 })).toBe(false);
    expect(steering({ x: 0.2, y: 0 })).toBe(false);
    expect(steering({ x: 0.3, y: -0.2 })).toBe(true);
    expect(steering({ x: 1, y: 0 })).toBe(true);
    expect(steering({ x: NaN, y: 0 })).toBe(false);
    expect(steering({ x: Infinity, y: 0 })).toBe(false);
  });

  it('fires only off the stick, a beat after the last push', () => {
    expect(LET_GO_BEAT_TICKS).toBe(6);
    expect(letGoFires(true, 100, 100)).toBe(false);
    expect(letGoFires(false, null, 100)).toBe(true);
    expect(letGoFires(false, 100, 100 + LET_GO_BEAT_TICKS - 1)).toBe(false);
    expect(letGoFires(false, 100, 100 + LET_GO_BEAT_TICKS)).toBe(true);
    // A restarted fight's clock: a last steer in the future counts as none.
    expect(letGoFires(false, 900, 10)).toBe(true);
  });

  it('fires at a hostile fighting you, never at a patrol that is not, nor at a disabled prize', () => {
    const s = pilot(content);
    expect(letGoHostile(content, s)).toBeNull();
    expect(letGoHostile(content, { ...foe(s, SKIRMISHER, 0, -120), target: 'enemy.instance.61' })?.id).toBe('enemy.instance.61');
    // Not selected: the nearest one attacking within reach is picked, as Hold to fire does.
    expect(letGoHostile(content, foe(s, SKIRMISHER, 0, -120))?.id).toBe('enemy.instance.61');
    const passing = { ...foe(s, CORVETTE, 0, -120), target: 'enemy.instance.61' };
    expect(letGoHostile(content, passing)).toBeNull();
    expect(letGoHostile(content, { ...foe(s, SKIRMISHER, 0, -120, { disabledUntilTick: s.tick + 100 }), target: 'enemy.instance.61' })).toBeNull();
    expect(letGoHostile(content, { ...foe(s, SKIRMISHER, 0, -120), target: 'enemy.instance.61', dockedAt: 'x' })).toBeNull();
  });
});

describe('a fight flown under Let go to shoot (the app loop, in the domain)', () => {
  /** Fly `ticks` with the stick pushed while `push(t)`, feeding the guns as the app does. Hostile pinned in place. */
  function fly(s0: GameState, ticks: number, push: (t: number) => boolean): { events: GameEvent[]; firedAt: number[] } {
    let s = s0;
    let last: number | null = null;
    const events: GameEvent[] = [];
    const firedAt: number[] = [];
    for (let t = 0; t < ticks; t++) {
      // A push toward the hostile (north): the nose stays on it, so the gun bears again on release.
      const thrust = push(t) ? { x: 0, y: -0.5 } : { x: 0, y: 0 };
      const now = steering(thrust);
      if (now) last = s.tick;
      const target = letGoHostile(content, s);
      const live = target !== null && letGoFires(now, last, s.tick);
      const input: FlightInput = { thrust, brake: !now, aim: { x: target?.x ?? s.ship.x, y: target?.y ?? s.ship.y - 100, held: live ? [...HANDS_ON_GROUPS] : [] } };
      const lead = s.encounter.enemy;
      const out = stepWorld(content, s, input);
      s = out.state;
      if (lead !== null && s.encounter.enemy !== null) s = { ...s, encounter: { ...s.encounter, enemy: { ...s.encounter.enemy, x: lead.x, y: lead.y } } };
      events.push(...out.events);
      // A round leaving a gun this tick (M7-COMBAT-PROJECTILES: it lands later, when it gets there).
      if (s.systems.shots.some((x) => x.from === 'player' && x.firedTick === s.tick)) firedAt.push(t);
    }
    return { events, firedAt };
  }

  it('firing stops while steering and resumes after the beat on release', () => {
    const s = { ...foe(pilot(content), SKIRMISHER, 0, -120), target: 'enemy.instance.61' };
    // Off the stick for 2 s, pushed for 1 s (a dodge), off again for 3 s.
    const pushing = (t: number): boolean => t >= 60 && t < 90;
    const out = fly(s, 180, pushing);
    expect(out.firedAt.some((t) => t < 60)).toBe(true);
    expect(out.firedAt.filter((t) => t >= 60 && t < 90)).toEqual([]);
    const after = out.firedAt.filter((t) => t >= 90);
    expect(after.length).toBeGreaterThan(0);
    expect(after[0]!).toBeGreaterThanOrEqual(90 + LET_GO_BEAT_TICKS - 1);
  });

  it('is deterministic', () => {
    const s = { ...foe(pilot(content), SKIRMISHER, 0, -120), target: 'enemy.instance.61' };
    const a = fly(s, 120, (t) => t % 40 < 20);
    const b = fly(s, 120, (t) => t % 40 < 20);
    expect(a.firedAt).toEqual(b.firedAt);
  });
});

describe('FIRE as the hold switch (withLetGoFire)', () => {
  const view = { action: { kind: 'attack', label: 'FIRE', enabled: true, reason: '' } } as unknown as TargetView;
  it('reads HOLD while the guns may fire and FIRE while they hold; other buttons are left alone', () => {
    expect(withLetGoFire(view, false)?.action).toEqual({ kind: 'cease', label: STYLE_WORDS.holdLabel, enabled: true, reason: STYLE_WORDS.holdReason });
    expect(withLetGoFire(view, true)?.action).toEqual({ kind: 'attack', label: STYLE_WORDS.heldLabel, enabled: true, reason: STYLE_WORDS.heldReason });
    const dock = { action: { kind: 'dock', label: 'DOCK', enabled: true, reason: '' } } as unknown as TargetView;
    expect(withLetGoFire(dock, false)).toBe(dock);
    expect(withLetGoFire(null, false)).toBeNull();
  });
});
