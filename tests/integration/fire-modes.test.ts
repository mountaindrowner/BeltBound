import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { autoGunCount, FIRE_MODE_WORDS, MANUAL_FIRE_REASON, reticleView, withManualAim } from '../../src/application/aim-views.ts';
import { checksum, decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectWorkshop, type TargetView } from '../../src/application/selectors.ts';
import { draftSetup, setupDraft, testerSetupView, withFireModeDraft, withHull, withModule } from '../../src/application/tester-views.ts';
import { reticleRects, RETICLE_COLOURS } from '../../src/render/aim-reticle.ts';
import { playerFires } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { autoFireHostile, pilotGuns, type AimInput, type WeaponGroup } from '../../src/domain/aim.ts';
import { gunsLive } from '../../src/domain/combat.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { DEFAULT_FIRE_MODE, defaultFireMode, fireModesProblem, gunFireMode, keptFireModes, mainGunFitted, NO_MAIN_FIRE_MODE, weaponSlotIds, type FireModes } from '../../src/domain/fire-modes.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { defaultSetup, NO_CHEATS, startTester, stepTester, testerBlocker } from '../../src/domain/tester.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, flyTo, must, openWorld, withoutEndgameRecord, withoutHostileFlight } from './helpers.ts';

/**
 * Fire modes (M7-COMBAT-FIREMODES; owner 2026-12-08: "Yea we need a separation of automatic firing weapons and manually
 * fired weapons"). Under Aim per gun (a non-null aim) each gun fires by its own mode: Auto on its own at the target,
 * Manual at the reticle on its button. Under All automatic (no aim) every gun auto-fires as before. The mode is part of
 * the fitted ship, set by a command, saved, and defaults from the mount kind.
 */

const content = bundledContent();
const SHALE = 'sector.anchor.shale-belt';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const AC = 'module.weapon.autocannon-mk1';
const MISSILES = 'module.weapon.missile-rack-mk1';
const NEEDLE = 'hull.vela.needle'; // weapon-1 port, weapon-2 starboard, main-1 main (on top)
const BURRO = 'hull.union.burro'; // weapon-1 and weapon-2 turrets, main-1 main
const WASP = 'hull.helix.wasp'; // weapon-1 fixed, -2 port, -3 starboard, -4 and -5 turrets, main-1 main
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

/** A skirmisher `dx, dy` from the ship with its guns knocked out (it holds still in its rhythm), shield down. */
function withHostile(s: GameState, dx: number, dy: number, over: Partial<EnemyState> = {}): GameState {
  const d = content.enemies.get(SKIRMISHER)!;
  const enemy: EnemyState = { id: 'enemy.instance.60', def: SKIRMISHER, x: s.ship.x + dx, y: s.ship.y + dy, heading: 0, hull: d.hull * 1000, shield: 0, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, ...over };
  return { ...s, encounter: { ...s.encounter, enemy, nextEnemy: 61 } };
}

/** Pinned in place each tick (engines idle), so the geometry of a test holds. */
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
const shotsByGun = (events: readonly GameEvent[]): Record<number, number> => {
  const out: Record<number, number> = {};
  for (const e of events) if ((e.type === 'ShotLanded' || e.type === 'ShotMissed') && e.shooter === 'player') out[e.gun] = (out[e.gun] ?? 0) + 1;
  return out;
};
const selected = (s: GameState): GameState => ({ ...s, target: s.encounter.enemy!.id });
/** The pilot has just fired on the lead hostile (M7-COMBAT-HANDSON): the Auto guns follow it for 4 s. */
const cued = (s: GameState): GameState => ({ ...s, systems: { ...s.systems, pilotFire: { enemy: s.encounter.enemy!.id, tick: s.tick } } });

