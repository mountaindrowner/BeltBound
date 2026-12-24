import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { selectCradle } from '../../src/application/cradle-views.ts';
import { checksum, decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content, GripDef } from '../../src/domain/content-types.ts';
import { aheadOf, carryProfile, chipHeld, CORE_ODDS, coreFlag, fitsJaws, grabBlocker, heldKind, rockCore, rockSaleQuote, RICH_CORE_ODDS } from '../../src/domain/cradle.ts';
import { falserockPlan, MOON_ROCK } from '../../src/domain/falserocks.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import { isRich } from '../../src/domain/rock-looks.ts';
import { postDuel } from '../../src/domain/sim.ts';
import { cargoUsed, type AsteroidState, type GameEvent, type GameState, type HeldRockState } from '../../src/domain/state.ts';
import { flightProfile, shipStats } from '../../src/domain/stats.ts';
import { tradeSellQuote } from '../../src/domain/trade.ts';
import { enterSector, SECTOR_REFRESH_TICKS } from '../../src/domain/world.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, must, openWorld, rawContent } from './helpers.ts';

/**
 * M7-WORLDBREAKER-02, ticket 1 of the first version: the game rules for rock capture (src/domain/cradle.ts;
 * docs/design/worldbreaker-rock-capture-2026-12.md). Which hulls grip; GrabRock, ReleaseRock, CrushRock and SellRock
 * with their refusals; the weight, the clamp heat, busy tools, hits from ahead cracking the rock, one at a time; the rock
 * leaving its field as a mined-out one does (nothing duplicated); sealed cores once each; no money loop; save schema 35.
 */
const content = bundledContent();
const WB = 'hull.union.worldbreaker';
const CROWN = 'sector.kepler.ore-crown';
const SHALE = 'sector.anchor.shale-belt';
const CUTTER = 'module.mining.laser-mk2';
const AC = 'module.weapon.autocannon-mk1';
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const grip = content.hulls.get(WB)!.grip!;
const R = content.hulls.get(WB)!.collisionRadius;

/** A Worldbreaker with four Mk II cutters and an autocannon, past the tutorial, in `sector`, no raids due. */
function worldbreaker(sector = CROWN, chapter2 = false): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  if (chapter2) s = { ...s, missions: { ...s.missions, completed: [...s.missions.completed, content.fauna.falserocks!.fromMission] } };
  s = enterSector(content, s, sector, 0, 0, 0, []);
  const hull = content.hulls.get(WB)!;
  return {
    ...s,
    hullId: WB,
    shipName: hull.name,
    credits: 1000,
    cargo: {},
    modules: { 'module-instance.601': CUTTER, 'module-instance.602': CUTTER, 'module-instance.603': CUTTER, 'module-instance.604': CUTTER, 'module-instance.605': AC },
    fit: { 'mining-1': 'module-instance.601', 'mining-2': 'module-instance.602', 'mining-3': 'module-instance.603', 'mining-4': 'module-instance.604', 'weapon-1': 'module-instance.605' },
    fitVersion: s.fitVersion + 1,
    nextInstance: 606,
    openedSpots: [],
    spotFees: {},
    fireModes: {},
    combat: { ...s.combat, hull: hull.base.hull * 1000, shield: hull.base.shield * 1000 },
    encounter: { ...s.encounter, nextSpawnTick: null },
  };
}

