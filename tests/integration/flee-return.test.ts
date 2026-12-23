import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { LEASH_MARGIN } from '../../src/domain/encounters.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { armedPilot, POST } from './encounter-helpers.ts';
import { must, openWorld, steps } from './helpers.ts';

/**
 * M7-COMBAT-FIXES: a hostile that broke off only because of where you were (past a scripted post's leash, inside a
 * station's safe zone, docked) comes back to the fight once that clears. One that ran for low hull keeps running, and
 * a patrol keeps its own rule (back only once you have fired on it). Before the fix the return needed `def.patrol`, so
 * a scripted boss (the Breaker, the Crownbreaker, the Comet Maw...) left in flee after a leash return never fired again.
 */
const content = bundledContent();
const IDLE = { thrust: { x: 0, y: 0 }, brake: true };
const SECOND = 30;
const dockSector = content.sectors.get('sector.anchor.dock-nine')!;
const dock = dockSector.stations[0]!;
const safeRadius = dockSector.threat!.safeRadius;

/** Shots this hostile has in the air now. */
const shotsFrom = (s: GameState, id: string): number => s.systems.shots.filter((x) => x.from === id).length;

/** Step until the hostile has fired (a shot in the air, a ram or a hit on you), or the time runs out. */
function untilFires(start: GameState, id: string, ticks: number, events: GameEvent[]): { state: GameState; fired: boolean } {
  let s = start;
  for (let i = 0; i < ticks && s.encounter.enemy?.id === id; i++) {
    const out = stepWorld(content, s, IDLE);
    s = out.state;
    events.push(...out.events);
    if (shotsFrom(s, id) > 0 || out.events.some((e) => e.type === 'ShipHit' || e.type === 'RamHit' || (e.type === 'MissileLaunched' && 'from' in e && e.from === id))) return { state: s, fired: true };
  }
  return { state: s, fired: false };
}

/**
 * The pilot leading an engaged scripted boss west, close behind it (a kiting fight), to just past its leash: the boss is
 * put 200 behind the pilot (the Jackal outruns the Breaker, which would otherwise be left far behind and leave at once).
 */
function leadPastLeash(state: GameState): GameState {
  const e = state.encounter.enemy!;
  const x = POST.x - POST.radius - LEASH_MARGIN - 50;
  const s = { ...state, ship: { ...state.ship, x, y: POST.y, vx: -40, vy: 0 }, encounter: { ...state.encounter, enemy: { ...e, x: x + 200, y: POST.y } } };
  return steps(content, s, IDLE, 1);
}

/** A pilot past onboarding in the Dock Nine sector with one hostile of this kind beside it. */
function withHostile(def: string, ship: { x: number; y: number }, enemy: Partial<EnemyState>): GameState {
  const base = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const d = content.enemies.get(def)!;
  const e: EnemyState = { id: 'enemy.instance.7', def, x: ship.x + 150, y: ship.y, heading: 0, hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'approach', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, ...enemy };
  return { ...base, ship: { ...base.ship, x: ship.x, y: ship.y, vx: 0, vy: 0 }, target: e.id, encounter: { ...base.encounter, enemy: e, nextEnemy: 8, nextSpawnTick: null } };
}