describe('fire modes: defaults by mount kind (src/domain/fire-modes.ts)', () => {
  it('the main mounts are the pilot\'s; turrets, the nose and the side mounts fire on their own; every missile rack waits (M7-MAIN-GUNS)', () => {
    expect(DEFAULT_FIRE_MODE).toEqual({ main: 'manual', turret: 'auto', fixed: 'auto', port: 'auto', starboard: 'auto' });
    expect(defaultFireMode('main', false, true)).toBe('manual');
    expect(defaultFireMode('main', true, true)).toBe('manual');
    for (const m of ['turret', 'fixed', 'port', 'starboard'] as const) {
      expect(defaultFireMode(m, false, true)).toBe('auto');
      expect(defaultFireMode(m, true, true)).toBe('manual');
    }
    // No gun on a main mount: the earlier mapping, the edge guns stay the pilot's (turrets Auto, racks Manual).
    expect(NO_MAIN_FIRE_MODE).toEqual({ main: 'manual', turret: 'auto', fixed: 'manual', port: 'manual', starboard: 'manual' });
    for (const m of ['fixed', 'port', 'starboard'] as const) expect(defaultFireMode(m, false, false)).toBe('manual');
    expect(defaultFireMode('turret', false, false)).toBe('auto');
    expect(defaultFireMode('turret', true, false)).toBe('manual');
    // Every mount kind a hull hardpoint or extra spot uses has a default.
    const kinds = new Set<string>();
    for (const h of content.hulls.values()) {
      for (const sl of h.slots) if (sl.type === 'weapon') kinds.add(sl.mount ?? 'fixed');
      for (const e of h.extraMounts) kinds.add(e.mount);
    }
    for (const k of kinds) expect(Object.keys(DEFAULT_FIRE_MODE)).toContain(k);
  });

  it('on a real fit: the Wasp\'s main gun is Manual, its nose, side and turret guns Auto, a rack on a turret Manual; a choice overrides', () => {
    const s = pilot(content, WASP, { 'weapon-1': AC, 'weapon-2': AC, 'weapon-3': AC, 'weapon-4': AC, 'weapon-5': MISSILES, 'main-1': AC });
    const modes = (x: GameState): string[] => shipStats(content, x).weapons.map((w) => gunFireMode(x.fireModes, w, mainGunFitted(shipStats(content, x).weapons)));
    expect(shipStats(content, s).weapons.map((w) => w.slot)).toEqual(['weapon-1', 'weapon-2', 'weapon-3', 'weapon-4', 'weapon-5', 'main-1']);
    expect(modes(s)).toEqual(['auto', 'auto', 'auto', 'auto', 'manual', 'manual']);
    expect(modes({ ...s, fireModes: { 'weapon-1': 'manual', 'main-1': 'auto', 'weapon-5': 'auto' } })).toEqual(['manual', 'auto', 'auto', 'auto', 'auto', 'auto']);
    expect(autoGunCount(content, s)).toBe(4);
  });

  it('with the main mount empty (an old save, or left empty), the nose and side guns stay the pilot\'s; a missile rack on the main does not count', () => {
    const s = pilot(content, WASP, { 'weapon-1': AC, 'weapon-2': AC, 'weapon-3': AC, 'weapon-4': AC });
    const modes = (x: GameState): string[] => shipStats(content, x).weapons.map((w) => gunFireMode(x.fireModes, w, mainGunFitted(shipStats(content, x).weapons)));
    expect(mainGunFitted(shipStats(content, s).weapons)).toBe(false);
    const kinds = shipStats(content, s).weapons.map((w) => w.mount);
    expect(modes(s)).toEqual(kinds.map((k) => (k === 'turret' ? 'auto' : 'manual')));
    expect(autoGunCount(content, s)).toBe(kinds.filter((k) => k === 'turret').length);
    // A rack on the main mount is not a main gun: the edge guns stay Manual.
    const racked = pilot(content, WASP, { 'weapon-1': AC, 'main-1': MISSILES });
    expect(mainGunFitted(shipStats(content, racked).weapons)).toBe(false);
    expect(modes(racked)).toEqual(['manual', 'manual']);
    // A gun on the main: the edge guns turn Auto; a choice the pilot made is kept either way.
    const armed = pilot(content, WASP, { 'weapon-1': AC, 'main-1': AC }, { 'weapon-1': 'manual' });
    expect(modes(armed)).toEqual(['manual', 'manual']);
    expect(modes({ ...armed, fireModes: {} })).toEqual(['auto', 'manual']);
    expect(mainGunFitted([])).toBe(false);
  });
});

