import { describe, expect, it } from 'vitest';
import { chargeView } from '../../src/application/aim-views.ts';
import { pushTesterLog } from '../../src/application/tester-views.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { NO_VOLLEY, type EnemyState, type GameEvent, type GameState, type VolleySide } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { heatPerTick } from '../../src/domain/systems.ts';
import { gunsLive } from '../../src/domain/combat.ts';
import { CHARGE, chargeHeatPerTick, chargeRelease, inBand, releasedVolley, sidesProblem, volleyGuns, volleyRound, volleySides, withCharge, withRefill, withoutCharge } from '../../src/domain/volley.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { cmd, must, openWorld } from './helpers.ts';

/**
 * E. Charge and release (M7-COMBAT-STYLES; paper docs/design/combat-variants-2026-12.md): hold to charge (heat is the
 * meter), let go in the bright band for a full volley from every gun that can bear, early for a lighter one, a tap for
 * a light shot; held past the band the guns lock out. The volley piece (src/domain/volley.ts) is shared with C and D.
 */
const content = bundledContent();
const SHALE = 'sector.anchor.shale-belt';
const WASP = 'hull.helix.wasp';
const KESTREL = 'hull.union.kestrel';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const AC = 'module.weapon.autocannon-mk1';
const STILL: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };

/**
 * A Wasp with an autocannon on each of its fixed (centre), port (left) and starboard (right) mounts, all three set to
 * Manual by the pilot (from M7-MAIN-GUNS those mounts default to Auto and only the main mount is the pilot's), so each
 * side has a gun of its own to charge. `mainOnly`: one autocannon on the main mount, every mode on its default.
 */
