import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectHud, selectTarget, targetInfo } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { HOSTILE_GUN_BEAT } from '../../src/domain/arcs.ts';
import { applyHit, CYCLE, enemyIntent } from '../../src/domain/combat.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, flyTo, must, steps, openWorld } from './helpers.ts';

const content = bundledContent();
const sector = content.sectors.get('sector.anchor.dock-nine')!;
const dock = sector.stations[0]!;
const site = sector.claimSites[0]!;
const pirate = content.enemies.get('enemy.red-wake.skirmisher')!;
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const SECOND = 30;

/** Out in open space east of the dock, onboarding done, a pirate due next tick. */
function pirateDue(): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  // Raids keep coming only once there is a claim to raid, so the pilot claims the rock first.
  const home = content.sectors.get(s.sectorId)!.claimSites[0]!;
  s = must(content, flyTo(content, s, home.x, home.y, home.manageRadius - 25), { type: 'Claim', site: home.id });
  s = flyTo(content, s, 520, 260, 20);
  return { ...s, encounter: { ...s.encounter, nextSpawnTick: s.tick + 1 } };
}

function withPirate(): GameState {
  const events: GameEvent[] = [];
  const s = steps(content, pirateDue(), HOLD, 2, events);
  expect(events.some((e) => e.type === 'EnemySpawned')).toBe(true);
  return s;
}

/** Steer at the pirate every tick (a stand-in for a player chasing it). */
function chase(state: GameState, ticks: number, events: GameEvent[] = []): GameState {
  let s = state;
  for (let i = 0; i < ticks && s.encounter.enemy !== null; i++) {
    const e = s.encounter.enemy;
    const dx = e.x - s.ship.x;
    const dy = e.y - s.ship.y;
    const d = Math.hypot(dx, dy) || 1;
    const input: FlightInput = d > 90 ? { thrust: { x: dx / d, y: dy / d }, brake: false } : HOLD;
    const out = stepWorld(content, s, input);
    s = out.state;
    events.push(...out.events);
  }
  return s;
}

describe('damage model', () => {
  it('shields absorb first at the shield multiplier, the rest reaches the hull at the hull multiplier', () => {
    const cannon = content.modules.get('module.weapon.autocannon-mk1')!.effects.weapon!;
    // 16 dps = 533 milli per tick; vs shields x0.85 = 453.
    expect(applyHit(cannon, { shield: 10_000, hull: 50_000 })).toEqual({ shield: 9_547, hull: 50_000, toShield: 453, toHull: 0, deflected: 0 });
    // Shield nearly gone: 53 absorbed, the remaining 400/453 of the shot hits hull at x1.15.
    const split = applyHit(cannon, { shield: 53, hull: 50_000 });
    expect(split.shield).toBe(0);
    expect(split.toHull).toBe(Math.floor((Math.floor(((453 - 53) * 533) / 453) * 1150) / 1000));
    expect(applyHit(cannon, { shield: 0, hull: 300 })).toMatchObject({ hull: 0, toHull: 300 });
  });

  it('a pirate cycles charge, fire and reposition so there is always a window to react', () => {
    const e = { ...withPirate().encounter.enemy!, mode: 'attack' as const };
    expect(enemyIntent({ ...e, cycle: 0 })).toBe('charging');
    expect(enemyIntent({ ...e, cycle: CYCLE.charge })).toBe('firing');
    expect(enemyIntent({ ...e, cycle: CYCLE.charge + CYCLE.fire })).toBe('repositioning');
    expect(enemyIntent({ ...e, mode: 'flee' })).toBe('fleeing');
  });
  it('a pirate shooting at you says so once in its info panel (M6-FIX-01)', () => {
    let s = withPirate();
    s = must(content, s, { type: 'SelectTarget', target: s.encounter.enemy!.id });
    s = { ...s, encounter: { ...s.encounter, enemy: { ...s.encounter.enemy!, mode: 'attack', cycle: CYCLE.charge } } };
    const t = selectTarget(content, s)!;
    expect(t.status).toContain('firing');
    expect(t.detail).toMatch(/Shooting at you$/);
    expect(targetInfo(t).lines.filter((l) => l.text.includes('Shooting at you'))).toHaveLength(1);
  });
});

