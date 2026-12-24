import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { scenarioLine, selectHangar, selectHud, selectTarget, selectWorkshop } from '../../src/application/selectors.ts';
import { setPieceToast } from '../../src/application/set-piece-toasts.ts';
import { missionMarkers } from '../../src/application/navigation.ts';
import { cueForEvent, playerFire, playerFires } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { hitDamage } from '../../src/domain/accuracy.ts';
import { GUN_STAGGER } from '../../src/domain/combat.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { applyDamage, firesOn, shotDamage } from '../../src/domain/damage.ts';
import { enemyDefences } from '../../src/domain/systems.ts';
import { planJob } from '../../src/domain/fleet.ts';
import { ENEMY_EXTRAS, MAX_WING } from '../../src/domain/hostiles.ts';
import { applyEffects, objectiveStatus } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { allyId, chooseAim, DEFENCE_REGROUP_SECONDS, structureId } from '../../src/domain/scenarios.ts';
import type { EnemyState, GameEvent, GameState, StoredShip } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { weaponMounts } from '../../src/render/weapon-mounts.ts';
import { armedPilot, boughtSpot, fightFlagship } from './encounter-helpers.ts';
import { aimAtTarget, assertInvariants, cmd, must, openWorld, rawContent } from './helpers.ts';

/**
 * M4-09c chapter 4 mechanics: every fitted weapon fires; the Crownbreaker (escorts, a shield wall, a ram);
 * allied convoys; a defended zone; an interception evasion run; fleet trade routes; save schema 16.
 * A test-only content variant adds small set pieces in the Shale Belt (open space, no station) and at the
 * home claim, and a mission whose objectives read them; the chapter 4 hooks in content/scenarios.json are
 * exercised in Kepler as shipped.
 */

const shipped = bundledContent();
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const SECOND = 30;
const AC = 'module.weapon.autocannon-mk1';
const PL = 'module.weapon.pulse-laser-mk1';
const ION = 'module.weapon.ion-cannon-mk1';
const SHALE = 'sector.anchor.shale-belt';
const HOME = 'site.anchor.first-claim';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const CROWNBREAKER = 'enemy.red-wake.crownbreaker';

type Raw = RawContent & { scenarios: { convoys: Record<string, unknown>[]; defences: Record<string, unknown>[]; runs: Record<string, unknown>[] }; missions: { missions: unknown[] } };

/** Test set pieces: a short convoy and a run across open Shale space, a defence of the home claim, and a mission reading them. */
function variant(edit: (raw: Raw) => void = () => {}): Content {
  const raw = rawContent() as Raw;
  raw.scenarios.convoys.push({
    id: 'convoy.test.shale', name: 'Test convoy', sector: SHALE, faction: 'faction.belt-union',
    ships: [{ name: 'Alpha', sprite: 'hull.union.mule', hull: 300, shield: 60, collisionRadius: 26 }, { name: 'Beta', sprite: 'hull.union.burro', hull: 150, shield: 0, collisionRadius: 17 }],
    path: [{ x: -1500, y: 1200 }, { x: -1100, y: 1200 }, { x: -500, y: 1200 }],
    speed: 40, spacing: 60, escortRadius: 400, arriveRadius: 60, aggroSeconds: 6,
    ambushes: [{ enemies: [SKIRMISHER], atWaypoint: 0, distance: 300 }],
    description: 'A test convoy.',
  });
  raw.scenarios.defences.push({
    id: 'defence.test.home', name: 'the test claim', sector: 'sector.anchor.dock-nine', site: HOME, radius: 400,
    structure: { name: 'Test beacon', integrity: 300, collisionRadius: 30, sprite: null }, aggroSeconds: 6,
    waves: [{ enemies: [SKIRMISHER], delaySeconds: 5, from: [{ x: 800, y: -250 }] }, { enemies: [SKIRMISHER, SKIRMISHER], delaySeconds: 5, from: [{ x: 800, y: -250 }, { x: 330, y: 300 }] }],
    description: 'A test defence.',
  });
  raw.scenarios.runs.push({
    id: 'run.test.shale', name: 'the test run', sector: SHALE,
    start: { x: -2000, y: -1000, radius: 120 },
    waypoints: [{ x: -1000, y: -1000, radius: 120, name: 'One' }, { x: 0, y: -1000, radius: 120, name: 'Two' }],
    requires: { flag: 'test.cargo', label: 'test cargo', lockedText: 'Bring the test cargo' },
    interceptors: [{ enemy: 'enemy.red-wake.runner', delaySeconds: 1, from: { x: -1700, y: -700 } }],
    lock: { range: 150, perSecond: 200, decayPerSecond: 100 },
    description: 'A test run.',
  });
  raw.missions.missions.push({
    id: 'mission.test.set-pieces', chapter: 4, code: '4.8', title: 'Set pieces (test)', giver: 'Test', summary: 'Objectives that read set pieces.', primary: false, start: 'auto',
    requires: { missions: [], flags: ['test.set-pieces'] }, minutes: [1, 2],
    startEffects: [{ type: 'convoy', convoy: 'convoy.test.shale', action: 'start' }, { type: 'defence', defence: 'defence.test.home', action: 'arm' }, { type: 'evasion', run: 'run.test.shale', action: 'arm' }],
    stages: [{ id: 'all', text: 'Everything', objectives: [
      { id: 'convoy-in', kind: 'convoy', convoy: 'convoy.test.shale', outcome: 'arrived', minSurvivors: 2, text: 'Both freighters arrive' },
      { id: 'held', kind: 'defend', defence: 'defence.test.home', outcome: 'held', text: 'Hold the claim', optional: true },
      { id: 'escaped', kind: 'evade', run: 'run.test.shale', outcome: 'escaped', text: 'Escape', optional: true },
      { id: 'fleet-sold', kind: 'sell', resource: null, units: 10, via: 'fleet', text: 'A fleet ship sells 10 units', optional: true },
      { id: 'trading', kind: 'fleetJob', order: 'trade', count: 1, text: 'A ship on a trade route', optional: true },
    ] }],
    rewards: [{ type: 'credits', amount: 1 }], rewardText: '1 Cr',
  });
  edit(raw);
  return loadContent(raw);
}
const content = variant();

