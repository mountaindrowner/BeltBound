import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { HANDS_ON_GROUPS, STICK_BURST_TICKS, STICK_REACH_DEFAULT, STICK_SNAP_RADIANS, stickAim, stickReach, type WeaponGroup } from '../../src/domain/aim.ts';
import type { Content } from '../../src/domain/content-types.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { aimLineDots, RETICLE_REACH } from '../../src/render/aim-reticle.ts';
import { AimStick, AIM_STICK_RADIUS_CSS, AIM_STICK_TAP_MS } from '../../src/platform/input/aim-stick.ts';
import { PressRouter } from '../../src/platform/input/press-router.ts';
import { STICK_RADIUS_CSS, TouchControls } from '../../src/platform/input/touch-controls.ts';
import { must, openWorld } from './helpers.ts';

/**
 * B. Aim stick (M7-COMBAT-STYLES; paper docs/design/combat-variants-2026-12.md): on a touch screen FIRE is a second
 * stick. The pure snap rule (src/domain/aim.ts `stickAim`) and the pointer tracker (src/platform/input/aim-stick.ts);
 * the drag feeds the same aim input the PC mouse does, so the guns that can bear fire that way and no others.
 */

const content = bundledContent();
const SHALE = 'sector.anchor.shale-belt';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const AC = 'module.weapon.autocannon-mk1';
const WASP = 'hull.helix.wasp'; // weapon-1 fixed, -2 port, -3 starboard, -4 and -5 turrets
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;

