import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { advancedStats, basicStats, heatView, selectHud, selectTarget, selectWorkshop } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { makeEdition } from '../../src/content/editions.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content, DamageType } from '../../src/domain/content-types.ts';
import { evasionPermille } from '../../src/domain/accuracy.ts';
import { applyDamage, applyHit, defencesFor, NO_DEFENCES, passThrough, recharge, shotDamage, tickDamage } from '../../src/domain/damage.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { HOSTILE_AT_REST, QUIET_SYSTEMS, type EnemyState, type GameEvent, type GameState } from '../../src/domain/state.ts';
import { evaluateFit, flightProfile, shipStats, slotBlocker, sustainedShare } from '../../src/domain/stats.ts';
import { adapt, enemyDefences, heatOutputPermille, playerDefences, takeHullLoss } from '../../src/domain/systems.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { launchingGun, missileDrawPoint, missileLaunchTick, MISSILE_LAUNCH_EASE, muzzleOffset } from '../../src/render/weapon-fx.ts';
import { kitPlacements, tracerStyle, weaponMounts } from '../../src/render/weapon-mounts.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { aimAtTarget, assertInvariants, flyTo, must, openWorld, rawContent } from './helpers.ts';

/**
 * M4-13 combat depth: damage types and resistances, shields as a system, armour and adaptive plating, point defence
 * against missiles, the shared heat budget, subsystem damage, the phase screen, the weapon catalogue and its
 * editions, sizes and slot rules, the Workshop and HUD views, and save schema 17.
 */

const content = bundledContent();
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const SECOND = 30;
const AC = 'module.weapon.autocannon-mk1';
const PL = 'module.weapon.pulse-laser-mk1';
const ION = 'module.weapon.ion-cannon-mk1';
const RAIL = 'module.weapon.railgun-mk1';
const MSL = 'module.weapon.missile-rack-mk1';
const LANCE = 'module.weapon.plasma-lance-mk1';
const SHIELD = 'module.defence.shield-booster';
const ARMOUR = 'module.defence.armour-tile';
const ADAPTIVE = 'module.defence.adaptive-plating';
const PD = 'module.defence.point-defence';
const SINK = 'module.defence.thermal-sink';
const PHASE = 'module.defence.phase-screen';
const SHALE = 'sector.anchor.shale-belt';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const MISSILER = 'enemy.red-wake.missile-raider';

