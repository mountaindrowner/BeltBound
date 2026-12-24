import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checksum, decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { selectHangar, selectHud, strafeButton } from '../../src/application/selectors.ts';
import { cueForEvent } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { HOSTILE_GUN_BEAT } from '../../src/domain/arcs.ts';
import { enemyIntent } from '../../src/domain/combat.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { strafeSideFor } from '../../src/domain/flight.ts';
import { strafeBlocker } from '../../src/domain/systems.ts';
import { freshEnemy } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { HOSTILE_AT_REST, type GameEvent, type GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, must, openWorld } from './helpers.ts';

/**
 * The strafe boost (M6-COMBAT-04; owner, 2026-12-05: "some ships could come with like a strafe button or like a boost,
 * a side boost, but not all"): a hull trait (content/hulls.json `strafe`), the Strafe command, its cooldown and refusals,
 * the STRAFE button, and save schema 26 (`systems.strafe`).
 */
const content = bundledContent();
const SHALE = 'sector.anchor.shale-belt';
const NEEDLE = 'hull.vela.needle';
const KESTREL = 'hull.union.kestrel';
const HOLD = { thrust: { x: 0, y: 0 }, brake: false };

function flying(hull = NEEDLE): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  // (Guns off: this is about the thrusters; a bare hull is a consistent fit on any hull.)
  s = { ...s, hullId: hull, fit: {}, fitVersion: s.fitVersion + 1, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
}

/** A skirmisher on the attack `dx` east of the ship. */
function underFire(s: GameState, dx = 140): GameState {
  const raider = freshEnemy(content.enemies.get('enemy.red-wake.skirmisher')!, 'enemy.instance.1', s.ship.x + dx, s.ship.y, -Math.PI / 2, null, null, null);
  return { ...s, encounter: { ...s.encounter, enemy: { ...raider, mode: 'attack' }, nextEnemy: 2 } };
}

describe('side thrusters are a hull trait', () => {
  it('only some hulls have them (fast Vela, Helix and Ragline light hulls, the Pelagi Manta and the Morrow Murmur); the Kestrel does not', () => {
    const fitted = [...content.hulls.values()].filter((h) => h.strafe !== null).map((h) => h.id);
    expect(fitted).toEqual(['hull.vela.needle', 'hull.vela.pipit', 'hull.ragline.shade', 'hull.helix.wasp', 'hull.pelagi.manta', 'hull.morrow.murmur']);
    expect(content.hulls.get(NEEDLE)!.strafe).toEqual({ kick: 110, cooldownSeconds: 2.5 });
    expect(content.hulls.get(KESTREL)!.strafe).toBeNull();
  });
});

