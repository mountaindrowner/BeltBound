import { describe, expect, it } from 'vitest';
import { missileButton } from '../../src/application/ability-views.ts';
import { gunneryView, withHandsOnFire, FIRE_MODE_WORDS } from '../../src/application/aim-views.ts';
import { checksum, decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectHud, type TargetView } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { autoFireHostile, handsOnHostile, HANDS_ON_GROUPS, TURRET_FOLLOW_TICKS, turretsFollow, type WeaponGroup } from '../../src/domain/aim.ts';
import { MISSILE_REFUSALS, missileSalvo } from '../../src/domain/combat.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import type { FireModes } from '../../src/domain/fire-modes.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { keptRacks, RACK_STOCK, racksProblem, rackLeft, rackNextTick, rackOf, REARM_TICKS, spendRack } from '../../src/domain/missile-racks.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { NO_PILOT_FIRE, type EnemyState, type GameEvent, type GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { lessonCondition } from '../../src/domain/tutorial.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, must, openWorld, withoutEndgameRecord, withoutHostileFlight } from './helpers.ts';

/**
 * Hands-on combat (M7-COMBAT-HANDSON; owner, 2026-12-09: "the game is too much auto fire ... main guns should be able to
 * be fired, so I'm the one firing them"). Under Hands-on (a non-null aim) the turrets (Auto guns) wait for the pilot's
 * own shot and follow it for 4 s; MISSILE launches a salvo from racks with a magazine of 12 and a reload of their own
 * cadence, refilled on docking; all of it in the domain, deterministic and saved.
 */

const content = bundledContent();
const SHALE = 'sector.anchor.shale-belt';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const AC = 'module.weapon.autocannon-mk1';
const MSL = 'module.weapon.missile-rack-mk1';
const BURRO = 'hull.union.burro'; // weapon-1 and weapon-2 turrets
const WASP = 'hull.helix.wasp'; // weapon-1 fixed, -2 port, -3 starboard, -4 and -5 turrets
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const SECOND = 30;