/** Whole rocks of `kind` here with open space round them (nothing within 250 units of their surface), by id. */
function lonely(s: GameState, kind: AsteroidState['kind'], pred: (a: AsteroidState) => boolean = () => true): AsteroidState[] {
  const sector = content.sectors.get(s.sectorId)!;
  return [...s.asteroids]
    .filter((a) => a.kind === kind && a.remaining === a.initialYield && a.id !== MOON_ROCK && pred(a))
    .filter((a) => sector.stations.every((st) => Math.hypot(st.x - a.x, st.y - a.y) > 1500) && Math.hypot(a.x - sector.start.x, a.y - sector.start.y) > 900)
    .filter((a) => s.asteroids.every((b) => b.id === a.id || Math.hypot(b.x - a.x, b.y - a.y) > a.radius + b.radius + 2 * R + 250))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** The ship stopped `gap` units from the rock's surface, nose (north) on it, the rock selected. */
function noseOn(s: GameState, rock: AsteroidState, gap = 10): GameState {
  return { ...s, ship: { x: rock.x, y: rock.y + rock.radius + R + gap, vx: 0, vy: 0, heading: 0, throttle: 0, spin: 0 }, target: rock.id };
}

function attempt(s: GameState, body: Parameters<typeof cmd>[0]): ReturnType<typeof applyCommand> {
  return applyCommand(content, s, cmd(body));
}

function grabbed(s: GameState, rock: AsteroidState, events: GameEvent[] = []): GameState {
  const r = attempt(noseOn(s, rock), { type: 'GrabRock', rock: rock.id });
  if (!r.ok) throw new Error(`GrabRock: ${r.code}`);
  events.push(...r.value.events);
  return r.value.state;
}

function run(s: GameState, ticks: number, events: GameEvent[] = [], input: FlightInput = HOLD): GameState {
  let out = s;
  for (let i = 0; i < ticks; i++) {
    const r = stepWorld(content, out, input);
    out = r.state;
    events.push(...r.events);
  }
  return out;
}

/** Docked at the sector's first station (moved onto it). */
function docked(s: GameState): GameState {
  const st = content.sectors.get(s.sectorId)!.stations[0]!;
  return must(content, must(content, { ...s, ship: { ...s.ship, x: st.x, y: st.y, vx: 0, vy: 0 } }, { type: 'Dock', station: st.id }), { type: 'SkipDocking' });
}

const traded = (s: GameState) => (a: AsteroidState): boolean => content.sectors.get(s.sectorId)!.stations[0]!.market[a.resource] !== undefined;

describe('which hulls grip', () => {
  it('only the Worldbreaker has jaws, and they take anything up to a boulder', () => {
    const gripped = [...content.hulls.values()].filter((h) => h.grip !== null).map((h) => h.id);
    expect(gripped).toEqual([WB]);
    expect(grip).toMatchObject({ largest: 'large', reach: 30, grabSpeed: 15, aheadDegrees: 40, heatPerSecond: 8, damagePerUnit: 2, breakPermille: 500 });
    expect(grip.carry).toEqual({ small: { speedPermille: 900, turnPermille: 850 }, medium: { speedPermille: 750, turnPermille: 650 }, large: { speedPermille: 550, turnPermille: 450 } });
  });

  it('a smaller grip (a tug, a sifter) would take only its sizes', () => {
    expect(fitsJaws('small', 'small')).toBe(true);
    expect(fitsJaws('medium', 'small')).toBe(false);
    expect(fitsJaws('medium', 'medium')).toBe(true);
    expect(fitsJaws('large', 'medium')).toBe(false);
    expect(fitsJaws('large', 'large')).toBe(true);
  });

  it('content refuses a grip whose heavier rock weighs less, and a core of an unknown good', () => {
    const raw = rawContent() as ReturnType<typeof rawContent> & { hulls: { hulls: { id: string; grip?: GripDef }[] }; systems: { systems: { id: string; core?: unknown }[] } };
    const hull = raw.hulls.hulls.find((h) => h.id === WB)!;
    hull.grip = { ...hull.grip!, carry: { ...hull.grip!.carry, large: { speedPermille: 950, turnPermille: 450 } } };
    expect(() => loadContent(raw)).toThrow();
    const raw2 = rawContent() as typeof raw;
    raw2.systems.systems[0]!.core = { resource: 'resource.nope', min: 1, max: 2 };
    expect(() => loadContent(raw2)).toThrow(/core holds unknown/);
  });
});

describe('GrabRock', () => {
  it('takes a whole boulder in reach: the rock leaves its field as mined out, a copy rides in the jaws', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'large')[0]!;
    const events: GameEvent[] = [];
    const s = grabbed(must(content, noseOn(s0, rock), { type: 'StartMining' }), rock, events);
    expect(s.asteroids.find((a) => a.id === rock.id)!.remaining).toBe(0);
    expect(s.systems.cradle).toEqual({ rock: rock.id, sector: CROWN, kind: 'large', resource: rock.resource, radius: rock.radius, initialYield: rock.initialYield, captured: rock.initialYield, units: rock.initialYield, chipped: 0, core: null, crushing: false, accumulator: 0, grabbedTick: s0.tick });
    expect(s.target).toBeNull();
    expect(s.mining.active).toBe(false);
    expect(events.map((e) => e.type)).toEqual(['MiningStopped', 'TargetChanged', 'RockGrabbed']);
    expect(events.at(-1)).toEqual({ type: 'RockGrabbed', rock: rock.id, resource: rock.resource, kind: 'large', units: rock.initialYield, core: false });
    assertInvariants(content, s);
  });

  it('takes a rock and a meteoroid too', () => {
    const s0 = worldbreaker();
    for (const kind of ['medium', 'small'] as const) {
      const rock = lonely(s0, kind)[0]!;
      expect(grabbed(s0, rock).systems.cradle?.kind).toBe(kind);
    }
  });

  it('refuses, each for its reason, and a refused command leaves the state untouched', () => {
    const s0 = worldbreaker();
    const [rock, other] = lonely(s0, 'large');
    const at = noseOn(s0, rock!);
    const refused = (s: GameState, code: string, id = rock!.id): void => {
      const r = attempt(s, { type: 'GrabRock', rock: id });
      expect(r).toMatchObject({ ok: false, code });
      expect(grabBlocker(content, s, id)).toBe(code);
    };
    refused({ ...at, hullId: 'hull.union.kestrel', fit: {} }, 'no-grip');
    refused(docked(at), 'docked');
    refused(grabbed(s0, other!), 'jaws-full');
    refused(at, 'no-rock', 'asteroid.nope');
    refused({ ...at, asteroids: at.asteroids.map((a) => (a.id === rock!.id ? { ...a, remaining: a.remaining - 1 } : a)) }, 'cut');
    refused({ ...at, asteroids: at.asteroids.map((a) => (a.id === rock!.id ? { ...a, remaining: 0 } : a)) }, 'no-rock');
    refused({ ...at, ship: { ...at.ship, vy: -(grip.grabSpeed + 1) } }, 'too-fast');
    refused(noseOn(s0, rock!, grip.reach + 1), 'out-of-reach');
    refused({ ...at, ship: { ...at.ship, heading: Math.PI } }, 'not-ahead');
    // A smaller grip: a boulder is too big for it.
    const small: Content = { ...content, hulls: new Map([...content.hulls].map(([id, h]) => [id, id === WB ? { ...h, grip: { ...grip, largest: 'medium' as const } } : h])) };
    expect(grabBlocker(small, at, rock!.id)).toBe('too-big');
    // Bad input is refused, not thrown.
    expect(attempt(at, { type: 'GrabRock', rock: 7 as unknown as string })).toMatchObject({ ok: false, code: 'no-rock' });
    const r = attempt(at, { type: 'GrabRock', rock: 'asteroid.nope' });
    expect(r.ok).toBe(false);
    // At the edge of reach and speed it closes.
    expect(grabBlocker(content, { ...noseOn(s0, rock!, grip.reach), ship: { ...noseOn(s0, rock!, grip.reach).ship, vx: grip.grabSpeed } }, rock!.id)).toBeNull();
  });

  it('never closes on a dormant Falserock (an animal): the hook for the Lurker ticket', () => {
    const s0 = worldbreaker(SHALE, true);
    const id = [...falserockPlan(content, SHALE).lurkers][0]!;
    const rock = s0.asteroids.find((a) => a.id === id)!;
    expect(grabBlocker(content, noseOn(s0, rock), id)).toBe('alive');
  });

  it('replaying the command id changes nothing', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'medium')[0]!;
    const c = cmd({ type: 'GrabRock', rock: rock.id });
    const once = applyCommand(content, noseOn(s0, rock), c);
    if (!once.ok) throw new Error(once.code);
    const twice = applyCommand(content, once.value.state, c);
    expect(twice).toMatchObject({ ok: true, value: { duplicate: true, events: [] } });
    if (twice.ok) expect(twice.value.state).toBe(once.value.state);
  });
});