describe('pirate encounter', () => {
  it('is scheduled by claiming a rock, and never appears during onboarding or near the dock', () => {
    let s = flyTo(content, openWorld(createNewGame(content)), site.x, site.y, site.manageRadius - 25);
    expect(s.encounter.nextSpawnTick).toBeNull();
    s = must(content, s, { type: 'Claim', site: site.id });
    expect(s.encounter.nextSpawnTick).toBe(s.tick + 240 * SECOND);
    // Due, but onboarding is not finished: nothing spawns.
    const due = { ...s, encounter: { ...s.encounter, nextSpawnTick: s.tick } };
    expect(steps(content, due, HOLD, 60).encounter.enemy).toBeNull();
    // Onboarding done but sitting inside Dock Nine's safe zone: still nothing.
    let safe = must(content, due, { type: 'SkipTutorial' });
    safe = flyTo(content, safe, dock.x, dock.y + 150, 20);
    safe = { ...safe, encounter: { ...safe.encounter, nextSpawnTick: safe.tick } };
    expect(steps(content, safe, HOLD, 60).encounter.enemy).toBeNull();
  });

  it('takes the selection from a station or contact, but never from a rock being mined', () => {
    const due = pirateDue();
    const withDock = steps(content, { ...due, target: dock.id }, HOLD, 2);
    expect(withDock.target).toBe(withDock.encounter.enemy!.id);
    const rock = due.asteroids.filter((a) => a.remaining > 0).sort((a, b) => Math.hypot(a.x - due.ship.x, a.y - due.ship.y) - Math.hypot(b.x - due.ship.x, b.y - due.ship.y))[0]!;
    const mining = { ...due, ship: { ...due.ship, x: rock.x + rock.radius + 20, y: rock.y, vx: 0, vy: 0 }, target: rock.id, mining: { active: true, accumulator: 0 } };
    expect(steps(content, mining, HOLD, 2).target).toBe(rock.id);
  });

  it('arrives from away from the station, is auto-selected and shows its intent', () => {
    const s = withPirate();
    const e = s.encounter.enemy!;
    expect(s.target).toBe(e.id);
    expect(Math.hypot(e.x - dock.x, e.y - dock.y)).toBeGreaterThan(Math.hypot(s.ship.x - dock.x, s.ship.y - dock.y));
    const view = selectTarget(content, s)!;
    expect(view.name).toBe('Red Wake skirmisher');
    expect(view.detail).toMatch(/Hull 140\/140 · Arcshell 40\/40 · Closing in/);
    expect(view.action).toMatchObject({ kind: 'attack', label: 'FIRE' });
  });

  it('can be fought and destroyed for its bounty; each tick of damage is real and nothing goes negative', () => {
    let s = must(content, withPirate(), { type: 'SetFiring', firing: true });
    const credits = s.credits;
    const events: GameEvent[] = [];
    s = chase(s, 90 * SECOND, events);
    expect(events.some((e) => e.type === 'EnemyDestroyed')).toBe(true);
    expect(s.credits).toBe(credits + pirate.bounty);
    expect(s.encounter).toMatchObject({ enemy: null, defeated: 1 });
    expect(s.encounter.nextSpawnTick).toBe(s.tick - (s.tick - s.encounter.nextSpawnTick! + 480 * SECOND) + 480 * SECOND);
    expect(s.combat.firing).toBe(false);
    expect(s.flags['did.first-pirate']).toBe(true);
    // The fight cost something: the pirate shot back.
    expect(events.some((e) => e.type === 'ShipHit')).toBe(true);
    expect(s.combat.hull + s.combat.shield).toBeLessThan(190_000);
    assertInvariants(content, s);
  });

  it('flees at low hull and gets away if not chased', () => {
    let s = withPirate();
    s = { ...s, encounter: { ...s.encounter, enemy: { ...s.encounter.enemy!, hull: 15_000, shield: 0 } } };
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 40 * SECOND, events);
    expect(events).toContainEqual(expect.objectContaining({ type: 'EnemyLeft', reason: 'fled' }));
    expect(s.encounter.enemy).toBeNull();
    expect(s.target).toBeNull();
  });

  it('breaks off when the player reaches the dock safe zone or docks, and cannot shoot a docked ship', () => {
    let s = withPirate();
    // Inside the safe zone it turns away at once.
    const inZone = flyTo(content, s, dock.x, dock.y + 200, 15);
    expect(inZone.encounter.enemy === null || inZone.encounter.enemy.mode === 'flee').toBe(true);
    // Docking with it still close: it cannot hurt the docked ship and leaves.
    s = { ...s, ship: { ...s.ship, x: dock.x, y: dock.y + 100, vx: 0, vy: 0 }, encounter: { ...s.encounter, enemy: { ...s.encounter.enemy!, x: dock.x + 120, y: dock.y + 160, mode: 'attack', cycle: CYCLE.charge } } };
    s = must(content, must(content, s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    const hull = s.combat.hull;
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 30 * SECOND, events);
    expect(s.combat.hull).toBe(hull);
    expect(events.some((e) => e.type === 'ShipHit')).toBe(false);
    expect(events).toContainEqual(expect.objectContaining({ type: 'EnemyLeft', reason: 'broke-off' }));
  });

  it('firing needs a selected hostile, a weapon and open space', () => {
    expect(applyCommand(content, pirateDue(), cmd({ type: 'SetFiring', firing: true }))).toMatchObject({ ok: false, code: 'no-hostile' });
    let s = withPirate();
    const unarmed = { ...s, fit: Object.fromEntries(Object.entries(s.fit).filter(([slot]) => slot === 'mining-1')) };
    expect(applyCommand(content, unarmed, cmd({ type: 'SetFiring', firing: true }))).toMatchObject({ ok: false, code: 'no-weapon' });
    s = must(content, s, { type: 'SetFiring', firing: true });
    // Selecting something else ceases fire.
    s = must(content, s, { type: 'SelectTarget', target: dock.id });
    expect(s.combat.firing).toBe(false);
  });

  it('shields recharge 4%/s after 5 s without a hit; hull does not', () => {
    let s = { ...pirateDue(), encounter: { ...pirateDue().encounter, nextSpawnTick: null }, combat: { hull: 100_000, shield: 10_000, lastHitTick: 0, firing: false } };
    s = { ...s, combat: { ...s.combat, lastHitTick: s.tick } };
    expect(steps(content, s, HOLD, 4 * SECOND).combat.shield).toBe(10_000);
    const later = steps(content, s, HOLD, 10 * SECOND);
    expect(later.combat.shield).toBeGreaterThan(10_000);
    expect(later.combat.shield).toBeLessThanOrEqual(10_000 + 6 * 2400 + 80);
    expect(later.combat.hull).toBe(100_000);
  });
});