describe('flee and return (M7-COMBAT-FIXES)', () => {
  it('a scripted boss led past its leash breaks off, and when you come back inside its post before it leaves it fights again', () => {
    let s = armedPilot(content, 'jackal');
    s = { ...s, ship: { ...s.ship, x: POST.x - 400 } };
    s = steps(content, s, IDLE, 1);
    const boss = s.encounter.enemy!;
    expect(boss.encounter).toBe(POST.id);
    // Lead it west, close behind, until the pilot is past the leash: it breaks off.
    s = leadPastLeash(s);
    expect(s.encounter.enemy).toMatchObject({ id: boss.id, mode: 'flee' });
    expect(Math.hypot(s.ship.x - POST.x, s.ship.y - POST.y)).toBeGreaterThan(POST.radius + LEASH_MARGIN);
    // Back inside its post, near it, before it has gone (it leaves 460 from you).
    const fled = s.encounter.enemy!;
    const back = { x: POST.x - POST.radius + 50, y: POST.y };
    expect(Math.hypot(fled.x - back.x, fled.y - back.y)).toBeLessThan(440);
    s = { ...s, ship: { ...s.ship, ...back, vx: 0, vy: 0 } };
    s = steps(content, s, IDLE, 1);
    expect(s.encounter.enemy).toMatchObject({ id: boss.id });
    expect(s.encounter.enemy!.mode).not.toBe('flee');
    // A save taken now loads into the same fight (the return is derived, nothing new is saved).
    const loaded = decodeSave(encodeSave(s, 4, 0), content);
    expect(loaded.ok && loaded.value.state).toEqual(s);
    // And it opens fire again, with its telegraphs: it does not just drift.
    const events: GameEvent[] = [];
    const r = untilFires(s, boss.id, 30 * SECOND, events);
    expect(r.fired).toBe(true);
    expect(events.some((e) => e.type === 'EnemyLeft')).toBe(false);
  });

  it('a raider that broke off at the station safe zone comes back when you fly out of it', () => {
    // Inside Dock Nine's safe zone with a raider beside it: it turns away.
    let s = withHostile('enemy.red-wake.skirmisher', { x: dock.x, y: dock.y + safeRadius - 60 }, { mode: 'attack' });
    s = steps(content, s, IDLE, 1);
    expect(s.encounter.enemy!.mode).toBe('flee');
    // Out of the zone before it has gone: it comes back to the fight.
    const e = s.encounter.enemy!;
    s = { ...s, ship: { ...s.ship, x: dock.x, y: dock.y + safeRadius + 80, vx: 0, vy: 0 }, encounter: { ...s.encounter, enemy: { ...e, x: dock.x + 120, y: dock.y + safeRadius + 140 } } };
    s = steps(content, s, IDLE, 1);
    expect(s.encounter.enemy!.mode).not.toBe('flee');
  });

  it('a raider that broke off while you were docked comes back after you undock, if it is still near', () => {
    let s = withHostile('enemy.red-wake.skirmisher', { x: dock.x, y: dock.y + 100 }, { mode: 'attack' });
    s = must(content, must(content, s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    s = steps(content, s, IDLE, 1);
    expect(s.encounter.enemy!.mode).toBe('flee');
    // Undocked and moved out past the safe zone with it still near (as if it had lingered).
    s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    const e = s.encounter.enemy!;
    s = { ...s, ship: { ...s.ship, x: dock.x, y: dock.y + safeRadius + 80, vx: 0, vy: 0 }, encounter: { ...s.encounter, enemy: { ...e, x: dock.x + 150, y: dock.y + safeRadius + 120 } } };
    s = steps(content, s, IDLE, 1);
    expect(s.encounter.enemy!.mode).not.toBe('flee');
  });

  it('a raider running on low hull keeps running even once you are out in the open', () => {
    const d = content.enemies.get('enemy.red-wake.skirmisher')!;
    expect(d.fleeBelowPercent).toBeGreaterThan(0);
    const low = Math.floor((d.hull * 1000 * (d.fleeBelowPercent - 5)) / 100);
    let s = withHostile('enemy.red-wake.skirmisher', { x: dock.x, y: dock.y + safeRadius + 200 }, { mode: 'flee', hull: low, shield: 0 });
    const events: GameEvent[] = [];
    for (let i = 0; i < 20 * SECOND && s.encounter.enemy !== null; i++) {
      const out = stepWorld(content, s, IDLE);
      s = out.state;
      events.push(...out.events);
      if (s.encounter.enemy !== null) expect(s.encounter.enemy.mode).toBe('flee');
    }
    expect(events).toContainEqual(expect.objectContaining({ type: 'EnemyLeft', reason: 'fled' }));
  });

  it('a patrol that hailed and moved on stays gone; one you have fired on comes back once you leave the safe zone', () => {
    const patrol = 'enemy.helix.patrol-corvette';
    expect(content.enemies.get(patrol)!.patrol).not.toBeNull();
    const at = { x: dock.x, y: dock.y + safeRadius + 200 };
    // Not provoked, standing neutral: it is moving on, and stays moving on.
    let s = withHostile(patrol, at, { mode: 'flee' });
    s = steps(content, s, IDLE, 5);
    expect(s.encounter.enemy!.mode).toBe('flee');
    // Provoked (you have hit it), out in the open: it comes back for you.
    s = withHostile(patrol, at, { mode: 'flee', lastHitTick: 1, provokedTick: 1 });
    s = steps(content, s, IDLE, 1);
    expect(s.encounter.enemy!.mode).not.toBe('flee');
  });

  it('is deterministic: the same leash return twice gives the same state', () => {
    const start = armedPilot(content, 'jackal');
    const run = (): GameState => {
      let s = { ...start, ship: { ...start.ship, x: POST.x - 400 } };
      s = steps(content, s, IDLE, 1);
      s = leadPastLeash(s);
      s = { ...s, ship: { ...s.ship, x: POST.x - POST.radius + 50, y: POST.y, vx: 0, vy: 0 } };
      return steps(content, s, IDLE, 10 * SECOND);
    };
    expect(run()).toEqual(run());
  });
});