function pilot(c: Content, hull: string, fit: Readonly<Record<string, string>>, fireModes: FireModes = {}): GameState {
  let s = must(c, openWorld(createNewGame(c)), { type: 'SkipTutorial' });
  s = enterSector(c, s, SHALE, -1500, 1350, 0, []);
  const modules: Record<string, string> = {};
  const slots: Record<string, string> = {};
  Object.entries(fit).forEach(([slot, m], i) => {
    modules[`module-instance.${400 + i}`] = m;
    slots[slot] = `module-instance.${400 + i}`;
  });
  s = { ...s, hullId: hull, modules: { ...s.modules, ...modules }, fit: slots, fitVersion: s.fitVersion + 1, fireModes, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(c, s);
  return { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

/** A skirmisher `dx, dy` from the ship, shield down; its guns out unless `over` says otherwise. */
function withHostile(s: GameState, dx: number, dy: number, over: Partial<EnemyState> = {}): GameState {
  const d = content.enemies.get(SKIRMISHER)!;
  const enemy: EnemyState = { id: 'enemy.instance.60', def: SKIRMISHER, x: s.ship.x + dx, y: s.ship.y + dy, heading: 0, hull: d.hull * 1000, shield: 0, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, ...over };
  return { ...s, encounter: { ...s.encounter, enemy, nextEnemy: 61 } };
}

/** Steps with the hostile pinned in place (its rhythm runs), so the geometry holds. */
function run(s: GameState, ticks: number, input: (x: GameState) => FlightInput): { state: GameState; events: GameEvent[] } {
  let x = s;
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    const before = x.encounter.enemy;
    const out = stepWorld(content, x, input(x));
    x = out.state;
    if (before !== null && x.encounter.enemy !== null) x = { ...x, encounter: { ...x.encounter, enemy: { ...x.encounter.enemy, x: before.x, y: before.y } } };
    events.push(...out.events);
  }
  return { state: x, events };
}

const aimAt = (x: number, y: number, held: readonly WeaponGroup[]): FlightInput => ({ ...HOLD, aim: { x, y, held } });
/** Shots by one gun (fired from tick `since` on: M7-COMBAT-PROJECTILES, a shot reports when it lands, stamped with the tick it left). */
const shotsBy = (events: readonly GameEvent[], gun: number, since = 0): number => events.filter((e) => (e.type === 'ShotLanded' || e.type === 'ShotMissed') && e.shooter === 'player' && e.gun === gun && e.tick >= since).length;
const selected = (s: GameState): GameState => ({ ...s, target: s.encounter.enemy!.id });
const launches = (events: readonly GameEvent[]): GameEvent[] => events.filter((e) => e.type === 'MissileLaunched' && e.from === 'player');

describe('hands-on: the turrets follow the pilot (src/domain/aim.ts)', () => {
  it('stay silent while a hostile shoots at you, join the moment you fire, and stop 4 s after you stop', () => {
    expect(TURRET_FOLLOW_TICKS).toBe(4 * SECOND);
    // A live raider off the starboard beam, mid-rhythm: it fires on you and becomes your target by the auto-target rule.
    // The pilot's gun is the main gun on top (M7-MAIN-GUNS: Manual by default), the turret an Auto gun.
    const s = withHostile(pilot(content, WASP, { 'main-1': AC, 'weapon-4': AC }), 150, 0, { cycle: 21 });
    const guns = shipStats(content, s).weapons.map((w) => w.slot);
    const right = guns.indexOf('main-1');
    const turret = guns.indexOf('weapon-4');
    const e = s.encounter.enemy!;
    const attacked = run(s, 3 * SECOND, () => aimAt(e.x, e.y, []));
    expect(attacked.events.some((x) => x.type === 'ShipHit' || (x.type === 'ShotMissed' && x.shooter !== 'player'))).toBe(true);
    expect(attacked.state.target).toBe(e.id);
    expect(shotsBy(attacked.events, turret)).toBe(0);
    expect(shotsBy(attacked.events, right)).toBe(0);
    // You hold the main gun on it for 1 s: it fires, and the turret joins from the next tick.
    const fired = run(attacked.state, SECOND, () => aimAt(e.x, e.y, ['centre']));
    expect(shotsBy(fired.events, right)).toBeGreaterThan(0);
    expect(shotsBy(fired.events, turret)).toBeGreaterThan(0);
    expect(fired.state.systems.pilotFire.enemy).toBe(e.id);
    // You let go: the turret keeps at it for 4 s, then holds.
    const lastShot = fired.state.systems.pilotFire.tick;
    const after = run(fired.state, 6 * SECOND, () => aimAt(e.x, e.y, []));
    const turretTicks = after.events.filter((x) => (x.type === 'ShotLanded' || x.type === 'ShotMissed') && x.shooter === 'player' && x.gun === turret).map((x) => (x as { tick: number }).tick);
    expect(turretTicks.length).toBeGreaterThan(0);
    expect(Math.max(...turretTicks)).toBeLessThanOrEqual(lastShot + TURRET_FOLLOW_TICKS);
    expect(Math.max(...turretTicks)).toBeGreaterThan(lastShot + TURRET_FOLLOW_TICKS - 2 * SECOND);
    expect(shotsBy(after.events, right, fired.state.tick + 1)).toBe(0);
    expect(turretsFollow(after.state, e.id)).toBe(false);
    assertInvariants(content, after.state);
  });

  it('a turret-only ship opens up when you hold a gun group on the hostile, which it selects', () => {
    const s = withHostile(pilot(content, BURRO, { 'weapon-1': AC, 'weapon-2': AC }), 0, -150);
    const e = s.encounter.enemy!;
    expect(shotsBy(run(s, 2 * SECOND, () => aimAt(e.x, e.y, [])).events, 0)).toBe(0);
    const out = run(s, 2 * SECOND, () => aimAt(e.x, e.y, [...HANDS_ON_GROUPS]));
    expect(out.state.target).toBe(e.id);
    expect(shotsBy(out.events, 0) + shotsBy(out.events, 1)).toBeGreaterThan(0);
    // Held into open space, nothing is cued.
    const space = run(s, SECOND, (x) => aimAt(x.ship.x - 300, x.ship.y + 300, [...HANDS_ON_GROUPS]));
    expect(space.state.systems.pilotFire).toEqual(NO_PILOT_FIRE);
  });

  it('a new target (or none) ends the follow; the hold-fire rules still hold', () => {
    const s = selected(withHostile(pilot(content, WASP, { 'weapon-3': AC, 'weapon-4': AC }), 150, 0));
    const e = s.encounter.enemy!;
    const cued = run(s, 10, () => aimAt(e.x, e.y, ['right'])).state;
    expect(autoFireHostile(content, cued)?.id).toBe(e.id);
    const r = applyCommand(content, cued, cmd({ type: 'SelectTarget', target: null }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.state.systems.pilotFire).toEqual(NO_PILOT_FIRE);
    expect(autoFireHostile(content, { ...r.value.state, target: e.id })).toBeNull();
    // A knocked-out prize and a docked ship: held, cue or not.
    expect(autoFireHostile(content, { ...cued, encounter: { ...cued.encounter, enemy: { ...cued.encounter.enemy!, disabledUntilTick: cued.tick + 999 } } })).toBeNull();
    expect(autoFireHostile(content, { ...cued, dockedAt: 'station.x' })).toBeNull();
  });

  it('the hands-on pick: the selected hostile, else the nearest one fighting you within 700, else none', () => {
    const s = withHostile(pilot(content, WASP, { 'weapon-3': AC }), 300, 0);
    expect(handsOnHostile(content, s)?.id).toBe('enemy.instance.60');
    expect(handsOnHostile(content, withHostile(s, 900, 0))).toBeNull();
    expect(handsOnHostile(content, withHostile(s, 300, 0, { mode: 'flee' }))).toBeNull();
    expect(handsOnHostile(content, { ...withHostile(s, 900, 0), target: 'enemy.instance.60' })?.id).toBe('enemy.instance.60');
  });

  it('is deterministic', () => {
    const s = withHostile(pilot(content, WASP, { 'weapon-3': AC, 'weapon-4': AC, 'weapon-5': MSL }), 150, 0, { cycle: 21 });
    const input = (x: GameState): FlightInput => aimAt(s.encounter.enemy!.x, s.encounter.enemy!.y, x.tick % 40 < 15 ? ['right'] : []);
    expect(run(s, 4 * SECOND, input)).toEqual(run(s, 4 * SECOND, input));
  });
});

describe('hands-on: MISSILE (src/domain/missile-racks.ts, LaunchMissiles)', () => {
  const armed = (): GameState => selected(withHostile(pilot(content, WASP, { 'weapon-3': AC, 'weapon-5': MSL }), 150, 0));
  const launch = (s: GameState) => applyCommand(content, s, cmd({ type: 'LaunchMissiles' }));

  it('launches one missile per loaded rack at the target, spends it, starts the reload, heats and cues the turrets', () => {
    const s = armed();
    const r = launch(s);
    if (!r.ok) throw new Error(r.detail);
    const t = r.value.state;
    expect(launches(r.value.events)).toHaveLength(1);
    expect(r.value.events.find((e) => e.type === 'MissileLaunched')).toMatchObject({ target: s.target, gun: 1 });
    expect(t.systems.missiles).toHaveLength(1);
    const reload = content.modules.get(MSL)!.effects.weapon!.cadenceTicks;
    expect(reload).toBe(45);
    expect(t.systems.racks).toEqual({ 'weapon-5': { spent: 1, readyTick: s.tick + reload, rearmTick: s.tick + REARM_TICKS } });
    expect(rackLeft(t.systems.racks, 'weapon-5', t.tick)).toBe(RACK_STOCK - 1);
    expect(t.systems.heat).toBeGreaterThan(s.systems.heat);
    expect(t.systems.pilotFire).toEqual({ enemy: s.target, tick: s.tick });
    // At once again: reloading, nothing changes.
    const again = launch(t);
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.detail).toBe(MISSILE_REFUSALS.reloading);
    // The missile flies and hits.
    const flown = run(t, 2 * SECOND, () => HOLD);
    expect(flown.events.some((e) => e.type === 'MissileHit' && e.target === s.target)).toBe(true);
  });

  it('rebuilds one missile every 2 s while short, firing or not, and never past full', () => {
    expect(REARM_TICKS).toBe(2 * SECOND);
    const racks = { 'weapon-5': { spent: 5, readyTick: 100, rearmTick: 1000 } };
    expect(rackLeft(racks, 'weapon-5', 999)).toBe(RACK_STOCK - 5);
    expect(rackLeft(racks, 'weapon-5', 1000)).toBe(RACK_STOCK - 4);
    expect(rackLeft(racks, 'weapon-5', 1059)).toBe(RACK_STOCK - 4);
    expect(rackLeft(racks, 'weapon-5', 1060)).toBe(RACK_STOCK - 3);
    expect(rackOf(racks, 'weapon-5', 1000 + 4 * REARM_TICKS)).toEqual({ spent: 0, readyTick: 100, rearmTick: 0 });
    expect(rackLeft(racks, 'weapon-5', 1_000_000)).toBe(RACK_STOCK);
    // A launch mid-rebuild keeps the rebuild clock; a launch from full starts it.
    expect(spendRack(racks, 'weapon-5', { cadenceTicks: 45 }, 1100)).toEqual({ 'weapon-5': { spent: 3 + 1, readyTick: 1145, rearmTick: 1120 } });
    expect(spendRack({}, 'weapon-5', { cadenceTicks: 45 }, 50)).toEqual({ 'weapon-5': { spent: 1, readyTick: 95, rearmTick: 110 } });
    expect(rackNextTick({ 'weapon-5': { spent: RACK_STOCK, readyTick: 100, rearmTick: 160 } }, 'weapon-5', 120)).toBe(160);
  });

  it('an empty rack refuses with the rearming line until its next missile is rebuilt, and docking refills it', () => {
    const s0 = armed();
    const s = { ...s0, systems: { ...s0.systems, racks: { 'weapon-5': { spent: RACK_STOCK, readyTick: s0.tick, rearmTick: s0.tick + 60 } } } };
    const empty = launch(s);
    expect(empty.ok).toBe(false);
    if (!empty.ok) {
      expect(empty.code).toBe('empty');
      expect(empty.detail).toBe('Racks empty. Rearming');
    }
    expect(missileButton(content, s, shipStats(content, s))).toMatchObject({ left: 0, enabled: false, blockedBy: 'empty', wait: 2 });
    const later = { ...s, tick: s.tick + 60 };
    const r = launch(later);
    if (!r.ok) throw new Error(r.detail);
    expect(rackLeft(r.value.state.systems.racks, 'weapon-5', later.tick)).toBe(0);
    expect(r.value.state.systems.racks['weapon-5']).toEqual({ spent: RACK_STOCK, readyTick: later.tick + 45, rearmTick: later.tick + REARM_TICKS });
    const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
    const here = enterSector(content, s, 'sector.anchor.dock-nine', dock.x, dock.y, 0, []);
    const docked = must(content, must(content, { ...here, encounter: { ...here.encounter, enemy: null, wing: [] }, target: null }, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    expect(docked.systems.racks).toEqual({});
    expect(rackLeft(docked.systems.racks, 'weapon-5', docked.tick)).toBe(RACK_STOCK);
  });

  it('refuses with a reason and leaves the state untouched: docked, conversation, no rack, overheated, no target, out of range, no arc', () => {
    const s = armed();
    const code = (x: GameState): string | null => {
      const r = launch(x);
      if (r.ok) return null;
      expect(r.detail).toBe(MISSILE_REFUSALS[r.code as keyof typeof MISSILE_REFUSALS]);
      return r.code;
    };
    expect(code({ ...s, dockedAt: 'station.x' })).toBe('docked');
    expect(code(pilot(content, WASP, { 'weapon-3': AC }))).toBe('no-rack');
    expect(code({ ...s, systems: { ...s.systems, overheatedTick: s.tick } })).toBe('overheated');
    expect(code({ ...s, target: null, encounter: { ...s.encounter, enemy: null } })).toBe('no-target');
    expect(code(selected(withHostile(s, 600, 0)))).toBe('out-of-range');
    // A rack on the starboard mount cannot bear on a hostile off the port beam.
    const side = selected(withHostile(pilot(content, WASP, { 'weapon-3': MSL }), -150, 0));
    expect(code(side)).toBe('no-arc');
    expect(missileSalvo(content, side).blocker).toBe('no-arc');
    const refused = launch({ ...s, dockedAt: 'station.x' });
    expect(refused.ok).toBe(false);
  });

  it('every launch path draws on the same magazine: All automatic with FIRE on bursts a reload apart, then slows to the rebuild', () => {
    const s = selected(withHostile(pilot(content, WASP, { 'weapon-3': AC, 'weapon-5': MSL }), 150, 0));
    const pinned = s.encounter.enemy!;
    // A hostile held as it is (never worn down, knocked out or firing back), so only the magazine paces the racks.
    let x: GameState = { ...s, combat: { ...s.combat, firing: true } };
    const ticks: number[] = [];
    for (let i = 0; i < 90 * SECOND; i++) {
      const o = stepWorld(content, x, HOLD);
      x = { ...o.state, encounter: { ...o.state.encounter, enemy: { ...o.state.encounter.enemy!, x: pinned.x, y: pinned.y, hull: pinned.hull, shield: 0, disable: 0, disabledUntilTick: 0, cycle: 0 } } };
      if (launches(o.events).length > 0) ticks.push(o.state.tick);
      expect(rackLeft(x.systems.racks, 'weapon-5', x.tick)).toBeGreaterThanOrEqual(0);
    }
    const gaps = ticks.slice(1).map((t, i) => t - ticks[i]!);
    // While the magazine lasts (12, plus what is rebuilt meanwhile), a reload apart; then one per rebuild.
    const burst = gaps.findIndex((g) => g !== 45);
    expect(burst).toBeGreaterThanOrEqual(RACK_STOCK - 1);
    expect(gaps.slice(burst)).toEqual(gaps.slice(burst).map(() => REARM_TICKS));
    expect(gaps.slice(burst).length).toBeGreaterThan(3);
  });

  it('the button: count, ring, reload and the refusal as its reason; shown only with a rack, in a fight', () => {
    const s = armed();
    const stats = shipStats(content, s);
    expect(missileButton(content, s, stats)).toMatchObject({ left: 12, stock: 12, enabled: true, blockedBy: null, reason: '12 missiles left', charged: 1, wait: 0 });
    const r = launch(s);
    if (!r.ok) throw new Error(r.detail);
    const t = { ...r.value.state, tick: r.value.state.tick + 15 };
    expect(missileButton(content, t, stats)).toMatchObject({ left: 11, enabled: false, blockedBy: 'reloading', reason: 'Reloading', wait: 1 });
    expect(missileButton(content, t, stats)!.charged).toBeCloseTo(15 / 45, 5);
    expect(missileButton(content, pilot(content, WASP, { 'weapon-5': MSL }), stats)).toBeNull();
    expect(selectHud(content, s).missile).not.toBeNull();
    expect(selectHud(content, pilot(content, WASP, { 'weapon-3': AC, 'weapon-4': AC })).missile).toBeNull();
    for (const w of [...Object.values(MISSILE_REFUSALS), ...Object.values(FIRE_MODE_WORDS)]) expect(w).not.toMatch(/—/);
  });
});

describe('hands-on: the HUD and the lesson', () => {
  it('FIRE on a touch screen is held, says the turrets follow, and lights while held; the button shows who fires', () => {
    const card = { action: { kind: 'attack', label: 'FIRE', enabled: true, reason: 'In range' } } as unknown as TargetView;
    expect(withHandsOnFire(card)?.action).toMatchObject({ kind: 'attack', label: 'FIRE', reason: FIRE_MODE_WORDS.holdReason });
    expect(withHandsOnFire(card, 1, true)?.action).toMatchObject({ kind: 'cease', label: 'FIRE', reason: FIRE_MODE_WORDS.holdReasonTurrets });
    // The main gun is the pilot's (Manual); the nose, side and turret guns are Auto (M7-MAIN-GUNS).
    const s = selected(withHostile(pilot(content, WASP, { 'weapon-2': AC, 'weapon-3': AC, 'weapon-4': AC, 'main-1': AC }), 150, 0));
    const e = s.encounter.enemy!;
    expect(gunneryView(content, s, { x: e.x, y: e.y, held: [] })).toEqual({ main: 0, mainTotal: 1, turrets: 'waiting' });
    const held = { x: e.x, y: e.y, held: [...HANDS_ON_GROUPS] };
    const after = run(s, 5, () => ({ ...HOLD, aim: held })).state;
    expect(gunneryView(content, after, held)).toEqual({ main: 1, mainTotal: 1, turrets: 'firing' });
  });

  it('the raider lesson counts a hands-on shot as firing (no FIRE toggle under Hands-on)', () => {
    const s = selected(withHostile(pilot(content, WASP, { 'weapon-3': AC }), 150, 0));
    const out = run(s, SECOND, (x) => aimAt(x.encounter.enemy!.x, x.encounter.enemy!.y, ['right']));
    expect(out.state.combat.firing).toBe(false);
    expect(lessonCondition(content, out.state, 'fired', out.events)).toBe(true);
    expect(lessonCondition(content, s, 'fired', [])).toBe(false);
  });
});

describe('hands-on: saves (required from schema 32)', () => {
  // With `version`, the payload is sealed as a save of that schema (31: written before the bump to 32).
  const reseal = (state: GameState, edit: (payload: Record<string, unknown>) => void, version?: number): string => {
    const envelope = JSON.parse(encodeSave(state, 1, 0, content)) as { payload: string; schemaVersion: number };
    const payload = JSON.parse(envelope.payload) as Record<string, unknown>;
    edit(payload);
    if (version !== undefined) payload['schemaVersion'] = version;
    // Sealed as an older schema: the volley (schema 33) was not written yet.
    if (version !== undefined && version < 33) delete (payload['systems'] as Record<string, unknown>)['volley'];
    if (version !== undefined && version < 35) delete (payload['systems'] as Record<string, unknown>)['cradle'];
    // Sealed as an older schema: the hostiles' flight state (schema 36) was not written yet.
    if (version !== undefined && version < 36) withoutHostileFlight(payload);
    if (version !== undefined && version < 37) {
      delete (payload['systems'] as Record<string, unknown>)['shots'];
      delete (payload['systems'] as Record<string, unknown>)['nextShot'];
    }
    // The allied wing (schema 38) was not written yet either.
    if (version !== undefined && version < 38) delete payload['alliedWing'];
    // The endgame record (schema 39) was not written yet either.
    if (version !== undefined && version < 39) withoutEndgameRecord(payload);
    const text = JSON.stringify(payload);
    return JSON.stringify({ ...envelope, schemaVersion: version ?? envelope.schemaVersion, payload: text, checksum: checksum(text) });
  };
  const systemsOf = (p: Record<string, unknown>): Record<string, unknown> => p['systems'] as Record<string, unknown>;

  it('round-trips the racks and the turrets\' cue; a v31 save written before them migrates full, loaded and waiting', () => {
    const s0 = selected(withHostile(pilot(content, WASP, { 'weapon-3': AC, 'weapon-5': MSL }), 150, 0));
    const r = applyCommand(content, s0, cmd({ type: 'LaunchMissiles' }));
    if (!r.ok) throw new Error(r.detail);
    const s = r.value.state;
    const d = decodeSave(encodeSave(s, 1, 0, content), content);
    if (!d.ok) throw new Error(d.detail);
    expect(d.value.state.systems.racks).toEqual(s.systems.racks);
    expect(d.value.state.systems.pilotFire).toEqual(s.systems.pilotFire);
    const without = (p: Record<string, unknown>): void => { delete systemsOf(p)['racks']; delete systemsOf(p)['pilotFire']; };
    const old = decodeSave(reseal(s, without, 31), content);
    if (!old.ok) throw new Error(old.detail);
    expect(old.value.state.schemaVersion).toBe(39);
    expect(old.value.state.systems.racks).toEqual({});
    expect(old.value.state.systems.pilotFire).toEqual(NO_PILOT_FIRE);
    assertInvariants(content, old.value.state);
    // From schema 32 both are required: a v32 save without them is refused.
    expect(decodeSave(reseal(s, without), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(reseal(s, (p) => { delete systemsOf(p)['racks']; }), content).ok).toBe(false);
    expect(decodeSave(reseal(s, (p) => { delete systemsOf(p)['pilotFire']; }), content).ok).toBe(false);
    // A rack on a slot the ship has not is dropped (as fire modes are).
    const stray = decodeSave(reseal(s, (p) => { systemsOf(p)['racks'] = { 'weapon-5': { spent: 2, readyTick: 0, rearmTick: 0 }, 'weapon-77': { spent: 1, readyTick: 0, rearmTick: 0 } }; }), content);
    if (!stray.ok) throw new Error(stray.detail);
    expect(stray.value.state.systems.racks).toEqual({ 'weapon-5': { spent: 2, readyTick: 0, rearmTick: 0 } });
  });

  it('refuses a bad rack or cue', () => {
    const s = selected(withHostile(pilot(content, WASP, { 'weapon-5': MSL }), 150, 0));
    const ok = { spent: 1, readyTick: 0, rearmTick: 0 };
    for (const bad of [{ 'weapon-5': { ...ok, spent: 13 } }, { 'weapon-5': { ...ok, spent: -1 } }, { 'weapon-5': { ...ok, spent: 1.5 } }, { 'weapon-5': { ...ok, readyTick: s.tick + 99_999 } }, { 'weapon-5': { ...ok, rearmTick: s.tick + REARM_TICKS + 1 } }, { 'weapon-5': { spent: 1, readyTick: 0 } }, { 'weapon-5': { ...ok, extra: 1 } }, ['x'], 'full', null]) {
      expect(decodeSave(reseal(s, (p) => { systemsOf(p)['racks'] = bad; }), content).ok).toBe(false);
    }
    for (const bad of [{ enemy: 'e', tick: s.tick + 10 }, { enemy: 5, tick: 0 }, { tick: 0 }, null]) {
      expect(decodeSave(reseal(s, (p) => { systemsOf(p)['pilotFire'] = bad; }), content).ok).toBe(false);
    }
    expect(racksProblem(content, s, { 'weapon-5': { spent: 3, readyTick: s.tick, rearmTick: s.tick + REARM_TICKS } }, s.tick)).toBeNull();
    expect(racksProblem(content, s, { 'weapon-5': { spent: 3, readyTick: s.tick, rearmTick: s.tick + REARM_TICKS + 1 } }, s.tick)).toMatch(/bad rebuild/);
    expect(racksProblem(content, s, { 'mining-1': { spent: 3, readyTick: 0, rearmTick: 0 } }, s.tick)).toMatch(/no weapon slot/);
    expect(keptRacks(content, s, undefined)).toEqual({});
  });
});