describe('nothing is duplicated', () => {
  it('a caught rock cannot be caught, selected or mined again, and regrows only when a mined-out rock would', () => {
    const s0 = worldbreaker();
    const [rock, mined] = lonely(s0, 'medium');
    let s = grabbed(s0, rock!);
    // Mine the other one out by hand, the old way, for comparison.
    s = { ...s, asteroids: s.asteroids.map((a) => (a.id === mined!.id ? { ...a, remaining: 0 } : a)) };
    expect(attempt(s, { type: 'SelectTarget', target: rock!.id })).toMatchObject({ ok: false, code: 'unknown-target' });
    s = must(content, s, { type: 'ReleaseRock' });
    expect(grabBlocker(content, noseOn(s, rock!), rock!.id)).toBe('no-rock');
    // Leave and come back before the refresh: both still gone. After it: both back, the same way.
    const away = enterSector(content, s, SHALE, 0, 0, 0, []);
    const early = enterSector(content, { ...away, tick: away.tick + SECTOR_REFRESH_TICKS - 1 }, CROWN, 0, 0, 0, []);
    expect(early.asteroids.find((a) => a.id === rock!.id)!.remaining).toBe(0);
    expect(early.asteroids.find((a) => a.id === mined!.id)!.remaining).toBe(0);
    const back = enterSector(content, { ...away, tick: away.tick + SECTOR_REFRESH_TICKS }, CROWN, 0, 0, 0, []);
    expect(back.asteroids.find((a) => a.id === rock!.id)!.remaining).toBe(rock!.initialYield);
    expect(back.asteroids.find((a) => a.id === mined!.id)!.remaining).toBe(mined!.initialYield);
  });

  it('a drifting meteoroid caught is back in orbit and mined out, exactly as a mined-out one', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'small')[0]!;
    const loose = { ...rock, x: rock.x + 3, loose: { hx: rock.x, hy: rock.y, vx: 1, vy: 0 } };
    const s = grabbed({ ...s0, asteroids: s0.asteroids.map((a) => (a.id === rock.id ? loose : a)) }, loose);
    expect(s.asteroids.find((a) => a.id === rock.id)).toEqual({ ...rock, remaining: 0 });
  });

  it('ore is conserved: units caught are in the jaws, then in the hold or the market, never both', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'medium', traded(s0))[0]!;
    const total = (s: GameState): number => s.asteroids.reduce((n, a) => n + a.remaining, 0) + (s.systems.cradle?.units ?? 0) + cargoUsed(s.cargo);
    const start = total(s0);
    let s = must(content, grabbed(s0, rock), { type: 'CrushRock', on: true });
    expect(total(s)).toBe(start);
    s = run(s, 60);
    expect(cargoUsed(s.cargo)).toBeGreaterThan(0);
    expect(total(s)).toBe(start);
    const d = docked(s);
    const sold = must(content, d, { type: 'SellRock', quoteVersion: d.markets[d.dockedAt!]!.version });
    expect(sold.systems.cradle).toBeNull();
    const stockGain = sold.markets[d.dockedAt!]!.stock[rock.resource]! - d.markets[d.dockedAt!]!.stock[rock.resource]!;
    expect(total(sold) + stockGain).toBe(start);
    assertInvariants(content, sold);
  });
});

