import { describe, expect, it } from 'vitest';
import { reticleView, withManualAim } from '../../src/application/aim-views.ts';
import { Game } from '../../src/application/game.ts';
import { playerFires } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { aimedHostile, aimProblem, manualGuns, sanitizeAim, weaponGroup, type AimInput, type WeaponGroup } from '../../src/domain/aim.ts';
import { gunsLive } from '../../src/domain/combat.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { limbsOut, partOf } from '../../src/domain/parts.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { must, openWorld } from './helpers.ts';

/**
 * Manual aim (M7-COMBAT-ACTIVE; owner 2026-12-08: "the mouse becomes the targeting reticle ... right, left, for the
 * right guns or the left guns, and you can press both"). The reticle and the held weapon groups ride into each tick as
 * data (src/domain/aim.ts); each held gun fires toward the reticle only inside its own arcs; the hostile under the
 * reticle (or first on the line) takes the shots through the combat step's own accuracy, shield and limb rules.
 */

const content = bundledContent();
const SHALE = 'sector.anchor.shale-belt';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const AC = 'module.weapon.autocannon-mk1';
const MISSILES = 'module.weapon.missile-rack-mk1';
const NEEDLE = 'hull.vela.needle'; // port gun weapon-1 (-17, -2), starboard gun weapon-2 (17, -2)
const BURRO = 'hull.union.burro'; // turrets weapon-1 (-7, -4) and weapon-2 (7, -4)
const KESTREL = 'hull.union.kestrel'; // one fixed nose gun weapon-1 (9, -18)
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const SECOND = 30;

/**
 * A pilot in open Shale space flying `hull` with `fit`, heading north, raids off. Every gun slot is set to Manual: these
 * tests are about the reticle and the buttons (M7-COMBAT-FIREMODES puts turrets on Auto by default; see fire-modes.test.ts).
 */