/** A pilot past onboarding in open Shale space, flying a Jackal (or `hull`) with the given guns. */
function pilot(c: Content, guns: readonly string[], at = { x: -1500, y: 1350 }, hull = 'hull.ragline.jackal'): GameState {
  let s = must(c, openWorld(createNewGame(c)), { type: 'SkipTutorial' });
  const modules: Record<string, string> = {};
  const fit: Record<string, string> = {};
  guns.forEach((m, i) => {
    modules[`module-instance.${100 + i}`] = m;
    fit[`weapon-${i + 1}`] = `module-instance.${100 + i}`;
  });
  s = enterSector(c, s, SHALE, at.x, at.y, 0, []);
  s = { ...s, hullId: hull, shipName: c.hulls.get(hull)!.name, modules: { ...s.modules, ...modules }, fit, fitVersion: s.fitVersion + 1, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(c, s);
  return { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

/** A raider in the lead slot, `dx` east of the ship, selected; the ship's nose on it and it facing the ship (M6-COMBAT-01 arcs). */
function withRaider(s: GameState, def: string, dx: number, patch: Partial<EnemyState> = {}): GameState {
  const d = shipped.enemies.get(def)!;
  s = { ...s, ship: { ...s.ship, heading: Math.PI / 2 } };
  const enemy: EnemyState = { id: 'enemy.instance.50', def, x: s.ship.x + dx, y: s.ship.y, heading: -Math.PI / 2, hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, ...patch };
  return { ...s, target: enemy.id, encounter: { ...s.encounter, enemy, nextEnemy: 51 } };
}

const roundTrip = (c: Content, s: GameState): GameState => {
  const d = decodeSave(encodeSave(s, 7, 1), c);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return d.value.state;
};

function run(c: Content, start: GameState, ticks: number, pilotInput: (s: GameState) => typeof HOLD | { thrust: { x: number; y: number }; brake: boolean } = () => HOLD): { state: GameState; events: GameEvent[] } {
  let s = start;
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    const out = stepWorld(c, s, pilotInput(s));
    s = out.state;
    events.push(...out.events);
  }
  return { state: s, events };
}

const toward = (s: GameState, x: number, y: number, stop = 20): typeof HOLD | { thrust: { x: number; y: number }; brake: boolean } => {
  const dx = x - s.ship.x;
  const dy = y - s.ship.y;
  const d = Math.hypot(dx, dy);
  return d <= stop ? HOLD : { thrust: { x: dx / d, y: dy / d }, brake: false };
};

// ---------------------------------------------------------------------------------------------------

describe('every fitted weapon fires (masterplan §8 "many weapon mounts")', () => {
  it('each gun in range hits the selected hostile on its own profile, in slot order; a gun out of range holds', () => {
    // 150 away: the autocannon (160), pulse laser (190) and ion cannon (175) all reach. Three guns on a Shade
    // (M6-HARDPOINTS-01: the Jackal, flown here before, has two mounts now).
    let s = must(content, withRaider(pilot(content, [AC, PL, ION], undefined, 'hull.ragline.shade'), SKIRMISHER, 150, { shield: 0 }), { type: 'SetFiring', firing: true });
    const stats = shipStats(content, s);
    expect(stats.weapons.map((w) => w.module)).toEqual([AC, PL, ION]);
    expect(stats.weaponDps).toBe(16 + 18 + 9);
    expect([stats.weaponMinRange, stats.weaponRange]).toEqual([160, 190]);
    const before = s.encounter.enemy!;
    // M6-COMBAT-01: each gun fires shots on its own cadence, staggered so a battery ripples: tick by tick, exactly the
    // guns whose cadence comes up fire one shot each, in slot order (shield already down), through its armour.
    // M6-COMBAT-04: each shot hits or misses as it is fired; M7-COMBAT-PROJECTILES: it lands when it gets there (a
    // ShotLanded or a ShotMissed for that gun, stamped with the tick it was fired). A hit lands the gun's shot scaled to
    // keep its dps (src/domain/accuracy.ts `hitDamage`; 150 is inside every gun's full-damage range), a miss nothing.
    const plate = enemyDefences(content, content.enemies.get(SKIRMISHER)!);
    const ref = content.combat.accuracy.playerReferencePermille;
    const fired = new Set<string>();
    const due = new Map<number, number[]>();
    const rolled = new Map<number, number[]>();
    let cur = s;
    let disable = 0;
    let landed = 0;
    let missed = 0;
    for (let i = 0; i < 24 + 40; i++) {
      const t = cur.tick + 1;
      if (i < 24) {
        const now = stats.weapons.map((w, k) => ({ w, k })).filter(({ w, k }) => firesOn(w.def, t, k * GUN_STAGGER));
        due.set(t, now.map(({ k }) => k));
        for (const { w } of now) fired.add(w.module);
      }
      const out = stepWorld(content, cur, HOLD);
      let expected = { shield: 0, hull: cur.encounter.enemy!.hull };
      for (const e of out.events) {
        if ((e.type !== 'ShotLanded' && e.type !== 'ShotMissed') || e.shooter !== 'player') continue;
        rolled.set(e.tick, [...(rolled.get(e.tick) ?? []), e.gun]);
        // A shot never lands on the tick it leaves.
        expect(e.tick).toBeLessThan(t);
        if (e.type === 'ShotMissed') {
          missed++;
          continue;
        }
        landed++;
        const w = stats.weapons[e.gun]!;
        const hit = hitDamage(shotDamage(w.def), w.def.accuracyPermille, ref);
        expected = applyDamage(hit, w.def, expected, plate);
        // And each hit also works the disable meter by its gun's rating.
        disable += Math.floor((hit * w.def.disablePermille) / 1000);
      }
      cur = out.state;
      expect(cur.encounter.enemy!.hull, `tick ${t}`).toBe(expected.hull);
      expect(cur.encounter.enemy!.disable).toBe(disable);
    }
    // Tick by tick, exactly the guns whose cadence came up fired one shot each, and every one of them got there.
    for (const [t, guns] of due) expect(rolled.get(t) ?? [], `tick ${t}`).toEqual(guns);
    // Within one ion cadence every gun has fired, none on the same tick as another; most shots land.
    expect([...fired]).toEqual(expect.arrayContaining([AC, PL, ION]));
    expect(landed).toBeGreaterThan(missed);
    expect(before.hull - cur.encounter.enemy!.hull).toBeGreaterThan(0);
    // At 235 the autocannon (full damage to 160, reach 224; M7-COMBAT-PROJECTILES) cannot reach: only the laser
    // (reach 266) and the ion cannon (245) fire, at reduced damage (no kinetic hit lands).
    // (Held where it is: engines and guns dark, so it cannot close into the autocannon's reach.)
    s = withRaider(s, SKIRMISHER, 235, { shield: 0, disabledUntilTick: s.tick + 1000 });
    const far = run(content, s, 24 + 40);
    expect(far.state.encounter.enemy!.hull).toBeLessThan(before.hull);
    const hits = far.events.filter((e) => e.type === 'HostileHit').map((e) => e.type === 'HostileHit' && e.damageType);
    expect(hits).toEqual(expect.arrayContaining(['energy', 'ion']));
    expect(hits).not.toContain('kinetic');
    // The target card says how many guns reach; the audio plays every gun that fires, each on its own cadence.
    const card = selectTarget(content, { ...s, combat: { ...s.combat, firing: true } })!;
    expect(card.action).toMatchObject({ kind: 'cease', reason: '2 of 3 guns in range' });
    expect(playerFires(content, s).map((f) => f.cue)).toEqual(['combat.pulse-laser', 'combat.ion']);
    // Each sounds at its own cadence (M6-COMBAT-01: the pulse laser three pulses every two seconds).
    expect(playerFire(content, s)).toEqual({ cue: 'combat.pulse-laser', perSecond: 1.5 });
  });

  it('a gun breaks a shield before its partners hit hull; the disable meter fills from every gun and stops the volley once full', () => {
    // The first ion cannon's shot comes up on the next tick (cadence 24, slot 1 unstaggered; M6-COMBAT-01).
    const ion = shipped.modules.get(ION)!.effects.weapon!;
    // (Hit a moment ago, so its shield is not recharging.)
    // (M6-COMBAT-04: a shot can miss; the first ion beat on which this game's seed lands one. A hit is scaled to keep the gun's dps.)
    const at = (k: number): GameState => {
      const ready = withRaider(pilot(content, [ION, ION]), SKIRMISHER, 120, { shield: 0, disable: 139_900, lastHitTick: ion.cadenceTicks * k - 1 });
      return must(content, { ...ready, tick: ion.cadenceTicks * k - 1 }, { type: 'SetFiring', firing: true });
    };
    // M7-COMBAT-PROJECTILES: the shot lands when it gets there (120 at the ion's 200 a second, less the hull radius).
    const flight = 20;
    const k = [10, 11, 12, 13, 14, 15].find((n) => run(content, at(n), flight).events.some((e) => e.type === 'ShotLanded' && e.gun === 0 && e.tick === at(n).tick + 1))!;
    const s = at(k);
    const out = run(content, s, flight);
    expect(out.events).toContainEqual({ type: 'ShotLanded', shooter: 'player', target: 'enemy.instance.50', gun: 0, tick: s.tick + 1 });
    const disabled = out.events.find((e) => e.type === 'EnemyDisabled');
    expect(disabled).toMatchObject({ type: 'EnemyDisabled', enemy: 'enemy.instance.50' });
    expect(disabled?.type === 'EnemyDisabled' && disabled.untilTick).toBeGreaterThan(s.tick + 1 + 20 * SECOND);
    // One ion shot only, then the guns stood down so a prize is not shot to pieces (the second cannon's shot, already
    // in flight, flies on past it).
    const hit = hitDamage(shotDamage(ion), ion.accuracyPermille, content.combat.accuracy.playerReferencePermille);
    expect(out.state.encounter.enemy!.hull).toBe(applyDamage(hit, ion, { shield: 0, hull: 140_000 }, enemyDefences(shipped, shipped.enemies.get(SKIRMISHER)!)).hull);
    expect(out.state.combat.firing).toBe(false);
  });

  it('the workshop preview adds the whole battery; firing needs a gun, not just the first slot', () => {
    let s = pilot(content, [AC]);
    expect(shipStats(content, s).weaponDps).toBe(16);
    // A ship with its only gun in a later slot still fires.
    s = { ...s, fit: { 'weapon-2': s.fit['weapon-1']! }, fitVersion: s.fitVersion + 1 };
    s = withRaider(s, SKIRMISHER, 100);
    expect(applyCommand(content, s, cmd({ type: 'SetFiring', firing: true })).ok).toBe(true);
    // Docked with a Jackal carrying one autocannon: fitting a pulse laser in the second slot adds its 18 dps.
    let docked = must(shipped, openWorld(createNewGame(shipped)), { type: 'SkipTutorial' });
    const dock = shipped.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
    const gun = Object.entries(docked.modules).find(([, m]) => m === AC)![0];
    docked = { ...docked, hullId: 'hull.ragline.jackal', fit: { 'weapon-1': gun }, fitVersion: docked.fitVersion + 1, ship: { ...docked.ship, x: dock.x, y: dock.y }, dockedAt: dock.id, credits: 10_000 };
    const offer = selectWorkshop(shipped, docked)!.slots.find((x) => x.slot === 'weapon-2')!.offers.find((o) => o.module.id === PL)!;
    expect(offer.delta).toMatch(/damage \+18 dps/);
  });

  it('each gun fires from its own mount: the slot anchor in the art, or a spread at the nose when there is none', () => {
    const meta = { pivot: [25, 27] as const, anchors: [{ id: 'weapon-2', type: 'utility', x: 9, y: -12, layer: 0 }] };
    expect(weaponMounts(meta, ['weapon-1', 'weapon-2', 'weapon-3'])).toEqual([
      { slot: 'weapon-1', x: 0, y: -25, anchored: false },
      { slot: 'weapon-2', x: 9, y: -12, anchored: true },
      { slot: 'weapon-3', x: 3, y: -25, anchored: false },
    ]);
  });
});

// ---------------------------------------------------------------------------------------------------

/**
 * The Crownbreaker armed at the chapter 3 test post in the Shale Belt; `spot` fits a gun to the Jackal's extra-1, which
 * the pilot has bought at a shipyard through the OpenExtraSpot command (owner 2026-12-05: the Jackal keeps the two guns
 * the owner marked, "We should be able to upgrade it" for a fee, M6-HARDPOINTS-02). The chapter 4-6 player the boss
 * windows are measured with.
 */
function flagshipPilot(guns: readonly string[], spot?: string): GameState {
  const s = spot === undefined ? armedPilot(shipped, 'jackal') : boughtSpot(shipped, armedPilot(shipped, 'jackal'), 'extra-1');
  const modules: Record<string, string> = {};
  const fit: Record<string, string> = {};
  guns.forEach((m, i) => {
    modules[`module-instance.${200 + i}`] = m;
    fit[`weapon-${i + 1}`] = `module-instance.${200 + i}`;
  });
  if (spot !== undefined) {
    modules['module-instance.299'] = spot;
    fit['extra-1'] = 'module-instance.299';
  }
  const base = { ...s, modules: { ...s.modules, ...modules }, fit, fitVersion: s.fitVersion + 1, encounter: { ...s.encounter, scripted: [] } };
  return applyEffects(shipped, base, [{ type: 'encounter', id: 'encounter.test-crownbreaker', enemy: CROWNBREAKER, sector: SHALE, x: -1200, y: 300, radius: 600, hullPermille: 1000 }], []);
}

/** Step until the flagship is engaged in the lead slot. */
function engaged(s0: GameState): GameState {
  let s = s0;
  for (let i = 0; i < 3000 && s.encounter.enemy === null; i++) s = stepWorld(shipped, s, { thrust: { x: 1, y: 0 }, brake: false }).state;
  return s;
}

describe('the Crownbreaker (masterplan §9 boss roster: chapter 4 raider flagship)', () => {
  const def = shipped.enemies.get(CROWNBREAKER)!;

  it('is a four-phase boss on a heavy hull bigger than the Breaker, with escorts, a shield wall and a ram', () => {
    const breaker = shipped.enemies.get('enemy.red-wake.breaker')!;
    expect(def.sprite).toBe('hull.helix.leviathan');
    expect(def.collisionRadius).toBeGreaterThan(breaker.collisionRadius);
    expect(def.hull).toBeGreaterThan(breaker.hull);
    expect(def.boss!.phases.map((p) => [p.id, p.belowPermille, p.escorts?.count ?? 0, p.shieldWall !== null, p.ram !== null])).toEqual([
      ['picket-screen', 1000, 2, false, false],
      // M4-13 retune: the picket screen is shorter (its escorts are the point) and the wall phase longer.
      ['shield-wall', 850, 0, true, false],
      ['ram-run', 550, 0, false, true],
      ['last-broadside', 180, 1, false, false],
    ]);
    expect(def.surrender).toBeNull();
  });

  it('comes out with its escorts in the wing; they fly at you, pay no bounty, and leave with their flagship', () => {
    const s = engaged(flagshipPilot([AC, PL]));
    const boss = s.encounter.enemy!;
    expect(boss.def).toBe(CROWNBREAKER);
    const escorts = s.encounter.wing.filter((e) => e.group === `escort:${boss.id}`);
    expect(escorts.map((e) => e.def)).toEqual([SKIRMISHER, SKIRMISHER]);
    expect(escorts.every((e) => e.aim === null && chooseAim(shipped, s, e) === null)).toBe(true);
    // An escort can be selected and fought like any raider, but not boarded or bought off.
    const picked = must(shipped, s, { type: 'SelectTarget', target: escorts[0]!.id });
    const card = selectTarget(shipped, picked)!;
    expect(card).toMatchObject({ hostile: true, action: { kind: 'attack' } });
    expect(card.detail).toMatch(/^Escort · /);
    expect(card.secondary).toBeUndefined();
    // Killing one pays nothing (it would come back with its flagship).
    // (M7-COMBAT-PROJECTILES: the shot that kills it lands when it gets there, a few ticks later.)
    const killed = run(shipped, { ...must(shipped, picked, { type: 'SetFiring', firing: true }), encounter: { ...picked.encounter, wing: picked.encounter.wing.map((e) => (e.id === escorts[0]!.id ? { ...e, hull: 1, shield: 0, x: picked.ship.x + 60, y: picked.ship.y } : e)) } }, 30);
    expect(killed.events).toContainEqual({ type: 'EnemyDestroyed', enemy: escorts[0]!.id, bounty: 0 });
    expect(killed.state.credits).toBe(picked.credits);
    // The boss line names the escorts between telegraphs.
    expect(selectTarget(shipped, { ...s, target: boss.id })!.boss!.note).toBe('2 escorts out: they fly at you, it keeps its distance');
    // Fly off past the leash: the flagship withdraws to its post and its escorts go with it.
    const fled = run(shipped, s, 600, (x) => toward(x, -4000, 300));
    expect(fled.state.encounter.enemy).toBeNull();
    expect(fled.state.encounter.wing).toEqual([]);
    expect(fled.events).toContainEqual({ type: 'EncounterWithdrew', encounter: 'encounter.test-crownbreaker', phase: 0 });
  });

  it('behind its shield wall hits feed the generator, not its shield; ion fire breaks it fastest; then its hull is open', () => {
    let s = engaged(flagshipPilot([ION, ION]));
    const boss = s.encounter.enemy!;
    // Into the shield-wall phase (a checkpoint), escorts gone, the boss beside the ship.
    s = { ...s, ship: { ...s.ship, heading: Math.PI / 2 }, target: boss.id, encounter: { ...s.encounter, wing: [], enemy: { ...boss, phase: 1, hull: 3_000_000, shield: 300_000, x: s.ship.x + 120, y: s.ship.y, mode: 'attack', cycle: 100 } } };
    s = must(shipped, s, { type: 'SetFiring', firing: true });
    // One ion cadence: each of the two cannons fires exactly one shot (staggered; M6-COMBAT-01); each that lands
    // (M6-COMBAT-04: a shot can miss; a hit is scaled to keep the gun's dps) feeds the generator.
    const ion = shipped.modules.get(ION)!.effects.weapon!;
    // (M7-COMBAT-PROJECTILES: each lands when it gets there; the run waits for the last of them.)
    const first = run(shipped, s, ion.cadenceTicks + 20);
    const one = first.state.encounter.enemy!;
    const landed = first.events.filter((e) => e.type === 'ShotLanded' && e.shooter === 'player').length;
    expect(first.events.filter((e) => (e.type === 'ShotLanded' || e.type === 'ShotMissed') && e.shooter === 'player' && e.tick <= s.tick + ion.cadenceTicks)).toHaveLength(2);
    expect(landed).toBeGreaterThan(0);
    const hit = hitDamage(shotDamage(ion), ion.accuracyPermille, shipped.combat.accuracy.playerReferencePermille);
    expect(one.shield).toBe(300_000);
    expect(one.generator).toBe(landed * Math.floor((hit * ion.disablePermille) / 1000));
    // A quarter of the hull damage still gets through.
    expect(one.hull).toBe(3_000_000 - landed * Math.floor((Math.floor((hit * ion.hullPermille) / 1000) * 250) / 1000));
    expect(selectTarget(shipped, { ...s, encounter: { ...s.encounter, enemy: one } })!.boss!.note).toMatch(/^ARCWALL: hits feed its generator \(ion best\) · \d+%$/);
    // Run it down: the generator falls, the shield drops to nothing and the hull takes full fire for 15 s. (The boss
    // circles: the pilot keeps the nose on it, turning being fully manual, M6-COMBAT-01b.)
    const broke = run(shipped, s, 30 * SECOND, aimAtTarget);
    const down = broke.events.find((e) => e.type === 'GeneratorDown');
    expect(down).toBeDefined();
    // The tick it fell, counted from the start of the run.
    let ticksToBreak = 0;
    for (let t = s; ticksToBreak < 30 * SECOND; ticksToBreak++) {
      const out = stepWorld(shipped, t, aimAtTarget(t));
      t = out.state;
      if (out.events.some((e) => e.type === 'GeneratorDown')) break;
    }
    expect(ticksToBreak).toBeGreaterThan(0);
    expect(ticksToBreak).toBeLessThan(30 * SECOND);
    // With an autocannon and a pulse laser instead (disable 300 each) it takes far longer: more than twice as long.
    // (M7-COMBAT-PROJECTILES: guns now fire on past their full-damage range at falling damage, so at the 168 this boss
    // holds the autocannon joins in at 92% and the pair breaks the wall in about 22 s where before only the laser
    // reached and it did not break in 30 s. The ion cannon still breaks it in about 6 s.)
    const slow = { ...s, modules: { ...s.modules, 'module-instance.200': AC, 'module-instance.201': PL } };
    const downs = (r: { events: GameEvent[] }): number => r.events.filter((e) => e.type === 'GeneratorDown').length;
    expect(downs(broke)).toBeGreaterThanOrEqual(1);
    expect(downs(run(shipped, slow, 2 * ticksToBreak, aimAtTarget))).toBe(0);
    // Once down: no shield, no recharge, full hull damage, and the boss line counts down the opening.
    const open = run(shipped, s, ticksToBreak + 2, aimAtTarget).state;
    const opened = open.encounter.enemy!;
    expect(opened.shield).toBe(0);
    expect(selectTarget(shipped, open)!.boss!.note).toMatch(/^GENERATOR DOWN \d+s: its hull is open$/);
    expect(broke.state.encounter.enemy!.hull).toBeLessThan(one.hull - 100_000);
  });

  it('rams down a telegraphed line: it lines up while charging, connects once per run, and a sidestep beats it', () => {
    let s = engaged(flagshipPilot([AC, PL]));
    const boss = s.encounter.enemy!;
    s = { ...s, encounter: { ...s.encounter, wing: [], enemy: { ...boss, phase: 2, hull: 2_000_000, x: s.ship.x + 200, y: s.ship.y, mode: 'attack', cycle: 0, regroupUntilTick: 0 } } };
    // Charging: it turns to face you and holds still.
    const charged = run(shipped, s, 50).state.encounter.enemy!;
    expect(charged.heading).toBeCloseTo(Math.atan2(s.ship.x - charged.x, -(s.ship.y - charged.y)), 1);
    // Standing on the line: one blow, shields first, for the run.
    const stand = run(shipped, s, 120);
    expect(stand.events.filter((e) => e.type === 'RamHit')).toHaveLength(1);
    expect(s.combat.shield + s.combat.hull - (stand.state.combat.shield + stand.state.combat.hull)).toBeGreaterThanOrEqual(60_000);
    // Stepping off the line during the charge: no blow. The ship is running in at it at full speed, so the pilot holds
    // the brake for the first 20 ticks while the nose swings south off its line (ships turn about their middle,
    // 2026-12-11: the turn itself moves the ship nowhere), then sidesteps.
    const dodge = run(shipped, s, 120, (x) => (x.tick - s.tick < 90 ? { thrust: { x: 0, y: 1 }, brake: x.tick - s.tick < 20 } : HOLD));
    expect(dodge.events.some((e) => e.type === 'RamHit')).toBe(false);
    expect(selectTarget(shipped, { ...s, target: boss.id })!.boss!.warning).toBe('RAM RUN: get off its line now');
  });

  it('a chapter-4 Jackal reading the telegraphs wins in 3 to 8 minutes, retreats included, and the campaign never fails', () => {
    // M6-HARDPOINTS-01: the chapter 4 fit (autocannon, pulse laser, ion) on a Jackal with its extra spot opened, the ion
    // there (its old third mount). The bare two-gun Jackal is slower; tools/balance/ttk.ts lists both.
    const start = flagshipPilot([AC, PL], ION);
    expect(start.openedSpots).toEqual(['extra-1']);
    const log = fightFlagship(shipped, start, 30 * 60 * 12, 0.3);
    expect(log.events).toContainEqual({ type: 'EncounterResolved', encounter: 'encounter.test-crownbreaker', outcome: 'destroyed' });
    const minutes = log.ticks / (30 * 60);
    expect(minutes).toBeGreaterThan(3);
    expect(minutes).toBeLessThan(8);
    // All four phases were fought, escorts came out, the wall fell at least once.
    expect(log.events.filter((e) => e.type === 'BossPhaseChanged').map((e) => (e.type === 'BossPhaseChanged' ? e.phase : -1))).toEqual([1, 2, 3]);
    expect(log.events.some((e) => e.type === 'EscortsLaunched')).toBe(true);
    expect(log.events.some((e) => e.type === 'GeneratorDown')).toBe(true);
    // The flagship's bounty, once.
    expect(log.events.filter((e) => e.type === 'EnemyDestroyed' && e.bounty === def.bounty)).toHaveLength(1);
    expect(log.state.flags['won.encounter.test-crownbreaker']).toBe(true);
    assertInvariants(shipped, log.state);
  });

  it('a save mid-fight keeps the flagship, its escorts and its generator meter exactly', () => {
    let s = engaged(flagshipPilot([AC, PL]));
    s = run(shipped, must(shipped, s, { type: 'SetFiring', firing: true }), 60).state;
    expect(s.encounter.wing.length).toBeGreaterThan(0);
    expect(roundTrip(shipped, s)).toEqual(s);
    const wall = { ...s, encounter: { ...s.encounter, enemy: { ...s.encounter.enemy!, phase: 1, generator: 12_345, hull: 3_000_000 } } };
    expect(roundTrip(shipped, wall)).toEqual(wall);
    // A meter past the wall's strength, or a wing ship whose flagship is gone, is refused.
    expect(decodeSave(encodeSave({ ...wall, encounter: { ...wall.encounter, enemy: { ...wall.encounter.enemy!, generator: 999_999_999 } } }, 1, 0), shipped)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(encodeSave({ ...s, encounter: { ...s.encounter, enemy: null } }, 1, 0), shipped)).toMatchObject({ ok: false, code: 'invalid' });
  });
});

// ---------------------------------------------------------------------------------------------------

describe('allied convoys (masterplan v1.0 4.3 "an allied convoy"; §9 raiders prioritise cargo)', () => {
  const CONVOY = 'convoy.test.shale';
  const started = (): GameState => applyEffects(content, pilot(content, [AC, PL]), [{ type: 'convoy', convoy: CONVOY, action: 'start' }], []);

  it('forms up at its first point in column; starting it again changes nothing', () => {
    const events: GameEvent[] = [];
    const s = applyEffects(content, pilot(content, [AC, PL]), [{ type: 'convoy', convoy: CONVOY, action: 'start' }], events);
    expect(events).toEqual([{ type: 'ScenarioStarted', kind: 'convoy', id: CONVOY }]);
    expect(s.scenarios.convoys).toEqual([{ id: CONVOY, ships: [
      { id: allyId(CONVOY, 1), x: -1500, y: 1200, heading: Math.atan2(1, 0), hull: 300_000, shield: 60_000, lastHitTick: 0, leg: 1, arrived: false },
      { id: allyId(CONVOY, 2), x: -1560, y: 1200, heading: Math.atan2(1, 0), hull: 150_000, shield: 0, lastHitTick: 0, leg: 1, arrived: false },
    ], lost: 0, ambush: 0, wave: null, startedTick: s.tick }]);
    expect(applyEffects(content, s, [{ type: 'convoy', convoy: CONVOY, action: 'start' }], [])).toBe(s);
  });

  it('holds while its escort is far away, moves when you are close, and is never fired on by your guns', () => {
    const far = { ...started(), ship: { ...started().ship, x: 0, y: -1000 } };
    expect(run(content, far, 60).state.scenarios.convoys[0]!.ships[0]!.x).toBe(-1500);
    expect(scenarioLine(content, far)).toMatch(/· holding: stay within 400 of the lead$/);
    const near = run(content, started(), 60).state;
    expect(near.scenarios.convoys[0]!.ships[0]!.x).toBeGreaterThan(-1500);
    // Selectable as an ally, never as a hostile.
    const picked = must(content, near, { type: 'SelectTarget', target: allyId(CONVOY, 1) });
    expect(selectTarget(content, picked)).toMatchObject({ name: 'Alpha', hostile: false, ally: true, action: { kind: 'none' } });
    expect(applyCommand(content, picked, cmd({ type: 'SetFiring', firing: true }))).toMatchObject({ ok: false, code: 'no-hostile' });
  });

  it('springs its ambush past the waypoint: raiders go for the nearest freighter until you hit them, then turn on you for a while', () => {
    let s = run(content, started(), 30 * 12, (x) => toward(x, x.scenarios.convoys[0]!.ships[0]!.x, x.scenarios.convoys[0]!.ships[0]!.y + 120, 40)).state;
    const raider = s.encounter.wing.find((e) => e.group === `convoy:${CONVOY}`)!;
    expect(raider).toBeDefined();
    expect(chooseAim(content, s, raider)).toMatch(/^ally\.convoy\.test\.shale\.\d$/);
    // A hit from your guns turns it; after the aggro time it goes back to the cargo.
    s = { ...s, encounter: { ...s.encounter, wing: s.encounter.wing.map((e) => (e.id === raider.id ? { ...e, provokedTick: s.tick } : e)) } };
    expect(chooseAim(content, s, s.encounter.wing.find((e) => e.id === raider.id)!)).toBeNull();
    const later = { ...s, tick: s.tick + 6 * SECOND };
    expect(chooseAim(content, later, later.encounter.wing.find((e) => e.id === raider.id)!)).toMatch(/^ally\./);
  });

  it('a freighter shot to nothing is lost; with every freighter gone the convoy is lost (a retry can start it again)', () => {
    let s = started();
    const raider: EnemyState = { id: 'enemy.instance.60', def: SKIRMISHER, x: -1500, y: 1300, heading: 0, hull: 140_000, shield: 40_000, lastHitTick: 0, mode: 'attack', cycle: 21, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, group: `convoy:${CONVOY}`, aim: allyId(CONVOY, 1) };
    s = { ...s, ship: { ...s.ship, x: 0, y: -1400 }, scenarios: { ...s.scenarios, convoys: s.scenarios.convoys.map((c) => ({ ...c, wave: 0, ambush: 1, ships: c.ships.map((x) => ({ ...x, hull: 2_000, shield: 0 })) })) }, encounter: { ...s.encounter, wing: [raider], nextEnemy: 61 } };
    const out = run(content, s, 30 * 30);
    expect(out.events.filter((e) => e.type === 'AllyLost').map((e) => (e.type === 'AllyLost' ? e.ship : ''))).toEqual(expect.arrayContaining([allyId(CONVOY, 1), allyId(CONVOY, 2)]));
    expect(out.events).toContainEqual({ type: 'ScenarioEnded', kind: 'convoy', id: CONVOY, outcome: 'lost', survivors: 0 });
    expect(out.state.flags[`lost.${CONVOY}`]).toBe(true);
    expect(out.state.scenarios.convoys).toEqual([]);
    expect(out.state.encounter.wing).toEqual([]);
    // Lost is not resolved: it can be sent again.
    expect(applyEffects(content, out.state, [{ type: 'convoy', convoy: CONVOY, action: 'start' }], []).scenarios.convoys).toHaveLength(1);
  });

  it('arrives with its survivors counted; the objective asks for enough of them; the convoy line and toasts tell the story', () => {
    // Its ambush already beaten (a test shortcut), the escort keeping beside the lead freighter.
    let t = started();
    t = { ...t, scenarios: { ...t.scenarios, convoys: t.scenarios.convoys.map((c) => ({ ...c, ambush: 1 })) } };
    const done = run(content, t, 30 * 40, (x) => {
      const lead = x.scenarios.convoys[0]?.ships.find((y) => !y.arrived);
      return lead ? toward(x, lead.x + 30, lead.y + 120, 30) : HOLD;
    });
    expect(done.events).toContainEqual({ type: 'ScenarioEnded', kind: 'convoy', id: CONVOY, outcome: 'arrived', survivors: 2 });
    expect(done.state.scenarios.arrivals[CONVOY]).toBe(2);
    expect(done.state.flags[`arrived.${CONVOY}`]).toBe(true);
    // Arrived is resolved: starting it again changes nothing.
    expect(applyEffects(content, done.state, [{ type: 'convoy', convoy: CONVOY, action: 'start' }], []).scenarios.convoys).toEqual([]);
    const objective = content.missions.get('mission.test.set-pieces')!.stages[0]!.objectives[0]!;
    const progress = { stage: 0, counts: {}, done: [], missed: [], startedTick: 0 };
    expect(objectiveStatus(content, done.state, progress, objective).done).toBe(true);
    expect(objectiveStatus(content, { ...done.state, scenarios: { ...done.state.scenarios, arrivals: { [CONVOY]: 1 } } }, progress, objective).done).toBe(false);
    expect(setPieceToast(content, done.state, { type: 'ScenarioEnded', kind: 'convoy', id: CONVOY, outcome: 'arrived', survivors: 2 })!.text).toBe('Test convoy arrived: 2 of 2 freighters made it.');
  });

  it('the pinned mission marks the lead freighter, the zone and the run point the objectives are about', () => {
    let s = pilot(content, [AC]);
    // The flag starts the test mission on the next step; its start effects launch all three set pieces.
    s = stepWorld(content, { ...s, flags: { ...s.flags, 'test.set-pieces': true } }, HOLD).state;
    s = must(content, s, { type: 'PinMission', mission: 'mission.test.set-pieces' });
    const here = missionMarkers(content, s);
    const lead = s.scenarios.convoys[0]!.ships[0]!;
    expect(here).toContainEqual({ x: lead.x, y: lead.y, label: 'Both freighters arrive', kind: 'site' });
    expect(here).toContainEqual({ x: -2000, y: -1000, label: 'Escape', kind: 'waypoint' });
    const home = content.sectors.get('sector.anchor.dock-nine')!.claimSites[0]!;
    expect(missionMarkers(content, s, 'sector.anchor.dock-nine')).toContainEqual({ x: home.x, y: home.y, label: 'Hold the claim', kind: 'site' });
  });

  it('docking or leaving pauses it: raiders out break off, that ambush is set again, and the convoy holds; a save mid-run round-trips', () => {
    let s = run(content, started(), 30 * 12, (x) => toward(x, x.scenarios.convoys[0]!.ships[0]!.x, x.scenarios.convoys[0]!.ships[0]!.y + 120, 40)).state;
    expect(s.scenarios.convoys[0]!.wave).toBe(0);
    expect(roundTrip(content, s)).toEqual(s);
    const left = enterSector(content, s, 'sector.anchor.dock-nine', 0, 300, 0, []);
    expect(left.encounter.wing).toEqual([]);
    const paused = stepWorld(content, left, HOLD);
    expect(paused.events).toContainEqual({ type: 'ScenarioPaused', kind: 'convoy', id: CONVOY, reason: 'left' });
    expect(paused.state.scenarios.convoys[0]).toMatchObject({ wave: null, ambush: 0 });
    expect(selectHud(content, paused.state).objective).toMatch(/^ESCORT Test convoy: holding in Shale Belt until you join it · 2\/2 freighters$/);
    const ships = paused.state.scenarios.convoys[0]!.ships;
    expect(run(content, paused.state, 90).state.scenarios.convoys[0]!.ships).toEqual(ships);
    // Back in the sector beside it, it moves on and springs that ambush again.
    s = enterSector(content, paused.state, SHALE, ships[0]!.x + 40, ships[0]!.y + 100, 0, []);
    const back = run(content, s, 60);
    expect(back.events.some((e) => e.type === 'WaveLaunched' && e.kind === 'convoy' && e.wave === 0)).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------------

describe('defending a fortified zone (masterplan v1.0 4.3 "defend a fortified zone")', () => {
  const DEFENCE = 'defence.test.home';
  const home = content.sectors.get('sector.anchor.dock-nine')!.claimSites[0]!;
  /** Armed, the pilot outside the zone in the home sector. */
  const armed = (): GameState => {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = { ...s, ship: { ...s.ship, x: home.x + 600, y: home.y }, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
    return applyEffects(content, s, [{ type: 'defence', defence: DEFENCE, action: 'arm' }], []);
  };

  it('starts when you enter the zone, sends its waves on time at the structure, and is held when the last wave is beaten', () => {
    let s = armed();
    expect(run(content, s, 60).state.scenarios.defences[0]!.status).toBe('armed');
    s = { ...s, ship: { ...s.ship, x: home.x + 100 } };
    const go = stepWorld(content, s, HOLD);
    expect(go.events).toContainEqual({ type: 'ScenarioStarted', kind: 'defence', id: DEFENCE });
    s = go.state;
    s = run(content, s, 5 * SECOND).state;
    const raider = s.encounter.wing.find((e) => e.group === `defence:${DEFENCE}`)!;
    expect(raider).toBeDefined();
    expect(chooseAim(content, s, raider)).toBe(structureId(DEFENCE));
    expect(selectHud(content, s).objective).toMatch(/^HOLD the test claim: wave 1\/2 · 1 raider · Test beacon \d+%$/);
    // Destroy each wave as it comes (test shortcut: the hull at one), and the zone holds.
    const kill = (x: GameState): GameState => ({ ...x, encounter: { ...x.encounter, wing: x.encounter.wing.map((e) => ({ ...e, hull: 1, shield: 0 })) } });
    let events: GameEvent[] = [];
    for (let i = 0; i < 30 * 30 && s.scenarios.defences.length > 0; i++) {
      const target = s.encounter.wing[0];
      if (target) {
        s = kill(s);
        if (s.target !== target.id) s = must(content, s, { type: 'SelectTarget', target: target.id });
        if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
      }
      const out = stepWorld(content, s, target ? toward(s, target.x, target.y, 100) : toward(s, home.x + 100, home.y, 20));
      s = out.state;
      events = [...events, ...out.events];
    }
    // The first wave (one raider) came before the loop; the second brings two.
    expect(events.filter((e) => e.type === 'WaveLaunched').map((e) => (e.type === 'WaveLaunched' ? e.raiders : 0))).toEqual([2]);
    expect(events).toContainEqual({ type: 'ScenarioEnded', kind: 'defence', id: DEFENCE, outcome: 'held', survivors: 0 });
    expect(s.flags[`held.${DEFENCE}`]).toBe(true);
    expect(applyEffects(content, s, [{ type: 'defence', defence: DEFENCE, action: 'arm' }], []).scenarios.defences).toEqual([]);
  });

  it('falls when its integrity is gone, then regroups from the wave it reached (never a campaign fail)', () => {
    let s = armed();
    s = { ...s, ship: { ...s.ship, x: home.x + 100 } };
    s = run(content, s, 1).state;
    s = { ...s, scenarios: { ...s.scenarios, defences: s.scenarios.defences.map((d) => ({ ...d, wave: 1, integrity: 5_000 })) } };
    const out = run(content, s, 40 * SECOND);
    expect(out.events).toContainEqual({ type: 'ScenarioEnded', kind: 'defence', id: DEFENCE, outcome: 'fell', survivors: 0 });
    expect(out.state.flags[`fell.${DEFENCE}`]).toBe(true);
    // Back at wave 2 (its checkpoint) with the structure patched up; it starts again after the regroup.
    let at = s;
    for (let i = 0; i < 40 * SECOND && at.scenarios.defences[0]!.status === 'active'; i++) at = stepWorld(content, at, HOLD).state;
    expect(at.scenarios.defences[0]).toMatchObject({ status: 'armed', wave: 1, integrity: 300_000, nextWaveTick: at.tick + DEFENCE_REGROUP_SECONDS * SECOND });
    expect(at.encounter.wing).toEqual([]);
    // Standing in the zone, it starts again once the regroup is over.
    expect(run(content, at, DEFENCE_REGROUP_SECONDS * SECOND - 1).state.scenarios.defences[0]!.status).toBe('armed');
    expect(run(content, at, DEFENCE_REGROUP_SECONDS * SECOND + 1).state.scenarios.defences[0]!.status).toBe('active');
  });

  it('a powered turret at the claim fires on the nearest attacker, and a shield array takes its share of the hits on the structure', () => {
    const build = (def: string): GameState => {
      let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
      s = { ...s, credits: 200_000, ship: { ...s.ship, x: home.x + 60, y: home.y + 60, vx: 0, vy: 0 }, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null }, flags: { ...s.flags, 'licence.shield-array': true } };
      s = must(content, s, { type: 'Claim', site: HOME });
      s = must(content, s, { type: 'Build', def: 'building.power.solar-array', socket: 1 });
      s = { ...s, colonies: s.colonies.map((c) => ({ ...c, storage: { ...c.storage, 'resource.alloy-plates': 12, 'resource.glass': 4 } })) };
      return must(content, s, { type: 'Build', def, socket: 2 });
    };
    const attacker = (id: string, dx: number): EnemyState => ({ id, def: SKIRMISHER, x: home.x + dx, y: home.y, heading: 0, hull: 140_000, shield: 40_000, lastHitTick: 0, mode: 'attack', cycle: 30, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, group: `defence:${DEFENCE}`, aim: structureId(DEFENCE) });
    const under = (s: GameState): GameState => {
      const a = applyEffects(content, s, [{ type: 'defence', defence: DEFENCE, action: 'arm' }], []);
      const active = { ...a, scenarios: { ...a.scenarios, defences: a.scenarios.defences.map((d) => ({ ...d, status: 'active' as const, nextWaveTick: null })) } };
      return { ...active, encounter: { ...active.encounter, wing: [attacker('enemy.instance.81', 140), attacker('enemy.instance.82', 200)], nextEnemy: 83 } };
    };
    // The turret works the nearer attacker only (never split), whether or not the player fires.
    const guarded = under(build('building.defence.turret'));
    const next = stepWorld(content, guarded, HOLD).state;
    const [near, far] = [next.encounter.wing.find((e) => e.id === 'enemy.instance.81')!, next.encounter.wing.find((e) => e.id === 'enemy.instance.82')!];
    expect(near.shield + near.hull).toBeLessThan(180_000);
    expect(far.shield + far.hull).toBe(180_000);
    // A shield array over the structure: the same raider fire takes less integrity than without one.
    const lost = (s: GameState): number => s.scenarios.defences[0]!.integrity - run(content, s, 4 * SECOND).state.scenarios.defences[0]!.integrity;
    const shielded = under(build('building.defence.shield-array'));
    const bare = { ...shielded, colonies: shielded.colonies.map((c) => ({ ...c, buildings: c.buildings.filter((b) => b.def !== 'building.defence.shield-array') })) };
    expect(lost(shielded)).toBeGreaterThan(0);
    expect(lost(shielded)).toBeLessThan(lost(bare));
  });

  it('docking mid-defence is a retreat: the attackers pull back and the zone waits at its wave with the structure patched', () => {
    let s = armed();
    s = { ...s, ship: { ...s.ship, x: home.x + 100 } };
    s = run(content, s, 6 * SECOND).state;
    expect(s.encounter.wing.length).toBeGreaterThan(0);
    expect(roundTrip(content, s)).toEqual(s);
    const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
    s = { ...s, ship: { ...s.ship, x: dock.x, y: dock.y + 50, vx: 0, vy: 0 } };
    const docked = applyCommand(content, must(content, s, { type: 'Dock', station: dock.id }), cmd({ type: 'SkipDocking' }));
    if (!docked.ok) throw new Error(docked.detail);
    expect(docked.value.state.encounter.wing).toEqual([]);
    const paused = stepWorld(content, docked.value.state, HOLD);
    expect(paused.events).toContainEqual({ type: 'ScenarioPaused', kind: 'defence', id: DEFENCE, reason: 'docked' });
    expect(paused.state.scenarios.defences[0]).toMatchObject({ status: 'armed', wave: 0, integrity: 300_000 });
  });
});

// ---------------------------------------------------------------------------------------------------

describe('interception evasion (masterplan v1.0 4.3 "noncombat route has an interception evasion sequence")', () => {
  const RUN = 'run.test.shale';
  const armedRun = (flag = true): GameState => {
    const s = pilot(content, [AC], { x: -2100, y: -1000 });
    return applyEffects(content, flag ? { ...s, flags: { ...s.flags, 'test.cargo': true } } : s, [{ type: 'evasion', run: RUN, action: 'arm' }], []);
  };

  it('will not start without what it carries; with it, entering the start ring launches the run and its interceptors', () => {
    const without = run(content, armedRun(false), 30, (x) => toward(x, -2000, -1000, 5));
    expect(without.state.scenarios.runs[0]!.status).toBe('armed');
    const go = run(content, armedRun(), 60, (x) => toward(x, -2000, -1000, 5));
    expect(go.events).toContainEqual({ type: 'ScenarioStarted', kind: 'run', id: RUN });
    expect(go.events.some((e) => e.type === 'WaveLaunched' && e.kind === 'run')).toBe(true);
    expect(go.state.encounter.wing.map((e) => e.group)).toEqual([`run:${RUN}`]);
  });

  it('flying the waypoints in order escapes; the interceptors break off', () => {
    const fast = { ...armedRun(), ship: { ...armedRun().ship, x: -2000, y: -1000 } };
    const out = run(content, fast, 60 * SECOND, (x) => {
      const r = x.scenarios.runs[0];
      if (!r) return HOLD;
      const def = content.scenarios.runs.get(RUN)!;
      const wp = r.status === 'armed' ? def.start : def.waypoints[r.waypoint]!;
      return toward(x, wp.x, wp.y, 1);
    });
    expect(out.events.filter((e) => e.type === 'RunWaypoint')).toEqual([{ type: 'RunWaypoint', run: RUN, waypoint: 1, of: 2 }, { type: 'RunWaypoint', run: RUN, waypoint: 2, of: 2 }]);
    expect(out.events).toContainEqual({ type: 'ScenarioEnded', kind: 'run', id: RUN, outcome: 'escaped', survivors: 0 });
    expect(out.state.flags[`escaped.${RUN}`]).toBe(true);
    expect(out.state.encounter.wing).toEqual([]);
  });

  it('a full lock is caught: no loss, the run re-arms at its start for a retry; a save mid-run round-trips', () => {
    let s = { ...armedRun(), ship: { ...armedRun().ship, x: -2000, y: -1000 } };
    s = run(content, s, 3 * SECOND).state;
    expect(s.scenarios.runs[0]!.status).toBe('running');
    expect(roundTrip(content, s)).toEqual(s);
    // Sit still and let the interceptor close in.
    const credits = s.credits;
    const cargo = s.cargo;
    let out = { state: s, events: [] as GameEvent[] };
    for (let i = 0; i < 30 * SECOND && !out.events.some((e) => e.type === 'ScenarioEnded'); i++) {
      const step = stepWorld(content, out.state, HOLD);
      out = { state: step.state, events: [...out.events, ...step.events] };
    }
    expect(out.events).toContainEqual({ type: 'ScenarioEnded', kind: 'run', id: RUN, outcome: 'caught', survivors: 0 });
    // Still in the start ring, it does not start again until the pickets have regrouped.
    expect(run(content, out.state, 4 * SECOND).state.scenarios.runs[0]!.status).toBe('armed');
    expect(run(content, out.state, 6 * SECOND).state.scenarios.runs[0]!.status).toBe('running');
    expect(out.state.flags[`caught.${RUN}`]).toBe(true);
    // Back at its start, waiting out the pickets' regroup before it can start again.
    expect(out.state.scenarios.runs[0]).toMatchObject({ id: RUN, status: 'armed', waypoint: 0, lock: 0, launched: 0 });
    expect(out.state.scenarios.runs[0]!.startedTick).toBeGreaterThan(s.tick);
    expect(out.state.credits).toBe(credits);
    expect(out.state.cargo).toEqual(cargo);
    expect(out.state.flags['test.cargo']).toBe(true);
    expect(setPieceToast(content, out.state, { type: 'ScenarioEnded', kind: 'run', id: RUN, outcome: 'caught', survivors: 0 })!.text).toMatch(/^Caught: /);
  });

  it('the lock builds only while an interceptor is close and bleeds off when none is; the HUD line shows it', () => {
    let s = { ...armedRun(), ship: { ...armedRun().ship, x: -2000, y: -1000 } };
    s = run(content, s, 2).state;
    const near = run(content, s, 4 * SECOND).state;
    expect(selectHud(content, near).objective).toMatch(/^RUN the test run: One \(1\/2\) · \d+ away · LOCK \d+%$/);
    // Close: it builds. Clear of every interceptor: it bleeds away.
    expect(near.scenarios.runs[0]!.lock).toBeGreaterThan(0);
    const clear = { ...near, encounter: { ...near.encounter, wing: near.encounter.wing.map((e) => ({ ...e, x: e.x + 2000, mode: 'flee' as const })) } };
    expect(stepWorld(content, clear, HOLD).state.scenarios.runs[0]!.lock).toBeLessThan(near.scenarios.runs[0]!.lock);
  });
});

// ---------------------------------------------------------------------------------------------------

describe('fleet trade routes (masterplan v1.0 §7 fleet order "trade route"; 4.2 "establish a trade route")', () => {
  const HELIX = 'station.kepler.helix-gate';
  const CROWN = 'station.kepler.crown-watch';
  const NICKEL = 'resource.nickel-ore';
  /** Docked at Helix Gate with a captained Mule parked there. */
  function docked(credits = 20_000): { s: GameState; ship: StoredShip } {
    let s = must(shipped, openWorld(createNewGame(shipped)), { type: 'SkipTutorial' });
    const sector = shipped.sectors.get('sector.kepler.helix-gate')!;
    const st = sector.stations[0]!;
    s = enterSector(shipped, s, sector.id, st.x, st.y + 40, 0, []);
    s = { ...s, credits, flags: { ...s.flags, 'unlock.kepler': true } };
    s = must(shipped, must(shipped, s, { type: 'Dock', station: st.id }), { type: 'SkipDocking' });
    const ship: StoredShip = { id: 'ship.instance.9', hullId: 'hull.union.burro', name: 'Burro', fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: 170_000, station: st.id, job: null };
    s = { ...s, hangar: [ship], nextShip: 10, flags: { ...s.flags, [`captain.${ship.id}`]: true } };
    return { s, ship };
  }

  it('plans a buy-here, sell-there loop at the stations\' own prices and brokerage, and says why one cannot run', () => {
    const { s, ship } = docked();
    const plan = planJob(shipped, s, ship, { kind: 'trade', resource: NICKEL, to: CROWN });
    expect(plan.blocked).toBeNull();
    // As many as still pay at the far end, never more than the hold.
    expect(plan.unitsPerTrip).toBeGreaterThan(0);
    expect(plan.unitsPerTrip).toBeLessThanOrEqual(shipStats(shipped, { hullId: 'hull.union.burro', fit: {}, modules: {} }).cargoCapacity);
    expect(plan.creditsPerTrip).toBeGreaterThan(plan.costPerTrip);
    // Same station, a lane away, goods the far end will not take, the restricted list, an empty wallet:
    expect(planJob(shipped, s, ship, { kind: 'trade', resource: NICKEL, to: HELIX }).blocked).toBe('Sell somewhere other than where it buys');
    expect(planJob(shipped, s, ship, { kind: 'trade', resource: NICKEL, to: 'station.anchor.dock-nine' }).blocked).toBe('Trade routes stay inside one system: no lanes');
    expect(planJob(shipped, s, ship, { kind: 'trade', resource: 'resource.alloy-plates', to: CROWN }).blocked).toMatch(/^Helix restricted list/);
    expect(planJob(shipped, { ...s, credits: 0 }, ship, { kind: 'trade', resource: NICKEL, to: CROWN }).blocked).toBe('Not enough credits for a load');
    // The Hangar lists it with rate, risk, cargo and the margin; the best trade first among trades.
    const view = selectHangar(shipped, s)!;
    const option = view.owned.find((o) => o.id === ship.id)!.fleet!.options.find((o) => o.order.kind === 'trade' && o.order.resource === NICKEL)!;
    expect(option.title).toBe('Trade nickel ore to Crown Watch');
    expect(option.details).toMatch(/^Buy \d+ nickel ore here for [\d,]+ Cr · sell for [\d,]+ Cr · \+[\d,]+ Cr a trip of \dm \d\ds \(~[\d,]+ Cr\/min, prices move as it trades\)$/);
    expect(option.blocked).toBeNull();
  });

  it('runs the loop: buys at home through the market, sells at the far end, flies home, goes again; recall ends it at home', () => {
    let { s } = docked();
    const credits = s.credits;
    s = must(shipped, s, { type: 'AssignJob', ship: 'ship.instance.9', order: { kind: 'trade', resource: NICKEL, to: CROWN } });
    expect(s.hangar[0]!.job).toMatchObject({ phase: 'working', ticks: 0 });
    const plan = planJob(shipped, s, s.hangar[0]!, { kind: 'trade', resource: NICKEL, to: CROWN });
    const loop = plan.workTicks + plan.outTicks + plan.unloadTicks + plan.backTicks;
    const out = run(shipped, s, loop + 5);
    const bought = out.events.find((e) => e.type === 'FleetBought');
    const sold = out.events.find((e) => e.type === 'FleetSold');
    expect(bought).toMatchObject({ ship: 'ship.instance.9', station: HELIX, resource: NICKEL, units: plan.unitsPerTrip, credits: plan.costPerTrip });
    expect(sold).toMatchObject({ ship: 'ship.instance.9', station: CROWN, site: null, resource: NICKEL, units: plan.unitsPerTrip, credits: plan.creditsPerTrip });
    expect(out.state.credits).toBe(credits - plan.costPerTrip + plan.creditsPerTrip);
    expect(out.state.markets[HELIX]!.stock[NICKEL]).toBe(s.markets[HELIX]!.stock[NICKEL]! - plan.unitsPerTrip);
    expect(out.state.hangar[0]!.job).toMatchObject({ phase: 'working' });
    expect(roundTrip(shipped, out.state)).toEqual(out.state);
    // Recalled while loading at home: stands down at once.
    const recalled = applyCommand(shipped, out.state, cmd({ type: 'RecallShip', ship: 'ship.instance.9' }));
    if (!recalled.ok) throw new Error(recalled.detail);
    expect(recalled.value.state.hangar[0]!.job).toBeNull();
    expect(recalled.value.events).toContainEqual({ type: 'FleetJobEnded', ship: 'ship.instance.9', reason: 'recalled' });
    // Recalled under way: it sells its load and comes home before standing down.
    const underway = run(shipped, s, plan.workTicks + 3).state;
    const r2 = applyCommand(shipped, underway, cmd({ type: 'RecallShip', ship: 'ship.instance.9' }));
    if (!r2.ok) throw new Error(r2.detail);
    const home = run(shipped, r2.value.state, plan.outTicks + plan.unloadTicks + plan.backTicks + 5);
    expect(home.events.some((e) => e.type === 'FleetSold')).toBe(true);
    expect(home.state.hangar[0]!.job).toBeNull();
  });

  it('waits at home when the margin is gone instead of trading at a loss', () => {
    let { s } = docked();
    s = must(shipped, s, { type: 'AssignJob', ship: 'ship.instance.9', order: { kind: 'trade', resource: NICKEL, to: CROWN } });
    // The far end flooded with nickel: no margin.
    s = { ...s, markets: { ...s.markets, [CROWN]: { ...s.markets[CROWN]!, stock: { ...s.markets[CROWN]!.stock, [NICKEL]: 5000 } } } };
    const out = run(shipped, s, 30 * 30);
    expect(out.events.some((e) => e.type === 'FleetBought')).toBe(false);
    expect(out.state.credits).toBe(s.credits);
    expect(selectHangar(shipped, out.state)!.owned.find((o) => o.id === 'ship.instance.9')!.fleet!.status).toMatch(/^Trade nickel ore to Crown Watch · waiting at home: no margin now/);
  });

  it('counts for sell objectives by fleet and fleetJob objectives by trade', () => {
    let { s } = docked();
    s = { ...s, flags: { ...s.flags, 'test.set-pieces': true } };
    // The test mission needs the variant content; its objectives are checked through their own test.
    const mission = content.missions.get('mission.test.set-pieces')!;
    const sellFleet = mission.stages[0]!.objectives.find((o) => o.id === 'fleet-sold')!;
    const trading = mission.stages[0]!.objectives.find((o) => o.id === 'trading')!;
    s = must(shipped, s, { type: 'AssignJob', ship: 'ship.instance.9', order: { kind: 'trade', resource: NICKEL, to: CROWN } });
    const progress = { stage: 0, counts: { 'fleet-sold': 12 }, done: [], missed: [], startedTick: 0 };
    expect(objectiveStatus(content, s, progress, sellFleet)).toEqual({ done: true, have: 10, need: 10 });
    expect(objectiveStatus(content, s, progress, trading)).toEqual({ done: true, have: 1, need: 1 });
  });

  it('refuses a malformed trade order', () => {
    const { s } = docked();
    expect(applyCommand(shipped, s, cmd({ type: 'AssignJob', ship: 'ship.instance.9', order: { kind: 'trade', resource: NICKEL } as never }))).toMatchObject({ ok: false, code: 'bad-order' });
    expect(applyCommand(shipped, s, cmd({ type: 'AssignJob', ship: 'ship.instance.9', order: { kind: 'trade', resource: NICKEL, to: HELIX } }))).toMatchObject({ ok: false, code: 'cannot-assign' });
  });
});

// ---------------------------------------------------------------------------------------------------

describe('chapter 4 hooks as shipped (content/scenarios.json)', () => {
  it('the Crown supply convoy reaches the Ore Crown gate under escort, its ambushes fought off', () => {
    let s = must(shipped, openWorld(createNewGame(shipped)), { type: 'SkipTutorial' });
    s = enterSector(shipped, s, 'sector.kepler.narrow-crossing', 400, 300, 0, []);
    const fit = { 'weapon-1': 'module-instance.100', 'weapon-2': 'module-instance.101' };
    s = { ...s, hullId: 'hull.ragline.jackal', modules: { ...s.modules, 'module-instance.100': AC, 'module-instance.101': PL }, fit, fitVersion: s.fitVersion + 1, encounter: { ...s.encounter, nextSpawnTick: null } };
    const st = shipStats(shipped, s);
    s = { ...s, combat: { hull: st.hullMax * 1000, shield: st.shieldMax * 1000, lastHitTick: 0, firing: false } };
    s = applyEffects(shipped, s, [{ type: 'convoy', convoy: 'convoy.kepler.crown-supply', action: 'start' }], []);
    const out = run(shipped, s, 30 * 60 * 3, (x) => {
      const raider = x.encounter.wing[0];
      if (raider) {
        if (x.target !== raider.id) x = must(shipped, x, { type: 'SelectTarget', target: raider.id });
        return toward(x, raider.x, raider.y, 140);
      }
      const lead = x.scenarios.convoys[0]?.ships.find((y) => !y.arrived);
      return lead ? toward(x, lead.x + 60, lead.y + 60, 50) : HOLD;
    });
    // (The pilot above selects but does not fire: the freighters take the ambushes and still arrive.)
    const ended = out.events.find((e) => e.type === 'ScenarioEnded');
    expect(ended).toMatchObject({ kind: 'convoy', id: 'convoy.kepler.crown-supply', outcome: 'arrived' });
    expect(out.events.filter((e) => e.type === 'WaveLaunched').length).toBeGreaterThanOrEqual(1);
  });

  it('the manifest run starts only with the manifests aboard and can be escaped by a fast ship flying its line', () => {
    let s = must(shipped, openWorld(createNewGame(shipped)), { type: 'SkipTutorial' });
    const def = shipped.scenarios.runs.get('run.kepler.manifest-run')!;
    s = enterSector(shipped, s, def.sector, def.start.x, def.start.y, 0, []);
    s = { ...s, hullId: 'hull.ragline.jackal', fit: {}, fitVersion: s.fitVersion + 1, encounter: { ...s.encounter, nextSpawnTick: null } };
    s = { ...s, combat: { hull: 250_000, shield: 110_000, lastHitTick: 0, firing: false } };
    s = applyEffects(shipped, s, [{ type: 'evasion', run: def.id, action: 'arm' }], []);
    expect(run(shipped, s, 30).state.scenarios.runs[0]!.status).toBe('armed');
    expect(scenarioLine(shipped, s)).toBeNull();
    s = { ...s, flags: { ...s.flags, 'carry.manifests': true } };
    const out = run(shipped, s, 60 * SECOND, (x) => {
      const r = x.scenarios.runs[0];
      if (!r) return HOLD;
      const wp = r.status === 'armed' ? def.start : def.waypoints[r.waypoint]!;
      return toward(x, wp.x, wp.y, 1);
    });
    expect(out.events).toContainEqual({ type: 'ScenarioEnded', kind: 'run', id: def.id, outcome: 'escaped', survivors: 0 });
  });

  it('the Ore Crown claim defence holds against its waves with a fighting pilot', () => {
    let s = must(shipped, openWorld(createNewGame(shipped)), { type: 'SkipTutorial' });
    const def = shipped.scenarios.defences.get('defence.kepler.crown-claim')!;
    const site = shipped.sectors.get(def.sector)!.claimSites.find((c) => c.id === def.site)!;
    s = enterSector(shipped, s, def.sector, site.x - 150, site.y + 150, 0, []);
    // The chapter 4 player (M6-HARDPOINTS-01): a Jackal with its extra spot bought at a yard (M6-HARDPOINTS-02), the ion
    // there (its old third mount).
    s = boughtSpot(shipped, { ...s, hullId: 'hull.ragline.jackal', fit: {}, fitVersion: s.fitVersion + 1 }, 'extra-1');
    const fit = { 'weapon-1': 'module-instance.100', 'weapon-2': 'module-instance.101', 'extra-1': 'module-instance.102' };
    s = { ...s, hullId: 'hull.ragline.jackal', modules: { ...s.modules, 'module-instance.100': AC, 'module-instance.101': PL, 'module-instance.102': ION }, fit, fitVersion: s.fitVersion + 1, encounter: { ...s.encounter, nextSpawnTick: null } };
    s = { ...s, combat: { hull: 250_000, shield: 110_000, lastHitTick: 0, firing: false } };
    s = applyEffects(shipped, s, [{ type: 'defence', defence: def.id, action: 'arm' }], []);
    let events: GameEvent[] = [];
    for (let i = 0; i < 30 * 60 * 4 && s.scenarios.defences.length > 0; i++) {
      const raider = [...s.encounter.wing].sort((a, b) => Math.hypot(a.x - site.x, a.y - site.y) - Math.hypot(b.x - site.x, b.y - site.y))[0];
      if (raider) {
        if (s.target !== raider.id) s = must(shipped, s, { type: 'SelectTarget', target: raider.id });
        if (!s.combat.firing) s = must(shipped, s, { type: 'SetFiring', firing: true });
      }
      const out = stepWorld(shipped, s, raider ? toward(s, raider.x, raider.y, 140) : toward(s, site.x - 150, site.y + 150, 30));
      s = out.state;
      events = [...events, ...out.events];
    }
    expect(events).toContainEqual({ type: 'ScenarioEnded', kind: 'defence', id: def.id, outcome: 'held', survivors: 0 });
    expect(events.filter((e) => e.type === 'WaveLaunched')).toHaveLength(def.waves.length);
  });
});

// ---------------------------------------------------------------------------------------------------

describe('save schema 16', () => {
  it('a v15 save written by the 0.23.0 build (1f854c1) mid-Breaker with three guns loads: the enemy keeps everything, the wing is empty, then every gun fires', () => {
    const text = readFileSync('tests/fixtures/save-v15-jackal-three-guns-mid-breaker.json', 'utf8').trim();
    const d = decodeSave(text, shipped);
    if (!d.ok) throw new Error(d.detail);
    const s = d.value.state;
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    const raw = JSON.parse(JSON.parse(text).payload) as { ship: { x: number; y: number }; encounter: { enemy: Record<string, unknown> } };
    // v22 (M6-WORLD-SCALE): the ship is at the same place in the doubled sector and the Breaker kept its offset from it.
    expect([s.ship.x, s.ship.y]).toEqual([raw.ship.x * 2, raw.ship.y * 2]);
    expect(s.encounter.enemy).toEqual({ ...raw.encounter.enemy, x: (raw.encounter.enemy['x'] as number) + raw.ship.x, y: (raw.encounter.enemy['y'] as number) + raw.ship.y, ...ENEMY_EXTRAS });
    expect(s.encounter.wing).toEqual([]);
    expect(s.scenarios).toEqual({ convoys: [], defences: [], runs: [], arrivals: {} });
    // v27 (M6-HARDPOINTS-01): the Jackal has the two gun mounts the owner marked; the third gun went to storage.
    expect(Object.keys(s.fit)).toEqual(['weapon-1', 'weapon-2']);
    const third = JSON.parse(JSON.parse(text).payload).fit['weapon-3'] as string;
    expect(s.modules[third]).toBeDefined();
    expect(Object.values(s.fit)).not.toContain(third);
    expect(s.hangar[0]!.job).toMatchObject({ order: { kind: 'mine' } });
    assertInvariants(shipped, s);
    // Close in: every gun now hits the Breaker.
    const e = s.encounter.enemy!;
    const close = { ...s, ship: { ...s.ship, x: e.x - 120, y: e.y, vx: 0, vy: 0 } };
    const fires = playerFires(shipped, close).map((f) => f.slot);
    expect(fires).toEqual(['weapon-1', 'weapon-2']);
    // And it saves again as 16, exactly.
    expect(roundTrip(shipped, close)).toEqual(close);
  });

  it('refuses inconsistent wings and set pieces', () => {
    const s = pilot(content, [AC]);
    const bad = (patch: Partial<GameState>): unknown => decodeSave(encodeSave({ ...s, ...patch }, 1, 0), content);
    const stray: EnemyState = { id: 'enemy.instance.70', def: SKIRMISHER, x: 0, y: 0, heading: 0, hull: 140_000, shield: 40_000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, group: 'convoy:convoy.test.shale' };
    expect(bad({ encounter: { ...s.encounter, wing: [stray] } })).toMatchObject({ ok: false, code: 'invalid' });
    expect(bad({ scenarios: { ...s.scenarios, convoys: [{ id: 'convoy.nope', ships: [], lost: 0, ambush: 0, wave: null, startedTick: 0 }] } })).toMatchObject({ ok: false, code: 'unknown-content' });
    expect(bad({ scenarios: { ...s.scenarios, runs: [{ id: 'run.test.shale', status: 'armed', waypoint: 1, lock: 0, startedTick: 0, launched: 0 }] } })).toMatchObject({ ok: false, code: 'invalid' });
    expect(bad({ scenarios: { ...s.scenarios, defences: [{ id: 'defence.test.home', status: 'armed', wave: 9, nextWaveTick: null, integrity: 1, lastHitTick: 0 }] } })).toMatchObject({ ok: false });
    expect(bad({ scenarios: { ...s.scenarios, arrivals: { 'convoy.test.shale': 3 } } })).toMatchObject({ ok: false });
    expect(MAX_WING).toBe(8);
  });
});

describe('content validation for set pieces and phase mechanics', () => {
  const broken = (edit: (raw: Raw) => void): string => {
    try {
      variant(edit);
      return '';
    } catch (e) {
      return (e as Error).message;
    }
  };

  it('refuses set pieces that send bosses, stray outside their sector, or spring past their path', () => {
    // The test set pieces are pushed last by `variant` (Red Meridian's convoy and run, M8-WORLD-RED, sit before them).
    expect(broken((r) => (r.scenarios.convoys.at(-1)!.ambushes = [{ enemies: [CROWNBREAKER], atWaypoint: 0, distance: 300 }]))).toMatch(/is a boss or a patrol/);
    expect(broken((r) => (r.scenarios.convoys.at(-1)!.path = [{ x: -1500, y: 1200 }, { x: 99_999, y: 0 }]))).toMatch(/outside sector\.anchor\.shale-belt/);
    expect(broken((r) => (r.scenarios.convoys.at(-1)!.ambushes = [{ enemies: [SKIRMISHER], atWaypoint: 2, distance: 300 }]))).toMatch(/past the path's last leg/);
    expect(broken((r) => (r.scenarios.defences.at(-1)!.site = 'site.kepler.ore-crown'))).toMatch(/is not in sector\.anchor\.dock-nine/);
    expect(broken((r) => (r.scenarios.runs.at(-1)!.interceptors = [{ enemy: 'enemy.nope', delaySeconds: 1, from: { x: 0, y: 0 } }]))).toMatch(/unknown enemy\.nope/);
  });

  it('refuses objectives and effects that name set pieces nothing starts, and phase mechanics that make no sense', () => {
    expect(broken((r) => ((r.missions.missions.at(-1) as { startEffects: unknown[] }).startEffects = []))).toMatch(/no effect starts or arms convoy\.test\.shale/);
    expect(broken((r) => ((r.missions.missions.at(-1) as { startEffects: unknown[] }).startEffects = [{ type: 'convoy', convoy: 'convoy.nope', action: 'start' }]))).toMatch(/names unknown convoy\.nope/);
    expect(broken((r) => ((r.missions.missions.at(-1) as { stages: { objectives: Record<string, unknown>[] }[] }).stages[0]!.objectives[0]!.minSurvivors = 3))).toMatch(/asks for 3 freighters/);
    const editBoss = (patch: Record<string, unknown>) => (r: Raw) => {
      const cb = (r.enemies as { enemies: { id: string; boss: { phases: Record<string, unknown>[] } }[] }).enemies.find((e) => e.id === CROWNBREAKER)!;
      Object.assign(cb.boss.phases[1]!, patch);
    };
    expect(broken(editBoss({ escorts: { enemy: CROWNBREAKER, count: 1 } }))).toMatch(/an escort is an ordinary raider/);
    expect(broken(editBoss({ ram: { speedPercent: 300, damage: 50 } }))).toMatch(/one mechanic per phase/);
  });
});

describe('sound and words for the new events', () => {
  it('every new event has a decided cue (silent where the HUD carries it)', () => {
    expect(cueForEvent({ type: 'GeneratorDown', enemy: 'e', untilTick: 1 })).toBe('combat.disabled');
    expect(cueForEvent({ type: 'RamHit', enemy: 'e' })).toBe('combat.explosion');
    expect(cueForEvent({ type: 'ScenarioEnded', kind: 'run', id: 'x', outcome: 'caught', survivors: 0 })).toBe('faction.worse');
    expect(cueForEvent({ type: 'ScenarioEnded', kind: 'convoy', id: 'x', outcome: 'arrived', survivors: 2 })).toBe('mission.objective');
    expect(cueForEvent({ type: 'ScenarioEnded', kind: 'convoy', id: 'x', outcome: 'stopped', survivors: 0 })).toBeNull();
    expect(cueForEvent({ type: 'AllyHit', convoy: 'x', ship: 'y', shield: 1, hull: 0 })).toBeNull();
    expect(cueForEvent({ type: 'FleetBought', ship: 's', station: 't', resource: 'r', units: 1, credits: 1 })).toBe('industry.drone');
  });

  it('toasts name what happened and what to do', () => {
    const s = pilot(content, [AC]);
    expect(setPieceToast(content, s, { type: 'ScenarioStarted', kind: 'convoy', id: 'convoy.test.shale' })!.text).toBe('Test convoy forming up: stay within 400 of the lead freighter and it moves. Raiders go for the cargo; hit them and they turn on you.');
    expect(setPieceToast(content, s, { type: 'WaveLaunched', kind: 'defence', id: 'defence.test.home', wave: 1, raiders: 2 })!.text).toBe('Wave 2 of 2: 2 raiders inbound.');
    expect(setPieceToast(content, s, { type: 'EscortsLaunched', enemy: 'e', def: CROWNBREAKER, count: 2 })!.text).toBe('Crownbreaker launches 2 escorts.');
    expect(setPieceToast(content, s, { type: 'ScenarioArmed', kind: 'run', id: 'run.test.shale' })!.text).toBe('The test run: enter the start ring with the test cargo, then reach Two.');
  });
});