describe('costs while holding', () => {
  it('weight: slower and wider turns by the rock, stepping down as it empties', () => {
    const base = flightProfile(shipStats(content, worldbreaker()));
    const held = (kind: AsteroidState['kind'], units = 100): HeldRockState => ({ rock: 'r', sector: CROWN, kind, resource: 'resource.ferrite-ore', radius: 20, initialYield: 100, captured: 100, units, chipped: 0, core: null, crushing: false, accumulator: 0, grabbedTick: 0 });
    for (const kind of ['small', 'medium', 'large'] as const) {
      const p = carryProfile(base, grip, held(kind));
      expect(p.maxSpeed).toBeCloseTo((base.maxSpeed * grip.carry[kind].speedPermille) / 1000, 9);
      expect(p.acceleration).toBeCloseTo((base.acceleration * grip.carry[kind].speedPermille) / 1000, 9);
      expect(p.turnRate).toBeCloseTo((base.turnRate * grip.carry[kind].turnPermille) / 1000, 9);
      // Turn radius (speed over turn rate) is wider than without the rock.
      expect(p.maxSpeed / p.turnRate).toBeGreaterThan(base.maxSpeed / base.turnRate);
    }
    expect(carryProfile(base, grip, null)).toBe(base);
    expect(carryProfile(base, null, held('large'))).toBe(base);
    // A boulder crushed to a rock's share weighs as a rock; to a meteoroid's, as a meteoroid.
    expect(heldKind(held('large', 63))).toBe('large');
    expect(heldKind(held('large', 62))).toBe('medium');
    expect(heldKind(held('large', 38))).toBe('medium');
    expect(heldKind(held('large', 37))).toBe('small');
    expect(heldKind(held('medium', 61))).toBe('medium');
    expect(heldKind(held('medium', 60))).toBe('small');
    expect(heldKind(held('small', 1))).toBe('small');
  });

  it('in flight, a boulder in the jaws holds the ship near 55% of its top speed', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'large')[0]!;
    const full = { thrust: { x: 0, y: -1 }, brake: false } as const;
    const laden0 = grabbed(s0, rock);
    // The same ship in the same place with its jaws empty (the rock is gone from the field in both).
    const free = run({ ...laden0, systems: { ...laden0.systems, cradle: null } }, 300, [], full);
    const laden = run(laden0, 300, [], full);
    const speed = (s: GameState): number => Math.hypot(s.ship.vx, s.ship.vy);
    expect(speed(laden) / speed(free)).toBeCloseTo(0.55, 2);
  });

  it('heat: the clamps draw it while held, and the cutters while they crush', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'large')[0]!;
    const warm = (s: GameState): GameState => ({ ...s, systems: { ...s.systems, heat: 50_000 } });
    const without = run(warm(noseOn(s0, rock)), 30);
    const holding = run(warm(grabbed(s0, rock)), 30);
    const crushing = run(warm(must(content, grabbed(s0, rock), { type: 'CrushRock', on: true })), 30);
    expect(holding.systems.heat).toBeGreaterThan(without.systems.heat);
    expect(crushing.systems.heat).toBeGreaterThan(holding.systems.heat);
    // Clamp 8/s while in use (active cooling) against idle cooling without the rock.
    const stats = shipStats(content, s0);
    expect(holding.systems.heat - without.systems.heat).toBe(30 * (Math.floor((grip.heatPerSecond * 1000) / 30) + Math.floor((stats.heat.coolingIdle * 1000) / 30) - Math.floor((stats.heat.coolingActive * 1000) / 30)));
  });

  it('the tools are busy: no mining another rock while holding, and one rock at a time', () => {
    const s0 = worldbreaker();
    const [rock, other] = lonely(s0, 'medium');
    const s = grabbed(s0, rock!);
    expect(attempt(noseOn(s, other!), { type: 'StartMining' })).toMatchObject({ ok: false, code: 'jaws-busy' });
    expect(attempt(noseOn(s, other!), { type: 'GrabRock', rock: other!.id })).toMatchObject({ ok: false, code: 'jaws-full' });
  });

  it('no changing ships with a rock in the jaws', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'medium')[0]!;
    const st = content.sectors.get(CROWN)!.stations[0]!.id;
    const parked = { id: 'ship.instance.9', hullId: 'hull.union.kestrel', name: 'Kestrel', fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: 1000, station: st, job: null };
    const s = docked({ ...grabbed(s0, rock), hangar: [parked] });
    expect(attempt(s, { type: 'SwitchShip', ship: parked.id })).toMatchObject({ ok: false, code: 'rock-held' });
  });
});

describe('hits from ahead land on the rock', () => {
  const held = (s: GameState, rock: AsteroidState): GameState => grabbed(s, rock);

  it('a hit from ahead knocks units off and spares the ship; past half lost it splits and is gone', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'large')[0]!;
    const s = held(s0, rock);
    const ahead = { x: s.ship.x, y: s.ship.y - 300 };
    const events: GameEvent[] = [];
    const one = chipHeld(content, s, s.systems, ahead, 9_000, events)!;
    expect(one.cradle).toMatchObject({ units: rock.initialYield - 4, chipped: 4 });
    expect(events).toEqual([{ type: 'RockChipped', rock: rock.id, units: 4, left: rock.initialYield - 4 }]);
    // At least a unit a hit.
    expect(chipHeld(content, s, s.systems, ahead, 1, [])!.cradle!.chipped).toBe(1);
    // From behind or the side, or with no source, the ship takes it as before.
    expect(chipHeld(content, s, s.systems, { x: s.ship.x, y: s.ship.y + 300 }, 9_000, [])).toBeNull();
    expect(chipHeld(content, s, s.systems, { x: s.ship.x + 300, y: s.ship.y }, 9_000, [])).toBeNull();
    expect(chipHeld(content, s, s.systems, null, 9_000, [])).toBeNull();
    // Half its units knocked off: it splits.
    const half = Math.ceil((rock.initialYield * grip.breakPermille) / 1000);
    const near = { ...s.systems, cradle: { ...s.systems.cradle!, units: rock.initialYield - half + 1, chipped: half - 1 } };
    const crack: GameEvent[] = [];
    expect(chipHeld(content, s, near, ahead, 2_000, crack)!.cradle).toBeNull();
    expect(crack.at(-1)).toEqual({ type: 'RockCracked', rock: rock.id, resource: rock.resource, units: rock.initialYield - half });
  });

  it('in a fight: a raider ahead chips the rock and never touches the shield; behind, the ship takes it', () => {
    const s0 = worldbreaker(SHALE);
    const rock = lonely(s0, 'large')[0]!;
    const skirmisher = content.enemies.get('enemy.red-wake.skirmisher')!;
    const cone = content.hulls.get(s0.hullId)!.grip!.aheadDegrees;
    // Every hit that lands, and whether the raider fired it from inside the jaws' cone (M7-AI-FLIGHT: it flies attack
    // runs now, so its hits come from wherever its passes take it, not only from where it started).
    const fight = (heading: number, until: 'RockChipped' | 'ShipHit'): { s: GameState; hits: { ahead: boolean; type: string }[] } => {
      let s = held(s0, rock);
      s = { ...s, ship: { ...s.ship, heading } };
      s = { ...s, encounter: { ...s.encounter, enemy: postDuel(s, skirmisher, 'enemy.instance.1', 200) } };
      const hits: { ahead: boolean; type: string }[] = [];
      // M7-COMBAT-PROJECTILES: a shot lands when it gets there and comes from where it left the raider's gun, so a hit is
      // judged by that point (the shot named by its ShotLanded); a ram, by where the raider is.
      for (let i = 0; i < 1800 && !hits.some((h) => h.type === until); i++) {
        const e = s.encounter.enemy!;
        const ahead = aheadOf(s.ship, e.x, e.y, cone);
        const r = stepWorld(content, s, HOLD);
        let from: boolean | null = null;
        for (const ev of r.events) {
          if (ev.type === 'ShotLanded' && ev.target === 'player') {
            const shot = s.systems.shots.find((x) => x.target === 'player' && x.from === ev.shooter && x.firedTick === ev.tick);
            from = shot === undefined ? null : aheadOf(s.ship, shot.x, shot.y, cone);
          }
          if (ev.type === 'RockChipped' || ev.type === 'ShipHit') hits.push({ ahead: from ?? ahead, type: ev.type });
        }
        s = r.state;
      }
      return { s, hits };
    };
    // postDuel puts it east of the ship: facing east the rock is between them; facing west it starts behind.
    for (const [heading, until] of [[Math.PI / 2, 'RockChipped'], [-Math.PI / 2, 'ShipHit']] as const) {
      const { s, hits } = fight(heading, until);
      expect(hits.some((h) => h.type === until)).toBe(true);
      // From ahead it lands on the rock and never on the shield; from behind the ship takes it.
      for (const h of hits) expect(h.type).toBe(h.ahead ? 'RockChipped' : 'ShipHit');
      if (until === 'RockChipped') expect(s.systems.cradle!.units).toBeLessThan(rock.initialYield);
    }
  });

  it('aheadOf: the cone either side of the nose', () => {
    const ship = { x: 0, y: 0, heading: 0 };
    expect(aheadOf(ship, 0, -10, 40)).toBe(true);
    expect(aheadOf(ship, Math.sin((39 * Math.PI) / 180) * 10, -Math.cos((39 * Math.PI) / 180) * 10, 40)).toBe(true);
    expect(aheadOf(ship, Math.sin((41 * Math.PI) / 180) * 10, -Math.cos((41 * Math.PI) / 180) * 10, 40)).toBe(false);
    expect(aheadOf({ ...ship, heading: Math.PI / 2 }, 10, 0, 40)).toBe(true);
    expect(aheadOf(ship, 0, 0, 40)).toBe(true);
  });

  it('towed home disabled, the rock is lost', () => {
    const s0 = worldbreaker(SHALE);
    const rock = lonely(s0, 'medium')[0]!;
    let s = held(s0, rock);
    s = { ...s, ship: { ...s.ship, heading: -Math.PI / 2 }, combat: { ...s.combat, hull: 1, shield: 0 } };
    s = { ...s, encounter: { ...s.encounter, enemy: postDuel(s, content.enemies.get('enemy.red-wake.skirmisher')!, 'enemy.instance.1', 120) } };
    const events: GameEvent[] = [];
    for (let i = 0; i < 600 && s.dockedAt === null; i++) {
      const r = stepWorld(content, s, HOLD);
      s = r.state;
      events.push(...r.events);
    }
    expect(s.dockedAt).not.toBeNull();
    expect(s.systems.cradle).toBeNull();
    expect(events).toContainEqual({ type: 'RockReleased', rock: rock.id, resource: rock.resource, units: rock.initialYield, reason: 'towed' });
  });
});