/** A pilot past onboarding in open Shale space, flying `hull` with `fit` (slot -> module), at full hull and shield. */
function pilot(fit: Readonly<Record<string, string>>, hull = 'hull.ragline.jackal', c: Content = content): GameState {
  let s = must(c, openWorld(createNewGame(c)), { type: 'SkipTutorial' });
  s = enterSector(c, s, SHALE, -1500, 1350, 0, []);
  const modules: Record<string, string> = {};
  const f: Record<string, string> = {};
  Object.entries(fit).forEach(([slot, m], i) => {
    modules[`module-instance.${100 + i}`] = m;
    f[slot] = `module-instance.${100 + i}`;
  });
  s = { ...s, hullId: hull, modules, fit: f, fitVersion: s.fitVersion + 1, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(c, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

/** A hostile in the lead slot, `dx` east of the ship, selected. */
function withRaider(s: GameState, def: string, dx: number, patch: Partial<EnemyState> = {}): GameState {
  const d = content.enemies.get(def)!;
  const enemy: EnemyState = { id: 'enemy.instance.50', def, x: s.ship.x + dx, y: s.ship.y, heading: 0, hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, ...patch };
  return { ...s, target: enemy.id, encounter: { ...s.encounter, enemy, nextEnemy: 51 } };
}

function run(start: GameState, ticks: number, input: (s: GameState) => typeof HOLD | { thrust: { x: number; y: number }; brake: boolean } = () => HOLD, c: Content = content): { state: GameState; events: GameEvent[] } {
  let s = start;
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    const out = stepWorld(c, s, input(s));
    s = out.state;
    events.push(...out.events);
  }
  return { state: s, events };
}

const roundTrip = (s: GameState): GameState => {
  const d = decodeSave(encodeSave(s, 9, 1), content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return d.value.state;
};

/** The selected hostile, frozen in place (no movement, never shooting back): only the player's guns act on it. */
const frozen = (s: GameState): GameState => ({ ...s, encounter: { ...s.encounter, enemy: s.encounter.enemy === null ? null : { ...s.encounter.enemy, disabledUntilTick: 0 } } });

// ---------------------------------------------------------------------------------------------------

describe('damage types and resistances (content/combat.json; masterplan §9 caps)', () => {
  it('documents four types and the masterplan caps', () => {
    expect(content.combat.damageTypes.map((d) => d.id)).toEqual(['kinetic', 'energy', 'ion', 'explosive']);
    expect(content.combat.caps).toEqual({ typeResistPermille: 500, armourPermille: 600, mitigationPermille: 750 });
    // Each existing gun keeps its identity: kinetic autocannon good on hull, energy laser on shields, ion disables.
    const w = (id: string) => content.modules.get(id)!.effects.weapon!;
    expect([w(AC).type, w(AC).hullPermille > 1000, w(AC).shieldPermille < 1000]).toEqual(['kinetic', true, true]);
    expect([w(PL).type, w(PL).shieldPermille > 1000]).toEqual(['energy', true]);
    expect([w(ION).type, w(ION).disablePermille]).toEqual(['ion', 2000]);
    expect([w(MSL).type, w(MSL).missile !== null]).toEqual(['explosive', true]);
  });

  it('with no resistances the damage is exactly the M4-09c rule', () => {
    const cannon = content.modules.get(AC)!.effects.weapon!;
    expect(applyHit(cannon, { shield: 10_000, hull: 50_000 })).toEqual({ shield: 9_547, hull: 50_000, toShield: 453, toHull: 0, deflected: 0 });
    expect(passThrough(NO_DEFENCES, 'kinetic')).toEqual({ shield: 1000, hull: 1000 });
  });

  it('shields meet their resistance for the type; hull meets armour and resistance multiplied; everything is capped', () => {
    const caps = content.combat.caps;
    const d = defencesFor(caps, 200, { kinetic: 0, energy: 400, ion: 0, explosive: 0 }, { kinetic: 250, energy: 0, ion: 0, explosive: 0 });
    // Shield: energy resisted 40%.
    expect(passThrough(d, 'energy').shield).toBe(600);
    // Hull: (1 - 0.2) x (1 - 0.25) = 0.6 passes for kinetic, 0.8 for energy.
    expect(passThrough(d, 'kinetic').hull).toBe(600);
    expect(passThrough(d, 'energy').hull).toBe(800);
    // Clamped: armour 90% becomes 60%, a type 90% becomes 50%, and together they never stop more than 75%.
    const over = defencesFor(caps, 900, { kinetic: 900, energy: 0, ion: 0, explosive: 0 }, { kinetic: 900, energy: 0, ion: 0, explosive: 0 });
    expect([over.armourPermille, over.shieldResist.kinetic, over.hullResist.kinetic]).toEqual([600, 500, 500]);
    expect(passThrough(over, 'kinetic')).toEqual({ shield: 500, hull: 250 });
    // A hit always lands at least one milli-point, and what armour turned aside is reported (sparks).
    const tiny = applyDamage(1, { type: 'kinetic', hullPermille: 1000, shieldPermille: 1000 }, { shield: 0, hull: 10_000 }, over);
    expect(tiny.toHull).toBe(1);
    const big = applyDamage(10_000, { type: 'kinetic', hullPermille: 1000, shieldPermille: 1000 }, { shield: 0, hull: 100_000 }, over);
    expect([big.toHull, big.deflected]).toEqual([2_500, 7_500]);
  });

  it('content refuses resistances over the caps', () => {
    const raw = rawContent() as ReturnType<typeof rawContent> & { enemies: { enemies: { id: string; defence?: unknown }[] } };
    raw.enemies.enemies.find((e) => e.id === SKIRMISHER)!.defence = { armourPermille: 700, shieldResist: { energy: 600 }, hullResist: {} };
    expect(() => loadContent(raw)).toThrow(/armour 700 is over the 600 cap[\s\S]*energy resistance 600 is over the 500 cap/);
  });

  it('a Helix shield frigate shrugs off lasers on its shields, kinetic and ion cut through', () => {
    const frigate = content.enemies.get('enemy.helix.shield-frigate')!;
    const d = enemyDefences(content, frigate);
    expect(passThrough(d, 'energy').shield).toBeLessThan(passThrough(d, 'kinetic').shield);
    expect(frigate.defence.pointDefence).not.toBeNull();
    // Red Wake raiders: thin shields, a heavy welded hull.
    const sk = content.enemies.get(SKIRMISHER)!;
    expect(sk.defence.armourPermille).toBeGreaterThan(0);
    expect(sk.shield).toBeLessThan(sk.hull / 2);
  });

  it('slow-tracking guns miss small, quick ships more (M6-COMBAT-04: tracking scales evasion), and nothing still', () => {
    const rail = content.modules.get(RAIL)!.effects.weapon!;
    const ac = content.modules.get(AC)!.effects.weapon!;
    const quick = (w: typeof rail, radius: number): number => evasionPermille(content.combat, radius, 160, 100, w);
    expect(quick(rail, 9)).toBeGreaterThan(quick(ac, 9));
    expect(quick(rail, 9)).toBe(Math.floor((quick({ ...rail, trackingPermille: 1000 }, 9) * (2000 - rail.trackingPermille)) / 1000));
    // A big ship slips less than a small one; a target holding course slips nothing.
    expect(quick(rail, 50)).toBeLessThan(quick(rail, 9));
    expect(evasionPermille(content.combat, 9, 0, 100, rail)).toBe(0);
  });
});

describe('shields as a system', () => {
  it('a booster adds capacity; recharge waits its delay then runs at its rate; a Precision edition recovers sooner and faster', () => {
    const bare = shipStats(content, pilot({ 'weapon-1': AC }));
    const boosted = shipStats(content, pilot({ 'weapon-1': AC, 'utility-1': SHIELD }));
    const precise = shipStats(content, pilot({ 'weapon-1': AC, 'utility-1': `${SHIELD}.precision` }));
    expect(boosted.shieldMax).toBe(bare.shieldMax + 40);
    expect([bare.shieldRechargePermille, bare.shieldDelayTicks]).toEqual([40, 5 * SECOND]);
    expect(precise.shieldMax).toBeLessThan(boosted.shieldMax);
    expect(precise.shieldRechargePermille).toBeGreaterThan(bare.shieldRechargePermille);
    expect(precise.shieldDelayTicks).toBeLessThan(bare.shieldDelayTicks);
    // Recharge: nothing during the delay, then the rate.
    expect(recharge(10_000, 150, 0, bare.shieldDelayTicks - 1)).toBe(10_000);
    expect(recharge(10_000, 150, 0, bare.shieldDelayTicks)).toBe(10_000 + Math.floor((150_000 * 40) / 30_000));
    // In play: a hurt shield on a Precision booster starts climbing before the standard delay is up.
    let s = pilot({ 'weapon-1': AC, 'utility-1': `${SHIELD}.precision` });
    s = { ...s, combat: { ...s.combat, shield: 10_000, lastHitTick: s.tick } };
    const later = run(s, precise.shieldDelayTicks + 3).state;
    expect(later.combat.shield).toBeGreaterThan(10_000);
  });

  it('with the shield generator knocked out it does not recharge', () => {
    let s = pilot({ 'weapon-1': AC });
    s = { ...s, combat: { ...s.combat, shield: 10_000, lastHitTick: 0 }, tick: 1000, systems: { ...s.systems, subsystems: { engines: 0, weapons: 0, shields: 1200 } } };
    expect(run(s, 30).state.combat.shield).toBe(10_000);
    // Its own HUD row since M6-COMBAT-03: the countdown and why it happened.
    expect(selectHud(content, s).outages.map((o) => o.label)).toEqual(['ARCSHELL GENERATOR DOWN 7s']);
    expect(selectHud(content, s).outages[0]!.reason).toMatch(/hull damage.*No recharge/i);
    expect(selectHud(content, s).alert).toBeNull();
  });
});

describe('armour and adaptive plating', () => {
  it('an armour tile adds hull, turns aside part of every hull hit (kinetic most), and costs speed', () => {
    const bare = shipStats(content, pilot({ 'weapon-1': AC }));
    const plated = shipStats(content, pilot({ 'weapon-1': AC, 'utility-1': ARMOUR }));
    expect(plated.hullMax).toBe(bare.hullMax + 30);
    expect(plated.defences.armourPermille).toBe(120);
    expect(plated.defences.hullResist.kinetic).toBe(150);
    expect(plated.speedPercent).toBe(bare.speedPercent - 6);
    // A raider's kinetic fire on the plated hull: less hull lost than on the bare one, for the same shot.
    const shot = content.enemies.get(SKIRMISHER)!.weapon;
    const onBare = applyHit(shot, { shield: 0, hull: 200_000 }, 1000, bare.defences);
    const onPlate = applyHit(shot, { shield: 0, hull: 200_000 }, 1000, plated.defences);
    expect(onPlate.toHull).toBeLessThan(onBare.toHull);
    expect(onPlate.deflected).toBeGreaterThan(0);
  });

  it('taking the plate off at the yard brings the hull down to the new maximum', () => {
    let s = pilot({ 'weapon-1': AC, 'utility-1': ARMOUR });
    s = { ...s, dockedAt: 'station.anchor.dock-nine', sectorId: 'sector.anchor.dock-nine' };
    const off = must(content, s, { type: 'Uninstall', slot: 'utility-1', expectedFitVersion: s.fitVersion });
    expect(off.combat.hull).toBe(shipStats(content, off).hullMax * 1000);
  });

  it('adaptive plating hardens toward the type it is taking, starts again on a new type, and stops at its cap', () => {
    const stats = shipStats(content, pilot({ 'weapon-1': AC, 'utility-1': ADAPTIVE }));
    let sys = QUIET_SYSTEMS;
    for (let i = 0; i < 4 * SECOND; i++) sys = adapt(stats, sys, 'energy');
    expect(sys.adaptive).toEqual({ type: 'energy', permille: 300 });
    const d = playerDefences(content, stats, sys);
    expect(d.hullResist.energy).toBe(300);
    expect(passThrough(d, 'energy').hull).toBeLessThan(passThrough(d, 'kinetic').hull);
    sys = adapt(stats, sys, 'kinetic');
    expect(sys.adaptive).toEqual({ type: 'kinetic', permille: 5 });
    // Without the plating nothing hardens.
    expect(adapt(shipStats(content, pilot({ 'weapon-1': AC })), QUIET_SYSTEMS, 'energy')).toBe(QUIET_SYSTEMS);
  });

  it('only one adaptive plating per ship, with the reason', () => {
    const blocked = slotBlocker(content, 'hull.ragline.jackal', 'utility-2', ADAPTIVE, { 'utility-1': ADAPTIVE });
    expect(blocked).toBe('Only one Adaptive plating per ship');
  });
});

describe('missiles and point defence', () => {
  it('a missile rack launches homing salvos on its cadence that land through the target\'s defences', () => {
    let s = must(content, withRaider(pilot({ 'weapon-1': MSL }), SKIRMISHER, 200), { type: 'SetFiring', firing: true });
    s = frozen(s);
    const out = run(s, 3 * SECOND);
    const launched = out.events.filter((e) => e.type === 'MissileLaunched');
    expect(launched.length).toBeGreaterThanOrEqual(1);
    expect(launched.length).toBeLessThanOrEqual(3);
    expect(out.events.some((e) => e.type === 'MissileHit' && e.target === 'enemy.instance.50')).toBe(true);
    const def = content.enemies.get(SKIRMISHER)!;
    const e = out.state.encounter.enemy!;
    expect(e.hull + e.shield).toBeLessThan((def.hull + def.shield) * 1000);
    assertInvariants(content, out.state);
  });

  it('point defence shoots incoming missiles down: a fitted turret takes fewer hits from a missile raider', () => {
    const fight = (fit: Record<string, string>) => {
      let s = withRaider(pilot(fit), MISSILER, 180, { mode: 'attack' });
      s = { ...s, target: null };
      return run(s, 20 * SECOND);
    };
    const bare = fight({ 'weapon-1': AC });
    const guarded = fight({ 'weapon-1': AC, 'utility-1': PD });
    const hits = (log: { events: GameEvent[] }) => log.events.filter((e) => e.type === 'MissileHit' && e.target === 'player').length;
    expect(bare.events.some((e) => e.type === 'MissileLaunched')).toBe(true);
    expect(guarded.events.filter((e) => e.type === 'MissileIntercepted' && e.by === 'player').length).toBeGreaterThan(0);
    expect(hits(guarded)).toBeLessThan(hits(bare));
    expect(bare.events.some((e) => e.type === 'MissileIntercepted')).toBe(false);
  });

  // Builds the whole art set (buildArt), like the other art-reading tests: its own time budget.
  it('a missile leaves its rack\'s muzzle, not the ship\'s centre, and eases onto its flight path (M6-FIX-01)', { timeout: 30_000 }, () => {
    // Racks on the turret (weapon-1) and the starboard mount (weapon-3), a gun to port: the raider is to starboard, so
    // both racks bear. Each missile is traced to the rack that launched it. On the Bastion, whose first three mounts are
    // a turret, a port and a starboard gun (M6-HARDPOINTS-01: the Jackal, flown here before, has two starboard mounts).
    const BASTION = 'hull.helix.bastion';
    let s = must(content, withRaider(pilot({ 'weapon-1': MSL, 'weapon-2': AC, 'weapon-3': MSL }, BASTION), SKIRMISHER, 240), { type: 'SetFiring', firing: true });
    s = frozen(s);
    const stats = shipStats(content, s);
    expect(stats.weapons.map((w) => w.slot)).toEqual(['weapon-1', 'weapon-2', 'weapon-3']);
    const seen = new Map<string, number>();
    for (let i = 0; i < 4 * SECOND; i++) {
      const out = stepWorld(content, s, HOLD);
      s = out.state;
      for (const e of out.events) {
        if (e.type !== 'MissileLaunched' || e.from !== 'player') continue;
        const m = s.systems.missiles.find((x) => x.id === e.missile)!;
        // The event names the rack (M7-COMBAT-HANDSON: racks launch when loaded, not on a staggered beat).
        const gun = e.gun!;
        expect(stats.weapons[gun]!.def.missile).not.toBeNull();
        expect(missileLaunchTick(m.expiresTick, stats.weapons[gun]!.def.missile!)).toBe(s.tick);
        seen.set(e.missile, gun);
      }
    }
    // Both racks fired, each when loaded; the autocannon never launches.
    expect(new Set(seen.values())).toEqual(new Set([0, 2]));
    // Drawn from the muzzle: the Bastion's weapon-3 anchor and the pod's barrel, at launch; on its simulated point after the ease.
    const art = buildArt();
    const meta = art.sprites.get(content.hulls.get(BASTION)!.sprite)!;
    const mount = weaponMounts(meta, ['weapon-1', 'weapon-2', 'weapon-3'])[2]!;
    expect(mount.anchored).toBe(true);
    const muzzle = muzzleOffset(mount.x, mount.y, 0, 0, 3);
    expect(Math.hypot(muzzle.x, muzzle.y)).toBeGreaterThan(2);
    expect(missileDrawPoint(100, 50, muzzle, 0)).toEqual({ x: 100 + muzzle.x, y: 50 + muzzle.y });
    const half = missileDrawPoint(100, 50, muzzle, MISSILE_LAUNCH_EASE / 2);
    expect(Math.hypot(half.x - 100, half.y - 50)).toBeCloseTo(Math.hypot(muzzle.x, muzzle.y) / 2, 5);
    expect(missileDrawPoint(100, 50, muzzle, MISSILE_LAUNCH_EASE)).toEqual({ x: 100, y: 50 });
    expect(missileDrawPoint(100, 50, null, 0)).toEqual({ x: 100, y: 50 });
    // A missile from a fit that no longer has its rack is drawn where it flies.
    expect(launchingGun(shipStats(content, pilot({ 'weapon-1': AC })).weapons, s.tick + 30)).toBe(-1);
  });

  it('missiles in flight round-trip through a save, and are gone when you dock', () => {
    let s = must(content, withRaider(pilot({ 'weapon-1': MSL }), SKIRMISHER, 260), { type: 'SetFiring', firing: true });
    s = frozen(s);
    let flying = s;
    for (let i = 0; i < 3 * SECOND && flying.systems.missiles.length === 0; i++) flying = stepWorld(content, flying, HOLD).state;
    expect(flying.systems.missiles.length).toBeGreaterThan(0);
    expect(roundTrip(flying)).toEqual(flying);
    const docked = run({ ...flying, dockedAt: 'station.anchor.dock-nine', encounter: { ...flying.encounter, enemy: null }, target: null, combat: { ...flying.combat, firing: false } }, 1).state;
    expect(docked.systems.missiles).toEqual([]);
  });
});

describe('heat: the shared 0-100 budget (masterplan §8, §9)', () => {
  it('guns heat the ship while they fire, give 80% from the soft mark, lock out at the top and resume below the mark', () => {
    // Three guns on a Shade out-heat its cooling (M6-HARDPOINTS-01: a Jackal now carries two, which stay inside its cooling).
    // A practically unkillable, harmless target so the guns keep firing: a content copy with a huge hull.
    const raw = rawContent() as ReturnType<typeof rawContent> & { enemies: { enemies: { id: string; hull: number; weapon: { dps: number } }[] } };
    const sk = raw.enemies.enemies.find((e) => e.id === SKIRMISHER)!;
    sk.hull = 100_000;
    sk.weapon.dps = 1;
    const tough = loadContent(raw);
    let s = must(tough, withRaider(pilot({ 'weapon-1': AC, 'weapon-2': PL, 'weapon-3': PL }, 'hull.ragline.shade', tough), SKIRMISHER, 120, { hull: 100_000_000 }), { type: 'SetFiring', firing: true });
    const events: GameEvent[] = [];
    let soft = false;
    let lockedAt = -1;
    let t = 0;
    for (; t < 30 * SECOND; t++) {
      // The pilot keeps the nose on it so every gun bears (turning is fully manual, M6-COMBAT-01b).
      const out = stepWorld(tough, s, aimAtTarget(s));
      events.push(...out.events);
      if (heatOutputPermille(tough.combat, out.state.systems) === tough.combat.heat.softOutputPermille) soft = true;
      if (lockedAt < 0 && out.events.some((e) => e.type === 'Overheated')) lockedAt = out.state.tick;
      s = out.state;
      if (events.some((e) => e.type === 'HeatRecovered')) break;
    }
    expect(soft).toBe(true);
    expect(lockedAt).toBeGreaterThan(0);
    expect(events.filter((e) => e.type === 'HeatRecovered')).toHaveLength(1);
    // Locked for at least the lock time, and it resumed below the resume mark.
    expect(s.tick - lockedAt).toBeGreaterThanOrEqual(tough.combat.heat.lockSeconds * SECOND);
    expect(s.systems.heat).toBeLessThan(tough.combat.heat.resumeBelow * 1000);
    // While locked, the guns did nothing: no shot fired between the lock and the recovery (M7-COMBAT-PROJECTILES: shots
    // fired before the lock still land as they arrive).
    const lockIndex = events.findIndex((e) => e.type === 'Overheated');
    const recoverIndex = events.findIndex((e) => e.type === 'HeatRecovered');
    const locked = events.slice(lockIndex + 1, recoverIndex);
    expect(locked.some((e) => (e.type === 'ShotLanded' || e.type === 'ShotMissed') && e.shooter === 'player' && e.tick > lockedAt)).toBe(false);
  });

  it('one gun on a small hull never overheats; a thermal sink raises cooling; the Workshop states the sustained share', () => {
    const kestrel = shipStats(content, pilot({ 'weapon-1': AC, 'mining-1': 'module.mining.laser-mk2' }, 'hull.union.kestrel'));
    expect(kestrel.heat.weapons).toBeLessThanOrEqual(kestrel.heat.coolingActive);
    expect(kestrel.heat.mining).toBeLessThanOrEqual(kestrel.heat.coolingActive);
    expect(kestrel.sustainedDps).toBe(kestrel.weaponDps);
    // Three guns on a Shade (M6-HARDPOINTS-01: the Jackal, flown here before, has two mounts now).
    const hot = shipStats(content, pilot({ 'weapon-1': AC, 'weapon-2': PL, 'weapon-3': PL }, 'hull.ragline.shade'));
    const sunk = shipStats(content, pilot({ 'weapon-1': AC, 'weapon-2': PL, 'weapon-3': PL, 'utility-1': SINK }, 'hull.ragline.shade'));
    expect(sunk.heat.coolingActive).toBe(hot.heat.coolingActive + 8);
    expect(hot.sustainedDps).toBeLessThan(hot.weaponDps);
    expect(sunk.sustainedDps).toBeGreaterThan(hot.sustainedDps);
    expect(sustainedShare(10, 20, 30, content.combat.heat)).toBe(1000);
    const rows = advancedStats(content, hot);
    expect(rows.map((r) => r.label)).toEqual(expect.arrayContaining(['Heat', 'Heat lock', 'Sustained damage', 'Effective range', 'Damage types', 'Tracking', 'Arcshell recovery', 'Armour', 'Mining', 'Power']));
    expect(rows.find((r) => r.label === 'Sustained damage')!.value).toBe(`${hot.sustainedDps}/s of ${hot.weaponDps}/s nominal (${Math.round(sustainedShare(hot.heat.weapons, hot.heat.coolingActive, hot.heat.coolingIdle, content.combat.heat) / 10)}%)`);
  });

  it('mining pauses while locked out and resumes by itself; docking cools the ship at once', () => {
    let s = pilot({ 'mining-1': 'module.mining.laser-mk1' }, 'hull.union.kestrel');
    s = { ...s, systems: { ...s.systems, heat: 100_000, overheatedTick: s.tick } };
    expect(heatView(content, s)).toMatchObject({ level: 'locked' });
    expect(heatView(content, s).label).toMatch(/^LOCKED \ds$/);
    const docked = run({ ...s, dockedAt: 'station.anchor.dock-nine' }, 1);
    expect(docked.state.systems.heat).toBe(0);
    expect(docked.state.systems.overheatedTick).toBeNull();
    expect(docked.events).toContainEqual({ type: 'HeatRecovered' });
  });

  it('a mining tool locked out by heat extracts nothing until it cools', () => {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    const rock = s.asteroids[0]!;
    s = flyTo(content, s, rock.x, rock.y, rock.radius + 20);
    s = must(content, s, { type: 'SelectTarget', target: rock.id });
    s = must(content, s, { type: 'StartMining' });
    const locked = { ...s, systems: { ...s.systems, heat: 100_000, overheatedTick: s.tick } };
    const out = run(locked, 2 * SECOND);
    expect(out.events.some((e) => e.type === 'OreExtracted')).toBe(false);
    expect(out.state.mining.active).toBe(true);
    const later = run(out.state, 6 * SECOND);
    expect(later.events.some((e) => e.type === 'HeatRecovered')).toBe(true);
    expect(later.events.some((e) => e.type === 'OreExtracted')).toBe(true);
  });
});

describe('subsystem damage (masterplan §9)', () => {
  it('every 30% of hull lost knocks out the next subsystem for a few seconds, one at a time, never for good', () => {
    const rules = content.combat;
    let rec = { subsystems: { engines: 0, weapons: 0, shields: 0 }, hullLoss: 0, nextSubsystem: 0 };
    const first = takeHullLoss(rules, rec, 30_000, 100, 10, 6);
    expect(first.down).toBe('engines');
    expect(first.record.subsystems.engines).toBe(10 + 6 * SECOND);
    rec = first.record;
    // While engines are out, more damage knocks nothing else out.
    const during = takeHullLoss(rules, rec, 90_000, 100, 20, 6);
    expect(during.down).toBeNull();
    // Once they are back, the next threshold takes the guns.
    const next = takeHullLoss(rules, during.record, 30_000, 100, 10 + 6 * SECOND, 6);
    expect(next.down).toBe('weapons');
  });

  it('engines down: the ship crawls; guns down: they hold fire; the HUD and target card say so with a countdown', () => {
    const stats = shipStats(content, pilot({ 'weapon-1': AC }));
    const crawl = flightProfile(stats, { speedPermille: content.combat.subsystems.enginesSpeedPermille, thrustPermille: content.combat.subsystems.enginesThrustPermille });
    expect(crawl.maxSpeed).toBeLessThan(flightProfile(stats).maxSpeed);
    expect(crawl.acceleration).toBe(flightProfile(stats).acceleration / 4);
    let s = must(content, withRaider(pilot({ 'weapon-1': AC }), SKIRMISHER, 120, { shield: 0 }), { type: 'SetFiring', firing: true });
    s = frozen({ ...s, systems: { ...s.systems, subsystems: { engines: 0, weapons: s.tick + 3 * SECOND, shields: 0 } } });
    const held = stepWorld(content, s, HOLD).state;
    expect(held.encounter.enemy!.hull).toBe(s.encounter.enemy!.hull);
    expect(selectHud(content, s).outages.map((o) => [o.icon, o.label, o.seconds])).toEqual([['attack', 'GUNS OFFLINE 3s', 3]]);
    expect(selectHud(content, s).fire).toMatchObject({ mode: 'guns-down', bearing: 0 });
    // A hostile's outage on its card.
    const hurt = withRaider(s, SKIRMISHER, 120, { subsystems: { engines: s.tick + 4 * SECOND, weapons: 0, shields: 0 } });
    expect(selectTarget(content, hurt)!.detail).toContain('ENGINES HIT 4s');
    expect(selectTarget(content, hurt)!.defence).toBe('Plain arcshells · Armour 10%');
  });

  it('a long fight knocks a raider\'s subsystems out and the event says which; docking repairs your own', () => {
    let s = must(content, withRaider(pilot({ 'weapon-1': AC, 'weapon-2': PL }), SKIRMISHER, 120), { type: 'SetFiring', firing: true });
    s = frozen(s);
    const out = run(s, 10 * SECOND);
    expect(out.events.some((e) => e.type === 'SubsystemDown' && e.ship === 'enemy.instance.50')).toBe(true);
    const mine = { ...s, systems: { ...s.systems, subsystems: { engines: s.tick + 100, weapons: 0, shields: 0 }, hullLoss: 5_000 } };
    const docked = run({ ...mine, dockedAt: 'station.anchor.dock-nine', encounter: { ...mine.encounter, enemy: null }, target: null, combat: { ...mine.combat, firing: false } }, 1).state;
    expect(docked.systems.subsystems).toEqual({ engines: 0, weapons: 0, shields: 0 });
    expect(docked.systems.hullLoss).toBe(0);
  });
});

describe('the phase screen (an active defence)', () => {
  it('PHASE makes incoming fire miss for its seconds, costs heat, then recharges; refused while recharging', () => {
    let s = withRaider(pilot({ 'weapon-1': AC, 'utility-1': PHASE }), SKIRMISHER, 120, { mode: 'attack', cycle: 21 });
    const hud = selectHud(content, s);
    expect(hud.phase).toMatchObject({ label: 'Phase', enabled: true });
    const r = applyCommand(content, s, { id: 'phase.1', type: 'ActivatePhase' });
    if (!r.ok) throw new Error(r.detail);
    s = r.value.state;
    expect(r.value.events).toContainEqual({ type: 'PhaseActivated', untilTick: s.tick + 3 * SECOND });
    expect(s.systems.heat).toBe(15_000);
    const before = s.combat.hull + s.combat.shield;
    const out = run(s, 2 * SECOND);
    expect(out.state.combat.hull + out.state.combat.shield).toBe(before);
    expect(out.events.some((e) => e.type === 'PhaseEvaded')).toBe(true);
    const again = applyCommand(content, out.state, { id: 'phase.2', type: 'ActivatePhase' });
    expect(again).toMatchObject({ ok: false, code: 'phase-unavailable' });
    // Replay of the same command id is a no-op; a ship without the screen is refused with a reason.
    expect(applyCommand(content, pilot({ 'weapon-1': AC }), { id: 'phase.3', type: 'ActivatePhase' })).toMatchObject({ ok: false, detail: 'No phase screen fitted' });
  });
});

describe('the weapon catalogue, sizes, editions and where they are sold', () => {
  it('six guns at their masterplan sizes; sizes follow the hull class with a reason', () => {
    const size = (id: string) => content.modules.get(id)!.size;
    expect([AC, PL, ION, MSL, RAIL, LANCE].map(size)).toEqual(['S', 'S', 'S', 'S', 'M', 'L']);
    expect(slotBlocker(content, 'hull.union.kestrel', 'weapon-1', RAIL, {})).toBe('Size M: needs a medium or larger hull (the Kestrel takes size S)');
    expect(slotBlocker(content, 'hull.ragline.jackal', 'weapon-1', RAIL, {})).toBeNull();
    expect(slotBlocker(content, 'hull.ragline.jackal', 'weapon-1', LANCE, {})).toMatch(/^Size L: needs a heavy or capital hull/);
    expect(slotBlocker(content, 'hull.helix.specter', 'weapon-1', LANCE, {})).toBeNull();
    // The Install command refuses the same way, and changes nothing.
    let s = pilot({ 'weapon-1': AC }, 'hull.union.kestrel');
    s = { ...s, dockedAt: 'station.anchor.dock-nine', sectorId: 'sector.anchor.dock-nine', modules: { ...s.modules, 'module-instance.200': RAIL } };
    const refused = applyCommand(content, s, { id: 'fit.rail', type: 'Install', slot: 'weapon-1', instance: 'module-instance.200', expectedFitVersion: s.fitVersion });
    expect(refused).toMatchObject({ ok: false, code: 'wrong-size' });
  });

  it('editions are generated from their standard module by the v1.1 rules, every one a trade-off', () => {
    const base = content.modules.get(AC)!;
    const eff = content.modules.get(`${AC}.efficient`)!;
    const heavy = content.modules.get(`${AC}.heavy`)!;
    const prec = content.modules.get(`${AC}.precision`)!;
    expect(eff).toEqual(makeEdition(base, 'efficient', content.combat));
    expect([eff.power, eff.effects.weapon!.dps]).toEqual([Math.round(base.power * 0.85), Math.round(base.effects.weapon!.dps * 0.92)]);
    expect([heavy.effects.weapon!.dps, heavy.power, heavy.effects.weapon!.heatPerSecond]).toEqual([Math.round(16 * 1.15), 12, Math.round(8 * 1.2)]);
    expect([prec.effects.weapon!.range, prec.price]).toEqual([Math.round(160 * 1.15), 660]);
    expect([eff.family, heavy.edition, prec.name]).toEqual([AC, 'heavy', 'Autocannon Mk I · Precision']);
    // No edition is a pure upgrade at equal cost: each gives something up or costs more.
    for (const m of content.modules.values()) {
      if (m.edition === 'standard') continue;
      const std = content.modules.get(m.family)!;
      const better = (m.effects.weapon?.dps ?? 0) >= (std.effects.weapon?.dps ?? 0) && (m.effects.shield?.capacity ?? 0) >= (std.effects.shield?.capacity ?? 0) && (m.effects.armour?.armourPermille ?? 0) >= (std.effects.armour?.armourPermille ?? 0) && m.power <= std.power && m.price <= std.price;
      expect(better, `${m.id} is a pure upgrade`).toBe(false);
    }
    // Weapons, shields and armour have all four editions (24 generated).
    expect([...content.modules.values()].filter((m) => m.edition !== 'standard')).toHaveLength(24);
  });

  it('every module is sold somewhere or given by the story, and stations sell by chapter', () => {
    const sold = new Set([...content.sectors.values()].flatMap((s) => s.stations.flatMap((st) => st.moduleShop)));
    // ...or made at your yard from a legacy plan (M8-ENDGAME B2, content/shipyard.json `modules`).
    const given = JSON.stringify([...content.missions.values()]) + JSON.stringify([...content.dialogues.values()]) + JSON.stringify(content.newGame) + JSON.stringify([...content.shipyard.modules.values()]);
    for (const m of content.modules.keys()) expect(sold.has(m) || given.includes(`"${m}"`), `${m} has no source`).toBe(true);
    const shop = (station: string) => [...content.sectors.values()].flatMap((s) => s.stations).find((st) => st.id === station)!.moduleShop;
    // Chapter 1 basics at Dock Nine; specialty kit in chapter 2-3; advanced at Helix Gate in chapter 4.
    expect(shop('station.anchor.dock-nine')).toEqual(expect.arrayContaining([SHIELD, ARMOUR]));
    expect(shop('station.anchor.dock-nine')).not.toContain(RAIL);
    expect(shop('station.cinder.foundry-exchange')).toEqual(expect.arrayContaining([SINK, PD, MSL]));
    expect(shop('station.drift.freeport')).toEqual(expect.arrayContaining([RAIL, ADAPTIVE]));
    expect(shop('station.kepler.helix-gate')).toEqual(expect.arrayContaining([LANCE, PHASE]));
  });

  it('every kit a module or enemy names is a compiled sprite, and kits snap onto anchors (named slot first, then free utility mounts)', { timeout: 30_000 }, () => {
    const art = buildArt();
    const kits = new Set([...content.modules.values()].map((m) => m.kit).filter((k): k is string => k !== null));
    for (const e of content.enemies.values()) for (const k of e.kits) kits.add(k.kit);
    for (const k of kits) expect(art.sprites.has(k), k).toBe(true);
    const meta = { anchors: [{ id: 'weapon-2', type: 'utility', x: 5, y: -3, layer: 1 }, { id: 'utility-dorsal', type: 'utility', x: 0, y: 4, layer: 1 }, { id: 'claw', type: 'utility', x: -6, y: 2, layer: 1 }] };
    expect(kitPlacements(meta, [{ slot: 'weapon-2', kit: 'kit.module.railgun', composite: false }, { slot: 'utility-1', kit: 'kit.module.shield-emitter', composite: false }, { slot: 'utility-2', kit: 'kit.module.radiator', composite: false }, { slot: 'utility-3', kit: 'kit.module.armour-plate', composite: false }])).toEqual([
      { kit: 'kit.module.railgun', slot: 'weapon-2', x: 5, y: -3 },
      { kit: 'kit.module.shield-emitter', slot: 'utility-1', x: 0, y: 4 },
      { kit: 'kit.module.radiator', slot: 'utility-2', x: -6, y: 2 },
    ]);
    // An edition fires like its standard gun.
    expect(tracerStyle(`${RAIL}.heavy`)).toEqual(tracerStyle(RAIL));
  });
});

describe('the Workshop and HUD views use the same stats as the commands', () => {
  it('six large stats and the advanced view; offers explain size and power refusals', () => {
    let s = pilot({ 'weapon-1': AC }, 'hull.union.kestrel');
    s = { ...s, dockedAt: 'station.kepler.helix-gate', sectorId: 'sector.kepler.helix-gate', flags: { ...s.flags, 'helix.permit': true } };
    const view = selectWorkshop(content, s)!;
    expect(view.basic.map((c) => c.label)).toEqual(['Hull', 'Arcshell', 'Damage', 'Speed', 'Cargo', 'Power']);
    expect(view.basic).toEqual(basicStats(shipStats(content, s), Math.ceil(s.combat.hull / 1000)));
    const weapon = view.slots.find((x) => x.slot === 'weapon-1')!;
    expect(weapon.offers.find((o) => o.module.id === RAIL)!.blocked).toBe('Size M: needs a medium or larger hull (the Kestrel takes size S)');
    const lance = weapon.offers.find((o) => o.module.id === LANCE)!;
    expect(lance.blocked).toMatch(/^Size L/);
    expect(lance.line).toBe(content.modules.get(LANCE)!.description);
    // A utility offer's preview counts the shield it adds.
    const util = view.slots.find((x) => x.slot === 'utility-1')!;
    expect(util.offers.find((o) => o.module.id === SHIELD)!.delta).toContain('arcshell +40');
  });

  it('the HUD heat bar reads the heat budget in words, not only colour', () => {
    const s = pilot({ 'weapon-1': AC });
    expect(selectHud(content, s).heat).toEqual({ percent: 0, level: 'cool', label: 'Heat 0' });
    expect(selectHud(content, { ...s, systems: { ...s.systems, heat: 85_000 } }).heat).toEqual({ percent: 85, level: 'hot', label: 'Heat 85 · guns 80%' });
  });
});

describe('save schema 17', () => {
  it('a v16 save written by 686bcf9 mid-Crownbreaker with escorts out loads: cool systems, enemies keep everything, then the fight goes on', () => {
    const text = readFileSync('tests/fixtures/save-v16-jackal-three-guns-crownbreaker-escorts.json', 'utf8').trim();
    const d = decodeSave(text, content);
    if (!d.ok) throw new Error(d.detail);
    const s = d.value.state;
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    const raw = JSON.parse(JSON.parse(text).payload) as { encounter: { enemy: Record<string, unknown>; wing: Record<string, unknown>[] } };
    // The flagship was saved at the old 4,800 hull; the retune's lower maximum caps it (everything else kept).
    const flagship = content.enemies.get('enemy.red-wake.crownbreaker')!;
    expect(raw.encounter.enemy['hull']).toBe(4_800_000);
    // v22 (M6-WORLD-SCALE): the player's ship is at the same place in the doubled sector, and the fight round it moved
    // with it, every hostile keeping its offset from the ship.
    const ship = (raw as unknown as { ship: { x: number; y: number } }).ship;
    expect([s.ship.x, s.ship.y]).toEqual([ship.x * 2, ship.y * 2]);
    const doubled = (e: Record<string, unknown>): Record<string, unknown> => ({ ...e, x: (e['x'] as number) + ship.x, y: (e['y'] as number) + ship.y });
    expect(s.encounter.enemy).toEqual({ ...doubled(raw.encounter.enemy), hull: flagship.hull * 1000, subsystems: { engines: 0, weapons: 0, shields: 0 }, hullLoss: 0, nextSubsystem: 0, lockTick: 0, ...HOSTILE_AT_REST });
    expect(s.encounter.wing).toEqual(raw.encounter.wing.map((w) => ({ ...doubled(w), subsystems: { engines: 0, weapons: 0, shields: 0 }, hullLoss: 0, nextSubsystem: 0, lockTick: 0, ...HOSTILE_AT_REST })));
    expect(s.systems).toEqual(QUIET_SYSTEMS);
    expect(s.combat.firing).toBe(true);
    assertInvariants(content, s);
    // v27 (M6-HARDPOINTS-01): the Jackal has two gun mounts now; the ion cannon on its old third mount is in storage.
    expect(s.fit).toEqual({ 'weapon-1': 'module-instance.2', 'weapon-2': 'module-instance.200' });
    expect(s.modules['module-instance.201']).toBe('module.weapon.ion-cannon-mk1');
    // It plays on: the pilot brings the guns to bear (turning is fully manual, M6-COMBAT-01b) and they fire. Two guns stay
    // inside the Jackal's cooling (three heated it, before M6-HARDPOINTS-01), so the ship stays cool.
    const played = run(s, 2 * SECOND, aimAtTarget);
    const later = played.state;
    expect(played.events.filter((e) => (e.type === 'ShotLanded' || e.type === 'ShotMissed') && e.shooter === 'player').length).toBeGreaterThan(0);
    expect(later.systems.heat).toBe(0);
    // Saved mid-fight it comes back exactly, and so does the same moment with the ship hot (three guns used to heat it).
    expect(roundTrip(later)).toEqual(later);
    const hot = { ...later, systems: { ...later.systems, heat: 42_000 } };
    expect(roundTrip(hot)).toEqual(hot);
  });

  it('refuses inconsistent ship systems', () => {
    const s = pilot({ 'weapon-1': AC });
    const bad = (patch: Partial<GameState['systems']>): unknown => decodeSave(encodeSave({ ...s, systems: { ...s.systems, ...patch } }, 1, 0), content);
    expect(bad({ heat: 100_001 })).toMatchObject({ ok: false, code: 'corrupt' });
    expect(bad({ subsystems: { engines: s.tick + 10_000, weapons: 0, shields: 0 } })).toMatchObject({ ok: false, code: 'invalid' });
    expect(bad({ missiles: [{ id: 'missile.1', from: 'player', target: 'enemy.instance.404', x: 0, y: 0, heading: 0, speed: 200, damage: 1000, type: 'explosive' as DamageType, hullPermille: 1000, shieldPermille: 1000, disablePermille: 0, expiresTick: s.tick + 30, spores: null }], nextMissile: 2 })).toMatchObject({ ok: false, code: 'invalid' });
    expect(bad({ overheatedTick: s.tick + 5 })).toMatchObject({ ok: false, code: 'invalid' });
  });

  it('is deterministic: the same fight with heat, missiles, subsystems and point defence gives the same state', () => {
    // Three guns as before M6-HARDPOINTS-01: the Jackal has two mounts now, so this fit flies the three-gun Shade.
    const start = withRaider(pilot({ 'weapon-1': MSL, 'weapon-2': PL, 'weapon-3': AC, 'utility-1': PD }, 'hull.ragline.shade'), MISSILER, 200);
    const go = (s0: GameState) => run(must(content, s0, { type: 'SetFiring', firing: true }), 20 * SECOND).state;
    const a = go(start);
    const b = go(start);
    expect({ ...a, processedCommands: [] }).toEqual({ ...b, processedCommands: [] });
    expect(a.tick).toBe(start.tick + 20 * SECOND);
  });
});

describe('the old fitting rules still hold', () => {
  it('power and the shot damage helpers agree with the content', () => {
    const rail = content.modules.get(RAIL)!.effects.weapon!;
    expect(shotDamage(rail)).toBe(Math.floor((24 * 1000 * 60) / 30));
    expect(tickDamage(rail)).toBe(800);
    const fit = evaluateFit(content, 'hull.ragline.jackal', [RAIL, PL, MSL, SINK, PD, ARMOUR]);
    expect(fit.powerUsed).toBe(23 + 14 + 20 + 0 + 8 + 0);
    expect(fit.powerUsed).toBeLessThanOrEqual(fit.powerBudget);
  });
});