describe('the Strafe command', () => {
  it('kicks the ship across its nose (heading kept), starts the cooldown, and alternates sides when none is asked', () => {
    const s = flying();
    const r = applyCommand(content, s, cmd({ type: 'Strafe', side: 'right' }));
    if (!r.ok) throw new Error(r.detail);
    const t = r.value.state;
    // Heading 0 (nose up the screen): right is +x.
    expect(t.ship.vx).toBeCloseTo(s.ship.vx + 110, 6);
    expect(t.ship.vy).toBeCloseTo(s.ship.vy, 6);
    expect(t.ship.heading).toBe(s.ship.heading);
    expect(t.systems.strafe).toEqual({ readyTick: s.tick + 75, side: 'right' });
    expect(r.value.events).toContainEqual({ type: 'Strafed', side: 'right', readyTick: s.tick + 75 });
    // Recharging: refused with the seconds left, the state untouched.
    const again = applyCommand(content, t, cmd({ type: 'Strafe', side: null }));
    expect(again).toMatchObject({ ok: false, code: 'strafe-unavailable', detail: 'Recharging 3s' });
    // After the cooldown, no side asked: on the way it still drifts (the dodge keeps its crossing speed)...
    const later = { ...t, tick: t.systems.strafe.readyTick, ship: { ...t.ship, vx: 40 } };
    expect(must(content, later, { type: 'Strafe', side: null }).systems.strafe.side).toBe('right');
    // ...and once the drift has died away, the other side from last time.
    const still = { ...later, ship: { ...later.ship, vx: 5 } };
    const left = must(content, still, { type: 'Strafe', side: null });
    expect(left.systems.strafe.side).toBe('left');
    expect(left.ship.vx).toBeCloseTo(5 - 110, 6);
  });

  it('never pushes the ship past its top speed', () => {
    const s = flying();
    const top = shipStats(content, s).maxSpeed;
    const fast = { ...s, ship: { ...s.ship, vx: 0, vy: -top } };
    const kicked = must(content, fast, { type: 'Strafe', side: 'left' });
    expect(Math.hypot(kicked.ship.vx, kicked.ship.vy)).toBeLessThanOrEqual(top + 1e-9);
    expect(kicked.ship.vx).toBeLessThan(0);
  });

  it('is refused without side thrusters, docked, under the autopilot, with engines knocked out, and for a side that is not one', () => {
    const s = flying();
    expect(applyCommand(content, flying(KESTREL), cmd({ type: 'Strafe', side: 'left' }))).toMatchObject({ ok: false, code: 'strafe-unavailable', detail: 'No side thrusters on this hull' });
    expect(applyCommand(content, { ...s, dockedAt: 'station.anchor.dock-nine' }, cmd({ type: 'Strafe', side: 'left' }))).toMatchObject({ ok: false, detail: 'Undock first' });
    expect(applyCommand(content, { ...s, edgeRecall: s.tick }, cmd({ type: 'Strafe', side: 'left' }))).toMatchObject({ ok: false, detail: 'The autopilot has the helm' });
    const engines = { ...s, systems: { ...s.systems, subsystems: { ...s.systems.subsystems, engines: s.tick + 100 } } };
    expect(applyCommand(content, engines, cmd({ type: 'Strafe', side: 'left' }))).toMatchObject({ ok: false, detail: 'Engines knocked out' });
    for (const side of ['up', 1, undefined, Number.NaN]) expect(applyCommand(content, s, cmd({ type: 'Strafe', side } as never))).toMatchObject({ ok: false, code: 'invalid-side' });
    // A replayed command id does nothing the second time.
    const c = cmd({ type: 'Strafe', side: 'left' });
    const once = applyCommand(content, s, c);
    if (!once.ok) throw new Error(once.detail);
    const twice = applyCommand(content, once.value.state, c);
    expect(twice.ok && twice.value.state.ship).toEqual(once.value.state.ship);
  });

  it('the stick picks the side: a clear push across the nose, else none (the command alternates)', () => {
    expect(strafeSideFor({ x: 1, y: 0 }, 0)).toBe('right');
    expect(strafeSideFor({ x: -0.5, y: -0.8 }, 0)).toBe('left');
    expect(strafeSideFor({ x: 0.1, y: -1 }, 0)).toBeNull();
    expect(strafeSideFor({ x: 0, y: 1 }, Math.PI / 2)).toBe('right');
    expect(strafeSideFor({ x: Number.NaN, y: 0 }, 0)).toBeNull();
  });

  it('a strafe as the raider opens fire makes it land fewer hits over a minute: it misses more or cannot bring its nose to bear', () => {
    const def = content.enemies.get('enemy.red-wake.skirmisher')!;
    const tally = (strafing: boolean): { landed: number; rate: number } => {
      let s = underFire(flying(), 160);
      let landed = 0;
      let missed = 0;
      for (let i = 0; i < 60 * 30; i++) {
        const raider = s.encounter.enemy;
        if (strafing && raider !== null && enemyIntent(raider, def, s.tick) === 'firing' && strafeBlocker(content, s) === null) s = must(content, s, { type: 'Strafe', side: null });
        const out = stepWorld(content, s, HOLD);
        s = out.state;
        for (const e of out.events) {
          if (e.type === 'ShotLanded' && e.target === 'player') landed++;
          if (e.type === 'ShotMissed' && e.target === 'player') missed++;
        }
        if (s.dockedAt !== null) break;
        // The whole minute is measured: the Needle is patched up before it would be disabled.
        if (s.combat.hull < 20_000) s = { ...s, combat: { ...s.combat, hull: shipStats(content, s).hullMax * 1000 } };
      }
      expect(landed + missed).toBeGreaterThan(10);
      return { landed, rate: landed / (landed + missed) };
    };
    const holding = tally(false);
    const strafing = tally(true);
    expect(holding.rate).toBeGreaterThan(0.65);
    // M7-AI-FLIGHT: the raider flies its attack runs nose on, so a kick across its nose costs it shots it cannot bear as
    // well as shots it misses. (Before, it slid round you on a circle and only missed more; the hit rate was the measure.)
    expect(strafing.landed, `holding ${JSON.stringify(holding)}, strafing ${JSON.stringify(strafing)}`).toBeLessThan(holding.landed * 0.85);
    expect(strafing.rate).toBeLessThan(holding.rate);
  });
});