describe('ReleaseRock', () => {
  it('lets go in open space: lost; refused docked or with nothing held', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'medium')[0]!;
    expect(attempt(s0, { type: 'ReleaseRock' })).toMatchObject({ ok: false, code: 'no-rock' });
    const s = grabbed(s0, rock);
    expect(attempt(docked(s), { type: 'ReleaseRock' })).toMatchObject({ ok: false, code: 'docked' });
    const r = attempt(s, { type: 'ReleaseRock' });
    if (!r.ok) throw new Error(r.code);
    expect(r.value.state.systems.cradle).toBeNull();
    expect(r.value.events).toEqual([{ type: 'RockReleased', rock: rock.id, resource: rock.resource, units: rock.initialYield, reason: 'let-go' }]);
    expect(r.value.state.asteroids.find((a) => a.id === rock.id)!.remaining).toBe(0);
  });
});

describe('CrushRock', () => {
  it('grinds the held rock into the hold at the tools\' mining rate, and the rock steps down as it empties', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'large')[0]!;
    const events: GameEvent[] = [];
    let s = must(content, grabbed(s0, rock), { type: 'CrushRock', on: true });
    s = run(s, 30, events);
    const stats = shipStats(content, s0);
    const hardness = content.resources.get(rock.resource)!.hardnessPermille;
    // One second of crushing: the same units mining this rock for a second would cut.
    const perSecond = Math.floor((Math.floor((stats.miningRateMilli * hardness) / 1000) * 30) / (1000 * 30));
    expect(s.cargo[rock.resource]).toBe(perSecond);
    expect(s.systems.cradle!.units).toBe(rock.initialYield - perSecond);
    expect(events.filter((e) => e.type === 'OreExtracted').every((e) => e.type === 'OreExtracted' && e.asteroid === rock.id)).toBe(true);
    // Ground to nothing: the jaws are empty.
    const done: GameEvent[] = [];
    s = run(s, 30 * 120, done);
    expect(s.systems.cradle).toBeNull();
    expect(s.cargo[rock.resource]).toBe(rock.initialYield);
    expect(done).toContainEqual({ type: 'RockCrushed', rock: rock.id, resource: rock.resource, coreLost: false });
    assertInvariants(content, s);
  });

  it('matches mining the same rock unit for unit and tick for tick', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'medium')[0]!;
    const mined = run(must(content, noseOn(s0, rock), { type: 'StartMining' }), 150);
    const crushed = run(must(content, grabbed(s0, rock), { type: 'CrushRock', on: true }), 150);
    expect(crushed.cargo[rock.resource]).toBe(mined.cargo[rock.resource]);
  });

  it('stops when the hold fills, on docking, and by hand; refused with nothing held, docked, no cutters or a full hold', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'large')[0]!;
    const cap = shipStats(content, s0).cargoCapacity;
    expect(attempt(s0, { type: 'CrushRock', on: true })).toMatchObject({ ok: false, code: 'no-rock' });
    const s = grabbed(s0, rock);
    expect(attempt(docked(s), { type: 'CrushRock', on: true })).toMatchObject({ ok: false, code: 'docked' });
    expect(attempt({ ...s, fit: { 'weapon-1': 'module-instance.605' } }, { type: 'CrushRock', on: true })).toMatchObject({ ok: false, code: 'no-tool' });
    expect(attempt({ ...s, cargo: { 'resource.silicate': cap } }, { type: 'CrushRock', on: true })).toMatchObject({ ok: false, code: 'cargo-full' });
    expect(attempt(s, { type: 'CrushRock', on: 'yes' as unknown as boolean })).toMatchObject({ ok: false, code: 'bad-command' });
    // Nearly full: it fills the hold and stops.
    const events: GameEvent[] = [];
    const full = run(must(content, { ...s, cargo: { 'resource.silicate': cap - 3 } }, { type: 'CrushRock', on: true }), 120, events);
    expect(cargoUsed(full.cargo)).toBe(cap);
    expect(full.systems.cradle).toMatchObject({ crushing: false, units: rock.initialYield - 3 });
    expect(events).toContainEqual({ type: 'CrushStopped', rock: rock.id, reason: 'cargo-full' });
    // Docking stops it.
    const on = must(content, s, { type: 'CrushRock', on: true });
    const st = content.sectors.get(CROWN)!.stations[0]!;
    const r = attempt({ ...on, ship: { ...on.ship, x: st.x, y: st.y } }, { type: 'Dock', station: st.id });
    if (!r.ok) throw new Error(r.code);
    expect(r.value.state.systems.cradle!.crushing).toBe(false);
    expect(r.value.events).toContainEqual({ type: 'CrushStopped', rock: rock.id, reason: 'docked' });
    // By hand; stopping when stopped changes nothing.
    const off = attempt(on, { type: 'CrushRock', on: false });
    expect(off.ok && off.value.state.systems.cradle!.crushing).toBe(false);
    const again = attempt(s, { type: 'CrushRock', on: false });
    expect(again.ok && again.value.events).toEqual([]);
  });

  it('holds while the ship is locked out by heat', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'large')[0]!;
    let s = must(content, grabbed(s0, rock), { type: 'CrushRock', on: true });
    s = { ...s, systems: { ...s.systems, heat: 100_000, overheatedTick: s.tick } };
    const after = run(s, 20);
    expect(after.systems.cradle!.units).toBe(rock.initialYield);
    expect(after.cargo[rock.resource] ?? 0).toBe(0);
  });
});