describe('fire modes: Aim per gun (stepCombat)', () => {
  it('Auto guns, once the pilot has fired on it, fire at the selected hostile with no button held, and heat the crystal', () => {
    const uncued = selected(withHostile(pilot(content, BURRO, { 'weapon-1': AC, 'weapon-2': AC }), 0, -150));
    // Hands-on (M7-COMBAT-HANDSON): before the pilot's own shot the turrets are silent.
    expect(shotsByGun(run(uncued, 2 * SECOND, (x) => aimAt(x.ship.x - 300, x.ship.y + 300, [])).events)).toEqual({});
    const s = cued(uncued);
    const e = s.encounter.enemy!;
    // The reticle well off to the side, nothing held: both turrets (Auto) follow the pilot's fire on the target.
    const out = run(s, 3 * SECOND, (x) => aimAt(x.ship.x - 300, x.ship.y + 300, []));
    const shots = shotsByGun(out.events);
    expect(shots[0]).toBeGreaterThan(0);
    expect(shots[1]).toBeGreaterThan(0);
    expect(out.state.encounter.enemy!.hull).toBeLessThan(e.hull);
    expect(out.state.systems.heat).toBeGreaterThan(0);
    // The same guns, set to Manual: nothing fires without a button.
    const manual = run({ ...s, fireModes: { 'weapon-1': 'manual', 'weapon-2': 'manual' } }, 3 * SECOND, (x) => aimAt(x.ship.x - 300, x.ship.y + 300, []));
    expect(shotsByGun(manual.events)).toEqual({});
    expect(manual.state.systems.heat).toBe(0);
  });

  it('Auto guns hold with nothing selected, on a knocked-out prize, while docked, and on a hostile that attacks before the pilot fires', () => {
    const base = withHostile(pilot(content, BURRO, { 'weapon-1': AC, 'weapon-2': AC }), 0, -150);
    // Inside its 0.7 s charge it has not fired yet, so nothing is selected.
    const none = run(base, 15, (x) => aimAt(x.ship.x, x.ship.y - 150, []));
    expect(none.state.target).toBeNull();
    expect(shotsByGun(none.events)).toEqual({});
    const prize = cued(selected(withHostile(base, 0, -150, { disabledUntilTick: base.tick + 10_000 })));
    expect(shotsByGun(run(prize, 2 * SECOND, (x) => aimAt(x.ship.x, x.ship.y - 150, [])).events)).toEqual({});
    expect(autoFireHostile(content, prize)).toBeNull();
    expect(autoFireHostile(content, selected(base))).toBeNull();
    expect(autoFireHostile(content, cued(selected(base)))?.id).toBe(base.encounter.enemy!.id);
    expect(autoFireHostile(content, { ...cued(selected(base)), dockedAt: 'station.x' })).toBeNull();
    // The existing auto-target rule: a hostile that shoots at a ship with nothing selected becomes its target. Under
    // hands-on that alone does not wake the turrets (M7-COMBAT-HANDSON): the pilot fires first.
    const live = withHostile(base, 0, -150, { mode: 'attack', cycle: 21 });
    const fought = run(live, 4 * SECOND, (x) => aimAt(x.ship.x - 300, x.ship.y + 300, []));
    expect(fought.state.target).toBe(live.encounter.enemy!.id);
    expect(shotsByGun(fought.events)).toEqual({});
  });

  it('the main gun is Manual by default: silent without its button, on it it fires at a hostile on any side (M7-MAIN-GUNS)', () => {
    for (const [dx, dy] of [[150, 0], [-150, 0], [0, 150], [0, -150]] as const) {
      const s = selected(withHostile(pilot(content, NEEDLE, { 'main-1': AC }), dx, dy));
      const e = s.encounter.enemy!;
      expect(shotsByGun(run(s, 2 * SECOND, () => aimAt(e.x, e.y, [])).events), `${dx},${dy}`).toEqual({});
      // A one-main hull's main gun is in the centre group: both side buttons fire it (src/application/bindings.ts).
      const held = run(s, 2 * SECOND, () => aimAt(e.x, e.y, ['centre']));
      expect(Object.keys(shotsByGun(held.events)), `${dx},${dy}`).toEqual(['0']);
      expect(held.state.encounter.enemy!.hull, `${dx},${dy}`).toBeLessThan(e.hull);
    }
  });

  it('Manual guns do not fire without their button, even with the hostile selected and FIRE on', () => {
    const s = selected(withHostile(pilot(content, NEEDLE, { 'weapon-1': AC, 'weapon-2': AC }, { 'weapon-1': 'manual', 'weapon-2': 'manual' }), 150, 0));
    const fire = { ...s, combat: { ...s.combat, firing: true } };
    const e = s.encounter.enemy!;
    const idle = run(fire, 3 * SECOND, () => aimAt(e.x, e.y, []));
    expect(shotsByGun(idle.events)).toEqual({});
    expect(idle.state.encounter.enemy!.hull).toBe(e.hull);
    // On its button it fires (the right gun bears on a hostile off the starboard beam).
    const right = run(fire, 3 * SECOND, () => aimAt(e.x, e.y, ['right']));
    expect(Object.keys(shotsByGun(right.events))).toEqual(['1']);
  });

  it('mixed: the Wasp\'s main gun waits for its click; the side and turret guns join once the pilot fires', () => {
    const s = selected(withHostile(pilot(content, WASP, { 'weapon-2': AC, 'weapon-3': AC, 'weapon-4': AC, 'main-1': AC }), 150, 0));
    const e = s.encounter.enemy!;
    const guns = shipStats(content, s).weapons.map((w) => w.slot);
    const turret = guns.indexOf('weapon-4');
    const right = guns.indexOf('weapon-3');
    const left = guns.indexOf('weapon-2');
    const main = guns.indexOf('main-1');
    // Nothing held, nothing fired yet: all quiet (the Auto guns wait for the pilot, M7-COMBAT-HANDSON).
    expect(shotsByGun(run(s, 3 * SECOND, () => aimAt(e.x, e.y, [])).events)).toEqual({});
    // After the pilot's shot, with nothing held, the Auto guns that bear keep at it (the port gun cannot see it).
    const idle = shotsByGun(run(cued(s), 3 * SECOND, () => aimAt(e.x, e.y, [])).events);
    expect(Object.keys(idle).map(Number).sort()).toEqual([right, turret].sort());
    // The main gun on its button: it fires, and the Auto guns that bear join in.
    const clicked = shotsByGun(run(s, 3 * SECOND, () => aimAt(e.x, e.y, ['centre'])).events);
    expect(Object.keys(clicked).map(Number).sort()).toEqual([main, right, turret].sort());
    expect(clicked[left]).toBeUndefined();
    // Flipped: the right gun on Manual is silent without its group; the main gun on Auto fires by itself.
    const flipped = { ...cued(s), fireModes: { 'weapon-3': 'manual', 'main-1': 'auto' } as FireModes };
    expect(Object.keys(shotsByGun(run(flipped, 3 * SECOND, () => aimAt(e.x, e.y, [])).events)).map(Number).sort()).toEqual([turret, main].sort());
    // The renderer and the audio read the same guns.
    const view = pilotGuns(content, cued(s), shipStats(content, s), { x: e.x, y: e.y, held: [] }, gunsLive(s));
    expect(view.filter((g) => g.firing).map((g) => g.weapon.slot)).toEqual(['weapon-3', 'weapon-4']);
    expect(playerFires(content, cued(s), { x: e.x, y: e.y, held: [] }).map((f) => f.slot)).toEqual(['weapon-3', 'weapon-4']);
    expect(playerFires(content, s, { x: e.x, y: e.y, held: [] })).toEqual([]);
  });

  it('All automatic (no aim) overrides every mode: the guns fire as the auto-aim always did, and only with FIRE on', () => {
    const base = selected(withHostile(pilot(content, WASP, { 'weapon-1': AC, 'weapon-2': AC, 'weapon-3': AC, 'weapon-4': AC }), 150, 0));
    const fire = { ...base, combat: { ...base.combat, firing: true } };
    const plain = run(fire, 3 * SECOND, () => HOLD);
    const allManual = run({ ...fire, fireModes: { 'weapon-1': 'manual', 'weapon-2': 'manual', 'weapon-3': 'manual', 'weapon-4': 'manual' } }, 3 * SECOND, () => HOLD);
    const allAuto = run({ ...fire, fireModes: { 'weapon-1': 'auto', 'weapon-2': 'auto', 'weapon-3': 'auto', 'weapon-4': 'auto' } }, 3 * SECOND, () => HOLD);
    expect(Object.keys(shotsByGun(plain.events)).length).toBeGreaterThan(1);
    expect(allManual.events).toEqual(plain.events);
    expect(allAuto.events).toEqual(plain.events);
    expect({ ...allManual.state, fireModes: {} }).toEqual(plain.state);
    // FIRE off: nothing fires under All automatic, whatever the modes say.
    expect(shotsByGun(run({ ...base, fireModes: { 'weapon-4': 'auto' } }, 2 * SECOND, () => HOLD).events)).toEqual({});
  });

  it('is deterministic: the same start and inputs under Aim per gun give the same state', () => {
    const s = selected(withHostile(pilot(content, WASP, { 'weapon-2': AC, 'weapon-3': AC, 'weapon-4': AC }), 150, 0));
    const input = (x: GameState): FlightInput => aimAt(x.ship.x + 150, x.ship.y, x.tick % 20 < 10 ? ['right'] : []);
    expect(run(s, 2 * SECOND, input)).toEqual(run(s, 2 * SECOND, input));
  });
});