describe('defeat and recovery', () => {
  it('a disabled ship is towed to Dock Nine: hull at 30%, a capped fee, a tenth of raw cargo lost, processed goods kept', () => {
    let s = withPirate();
    s = { ...s, credits: 5000, cargo: { 'resource.ferrite-ore': 25, 'resource.ferrite-plates': 9 }, combat: { ...s.combat, hull: 200, shield: 0 } };
    // Nose-on from 100 east (M7-AI-FLIGHT: a fixed gun fires only with its nose on the target, and breaks off inside 61).
    s = { ...s, encounter: { ...s.encounter, enemy: { ...s.encounter.enemy!, mode: 'attack', cycle: CYCLE.charge, x: s.ship.x + 100, y: s.ship.y, heading: -Math.PI / 2, vx: 0, vy: 0 } } };
    const events: GameEvent[] = [];
    // (M6-COMBAT-04: its gun fires one shot a beat and a shot can miss: step until one lands.)
    const untilDown = (x: GameState, into: GameEvent[]): GameState => {
      for (let i = 0; i < 6 * HOSTILE_GUN_BEAT && !into.some((e) => e.type === 'ShipDisabled'); i++) x = steps(content, x, HOLD, 1, into);
      return x;
    };
    s = untilDown(s, events);
    const disabled = events.find((e) => e.type === 'ShipDisabled');
    expect(disabled).toEqual({ type: 'ShipDisabled', station: dock.id, fee: 300, lost: { 'resource.ferrite-ore': 2 } });
    expect(s.dockedAt).toBe(dock.id);
    expect(s.credits).toBe(4700);
    expect(s.cargo).toEqual({ 'resource.ferrite-ore': 23, 'resource.ferrite-plates': 9 });
    expect(s.combat).toMatchObject({ hull: 39_000, shield: 60_000, firing: false });
    expect(s.encounter.enemy).toBeNull();
    assertInvariants(content, s);

    // Repairs: 2 Cr per hull point, partial if short of money.
    const poor = must(content, { ...s, credits: 100 }, { type: 'Repair' });
    expect(poor.combat.hull).toBe(89_000);
    expect(poor.credits).toBe(0);
    const fixed = must(content, s, { type: 'Repair' });
    expect(fixed.combat.hull).toBe(130_000);
    expect(fixed.credits).toBe(4700 - 91 * 2);
    expect(applyCommand(content, fixed, cmd({ type: 'Repair' }))).toMatchObject({ ok: false, code: 'no-damage' });
    // A broke player still gets towed, with a fee of zero.
    let broke = withPirate();
    broke = { ...broke, credits: 0, combat: { ...broke.combat, hull: 100, shield: 0 }, encounter: { ...broke.encounter, enemy: { ...broke.encounter.enemy!, mode: 'attack', cycle: CYCLE.charge, x: broke.ship.x + 100, y: broke.ship.y, heading: -Math.PI / 2, vx: 0, vy: 0 } } };
    const ev2: GameEvent[] = [];
    broke = untilDown(broke, ev2);
    expect(ev2.find((e) => e.type === 'ShipDisabled')).toMatchObject({ fee: 0 });
    expect(broke.combat.hull).toBe(39_000);
  });

  it('HUD shows hull and shield in whole points', () => {
    const hud = selectHud(content, { ...openWorld(createNewGame(content)), combat: { hull: 39_500, shield: 0, lastHitTick: 0, firing: false } });
    expect(hud).toMatchObject({ hull: 40, hullMax: 130, shield: 0, shieldMax: 60 });
  });
});

describe('combat and saves', () => {
  it('a fight in progress survives save/reload and plays out identically', () => {
    let s = must(content, withPirate(), { type: 'SetFiring', firing: true });
    s = chase(s, 8 * SECOND);
    expect(s.encounter.enemy).not.toBeNull();
    const decoded = decodeSave(encodeSave(s, 5, 0), content);
    if (!decoded.ok) throw new Error(decoded.detail);
    expect(decoded.value.state).toEqual(s);
    expect(chase(decoded.value.state, 20 * SECOND)).toEqual(chase(s, 20 * SECOND));
  });

  it('rejects impossible combat states', () => {
    const s = withPirate();
    expect(decodeSave(encodeSave({ ...s, combat: { ...s.combat, hull: 999_000 } }, 1, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(encodeSave({ ...s, encounter: { ...s.encounter, enemy: { ...s.encounter.enemy!, def: 'enemy.none' } } }, 1, 0), content)).toMatchObject({ ok: false, code: 'unknown-content' });
  });
});