describe('SellRock', () => {
  it('pays exactly its ore at the market\'s sale quote, the price dropping as the buyer fills', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'large', traded(s0))[0]!;
    const d = docked(grabbed(s0, rock));
    const station = content.sectors.get(CROWN)!.stations[0]!;
    const quote = tradeSellQuote(content, d, station, rock.resource, rock.initialYield);
    expect(rockSaleQuote(content, d)).toEqual({ station: station.id, resource: rock.resource, units: rock.initialYield, gross: quote.gross, fee: quote.fee, total: quote.total, stockAfter: quote.stockAfter, core: null });
    const r = attempt(d, { type: 'SellRock', quoteVersion: d.markets[station.id]!.version });
    if (!r.ok) throw new Error(r.code);
    const s = r.value.state;
    expect(s.credits).toBe(d.credits + quote.total);
    expect(s.markets[station.id]!.stock[rock.resource]).toBe(quote.stockAfter);
    expect(s.markets[station.id]!.version).toBe(d.markets[station.id]!.version + 1);
    expect(s.systems.cradle).toBeNull();
    expect(r.value.events.slice(0, 2)).toEqual([
      { type: 'Sold', station: station.id, resource: rock.resource, units: rock.initialYield, credits: quote.total, fee: quote.fee },
      { type: 'RockDelivered', station: station.id, rock: rock.id, resource: rock.resource, units: rock.initialYield, credits: quote.total, core: null },
    ]);
    // The price dropped: a second rock of the same ore sold now pays less per unit.
    expect(tradeSellQuote(content, s, station, rock.resource, rock.initialYield).total).toBeLessThan(quote.total);
  });

  it('refuses: a stale quote, nothing held, not docked, an ore not traded here', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'large', traded(s0))[0]!;
    const d = docked(grabbed(s0, rock));
    const v = d.markets[d.dockedAt!]!.version;
    expect(attempt(d, { type: 'SellRock', quoteVersion: v - 1 })).toMatchObject({ ok: false, code: 'stale-quote' });
    expect(attempt(docked(s0), { type: 'SellRock', quoteVersion: v })).toMatchObject({ ok: false, code: 'no-rock' });
    expect(attempt(grabbed(s0, rock), { type: 'SellRock', quoteVersion: v })).toMatchObject({ ok: false, code: 'not-docked' });
    const foreign = { ...d, systems: { ...d.systems, cradle: { ...d.systems.cradle!, resource: 'resource.xenon-gas' } } };
    expect(attempt(foreign, { type: 'SellRock', quoteVersion: v })).toMatchObject({ ok: false, code: 'not-traded' });
    expect(rockSaleQuote(content, foreign)).toBeNull();
  });

  it('no money loop: catching and selling a rock never beats mining it and selling the ore, and a cracked one pays less', () => {
    const s0 = worldbreaker();
    for (const rock of [lonely(s0, 'large', traded(s0))[0]!, lonely(s0, 'medium', traded(s0))[0]!, lonely(s0, 'small', traded(s0))[0]!]) {
      // Mine it out, sell the ore.
      let m = must(content, noseOn(s0, rock), { type: 'StartMining' });
      m = run(m, 30 * 120);
      expect(m.cargo[rock.resource]).toBe(rock.initialYield);
      const md = docked(m);
      const mined = must(content, md, { type: 'Sell', resource: rock.resource, units: rock.initialYield, quoteVersion: md.markets[md.dockedAt!]!.version });
      // Catch it, sell it whole.
      const cd = docked(grabbed(s0, rock));
      const caught = must(content, cd, { type: 'SellRock', quoteVersion: cd.markets[cd.dockedAt!]!.version });
      expect(caught.credits - s0.credits).toBe(mined.credits - s0.credits);
      expect(caught.markets).toEqual(mined.markets);
      // Chipped: worth less.
      const chipped = { ...cd, systems: { ...cd.systems, cradle: { ...cd.systems.cradle!, units: rock.initialYield - 1, chipped: 1 } } };
      const less = must(content, chipped, { type: 'SellRock', quoteVersion: cd.markets[cd.dockedAt!]!.version });
      expect(less.credits).toBeLessThan(caught.credits);
    }
  });
});