function pilot(c: Content, hull: string, fit: Readonly<Record<string, string>>): GameState {
  let s = must(c, openWorld(createNewGame(c)), { type: 'SkipTutorial' });
  s = enterSector(c, s, SHALE, -1500, 1350, 0, []);
  const modules: Record<string, string> = {};
  const slots: Record<string, string> = {};
  Object.entries(fit).forEach(([slot, m], i) => {
    modules[`module-instance.${400 + i}`] = m;
    slots[slot] = `module-instance.${400 + i}`;
  });
  s = { ...s, hullId: hull, modules: { ...s.modules, ...modules }, fit: slots, fitVersion: s.fitVersion + 1, fireModes: {}, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(c, s);
  return { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

function foe(s: GameState, id: string, dx: number, dy: number): EnemyState {
  const d = content.enemies.get(SKIRMISHER)!;
  return { id, def: SKIRMISHER, x: s.ship.x + dx, y: s.ship.y + dy, heading: 0, hull: d.hull * 1000, shield: 0, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
}

const withFoes = (s: GameState, lead: EnemyState | null, wing: EnemyState[] = []): GameState => ({ ...s, encounter: { ...s.encounter, enemy: lead, wing, nextEnemy: 70 } });
const shotsBy = (events: readonly GameEvent[], gun: number): number => events.filter((e) => (e.type === 'ShotLanded' || e.type === 'ShotMissed') && e.shooter === 'player' && e.gun === gun).length;
/** Rounds a gun put out in a run: landed or gone by, and still on their way (M7-COMBAT-PROJECTILES: shots fly). */
const firedBy = (out: { state: GameState; events: readonly GameEvent[] }, gun: number): number => shotsBy(out.events, gun) + out.state.systems.shots.filter((x) => x.from === 'player' && x.gun === gun && out.state.tick < x.arriveTick).length;

/** Steps with every hostile pinned in place, so the geometry holds. */
function run(s: GameState, ticks: number, input: (x: GameState) => FlightInput): { state: GameState; events: GameEvent[] } {
  let x = s;
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    const lead = x.encounter.enemy;
    const out = stepWorld(content, x, input(x));
    x = out.state;
    if (lead !== null && x.encounter.enemy !== null) x = { ...x, encounter: { ...x.encounter, enemy: { ...x.encounter.enemy, x: lead.x, y: lead.y } } };
    events.push(...out.events);
  }
  return { state: x, events };
}

describe('the aim stick snap rule (src/domain/aim.ts stickAim)', () => {
  const s0 = pilot(content, WASP, { 'weapon-1': AC, 'weapon-2': AC, 'weapon-3': AC });
  const reach = stickReach(shipStats(content, s0));

  it('measures by the longest gun, and a ship with no gun by the default', () => {
    expect(reach).toBe(160);
    expect(stickReach({ weapons: [] })).toBe(STICK_REACH_DEFAULT);
  });

  it('a drag into open space aims along the line at the reach', () => {
    const a = stickAim(content, withFoes(s0, null), reach, 30, 0)!;
    expect(a.snapped).toBeNull();
    expect(a.x).toBeCloseTo(s0.ship.x + reach, 6);
    expect(a.y).toBeCloseTo(s0.ship.y, 6);
  });

  it('snaps onto a hostile near the line, and not onto one off it or out of reach', () => {
    // 120 east and 20 south: about 9.5 degrees off a drag due east, inside the snap with its size.
    const near = withFoes(s0, foe(s0, 'enemy.instance.61', 120, 20));
    expect(stickAim(content, near, reach, 44, 0)).toEqual({ x: s0.ship.x + 120, y: s0.ship.y + 20, snapped: 'enemy.instance.61' });
    // Due north of the ship: a drag east does not take it.
    expect(stickAim(content, withFoes(s0, foe(s0, 'enemy.instance.62', 0, -120)), reach, 44, 0)!.snapped).toBeNull();
    // On the line but far past the reach.
    expect(stickAim(content, withFoes(s0, foe(s0, 'enemy.instance.63', 400, 0)), reach, 44, 0)!.snapped).toBeNull();
    // A dead one is not snapped onto.
    expect(stickAim(content, withFoes(s0, { ...foe(s0, 'enemy.instance.64', 100, 0), hull: 0 }), reach, 44, 0)!.snapped).toBeNull();
    expect(STICK_SNAP_RADIANS).toBeLessThan(0.25);
  });

  it('of two hostiles near the line, the one closer to the line wins, then the nearer, then by id', () => {
    // 61's edge (the skirmisher's radius 22 and the slack) sits just off the line; 62's is on it.
    const two = withFoes(s0, foe(s0, 'enemy.instance.61', 120, 30), [foe(s0, 'enemy.instance.62', 140, 2)]);
    expect(stickAim(content, two, reach, 1, 0)!.snapped).toBe('enemy.instance.62');
    const tie = withFoes(s0, foe(s0, 'enemy.instance.62', 100, 0), [foe(s0, 'enemy.instance.61', 140, 0)]);
    expect(stickAim(content, tie, reach, 1, 0)!.snapped).toBe('enemy.instance.62');
  });

  it('refuses a drag with no direction or a non-finite one, and is deterministic', () => {
    const near = withFoes(s0, foe(s0, 'enemy.instance.61', 120, 20));
    for (const [dx, dy] of [[0, 0], [NaN, 1], [1, Infinity], [-Infinity, 0]] as const) expect(stickAim(content, near, reach, dx, dy)).toBeNull();
    expect(stickAim(content, near, NaN, 1, 0)).toBeNull();
    expect(stickAim(content, near, 0, 1, 0)).toBeNull();
    expect(stickAim(content, near, reach, 20, 3)).toEqual(stickAim(content, near, reach, 20, 3));
  });
});

describe('a drag aims the guns that can bear (the same aim input as the PC mouse)', () => {
  // Port (left) gun weapon-2, starboard (right) gun weapon-3, nose gun weapon-1; the turrets are empty.
  const s0 = pilot(content, WASP, { 'weapon-1': AC, 'weapon-2': AC, 'weapon-3': AC });
  const stats = shipStats(content, s0);
  const index = (slot: string): number => stats.weapons.findIndex((w) => w.slot === slot);

  it('dragging toward a hostile on the left fires the guns that bear that way and not the far side', () => {
    // The ship faces north (heading 0); a skirmisher 110 to the west.
    const s = withFoes(s0, foe(s0, 'enemy.instance.61', -110, 0));
    const a = stickAim(content, s, stickReach(stats), -40, 3)!;
    expect(a.snapped).toBe('enemy.instance.61');
    const out = run(s, 60, () => ({ ...HOLD, aim: { x: a.x, y: a.y, held: [...HANDS_ON_GROUPS] } }));
    expect(shotsBy(out.events, index('weapon-2'))).toBeGreaterThan(0);
    expect(shotsBy(out.events, index('weapon-3'))).toBe(0);
  });

  it('a drag back to the middle (nothing held) fires nothing', () => {
    const s = withFoes(s0, foe(s0, 'enemy.instance.61', -110, 0));
    const held: readonly WeaponGroup[] = [];
    const out = run(s, 60, () => ({ ...HOLD, aim: { x: s.ship.x - 110, y: s.ship.y, held } }));
    expect(out.events.filter((e) => (e.type === 'ShotLanded' || e.type === 'ShotMissed') && e.shooter === 'player').length).toBe(0);
  });

  it('a tap burst lasts long enough for a round from each gun that bears', () => {
    expect(STICK_BURST_TICKS).toBe(18);
    const s = withFoes(s0, foe(s0, 'enemy.instance.61', 0, -120));
    const out = run(s, STICK_BURST_TICKS, () => ({ ...HOLD, aim: { x: s.ship.x, y: s.ship.y - 120, held: [...HANDS_ON_GROUPS] } }));
    expect(firedBy(out, index('weapon-1'))).toBeGreaterThan(0);
  });
});

describe('the aim stick tracker (src/platform/input/aim-stick.ts)', () => {
  it('a quick lift is a tap; a slow one is not', () => {
    const a = new AimStick();
    a.down(5, 700, 300, 0);
    expect(a.view.phase).toBe('pressing');
    a.up(5, 120);
    expect(a.takeTaps()).toBe(1);
    expect(a.takeTaps()).toBe(0);
    a.down(5, 700, 300, 1000);
    a.up(5, 1000 + AIM_STICK_TAP_MS + 1);
    expect(a.takeTaps()).toBe(0);
  });

  it('a drag aims (clamped to the stick), back to the middle cancels until the lift, and neither is a tap', () => {
    const a = new AimStick();
    a.down(5, 700, 300, 0);
    a.move(5, 700 - 30, 300);
    expect(a.view).toEqual({ phase: 'aiming', dx: -30, dy: 0 });
    a.move(5, 700 - 200, 300);
    expect(a.view.dx).toBeCloseTo(-AIM_STICK_RADIUS_CSS, 6);
    a.move(5, 703, 301);
    expect(a.view).toEqual({ phase: 'cancelled', dx: 0, dy: 0 });
    // Out again after a cancel stays cancelled: the finger must lift.
    a.move(5, 650, 300);
    expect(a.view.phase).toBe('cancelled');
    a.up(5, 100);
    expect(a.takeTaps()).toBe(0);
    expect(a.view.phase).toBe('idle');
  });

  it('only its own finger moves it; a cancel is never a tap; bad numbers are ignored', () => {
    const a = new AimStick();
    a.down(5, 700, 300, 0);
    a.down(6, 10, 10, 0);
    a.move(6, 600, 300);
    expect(a.view.phase).toBe('pressing');
    a.move(5, NaN, 300);
    expect(a.view.phase).toBe('pressing');
    a.cancel(5);
    expect(a.takeTaps()).toBe(0);
    expect(a.view.phase).toBe('idle');
  });

  it('works while another finger holds the move stick (each pointer is its own)', () => {
    const stick = new TouchControls({ width: 844, height: 390, mirrored: false });
    const buttons = new PressRouter();
    const aim = new AimStick();
    stick.pointerDown(11, 120, 300, 0);
    stick.pointerMove(11, 120 + STICK_RADIUS_CSS, 300);
    // A second finger lands on FIRE (a hold for the press router, the aim stick's finger) and drags up and left.
    expect(buttons.down(12, 'act-main', 'hold')).toEqual([{ type: 'hold-start', control: 'act-main' }]);
    aim.down(12, 760, 320, 10);
    aim.move(12, 730, 290);
    expect(aim.view.phase).toBe('aiming');
    expect(stick.read().thrust.x).toBeCloseTo(1, 6);
    stick.pointerMove(11, 120, 300 - STICK_RADIUS_CSS);
    expect(stick.read().thrust.y).toBeCloseTo(-1, 6);
    expect(aim.view.dx).toBe(-30);
    // Lifting the stick keeps the aim; lifting FIRE ends both.
    stick.pointerUp(11, 500);
    expect(aim.view.phase).toBe('aiming');
    aim.up(12, 600);
    expect(buttons.up(12, 'act-main')).toEqual([{ type: 'hold-end', control: 'act-main' }]);
    expect(aim.view.phase).toBe('idle');
  });
});

describe('the aim line (src/render/aim-reticle.ts aimLineDots)', () => {
  it('runs from the ship toward the aim on whole pixels, stopping short of the reticle', () => {
    const dots = aimLineDots(0, 0, 100, 0);
    expect(dots.length).toBeGreaterThan(5);
    for (const d of dots) {
      expect(Number.isInteger(d.x) && Number.isInteger(d.y)).toBe(true);
      expect(d.x).toBeLessThan(100 - RETICLE_REACH);
    }
    expect(aimLineDots(0, 0, 10, 0)).toEqual([]);
    expect(aimLineDots(0, 0, NaN, 0)).toEqual([]);
  });
});