function pilot(c: Content, hull: string, fit: Readonly<Record<string, string>>): GameState {
  let s = must(c, openWorld(createNewGame(c)), { type: 'SkipTutorial' });
  s = enterSector(c, s, SHALE, -1500, 1350, 0, []);
  const modules: Record<string, string> = {};
  const slots: Record<string, string> = {};
  Object.entries(fit).forEach(([slot, m], i) => {
    modules[`module-instance.${400 + i}`] = m;
    slots[slot] = `module-instance.${400 + i}`;
  });
  const fireModes = Object.fromEntries(c.hulls.get(hull)!.slots.filter((x) => x.type === 'weapon').map((x) => [x.id, 'manual' as const]));
  s = { ...s, hullId: hull, modules: { ...s.modules, ...modules }, fit: slots, fitVersion: s.fitVersion + 1, fireModes, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(c, s);
  return { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

/** A skirmisher `dx, dy` from the ship, held dark (engines and guns down) so it stays put; not selected, FIRE off. */
function withHostile(s: GameState, dx: number, dy: number): GameState {
  const d = content.enemies.get(SKIRMISHER)!;
  const enemy: EnemyState = { id: 'enemy.instance.60', def: SKIRMISHER, x: s.ship.x + dx, y: s.ship.y + dy, heading: 0, hull: d.hull * 1000, shield: 0, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: s.tick + 10_000, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
  return { ...s, encounter: { ...s.encounter, enemy, nextEnemy: 61 } };
}

const aimAt = (x: number, y: number, held: readonly WeaponGroup[]): FlightInput => ({ ...HOLD, aim: { x, y, held } });

function run(s: GameState, ticks: number, input: (x: GameState) => FlightInput): { state: GameState; events: GameEvent[] } {
  let x = s;
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    const out = stepWorld(content, x, input(x));
    x = out.state;
    events.push(...out.events);
  }
  return { state: x, events };
}

/** Shots each gun (by fitting index) put out at hostiles: landed or missed. */
const shotsByGun = (events: readonly GameEvent[]): Record<number, number> => {
  const out: Record<number, number> = {};
  for (const e of events) if ((e.type === 'ShotLanded' || e.type === 'ShotMissed') && e.shooter === 'player') out[e.gun] = (out[e.gun] ?? 0) + 1;
  return out;
};
const hull = (s: GameState): number => s.encounter.enemy?.hull ?? 0;

describe('manual aim: the input (src/domain/aim.ts)', () => {
  it('takes a finite point and known groups each once, and anything else as Auto', () => {
    expect(aimProblem({ x: 1, y: 2, held: ['left', 'missiles'] })).toBeNull();
    expect(aimProblem({ x: Number.NaN, y: 0, held: [] })).toMatch(/finite/);
    expect(aimProblem({ x: Infinity, y: 0, held: [] })).toMatch(/finite/);
    expect(aimProblem({ x: 2e6, y: 0, held: [] })).toMatch(/bounds/);
    expect(aimProblem({ x: 0, y: 0, held: ['up'] })).toMatch(/unknown/);
    expect(aimProblem({ x: 0, y: 0, held: ['left', 'left'] })).toMatch(/twice/);
    expect(aimProblem({ x: 0, y: 0, held: 'left' })).toMatch(/list/);
    expect(aimProblem(null)).not.toBeNull();
    expect(sanitizeAim(undefined)).toBeNull();
    expect(sanitizeAim({ x: Number.NaN, y: 0, held: ['left'] })).toBeNull();
    expect(sanitizeAim({ x: 3, y: 4, held: ['right'] })).toEqual({ x: 3, y: 4, held: ['right'] });
  });

  it('groups guns by side: port left, starboard right, a nose gun on the centre line, turrets by their side of the keel, racks as missiles', () => {
    const groups = (s: GameState): WeaponGroup[] => shipStats(content, s).weapons.map((w) => weaponGroup(content, s, w));
    expect(groups(pilot(content, NEEDLE, { 'weapon-1': AC, 'weapon-2': AC }))).toEqual(['left', 'right']);
    expect(groups(pilot(content, BURRO, { 'weapon-1': AC, 'weapon-2': MISSILES }))).toEqual(['left', 'missiles']);
    expect(groups(pilot(content, BURRO, { 'weapon-1': AC, 'weapon-2': AC }))).toEqual(['left', 'right']);
    expect(groups(pilot(content, KESTREL, { 'weapon-1': AC }))).toEqual(['centre']);
  });

  it('picks the hostile under the reticle, else the first one on the line from the ship through it', () => {
    const s = withHostile(pilot(content, NEEDLE, { 'weapon-1': AC, 'weapon-2': AC }), 150, 0);
    const e = s.encounter.enemy!;
    expect(aimedHostile(content, s, { x: e.x, y: e.y })?.id).toBe(e.id);
    // Short of it on the same line, and past it: the line still runs into it.
    expect(aimedHostile(content, s, { x: s.ship.x + 60, y: s.ship.y })?.id).toBe(e.id);
    expect(aimedHostile(content, s, { x: s.ship.x + 400, y: s.ship.y + 2 })?.id).toBe(e.id);
    // The other way, or well off the line: nothing.
    expect(aimedHostile(content, s, { x: s.ship.x - 150, y: s.ship.y })).toBeNull();
    expect(aimedHostile(content, s, { x: s.ship.x + 150, y: s.ship.y - 80 })).toBeNull();
  });
});

describe('manual aim: firing (stepCombat)', () => {
  it('fires only the guns whose arcs hold the reticle: a hostile off the starboard beam takes the right gun alone, and the left gun cannot bear', () => {
    const s = withHostile(pilot(content, NEEDLE, { 'weapon-1': AC, 'weapon-2': AC }), 150, 0);
    const e = s.encounter.enemy!;
    const both = run(s, 3 * SECOND, () => aimAt(e.x, e.y, ['left', 'right', 'centre']));
    expect(shotsByGun(both.events)[1]).toBeGreaterThan(0);
    expect(shotsByGun(both.events)[0]).toBeUndefined();
    expect(hull(both.state)).toBeLessThan(hull(s));
    // Holding the left guns alone: nothing bears, nothing fires, nothing heats.
    const left = run(s, 3 * SECOND, () => aimAt(e.x, e.y, ['left']));
    expect(shotsByGun(left.events)).toEqual({});
    expect(hull(left.state)).toBe(hull(s));
    expect(left.state.systems.heat).toBe(0);
    // The reticle shows it: the right arm bears, the left arm is held but blocked.
    const marks = reticleView(content, s, { x: e.x, y: e.y, held: ['left'] }).marks;
    expect(marks).toEqual([
      { group: 'left', guns: 1, bearing: 0, held: true, firing: false },
      { group: 'right', guns: 1, bearing: 1, held: false, firing: false },
    ]);
  });

  it('fires the groups independently: left alone, right alone, both', () => {
    const s = withHostile(pilot(content, BURRO, { 'weapon-1': AC, 'weapon-2': AC }), 0, -150);
    const e = s.encounter.enemy!;
    const by = (held: WeaponGroup[]): Record<number, number> => shotsByGun(run(s, 3 * SECOND, () => aimAt(e.x, e.y, held)).events);
    const left = by(['left']);
    const right = by(['right']);
    const both = by(['left', 'right']);
    expect(Object.keys(left)).toEqual(['0']);
    expect(Object.keys(right)).toEqual(['1']);
    expect(both).toEqual({ 0: left[0], 1: right[1] });
    // Nothing held: no fire, even with the hostile selected and FIRE on (manual aim replaces the auto-aim).
    const selected = { ...s, target: e.id, combat: { ...s.combat, firing: true } };
    expect(shotsByGun(run(selected, 3 * SECOND, () => aimAt(e.x, e.y, [])).events)).toEqual({});
  });

  it('fires into open space when the reticle is on nothing: the guns heat, nothing is hit', () => {
    const s = withHostile(pilot(content, BURRO, { 'weapon-1': AC, 'weapon-2': AC }), 0, -150);
    const out = run(s, 2 * SECOND, (x) => aimAt(x.ship.x + 300, x.ship.y + 10, ['left', 'right']));
    expect(shotsByGun(out.events)).toEqual({});
    expect(hull(out.state)).toBe(hull(s));
    expect(out.state.systems.heat).toBeGreaterThan(0);
    expect(manualGuns(content, s, shipStats(content, s), { x: s.ship.x + 300, y: s.ship.y, held: ['left'] }, gunsLive(s)).map((g) => [g.group, g.firing, g.target])).toEqual([['left', true, null], ['right', false, null]]);
  });

  it('keeps the domain\'s accuracy: aiming at a hostile lands and misses exactly the shots the auto-aim does on it', () => {
    const s = withHostile(pilot(content, NEEDLE, { 'weapon-1': AC, 'weapon-2': AC }), 150, 0);
    const e = s.encounter.enemy!;
    const keep = (events: readonly GameEvent[]) => events.filter((x) => x.type === 'ShotLanded' || x.type === 'ShotMissed' || x.type === 'HostileHit');
    const auto = run({ ...s, target: e.id, combat: { ...s.combat, firing: true } }, 4 * SECOND, () => HOLD);
    const manual = run(s, 4 * SECOND, () => aimAt(e.x, e.y, ['left', 'right', 'centre']));
    expect(keep(manual.events)).toEqual(keep(auto.events));
    expect(hull(manual.state)).toBe(hull(auto.state));
    expect(manual.state.systems.heat).toBe(auto.state.systems.heat);
  });

  it('launches missiles only with a hostile to lock: the reticle on it, inside the rack\'s arc and range', () => {
    const s = withHostile(pilot(content, BURRO, { 'weapon-1': AC, 'weapon-2': MISSILES }), 0, -200);
    const e = s.encounter.enemy!;
    const launched = (events: readonly GameEvent[]) => events.filter((x) => x.type === 'MissileLaunched').length;
    expect(launched(run(s, 4 * SECOND, () => aimAt(e.x, e.y, ['missiles'])).events)).toBeGreaterThan(0);
    expect(launched(run(s, 4 * SECOND, (x) => aimAt(x.ship.x + 300, x.ship.y + 300, ['missiles'])).events)).toBe(0);
    // Its gun group alone does not launch it.
    expect(launched(run(s, 4 * SECOND, () => aimAt(e.x, e.y, ['left', 'right', 'centre'])).events)).toBe(0);
  });

  it('is deterministic, and with no aim (Auto) a tick is exactly as before', () => {
    const s = withHostile(pilot(content, NEEDLE, { 'weapon-1': AC, 'weapon-2': AC }), 150, 0);
    const e = s.encounter.enemy!;
    const a = run(s, 2 * SECOND, () => aimAt(e.x, e.y, ['right']));
    const b = run(s, 2 * SECOND, () => aimAt(e.x, e.y, ['right']));
    expect(b.state).toEqual(a.state);
    const fighting = { ...s, target: e.id, combat: { ...s.combat, firing: true } };
    const plain = run(fighting, 2 * SECOND, () => HOLD);
    expect(run(fighting, 2 * SECOND, () => ({ ...HOLD, aim: null })).state).toEqual(plain.state);
    // A bad aim (NaN) is no aim: Auto.
    expect(run(fighting, 2 * SECOND, () => ({ ...HOLD, aim: { x: Number.NaN, y: 0, held: ['right'] } })).state).toEqual(plain.state);
  });

  it('the audio fires what the domain fires', () => {
    const s = withHostile(pilot(content, NEEDLE, { 'weapon-1': AC, 'weapon-2': AC }), 150, 0);
    const e = s.encounter.enemy!;
    expect(playerFires(content, s, { x: e.x, y: e.y, held: ['left', 'right'] }).map((f) => f.slot)).toEqual(['weapon-2']);
    expect(playerFires(content, s, { x: e.x, y: e.y, held: [] })).toEqual([]);
  });
});

describe('manual aim: parts (src/domain/parts.ts)', () => {
  const GLASS = 'enemy.creature.glassmother';
  const ENC = 'encounter.test.glassmother';
  const glassPost = { type: 'encounter', id: ENC, enemy: GLASS, sector: SHALE, x: 0, y: 900, radius: 600, hullPermille: 1000 } as const;
  /** The Glassmother engaged, the ship 140 south of its post (inside the autocannons' 160) with two turrets, everything held still a moment. */
  function engaged(): GameState {
    let s = pilot(content, BURRO, { 'weapon-1': AC, 'weapon-2': AC });
    s = { ...s, ship: { ...s.ship, x: 0, y: 1040 } };
    s = applyEffects(content, s, [glassPost], []);
    s = run(s, 2, () => HOLD).state;
    expect(s.encounter.enemy?.def).toBe(GLASS);
    return s;
  }

  it('the reticle on a limb sends the hits to that limb; on the core, they glance off the guarded core', () => {
    const s = engaged();
    const boss = s.encounter.enemy!;
    // Aim at one limb, following it as the body moves.
    const limb = limbsOut(s, boss.id).sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0]!;
    const part = partOf(limb.group)!.part;
    const limbNow = (x: GameState): EnemyState | undefined => limbsOut(x, boss.id).find((l) => partOf(l.group)!.part === part);
    const onLimb = run(s, 3 * SECOND, (x) => {
      const l = limbNow(x) ?? limb;
      return aimAt(l.x, l.y, ['left', 'right']);
    });
    const limbHits = onLimb.events.filter((e) => e.type === 'HostileHit' && e.enemy === limb.id);
    expect(limbHits.length).toBeGreaterThan(0);
    expect(onLimb.events.some((e) => e.type === 'HostileHit' && e.enemy === boss.id)).toBe(false);
    // On the core (the reticle on the body away from every limb): hits land on the core and mostly glance off.
    const core = run(s, 3 * SECOND, (x) => aimAt(x.encounter.enemy!.x, x.encounter.enemy!.y, ['left', 'right']));
    const coreHits = core.events.filter((e) => e.type === 'HostileHit' && e.enemy === boss.id);
    expect(coreHits.length).toBeGreaterThan(0);
    expect(coreHits.every((e) => e.type === 'HostileHit' && e.deflected > 0)).toBe(true);
    expect(core.events.some((e) => e.type === 'HostileHit' && e.enemy === limb.id)).toBe(false);
  });
});

describe('manual aim: the application commands (src/application/game.ts)', () => {
  it('SetAim and FireGroups are validated, held only under manual aim, and ride into the tick', () => {
    const s = withHostile(pilot(content, NEEDLE, { 'weapon-1': AC, 'weapon-2': AC }), 150, 0);
    const e = s.encounter.enemy!;
    const game = new Game(content, s);
    const refused: string[] = [];
    game.onRejected((code) => refused.push(code));
    expect(game.aim({ type: 'FireGroups', groups: ['right'] }).ok).toBe(false);
    expect(game.aim({ type: 'SetAim', point: { x: Number.NaN, y: 0 } }).ok).toBe(false);
    expect(game.aim({ type: 'SetAim', point: { x: e.x, y: e.y } }).ok).toBe(true);
    expect(game.aim({ type: 'FireGroups', groups: ['right', 'sideways' as WeaponGroup] }).ok).toBe(false);
    expect(game.aim({ type: 'FireGroups', groups: ['right', 'left'] }).ok).toBe(true);
    expect(game.flight.aim).toEqual<AimInput>({ x: e.x, y: e.y, held: ['left', 'right'] });
    expect(refused).toEqual(['auto-aim', 'bad-aim', 'bad-aim']);
    const before = game.state.revision;
    for (let i = 0; i < 3 * SECOND; i++) game.step(HOLD);
    // The aim is input, not a state change: no revision, nothing saved; the hostile took fire.
    expect(game.state.revision).toBe(before);
    expect(hull(game.state)).toBeLessThan(hull(s));
    // Back to Auto: the aim and the held groups are gone, and a step fires nothing.
    expect(game.aim({ type: 'SetAim', point: null }).ok).toBe(true);
    expect(game.flight.aim).toBeNull();
    // (Shots already in the air land first: M7-COMBAT-PROJECTILES.)
    for (let i = 0; i < SECOND && game.state.systems.shots.some((x) => x.from === 'player' && x.hit && !x.passed); i++) game.step(HOLD);
    const h = hull(game.state);
    for (let i = 0; i < SECOND; i++) game.step({ ...HOLD, aim: { x: e.x, y: e.y, held: ['right'] } });
    expect(hull(game.state)).toBe(h);
  });

  it('the target card says how to fire under manual aim; other actions stay', () => {
    const view = { id: 'x', kind: 'ship', name: 'n', detail: '', sprite: null, status: [], distance: 1, x: 0, y: 0, radius: 1, action: { kind: 'attack', label: 'FIRE', enabled: true, reason: 'In range' } } as const;
    expect(withManualAim(view)?.action).toMatchObject({ label: 'AIM', enabled: false });
    expect(withManualAim({ ...view, action: { kind: 'dock', label: 'DOCK', enabled: true, reason: '' } })?.action.kind).toBe('dock');
    expect(withManualAim(null)).toBeNull();
  });
});