describe('sealed cores', () => {
  /** A whole rock or boulder of the Ore Crown with a core, in open space. */
  function cored(s: GameState): AsteroidState {
    const rock = [...s.asteroids].sort((a, b) => (a.id < b.id ? -1 : 1)).find((a) => a.kind !== 'small' && a.remaining === a.initialYield && traded(s)(a) && rockCore(content, CROWN, a) !== null);
    if (!rock) throw new Error('no cored rock in the Ore Crown');
    return rock;
  }

  it('are rare, rocks and boulders only, deterministic, with the system\'s goods', () => {
    const layout = generateSectorRocks(content, CROWN);
    const sector = content.sectors.get(CROWN)!;
    const cores = layout.filter((a) => rockCore(content, CROWN, a) !== null);
    expect(cores.length).toBeGreaterThan(0);
    expect(layout.filter((a) => a.kind === 'small').every((a) => rockCore(content, CROWN, a) === null)).toBe(true);
    const sizable = layout.filter((a) => a.kind !== 'small');
    // Roughly one in CORE_ODDS (one in RICH_CORE_ODDS rich): never more than three times that.
    const expected = sizable.reduce((n, a) => n + 1 / (isRich(sector, a) ? RICH_CORE_ODDS : CORE_ODDS), 0);
    expect(cores.length).toBeLessThan(expected * 3);
    const def = content.systems.get(sector.system)!.core!;
    for (const a of cores) {
      const c = rockCore(content, CROWN, a)!;
      expect(c.resource).toBe(def.resource);
      expect(c.units).toBeGreaterThanOrEqual(def.min);
      expect(c.units).toBeLessThanOrEqual(def.max);
      expect(rockCore(content, CROWN, a)).toEqual(c);
    }
    // A system without cores has none.
    const bare: Content = { ...content, systems: new Map([...content.systems].map(([id, sy]) => [id, { ...sy, core: null }])) };
    expect(layout.every((a) => rockCore(bare, CROWN, a) === null)).toBe(true);
  });

  it('go with the grab only when a deep scan found them, come out as goods when sold whole, and once only', () => {
    const s0 = worldbreaker();
    const rock = cored(s0);
    const core = rockCore(content, CROWN, rock)!;
    // Not scanned: the rock comes without it, and the core stays for later.
    const blind = grabbed(s0, rock);
    expect(blind.systems.cradle!.core).toBeNull();
    expect(blind.flags[coreFlag(CROWN, rock.id)]).toBeUndefined();
    // Scanned: it comes with the rock, and is taken for good.
    const scanned = { ...s0, scanner: { ...s0.scanner, knownRocks: [rock.id] } };
    expect(selectCradle(content, noseOn(scanned, rock)).grab).toMatchObject({ rock: rock.id, blocker: null, coreFound: true });
    const events: GameEvent[] = [];
    const s = grabbed(scanned, rock, events);
    expect(s.systems.cradle!.core).toEqual(core);
    expect(s.flags[coreFlag(CROWN, rock.id)]).toBe(true);
    expect(events.find((e) => e.type === 'RockGrabbed')).toMatchObject({ core: true });
    const d = docked(s);
    const sold = attempt(d, { type: 'SellRock', quoteVersion: d.markets[d.dockedAt!]!.version });
    if (!sold.ok) throw new Error(sold.code);
    expect(sold.value.state.cargo[core.resource]).toBe(core.units);
    expect(sold.value.events.find((e) => e.type === 'RockDelivered')).toMatchObject({ core });
    // No room for the core's goods: refused, nothing changes.
    const cap = shipStats(content, d).cargoCapacity;
    expect(attempt({ ...d, cargo: { 'resource.silicate': cap - core.units + 1 } }, { type: 'SellRock', quoteVersion: d.markets[d.dockedAt!]!.version })).toMatchObject({ ok: false, code: 'cargo-full' });
    // The field grows back; the rock is whole again but its core is gone for good.
    const later = { ...sold.value.state, dockedAt: null, asteroids: sold.value.state.asteroids.map((a) => (a.id === rock.id ? { ...a, remaining: a.initialYield } : a)), scanner: { ...sold.value.state.scanner, knownRocks: [rock.id] } };
    expect(grabbed(later, rock).systems.cradle!.core).toBeNull();
  });

  it('are lost if the rock is crushed, cracks or is let go', () => {
    const s0 = worldbreaker();
    const rock = cored(s0);
    const s = grabbed({ ...s0, scanner: { ...s0.scanner, knownRocks: [rock.id] } }, rock);
    const events: GameEvent[] = [];
    run(must(content, s, { type: 'CrushRock', on: true }), 30 * 120, events);
    expect(events).toContainEqual({ type: 'RockCrushed', rock: rock.id, resource: rock.resource, coreLost: true });
    const dropped = must(content, s, { type: 'ReleaseRock' });
    expect(dropped.flags[coreFlag(CROWN, rock.id)]).toBe(true);
  });
});