describe('hostile fire hits or misses as it is fired', () => {
  it('one shot a beat; a miss is a ShotMissed with its pass and a near-miss cue; the phase screen makes every shot miss', () => {
    let s = underFire(flying());
    const events: GameEvent[] = [];
    for (let i = 0; i < 20 * HOSTILE_GUN_BEAT; i++) {
      const out = stepWorld(content, s, HOLD);
      s = out.state;
      events.push(...out.events);
    }
    const shots = events.filter((e) => (e.type === 'ShotLanded' || e.type === 'ShotMissed') && e.target === 'player');
    expect(shots.length).toBeGreaterThan(5);
    expect(shots.every((e) => (e.type === 'ShotLanded' || e.type === 'ShotMissed') && e.tick % HOSTILE_GUN_BEAT === 0)).toBe(true);
    const miss = events.find((e) => e.type === 'ShotMissed' && e.target === 'player')!;
    expect(miss).toMatchObject({ shooter: 'enemy.instance.1', gun: 0 });
    expect(cueForEvent(miss)).toBe('combat.near-miss');
    // Phased: every shot misses, nothing lands.
    let p = underFire(flying());
    p = { ...p, systems: { ...p.systems, phase: { untilTick: p.tick + 20 * HOSTILE_GUN_BEAT, readyTick: p.tick + 40 * HOSTILE_GUN_BEAT } } };
    const phased: GameEvent[] = [];
    for (let i = 0; i < 10 * HOSTILE_GUN_BEAT; i++) {
      const out = stepWorld(content, p, HOLD);
      p = out.state;
      phased.push(...out.events);
    }
    expect(phased.some((e) => e.type === 'ShotMissed')).toBe(true);
    expect(phased.some((e) => e.type === 'PhaseEvaded')).toBe(true);
    expect(phased.some((e) => e.type === 'ShipHit' || e.type === 'ShotLanded')).toBe(false);
  });

  it('the same seed and commands give the same fight', () => {
    const start = underFire(flying());
    const fight = (): GameState => {
      let s = start;
      for (let i = 0; i < 300; i++) {
        if (i === 40) {
          const r = applyCommand(content, s, { id: 'strafe.same', type: 'Strafe', side: 'left' });
          if (!r.ok) throw new Error(r.detail);
          s = r.value.state;
        }
        s = stepWorld(content, s, HOLD).state;
      }
      return s;
    };
    expect(fight()).toEqual(fight());
  });
});

describe('the STRAFE button', () => {
  it('shows only on a hull with side thrusters, undocked, in a fight; greyed with a countdown while recharging', () => {
    const s = flying();
    expect(strafeButton(content, s)).toBeNull();
    expect(strafeButton(content, underFire(flying(KESTREL)))).toBeNull();
    const fight = underFire(s);
    expect(selectHud(content, fight).strafe).toEqual({ label: 'Strafe', enabled: true, reason: 'A sideways kick out of the line of fire, every 2.5 s', charged: 1 });
    const kicked = must(content, fight, { type: 'Strafe', side: 'right' });
    expect(strafeButton(content, kicked)).toEqual({ label: 'Strafe 3s', enabled: false, reason: 'Recharging 3s', charged: 0 });
    // The ring (M7-COMBAT-HANDSON) fills as it recharges.
    expect(strafeButton(content, { ...kicked, tick: kicked.tick + 30 })?.charged).toBeCloseTo(30 / 75, 5);
    // A hostile far off and not on the attack: no button.
    expect(strafeButton(content, underFire(s, 2000))).toBeNull();
  });

  it('the hangar says which hulls have them', () => {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = { ...s, hullId: NEEDLE };
    const docked = s.dockedAt === null ? { ...s, dockedAt: 'station.anchor.dock-nine', ship: { ...s.ship, ...content.sectors.get(s.sectorId)!.stations[0]! } } : s;
    const view = selectHangar(content, docked);
    expect(view?.owned[0]!.summary).toMatch(/· Side thrusters \(STRAFE\)$/);
  });
});