function wasp(mainOnly = false): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  const fit = mainOnly ? { 'main-1': 'module-instance.400' } : { 'weapon-1': 'module-instance.400', 'weapon-2': 'module-instance.401', 'weapon-3': 'module-instance.402' };
  const fireModes = mainOnly ? {} : ({ 'weapon-1': 'manual', 'weapon-2': 'manual', 'weapon-3': 'manual' } as const);
  s = { ...s, hullId: WASP, modules: { ...s.modules, 'module-instance.400': AC, 'module-instance.401': AC, 'module-instance.402': AC }, fit, fitVersion: s.fitVersion + 1, fireModes, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

/** A hostile `dy` ahead (north), pinned there, with plenty of hull so nothing dies mid-test. */
function withFoe(s: GameState, dx = 0, dy = -120): GameState {
  const d = content.enemies.get(SKIRMISHER)!;
  const enemy: EnemyState = { id: 'enemy.instance.61', def: SKIRMISHER, x: s.ship.x + dx, y: s.ship.y + dy, heading: Math.PI, hull: d.hull * 1000 * 50, shield: 0, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
  return { ...s, target: enemy.id, encounter: { ...s.encounter, enemy, nextEnemy: 62 } };
}

function fly(s0: GameState, ticks: number): { state: GameState; events: GameEvent[] } {
  let s = s0;
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    const lead = s.encounter.enemy;
    const out = stepWorld(content, s, STILL);
    s = out.state;
    if (lead !== null && s.encounter.enemy !== null) s = { ...s, encounter: { ...s.encounter, enemy: { ...s.encounter.enemy, x: lead.x, y: lead.y, cycle: 0 } } };
    events.push(...out.events);
  }
  return { state: s, events };
}

/** Charge `sides` for `held` ticks, let go at the target, and fly the tick it fires: the hull it took and the events. */
function volley(s0: GameState, held: number, sides: VolleySide[] = ['left', 'right', 'centre']): { state: GameState; events: GameEvent[]; dealt: number } {
  let s = must(content, s0, { type: 'StartCharge', sides });
  s = fly(s, held).state;
  s = must(content, s, { type: 'ReleaseCharge', point: null });
  const before = s.encounter.enemy!.hull + s.encounter.enemy!.shield;
  const out = fly(s, 1);
  // M7-COMBAT-PROJECTILES: the volley's rounds land when they get there; fly on until the last of them has.
  const rounds = new Set(out.state.systems.shots.filter((x) => x.from === 'player' && x.firedTick === out.state.tick).map((x) => x.id));
  let state = out.state;
  const events = [...out.events];
  for (let i = 0; i < 90 && state.systems.shots.some((x) => rounds.has(x.id) && !x.passed); i++) {
    const next = fly(state, 1);
    state = next.state;
    events.push(...next.events);
  }
  // (`state` is the tick after the release, as before; `dealt` counts the rounds once they are all in.)
  return { state: out.state, events, dealt: before - (state.encounter.enemy!.hull + state.encounter.enemy!.shield) };
}

describe('the volley piece (src/domain/volley.ts)', () => {
  it('a release is light up to a tap, early before the band, full in it, and nothing past it', () => {
    expect(CHARGE).toMatchObject({ tapTicks: 6, bandFrom: 27, bandTo: 39, refillTicks: 6 });
    expect(chargeRelease(0)).toMatchObject({ kind: 'light', worthTicks: CHARGE.lightWorth });
    expect(chargeRelease(CHARGE.tapTicks)?.kind).toBe('light');
    expect(chargeRelease(CHARGE.tapTicks + 1)?.kind).toBe('early');
    expect(chargeRelease(CHARGE.bandFrom - 1)?.kind).toBe('early');
    expect(chargeRelease(CHARGE.bandFrom)).toMatchObject({ kind: 'full', strengthPermille: 1000 });
    expect(chargeRelease(CHARGE.bandTo)?.kind).toBe('full');
    expect(chargeRelease(CHARGE.bandTo + 1)).toBeNull();
    for (const bad of [NaN, -1, Infinity]) expect(chargeRelease(bad)).toBeNull();
    // Worth grows with the time held; early is worth less per tick than full.
    const early = chargeRelease(CHARGE.bandFrom - 1)!;
    const full = chargeRelease(CHARGE.bandFrom)!;
    expect(full.worthTicks).toBeGreaterThan(early.worthTicks);
    expect(early.strengthPermille).toBeLessThan(1000);
    expect(inBand(CHARGE.bandFrom)).toBe(true);
    expect(inBand(CHARGE.bandFrom - 1)).toBe(false);
    expect(releasedVolley(['centre', 'left'], CHARGE.bandFrom, 1, 2)).toMatchObject({ sides: ['left', 'centre'], x: 1, y: 2, kind: 'full' });
    expect(releasedVolley(['left'], CHARGE.bandTo + 1, 0, 0)).toBeNull();
  });

  it('sides are checked; charges and refills keep their order and the later tick', () => {
    expect(sidesProblem(['left'])).toBeNull();
    for (const bad of [[], ['aft'], ['left', 'left'], 'left', null, ['left', 'right', 'centre', 'left']]) expect(sidesProblem(bad)).not.toBeNull();
    const v = withCharge(withCharge(NO_VOLLEY, ['centre'], 10), ['left'], 12);
    expect(v).toMatchObject({ chargeTick: 10, charging: ['left', 'centre'] });
    expect(withoutCharge(v)).toMatchObject({ chargeTick: null, charging: [] });
    expect(withoutCharge(NO_VOLLEY)).toBe(NO_VOLLEY);
    expect(withRefill(withRefill(NO_VOLLEY, ['left'], 50), ['left', 'right'], 40).ready).toEqual({ left: 50, right: 40 });
    expect(volleyRound(16, 30)).toBe(16_000);
    expect(volleyRound(16, -5)).toBe(0);
  });

  it('only the pilot\'s own guns on a side volley: not missile racks, not guns on Auto', () => {
    const s = wasp();
    const stats = shipStats(content, s);
    expect(volleySides(content, s, stats)).toEqual(['left', 'right', 'centre']);
    expect(volleyGuns(content, s, stats, ['left']).map((g) => g.slot)).toEqual(['weapon-2']);
    const auto = { ...s, fireModes: { ...s.fireModes, 'weapon-2': 'auto' as const } };
    expect(volleySides(content, auto, shipStats(content, auto))).toEqual(['right', 'centre']);
    // On the defaults with the main mount empty (an old save) the side and nose guns stay the pilot's.
    const defaults = { ...s, fireModes: {} };
    expect(volleySides(content, defaults, shipStats(content, defaults))).toEqual(['left', 'right', 'centre']);
    // With a gun on the main (M7-MAIN-GUNS) the side and nose guns turn Auto: only the main gun volleys.
    const armed = { ...defaults, modules: { ...defaults.modules, 'module-instance.399': 'module.weapon.autocannon-mk1' }, fit: { ...defaults.fit, 'main-1': 'module-instance.399' }, fitVersion: defaults.fitVersion + 1 };
    expect(volleySides(content, armed, shipStats(content, armed))).toEqual(['centre']);
    expect(volleyGuns(content, armed, shipStats(content, armed), ['centre']).map((g) => g.slot)).toEqual(['main-1']);
  });

  it('on the defaults the volley is the main gun\'s: the centre side, and it bears on a hostile dead astern (M7-MAIN-GUNS)', () => {
    const s = wasp(true);
    const stats = shipStats(content, s);
    expect(volleySides(content, s, stats)).toEqual(['centre']);
    expect(volleyGuns(content, s, stats, ['centre']).map((g) => g.slot)).toEqual(['main-1']);
    for (const [dx, dy] of [[0, 120], [120, 0], [-120, 0], [0, -120]] as const) {
      const out = volley(withFoe(s, dx, dy), CHARGE.bandFrom + 1, ['centre']);
      expect(out.events.find((e) => e.type === 'VolleyFired'), `${dx},${dy}`).toMatchObject({ kind: 'full', guns: [0] });
      expect(out.dealt, `${dx},${dy}`).toBeGreaterThan(0);
    }
  });
});

describe('a charge flown (StartCharge, ReleaseCharge, the combat step)', () => {
  it('heat climbs while charging, at the guns\' own rate times the charge\'s, less the cooling in use', () => {
    const s = must(content, withFoe(wasp()), { type: 'StartCharge', sides: ['left', 'right', 'centre'] });
    expect(s.systems.volley).toMatchObject({ chargeTick: s.tick, charging: ['left', 'right', 'centre'] });
    const out = fly(s, 20);
    const stats = shipStats(content, s);
    const guns = volleyGuns(content, s, stats, ['left', 'right', 'centre']);
    expect(chargeHeatPerTick(guns)).toBe(Math.floor((guns.reduce((n, g) => n + heatPerTick(g.def.heatPerSecond), 0) * CHARGE.heatPermille) / 1000));
    const net = chargeHeatPerTick(guns) - heatPerTick(stats.heat.coolingActive);
    expect(net).toBeGreaterThan(0);
    expect(out.state.systems.heat).toBe(20 * net);
    // The view puts the band on the heat bar where the charge will be.
    const view = chargeView(content, out.state);
    expect(view.held).toBe(20);
    expect(view.inBand).toBe(false);
    expect(view.heatBand!.from).toBeLessThan(view.heatBand!.to);
    expect(view.heatBand!.from).toBeCloseTo((CHARGE.bandFrom * net * 100) / (content.combat.heat.max * 1000), 5);
  });

  it('let go in the band: a full volley from every gun that can bear, worth more than an early one, more than a tap', () => {
    const s = withFoe(wasp());
    const full = volley(s, CHARGE.bandFrom + 1);
    const fired = full.events.find((e) => e.type === 'VolleyFired');
    expect(fired).toMatchObject({ kind: 'full', strengthPermille: 1000, target: 'enemy.instance.61' });
    expect(fired?.type === 'VolleyFired' && fired.guns.length).toBeGreaterThan(0);
    expect(full.dealt).toBeGreaterThan(0);
    const early = volley(s, 15);
    const tap = volley(s, 2);
    expect(early.events.find((e) => e.type === 'VolleyFired')).toMatchObject({ kind: 'early' });
    expect(tap.events.find((e) => e.type === 'VolleyFired')).toMatchObject({ kind: 'light' });
    expect(full.dealt).toBeGreaterThan(early.dealt);
    expect(early.dealt).toBeGreaterThan(tap.dealt);
    // The sides refill: a new charge waits a moment.
    const again = applyCommand(content, full.state, cmd({ type: 'StartCharge', sides: ['left', 'right', 'centre'] }));
    expect(again).toMatchObject({ ok: false, code: 'refilling' });
    const later = fly(full.state, CHARGE.refillTicks).state;
    expect(applyCommand(content, later, cmd({ type: 'StartCharge', sides: ['centre'] })).ok).toBe(true);
  });

  it('a light shot heats its guns as the steady fire it is worth would (M7-MAIN-GUNS balance); an early or full volley adds none on release', () => {
    const s = withFoe(wasp(true));
    const ac = content.modules.get(AC)!.effects.weapon!;
    const charged = fly(must(content, s, { type: 'StartCharge', sides: ['centre'] }), 0).state;
    const tapped = must(content, charged, { type: 'ReleaseCharge', point: null });
    const heatBefore = tapped.systems.heat;
    const out = stepWorld(content, tapped, STILL);
    const fired = out.events.find((e) => e.type === 'VolleyFired');
    expect(fired).toMatchObject({ kind: 'light', guns: [0] });
    // The light shot's heat (one gun, `lightWorth` ticks of it) went on the crystal; the ship cools a little the same tick.
    const worth = heatPerTick(ac.heatPerSecond) * CHARGE.lightWorth;
    expect(worth).toBeGreaterThan(0);
    expect(out.state.systems.heat - heatBefore).toBeGreaterThan(worth / 2);
    expect(out.state.systems.heat - heatBefore).toBeLessThanOrEqual(worth);
    // A full volley: its heat came while charging, none is added as it fires.
    let f = must(content, s, { type: 'StartCharge', sides: ['centre'] });
    f = fly(f, CHARGE.bandFrom + 1).state;
    f = must(content, f, { type: 'ReleaseCharge', point: null });
    const fullOut = stepWorld(content, f, STILL);
    expect(fullOut.events.find((e) => e.type === 'VolleyFired')).toMatchObject({ kind: 'full' });
    expect(fullOut.state.systems.heat).toBeLessThanOrEqual(f.systems.heat);
  });

  it('only guns that can bear on the point fire: a target dead astern takes nothing from the fixed gun', () => {
    const s = withFoe(wasp(), 0, 120);
    const out = volley(s, CHARGE.bandFrom + 1, ['centre']);
    const fired = out.events.find((e) => e.type === 'VolleyFired');
    expect(fired).toMatchObject({ guns: [] });
    expect(out.dealt).toBe(0);
  });

  it('held past the band, the guns lock out (the heat lockout) and nothing fires', () => {
    let s = must(content, withFoe(wasp()), { type: 'StartCharge', sides: ['centre'] });
    const out = fly(s, CHARGE.bandTo + 1);
    s = out.state;
    expect(out.events.some((e) => e.type === 'ChargeLost' && e.reason === 'overheld')).toBe(true);
    expect(out.events.some((e) => e.type === 'Overheated')).toBe(true);
    expect(out.events.some((e) => e.type === 'VolleyFired')).toBe(false);
    expect(s.systems.overheatedTick).not.toBeNull();
    expect(gunsLive(s)).toBe(false);
    expect(s.systems.volley.chargeTick).toBeNull();
    expect(applyCommand(content, s, cmd({ type: 'ReleaseCharge', point: null }))).toMatchObject({ ok: false, code: 'not-charging' });
    expect(applyCommand(content, s, cmd({ type: 'StartCharge', sides: ['centre'] }))).toMatchObject({ ok: false, code: 'overheated' });
    // The lockout ends as every lockout does.
    const cooled = fly(s, 30 * 6).state;
    expect(gunsLive(cooled)).toBe(true);
  });

  it('refuses a charge it cannot take, and a release with nothing held or a bad point', () => {
    const s = withFoe(wasp());
    const no = (state: GameState, body: Record<string, unknown>): unknown => applyCommand(content, state, cmd(body as never));
    expect(no(s, { type: 'StartCharge', sides: [] })).toMatchObject({ ok: false, code: 'invalid-sides' });
    expect(no(s, { type: 'StartCharge', sides: ['aft'] })).toMatchObject({ ok: false, code: 'invalid-sides' });
    expect(no(s, { type: 'StartCharge', sides: 'left' })).toMatchObject({ ok: false, code: 'invalid-sides' });
    expect(no({ ...s, dockedAt: 'station.x' }, { type: 'StartCharge', sides: ['left'] })).toMatchObject({ ok: false, code: 'docked' });
    expect(no({ ...s, systems: { ...s.systems, overheatedTick: s.tick } }, { type: 'StartCharge', sides: ['left'] })).toMatchObject({ ok: false, code: 'overheated' });
    expect(no({ ...s, fireModes: { ...s.fireModes, 'weapon-2': 'auto' } }, { type: 'StartCharge', sides: ['left'] })).toMatchObject({ ok: false, code: 'no-guns' });
    const kestrel = { ...s, hullId: KESTREL, fit: { 'weapon-1': 'module-instance.400' } };
    expect(no(kestrel, { type: 'StartCharge', sides: ['left', 'right'] })).toMatchObject({ ok: false, code: 'no-guns' });
    expect(no(s, { type: 'ReleaseCharge', point: null })).toMatchObject({ ok: false, code: 'not-charging' });
    const charging = must(content, s, { type: 'StartCharge', sides: ['left'] });
    for (const point of [{ x: NaN, y: 0 }, { x: 0, y: Infinity }, { x: 1e12, y: 0 }]) expect(no(charging, { type: 'ReleaseCharge', point })).toMatchObject({ ok: false, code: 'invalid-point' });
    // A second press adds sides to the charge held; the start tick stays.
    const more = must(content, fly(charging, 3).state, { type: 'StartCharge', sides: ['centre'] });
    expect(more.systems.volley).toMatchObject({ chargeTick: charging.systems.volley.chargeTick, charging: ['left', 'centre'] });
  });

  it('a dock, a conversation or the guns going down drops the charge', () => {
    const s = must(content, withFoe(wasp()), { type: 'StartCharge', sides: ['centre'] });
    const down = { ...s, systems: { ...s.systems, subsystems: { ...s.systems.subsystems, weapons: s.tick + 300 } } };
    const out = fly(down, 1);
    expect(out.events.some((e) => e.type === 'ChargeLost' && e.reason === 'dropped')).toBe(true);
    expect(out.state.systems.volley.chargeTick).toBeNull();
  });

  it('turrets on Auto still follow a volley', () => {
    const s = withFoe(wasp());
    const out = volley(s, CHARGE.bandFrom);
    expect(out.state.systems.pilotFire.enemy).toBe('enemy.instance.61');
  });

  it('is deterministic: the same commands give the same state', () => {
    const run = (): GameState => {
      let s = withFoe(wasp());
      for (const held of [CHARGE.bandFrom + 2, 3, 12]) s = fly(volley(s, held).state, CHARGE.refillTicks).state;
      // The command ids differ run to run (tests/integration/helpers.ts `cmd`); everything else is the same.
      return { ...s, processedCommands: [] };
    };
    expect(run()).toEqual(run());
  });
});

describe('the tester readout of a release', () => {
  it('names each release and an overhold', () => {
    const log = pushTesterLog([], new Map(), 10, [
      { type: 'VolleyFired', kind: 'full', strengthPermille: 1000, guns: [0, 1], target: null, x: 0, y: 0 },
      { type: 'VolleyFired', kind: 'light', strengthPermille: 200, guns: [], target: null, x: 0, y: 0 },
      { type: 'ChargeLost', reason: 'overheld' },
      { type: 'ChargeLost', reason: 'dropped' },
    ]);
    expect(log.map((e) => e.text)).toEqual(['Full volley', 'Light shot: no gun could bear', 'Held too long: guns locked']);
  });
});