describe('read model for the next tickets', () => {
  it('says what is held, its weight and crack state, and when the jaws open', () => {
    const s0 = worldbreaker();
    const [rock, far] = lonely(s0, 'large');
    expect(selectCradle(content, s0)).toMatchObject({ grip: true, held: null, jaws: { open: false }, grab: null, sale: null });
    expect(selectCradle(content, { ...s0, hullId: 'hull.union.kestrel', fit: {} }).grip).toBe(false);
    const near = selectCradle(content, noseOn(s0, rock!, 100));
    expect(near.grab).toMatchObject({ rock: rock!.id, blocker: 'out-of-reach' });
    expect(near.jaws).toEqual({ open: true, width: Math.ceil(rock!.radius * 2) + 2 });
    expect(selectCradle(content, noseOn(s0, far!, 400)).jaws.open).toBe(false);
    let s = grabbed(s0, rock!);
    s = { ...s, tick: s.tick + 15, systems: { ...s.systems, cradle: { ...s.systems.cradle!, units: rock!.initialYield - 10, chipped: 10 } } };
    const v = selectCradle(content, s);
    expect(v.held).toMatchObject({ rock: rock!.id, caughtKind: 'large', kind: 'large', units: rock!.initialYield - 10, captured: rock!.initialYield, crushing: false, core: false, heldTicks: 15, speedPermille: 550, turnPermille: 450 });
    expect(v.held!.crackPermille).toBe(Math.floor((10 * 1000 * 1000) / (rock!.initialYield * grip.breakPermille)));
    expect(v.held!.massPermille).toBe(Math.floor(((rock!.initialYield - 10) * 1000) / rock!.initialYield));
    expect(v.crushBlocker).toBeNull();
  });
});

describe('save schema 35: the cradle', () => {
  const FIXTURE = 'tests/fixtures/save-v34-worldbreaker-ore-crown-beside-whole-boulder.json';
  const load = (text: string): GameState => {
    const d = decodeSave(text, content);
    if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
    return d.value.state;
  };
  const edited = (text: string, edit: (payload: Record<string, unknown> & { systems: Record<string, unknown> }) => void): string => {
    const envelope = JSON.parse(text) as { payload: string };
    const payload = JSON.parse(envelope.payload) as Record<string, unknown> & { systems: Record<string, unknown> };
    edit(payload);
    const body = JSON.stringify(payload);
    return JSON.stringify({ ...envelope, payload: body, checksum: checksum(body) });
  };

  it('the schema is past 35 (36: hostile flight; 37: shots in flight; 38: the allied wing)', () => {
    expect(SAVE_SCHEMA_VERSION).toBe(39);
  });

  it('a v34 save loads with empty jaws, and the Worldbreaker in it can grab its boulder', () => {
    const text = readFileSync(FIXTURE, 'utf8').trim();
    expect((JSON.parse(text) as { schemaVersion: number }).schemaVersion).toBe(34);
    const s = load(text);
    expect(s.schemaVersion).toBe(39);
    expect(s.systems.cradle).toBeNull();
    expect(s.hullId).toBe(WB);
    assertInvariants(content, s);
    const after = must(content, s, { type: 'GrabRock', rock: s.target! });
    expect(after.systems.cradle).toMatchObject({ rock: 'asteroid.122', kind: 'large' });
  });

  it('a held rock round-trips exactly, crushing mid-way, and plays on the same', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'large')[0]!;
    let s = run(must(content, grabbed(s0, rock), { type: 'CrushRock', on: true }), 17);
    s = { ...s, systems: { ...s.systems, cradle: { ...s.systems.cradle!, chipped: 3, units: s.systems.cradle!.units - 3 } } };
    const back = load(encodeSave(s, 1, 0, content));
    expect(back).toEqual(s);
    expect(run(back, 45)).toEqual(run(s, 45));
  });

  it('refuses a broken cradle', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'large')[0]!;
    const text = encodeSave(grabbed(s0, rock), 1, 0, content);
    const bad = (edit: (c: Record<string, unknown>, p: Record<string, unknown>) => void): ReturnType<typeof decodeSave> =>
      decodeSave(edited(text, (p) => edit(p.systems['cradle'] as Record<string, unknown>, p)), content);
    expect(bad((c) => { c['chipped'] = 1; })).toMatchObject({ ok: false, code: 'corrupt' });
    expect(bad((c) => { c['units'] = 0; })).toMatchObject({ ok: false, code: 'corrupt' });
    expect(bad((c) => { c['units'] = 1.5; })).toMatchObject({ ok: false, code: 'corrupt' });
    expect(bad((c) => { c['kind'] = 'huge'; })).toMatchObject({ ok: false, code: 'corrupt' });
    expect(bad((c) => { c['resource'] = 'resource.nope'; })).toMatchObject({ ok: false, code: 'unknown-content' });
    expect(bad((c) => { c['sector'] = 'sector.nope'; })).toMatchObject({ ok: false, code: 'unknown-content' });
    expect(bad((c) => { c['grabbedTick'] = 1e9; })).toMatchObject({ ok: false, code: 'invalid' });
    expect(bad((_c, p) => { p['hullId'] = 'hull.union.kestrel'; p['fit'] = {}; })).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(edited(text, (p) => { delete p.systems['cradle']; }), content)).toMatchObject({ ok: false, code: 'corrupt' });
  });

  it('is deterministic: the same commands and ticks give the same state', () => {
    const play = (): GameState => {
      const s0 = worldbreaker();
      const rock = lonely(s0, 'large')[0]!;
      let s = applyCommand(content, noseOn(s0, rock), { id: 'det.1', type: 'GrabRock', rock: rock.id });
      if (!s.ok) throw new Error(s.code);
      let t = run(s.value.state, 20, [], { thrust: { x: 0.4, y: -1 }, brake: false });
      s = applyCommand(content, t, { id: 'det.2', type: 'CrushRock', on: true });
      if (!s.ok) throw new Error(s.code);
      t = run(s.value.state, 40);
      return t;
    };
    // Command ids made by the test helper differ run to run; everything else is the same.
    const strip = (s: GameState): GameState => ({ ...s, processedCommands: s.processedCommands.filter((id) => id.startsWith('det.')) });
    expect(strip(play())).toEqual(strip(play()));
  });
});