describe('fire modes: the reticle and the target card', () => {
  it('the arms count Manual guns only (the main arm for the main gun); the Auto guns get one square, teal while they fire', () => {
    const s = cued(selected(withHostile(pilot(content, WASP, { 'weapon-2': AC, 'weapon-3': AC, 'weapon-4': AC, 'main-1': AC }), 150, 0)));
    const e = s.encounter.enemy!;
    const aim: AimInput = { x: e.x, y: e.y, held: [] };
    const view = reticleView(content, s, aim);
    expect(view.marks.map((m) => [m.group, m.guns])).toEqual([['main', 1]]);
    expect(view.auto).toEqual({ guns: 3, firing: 2 });
    const square = reticleRects(view.marks, true, view.auto).filter((r) => r.colour === RETICLE_COLOURS.autoFiring);
    expect(square).toHaveLength(1);
    expect(reticleView(content, { ...s, target: null }, aim).auto).toEqual({ guns: 3, firing: 0 });
    // Side guns set to Manual get their own arms beside the main arm.
    const manual = reticleView(content, { ...s, fireModes: { 'weapon-2': 'manual', 'weapon-3': 'manual', 'weapon-4': 'manual' } }, aim);
    expect(manual.auto).toBeNull();
    expect(manual.marks.map((m) => m.group)).toEqual(expect.arrayContaining(['main', 'left', 'right']));
    // The square is one rim and one lit rectangle; without Auto guns it is not drawn.
    expect(reticleRects(view.marks, true, view.auto).length - reticleRects(view.marks, true, null).length).toBe(2);
  });

  it('the target card says the Auto guns fire on their own; the words have no em dash', () => {
    const card = { action: { kind: 'attack', label: 'FIRE', enabled: true, reason: null } } as unknown as TargetView;
    expect(withManualAim(card)?.action).toMatchObject({ reason: MANUAL_FIRE_REASON });
    expect(withManualAim(card, 2)?.action).toMatchObject({ reason: FIRE_MODE_WORDS.autoReason });
    for (const w of Object.values(FIRE_MODE_WORDS)) expect(w).not.toMatch(/—/);
  });
});