describe('save schema 26: side thrusters', () => {
  const FIXTURE = 'tests/fixtures/save-v25-shale-needle-under-raider-fire.json';

  it('a v25 save written by the 29a2d92 build (a Needle under a raider’s fire) loads with the thrusters ready and plays on', () => {
    const text = readFileSync(FIXTURE, 'utf8').trim();
    const raw = JSON.parse((JSON.parse(text) as { payload: string }).payload) as Record<string, unknown> & { systems: Record<string, unknown> };
    expect(raw['schemaVersion']).toBe(25);
    expect(raw.systems['strafe']).toBeUndefined();
    const d = decodeSave(text, content);
    if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
    const s = d.value.state;
    expect(SAVE_SCHEMA_VERSION).toBe(39);
    expect(s.schemaVersion).toBe(39);
    expect(s.systems.strafe).toEqual({ readyTick: 0, side: null });
    // Everything the fight had is as written.
    expect({ ...s.systems, strafe: undefined, sigils: undefined, racks: undefined, pilotFire: undefined, volley: undefined, cradle: undefined, shots: undefined, nextShot: undefined }).toEqual(raw.systems);
    // Hostiles gain the clean-dodge note (M7-COMBAT-FEEL) as none and their flight state (M7-AI-FLIGHT) at rest: an older
    // save never held either.
    const noted = (e: Record<string, unknown> | null): Record<string, unknown> | null => (e === null ? null : { ...e, lockTick: 0, ...HOSTILE_AT_REST });
    const encounter = raw['encounter'] as { enemy: Record<string, unknown> | null; wing: Record<string, unknown>[] };
    // The ship gains v32's turn rate as 0, at rest: a v25 save never held one.
    const want: Record<string, unknown> = { ...raw, ship: { ...(raw['ship'] as Record<string, unknown>), spin: 0 }, encounter: { ...encounter, enemy: noted(encounter.enemy), wing: encounter.wing.map(noted) } };
    for (const k of ['tick', 'ship', 'combat', 'encounter', 'hullId', 'rng', 'credits'] as const) expect(s[k], k).toEqual(want[k]);
    assertInvariants(content, s);
    // It plays on: STRAFE works at once, and it saves at the latest schema and loads back the same.
    const t = must(content, s, { type: 'Strafe', side: 'left' });
    const back = decodeSave(encodeSave(t, 9, 1, content), content);
    expect(back.ok && back.value.state).toEqual(t);
  });

  it('refuses side thrusters that do not add up', () => {
    const s = flying();
    const forge = (strafe: unknown): string => {
      const payload = JSON.stringify({ ...JSON.parse((JSON.parse(encodeSave(s, 2, 1)) as { payload: string }).payload), systems: { ...s.systems, strafe } });
      return JSON.stringify({ schemaVersion: SAVE_SCHEMA_VERSION, contentVersion: s.contentVersion, revision: 2, savedAtUtcMs: 1, checksum: checksum(payload), payload });
    };
    expect(decodeSave(forge({ readyTick: s.tick + 60 * 30 + 1, side: 'left' }), content)).toMatchObject({ ok: false, detail: 'the side thrusters are inconsistent' });
    expect(decodeSave(forge({ readyTick: 0, side: 'up' }), content)).toMatchObject({ ok: false });
    expect(decodeSave(forge({ readyTick: -1, side: null }), content)).toMatchObject({ ok: false });
    expect(decodeSave(forge(undefined), content)).toMatchObject({ ok: false });
    expect(decodeSave(forge({ readyTick: s.tick + 75, side: 'right' }), content)).toMatchObject({ ok: true });
  });
});