describe('fire modes: the SetGunFireMode command', () => {
  it('sets a weapon slot\'s mode docked or in flight, once; refuses a bad mode, a slot that is not a gun mount, and in conversation', () => {
    const s = pilot(content, WASP, { 'weapon-4': AC });
    const r = applyCommand(content, s, cmd({ type: 'SetGunFireMode', slot: 'weapon-4', mode: 'manual' }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.state.fireModes).toEqual({ 'weapon-4': 'manual' });
    expect(r.value.events.filter((e) => e.type === 'FireModeSet')).toEqual([{ type: 'FireModeSet', slot: 'weapon-4', mode: 'manual' }]);
    expect(r.value.state.fitVersion).toBe(s.fitVersion);
    // The same again: accepted, nothing changes, no event. An empty mount takes a mode too (it belongs to the hardpoint).
    const again = applyCommand(content, r.value.state, cmd({ type: 'SetGunFireMode', slot: 'weapon-4', mode: 'manual' }));
    expect(again.ok && again.value.events.filter((e) => e.type === 'FireModeSet')).toEqual([]);
    expect(again.ok && again.value.state.fireModes).toBe(r.value.state.fireModes);
    expect(must(content, s, { type: 'SetGunFireMode', slot: 'weapon-1', mode: 'auto' }).fireModes).toEqual({ 'weapon-1': 'auto' });
    // Back to the default is kept as a choice.
    expect(must(content, r.value.state, { type: 'SetGunFireMode', slot: 'weapon-4', mode: 'auto' }).fireModes).toEqual({ 'weapon-4': 'auto' });
    for (const [slot, mode, code] of [['weapon-4', 'semi', 'bad-fire-mode'], ['weapon-4', null, 'bad-fire-mode'], ['weapon-9', 'auto', 'unknown-slot'], ['mining-1', 'auto', 'unknown-slot'], ['extra-1', 'auto', 'unknown-slot'], [null, 'auto', 'unknown-slot']] as const) {
      expect(applyCommand(content, s, cmd({ type: 'SetGunFireMode', slot, mode } as never))).toMatchObject({ ok: false, code });
    }
    // An opened extra spot is a gun mount like any other.
    expect(must(content, { ...s, openedSpots: ['extra-2'] }, { type: 'SetGunFireMode', slot: 'extra-2', mode: 'manual' }).fireModes).toEqual({ 'extra-2': 'manual' });
    const talking = { ...s, dialogue: { id: 'dialogue.x', node: 'a' } } as unknown as GameState;
    expect(applyCommand(content, talking, cmd({ type: 'SetGunFireMode', slot: 'weapon-4', mode: 'manual' }))).toMatchObject({ ok: false, code: 'in-dialogue' });
    // A replayed id is a no-op.
    const once = cmd({ type: 'SetGunFireMode', slot: 'weapon-4', mode: 'manual' });
    const first = applyCommand(content, s, once);
    if (!first.ok) throw new Error(first.detail);
    const replay = applyCommand(content, { ...first.value.state, fireModes: {} }, once);
    expect(replay.ok && replay.value.duplicate).toBe(true);
  });

  it('modes move with the ship to the hangar and back, and the Workshop shows them', () => {
    const dockSector = content.sectors.get('sector.anchor.dock-nine')!;
    const dock = dockSector.stations[0]!;
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = { ...flyTo(content, s, dock.x, dock.y, dock.dockRadius - 20), credits: 20_000 };
    s = must(content, must(content, s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    const gunSlot = weaponSlotIds(content, s)[0]!;
    s = must(content, s, { type: 'SetGunFireMode', slot: gunSlot, mode: 'auto' });
    s = must(content, s, { type: 'BuyHull', hull: 'hull.vela.pipit' });
    const first = s.activeShipId;
    s = must(content, s, { type: 'SwitchShip', ship: s.hangar[0]!.id });
    expect(s.fireModes).toEqual({});
    expect(s.hangar.find((sh) => sh.id === first)?.fireModes).toEqual({ [gunSlot]: 'auto' });
    s = must(content, s, { type: 'SwitchShip', ship: first });
    expect(s.fireModes).toEqual({ [gunSlot]: 'auto' });
    assertInvariants(content, s);
    const fitted = selectWorkshop(content, s)!.slots.find((x) => x.slot === gunSlot)!;
    expect(fitted.fireMode === null || fitted.fireMode.mode === 'auto').toBe(true);
  });
});

describe('fire modes: saves (required from schema 32)', () => {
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

  it('a save written before fire modes loads with every gun on its default', () => {
    for (const file of ['tests/fixtures/save-v31-freeport-sigils-bought.json', 'tests/fixtures/save-v30-jackal-shale-missile-raider-in-flight.json']) {
      const text = readFileSync(file, 'utf8').trim();
      expect(text).not.toContain('fireModes');
      const d = decodeSave(text, content);
      if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
      expect(d.value.state.fireModes).toEqual({});
      for (const sh of d.value.state.hangar) expect(sh.fireModes).toEqual({});
      const weapons = shipStats(content, d.value.state).weapons;
      for (const w of weapons) expect(gunFireMode(d.value.state.fireModes, w, mainGunFitted(weapons))).toBe(defaultFireMode(w.mount, w.def.missile !== null, mainGunFitted(weapons)));
      assertInvariants(content, d.value.state);
    }
    // A schema 31 save without the field (written by the build before fire modes) migrates the same way.
    const s = pilot(content, WASP, { 'weapon-4': AC }, { 'weapon-4': 'manual' });
    const old = decodeSave(reseal(s, (p) => delete p['fireModes'], 31), content);
    if (!old.ok) throw new Error(old.detail);
    expect(old.value.state.fireModes).toEqual({});
    // From schema 32 the field is required, on the flown ship and on every parked ship.
    expect(decodeSave(reseal(s, (p) => delete p['fireModes']), content)).toMatchObject({ ok: false, code: 'corrupt' });
    const parked = { id: 'ship.9', hullId: BURRO, name: 'Burro', fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: content.hulls.get(BURRO)!.base.hull * 1000, station: content.sectors.get('sector.anchor.dock-nine')!.stations[0]!.id, job: null };
    const withParked: GameState = { ...s, hangar: [parked], nextShip: 10 };
    const dropParked = (p: Record<string, unknown>): void => { delete (p['hangar'] as Record<string, unknown>[])[0]!['fireModes']; };
    expect(decodeSave(reseal(withParked, dropParked), content).ok).toBe(false);
    const oldParked = decodeSave(reseal(withParked, dropParked, 31), content);
    if (!oldParked.ok) throw new Error(oldParked.detail);
    expect(oldParked.value.state.hangar[0]!.fireModes).toEqual({});
  });

  it('round-trips the flown ship\'s and a parked ship\'s modes; drops a mode for a slot the ship has not; refuses a bad mode', () => {
    let s = pilot(content, WASP, { 'weapon-4': AC }, { 'weapon-4': 'manual', 'weapon-1': 'auto' });
    const parked = { id: 'ship.9', hullId: BURRO, name: 'Burro', fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: { 'weapon-2': 'manual' } as FireModes, livery: 'livery.standard', hull: content.hulls.get(BURRO)!.base.hull * 1000, station: content.sectors.get('sector.anchor.dock-nine')!.stations[0]!.id, job: null };
    s = { ...s, hangar: [parked], nextShip: 10 };
    const d = decodeSave(encodeSave(s, 1, 0, content), content);
    if (!d.ok) throw new Error(d.detail);
    expect(d.value.state.fireModes).toEqual({ 'weapon-4': 'manual', 'weapon-1': 'auto' });
    expect(d.value.state.hangar[0]!.fireModes).toEqual({ 'weapon-2': 'manual' });
    const stray = decodeSave(reseal(s, (p) => { p['fireModes'] = { 'weapon-4': 'manual', 'weapon-77': 'auto', 'mining-1': 'auto' }; }), content);
    if (!stray.ok) throw new Error(stray.detail);
    expect(stray.value.state.fireModes).toEqual({ 'weapon-4': 'manual' });
    for (const bad of [{ 'weapon-4': 'semi' }, { 'weapon-4': 1 }, ['auto'], 'auto', null]) {
      expect(decodeSave(reseal(s, (p) => { p['fireModes'] = bad; }), content).ok).toBe(false);
    }
    expect(fireModesProblem(content, { hullId: WASP }, { 'weapon-4': 'auto' })).toBeNull();
    expect(fireModesProblem(content, { hullId: WASP }, { 'mining-1': 'auto' })).toMatch(/no weapon slot/);
    expect(keptFireModes(content, { hullId: BURRO }, { 'weapon-1': 'manual', 'weapon-5': 'auto' })).toEqual({ 'weapon-1': 'manual' });
  });
});

describe('fire modes: the combat tester\'s loadout', () => {
  it('shows each gun\'s mode beside its slot, flips it, and flies it', () => {
    let draft = withHull(content, setupDraft(defaultSetup(content)), WASP);
    draft = withModule(withModule(draft, 'weapon-4', AC), 'weapon-5', MISSILES);
    const modeOf = (slot: string): string | null => testerSetupView(content, draft).slots.find((x) => x.slot === slot)?.fireMode ?? null;
    expect(modeOf('main-1')).toBe('manual');
    expect(modeOf('weapon-1')).toBe('auto');
    expect(modeOf('weapon-4')).toBe('auto');
    expect(modeOf('weapon-5')).toBe('manual');
    expect(testerSetupView(content, draft).slots.filter((x) => x.kind !== 'weapon').every((x) => x.fireMode === null)).toBe(true);
    draft = withFireModeDraft(draft, 'weapon-4', 'manual');
    draft = withFireModeDraft(draft, 'main-1', 'auto');
    expect(modeOf('weapon-4')).toBe('manual');
    expect(modeOf('main-1')).toBe('auto');
    const setup = draftSetup(draft);
    expect(setup.fireModes).toEqual({ 'weapon-4': 'manual', 'main-1': 'auto' });
    expect(testerBlocker(content, setup)).toBeNull();
    const round = startTester(content, setup, 1);
    if (!round.ok) throw new Error(round.detail);
    expect(round.value.state.fireModes).toEqual({ 'weapon-4': 'manual', 'main-1': 'auto' });
    // It flies: a tick under Aim per gun steps without trouble.
    expect(stepTester(content, round.value, { ...HOLD, aim: { x: 0, y: 0, held: [] } }).round.state.tick).toBe(round.value.state.tick + 1);
    // A bad mode or a slot the hull lacks is refused; another ship starts on its defaults.
    expect(testerBlocker(content, { ...setup, fireModes: { 'weapon-4': 'semi' } as never })).toBe('Bad fire modes');
    expect(testerBlocker(content, { ...setup, fireModes: { 'weapon-9': 'auto' } })).toBe('Bad fire modes');
    expect(withHull(content, draft, BURRO).fireModes).toEqual({});
    expect(setupDraft(setup).fireModes).toEqual(setup.fireModes);
    expect(defaultSetup(content).cheats).toBe(NO_CHEATS);
  });
});
